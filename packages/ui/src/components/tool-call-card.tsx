"use client";

import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { copyText } from "../internal/copy-text";

export type ToolCallStatus = "running" | "success" | "error";

export type ToolCallCardProps = {
  name: string;
  summary?: ReactNode;
  icon?: ReactNode;
  status: ToolCallStatus;
  args?: unknown;
  result?: unknown;
  error?: string;
  startedAt?: number;
  duration?: number;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  openOnError?: boolean;
  onRetry?: () => void;
  maxCodeHeight?: number;
  className?: string;
};

export type ToolCallGroupProps = {
  children: ReactNode;
  label?: string;
  runningLabel?: string;
  duration?: number;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

export function ToolCallCard({
  name,
  summary,
  icon,
  status,
  args,
  result,
  error,
  startedAt,
  duration,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  openOnError = true,
  onRetry,
  maxCodeHeight = 220,
  className,
}: ToolCallCardProps) {
  const id = useId();
  const [openState, setOpenState] = useState(defaultOpen);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };

  const [prevStatus, setPrevStatus] = useState(status);
  const [autoOpened, setAutoOpened] = useState(false);
  if (status !== prevStatus) {
    setPrevStatus(status);
    if (openProp === undefined && openOnError) {
      if (status === "error" && !openState) {
        setOpenState(true);
        setAutoOpened(true);
      } else if (prevStatus === "error" && autoOpened) {
        setOpenState(false);
        setAutoOpened(false);
      }
    }
  }

  const measured = useStopwatch(status === "running", startedAt, false);
  const ms = status === "running" ? (measured ?? 0) : (duration ?? measured);

  const announce =
    status === "running"
      ? `${name} running`
      : status === "success"
        ? `${name} finished`
        : `${name} failed${error ? `: ${error}` : ""}`;

  return (
    <div
      data-slot="tool-call-card"
      data-status={status}
      data-open={open || undefined}
      className={cn(
        "@container relative min-w-0 rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 text-foreground antialiased shadow-xs",
        className,
      )}
    >
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>

      <button
        type="button"
        data-slot="tool-call-head"
        aria-expanded={open}
        aria-controls={`${id}-body`}
        onClick={() => {
          setAutoOpened(false);
          setOpen(!open);
        }}
        className={cn(
          "group/head flex min-h-11 w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-3.5 text-start transition-colors duration-150 hover:bg-muted/35 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[360px]:gap-2 @max-[360px]:px-3 [@media(pointer:coarse)]:min-h-[52px]",
          open ? "rounded-t-[9px] rounded-b-none" : "rounded-[9px]",
        )}
      >
        <span
          aria-hidden="true"
          className="grid size-4 flex-none place-items-center text-muted-foreground [&_svg]:size-4 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round] [&_svg]:[stroke-width:1.4]"
        >
          {icon ?? <WrenchIcon />}
        </span>
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <code
            title={name}
            className="max-w-[55%] flex-[0_1_auto] truncate font-mono text-xs font-medium tracking-normal text-foreground"
          >
            {name}
          </code>
          {summary != null && (
            <span
              dir="auto"
              title={typeof summary === "string" ? summary : undefined}
              className="min-w-0 flex-[1_1_0] truncate text-muted-foreground"
            >
              {summary}
            </span>
          )}
        </span>
        <span
          key={status}
          className={cn(
            "inline-flex flex-none items-center gap-1.5 text-xs leading-4 whitespace-nowrap tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:duration-300 motion-safe:fill-mode-both",
            status === "error" ? "font-medium text-destructive" : "text-muted-foreground",
          )}
        >
          {status === "running" && <StatusSpinner />}
          {status === "success" && <SuccessIcon />}
          {status === "error" && <ErrorIcon />}
          <span>
            {status === "error" ? "Failed" : ms != null ? formatMs(ms, status === "running") : null}
          </span>
        </span>
        <Chevron open={open} />
      </button>

      <div
        id={`${id}-body`}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-350 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="grid gap-3.5 border-t border-border/70 px-3.5 pt-3 pb-3.5 @max-[360px]:p-3">
            {status === "error" && (
              <div className="flex min-h-11 items-center gap-2 rounded-md border border-destructive/20 bg-destructive-soft/80 py-2 pr-2 pl-3 text-destructive">
                <span className="mt-1.5 flex-none self-start">
                  <ErrorIcon size={16} />
                </span>
                <p
                  dir="auto"
                  className="m-0 max-h-[200px] min-w-0 flex-1 overflow-y-auto overscroll-contain text-[13px] leading-5 whitespace-pre-line [overflow-wrap:anywhere]"
                >
                  {error ?? "The tool call failed."}
                </p>
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="group/retry inline-flex h-7 flex-none cursor-pointer items-center gap-1.5 rounded-sm border border-border bg-card pr-2.5 pl-1.5 text-[13px] leading-5 font-medium text-foreground shadow-xs transition-colors duration-150 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                  >
                    <svg
                      viewBox="0 0 16 16"
                      aria-hidden="true"
                      className="size-4 fill-none stroke-muted-foreground [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.5] transition-transform duration-200 group-active/retry:-rotate-60 motion-reduce:transition-none"
                    >
                      <path d="M2.75 8a5.25 5.25 0 1 0 1.6-3.77" />
                      <path d="M2.5 2.5v2.75h2.75" />
                    </svg>
                    Retry
                  </button>
                )}
              </div>
            )}
            {args !== undefined && (
              <CodeSection label="Arguments" value={args} cap={maxCodeHeight} />
            )}
            {result !== undefined ? (
              <CodeSection label="Result" value={result} cap={maxCodeHeight} />
            ) : status === "running" ? (
              <div className="grid min-w-0 gap-1.5">
                <div className="flex min-h-7 items-center justify-between gap-2">
                  <span className="text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground uppercase">
                    Result
                  </span>
                </div>
                <p className="m-0 text-xs leading-4 text-muted-foreground">Waiting for result…</p>
              </div>
            ) : null}
            {args === undefined && result === undefined && status === "success" && (
              <p className="m-0 text-xs leading-4 text-muted-foreground">No arguments or result.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ToolCallGroup({
  children,
  label,
  runningLabel = "Using tools…",
  duration,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  className,
}: ToolCallGroupProps) {
  const id = useId();
  const [openState, setOpenState] = useState(defaultOpen);
  const open = openProp ?? openState;

  const calls = Children.toArray(children)
    .filter(isValidElement)
    .map((child) => (child as ReactElement<Partial<ToolCallCardProps>>).props);
  const running = calls.some((call) => call.status === "running");
  const failed = calls.filter((call) => call.status === "error").length;

  const since = calls.reduce<number | undefined>(
    (min, call) =>
      call.status === "running" && call.startedAt != null && (min == null || call.startedAt < min)
        ? call.startedAt
        : min,
    undefined,
  );
  const measured = useStopwatch(running, since, true);
  const sum =
    calls.length && calls.every((call) => call.duration != null)
      ? calls.reduce((total, call) => total + (call.duration ?? 0), 0)
      : null;
  const ms = running ? measured : (duration ?? sum ?? measured);

  const count = `Used ${calls.length.toLocaleString("en-US")} ${calls.length === 1 ? "tool" : "tools"}`;
  const title = running ? runningLabel : (label ?? count);
  const icons = calls.slice(-3);

  return (
    <div
      data-slot="tool-call-group"
      data-running={running || undefined}
      data-open={open || undefined}
      className={cn(
        "grid min-w-0 font-sans text-[13px] leading-5 text-foreground antialiased",
        className,
      )}
    >
      <span className="sr-only" role="status" aria-live="polite">
        {running ? runningLabel : `${count}${failed ? `, ${failed} failed` : ""}`}
      </span>

      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => {
          if (openProp === undefined) setOpenState(!open);
          onOpenChange?.(!open);
        }}
        className="group/head -ml-1.5 flex min-h-8 max-w-full cursor-pointer items-center gap-2 justify-self-start rounded-md border-0 bg-transparent py-1 pr-2.5 pl-1.5 text-start text-foreground transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
      >
        <span className="flex flex-none p-[0.5px]" aria-hidden="true">
          {icons.map((call, i) => (
            <span
              key={calls.length - icons.length + i}
              className="-ml-1 grid size-[22px] flex-none place-items-center rounded-sm border border-border/70 bg-card text-muted-foreground shadow-xs first:ml-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-300 motion-safe:fill-mode-both [&_svg]:size-3 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round] [&_svg]:[stroke-width:1.5]"
            >
              {call.icon ?? <WrenchIcon />}
            </span>
          ))}
        </span>
        <span
          key={running ? "busy" : "done"}
          className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:duration-300 motion-safe:fill-mode-both"
        >
          <span
            className={cn(
              "relative min-w-0 truncate font-medium",
              running ? "text-muted-foreground" : "text-inherit",
            )}
          >
            {title}
            {running && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 truncate bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.9)_50%,transparent_62%)] bg-[length:300%_100%] bg-no-repeat bg-clip-text text-transparent animate-[shimmer_1.8s_linear_infinite] motion-reduce:hidden"
              >
                {title}
              </span>
            )}
          </span>
          {!running && failed > 0 && (
            <span className="flex-none text-destructive">· {failed} failed</span>
          )}
          {ms != null && (
            <span className="flex-none text-muted-foreground tabular-nums">
              · {formatMs(ms, running)}
            </span>
          )}
        </span>
        <Chevron open={open} />
      </button>

      <div
        id={`${id}-list`}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-350 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="grid gap-2 pt-1.5 pb-0.5">{children}</div>
        </div>
      </div>
    </div>
  );
}

