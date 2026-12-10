"use client";

import { cva } from "class-variance-authority";
import {
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type AgentRunState =
  | "idle"
  | "running"
  | "waiting"
  | "paused"
  | "finished"
  | "failed"
  | "cancelled";

export type AgentStepKind = "read" | "search" | "edit" | "run" | "think" | "web";

export type AgentRunStep = {
  id: string;

  label: string;
  kind?: AgentStepKind;

  icon?: ReactNode;
  state: "queued" | "running" | "done" | "failed";

  since?: number;

  took?: number;

  tool?: string;
  detail?: string;
  output?: string;
};

export type LiveRunSummaryProps = {
  state?: AgentRunState;

  agent?: { name: string; role?: string; mark?: ReactNode };

  steps?: AgentRunStep[];

  current?: { label: string; kind?: AgentStepKind; icon?: ReactNode };

  since?: number;

  until?: number;

  pausedFor?: number;

  cost?: number;

  ask?: { title: string; command?: string; icon?: ReactNode };

  outcome?: { added?: number; removed?: number; files?: number; note?: string };

  error?: string;

  defaultFolded?: boolean;
  onPause?: () => void;
  onResume?: () => void;
  onCancel?: () => void;
  onAllow?: () => void;
  onDecline?: () => void;
  onRetry?: () => void;
  onOpenLog?: () => void;
  className?: string;
};

const SHINE_TEXT =
  "bg-[linear-gradient(90deg,var(--foreground)_0%,var(--foreground)_38%,color-mix(in_srgb,var(--foreground)_22%,transparent)_50%,var(--foreground)_62%,var(--foreground)_100%)] dark:bg-[linear-gradient(90deg,var(--foreground)_0%,var(--foreground)_38%,rgba(255,255,255,0.95)_50%,var(--foreground)_62%,var(--foreground)_100%)] bg-[position:0_0] bg-[length:300%_100%] bg-clip-text text-transparent motion-safe:animate-[shimmer_1500ms_linear_infinite] motion-reduce:bg-none motion-reduce:text-foreground";

const statePillVariants = cva(
  "inline-flex flex-none items-center gap-[5px] h-[18px] px-1.5 overflow-hidden rounded-[4px] text-[11px] font-medium leading-[18px] transition-[background-color,color] duration-300 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        idle: "bg-muted/70 text-muted-foreground",
        running: "bg-info-soft text-info",
        waiting: "bg-warning-soft text-warning",
        paused: "bg-muted/70 text-muted-foreground",
        finished: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
        cancelled: "bg-muted/70 text-muted-foreground",
      },
    },
  },
);

const doneTagVariants = cva(
  "inline-flex flex-none items-center gap-1 h-[22px] ps-1.5 pe-2 rounded-sm text-[12px] font-medium tabular-nums whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      tone: {
        done: "bg-success-soft text-success [&_svg]:[stroke-width:1.8]",
        ask: "bg-warning-soft text-warning [&_svg]:[stroke-width:1.5]",
        fail: "bg-destructive-soft text-destructive [&_svg]:[stroke-width:1.8]",
      },
    },
  },
);

