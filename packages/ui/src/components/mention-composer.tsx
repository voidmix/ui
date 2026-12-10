"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type MentionItem = {
  id: string;
  trigger: "@" | "/";
  label: string;
  detail: string;
  kind: "file" | "agent" | "command";
};

export type MentionComposerProps = {
  items?: MentionItem[];
  placeholder?: string;
  onSubmit?: (payload: { text: string; mentions: MentionItem[] }) => void;
  className?: string;
};

const defaultItems: MentionItem[] = [
  {
    id: "file-auth",
    trigger: "@",
    label: "auth-card.tsx",
    detail: "packages/ui/src/blocks",
    kind: "file",
  },
  {
    id: "file-theme",
    trigger: "@",
    label: "theme.css",
    detail: "packages/ui/src/styles",
    kind: "file",
  },
  {
    id: "agent-sec",
    trigger: "@",
    label: "security-reviewer",
    detail: "Audits permissions & diffs",
    kind: "agent",
  },
  {
    id: "agent-qa",
    trigger: "@",
    label: "e2e-runner",
    detail: "Runs Playwright verification",
    kind: "agent",
  },
  {
    id: "cmd-review",
    trigger: "/",
    label: "review",
    detail: "Run structured code review",
    kind: "command",
  },
  {
    id: "cmd-plan",
    trigger: "/",
    label: "plan",
    detail: "Draft step-by-step execution plan",
    kind: "command",
  },
  {
    id: "cmd-test",
    trigger: "/",
    label: "test",
    detail: "Generate regression unit tests",
    kind: "command",
  },
];

export function MentionComposer({
  items = defaultItems,
  placeholder = "Ask an agent… type @ to attach context or / for commands",
  onSubmit,
  className,
}: MentionComposerProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [attached, setAttached] = useState<MentionItem[]>([defaultItems[0]]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [sentLog, setSentLog] = useState<string | null>(null);

  const triggerMatch = useMemo(() => {
    const match = /(?:^|\s)([@/])([a-zA-Z0-9._-]*)$/.exec(text);
    if (!match) return null;
    return { trigger: match[1] as "@" | "/", query: match[2].toLowerCase(), raw: match[0] };
  }, [text]);

  const candidates = useMemo(() => {
    if (!triggerMatch) return [];
    return items.filter(
      (item) =>
        item.trigger === triggerMatch.trigger &&
        (item.label.toLowerCase().includes(triggerMatch.query) ||
          item.detail.toLowerCase().includes(triggerMatch.query)),
    );
  }, [items, triggerMatch]);

  const clampedIndex = candidates.length > 0 ? activeIndex % candidates.length : 0;

  function insertMention(item: MentionItem) {
    setAttached((prev) => (prev.some((x) => x.id === item.id) ? prev : [...prev, item]));
    if (triggerMatch) {
      const cut = text.length - triggerMatch.raw.length;
      const prefix = triggerMatch.raw.startsWith(" ")
        ? `${text.slice(0, cut)} `
        : text.slice(0, cut);
      setText(prefix);
    }
    setActiveIndex(0);
    inputRef.current?.focus();
  }

  function submit() {
    const clean = text.trim();
    if (!clean && attached.length === 0) return;
    onSubmit?.({ text: clean, mentions: attached });
    setSentLog(
      `Dispatched${attached.length ? ` with ${attached.map((m) => `${m.trigger}${m.label}`).join(", ")}` : ""}${clean ? `: “${clean}”` : ""}`,
    );
    setText("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (candidates.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((i) => (i + 1) % candidates.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((i) => (i - 1 + candidates.length) % candidates.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        insertMention(candidates[clampedIndex]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setText((prev) => prev.replace(/[@/][a-zA-Z0-9._-]*$/, ""));
        return;
      }
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <div
      data-slot="mention-composer"
      className={cn("relative mx-auto w-full max-w-[640px] text-foreground", className)}
    >
      {candidates.length > 0 && (
        <div
          role="listbox"
          aria-label="Mention suggestions"
          className="mb-2 overflow-hidden rounded-panel border border-border bg-popover p-1 shadow-float"
        >
          {candidates.map((item, index) => (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={index === clampedIndex}
              onMouseDown={(e) => {
                e.preventDefault();
                insertMention(item);
              }}
              className={cn(
                "flex w-full cursor-pointer items-center justify-between gap-3 rounded-control px-2.5 py-1.5 text-left text-xs transition-colors",
                index === clampedIndex
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className={cn(
                    "inline-flex size-5 shrink-0 items-center justify-center rounded font-mono text-[10px] font-semibold",
                    item.kind === "command"
                      ? "bg-warning-soft text-warning"
                      : item.kind === "agent"
                        ? "bg-info-soft text-info"
                        : "bg-muted text-foreground",
                  )}
                >
                  {item.trigger}
                </span>
                <span className="truncate font-medium text-foreground">{item.label}</span>
              </span>
              <span className="truncate text-[11px] text-muted-foreground">{item.detail}</span>
            </button>
          ))}
        </div>
      )}

      <div className="rounded-panel border border-border bg-card shadow-card transition-colors focus-within:border-ring">
        {attached.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border/70 px-3 py-2">
            {attached.map((item) => (
              <span
                key={item.id}
                data-slot="mention-chip"
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 font-mono text-[11px] font-medium",
                  item.kind === "command"
                    ? "bg-warning-soft text-warning"
                    : item.kind === "agent"
                      ? "bg-info-soft text-info"
                      : "bg-muted text-foreground",
                )}
              >
                <span>
                  {item.trigger}
                  {item.label}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${item.label}`}
                  onClick={() => setAttached((prev) => prev.filter((x) => x.id !== item.id))}
                  className={cn(
                    "ml-0.5 cursor-pointer rounded-full px-0.5 opacity-70 hover:opacity-100",
                    focus,
                  )}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        <textarea
          ref={inputRef}
          rows={3}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Prompt message"
          className="block w-full resize-none bg-transparent px-3.5 py-3 text-sm leading-5 text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-3 py-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setText((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}@`);
                inputRef.current?.focus();
              }}
              className={cn(
                "inline-flex h-7 cursor-pointer items-center gap-1 rounded-control border border-border bg-background px-2 font-mono text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                focus,
              )}
            >
              @ Context
            </button>
            <button
              type="button"
              onClick={() => {
                setText((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}/`);
                inputRef.current?.focus();
              }}
              className={cn(
                "inline-flex h-7 cursor-pointer items-center gap-1 rounded-control border border-border bg-background px-2 font-mono text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                focus,
              )}
            >
              / Command
            </button>
          </div>

          <button
            type="button"
            onClick={submit}
            className={cn(
              "inline-flex h-7 cursor-pointer items-center rounded-control bg-primary px-3 text-xs font-medium text-primary-foreground shadow-xs transition-opacity hover:opacity-92",
              focus,
            )}
          >
            Send ↵
          </button>
        </div>
      </div>

      {sentLog && (
        <p role="status" className="mt-2 px-1 text-xs text-muted-foreground">
          {sentLog}
        </p>
      )}
    </div>
  );
}