const OPEN_MAX = 640;

function CodeSection({ label, value, cap }: { label: string; value: unknown; cap: number }) {
  const { text, json } = toText(value);
  const pre = useRef<HTMLPreElement>(null);
  const [full, setFull] = useState(false);
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    const el = pre.current;
    const inner = el?.firstElementChild;
    if (!el || !inner) return;
    const measure = () => setHeight(el.scrollHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [text]);

  const capped = height > cap + 24;
  const scroll = capped && full && height > OPEN_MAX;

  return (
    <div className="grid min-w-0 gap-1.5">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <span className="text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground uppercase">
          {label}
        </span>
        <CopyButton text={text} label={label.toLowerCase()} />
      </div>
      <pre
        ref={pre}
        data-capped={(capped && !full) || undefined}
        data-scroll={scroll || undefined}
        style={capped ? { maxHeight: full ? Math.min(height, OPEN_MAX) : cap } : undefined}
        className={cn(
          "relative m-0 rounded-md border border-border/70 bg-background px-3 py-2.5 font-mono text-xs leading-[1.6] whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere] [tab-size:2] transition-[max-height] duration-350 ease-out after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-14 after:rounded-b-[7px] after:bg-linear-to-b after:from-transparent after:to-background after:opacity-0 after:transition-opacity after:duration-200 after:content-[''] motion-reduce:transition-none motion-reduce:after:transition-none dark:bg-muted dark:after:to-muted",
          scroll ? "overflow-y-auto overscroll-contain" : "overflow-hidden",
          capped && !full && "after:opacity-100",
        )}
      >
        <code className="block font-mono">{json ? highlight(text) : text}</code>
      </pre>
      {capped && (
        <button
          type="button"
          aria-expanded={full}
          onClick={() => setFull(!full)}
          className="-ml-1 cursor-pointer justify-self-start rounded-[5px] border-0 bg-transparent px-1 py-0.5 text-[12.5px] font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
        >
          {full ? "Show less" : "Show all"}
        </button>
      )}
    </div>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1400);
    return () => window.clearTimeout(t);
  }, [copied]);

  return (
    <button
      type="button"
      data-copied={copied || undefined}
      aria-label={copied ? "Copied" : `Copy ${label}`}
      title={copied ? "Copied" : `Copy ${label}`}
      onClick={() => void copyText(text).then((ok) => ok && setCopied(true))}
      className={cn(
        "relative grid size-6 cursor-pointer place-items-center rounded-sm border border-border/70 bg-card shadow-xs transition-colors duration-150 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
        copied ? "text-info" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        className={cn(
          "absolute size-4 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.4] transition-[opacity,transform,filter] duration-200 ease-out motion-reduce:transition-none",
          copied && "scale-60 opacity-0 blur-[2px]",
        )}
      >
        <rect x="5.25" y="5.25" width="8" height="8" rx="2" className="fill-current stroke-none" />
        <path d="M10.75 5.25v-1a1.5 1.5 0 0 0-1.5-1.5h-4.5a2 2 0 0 0-2 2v4.5a1.5 1.5 0 0 0 1.5 1.5h1" />
      </svg>
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        className={cn(
          "absolute size-4 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.7] transition-[opacity,transform,filter] duration-200 ease-out motion-reduce:transition-none",
          copied ? "scale-100 opacity-100 blur-none" : "scale-60 opacity-0 blur-[2px]",
        )}
      >
        <path d="M3.5 8.4 6.6 11.3 12.5 4.9" />
      </svg>
    </button>
  );
}

function StatusSpinner() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="size-3.5 flex-none fill-none [stroke-linecap:round] [stroke-linejoin:round] animate-[spin_800ms_linear_infinite] motion-reduce:animate-[spin_2.4s_linear_infinite]"
    >
      <circle cx="8" cy="8" r="5.75" className="stroke-border [stroke-width:1.6]" />
      <path d="M8 2.25a5.75 5.75 0 0 1 5.75 5.75" className="stroke-info [stroke-width:1.6]" />
    </svg>
  );
}

function SuccessIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="size-3.5 flex-none fill-none [stroke-linecap:round] [stroke-linejoin:round] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-300 motion-safe:fill-mode-both"
    >
      <circle cx="8" cy="8" r="7" className="fill-info" />
      <path
        d="M5.1 8.2 7.1 10.1 10.9 6"
        pathLength={1}
        className="stroke-info-foreground [stroke-width:1.5] [stroke-dasharray:1] [stroke-dashoffset:1] animate-[stroke-to-zero_360ms_var(--ui-ease)_160ms_forwards] motion-reduce:animate-none motion-reduce:[stroke-dashoffset:0]"
      />
    </svg>
  );
}

function ErrorIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="flex-none fill-none"
    >
      <circle cx="8" cy="8" r="7" className="fill-destructive" />
      <path
        d="M8 5v3.4M8 10.9v.1"
        className="stroke-destructive-foreground [stroke-linecap:round] [stroke-width:1.6]"
      />
    </svg>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={cn(
        "size-3.5 flex-none fill-none stroke-muted-foreground [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.2] transition-[transform,stroke] duration-300 ease-out group-hover/head:stroke-foreground motion-reduce:transition-none",
        open && "rotate-180",
      )}
    >
      <path d="M4.5 6.25 8 9.75l3.5-3.5" />
    </svg>
  );
}