const footBtnVariants = cva(
  "inline-flex items-center gap-[5px] h-[26px] rounded-[7px] border-0 bg-transparent text-[12px] font-medium whitespace-nowrap cursor-pointer transition-[background-color,color,transform,opacity] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-8 motion-reduce:transition-none motion-reduce:active:scale-100 [-webkit-tap-highlight-color:transparent]",
  {
    variants: {
      variant: {
        default: "px-2 text-foreground/80 hover:bg-muted hover:text-foreground",
        go: "px-2.5 bg-primary text-primary-foreground hover:opacity-85 forced-colors:border forced-colors:border-[Highlight]",
        quiet: "px-2 text-muted-foreground hover:bg-muted hover:text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const svg = (d: ReactNode, size = 14) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    {d}
  </svg>
);

const KIND_ICON: Record<AgentStepKind, ReactNode> = {
  read: svg(
    <>
      <path d="M4 1.75h5.25L12 4.5v9.75H4z" />
      <path d="M9 1.75V4.75h3M6.25 8h3.5M6.25 10.5h3.5" />
    </>,
    12,
  ),
  search: svg(
    <>
      <circle cx="7.25" cy="7.25" r="4.25" />
      <path d="m10.5 10.5 3.25 3.25" />
    </>,
    12,
  ),
  edit: svg(
    <>
      <path d="M10.75 2.75 13.25 5.25 6 12.5H3.5V10z" />
      <path d="m9.25 4.25 2.5 2.5" />
    </>,
    12,
  ),
  run: svg(
    <>
      <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" />
      <path d="m4.75 6.25 2 1.75-2 1.75M8.5 10h2.75" />
    </>,
    12,
  ),
  think: svg(
    <path d="M8 1.75c.4 3.1 1.6 4.4 4.75 4.75-3.15.35-4.35 1.65-4.75 4.75-.4-3.1-1.6-4.4-4.75-4.75C6.4 6.15 7.6 4.85 8 1.75z" />,
    12,
  ),
  web: svg(
    <>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M1.75 8h12.5M8 1.75c1.75 1.9 2.6 4 2.6 6.25S9.75 12.35 8 14.25C6.25 12.35 5.4 10.25 5.4 8S6.25 3.65 8 1.75z" />
    </>,
    12,
  ),
};
const KIND_NAME: Record<AgentStepKind, string> = {
  read: "Read",
  search: "Search",
  edit: "Edit",
  run: "Terminal",
  think: "Thinking",
  web: "Web",
};
const Fold = () => svg(<path d="m5 3 3 3 3-3M5 13l3-3 3 3" />, 12);
const PauseIcon = () => svg(<path d="M6 4v8M10 4v8" />, 11);
const PlayIcon = () => svg(<path d="M5.5 3.75v8.5L12 8z" />, 11);
const CancelIcon = () => svg(<path d="m5 5 6 6M11 5l-6 6" />, 11);
const CheckIcon = () => svg(<path d="m3.75 8.25 2.75 2.75 5.75-6" />, 11);
const WarnIcon = () =>
  svg(
    <>
      <path d="M7.13 2.5a1 1 0 0 1 1.74 0l5.5 9.75a1 1 0 0 1-.87 1.5H2.5a1 1 0 0 1-.87-1.5z" />
      <path d="M8 6.25v3M8 11.5v.25" />
    </>,
    11,
  );
const LogIcon = () => svg(<path d="M5.5 10.5 10.75 5.25M6 5h4.75v4.75" />, 12);
const RetryIcon = () => svg(<path d="M3.25 8a4.75 4.75 0 1 0 1.4-3.35M3.25 2.75v2.5h2.5" />, 12);

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
};
const words = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
};
const secs = (ms: number) => (ms < 10_000 ? `${(Math.max(0, ms) / 1000).toFixed(1)}s` : words(ms));
const usd = (n: number) =>
  n > 0 && n < 0.001 ? "<$0.001" : n < 1 ? `$${n.toFixed(3)}` : `$${n.toFixed(2)}`;
const num = new Intl.NumberFormat("en-US");
const LABEL: Record<AgentRunState, string> = {
  idle: "Idle",
  running: "Running",
  waiting: "Needs you",
  paused: "Paused",
  finished: "Finished",
  failed: "Failed",
  cancelled: "Cancelled",
};

function Roll({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: ReactNode;
}) {
  const last = useRef({ id, node: children });
  const [out, setOut] = useState<{ id: string; node: ReactNode } | null>(null);
  if (last.current.id !== id && out?.id !== last.current.id) setOut(last.current);
  useLayoutEffect(() => {
    last.current = { id, node: children };
  });
  return (
    <span
      className={cn(
        "inline-grid flex-1 items-center grid-cols-[minmax(0,1fr)] min-w-0 h-9 overflow-hidden",
        className,
      )}
    >
      {out && (
        <span
          key={`out-${out.id}`}
          className="col-start-1 row-start-1 flex items-center gap-[7px] min-w-0 pointer-events-none animate-out fade-out-0 slide-out-to-top-3 blur-out-2 animation-duration-[380ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] fill-mode-both motion-reduce:animation-duration-[1ms]"
          data-leaving=""
          aria-hidden="true"
          onAnimationEnd={(e) => e.target === e.currentTarget && setOut(null)}
        >
          {out.node}
        </span>
      )}
      <span
        key={id}
        className={cn(
          "col-start-1 row-start-1 flex items-center gap-[7px] min-w-0",
          out &&
            "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-3 motion-safe:blur-in-2 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
        )}
        data-coming={out ? "" : undefined}
      >
        {children}
      </span>
    </span>
  );
}

function Morph({
  id,
  className,
  layerClassName,
  children,
}: {
  id: string;
  className?: string;
  layerClassName?: string;
  children: ReactNode;
}) {
  const last = useRef({ id, node: children });
  const [out, setOut] = useState<{ id: string; node: ReactNode } | null>(null);
  if (last.current.id !== id && out?.id !== last.current.id) setOut(last.current);
  useLayoutEffect(() => {
    last.current = { id, node: children };
  });
  const cur = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number>();
  useLayoutEffect(() => {
    const w = cur.current?.offsetWidth;
    if (w != null && w !== width) setWidth(w);
  });
  return (
    <span
      className={cn(
        "inline-grid flex-none items-center [transition:width_380ms_cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
        className,
      )}
      style={{ width }}
    >
      {out && (
        <span
          key={`out-${out.id}`}
          className={cn(
            "col-start-1 row-start-1 justify-self-start inline-flex items-center gap-1 whitespace-nowrap pointer-events-none animate-out fade-out-0 zoom-out-90 blur-out-3 animation-duration-[240ms] ease-out fill-mode-both motion-reduce:animation-duration-[1ms]",
            layerClassName,
          )}
          data-leaving=""
          aria-hidden="true"
          inert
          onAnimationEnd={(e) => e.target === e.currentTarget && setOut(null)}
        >
          {out.node}
        </span>
      )}
      <span
        ref={cur}
        key={id}
        className={cn(
          "col-start-1 row-start-1 justify-self-start inline-flex items-center gap-1 whitespace-nowrap",
          out &&
            "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:blur-in-3 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
          layerClassName,
        )}
        data-coming={out ? "" : undefined}
      >
        {children}
      </span>
    </span>
  );
}

export function LiveRunSummary({
  state = "idle",
  agent = { name: "Agent" },
  steps = [],
  current,
  since,
  until,
  pausedFor = 0,
  cost,
  ask,
  outcome,
  error,
  defaultFolded = false,
  onPause,
  onResume,
  onCancel,
  onAllow,
  onDecline,
  onRetry,
  onOpenLog,
  className,
}: LiveRunSummaryProps) {
  const uid = useId();
  const [folded, setFolded] = useState(defaultFolded);
  const tile = useRef<HTMLButtonElement>(null);
  const fold = useRef<HTMLButtonElement>(null);

  const moveFocus = useRef(false);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (folded ? tile : fold).current?.focus();
  }, [folded]);
  const toggle = (next: boolean) => {
    moveFocus.current = true;
    setFolded(next);
  };

  const [pointed, setHot] = useState<string | null>(null);

  const [info, setInfo] = useState<{ id: string; from: "row" | "bar" } | null>(null);
  const hot = pointed ?? info?.id ?? null;
  const card = useRef<HTMLElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const openInfo = (id: string, from: "row" | "bar") =>
    setInfo((o) => (o?.id === id ? null : { id, from }));
  const closeInfo = (refocus: boolean) => {
    const id = info?.id;
    setInfo(null);
    if (refocus && id)
      card.current
        ?.querySelector<HTMLElement>(
          `[data-id="${CSS.escape(id)}"] [data-slot="agent-monitor-step-hit"]`,
        )
        ?.focus();
  };
  useEffect(() => {
    if (!info) return;
    pop.current
      ?.querySelector<HTMLElement>('[data-slot="agent-monitor-info-close"]')
      ?.focus({ preventScroll: true });
    const away = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element;
      if (
        !pop.current?.contains(t) &&
        !t.closest?.('[data-slot="agent-monitor-step"], [data-slot="agent-monitor-seg"]')
      )
        setInfo(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [info?.id]);
  useLayoutEffect(() => {
    const box = card.current;
    const el = pop.current;
    if (!info || !box || !el) return;
    const anchor =
      info.from === "row"
        ? box.querySelector(`[data-id="${CSS.escape(info.id)}"]`)
        : box.querySelector('[data-slot="agent-monitor-strip-wrap"]');
    if (anchor)
      el.style.top = `${anchor.getBoundingClientRect().bottom - box.getBoundingClientRect().top + 6}px`;
  });
  const list = useRef<HTMLOListElement>(null);

  const letGo = useRef(0);
  useEffect(() => () => window.clearTimeout(letGo.current), []);
  const point = (id: string, reveal = false) => ({
    onPointerEnter: () => {
      window.clearTimeout(letGo.current);
      setHot(id);

      const box = list.current;
      const row = reveal ? box?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`) : null;
      if (
        box &&
        row &&
        (row.offsetTop < box.scrollTop ||
          row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight)
      ) {
        box.scrollTo({
          top: row.offsetTop - box.clientHeight / 2 + row.offsetHeight / 2,
          behavior: "smooth",
        });
      }
    },
    onPointerLeave: () => {
      window.clearTimeout(letGo.current);
      letGo.current = window.setTimeout(() => setHot((h) => (h === id ? null : h)), 70);
    },
  });

  const [edge, setEdge] = useState({ top: false, bottom: false });
  const measure = () => {
    const box = list.current;
    if (!box) return;
    const next = {
      top: box.scrollTop > 2,
      bottom: box.scrollTop + box.clientHeight < box.scrollHeight - 2,
    };
    setEdge((e) => (e.top === next.top && e.bottom === next.bottom ? e : next));
  };

  const live = state === "running" || state === "waiting";
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    const t = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(t);
  }, [live]);
  const stoodStill = useRef(now);
  if (live) stoodStill.current = now;
  const still = live ? now : stoodStill.current;
  const at = until ?? still;
  const elapsed = since ? Math.max(0, at - since - pausedFor) : 0;

  const onKeys = (e: KeyboardEvent<HTMLElement>) => {
    if (state !== "waiting" || e.target !== e.currentTarget) return;
    if (e.key === "Enter" && onAllow) {
      e.preventDefault();
      onAllow();
    } else if (e.key === "Escape" && onDecline) {
      e.preventDefault();
      onDecline();
    }
  };

  const running = steps.find((s) => s.state === "running");

  const position = Math.min(steps.length, steps.filter((s) => s.state !== "queued").length);
  const doing =
    current ??
    (running ? { label: running.label, kind: running.kind, icon: running.icon } : undefined);
  const iconOf = (x?: { kind?: AgentStepKind; icon?: ReactNode }) =>
    x?.icon ?? KIND_ICON[x?.kind ?? "think"];
  const tookOf = (s: AgentRunStep) =>
    s.state === "running" ? (s.since ? Math.max(0, still - s.since) : 0) : (s.took ?? 0);
  const changes = outcome && (outcome.added != null || outcome.removed != null);
  const said = `${agent.name}: ${LABEL[state]}${state === "running" && doing ? ` – ${doing.label}` : ""}${state === "waiting" && ask ? ` – ${ask.title}` : ""}`;

  const ran = steps.filter((s) => s.state !== "queued");
  const ranTotal = ran.reduce((n, s) => n + Math.max(tookOf(s), 1), 0);

  const recent = ran.filter((s) => s.state !== "running").reverse();
  const opened = info ? ran.find((x) => x.id === info.id) : undefined;

  const openedAt = !opened
    ? 0
    : opened.since != null && since != null
      ? Math.max(0, opened.since - since)
      : ran.slice(0, ran.indexOf(opened)).reduce((n, x) => n + tookOf(x), 0);
  useEffect(() => {
    if (info && !opened) setInfo(null);
  }, [info, opened]);
  useEffect(measure, [recent.length, folded]);

  const tools: {
    id: string;
    icon: ReactNode;
    live?: "run" | "ask";
    tip: { title: string; sub?: string };
  }[] = [];
  const seen = new Map<unknown, number>();
  const addTool = (
    id: string,
    x: { kind?: AgentStepKind; icon?: ReactNode },
    tip: (typeof tools)[number]["tip"],
    live?: "run" | "ask",
  ) => {
    const k = isValidElement(x.icon) ? x.icon.type : (x.icon ?? `kind-${x.kind ?? "think"}`);
    const at = seen.get(k);

    if (at != null) {
      tools[at] = { ...tools[at], live: live ?? tools[at].live, tip };
      return;
    }
    seen.set(k, tools.length);
    tools.push({ id, icon: iconOf(x), live, tip });
  };
  ran.forEach((x) =>
    addTool(
      x.id,
      x,
      {
        title: x.label,
        sub: [
          x.tool ?? KIND_NAME[x.kind ?? "think"],
          x.state === "failed" ? "Failed" : secs(tookOf(x)),
        ].join(" · "),
      },
      x.state === "running" && state === "running" ? "run" : undefined,
    ),
  );
  if (state === "waiting" && ask?.icon)
    addTool("ask", { icon: ask.icon }, { title: ask.title, sub: "Waiting on you" }, "ask");
  const shownTools = tools.slice(-4);

  const tileBoxClass =
    "grid flex-none place-items-center size-6 rounded-sm bg-card text-foreground/80 shadow-xs ring-1 ring-border/70 [&_svg]:block [&_svg]:size-3.5 [&_svg]:flex-none";

  const strip = (interactive: boolean) => (
    <span className="flex gap-0.5 h-1.5" aria-hidden="true">
      {ran.map((s) => {
        const isHot = interactive && hot === s.id;
        const isDimmed = interactive && Boolean(hot) && hot !== s.id;
        return (
          <span
            key={s.id}
            data-slot="agent-monitor-seg"
            className={cn(
              "relative min-w-[3px] rounded-[3px] bg-foreground/[0.08] dark:bg-foreground/[0.09] [transition:flex-grow_300ms_linear,background-color_400ms_ease,opacity_200ms_ease] motion-safe:animate-[clip-reveal_420ms_cubic-bezier(0.32,0.72,0.24,1)_backwards] motion-reduce:transition-none",
              interactive &&
                "cursor-pointer after:content-[''] after:absolute after:-inset-y-[7px] after:-inset-x-[1px]",
              s.state === "running" && "bg-info/30",
              s.state === "running" &&
                state === "running" &&
                "before:content-[''] before:absolute before:inset-0 before:rounded-[inherit] before:[background:linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.75)_50%,transparent_100%)_0_0/50%_100%_no-repeat] dark:before:[background-image:linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.22)_50%,transparent_100%)] before:motion-safe:animate-[shimmer-sweep_1600ms_ease-in-out_infinite]",
              s.state === "running" && state === "paused" && "opacity-45",
              s.state === "failed" &&
                "[background:repeating-linear-gradient(-45deg,var(--destructive-soft)_0_2px,transparent_2px_4px),color-mix(in_srgb,var(--foreground)_8%,transparent)]",
              state === "finished" && s.state !== "failed" && "bg-success-soft",
              isHot && s.state !== "running" && "bg-foreground/30 dark:bg-foreground/40",
              isDimmed && "opacity-35",
            )}
            data-state={s.state}
            data-hot={isHot ? "" : undefined}
            style={{ flexGrow: Math.max(tookOf(s), 1) / ranTotal }}
            title={interactive ? `${s.label} · ${secs(tookOf(s))}` : undefined}
            {...(interactive ? { ...point(s.id, true), onClick: () => openInfo(s.id, "bar") } : {})}
          />
        );
      })}
      {state === "waiting" && (
        <span
          data-slot="agent-monitor-seg"
          className={cn(
            "relative min-w-[3px] flex-[0_0_12px] rounded-[3px] bg-warning opacity-60 motion-safe:animate-[clip-reveal_420ms_cubic-bezier(0.32,0.72,0.24,1)_backwards,pulse-soft_1600ms_ease-in-out_infinite]",
            interactive && Boolean(hot) && "opacity-35",
          )}
          data-state="waiting"
        />
      )}
    </span>
  );

  const hasWellTile =
    (state === "running" && Boolean(doing)) || (state === "waiting" && Boolean(ask?.icon));

  const well: { id: string; node: ReactNode } =
    state === "running" && doing
      ? {
          id: `r-${doing.label}`,
          node: (
            <>
              <span className={tileBoxClass}>{iconOf(doing)}</span>
              <span
                className={cn(
                  "min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis",
                  SHINE_TEXT,
                )}
              >
                {doing.label}
              </span>
            </>
          ),
        }
      : state === "waiting"
        ? {
            id: `w-${ask?.title ?? ""}-${ask?.command ?? ""}`,
            node: (
              <>
                {ask?.icon && <span className={tileBoxClass}>{ask.icon}</span>}
                <span className="flex-none min-w-0 overflow-hidden font-medium text-foreground whitespace-nowrap text-ellipsis">
                  {ask?.title ?? "Waiting on you"}
                </span>
                {ask?.command && (
                  <code
                    className="flex-[0_1_auto] min-w-0 px-1.5 overflow-hidden rounded-sm bg-card shadow-xs ring-1 ring-border/70 font-mono text-[11px] leading-5 text-foreground whitespace-nowrap text-ellipsis"
                    title={ask.command}
                  >
                    {ask.command}
                  </code>
                )}
              </>
            ),
          }
        : state === "paused"
          ? {
              id: "p",
              node: (
                <span className="min-w-0 overflow-hidden font-normal text-muted-foreground whitespace-nowrap text-ellipsis">
                  Paused{doing ? ` · ${doing.label}` : ""}
                </span>
              ),
            }
          : state === "finished"
            ? {
                id: "f",
                node: (
                  <>
                    <span className="min-w-0 overflow-hidden font-medium text-foreground whitespace-nowrap text-ellipsis">
                      Finished in {words(elapsed)}
                    </span>
                    {changes && (
                      <span className="inline-flex flex-none gap-[5px] font-medium tabular-nums">
                        <span className="text-success">+{num.format(outcome!.added ?? 0)}</span>
                        <span className="text-destructive">
                          −{num.format(outcome!.removed ?? 0)}
                        </span>
                      </span>
                    )}
                    {outcome?.files != null && (
                      <span className="flex-none text-muted-foreground">
                        {outcome.files === 1 ? "1 file" : `${outcome.files} files`}
                      </span>
                    )}
                    {outcome?.note && (
                      <span className="flex-none text-muted-foreground">{outcome.note}</span>
                    )}
                  </>
                ),
              }
            : state === "failed"
              ? {
                  id: `x-${error ?? ""}`,
                  node: (
                    <>
                      <span
                        className="flex-none size-1.5 rounded-[2px] bg-destructive"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 overflow-hidden font-medium text-foreground whitespace-nowrap text-ellipsis">
                        {error ?? "Something went wrong"}
                      </span>
                    </>
                  ),
                }
              : state === "cancelled"
                ? {
                    id: "c",
                    node: (
                      <span className="min-w-0 overflow-hidden font-normal text-muted-foreground whitespace-nowrap text-ellipsis">
                        Cancelled after {words(elapsed)}
                      </span>
                    ),
                  }
                : {
                    id: "i",
                    node: (
                      <span className="min-w-0 overflow-hidden font-normal text-muted-foreground whitespace-nowrap text-ellipsis">
                        No task yet
                      </span>
                    ),
                  };

  const mark = agent.mark ?? agent.name.trim().slice(0, 1).toUpperCase();
  const showClock =
    since != null &&
    (state === "running" || state === "paused" || state === "waiting" || state === "failed");

  return (
    <div
      data-slot="agent-monitor"
      className={cn(
        "relative inline-block max-w-full font-sans text-[13px] leading-5 text-muted-foreground antialiased",
        className,
      )}
      data-status={state}
      data-folded={folded ? "" : undefined}
      data-pointing={hot ? "" : undefined}
      onKeyDown={(e) => {
        if (e.key === "Escape" && info) {
          e.stopPropagation();
          closeInfo(true);
        }
      }}
    >
      {folded ? (
        <button
          ref={tile}
          type="button"
          data-slot="agent-monitor-pill"
          className="relative inline-flex max-w-full items-center gap-3 min-h-11 py-1 ps-[9px] pe-3 rounded-[13px] border border-border/70 bg-card shadow-card text-start cursor-pointer origin-[22px_50%] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:animation-duration-[300ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText] [-webkit-tap-highlight-color:transparent]"
          title={said}
          aria-label={`${said} – open`}
          aria-expanded={false}
          aria-controls={uid}
          onClick={() => toggle(false)}
        >
          <span
            className="grid flex-none place-items-center size-[26px] rounded-[7px] bg-card text-[11px] font-medium text-foreground shadow-xs ring-1 ring-border/70 [&_svg]:block [&_svg]:size-3.5 [&_svg]:flex-none [&_img]:block [&_img]:size-full [&_img]:object-cover [&_img]:rounded-[inherit]"
            aria-hidden="true"
          >
            {mark}
          </span>
          <span className="max-w-[180px] min-w-0 -ms-1 wrap-anywhere text-[12.5px] font-medium text-foreground">
            {agent.name}
          </span>
          {shownTools.length > 0 && (
            <span className="flex items-center" aria-hidden="true">
              {tools.length > shownTools.length && (
                <span className="flex-none me-1 text-[10px] font-medium text-muted-foreground">
                  +{tools.length - shownTools.length}
                </span>
              )}
              {shownTools.map((t) => (
                <span
                  key={t.id}
                  className={cn(
                    "group/tool relative grid flex-none place-items-center size-6 rounded-[7px] [&+&]:-ms-1.5 bg-card text-muted-foreground shadow-[inset_0_0_0_1px_var(--border),0_0_0_2px_var(--card),0_1px_3px_1px_rgb(0_0_0/0.06)] transition-[transform,translate,box-shadow] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] hover:z-[3] hover:-translate-y-1 hover:shadow-[inset_0_0_0_1px_var(--border),0_0_0_2px_var(--card),0_6px_12px_-2px_rgb(0_0_0/0.14)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[400ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards motion-reduce:transition-none [&>svg]:block [&>svg]:size-3 [&>svg]:flex-none [&>svg]:pointer-events-none [&>svg]:transition-[opacity,filter] [&>svg]:duration-300 motion-reduce:[&>svg]:transition-none",
                    t.live && "z-[1]",
                    t.live === "ask" &&
                      "[background:linear-gradient(var(--warning-soft),var(--warning-soft)),var(--card)]",
                    !t.live &&
                      state !== "finished" &&
                      "[&>svg]:opacity-40 [&>svg]:grayscale hover:[&>svg]:opacity-100 hover:[&>svg]:grayscale-0",
                  )}
                  data-live={t.live}
                >
                  {t.icon}
                  <span className="absolute bottom-[calc(100%+10px)] left-1/2 grid gap-px w-max max-w-[220px] py-[7px] px-2.5 rounded-[9px] bg-popover text-popover-foreground shadow-float ring-1 ring-border/80 font-normal text-start whitespace-normal -translate-x-1/2 translate-y-1 scale-[0.97] origin-bottom opacity-0 pointer-events-none transition-[opacity,translate,scale] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] group-hover/tool:opacity-100 group-hover/tool:translate-y-0 group-hover/tool:scale-100 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]">
                    <span className="overflow-hidden text-[12px] font-medium leading-4 text-foreground whitespace-nowrap text-ellipsis">
                      {t.tip.title}
                    </span>
                    {t.tip.sub && (
                      <span className="text-[11px] leading-[14px] text-muted-foreground tabular-nums">
                        {t.tip.sub}
                      </span>
                    )}
                  </span>
                </span>
              ))}
            </span>
          )}
          <Morph
            id={state === "running" || state === "paused" ? "clock" : state}
            className="overflow-hidden"
            layerClassName="origin-left [&:dir(rtl)]:origin-right"
          >
            {state === "finished" ? (
              <span className={doneTagVariants({ tone: "done" })} data-tone="done">
                <CheckIcon />
                {words(elapsed)}
              </span>
            ) : state === "waiting" ? (
              <span className={doneTagVariants({ tone: "ask" })} data-tone="ask">
                <WarnIcon />
                {LABEL[state]}
              </span>
            ) : state === "failed" ? (
              <span className={doneTagVariants({ tone: "fail" })} data-tone="fail">
                <CancelIcon />
                {LABEL[state]}
              </span>
            ) : (
              <span
                className={cn(
                  "flex-none min-w-[34px] text-[12px] font-medium tabular-nums whitespace-nowrap",
                  state === "running"
                    ? SHINE_TEXT
                    : state === "idle" || state === "paused" || state === "cancelled"
                      ? "text-muted-foreground"
                      : "text-foreground",
                )}
                data-status={state}
              >
                {state === "running" || state === "paused" ? clock(elapsed) : LABEL[state]}
              </span>
            )}
          </Morph>
        </button>
      ) : (
        <section
          ref={card}
          id={uid}
          data-slot="agent-monitor-card"
          className="relative grid gap-2.5 w-[340px] max-w-full pt-3.5 px-3.5 pb-2.5 rounded-panel border border-border/70 bg-card shadow-card origin-[22px_22px] transition-shadow duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:animation-duration-[340ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none forced-colors:border-[CanvasText]"
          aria-label={said}
          tabIndex={state === "waiting" ? 0 : undefined}
          onKeyDown={onKeys}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="grid flex-none place-items-center size-[26px] rounded-[7px] bg-card text-[11px] font-medium text-foreground shadow-xs ring-1 ring-border/70 [&_svg]:block [&_svg]:size-3.5 [&_svg]:flex-none [&_img]:block [&_img]:size-full [&_img]:object-cover [&_img]:rounded-[inherit]"
              aria-hidden="true"
            >
              {mark}
            </span>
            <span className="grid flex-1 min-w-[3em]">
              <span className="wrap-anywhere font-medium leading-4 text-foreground">
                {agent.name}
              </span>
              {agent.role && (
                <span className="wrap-anywhere text-[11px] leading-[14px] text-muted-foreground">
                  {agent.role}
                </span>
              )}
            </span>
            {cost != null && state !== "idle" && (
              <span
                className={cn(
                  "flex-none text-[11px] leading-[14px] tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:blur-in-3 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
                  live ? SHINE_TEXT : "text-muted-foreground",
                )}
                data-live={live ? "" : undefined}
                aria-label={`Cost so far ${usd(cost)}`}
              >
                {usd(cost)}
              </span>
            )}
            <span className={statePillVariants({ status: state })} data-status={state}>
              <span
                className={cn(
                  "flex-none size-1.5 rounded-[2px] bg-current",
                  live
                    ? "opacity-100 motion-safe:animate-[pulse-soft_1400ms_ease-in-out_infinite]"
                    : "opacity-55",
                )}
              />
              <Roll id={state} className="flex-none h-[18px]">
                {LABEL[state]}
              </Roll>
            </span>
            <button
              ref={fold}
              type="button"
              data-slot="agent-monitor-fold"
              className="grid flex-none place-items-center size-[22px] -my-0.5 -me-1 -ms-0.5 rounded-sm border-0 bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-8 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
              aria-label="Fold away"
              title="Fold away"
              aria-expanded={true}
              aria-controls={uid}
              onClick={() => toggle(true)}
            >
              <Fold />
            </button>
          </div>

          <div
            data-slot="agent-monitor-well"
            className={cn(
              "flex items-center gap-2 min-w-0 h-9 rounded-md text-[12px] transition-colors duration-300 motion-reduce:transition-none",
              state === "waiting" ? "bg-warning-soft" : "bg-muted",
              hasWellTile ? "ps-1.5 pe-2.5" : "px-2.5",
            )}
            data-status={state}
          >
            <Roll id={well.id}>{well.node}</Roll>
            {showClock && (
              <span
                className="flex-none tabular-nums text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:blur-in-3 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                aria-label={`Running for ${words(elapsed)}`}
              >
                {clock(elapsed)}
              </span>
            )}
          </div>

          {ran.length > 0 && (
            <div
              data-slot="agent-monitor-strip-wrap"
              className="my-0.5 mx-0"
              role="img"
              aria-label={ran.map((x) => `${x.label}, ${secs(tookOf(x))}`).join("; ")}
            >
              {strip(true)}
            </div>
          )}

          {recent.length > 0 && (
            <ol
              ref={list}
              data-slot="agent-monitor-steps"
              className="no-scrollbar [&::-webkit-scrollbar]:hidden relative grid content-start m-0 -mt-0.5 -mx-1.5 p-0 list-none overflow-y-auto overscroll-contain [mask-image:linear-gradient(to_bottom,var(--fade-top),#000_14px,#000_calc(100%-14px),var(--fade-bottom))] [-webkit-mask-image:linear-gradient(to_bottom,var(--fade-top),#000_14px,#000_calc(100%-14px),var(--fade-bottom))] [transition:height_420ms_cubic-bezier(0.32,0.72,0.24,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
              style={
                {
                  height: `${Math.min(recent.length, 3) * 26}px`,
                  "--fade-top": edge.top ? "transparent" : "#000",
                  "--fade-bottom": edge.bottom ? "transparent" : "#000",
                } as CSSProperties
              }
              data-fade-top={edge.top ? "" : undefined}
              data-fade-bottom={edge.bottom ? "" : undefined}
              tabIndex={recent.length > 3 ? 0 : undefined}
              aria-label={recent.length > 3 ? "Finished steps" : undefined}
              onScroll={measure}
            >
              {recent.map((x) => {
                const isHot = hot === x.id;
                const isDimmed = Boolean(hot) && hot !== x.id;
                return (
                  <li
                    key={x.id}
                    data-slot="agent-monitor-step"
                    className={cn(
                      "relative flex items-center gap-2 h-[26px] px-2 rounded-[7px] text-[12px] cursor-pointer transition-[opacity,background-color] duration-200 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-3 motion-safe:blur-in-2 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards motion-reduce:transition-none",
                      isHot && "bg-muted",
                      isDimmed && "opacity-35",
                    )}
                    data-id={x.id}
                    data-state={x.state}
                    data-hot={isHot ? "" : undefined}
                    {...point(x.id)}
                  >
                    <button
                      type="button"
                      data-slot="agent-monitor-step-hit"
                      className="absolute inset-0 rounded-[inherit] border-0 bg-transparent p-0 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [-webkit-tap-highlight-color:transparent]"
                      aria-label={`${x.label} – details`}
                      aria-expanded={info?.id === x.id}
                      onClick={() => openInfo(x.id, "row")}
                    />
                    <span className="relative pointer-events-none grid flex-none place-items-center size-[18px] rounded-[5px] bg-card text-muted-foreground shadow-xs ring-1 ring-border/70 [&_svg]:block [&_svg]:size-[11px] [&_svg]:flex-none">
                      {iconOf(x)}
                    </span>
                    <span
                      className="relative pointer-events-none flex-1 min-w-0 overflow-hidden text-foreground/80 whitespace-nowrap text-ellipsis"
                      title={x.label}
                    >
                      {x.label}
                    </span>
                    <span
                      className={cn(
                        "relative pointer-events-none flex-none tabular-nums",
                        x.state === "failed" ? "text-destructive" : "text-muted-foreground",
                      )}
                    >
                      {x.state === "failed" ? "Failed" : secs(tookOf(x))}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          {opened && (
            <div
              ref={pop}
              key={opened.id}
              data-slot="agent-monitor-info"
              className="absolute z-[2] inset-x-2.5 grid gap-2.5 p-3 rounded-[12px] bg-popover text-popover-foreground shadow-float ring-1 ring-border/80 origin-top motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
              role="dialog"
              aria-label={opened.label}
              data-state={opened.state}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={tileBoxClass}>{iconOf(opened)}</span>
                <span className="grid flex-1 min-w-0">
                  <span className="overflow-hidden text-[13px] font-medium leading-[18px] text-foreground whitespace-nowrap text-ellipsis">
                    {opened.label}
                  </span>
                  <span className="text-[11px] leading-[14px] text-muted-foreground">
                    {opened.tool ?? KIND_NAME[opened.kind ?? "think"]}
                  </span>
                </span>
                <button
                  type="button"
                  data-slot="agent-monitor-info-close"
                  className="grid flex-none place-items-center size-[22px] -mt-0.5 -me-1 rounded-sm border-0 bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-8 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                  aria-label="Close"
                  onClick={() => closeInfo(true)}
                >
                  <CancelIcon />
                </button>
              </div>
              <dl className="grid grid-cols-4 gap-px m-0 overflow-hidden rounded-md bg-border ring-1 ring-border">
                <div className="grid gap-px py-1.5 px-2 bg-card">
                  <dt className="text-[10.5px] leading-[14px] text-muted-foreground">Started</dt>
                  <dd className="m-0 text-[12px] font-medium leading-4 tabular-nums text-foreground">
                    +{clock(openedAt)}
                  </dd>
                </div>
                <div className="grid gap-px py-1.5 px-2 bg-card">
                  <dt className="text-[10.5px] leading-[14px] text-muted-foreground">Took</dt>
                  <dd className="m-0 text-[12px] font-medium leading-4 tabular-nums text-foreground">
                    {secs(tookOf(opened))}
                  </dd>
                </div>
                <div className="grid gap-px py-1.5 px-2 bg-card">
                  <dt className="text-[10.5px] leading-[14px] text-muted-foreground">Share</dt>
                  <dd className="m-0 text-[12px] font-medium leading-4 tabular-nums text-foreground">
                    {Math.max(1, Math.round((Math.max(tookOf(opened), 1) / ranTotal) * 100))}%
                  </dd>
                </div>
                <div className="grid gap-px py-1.5 px-2 bg-card">
                  <dt className="text-[10.5px] leading-[14px] text-muted-foreground">State</dt>
                  <dd
                    className={cn(
                      "m-0 text-[12px] font-medium leading-4 tabular-nums",
                      opened.state === "failed"
                        ? "text-destructive"
                        : opened.state === "running"
                          ? "text-info"
                          : "text-foreground",
                    )}
                    data-state={opened.state}
                  >
                    {opened.state === "running"
                      ? "Running"
                      : opened.state === "failed"
                        ? "Failed"
                        : "Done"}
                  </dd>
                </div>
              </dl>
              {opened.detail && (
                <p className="m-0 text-[12px] leading-[18px] text-foreground/80">{opened.detail}</p>
              )}
              {opened.output && (
                <code
                  className="block py-[5px] px-2 overflow-hidden rounded-sm bg-muted font-mono text-[11px] leading-4 text-foreground whitespace-nowrap text-ellipsis"
                  title={opened.output}
                >
                  {opened.output}
                </code>
              )}
            </div>
          )}

          <div className="flex items-center gap-1 min-h-7 -mx-1">
            <Morph
              id={
                state === "waiting"
                  ? "answer"
                  : state === "failed" && onRetry
                    ? "retry"
                    : state === "running" || state === "paused"
                      ? "steer"
                      : "none"
              }
              layerClassName="origin-left [&:dir(rtl)]:origin-right"
            >
              {state === "waiting" ? (
                <>
                  {onDecline && (
                    <button
                      type="button"
                      className={footBtnVariants({ variant: "default" })}
                      onClick={onDecline}
                    >
                      Decline{" "}
                      <kbd className="px-1 rounded-[4px] bg-muted font-sans text-[10px] leading-[15px] text-muted-foreground">
                        Esc
                      </kbd>
                    </button>
                  )}
                  {onAllow && (
                    <button
                      type="button"
                      className={footBtnVariants({ variant: "go" })}
                      onClick={onAllow}
                    >
                      Allow{" "}
                      <kbd className="px-1 rounded-[4px] bg-primary-foreground/15 font-sans text-[10px] leading-[15px] text-primary-foreground/80">
                        ⏎
                      </kbd>
                    </button>
                  )}
                </>
              ) : state === "failed" && onRetry ? (
                <button
                  type="button"
                  className={footBtnVariants({ variant: "go" })}
                  onClick={onRetry}
                >
                  <RetryIcon /> Try again
                </button>
              ) : (
                (state === "running" || state === "paused") &&
                (onPause || onResume || onCancel) && (
                  <span className="inline-flex gap-1 ms-1">
                    {(state === "running" ? onPause : onResume) && (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 h-6 ps-[7px] pe-[9px] rounded-[7px] border-0 bg-muted text-[11.5px] font-medium text-foreground/80 whitespace-nowrap cursor-pointer transition-[background-color,box-shadow,color,transform] duration-150 hover:bg-foreground/[0.08] hover:text-foreground active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-8 motion-reduce:transition-none motion-reduce:active:scale-100 forced-colors:border forced-colors:border-[CanvasText] [-webkit-tap-highlight-color:transparent]"
                        onClick={state === "running" ? onPause : onResume}
                      >
                        <Morph id={state} layerClassName="[&>svg]:text-muted-foreground">
                          {state === "running" ? <PauseIcon /> : <PlayIcon />}
                          {state === "running" ? "Pause" : "Resume"}
                        </Morph>
                      </button>
                    )}
                    {onCancel && (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 h-6 ps-[7px] pe-[9px] rounded-[7px] border-0 bg-muted text-[11.5px] font-medium text-foreground/80 whitespace-nowrap cursor-pointer transition-[background-color,box-shadow,color,transform] duration-150 hover:bg-foreground/[0.08] hover:text-foreground active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-8 motion-reduce:transition-none motion-reduce:active:scale-100 [&>svg]:text-muted-foreground forced-colors:border forced-colors:border-[CanvasText] [-webkit-tap-highlight-color:transparent]"
                        onClick={onCancel}
                      >
                        <CancelIcon /> Cancel
                      </button>
                    )}
                  </span>
                )
              )}
            </Morph>
            <span className="flex-1 pe-1 text-[11px] tabular-nums text-end text-muted-foreground">
              {steps.length > 0 && state !== "idle" ? `${position}/${steps.length}` : ""}
            </span>
            {onOpenLog && (
              <button
                type="button"
                className={footBtnVariants({ variant: "quiet" })}
                onClick={onOpenLog}
              >
                Log <LogIcon />
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
