"use client";

import { cva } from "class-variance-authority";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

export type RunStatus = "idle" | "running" | "stopped" | "error" | "done";
export type RunMode = "chat" | "act";
export type RunPermission = "ask" | "edits" | "full";

export type RunSteer = { at: number; text: string };
export type RunQueued = { id: string; text: string };

export type RunControlsProps = {
  agent?: { id: string; name: string };
  prompt?: string;
  answer?: string;
  status?: RunStatus;
  steers?: RunSteer[];
  queue?: RunQueued[];
  mode?: RunMode;
  defaultMode?: RunMode;
  onModeChange?: (mode: RunMode) => void;
  permission?: RunPermission;
  defaultPermission?: RunPermission;
  onPermissionChange?: (permission: RunPermission) => void;
  context?: number;
  took?: number;
  onSend?: (text: string) => void;
  onSteer?: (text: string) => void;
  onQueue?: (text: string) => void;
  onUnqueue?: (id: string) => void;
  onStop?: () => void;
  onResume?: () => void;
  onRetry?: () => void;
  onDismiss?: () => void;
  placeholder?: string;
  className?: string;
};

const svg = (children: ReactNode, size = 16) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    {children}
  </svg>
);
const IconUp = () =>
  svg(
    <>
      <path d="M12 5.5V19" />
      <path d="M18 11C18 11 13.5811 5.00001 12 5C10.4188 4.99999 6 11 6 11" />
    </>,
  );
const IconStop = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" className="block flex-none" aria-hidden="true">
    <rect x="6" y="6" width="12" height="12" rx="3" fill="currentColor" />
  </svg>
);
const IconPlay = () =>
  svg(
    <path d="M18.8906 12.846C18.5371 14.189 16.8667 15.138 13.5257 17.0361C10.296 18.8709 8.6812 19.7884 7.37983 19.4196C6.8418 19.2671 6.35159 18.9776 5.95624 18.5787C5 17.6139 5 15.7426 5 12C5 8.2574 5 6.3861 5.95624 5.42132C6.35159 5.02245 6.8418 4.73288 7.37983 4.58042C8.6812 4.21165 10.296 5.12907 13.5257 6.96393C16.8667 8.86197 18.5371 9.811 18.8906 11.154C19.0365 11.7084 19.0365 12.2916 18.8906 12.846Z" />,
    14,
  );
const IconRetry = () =>
  svg(
    <path d="M20.0092 2V5.13219C20.0092 5.42605 19.6418 5.55908 19.4537 5.33333C17.6226 3.2875 14.9617 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12" />,
    14,
  );
const IconClose = () => svg(<path d="M18 6L6.00081 17.9992M17.9992 18L6 6.00085" />, 14);
const IconSteer = () =>
  svg(
    <>
      <path d="M4 3V5.07692C4 7.07786 4 8.07833 4.14533 8.91545C4.94529 13.5235 8.90656 17.1376 13.9574 17.8674C14.8749 18 16.8068 18 19 18" />
      <path d="M17 21C17.6068 20.4102 20 18.8403 20 18C20 17.1597 17.6068 15.5898 17 15" />
    </>,
    14,
  );
const IconQueue = () =>
  svg(
    <>
      <path d="M18 18H6C5.05719 18 4.58579 18 4.29289 17.7071C4 17.4142 4 16.9428 4 16C4 15.0572 4 14.5858 4.29289 14.2929C4.58579 14 5.05719 14 6 14H18C18.9428 14 19.4142 14 19.7071 14.2929C20 14.5858 20 15.0572 20 16C20 16.9428 20 17.4142 19.7071 17.7071C19.4142 18 18.9428 18 18 18Z" />
      <path d="M4 10H20" />
      <path d="M4 6H20" />
    </>,
    14,
  );
