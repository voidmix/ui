"use client";
import { useState, useRef, useEffect } from "react";
import { useControllableState } from "../hooks/use-controllable-state";
import { useVoidmix } from "../ui/voidmix-provider";
import { Button } from "../components/button";
import { TextArea } from "../components/text-area";
export type Message = {
  id: string;
  parent: string | null;
  role: "user" | "assistant";
  text: string;
  attachments?: string[];
};
export type History = { messages: Message[]; head: string | null };
export function thread({ head, messages }: History) {
  const map = new Map(messages.map((m) => [m.id, m])),
    path: Message[] = [],
    seen = new Set<string>();
  while (head !== null) {
    const message = map.get(head);
    if (!message || seen.has(message.id)) throw Error("Invalid conversation path");
    path.push(message);
    seen.add(message.id);
    head = message.parent;
  }
  return path.reverse();
}
export function append(history: History, message: Message): History {
  if (
    history.messages.some((m) => m.id === message.id) ||
    (message.parent !== null && !history.messages.some((m) => m.id === message.parent))
  )
    throw Error("Invalid message id or parent");
  return { head: message.id, messages: [...history.messages, message] };
}
type Payload = { text: string; files: File[] };
export function Composer({
  onSend,
  suggestions = [],
  disabled = false,
  value,
  defaultValue = "",
  onChange,
  accept,
}: {
  onSend: (data: Payload) => Promise<boolean | void> | boolean | void;
  suggestions?: readonly string[];
  disabled?: boolean;
  value?: string;
  defaultValue?: string;
  onChange?: (s: string) => void;
  accept?: string;
}) {
  const [draft, edit] = useControllableState({ value, defaultValue, onChange }),
    [files, attach] = useState<File[]>([]),
    [pending, wait] = useState(false),
    [error, warn] = useState(false);
  const busy = useRef(false),
    zh = useVoidmix().locale.startsWith("zh"),
    input = useRef<HTMLTextAreaElement>(null);
  const match = draft.match(/(?:^|\s)([@/][^\s]*)$/)?.[1];
  async function send() {
    if (busy.current || disabled || (!draft.trim() && !files.length)) return;
    busy.current = true;
    wait(true);
    warn(false);
    try {
      if ((await onSend({ text: draft, files })) === false) {
        warn(true);
        return;
      }
      edit((current) => (current === draft ? "" : current));
      attach((current) => current.filter((f) => !files.includes(f)));
    } catch {
      warn(true);
    } finally {
      busy.current = false;
      wait(false);
    }
  }
  return (
    <div className="grid min-w-0 gap-2">
      <TextArea
        ref={input}
        label={zh ? "消息" : "Message"}
        value={draft}
        disabled={disabled}
        onChange={(e) => edit(e.currentTarget.value)}
        onSubmitShortcut={() => void send()}
        error={error ? (zh ? "发送失败，请重试" : "Could not send. Try again.") : undefined}
      />
      {match && (
        <div className="flex flex-wrap gap-2">
          {suggestions
            .filter((s) => s.toLowerCase().startsWith(match.toLowerCase()))
            .map((s) => (
              <Button
                variant="outline"
                key={s}
                onClick={() => {
                  edit(draft.slice(0, -match.length) + s + " ");
                  input.current?.focus();
                }}
              >
                {s}
              </Button>
            ))}
        </div>
      )}
      {files.map((f, i) => (
        <Button key={i} variant="ghost" onClick={() => attach(files.filter((file) => file !== f))}>
          {zh ? "移除" : "Remove"} {f.name}
        </Button>
      ))}
      <div className="flex items-center justify-between gap-2">
        <label className="cursor-pointer rounded-control px-2 py-1 text-sm focus-within:outline">
          {zh ? "添加附件" : "Attach files"}
          <input
            type="file"
            className="sr-only"
            multiple
            accept={accept}
            disabled={disabled}
            onChange={(e) => {
              const added = Array.from(e.currentTarget.files ?? []);
              attach((old) => [...old, ...added]);
              e.currentTarget.value = "";
            }}
          />
        </label>
        <Button
          loading={pending}
          disabled={disabled || (!draft.trim() && !files.length)}
          onClick={send}
        >
          {zh ? "发送" : "Send"}
        </Button>
      </div>
    </div>
  );
}
export function useConversation({
  value,
  defaultValue = { messages: [], head: null },
  onChange,
  respond,
}: {
  value?: History;
  defaultValue?: History;
  onChange?: (v: History) => void;
  respond: (path: Message[], files: File[], signal: AbortSignal) => AsyncIterable<string>;
}) {
  const [history, set] = useControllableState({ value, defaultValue, onChange }),
    [pending, wait] = useState(false),
    [error, warn] = useState<unknown>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function respondTo(base: History, files: File[]) {
    if (active.current) return false;
    const ctrl = new AbortController();
    active.current = ctrl;
    wait(true);
    warn(null);
    const answer: Message = {
      id: crypto.randomUUID(),
      parent: base.head,
      role: "assistant",
      text: "",
    };
    let text = "";
    try {
      for await (const chunk of respond(thread(base), files, ctrl.signal)) {
        if (ctrl.signal.aborted) return false;
        text += chunk;
        set(append(base, { ...answer, text }));
      }
      if (!text) throw Error("Empty response");
      return true;
    } catch (e) {
      if (!ctrl.signal.aborted) {
        warn(e);
        set(base);
      }
      return false;
    } finally {
      if (active.current === ctrl) {
        active.current = null;
        wait(false);
      }
    }
  }
  function send({ text, files }: Payload, parent = history.head) {
    if (active.current) return false;
    const next = append(history, {
      id: crypto.randomUUID(),
      parent,
      text,
      role: "user",
      attachments: files.map((f) => f.name),
    });
    set(next);
    return respondTo(next, files);
  }
  return {
    history,
    path: thread(history),
    pending,
    error,
    send,
    branch(id: string | null) {
      if (!active.current && (id === null || history.messages.some((m) => m.id === id)))
        set({ ...history, head: id });
    },
    edit(id: string, payload: Payload) {
      const m = history.messages.find((m) => m.id === id && m.role === "user");
      return m ? send(payload, m.parent) : false;
    },
    regenerate(id: string, files: File[] = []) {
      const m = history.messages.find((m) => m.id === id);
      if (!m) return false;
      return respondTo({ ...history, head: m.role === "assistant" ? m.parent : id }, files);
    },
    stop() {
      active.current?.abort();
      active.current = null;
      wait(false);
    },
  };
}