function WrenchIcon() {
  return (
    <svg viewBox="0 0 16 16">
      <path d="M10.2 2.4a3.5 3.5 0 0 0-4.3 4.6L2.6 10.3a1.4 1.4 0 0 0 2 2L7.9 9a3.5 3.5 0 0 0 4.6-4.3l-2 2-1.6-.4-.4-1.6 1.7-2.3Z" />
    </svg>
  );
}

function useStopwatch(running: boolean, startedAt: number | undefined, accumulate: boolean) {
  const start = useRef<number | null>(null);
  const base = useRef(0);
  const [ms, setMs] = useState<number | null>(null);
  useEffect(() => {
    if (!running) {
      if (start.current !== null) {
        base.current += Date.now() - start.current;
        start.current = null;
        setMs(base.current);
      }
      return;
    }
    if (!accumulate) base.current = 0;
    start.current = startedAt ?? Date.now();
    const tick = () => setMs(base.current + Date.now() - (start.current ?? Date.now()));
    tick();
    const t = window.setInterval(tick, 100);
    return () => window.clearInterval(t);
  }, [running, startedAt, accumulate]);
  return ms;
}

function formatMs(ms: number, live: boolean) {
  if (!live && ms < 1000) return `${Math.max(1, Math.round(ms))}ms`;
  if (ms < 60_000) return `${(Math.floor(ms / 100) / 10).toFixed(1)}s`;
  const s = Math.floor(ms / 1000);
  if (s < 3600) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
  const h = Math.floor(s / 3600);
  if (h < 24) return `${h}h ${String(Math.floor(s / 60) % 60).padStart(2, "0")}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

function toText(value: unknown): { text: string; json: boolean } {
  if (typeof value === "string") {
    const t = value.trim();
    if (t.startsWith("{") || t.startsWith("[")) {
      try {
        return { text: JSON.stringify(JSON.parse(t), null, 2), json: true };
      } catch {
        // Keep raw string when not valid JSON.
      }
    }
    return { text: value, json: false };
  }
  try {
    const s = JSON.stringify(value, null, 2);
    return s === undefined ? { text: String(value), json: false } : { text: s, json: true };
  } catch {
    return { text: String(value), json: false };
  }
}

const TOKEN =
  /("(?:[^"\\]|\\.)*")(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

function highlight(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = new RegExp(TOKEN.source, "g");
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] && m[2]) {
      out.push(
        <span key={m.index} className="text-foreground">
          {m[1]}
        </span>,
        m[2],
      );
    } else {
      const cls = m[1]
        ? "text-[var(--ui-teal)]"
        : /^[tfn]/.test(m[0])
          ? "text-[var(--ui-violet)]"
          : "text-warning";
      out.push(
        <span key={m.index} className={cls}>
          {m[0]}
        </span>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