const IconChevron = () =>
  svg(<path d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9" />, 12);
const IconCheck = () => svg(<path d="M5 14L8.5 17.5L19 6.5" />, 14);
const IconShield = () =>
  svg(
    <path d="M18.7088 3.49534C16.8165 2.55382 14.5009 2 12 2C9.4991 2 7.1835 2.55382 5.29116 3.49534C4.36318 3.95706 3.89919 4.18792 3.4496 4.91378C3 5.63965 3 6.34248 3 7.74814V11.2371C3 16.9205 7.54236 20.0804 10.173 21.4338C10.9067 21.8113 11.2735 22 12 22C12.7265 22 13.0933 21.8113 13.8269 21.4338C16.4576 20.0804 21 16.9205 21 11.2371L21 7.74814C21 6.34249 21 5.63966 20.5504 4.91378C20.1008 4.18791 19.6368 3.95706 18.7088 3.49534Z" />,
  );
const IconEdit = () =>
  svg(
    <>
      <path d="M16.4249 4.60509L17.4149 3.6151C18.2351 2.79497 19.5648 2.79497 20.3849 3.6151C21.205 4.43524 21.205 5.76493 20.3849 6.58507L19.3949 7.57506M16.4249 4.60509L9.76558 11.2644C9.25807 11.772 8.89804 12.4078 8.72397 13.1041L8 16L10.8959 15.276C11.5922 15.102 12.228 14.7419 12.7356 14.2344L19.3949 7.57506M16.4249 4.60509L19.3949 7.57506" />
      <path d="M18.9999 13.5C18.9999 16.7875 18.9999 18.4312 18.092 19.5376C17.9258 19.7401 17.7401 19.9258 17.5375 20.092C16.4312 21 14.7874 21 11.4999 21H11C7.22876 21 5.34316 21 4.17159 19.8284C3.00003 18.6569 3 16.7712 3 13V12.5C3 9.21252 3 7.56879 3.90794 6.46244C4.07417 6.2599 4.2599 6.07417 4.46244 5.90794C5.56879 5 7.21252 5 10.5 5" />
    </>,
  );
const IconFlash = () =>
  svg(
    <path d="M5.22576 11.3294L12.224 2.34651C12.7713 1.64397 13.7972 2.08124 13.7972 3.01707V9.96994C13.7972 10.5305 14.1995 10.985 14.6958 10.985H18.0996C18.8729 10.985 19.2851 12.0149 18.7742 12.6706L11.776 21.6535C11.2287 22.356 10.2028 21.9188 10.2028 20.9829V14.0301C10.2028 13.4695 9.80048 13.015 9.3042 13.015H5.90035C5.12711 13.015 4.71494 11.9851 5.22576 11.3294Z" />,
  );

const PERMISSIONS: { id: RunPermission; label: string; hint: string; icon: () => ReactNode }[] = [
  { id: "ask", label: "Ask first", hint: "Asks before every change", icon: IconShield },
  { id: "edits", label: "Auto-edit", hint: "Edits files, asks for the rest", icon: IconEdit },
  { id: "full", label: "Full access", hint: "Runs commands without asking", icon: IconFlash },
];

function AgentMark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      data-slot="run-controls-mark"
      className="grid size-4 flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]"
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-info transition-opacity duration-[240ms] ease-out motion-reduce:transition-none",
            busy
              ? cn(
                  "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
                  on ? "opacity-100" : "opacity-[0.16]",
                )
              : on
                ? "opacity-100"
                : "opacity-0",
          )}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
}

const actionButtonVariants = cva(
  "m-0 inline-flex h-7 cursor-pointer items-center gap-[5px] rounded-[7px] border-0 ps-[7px] pe-[9px] text-[12.5px] font-medium transition-[background-color,color,opacity] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
  {
    variants: {
      variant: {
        ghost: "bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
        main: "bg-primary text-primary-foreground hover:opacity-90 forced-colors:border forced-colors:border-[ButtonText]",
      },
    },
    defaultVariants: {
      variant: "ghost",
    },
  },
);

const composerButtonVariants = cva(
  "m-0 inline-flex h-7 flex-none cursor-pointer items-center gap-[5px] rounded-[7px] border-0 ps-2 pe-2.5 text-[12.5px] font-medium transition-[background-color,color,opacity] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
  {
    variants: {
      variant: {
        ghost: "bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
        solid:
          "bg-primary text-primary-foreground hover:opacity-90 forced-colors:border forced-colors:border-[ButtonText]",
      },
    },
    defaultVariants: {
      variant: "ghost",
    },
  },
);

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "word" })
    : null;
const words = (s: string) => {
  if (!s.trim()) return 0;
  if (!segmenter) return s.trim().split(/\s+/).length;
  let n = 0;
  for (const w of segmenter.segment(s)) if (w.isWordLike) n++;
  return n;
};

