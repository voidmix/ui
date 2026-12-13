import type { RunCommand, RunEvent, RunTransport } from "./run";

export function readEvent(raw: unknown): RunEvent {
  if (raw && typeof raw === "object") {
    const e = raw as Partial<RunEvent>;
    if (e.type === "text" && typeof e.delta === "string") return { type: e.type, delta: e.delta };
    if (
      e.type === "tool" &&
      typeof e.id === "string" &&
      typeof e.name === "string" &&
      (e.status === "running" || e.status === "done" || e.status === "failed") &&
      (e.detail === undefined || typeof e.detail === "string")
    )
      return { type: e.type, id: e.id, name: e.name, status: e.status, detail: e.detail };
    if (
      e.type === "approval" &&
      typeof e.requestId === "string" &&
      e.requestId &&
      typeof e.title === "string" &&
      (e.description === undefined || typeof e.description === "string") &&
      (e.expiresAt === undefined || Number.isFinite(e.expiresAt))
    )
      return {
        type: e.type,
        title: e.title,
        requestId: e.requestId,
        description: e.description,
        expiresAt: e.expiresAt,
      };
  }
  throw Error("Invalid run event");
}
type Frame = { id: string; data: string };
export async function* readSSE(stream: ReadableStream<Uint8Array>): AsyncGenerator<Frame> {
  const reader = stream.getReader(),
    decoder = new TextDecoder();
  let buffer = "",
    id = "",
    data: string[] = [];
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let end: number;
      while ((end = buffer.search(/[\r\n]/)) !== -1) {
        if (!done && end === buffer.length - 1 && buffer[end] === "\r") break;
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + (buffer.startsWith("\r\n", end) ? 2 : 1));
        if (!line) {
          if (data.length) yield { id, data: data.join("\n") };
          data = [];
          id = "";
          continue;
        }
        const index = line.indexOf(":");
        const key = index < 0 ? line : line.slice(0, index),
          text = index < 0 ? "" : line.slice(index + 1).replace(/^ /, "");
        if (key === "id" && !text.includes("\0")) id = text;
        if (key === "data") data.push(text);
      }
      if (done) break;
    }
  } finally {
    try {
      await reader.cancel();
    } finally {
      reader.releaseLock();
    }
  }
}
export function sseTransport(
  url: string,
  {
    request = fetch,
    retries = 2,
    headers,
  }: { request?: typeof fetch; retries?: number; headers?: HeadersInit } = {},
): RunTransport {
  return async function* (command, signal) {
    const seen = new Set<string>();
    let last = "",
      resumable = true;
    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted();
      const h = new Headers(headers);
      h.set("Accept", "text/event-stream");
      h.set("Content-Type", "application/json");
      if (last) h.set("Last-Event-ID", last);
      try {
        const response = await request(url, {
          signal,
          headers: h,
          method: "POST",
          body: JSON.stringify(command),
        });
        if (!response.ok || !response.body) {
          if (response.status < 500) resumable = false;
          throw Error("Stream request failed (" + response.status + ")");
        }
        for await (const { data, id } of readSSE(response.body)) {
          if (data === "[DONE]") return;
          if (id && seen.has(id)) continue;
          if (!id) resumable = false;
          else {
            seen.add(id);
            last = id;
          }
          const event = readEvent(JSON.parse(data));
          yield event;
          if (event.type === "approval") return;
        }
        throw Error("Interrupted event stream");
      } catch (error) {
        if (signal.aborted || !resumable || attempt >= retries || error instanceof SyntaxError)
          throw error;
        await new Promise<void>((resolve) => {
          const timer = setTimeout(finish, Math.min(3000, 200 * 2 ** attempt));
          function finish() {
            signal.removeEventListener("abort", finish);
            clearTimeout(timer);
            resolve();
          }
          signal.addEventListener("abort", finish, { once: true });
        });
      }
    }
  };
}
export function socketTransport(open: (command: RunCommand) => WebSocket): RunTransport {
  return async function* (command, signal) {
    signal.throwIfAborted();
    const ws = open(command);
    const queue: string[] = [];
    let ended = false,
      wake: () => void = () => {};
    const close = () => {
      ended = true;
      wake();
    };
    ws.onopen = () => ws.send(JSON.stringify(command));
    ws.onmessage = (e) => {
      queue.push(e.data);
      wake();
    };
    ws.onerror = ws.onclose = close;
    signal.addEventListener("abort", close, { once: true });
    try {
      while (!signal.aborted) {
        if (!queue.length) {
          if (ended) throw Error("Interrupted socket");
          await new Promise<void>((resolve) => {
            wake = resolve;
          });
          continue;
        }
        const raw = queue.shift()!;
        if (raw === "[DONE]") return;
        const event = readEvent(JSON.parse(raw));
        yield event;
        if (event.type === "approval") return;
      }
    } finally {
      signal.removeEventListener("abort", close);
      ws.close();
    }
  };
}
/** Accept the async textStream returned by an AI SDK adapter. */
export function textTransport(
  open: (
    command: RunCommand,
    signal: AbortSignal,
  ) => AsyncIterable<string> | Promise<AsyncIterable<string>>,
): RunTransport {
  return async function* (command, signal) {
    for await (const delta of await open(command, signal)) {
      signal.throwIfAborted();
      yield { type: "text", delta };
    }
  };
}
