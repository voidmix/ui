"use client";

import { useComposerDelivery } from "../internal/use-composer-delivery";
import { useMessages } from "../internal/locale";
import LayoutRightIcon from "@hugeicons/core-free-icons/LayoutRightIcon";
import Maximize01Icon from "@hugeicons/core-free-icons/Maximize01Icon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import Minimize01Icon from "@hugeicons/core-free-icons/Minimize01Icon";
import SentIcon from "@hugeicons/core-free-icons/SentIcon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ComponentPropsWithoutRef, type FormEvent, useRef } from "react";
import { useControllableState } from "../hooks";
import { useIsomorphicLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { Badge } from "./badge";

export type QuickChatMode = "pill" | "popover" | "drawer";

export interface QuickChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
}

export interface QuickChatProps extends Omit<ComponentPropsWithoutRef<"section">, "onSubmit"> {
  assistantName?: string;
  contextLabel?: string;
  mode?: QuickChatMode;
  defaultMode?: QuickChatMode;
  onModeChange?: (mode: QuickChatMode) => void;
  messages?: QuickChatMessage[];
  defaultMessages?: QuickChatMessage[];
  /** Return false or reject to keep the draft for another attempt. */
  onSend?: (prompt: string) => unknown;
  suggestions?: string[];
  placeholder?: string;
}

export function QuickChat({
  assistantName = "Rune",
  contextLabel = "Current workspace",
  mode: controlledMode,
  defaultMode = "popover",
  onModeChange,
  messages: controlledMessages,
  defaultMessages = [],
  onSend,
  suggestions = [],
  placeholder: customPlaceholder,
  className,
  ...props
}: QuickChatProps) {
  const [mode, setMode] = useControllableState<QuickChatMode>({
    value: controlledMode,
    defaultValue: defaultMode,
    onChange: onModeChange,
  });

  const [messages, setMessages] = useControllableState<QuickChatMessage[]>({
    value: controlledMessages,
    defaultValue: defaultMessages,
  });

  const labels = useMessages();
  const send = useComposerDelivery({ scope: contextLabel, defaultValue: "" });
  const placeholder = customPlaceholder ?? labels.placeholder ?? "Ask anything about this page…";
  const { text: draft, edit: setDraft } = send;

  const history = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const latest = messages.at(-1);
  useIsomorphicLayoutEffect(() => {
    if (mode === "pill" || !latest) following.current = true;
    const el = history.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [mode, latest?.id, latest?.content, messages.length, send.failed]);

  const submitPrompt = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    if (onSend) {
      return send.deliver(() => onSend(clean), { submitted: text });
    } else if (!controlledMessages) {
      const nextUser: QuickChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: clean,
        timestamp: labels.justNow ?? "Just now",
      };
      const nextReply: QuickChatMessage = {
        id: `a-${Date.now() + 1}`,
        role: "assistant",
        content: `Demo · Checking "${clean}" in ${contextLabel}. Ready to draft the next action or inspect linked records.`,
        timestamp: labels.justNow ?? "Just now",
      };
      setMessages((previous) => [...previous, nextUser, nextReply]);
      setDraft("");
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submitPrompt(draft);
  };

  if (mode === "pill") {
    return (
      <div data-slot="quick-chat" data-mode="pill" className={cn("inline-flex", className)}>
        <button
          type="button"
          onClick={() => setMode("popover")}
          className={cn(
            "inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-4 text-xs font-medium text-foreground shadow-float transition-colors hover:bg-muted",
            focus,
          )}
        >
          <HugeiconsIcon
            icon={SparklesIcon}
            size={14}
            className="text-primary"
            aria-hidden="true"
          />
          <span>Ask {assistantName}</span>
          <Badge tone="neutral" size="sm">
            ⌘Y
          </Badge>
        </button>
      </div>
    );
  }

  const isDrawer = mode === "drawer";

  return (
    <section
      data-slot="quick-chat"
      data-mode={mode}
      data-simulated={(!onSend && !controlledMessages) || undefined}
      aria-label={`${assistantName} quick chat`}
      className={cn(
        "flex flex-col overflow-hidden rounded-panel border border-border bg-card text-card-foreground shadow-float",
        isDrawer ? "h-[460px] w-full max-w-[440px]" : "h-[360px] w-full max-w-[360px]",
        className,
      )}
      {...props}
    >
      <header className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-control bg-accent text-accent-foreground">
            <HugeiconsIcon icon={SparklesIcon} size={13} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-foreground">{assistantName}</div>
            <div className="truncate text-[11px] text-muted-foreground">{contextLabel}</div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={isDrawer ? "Switch to compact popover" : "Expand to side drawer"}
            title={isDrawer ? "Compact popover" : "Side drawer"}
            onClick={() => setMode(isDrawer ? "popover" : "drawer")}
            className={cn(
              "inline-flex size-7 cursor-pointer items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              focus,
            )}
          >
            <HugeiconsIcon
              icon={isDrawer ? Maximize01Icon : LayoutRightIcon}
              size={14}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            aria-label="Minimize quick chat"
            title="Minimize"
            onClick={() => setMode("pill")}
            className={cn(
              "inline-flex size-7 cursor-pointer items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              focus,
            )}
          >
            <HugeiconsIcon icon={Minimize01Icon} size={14} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div
        ref={history}
        data-slot="quick-chat-history"
        onScroll={(event) => {
          const el = event.currentTarget;
          following.current = el.scrollHeight - el.clientHeight - el.scrollTop < 16;
        }}
        className="flex-1 space-y-3 overflow-y-auto bg-background/40 p-3.5"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <HugeiconsIcon
              icon={Message01Icon}
              size={20}
              className="text-muted-foreground"
              aria-hidden="true"
            />
            <p className="m-0 max-w-[26ch] text-xs text-muted-foreground">
              Ask {assistantName} to summarize activity, draft replies, or trigger a workflow.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex flex-col gap-1",
                msg.role === "user" ? "items-end" : "items-start",
              )}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-control px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap wrap-anywhere",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-card-foreground",
                )}
              >
                {msg.content}
              </div>
              {msg.timestamp && (
                <span className="px-1 text-[10px] text-muted-foreground">{msg.timestamp}</span>
              )}
            </div>
          ))
        )}
      </div>

      {suggestions.length > 0 && messages.length <= 2 && (
        <div className="flex flex-wrap gap-1.5 border-t border-border bg-card px-3 py-2">
          {suggestions.map((item) => (
            <button
              key={item}
              type="button"
              disabled={send.pending || (!onSend && !!controlledMessages)}
              onClick={() => submitPrompt(item)}
              className={cn(
                "cursor-pointer rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                focus,
              )}
            >
              {item}
            </button>
          ))}
        </div>
      )}

      {send.failed && <p role="alert">{labels.failure ?? "Action failed. Try again."}</p>}
      <form
        aria-busy={send.pending}
        onSubmit={handleSubmit}
        className="flex items-center gap-1.5 border-t border-border bg-card p-2.5"
      >
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          placeholder={placeholder}
          aria-label={labels.prompt ?? "Quick chat prompt"}
          className={cn(
            "h-8 min-w-0 flex-1 rounded-control border border-border bg-background px-2.5 text-xs text-foreground outline-none placeholder:text-muted-foreground",
            focus,
          )}
        />
        <button
          type="submit"
          disabled={send.pending || (!onSend && !!controlledMessages) || !draft.trim()}
          aria-label={labels.send ?? "Send message"}
          className={cn(
            "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-control bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40",
            focus,
          )}
        >
          <HugeiconsIcon icon={SentIcon} size={14} aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
