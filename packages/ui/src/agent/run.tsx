"use client";
import { useEffect, useRef, useState } from "react";

export type RunCommand = {
  id: string;
  prompt: string;
  decision?: { requestId: string; approved: boolean };
};
export type RunEvent =
  | { type: "text"; delta: string }
  | {
      type: "tool";
      id: string;
      name: string;
      status: "running" | "done" | "failed";
      detail?: string;
    }
  | {
      type: "approval";
      requestId: string;
      title: string;
      description?: string;
      expiresAt?: number;
    };
export type RunTransport = (command: RunCommand, signal: AbortSignal) => AsyncIterable<RunEvent>;
export type RunState = {
  status: "idle" | "running" | "waiting" | "done" | "failed" | "stopped";
  prompt: string;
  text: string;
  tools: Extract<RunEvent, { type: "tool" }>[];
  approval?: Extract<RunEvent, { type: "approval" }>;
  error?: string;
};
const initial: RunState = { status: "idle", prompt: "", text: "", tools: [] };

/** The transport owns authorization and deduplication by command id. A request ends its current stream. */
export type RunSnapshot = { state: RunState; last: { command: RunCommand; base: RunState } | null };
export function useAgentRun(transport: RunTransport, snapshot?: RunSnapshot) {
  const [state, setState] = useState<RunState>(() =>
    snapshot?.state.status === "running"
      ? { ...snapshot.state, status: "failed" }
      : (snapshot?.state ?? initial),
  );
  const live = useRef(state);
  const active = useRef<AbortController | null>(null);
  const last = useRef<{ command: RunCommand; base: RunState } | null>(snapshot?.last ?? null);
  function update(next: RunState) {
    live.current = next;
    setState(next);
  }
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  async function run(command: RunCommand, base: RunState) {
    if (active.current) return false;
    if (
      command.decision &&
      base.approval?.expiresAt !== undefined &&
      Date.now() >= base.approval.expiresAt
    ) {
      last.current = null;
      update({ ...base, status: "stopped", approval: undefined, error: "Approval expired" });
      return false;
    }
    const controller = new AbortController();
    active.current = controller;
    last.current = { command, base };
    update({
      ...base,
      status: "running",
      prompt: command.prompt,
      approval: undefined,
      error: undefined,
    });
    try {
      for await (const event of transport(command, controller.signal)) {
        if (controller.signal.aborted) return false;
        const current = live.current;
        if (event.type === "text") update({ ...current, text: current.text + event.delta });
        else if (event.type === "tool") {
          const tools = current.tools.filter((t) => t.id !== event.id);
          update({ ...current, tools: [...tools, event] });
        } else {
          update({ ...current, status: "waiting", approval: event });
          return true;
        }
      }
      if (controller.signal.aborted) return false;
      update({ ...live.current, status: "done" });
      return true;
    } catch (error) {
      if (!controller.signal.aborted)
        update({
          ...live.current,
          status: "failed",
          error: error instanceof Error ? error.message : String(error),
        });
      return false;
    } finally {
      if (active.current === controller) active.current = null;
    }
  }
  function send(prompt: string) {
    if (!prompt.trim() || live.current.status === "waiting") return Promise.resolve(false);
    return run({ id: crypto.randomUUID(), prompt }, initial);
  }
  function decide(requestId: string, approved: boolean) {
    const current = live.current;
    if (current.status !== "waiting" || current.approval?.requestId !== requestId)
      return Promise.resolve(false);
    return run(
      { id: crypto.randomUUID(), prompt: current.prompt, decision: { requestId, approved } },
      current,
    );
  }
  function retry() {
    const prior = last.current;
    return live.current.status === "failed" && prior
      ? run(prior.command, prior.base)
      : Promise.resolve(false);
  }
  function stop() {
    active.current?.abort();
    active.current = null;
    if (live.current.status === "running" || live.current.status === "waiting")
      update({ ...live.current, status: "stopped", approval: undefined });
  }
  return {
    state,
    send,
    decide,
    retry,
    stop,
    snapshot: (): RunSnapshot => ({ state: live.current, last: last.current }),
  };
}