const clock = (s: number) => {
  const t = Math.max(0, Math.round(s));
  const two = (v: number) => String(v).padStart(2, "0");
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(t % 60)}` : `${m}:${two(t % 60)}`;
};

export function RunControls({
  agent = { id: "agent", name: "Agent" },
  prompt,
  answer = "",
  status = "idle",
  steers = [],
  queue = [],
  mode: modeProp,
  defaultMode = "act",
  onModeChange,
  permission: permProp,
  defaultPermission = "ask",
  onPermissionChange,
  context,
  took,
  onSend,
  onSteer,
  onQueue,
  onUnqueue,
  onStop,
  onResume,
  onRetry,
  onDismiss,
  placeholder,
  className,
}: RunControlsProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [innerMode, setInnerMode] = useState(defaultMode);
  const mode = modeProp ?? innerMode;
  const setMode = (m: RunMode) => {
    setInnerMode(m);
    onModeChange?.(m);
  };
  const [innerPerm, setInnerPerm] = useState(defaultPermission);
  const permission = permProp ?? innerPerm;
  const setPermission = (p: RunPermission) => {
    setInnerPerm(p);
    onPermissionChange?.(p);
  };

  const running = status === "running";
  const cut = status === "stopped" || status === "error";
  const [text, setText] = useState("");
  const has = text.trim().length > 0;

  const field = useRef<HTMLTextAreaElement>(null);
  const clear = () => {
    setText("");
    field.current?.focus();
  };
  const send = () => {
    if (!has) return;
    onSend?.(text.trim());
    clear();
  };
  const steer = () => {
    if (!has) return;
    onSteer?.(text.trim());
    clear();
  };
  const queueIt = () => {
    if (!has) return;
    onQueue?.(text.trim());
    clear();
  };
  const onFieldKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (running) (e.altKey ? queueIt : steer)();
      else send();
    }
  };

  const onRootKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape" && running && !menu) {
      e.preventDefault();
      onStop?.();
    }
  };

  const log = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  useLayoutEffect(() => {
    const el = log.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [answer, steers.length, status, prompt]);
  const onLogScroll = () => {
    const el = log.current;
    if (el) pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
  };
  useEffect(() => {
    pinned.current = true;
  }, [prompt]);

  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    const items = () => [
      ...(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitemradio]") ?? []),
    ];
    items()
      .find((i) => i.getAttribute("aria-checked") === "true")
      ?.focus();
    const away = (e: PointerEvent) => {
      if (
        !menuRef.current?.contains(getEventTarget(e) as Node) &&
        !trigger.current?.contains(getEventTarget(e) as Node)
      )
        setMenu(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [menu]);
  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [
      ...(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitemradio]") ?? []),
    ];
    const i = items.indexOf(getActiveElement() as HTMLElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      items[e.key === "Home" ? 0 : items.length - 1]?.focus();
    } else if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.preventDefault();
      e.stopPropagation();
      setMenu(false);
      if (e.key === "Escape") trigger.current?.focus();
    }
  };
  const pick = (p: RunPermission) => {
    setPermission(p);
    setMenu(false);
    trigger.current?.focus();
  };
  const perm = PERMISSIONS.find((p) => p.id === permission) ?? PERMISSIONS[0];

  const onModeKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const next = mode === "chat" ? "act" : "chat";
    setMode(next);
    (e.currentTarget.querySelector(`[data-mode="${next}"]`) as HTMLElement | null)?.focus();
  };

  const marks = [...steers].filter((s) => s.at <= answer.length).sort((a, b) => a.at - b.at);
  const parts: ReactNode[] = [];
  let from = 0;
  marks.forEach((s, i) => {
    parts.push(<span key={`t${i}`}>{answer.slice(from, s.at)}</span>);
    parts.push(
      <span
        key={`s${i}`}
        data-slot="run-controls-steer"
        className="mx-1 inline-flex max-w-full items-center gap-1 rounded-full bg-info-soft ps-[5px] pe-[7px] align-[1px] text-xs leading-5 whitespace-nowrap text-info motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:zoom-in-90 motion-safe:blur-in-3 motion-safe:animation-duration-[560ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
        title={`You steered: ${s.text}`}
      >
        <IconSteer />
        <span className="truncate">{s.text}</span>
      </span>,
    );
    from = s.at;
  });
  parts.push(<span key="end">{answer.slice(from)}</span>);

  const state =
    status === "running"
      ? answer
        ? marks.length
          ? "Writing · steered"
          : "Writing"
        : "Thinking"
      : status === "stopped"
        ? "Stopped"
        : status === "error"
          ? "Connection lost"
          : status === "done"
            ? "Done"
            : "";
  const n = words(answer);
  const ctx = context === undefined ? null : Math.min(1, Math.max(0, context));
  const R = 6;
  const C = 2 * Math.PI * R;

  return (
    <section
      data-slot="run-controls"
      className={cn(
        "@container box-border flex w-full min-w-0 flex-col rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 text-foreground antialiased shadow-card forced-colors:border-[CanvasText]",
        className,
      )}
      data-status={status}
      onKeyDown={onRootKey}
      aria-label={`${agent.name} run`}
    >
      <div
        ref={log}
        data-slot="run-controls-log"
        className="no-scrollbar relative h-[252px] overflow-y-auto overscroll-contain rounded-t-[inherit] px-4 pt-4 pb-2 outline-none [mask:linear-gradient(transparent,#000_20px)] [-webkit-mask:linear-gradient(transparent,#000_20px)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring @max-[420px]:h-[280px] @max-[420px]:px-3 @max-[420px]:pt-3.5 @max-[420px]:pb-2 [&::-webkit-scrollbar]:hidden"
        onScroll={onLogScroll}
        tabIndex={0}
        role="region"
        aria-label="Conversation"
      >
        {prompt ? (
          <div
            data-slot="run-controls-turn"
            className="flex min-h-full flex-col motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:blur-in-2 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
            key={prompt}
          >
            <p
              data-slot="run-controls-prompt"
              className="m-0 max-w-[82%] self-end rounded-panel rounded-ee-[4px] bg-muted/70 px-3 py-[7px] whitespace-pre-wrap [overflow-wrap:anywhere] shadow-[inset_0_0_0_0.5px_var(--border)]"
            >
              {prompt}
            </p>
            <div
              data-slot="run-controls-agent"
              className="mt-3.5 flex h-5 items-center gap-2 text-xs leading-4"
            >
              <AgentMark id={agent.id} busy={running} />
              <span className="min-w-0 truncate font-medium text-foreground" title={agent.name}>
                {agent.name}
              </span>
              <span
                className={cn(
                  "flex-none",
                  status === "error" ? "text-destructive" : "text-muted-foreground",
                )}
                data-tone={status === "error" ? "alert" : undefined}
              >
                {state}
              </span>
            </div>
            <div
              data-slot="run-controls-answer"
              className="mt-1.5 flex-1 ps-6 whitespace-pre-wrap text-foreground [overflow-wrap:anywhere] @max-[420px]:ps-0"
              data-empty={answer ? undefined : ""}
            >
              {answer ? (
                parts
              ) : running ? (
                <span className="inline-flex gap-1 pt-1.5" aria-hidden="true">
                  <i className="size-[5px] rounded-full bg-muted-foreground/60 motion-safe:animate-thinking-dot" />
                  <i
                    className="size-[5px] rounded-full bg-muted-foreground/60 motion-safe:animate-thinking-dot"
                    style={{ animationDelay: "0.15s" }}
                  />
                  <i
                    className="size-[5px] rounded-full bg-muted-foreground/60 motion-safe:animate-thinking-dot"
                    style={{ animationDelay: "0.3s" }}
                  />
                </span>
              ) : null}
              {running && answer && (
                <span
                  className="ms-0.5 inline-block h-3.5 w-[7px] rounded-[2px] bg-foreground align-[-2px] motion-safe:animate-caret-blink"
                  aria-hidden="true"
                />
              )}
              {cut && answer && (
                <span
                  className={cn(
                    "ms-[3px] inline-block h-3.5 w-0.5 rounded-[1px] align-[-2px]",
                    status === "error" ? "bg-destructive" : "bg-muted-foreground/50",
                  )}
                  data-tone={status === "error" ? "alert" : undefined}
                  aria-hidden="true"
                />
              )}
            </div>
            <div
              data-slot="run-controls-after"
              className="mt-2.5 flex min-h-7 items-center justify-between gap-2 ps-6 @max-[420px]:flex-wrap @max-[420px]:ps-0"
            >
              {running ? (
                <span
                  className="min-w-0 truncate text-xs leading-4 text-muted-foreground motion-safe:animate-[fade-in_240ms_ease_both] [@media(hover:none)_and_(pointer:coarse)]:hidden"
                  data-keys=""
                >
                  <kbd className="me-0.5 inline-block min-w-5 rounded-[4px] bg-muted/80 px-1 text-center font-sans text-[11px] shadow-[inset_0_0_0_0.5px_var(--input)]">
                    Esc
                  </kbd>{" "}
                  to stop
                </span>
              ) : cut ? (
                <>
                  <span className="min-w-0 truncate text-xs leading-4 text-muted-foreground motion-safe:animate-[fade-in_240ms_ease_both]">
                    {n === 0
                      ? "Stopped before it answered"
                      : status === "error"
                        ? "Stopped mid-answer"
                        : `Stopped at ${n} ${n === 1 ? "word" : "words"}`}
                  </span>
                  <span className="flex flex-none gap-0.5 motion-safe:animate-[fade-in_240ms_ease_both]">
                    <button
                      type="button"
                      className={actionButtonVariants({ variant: "main" })}
                      data-main=""
                      onClick={onResume}
                    >
                      <IconPlay />
                      Resume
                    </button>
                    <button
                      type="button"
                      className={actionButtonVariants({ variant: "ghost" })}
                      onClick={onRetry}
                    >
                      <IconRetry />
                      Retry
                    </button>
                    <button
                      type="button"
                      className={actionButtonVariants({ variant: "ghost" })}
                      onClick={onDismiss}
                    >
                      <IconClose />
                      Dismiss
                    </button>
                  </span>
                </>
              ) : status === "done" ? (
                <>
                  <span className="min-w-0 truncate text-xs leading-4 text-muted-foreground motion-safe:animate-[fade-in_240ms_ease_both]">
                    {took !== undefined ? `Done in ${clock(took)}` : "Done"}
                  </span>
                  <span className="flex flex-none gap-0.5 motion-safe:animate-[fade-in_240ms_ease_both]">
                    <button
                      type="button"
                      className={actionButtonVariants({ variant: "ghost" })}
                      onClick={onRetry}
                    >
                      <IconRetry />
                      Retry
                    </button>
                  </span>
                </>
              ) : null}
            </div>
          </div>
        ) : (
          <div
            data-slot="run-controls-empty"
            className="grid h-full place-items-center content-center gap-2.5 px-6 text-center text-muted-foreground"
          >
            <AgentMark id={agent.id} />
            <p className="m-0">Ask {agent.name} anything – steer it or stop it while it works.</p>
          </div>
        )}
      </div>

      <div data-slot="run-controls-composer" className="rounded-lg bg-muted/65 p-1">
        {queue.length > 0 && (
          <ul
            data-slot="run-controls-queue"
            className={cn(
              "no-scrollbar m-0 grid max-h-[128px] list-none grid-cols-[minmax(0,1fr)] overflow-y-auto overscroll-contain px-1 pt-0.5 pb-1 [&::-webkit-scrollbar]:hidden",
              queue.length > 4 &&
                "[mask:linear-gradient(#000_calc(100%-16px),transparent)] [-webkit-mask:linear-gradient(#000_calc(100%-16px),transparent)]",
            )}
            data-more={queue.length > 4 ? "" : undefined}
            aria-label="Queued messages"
          >
            {queue.map((q, i) => (
              <li
                key={q.id}
                data-slot="run-controls-queued"
                className="flex h-[30px] items-center gap-2 ps-2 pe-0.5 text-[12.5px] text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
              >
                <IconQueue />
                <span className="min-w-0 flex-1 truncate text-foreground" title={q.text}>
                  {q.text}
                </span>
                <span className="flex-none text-[11.5px] text-muted-foreground tabular-nums">
                  {i === 0 ? "Next" : `#${i + 1}`}
                </span>
                <button
                  type="button"
                  className="m-0 grid size-6 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                  aria-label={`Remove “${q.text}” from the queue`}
                  onClick={() => onUnqueue?.(q.id)}
                >
                  <IconClose />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div
          data-slot="run-controls-write"
          className="cursor-text rounded-md bg-card px-2 pt-2.5 pb-2 shadow-[0_0_0_0.5px_var(--border),0_1px_2px_rgba(0,0,0,0.04)] transition-shadow duration-150 ease-out focus-within:shadow-[0_0_0_1px_var(--input),0_1px_2px_rgba(0,0,0,0.04)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
          onClick={() => field.current?.focus()}
        >
          <textarea
            ref={field}
            data-slot="run-controls-field"
            className="no-scrollbar m-0 block h-10 w-full resize-none border-0 bg-transparent px-1 [font:inherit] text-foreground caret-info outline-none placeholder:text-muted-foreground/70 placeholder:opacity-100 [&::-webkit-scrollbar]:hidden"
            rows={2}
            value={text}
            placeholder={
              placeholder ?? (running ? "Steer the agent, or queue what's next…" : "Ask the agent…")
            }
            aria-label={running ? "Steer or queue a message" : "Message"}
            aria-describedby={`${uid}-keys`}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onFieldKey}
          />
          <span id={`${uid}-keys`} className="sr-only">
            {running
              ? "Enter steers the agent now, Option Enter queues the message, Escape stops the run"
              : "Enter sends, Shift Enter adds a line"}
          </span>

          <div
            data-slot="run-controls-tools"
            className="mt-2 flex items-center justify-between gap-2 @max-[420px]:relative"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <div
                data-slot="run-controls-mode"
                className="flex flex-none rounded-[7px] bg-muted/80 p-0.5 shadow-[inset_0_0_0_0.5px_var(--border)]"
                role="radiogroup"
                aria-label="Mode"
                onKeyDown={onModeKey}
              >
                {(["chat", "act"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    data-mode={m}
                    aria-checked={mode === m}
                    tabIndex={mode === m ? 0 : -1}
                    className={cn(
                      "m-0 h-6 cursor-pointer rounded-[5px] border-0 px-2.5 text-[12.5px] font-medium [transition:background-color_180ms_ease,color_180ms_ease,box-shadow_180ms_ease] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
                      mode === m
                        ? "bg-card text-foreground shadow-xs forced-colors:border forced-colors:border-[Highlight]"
                        : "bg-transparent text-muted-foreground hover:text-foreground",
                    )}
                    onClick={(e) => {
                      e.stopPropagation();
                      setMode(m);
                    }}
                  >
                    {m === "chat" ? "Chat" : "Act"}
                  </button>
                ))}
              </div>

              <div className="relative min-w-0 @max-[420px]:static">
                <button
                  ref={trigger}
                  type="button"
                  data-slot="run-controls-permission"
                  className={cn(
                    "m-0 inline-flex h-7 max-w-full cursor-pointer items-center gap-1.5 rounded-[7px] border-0 px-2 text-[12.5px] whitespace-nowrap transition-[background-color,color,opacity] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-45 motion-reduce:transition-none",
                    permission === "full"
                      ? cn(
                          "text-destructive enabled:hover:bg-destructive-soft",
                          menu ? "bg-destructive-soft" : "bg-transparent",
                        )
                      : cn(
                          "text-muted-foreground enabled:hover:bg-muted/70 enabled:hover:text-foreground",
                          menu ? "bg-muted/70 text-foreground" : "bg-transparent",
                        ),
                  )}
                  data-tone={permission === "full" ? "alert" : undefined}
                  aria-label={`Permissions: ${perm.label}`}
                  aria-haspopup="menu"
                  aria-expanded={menu}
                  aria-controls={`${uid}-menu`}
                  disabled={mode === "chat"}
                  title={
                    mode === "chat" ? "Chat only answers – it never changes anything" : perm.hint
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenu((v) => !v);
                  }}
                >
                  <perm.icon />
                  <span className="truncate @max-[420px]:hidden">{perm.label}</span>
                  <IconChevron />
                </button>
                {menu && (
                  <div
                    ref={menuRef}
                    id={`${uid}-menu`}
                    data-slot="run-controls-menu"
                    className="absolute bottom-[calc(100%+6px)] start-0 z-10 grid w-[272px] origin-bottom-left rounded-lg border border-border/70 bg-popover p-1 text-popover-foreground shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both [&:dir(rtl)]:origin-bottom-right @max-[420px]:w-[min(272px,calc(100cqw-24px))] forced-colors:border-[CanvasText]"
                    role="menu"
                    aria-label="What the agent may do"
                    onKeyDown={onMenuKey}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {PERMISSIONS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={p.id === permission}
                        tabIndex={-1}
                        className="m-0 flex cursor-pointer items-center gap-2.5 rounded-sm border-0 bg-transparent px-2 py-1.5 text-start transition-colors duration-[120ms] ease-out hover:bg-muted/70 focus-visible:bg-muted/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                        data-tone={p.id === "full" ? "alert" : undefined}
                        onClick={() => pick(p.id)}
                      >
                        <span
                          className={cn(
                            "grid w-4 place-items-center",
                            p.id === "full" ? "text-destructive" : "text-muted-foreground",
                          )}
                        >
                          <p.icon />
                        </span>
                        <span className="grid min-w-0 flex-1">
                          <span className="text-[13px] text-foreground">{p.label}</span>
                          <span className="text-xs leading-4 text-muted-foreground">{p.hint}</span>
                        </span>
                        <span className="grid w-4 place-items-center text-foreground">
                          {p.id === permission && <IconCheck />}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex min-w-0 flex-none items-center gap-1.5">
              {ctx !== null && (
                <span
                  data-slot="run-controls-context"
                  className={cn(
                    "inline-flex h-7 items-center gap-[5px] px-1.5 text-xs tabular-nums",
                    ctx >= 0.8 ? "text-warning" : "text-muted-foreground",
                  )}
                  data-high={ctx >= 0.8 ? "" : undefined}
                  title={`${Math.round(ctx * 100)}% of the context window in use`}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    className="block flex-none"
                    aria-hidden="true"
                  >
                    <circle
                      cx="8"
                      cy="8"
                      r={R}
                      className="fill-none stroke-border [stroke-width:2]"
                    />
                    <circle
                      cx="8"
                      cy="8"
                      r={R}
                      className={cn(
                        "fill-none [stroke-linecap:round] [stroke-width:2] [transition:stroke-dasharray_400ms_cubic-bezier(0.22,1,0.36,1),stroke_200ms_ease] motion-reduce:transition-none",
                        ctx >= 0.8 ? "stroke-warning" : "stroke-muted-foreground",
                      )}
                      strokeDasharray={`${C * ctx} ${C}`}
                      transform="rotate(-90 8 8)"
                    />
                  </svg>
                  <span className="@max-[420px]:hidden">{Math.round(ctx * 100)}%</span>
                  <span className="sr-only"> of the context in use</span>
                </span>
              )}

              {running && has ? (
                <>
                  <button
                    type="button"
                    data-slot="run-controls-queue-btn"
                    className={composerButtonVariants({ variant: "ghost" })}
                    onClick={(e) => (e.stopPropagation(), queueIt())}
                    title="Queue for when the run is done (⌥ Enter)"
                  >
                    <IconQueue />
                    Queue
                  </button>
                  <button
                    type="button"
                    data-slot="run-controls-steer-btn"
                    className={composerButtonVariants({ variant: "solid" })}
                    data-solid=""
                    onClick={(e) => (e.stopPropagation(), steer())}
                    title="Steer the agent now (Enter)"
                  >
                    <IconSteer />
                    Steer
                  </button>
                </>
              ) : running ? (
                <button
                  type="button"
                  data-slot="run-controls-stop"
                  className="m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-full border-0 bg-primary p-0 text-primary-foreground [transition:background-color_160ms_ease,opacity_160ms_ease,transform_160ms_cubic-bezier(0.22,1,0.36,1)] enabled:active:scale-[0.92] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[ButtonText]"
                  data-stop=""
                  aria-label="Stop the run (Esc)"
                  title="Stop (Esc)"
                  onClick={(e) => (e.stopPropagation(), onStop?.())}
                >
                  <IconStop />
                </button>
              ) : (
                <button
                  type="button"
                  data-slot="run-controls-send"
                  className="m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-full border-0 bg-primary p-0 text-primary-foreground [transition:background-color_160ms_ease,opacity_160ms_ease,transform_160ms_cubic-bezier(0.22,1,0.36,1)] enabled:active:scale-[0.92] disabled:cursor-default disabled:bg-muted disabled:text-muted-foreground/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[ButtonText]"
                  aria-label="Send (Enter)"
                  title="Send (Enter)"
                  disabled={!has}
                  onClick={(e) => (e.stopPropagation(), send())}
                >
                  <IconUp />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {state && `${agent.name}: ${state}`}
        {queue.length ? `, ${queue.length} queued` : ""}
      </p>
    </section>
  );
}
