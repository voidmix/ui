"use client";
import { createUseNow } from "../internal/use-now";
import { useComposerMessages } from "../i18n/use-messages";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode, type Ref } from "react";
import { Button } from "../components/button";
import { ArrowUpIcon } from "../internal/inline-icons";
import { Select } from "../components/select";
import { useVoidmix } from "../ui/voidmix-provider";
import { useComposerDelivery } from "../internal/use-composer-delivery";
import { useTransaction } from "../internal/use-transaction";
import { cn } from "../lib/utils";

type Region = { children: ReactNode; className?: string };
export function AgentWorkspace({
  navigation,
  header,
  children,
  inspector,
  composer,
  className,
}: Region & {
  navigation?: ReactNode;
  header?: ReactNode;
  inspector?: ReactNode;
  composer: ReactNode;
}) {
  return (
    <section
      data-slot="agent-workspace"
      className={cn("@container flex min-h-0 min-w-0 flex-col", className)}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 @3xl:flex-row">
        {navigation && (
          <aside className="max-h-36 overflow-auto @3xl:max-h-none @3xl:w-48">{navigation}</aside>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
          {header}
          <div className="min-h-0 flex-1">{children}</div>
          {composer}
        </div>
        {inspector && (
          <aside className="max-h-44 overflow-auto @3xl:max-h-none @3xl:w-64">{inspector}</aside>
        )}
      </div>
    </section>
  );
}

export function MessageList({
  children,
  className,
  label,
  follow = true,
}: Region & { label?: string; follow?: boolean }) {
  const t = useComposerMessages(),
    ref = useRef<HTMLDivElement>(null),
    pinned = useRef(true);
  useEffect(() => {
    const node = ref.current;
    if (!node || !follow) return;
    const sync = () => {
      if (pinned.current) node.scrollTop = node.scrollHeight;
    };
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    return () => observer.disconnect();
  }, [follow]);
  return (
    <div
      ref={ref}
      data-slot="message-list"
      role="log"
      aria-label={label ?? t("messages")}
      tabIndex={0}
      onScroll={(e) => {
        const n = e.currentTarget;
        pinned.current = n.scrollHeight - n.scrollTop - n.clientHeight < 32;
      }}
      className={cn(
        "h-full min-w-0 overflow-auto overscroll-contain focus-visible:outline-ring",
        className,
      )}
    >
      <div className="grid min-w-0 gap-4">{children}</div>
    </div>
  );
}

export function MessageBubble({
  children,
  className,
  role = "assistant",
  header,
  actions,
}: Region & { role?: "assistant" | "user" | "system"; header?: ReactNode; actions?: ReactNode }) {
  return (
    <article
      data-slot="message-bubble"
      data-author={role}
      className={cn(
        "min-w-0 space-y-2 text-sm [overflow-wrap:anywhere]",
        role === "user" &&
          "ms-auto w-fit max-w-[88%] rounded-panel bg-muted px-3 py-2 whitespace-pre-wrap",
        className,
      )}
    >
      {(header || actions) && (
        <header className="flex flex-wrap items-center gap-2">
          {header}
          {actions}
        </header>
      )}
      {children}
    </article>
  );
}
export function MessageActions({ children, className, label }: Region & { label?: string }) {
  const t = useComposerMessages();
  return (
    <div
      role="group"
      aria-label={label ?? t("messageActions")}
      className={cn("ms-auto flex flex-wrap items-center gap-2", className)}
    >
      {children}
    </div>
  );
}

export function MessageAttribution({
  model,
  time,
  children,
}: {
  model?: string;
  time?: string;
  children?: ReactNode;
}) {
  const { locale, timeZone } = useVoidmix();
  const date = time ? new Date(time) : null;
  return (
    <>
      {model && (
        <span
          className="max-w-full truncate rounded-md bg-muted px-2 py-0.5 text-xs font-medium"
          title={model}
        >
          {model}
        </span>
      )}
      {children}
      {date && Number.isFinite(+date) && (
        <time
          className="text-xs tabular-nums text-muted-foreground"
          dateTime={time}
          title={date.toLocaleString(locale, { timeZone })}
        >
          {date.toLocaleTimeString(locale, { timeZone, hour: "2-digit", minute: "2-digit" })}
        </time>
      )}
    </>
  );
}

const useThinkingClock = createUseNow(1000);
export function ThinkingIndicator({
  label,
  target,
  startedAt,
}: {
  label?: string;
  target?: string;
  startedAt?: number;
}) {
  const t = useComposerMessages(),
    start = useRef(Date.now());
  const now = useThinkingClock(true);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const seconds = mounted
    ? Math.max(0, Math.floor((now - (startedAt ?? start.current)) / 1000))
    : 0;
  return (
    <div role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
      <span
        aria-hidden
        className="size-2 shrink-0 rounded-full bg-primary motion-safe:animate-pulse"
      />
      {target && <span className="min-w-0 truncate">{target}</span>}
      <span className="shrink-0">{label ?? t("thinking")}</span>
      <span aria-hidden className="tabular-nums">
        {seconds}
        {t("seconds")}
      </span>
    </div>
  );
}

export function ResponseComparison({
  left,
  right,
  label,
}: {
  left: ReactNode;
  right: ReactNode;
  label?: string;
}) {
  const t = useComposerMessages();
  return (
    <div role="group" aria-label={label ?? t("compareResponses")} className="@container">
      <div className="grid gap-4 @2xl:grid-cols-2">
        {[left, right].map((item, i) => (
          <section
            key={i}
            aria-label={i ? t("currentAnswer") : t("previousAnswer")}
            className="min-w-0 space-y-3 rounded-panel border border-border p-4"
          >
            {item}
          </section>
        ))}
      </div>
    </div>
  );
}

export function ComposerInput({
  onSubmitText,
  ref,
  className,
  onKeyDown,
  ...props
}: ComponentProps<"textarea"> & { onSubmitText: () => void; ref?: Ref<HTMLTextAreaElement> }) {
  const t = useComposerMessages();
  return (
    <textarea
      ref={ref}
      rows={2}
      aria-label={props.placeholder || t("message")}
      {...props}
      className={cn(
        "block w-full resize-none bg-transparent text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (
          !event.defaultPrevented &&
          !props.readOnly &&
          event.key === "Enter" &&
          !event.shiftKey &&
          !event.nativeEvent.isComposing &&
          event.nativeEvent.keyCode !== 229
        ) {
          event.preventDefault();
          if (!event.repeat) onSubmitText();
        }
      }}
    />
  );
}

export type ComposerAttachment = { id: string; name: string; progress?: number; error?: string };
export type AgentComposerProps = {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  model?: string;
  models?: readonly { id: string; name: string; description?: string }[];
  onModelChange?: (model: string) => void;
  attachments?: readonly ComposerAttachment[];
  onRemove?: (id: string) => void;
  onRetryAttachment?: (id: string) => void;
  onSend: (
    text: string,
    context: { model: string; attachments: readonly ComposerAttachment[] },
  ) => Promise<unknown> | unknown;
  onStop?: () => Promise<unknown> | unknown;
  onQueue?: (text: string) => Promise<unknown> | unknown;
  loading?: boolean;
  sendDisabled?: boolean;
  disabled?: boolean;
  placeholder?: string;
  actions?: ReactNode;
  maxLength?: number;
  inputRef?: Ref<HTMLTextAreaElement>;
  className?: string;
  error?: ReactNode;
};
function attachmentPending({ error, progress = 100 }: ComposerAttachment) {
  return !!error || !Number.isFinite(progress) || progress < 100;
}

export function AgentComposer({
  value,
  defaultValue = "",
  onValueChange,
  models,
  model = "",
  onModelChange,
  attachments = [],
  onRemove,
  onRetryAttachment,
  onSend,
  onStop,
  onQueue,
  loading = false,
  sendDisabled,
  disabled,
  actions,
  placeholder,
  inputRef,
  maxLength,
  className,
  error,
}: AgentComposerProps) {
  const t = useComposerMessages();
  const sending = useComposerDelivery({
    value,
    defaultValue,
    onChange: onValueChange,
    reportDecline: true,
  });
  const { text, edit, failed } = sending;
  const queue = useTransaction(undefined);
  const operation = loading ? queue : sending;
  const stop = useTransaction(loading);
  const stale = models !== undefined && !models.some((m) => m.id === model);
  const hasContent = !!text.trim() || attachments.length > 0;
  const canQueue = !!onQueue && attachments.length === 0;
  const blocked =
    disabled ||
    sendDisabled ||
    operation.pending ||
    queue.pending ||
    stale ||
    !hasContent ||
    attachments.some(attachmentPending) ||
    (loading && !canQueue);
  function submit() {
    if (blocked) return;
    void sending.deliver(
      () => (loading ? onQueue?.(text.trim()) : onSend(text.trim(), { model, attachments })),
      { operation: loading ? queue : undefined },
    );
  }
  return (
    <section
      aria-label={t("messageComposer")}
      className={cn(
        "min-w-0 space-y-2 rounded-panel border border-input bg-card p-3",
        "has-[>textarea:focus]:border-ring has-[>textarea:focus]:ring-3 has-[>textarea:focus]:ring-ring/15",
        className,
      )}
    >
      {attachments.map((a) => (
        <div className="flex flex-wrap items-center gap-2 text-xs" key={a.id}>
          <span className="min-w-0 truncate">{a.name}</span>
          {a.error ? (
            <>
              <span role="alert">{a.error}</span>
              {onRetryAttachment && (
                <Button
                  size="sm"
                  disabled={disabled || sending.pending || queue.pending}
                  onClick={() => onRetryAttachment(a.id)}
                >
                  {t("retry")}
                </Button>
              )}
            </>
          ) : (
            a.progress != null &&
            a.progress < 100 && (
              <progress aria-label={a.name} max={100} value={Math.max(0, a.progress)} />
            )
          )}
          {onRemove && (
            <Button
              size="sm"
              variant="ghost"
              disabled={disabled || sending.pending || queue.pending}
              aria-label={t("removeAttachment") + a.name}
              onClick={() => onRemove(a.id)}
            >
              ×
            </Button>
          )}
        </div>
      ))}
      <ComposerInput
        ref={inputRef}
        className="caret-accent-foreground placeholder:text-muted-foreground focus-visible:ring-0 forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight]"
        disabled={disabled}
        value={text}
        maxLength={maxLength}
        onChange={(e) => {
          edit(e.currentTarget.value);
        }}
        placeholder={placeholder ?? t("writeMessage")}
        onSubmitText={submit}
      />
      {stale && (
        <span role="alert" className="text-xs text-destructive">
          {t("modelUnavailable")}
        </span>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        {models && (
          <Select
            className="min-w-0 max-w-full"
            size="sm"
            aria-label={t("model")}
            disabled={disabled || operation.pending || !onModelChange}
            options={models.map((m) => ({
              value: m.id,
              label: [m.name, m.description].filter(Boolean).join(" · "),
            }))}
            value={stale ? null : model}
            placeholder={t("chooseModel")}
            onChange={onModelChange}
          />
        )}
        <div className="ms-auto flex gap-1">
          {loading && onStop && (
            <Button
              variant="outline"
              disabled={disabled}
              loading={stop.pending}
              onClick={() => void stop.run(onStop, () => {})}
            >
              {t("stop")}
            </Button>
          )}
          {(!loading || onQueue) && (
            <Button
              className="bg-accent-foreground text-accent disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
              iconRight={!loading && !failed ? <ArrowUpIcon /> : undefined}
              loading={operation.pending}
              disabled={blocked}
              onClick={submit}
            >
              {loading ? t("queue") : failed ? t("retry") : t("sendAction")}
            </Button>
          )}
        </div>
      </div>
      {(error || failed || stop.failed) && (
        <div role="alert" className="text-xs text-destructive">
          {error ?? t("failure")}
        </div>
      )}
    </section>
  );
}

export function ApprovalPreview({
  kind,
  text,
  label,
}: {
  kind: "command" | "diff" | "tool";
  text: string;
  label?: string;
}) {
  const t = useComposerMessages();
  return (
    <div data-slot="approval-preview" className="min-w-0 rounded-control bg-muted px-3 py-2">
      <p className="text-xs text-muted-foreground">
        {label ??
          (kind === "command" ? t("command") : kind === "diff" ? t("proposedChanges") : t("tool"))}
      </p>
      <pre
        dir="ltr"
        className="mt-1 max-h-48 overflow-auto font-mono text-sm whitespace-pre-wrap [overflow-wrap:anywhere]"
      >
        {kind === "diff"
          ? text.split("\n").map((line, i) => (
              <span
                key={i}
                className={
                  line.startsWith("+")
                    ? "text-green-700 dark:text-green-400"
                    : line.startsWith("-")
                      ? "text-red-700 dark:text-red-400"
                      : undefined
                }
              >
                {i > 0 ? "\n" : ""}
                {line}
              </span>
            ))
          : text}
      </pre>
    </div>
  );
}
