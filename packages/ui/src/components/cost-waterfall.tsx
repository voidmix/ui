"use client";

import { formatTokens as tokens } from "../internal/values";
import { cva } from "class-variance-authority";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";
import { SparkIcon as Spark } from "../internal/inline-icons";

export type CostStepKind = "agent" | "llm" | "tool";
export type CostStepStatus = "running" | "done" | "failed";
export type CostMode = "cost" | "tokens";

export type CostStep = {
  id: string;
  name: string;
  kind: CostStepKind;
  status: CostStepStatus;

  model?: string;

  detail?: string;

  icon?: ReactNode;

  tokensIn?: number;
  tokensOut?: number;
  cost?: number;

  duration?: number;

  input?: string;

  output?: string;

  error?: string;
  children?: CostStep[];
};

export type CostWaterfallProps = {
  steps: CostStep[];

  task?: string;

  status?: CostStepStatus;

  mode?: CostMode;
  defaultMode?: CostMode;
  onModeChange?: (mode: CostMode) => void;

  collapsed?: string[];
  defaultCollapsed?: string[];
  onCollapsedChange?: (collapsed: string[]) => void;

  openId?: string | null;
  defaultOpenId?: string | null;
  onOpenChange?: (id: string | null, step?: CostStep) => void;

  formatCost?: (amount: number) => string;

  maxHeight?: number;
  title?: string;
  className?: string;
};

const KIND: Record<CostStepKind, string> = {
  agent: "Sub-agent",
  llm: "LLM call",
  tool: "Tool call",
};
const STATUS: Record<CostStepStatus, string> = {
  running: "Running",
  done: "Done",
  failed: "Failed",
};

const IO: Record<CostStepKind, [string, string]> = {
  agent: ["Task", "Result"],
  llm: ["Prompt", "Response"],
  tool: ["Input", "Output"],
};

const WAITING: Record<CostStepKind, string> = {
  agent: "Still working…",
  llm: "Waiting for the response…",
  tool: "Running…",
};

const scrollable = (el: HTMLElement | null) => {
  if (!el) return;
  if (el.scrollHeight > el.clientHeight + 1) el.tabIndex = 0;
  else el.removeAttribute("tabindex");
};

const RESCALE = 720;
const SWITCH = 560;
const STAGGER = 36;

const dollars = (n: number): string =>
  n < 0
    ? `−${dollars(-n)}`
    : n === 0
      ? "$0"
      : n < 0.001
        ? "<$0.001"
        : n < 0.01
          ? `$${n.toFixed(3)}`
          : n < 10
            ? `$${n.toFixed(2)}`
            : `$${Math.round(n).toLocaleString("en-US")}`;

const took = (ms: number) => {
  if (ms < 1000) return `${Math.max(0, Math.round(ms))}ms`;
  if (ms < 10_000) return `${(ms / 1000).toFixed(1)}s`;
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;

  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
};

const real = (v?: number) => (v !== undefined && Number.isFinite(v) ? v : undefined);
const walk = (s: CostStep): CostStep[] => [s, ...(s.children ?? []).flatMap(walk)];
const costOf = (s: CostStep): number =>
  (real(s.cost) ?? 0) + (s.children ?? []).reduce((sum, c) => sum + costOf(c), 0);
const tokensOf = (s: CostStep): [number, number] =>
  (s.children ?? []).reduce<[number, number]>(
    (sum, c) => {
      const [i, o] = tokensOf(c);
      return [sum[0] + i, sum[1] + o];
    },
    [Math.max(0, real(s.tokensIn) ?? 0), Math.max(0, real(s.tokensOut) ?? 0)],
  );
const hasCost = (s: CostStep): boolean =>
  real(s.cost) !== undefined || (s.children ?? []).some(hasCost);

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

const niceCeil = (v: number) => {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((m) => m * p >= v - 1e-12) ?? 10) * p;
};
const niceStep = (range: number, fit: number) => {
  const raw = range / fit;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  return ([1, 2, 5, 10].find((m) => m * p >= raw - 1e-12) ?? 10) * p;
};

type Row = {
  step: CostStep;
  depth: number;
  parentId?: string;
  hidden: boolean;
  start: number;
  size: number;
  split: number;
  credit: boolean;
};

const pillVariants = cva(
  "inline-flex flex-none items-center gap-[5px] h-5 px-[7px] rounded-sm text-[12px] font-medium leading-4 whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        running: "bg-info-soft text-info",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
      },
    },
  },
);

const kindToneVariants = cva("", {
  variants: {
    tone: {
      agent:
        "[--k-bg:color-mix(in_srgb,var(--foreground)_6%,transparent)] [--k-edge:color-mix(in_srgb,var(--foreground)_14%,transparent)] [--k-out:color-mix(in_srgb,var(--foreground)_9%,transparent)] [--k-mark:color-mix(in_srgb,var(--foreground)_38%,transparent)]",
      llm: "[--k-bg:color-mix(in_srgb,var(--chart-5)_14%,transparent)] [--k-edge:color-mix(in_srgb,var(--chart-5)_36%,transparent)] [--k-out:color-mix(in_srgb,var(--chart-5)_24%,transparent)] [--k-mark:color-mix(in_srgb,var(--chart-5)_75%,transparent)]",
      tool: "[--k-bg:color-mix(in_srgb,var(--ui-cyan)_12%,transparent)] [--k-edge:color-mix(in_srgb,var(--ui-cyan)_34%,transparent)] [--k-out:color-mix(in_srgb,var(--ui-cyan)_22%,transparent)] [--k-mark:color-mix(in_srgb,var(--ui-cyan)_70%,transparent)]",
      failed:
        "[--k-bg:var(--destructive-soft)] [--k-edge:color-mix(in_srgb,var(--destructive)_38%,transparent)] [--k-out:color-mix(in_srgb,var(--destructive)_20%,transparent)] [--k-mark:color-mix(in_srgb,var(--destructive)_70%,transparent)]",
    },
  },
});

const LIVE_AMOUNT_CLASS =
  "motion-safe:bg-[linear-gradient(90deg,currentColor_0%,currentColor_38%,color-mix(in_srgb,currentColor_32%,transparent)_50%,currentColor_62%,currentColor_100%)] motion-safe:bg-[position:0_0] motion-safe:bg-[length:300%_100%] motion-safe:bg-clip-text motion-safe:[-webkit-text-fill-color:transparent] motion-safe:animate-[shimmer_1100ms_linear_infinite] forced-colors:bg-none forced-colors:[-webkit-text-fill-color:currentColor]";

const GUIDE_LINE_CLASS =
  "[background:repeating-linear-gradient(90deg,transparent_0_7.75px,var(--border)_7.75px_8.25px,transparent_8.25px_var(--cwfc-indent))] [&:dir(rtl)]:[background:repeating-linear-gradient(270deg,transparent_0_7.75px,var(--border)_7.75px_8.25px,transparent_8.25px_var(--cwfc-indent))]";

const Chevron = ({ folded }: { folded?: boolean }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    className={cn(
      "block flex-none transition-transform duration-[240ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
      folded && "-rotate-90 [&:dir(rtl)]:rotate-90",
    )}
    aria-hidden="true"
  >
    <path
      d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

const Warning = ({ className }: { className?: string }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    className={cn("block flex-none", className)}
    aria-hidden="true"
  >
    <path
      d="M13.9248 21H10.0752C5.44476 21 3.12955 21 2.27636 19.4939C1.42317 17.9879 2.60736 15.9914 4.97574 11.9985L6.90057 8.75333C9.17559 4.91778 10.3131 3 12 3C13.6869 3 14.8244 4.91777 17.0994 8.75332L19.0243 11.9985C21.3926 15.9914 22.5768 17.9879 21.7236 19.4939C20.8704 21 18.5552 21 13.9248 21Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
    <path
      d="M12 9V13"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.2"
    />
    <path
      d="M12 16.8V17"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.6"
    />
  </svg>
);

const Spinner = () => (
  <svg
    className="block flex-none motion-safe:animate-spin [animation-duration:900ms]"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
    <path
      d="M12 3.5A8.5 8.5 0 0 1 20.5 12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2.5"
    />
  </svg>
);

export function CostWaterfall({
  steps,
  task,
  status,
  mode: modeProp,
  defaultMode = "cost",
  onModeChange,
  collapsed,
  defaultCollapsed = [],
  onCollapsedChange,
  openId,
  defaultOpenId = null,
  onOpenChange,
  formatCost = dollars,
  maxHeight,
  title = "Run cost",
  className,
}: CostWaterfallProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const rowEls = useRef(new Map<string, HTMLDivElement>());

  const [innerMode, setInnerMode] = useState<CostMode>(defaultMode);
  const mode = modeProp ?? innerMode;
  const setMode = (m: CostMode) => {
    if (m === mode) return;
    setInnerMode(m);
    onModeChange?.(m);
  };
  const [innerCollapsed, setInnerCollapsed] = useState<string[]>(defaultCollapsed);
  const folded = collapsed ?? innerCollapsed;
  const toggle = (id: string) => {
    const next = folded.includes(id) ? folded.filter((c) => c !== id) : [...folded, id];
    setInnerCollapsed(next);
    onCollapsedChange?.(next);
  };
  const all = steps.flatMap(walk);
  const [innerOpen, setInnerOpen] = useState<string | null>(defaultOpenId);
  const wantOpen = openId === undefined ? innerOpen : openId;
  const openStep = wantOpen ? all.find((s) => s.id === wantOpen) : undefined;
  const setOpen = (id: string | null) => {
    setInnerOpen(id);
    onOpenChange?.(id, id ? all.find((s) => s.id === id) : undefined);
  };

  const valueOf = (s: CostStep) => {
    if (mode === "cost") return real(s.cost) ?? 0;
    return Math.max(0, real(s.tokensIn) ?? 0) + Math.max(0, real(s.tokensOut) ?? 0);
  };
  const flat: Row[] = [];
  let sum = 0;

  let peak = 0;
  const visit = (s: CostStep, depth: number, parentId: string | undefined, hidden: boolean) => {
    const row: Row = {
      step: s,
      depth,
      parentId,
      hidden,
      start: sum,
      size: 0,
      split: 0,
      credit: false,
    };
    flat.push(row);

    sum += valueOf(s);
    peak = Math.max(peak, sum);
    const shut = hidden || folded.includes(s.id);
    for (const c of s.children ?? []) visit(c, depth + 1, s.id, shut);

    row.credit = sum < row.start;
    row.size = Math.abs(sum - row.start);
    row.start = Math.max(0, Math.min(row.start, sum));
    const [i, o] = tokensOf(s);
    row.split = mode === "tokens" && i + o > 0 ? o / (i + o) : 0;
  };
  for (const s of steps) visit(s, 0, undefined, false);
  const shownRows = flat.filter((r) => !r.hidden);

  const [trackW, setTrackW] = useState(0);
  const range = niceCeil(Math.max(mode === "cost" ? 0.1 : 10_000, peak * 1.08));
  const step = niceStep(range, Math.min(6, Math.max(2, Math.round((trackW || 400) / 90))));
  const ticks: number[] = [];
  for (let v = 0; v < range - step * 0.01; v += step) ticks.push(Number(v.toPrecision(6)));
  const tickLabel = (v: number) =>
    v === 0 ? (mode === "cost" ? formatCost(0) : "0") : mode === "cost" ? formatCost(v) : tokens(v);

  useLayoutEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    const ro = new ResizeObserver(() => setTrackW(layer.offsetWidth));
    ro.observe(layer);
    return () => ro.disconnect();
  }, []);

  const [switching, setSwitching] = useState(false);
  const shownRange = useRef(range);
  const rangeRaf = useRef(0);
  const lastMode = useRef(mode);
  const firstRange = useRef(true);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const set = (v: number) => {
      shownRange.current = v;
      el.style.setProperty("--ui-cwfc-range", String(v));
    };
    cancelAnimationFrame(rangeRaf.current);
    const switched = lastMode.current !== mode;
    lastMode.current = mode;
    if (firstRange.current || switched || reduced()) {
      firstRange.current = false;
      set(range);
      return;
    }
    const from = shownRange.current;
    if (from === range) return;
    const t0 = performance.now();
    const frame = () => {
      const p = Math.min(1, (performance.now() - t0) / RESCALE);
      set(from + (range - from) * ease(p));
      if (p < 1) rangeRaf.current = requestAnimationFrame(frame);
    };
    rangeRaf.current = requestAnimationFrame(frame);
  }, [range, mode]);
  useEffect(() => () => cancelAnimationFrame(rangeRaf.current), []);
  const firstMode = useRef(true);
  useLayoutEffect(() => {
    if (firstMode.current || reduced()) {
      firstMode.current = false;
      return;
    }
    setSwitching(true);
    const t = window.setTimeout(() => setSwitching(false), SWITCH + 40);
    return () => window.clearTimeout(t);
  }, [mode]);

  const enterDelay = useRef(new Map<string, number>());
  const mounted = useRef(false);
  let newcomers = 0;
  for (const r of flat) {
    if (enterDelay.current.has(r.step.id)) continue;
    enterDelay.current.set(
      r.step.id,
      Math.min(400, (mounted.current ? 0 : 60) + newcomers++ * STAGGER),
    );
  }
  useLayoutEffect(() => {
    mounted.current = true;
    const here = new Set(flat.map((r) => r.step.id));
    for (const id of [...enterDelay.current.keys()])
      if (!here.has(id)) enterDelay.current.delete(id);
  });

  const [closing, setClosing] = useState<string | null>(null);
  const lastOpen = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const was = lastOpen.current;
    lastOpen.current = openStep?.id;
    if (was && was !== openStep?.id && !reduced()) {
      setClosing(was);
      const t = window.setTimeout(() => setClosing(null), 240);
      return () => window.clearTimeout(t);
    }
  }, [openStep?.id]);

  const [active, setActive] = useState<string | undefined>(undefined);

  const focusAfter = useRef<string | null>(null);
  useEffect(() => {
    const id = focusAfter.current;
    if (!id) return;
    focusAfter.current = null;
    rowEls.current.get(id)?.focus({ preventScroll: true });
    rowEls.current
      .get(id)
      ?.scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" });
  });
  const findRow = (id?: string) => flat.find((r) => r.step.id === id);
  let activeId = active;

  for (let r = findRow(activeId); r && r.hidden; r = findRow(r.parentId)) activeId = r.parentId;
  if (!shownRows.some((r) => r.step.id === activeId)) activeId = shownRows[0]?.step.id;
  const focusRow = (r?: Row) => {
    if (!r) return;
    setActive(r.step.id);
    rowEls.current.get(r.step.id)?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>, r: Row) => {
    if (e.target !== e.currentTarget) return;
    const i = shownRows.indexOf(r);
    const kids = (r.step.children ?? []).length > 0;
    const isFolded = folded.includes(r.step.id);
    const keys: Record<string, () => void> = {
      ArrowDown: () => focusRow(shownRows[i + 1]),
      ArrowUp: () => focusRow(shownRows[i - 1]),
      Home: () => focusRow(shownRows[0]),
      End: () => focusRow(shownRows[shownRows.length - 1]),
      ArrowRight: () =>
        kids && isFolded ? toggle(r.step.id) : kids ? focusRow(shownRows[i + 1]) : undefined,
      ArrowLeft: () => (kids && !isFolded ? toggle(r.step.id) : focusRow(findRow(r.parentId))),
      Enter: () => setOpen(wantOpen === r.step.id ? null : r.step.id),
      " ": () => setOpen(wantOpen === r.step.id ? null : r.step.id),
      Escape: () => wantOpen && setOpen(null),
    };
    if (!keys[e.key]) return;
    e.preventDefault();
    keys[e.key]();
  };

  const live = all.some((s) => s.status === "running");
  const state: CostStepStatus =
    status ??
    (live
      ? "running"
      : all.some((s) => s.status === "failed") && steps.at(-1)?.status === "failed"
        ? "failed"
        : "done");
  const [tin, tout] = steps.reduce<[number, number]>(
    (acc, s) => {
      const [i, o] = tokensOf(s);
      return [acc[0] + i, acc[1] + o];
    },
    [0, 0],
  );
  const leaves = all.filter((s) => s.kind !== "agent" && (real(s.cost) ?? 0) > 0);

  const top = leaves.length
    ? leaves.reduce((a, b) => ((real(b.cost) ?? 0) > (real(a.cost) ?? 0) ? b : a))
    : undefined;
  const flagTop = leaves.length > 1;
  const totalCost = steps.reduce((acc, s) => acc + costOf(s), 0);

  const details = (s: CostStep, leaving: boolean, depth: number) => {
    const [inLabel, outLabel] = IO[s.kind];
    const mono = s.kind === "tool";
    return (
      <div
        data-slot="cost-waterfall-detail"
        className={cn(
          "grid grid-rows-[1fr] motion-reduce:animate-none",
          leaving
            ? "motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-top-1 motion-safe:duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
            : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
        )}
        data-closing={leaving ? "" : undefined}
        role="region"
        aria-label={`${s.name} details`}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.stopPropagation();
          setOpen(null);
          rowEls.current.get(s.id)?.focus();
        }}
      >
        <div
          data-slot="cost-waterfall-detail-in"
          className="relative grid gap-2 min-h-0 overflow-hidden bg-muted/55 pt-1 pb-2.5 pe-[var(--cwfc-end)] ps-[calc(var(--cwfc-pad)+var(--cwfc-in)+48px)] @max-[520px]:ps-[calc(var(--cwfc-pad)+var(--cwfc-in)+8px)]"
          style={
            {
              "--cwfc-level": depth,
              "--cwfc-in": `calc(min(${depth}, var(--cwfc-depth)) * var(--cwfc-indent))`,
            } as CSSProperties
          }
        >
          {depth > 0 && (
            <span
              className={cn(
                "absolute inset-y-0 start-[var(--cwfc-pad)] w-[var(--cwfc-in)]",
                GUIDE_LINE_CLASS,
              )}
              aria-hidden="true"
            />
          )}
          {s.error && (
            <p
              data-slot="cost-waterfall-error"
              className="m-0 flex gap-2 rounded-md bg-destructive-soft px-2.5 py-2 text-[12px] leading-4 text-destructive forced-colors:border forced-colors:border-[CanvasText]"
            >
              <Warning className="mt-0.5" />
              <span className="min-w-0 wrap-anywhere" dir="auto">
                {s.error}
              </span>
            </p>
          )}
          <div
            data-slot="cost-waterfall-io"
            className="grid grid-cols-2 gap-2 @max-[520px]:grid-cols-1"
          >
            <div className="grid content-start gap-1 min-w-0 rounded-md bg-card px-2.5 py-2 shadow-xs ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText]">
              <span className="text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
                {inLabel}
              </span>
              <p
                className={cn(
                  "m-0 max-h-[108px] -mx-1 px-1 overflow-auto overscroll-contain wrap-anywhere text-[12px] leading-[18px] text-foreground whitespace-pre-line rounded-[4px] outline-none [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  mono && "font-mono text-[11.5px]",
                )}
                dir="auto"
                data-mono={mono ? "" : undefined}
                ref={scrollable}
              >
                {s.input ?? "–"}
              </p>
            </div>
            <div className="grid content-start gap-1 min-w-0 rounded-md bg-card px-2.5 py-2 shadow-xs ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText]">
              <span className="text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
                {outLabel}
              </span>
              <p
                className={cn(
                  "m-0 max-h-[108px] -mx-1 px-1 overflow-auto overscroll-contain wrap-anywhere text-[12px] leading-[18px] whitespace-pre-line rounded-[4px] outline-none [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  s.status === "running" ? "text-muted-foreground" : "text-foreground",
                  mono && "font-mono text-[11.5px]",
                )}
                dir="auto"
                data-mono={mono ? "" : undefined}
                data-live={s.status === "running" ? "" : undefined}
                ref={scrollable}
              >
                {s.output ?? (s.status === "running" ? WAITING[s.kind] : "–")}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      ref={rootRef}
      data-slot="cost-waterfall"
      className={cn(
        "@container relative box-border w-full rounded-panel border border-border/70 bg-card text-muted-foreground shadow-card font-sans text-[13px] font-normal leading-5 text-start antialiased [--ui-cwfc-range:1] forced-colors:border-[CanvasText]",
        className,
      )}
      data-mode={mode}
      data-switching={switching ? "" : undefined}
    >
      <header
        data-slot="cost-waterfall-head"
        className="flex items-center gap-2 min-w-0 border-b border-border/70 py-2.5 ps-4 pe-3 @max-[520px]:flex-wrap @max-[520px]:gap-y-2 @max-[520px]:px-3"
      >
        <span className="grid flex-none place-items-center w-4 text-info">
          <Spark />
        </span>
        <span className="flex-none font-medium whitespace-nowrap text-foreground">{title}</span>
        {task && (
          <span
            className="flex-1 min-w-0 truncate text-muted-foreground @max-[520px]:order-5 @max-[520px]:basis-full"
            dir="auto"
            title={task}
          >
            {task}
          </span>
        )}
        <span
          data-slot="cost-waterfall-switch"
          className={cn(
            "relative grid flex-none grid-cols-2 ms-auto p-0.5 rounded-md bg-muted before:content-[''] before:absolute before:inset-y-0.5 before:start-0.5 before:w-[calc(50%-2px)] before:rounded-sm before:bg-card before:shadow-xs before:ring-1 before:ring-border/60 before:transition-transform before:duration-[320ms] before:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:before:transition-none",
            mode === "tokens" && "before:translate-x-full [&:dir(rtl)]:before:-translate-x-full",
          )}
          role="group"
          aria-label="Measure by"
        >
          {(["cost", "tokens"] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={cn(
                "relative m-0 h-6 px-2.5 border-0 bg-transparent rounded-sm text-[12px] font-medium leading-4 text-center cursor-pointer transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:px-3.5 [-webkit-tap-highlight-color:transparent]",
                mode === m ? "text-foreground" : "text-muted-foreground",
              )}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {m === "cost" ? "Cost" : "Tokens"}
            </button>
          ))}
        </span>
        <span
          data-slot="cost-waterfall-pill"
          className={pillVariants({ status: state })}
          data-status={state}
          aria-live="polite"
        >
          {state === "running" && (
            <span
              className="size-1.5 rounded-full bg-current motion-safe:animate-[pulse-soft_1400ms_ease-in-out_infinite]"
              aria-hidden="true"
            />
          )}
          {state === "running" ? "Live" : STATUS[state]}
        </span>
      </header>

      <dl
        data-slot="cost-waterfall-stats"
        className="m-0 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)] py-3 border-b border-border/70 @max-[520px]:grid-cols-2 @max-[520px]:gap-y-2.5 @max-[520px]:py-2.5"
      >
        <div className="grid gap-0.5 min-w-0 pe-4 ps-[22px] @max-[520px]:pe-3 @max-[520px]:ps-4">
          <dt className="truncate text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
            Total cost
          </dt>
          <dd className="m-0 flex items-baseline gap-2 min-w-0 overflow-hidden text-[15px] font-medium leading-6 text-foreground whitespace-nowrap tabular-nums">
            <span className={cn(live && LIVE_AMOUNT_CLASS)} data-live={live ? "" : undefined}>
              {formatCost(totalCost)}
            </span>
          </dd>
        </div>
        <div className="grid gap-0.5 min-w-0 px-4 border-s border-border/70 @max-[520px]:px-3">
          <dt className="truncate text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
            Total tokens
          </dt>
          <dd className="m-0 flex items-baseline gap-2 min-w-0 overflow-hidden text-[15px] font-medium leading-6 text-foreground whitespace-nowrap tabular-nums">
            <span className={cn(live && LIVE_AMOUNT_CLASS)} data-live={live ? "" : undefined}>
              {tokens(tin + tout)}
            </span>
            <span className="flex-none text-[12px] font-normal leading-4 tabular-nums text-muted-foreground @max-[520px]:hidden">
              {tokens(tin)} in · {tokens(tout)} out
            </span>
          </dd>
        </div>
        <div className="grid gap-0.5 min-w-0 px-4 border-s border-border/70 @max-[520px]:col-span-full @max-[520px]:border-s-0 @max-[520px]:ps-4 @max-[520px]:pe-3">
          <dt className="truncate text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
            Most expensive
          </dt>
          <dd
            className={cn(
              "m-0 flex items-baseline gap-2 min-w-0 overflow-hidden text-[15px] font-medium leading-6 text-foreground whitespace-nowrap tabular-nums",
              top && "-mx-1.5 px-1.5",
            )}
          >
            {top ? (
              <button
                type="button"
                data-slot="cost-waterfall-top"
                className="m-0 flex items-baseline gap-2 min-w-0 max-w-[calc(100%+12px)] -mx-1.5 px-1.5 py-0 border-0 bg-transparent rounded-sm text-inherit font-inherit text-start cursor-pointer transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                onClick={() => {
                  const path: string[] = [];
                  for (let r = findRow(top.id); r?.parentId; r = findRow(r.parentId))
                    path.push(r.parentId);
                  const shut = path.filter((id) => folded.includes(id));
                  if (shut.length) {
                    const next = folded.filter((id) => !shut.includes(id));
                    setInnerCollapsed(next);
                    onCollapsedChange?.(next);
                  }
                  setActive(top.id);
                  setOpen(top.id);

                  focusAfter.current = top.id;
                }}
              >
                <span className="min-w-0 truncate" dir="auto" title={top.name}>
                  {top.name}
                </span>
                <span className="flex-none text-[12px] font-normal leading-4 tabular-nums text-muted-foreground">
                  {formatCost(real(top.cost) ?? 0)}
                </span>
              </button>
            ) : (
              <span className="flex-none text-[12px] font-normal leading-4 tabular-nums text-muted-foreground">
                –
              </span>
            )}
          </dd>
        </div>
      </dl>

      <div
        data-slot="cost-waterfall-body"
        className="relative [--cwfc-row:32px] [--cwfc-bar:14px] [--cwfc-head:30px] [--cwfc-name:228px] [--cwfc-n:44px] [--cwfc-n-cost:52px] [--cwfc-n-time:50px] [--cwfc-pad:10px] [--cwfc-gap:12px] [--cwfc-end:16px] [--cwfc-indent:14px] [--cwfc-depth:6] @max-[720px]:[--cwfc-name:200px] @max-[520px]:[--cwfc-row:46px] @max-[520px]:[--cwfc-bar:10px] @max-[520px]:[--cwfc-end:12px] @max-[520px]:[--cwfc-depth:4]"
      >
        <div
          ref={layerRef}
          data-slot="cost-waterfall-layer"
          className="absolute inset-y-0 start-[calc(var(--cwfc-pad)+var(--cwfc-name)+var(--cwfc-gap))] end-[calc(var(--cwfc-end)+2*var(--cwfc-n)+var(--cwfc-n-cost)+var(--cwfc-n-time)+4*var(--cwfc-gap))] overflow-hidden pointer-events-none @max-[720px]:end-[calc(var(--cwfc-end)+var(--cwfc-n-cost)+var(--cwfc-n-time)+2*var(--cwfc-gap))] @max-[520px]:start-[var(--cwfc-pad)] @max-[520px]:end-[var(--cwfc-end)]"
          aria-hidden="true"
        >
          {ticks.map((v) => (
            <span
              key={`${mode}:${v}`}
              data-slot="cost-waterfall-tick"
              className={cn(
                "absolute top-0 start-[calc(var(--v)*100%/var(--ui-cwfc-range,1))] w-[0.5px] motion-safe:animate-[fade-in_420ms_ease_both]",
                v === 0 ? "bg-border" : "bg-border/60",
                flat.length
                  ? "bottom-0 @max-[520px]:bottom-auto @max-[520px]:h-[var(--cwfc-head)]"
                  : "bottom-auto h-[var(--cwfc-head)]",
              )}
              data-zero={v === 0 ? "" : undefined}
              style={{ "--v": v } as CSSProperties}
            >
              <span className="absolute top-[7px] start-1.5 text-[12px] leading-4 text-muted-foreground whitespace-nowrap tabular-nums">
                {tickLabel(v)}
              </span>
            </span>
          ))}
        </div>

        <div
          data-slot="cost-waterfall-cols"
          className="grid grid-cols-[var(--cwfc-name)_minmax(0,1fr)_var(--cwfc-n)_var(--cwfc-n)_var(--cwfc-n-cost)_var(--cwfc-n-time)] gap-x-[var(--cwfc-gap)] items-center h-[var(--cwfc-head)] ps-[var(--cwfc-pad)] pe-[var(--cwfc-end)] border-b border-border/70 text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground @max-[720px]:grid-cols-[var(--cwfc-name)_minmax(0,1fr)_var(--cwfc-n-cost)_var(--cwfc-n-time)] @max-[520px]:grid-cols-[minmax(0,1fr)_var(--cwfc-n-cost)_var(--cwfc-n-time)]"
          aria-hidden="true"
        >
          <span className="ps-1.5 @max-[520px]:hidden">Step</span>
          <span className="@max-[520px]:hidden" />
          <span className="text-end @max-[720px]:hidden @max-[520px]:invisible" data-col="in">
            In
          </span>
          <span className="text-end @max-[720px]:hidden @max-[520px]:invisible" data-col="out">
            Out
          </span>
          <span
            className={cn(
              "text-end @max-[520px]:invisible",
              mode === "tokens" && "@max-[720px]:hidden",
            )}
            data-col="cost"
          >
            Cost
          </span>
          <span
            className={cn(
              "hidden text-end @max-[520px]:invisible",
              mode === "tokens" && "@max-[720px]:block",
            )}
            data-col="tok"
          >
            Tokens
          </span>
          <span className="text-end @max-[520px]:invisible" data-col="time">
            Time
          </span>
        </div>

        {!flat.length && (
          <p
            data-slot="cost-waterfall-empty"
            className="relative m-0 px-4 pt-[22px] pb-6 text-[12px] leading-4 text-center text-muted-foreground"
          >
            {state === "running" ? "Waiting for the first step…" : "No steps in this run"}
          </p>
        )}

        <div
          data-slot="cost-waterfall-rows"
          className={cn(
            "relative",
            maxHeight && "overflow-y-auto overscroll-contain [scrollbar-width:thin]",
          )}
          role="tree"
          aria-label={title}
          hidden={!flat.length}
          data-scroll={maxHeight ? "" : undefined}
          style={maxHeight ? { maxHeight } : undefined}
        >
          {flat.map((r, rowIndex) => {
            const s = r.step;
            const kids = (s.children ?? []).length > 0;
            const isFolded = kids && folded.includes(s.id);
            const open = wantOpen === s.id;
            const [i, o] = tokensOf(s);
            const cost = hasCost(s) ? costOf(s) : undefined;
            const running = s.status === "running";
            const anyRunning = walk(s).some((x) => x.status === "running");
            const hiddenCount = isFolded ? walk(s).length - 1 : 0;
            const label = [
              s.name,
              KIND[s.kind],
              STATUS[s.status],
              cost !== undefined ? formatCost(cost) : "",
              i + o > 0 ? `${tokens(i + o)} tokens` : "",
              real(s.duration) !== undefined ? took(real(s.duration)!) : "",
              flagTop && top?.id === s.id ? "most expensive" : "",
            ]
              .filter(Boolean)
              .join(", ");
            const dur = real(s.duration);
            const delayMs = enterDelay.current.get(s.id) ?? 0;
            const tone: "agent" | "llm" | "tool" | "failed" =
              s.status === "failed" ? "failed" : s.kind;
            const vars = {
              "--s": r.start,
              "--d": r.size,
              "--split": r.split,
            } as CSSProperties;
            return (
              <div
                key={s.id}
                data-slot="cost-waterfall-item"
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards motion-reduce:transition-none motion-reduce:animate-none",
                  r.hidden ? "grid-rows-[0fr] opacity-0 pointer-events-none" : "grid-rows-[1fr]",
                )}
                data-hidden={r.hidden ? "" : undefined}
                style={
                  {
                    "--ui-cwfc-delay": `${delayMs}ms`,
                    animationDelay: `${delayMs}ms`,
                  } as CSSProperties
                }
              >
                <div
                  data-slot="cost-waterfall-clip"
                  className={cn(
                    "min-h-0 overflow-hidden",
                    rowIndex === flat.length - 1 && "rounded-b-panel",
                  )}
                >
                  <div
                    ref={(el) => {
                      if (el) rowEls.current.set(s.id, el);
                      else rowEls.current.delete(s.id);
                    }}
                    data-slot="cost-waterfall-row"
                    className={cn(
                      "group/row grid grid-cols-[var(--cwfc-name)_minmax(0,1fr)_var(--cwfc-n)_var(--cwfc-n)_var(--cwfc-n-cost)_var(--cwfc-n-time)] gap-x-[var(--cwfc-gap)] items-center h-[var(--cwfc-row)] ps-[var(--cwfc-pad)] pe-[var(--cwfc-end)] outline-none cursor-pointer transition-colors duration-150 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring motion-reduce:transition-none @max-[720px]:grid-cols-[var(--cwfc-name)_minmax(0,1fr)_var(--cwfc-n-cost)_var(--cwfc-n-time)] @max-[520px]:grid-cols-[minmax(0,1fr)_var(--cwfc-n-cost)_var(--cwfc-n-time)] @max-[520px]:grid-rows-[30px_12px] @max-[520px]:gap-y-0",
                      open && "bg-muted/60",
                      kindToneVariants({ tone }),
                    )}
                    role="treeitem"
                    aria-level={r.depth + 1}
                    aria-expanded={kids ? !isFolded : undefined}
                    aria-selected={open}
                    aria-hidden={r.hidden || undefined}
                    aria-description={label}
                    tabIndex={!r.hidden && activeId === s.id ? 0 : -1}
                    data-kind={s.kind}
                    data-status={s.status}
                    data-parent={kids ? "" : undefined}
                    data-folded={isFolded ? "" : undefined}
                    data-open={open ? "" : undefined}
                    style={vars}
                    onClick={() => {
                      setActive(s.id);
                      setOpen(open ? null : s.id);
                    }}
                    onFocus={(e) => e.target === e.currentTarget && setActive(s.id)}
                    onKeyDown={(e) => onKey(e, r)}
                  >
                    <div className="flex items-center h-[var(--cwfc-row)] min-w-0 @max-[520px]:col-start-1 @max-[520px]:row-start-1 @max-[520px]:h-[30px]">
                      {r.depth > 0 && (
                        <span
                          className={cn("flex-none self-stretch", GUIDE_LINE_CLASS)}
                          style={{
                            width: `calc(min(${r.depth}, var(--cwfc-depth)) * var(--cwfc-indent))`,
                          }}
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={cn(
                          "grid flex-none place-items-center w-4 h-5 me-1 rounded-[4px] text-muted-foreground transition-colors duration-150 motion-reduce:transition-none [@media(pointer:coarse)]:w-6 [@media(pointer:coarse)]:h-7 [@media(pointer:coarse)]:-ms-1",
                          kids && "hover:bg-muted hover:text-foreground",
                        )}
                        data-leaf={kids ? undefined : ""}
                        aria-hidden="true"
                        onClick={(e) => {
                          if (!kids) return;
                          e.stopPropagation();
                          setActive(s.id);
                          toggle(s.id);
                        }}
                      >
                        {kids && <Chevron folded={isFolded} />}
                      </span>
                      <span className="grid flex-none place-items-center size-5 me-2 rounded-[5px] bg-card shadow-xs ring-1 ring-border/70 [&_svg]:size-3">
                        {s.icon ?? <span className="size-2 rounded-[2px] bg-[var(--k-mark)]" />}
                      </span>
                      <span
                        className="flex items-baseline gap-1.5 flex-1 min-w-0 overflow-hidden whitespace-nowrap"
                        title={`${s.name}${(s.model ?? s.detail) ? ` · ${s.model ?? s.detail}` : ""}`}
                      >
                        <span
                          className={cn(
                            "flex-none max-w-full truncate text-foreground",
                            kids && "font-medium",
                          )}
                          dir="auto"
                        >
                          {s.name}
                        </span>
                        {(s.model ?? s.detail) && (
                          <span
                            className="min-w-0 truncate text-[12px] text-muted-foreground @max-[520px]:hidden"
                            dir="auto"
                          >
                            {s.model ?? s.detail}
                          </span>
                        )}
                      </span>
                      {hiddenCount > 0 && (
                        <span className="flex-none h-[18px] ms-1.5 px-[5px] rounded-[4px] bg-muted text-[11px] font-medium leading-[18px] tabular-nums text-foreground/80 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both">
                          +{hiddenCount}
                        </span>
                      )}
                      {flagTop && top?.id === s.id && (
                        <span className="flex-none h-4 ms-1.5 px-[5px] rounded-[4px] bg-warning-soft text-warning text-[10px] font-medium leading-4 tracking-[0.3px] uppercase motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both">
                          Top
                        </span>
                      )}
                      {running && !kids && (
                        <span
                          className="grid flex-none place-items-center w-4 ms-1 text-info"
                          data-status="running"
                        >
                          <Spinner />
                        </span>
                      )}
                      {s.status === "failed" && (
                        <span
                          className="grid flex-none place-items-center w-4 ms-1 text-destructive"
                          data-status="failed"
                        >
                          <Warning />
                        </span>
                      )}
                    </div>

                    <div className="relative h-[var(--cwfc-row)] min-w-0 overflow-hidden @max-[520px]:col-span-full @max-[520px]:row-start-2 @max-[520px]:h-3">
                      <span
                        data-slot="cost-waterfall-bar"
                        className={cn(
                          "absolute overflow-hidden top-[calc(50%-var(--cwfc-bar)/2)] start-[calc(var(--s)*100%/var(--ui-cwfc-range,1))] w-[max(2px,calc(var(--d)*100%/var(--ui-cwfc-range,1)))] h-[var(--cwfc-bar)] [box-shadow:inset_0_0_0_0.5px_var(--k-edge)] group-hover/row:[box-shadow:inset_0_0_0_1px_var(--k-mark)] group-data-[open]/row:[box-shadow:inset_0_0_0_1px_var(--k-mark)] motion-safe:animate-[clip-reveal_560ms_cubic-bezier(0.32,0.72,0.24,1)_both] motion-reduce:animate-none motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                          kids ? "rounded-[3px]" : "rounded-[4px] @max-[520px]:rounded-[3px]",
                          r.credit
                            ? "[background:repeating-linear-gradient(135deg,var(--k-bg)_0_3px,transparent_3px_6px)]"
                            : "bg-[var(--k-bg)]",
                          switching
                            ? "[transition:inset-inline-start_560ms_cubic-bezier(0.32,0.72,0.24,1),width_560ms_cubic-bezier(0.32,0.72,0.24,1),box-shadow_160ms_ease]"
                            : "[transition:box-shadow_160ms_ease,background-color_240ms_ease]",
                          anyRunning &&
                            "before:content-[''] before:absolute before:inset-0 before:[background:linear-gradient(90deg,transparent,var(--card),transparent)_-60px_0/60px_100%_no-repeat] before:opacity-70 before:motion-safe:animate-[shimmer-glint_1500ms_linear_infinite] after:content-[''] after:absolute after:inset-y-0 after:end-0 after:w-[min(28px,100%)] after:[background:linear-gradient(90deg,transparent,var(--k-edge))] [&:dir(rtl)]:after:[background:linear-gradient(270deg,transparent,var(--k-edge))] after:motion-safe:animate-[fade-half_1100ms_ease-in-out_infinite_alternate]",
                        )}
                        style={{ animationDelay: `${delayMs + 60}ms` }}
                        data-kind={s.kind}
                        data-status={anyRunning ? "running" : s.status}
                        data-credit={r.credit ? "" : undefined}
                      >
                        <span
                          className={cn(
                            "absolute inset-y-0 end-0 w-[calc(var(--split)*100%)] bg-[var(--k-out)] motion-reduce:transition-none",
                            switching
                              ? "transition-[width] duration-[560ms] ease-[cubic-bezier(0.32,0.72,0.24,1)]"
                              : "transition-[width] duration-[240ms] ease-in-out",
                          )}
                        />
                      </span>
                    </div>

                    <span
                      className="min-w-0 overflow-hidden text-[12px] leading-4 text-end text-muted-foreground whitespace-nowrap tabular-nums @max-[720px]:hidden"
                      data-col="in"
                    >
                      <span
                        className={cn(anyRunning && i > 0 && LIVE_AMOUNT_CLASS)}
                        data-live={anyRunning && i > 0 ? "" : undefined}
                      >
                        {i > 0 ? tokens(i) : "–"}
                      </span>
                    </span>
                    <span
                      className="min-w-0 overflow-hidden text-[12px] leading-4 text-end text-muted-foreground whitespace-nowrap tabular-nums @max-[720px]:hidden"
                      data-col="out"
                    >
                      <span
                        className={cn(anyRunning && o > 0 && LIVE_AMOUNT_CLASS)}
                        data-live={anyRunning && o > 0 ? "" : undefined}
                      >
                        {o > 0 ? tokens(o) : "–"}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "min-w-0 overflow-hidden text-[12px] leading-4 text-end text-foreground whitespace-nowrap tabular-nums @max-[520px]:col-start-2 @max-[520px]:row-start-1",
                        kids && "font-medium",
                        mode === "tokens" && "@max-[720px]:hidden",
                      )}
                      data-col="cost"
                    >
                      <span
                        className={cn(anyRunning && cost !== undefined && LIVE_AMOUNT_CLASS)}
                        data-live={anyRunning && cost !== undefined ? "" : undefined}
                      >
                        {cost !== undefined ? formatCost(cost) : "–"}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "hidden min-w-0 overflow-hidden text-[12px] leading-4 text-end text-muted-foreground whitespace-nowrap tabular-nums @max-[520px]:col-start-2 @max-[520px]:row-start-1",
                        mode === "tokens" && "@max-[720px]:block",
                      )}
                      data-col="tok"
                    >
                      <span
                        className={cn(anyRunning && i + o > 0 && LIVE_AMOUNT_CLASS)}
                        data-live={anyRunning && i + o > 0 ? "" : undefined}
                      >
                        {i + o > 0 ? tokens(i + o) : "–"}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "min-w-0 overflow-hidden text-[12px] leading-4 text-end whitespace-nowrap tabular-nums @max-[520px]:col-start-3 @max-[520px]:row-start-1",
                        s.status === "failed" ? "text-destructive" : "text-muted-foreground",
                      )}
                      data-col="time"
                    >
                      <span
                        className={cn(anyRunning && dur !== undefined && LIVE_AMOUNT_CLASS)}
                        data-live={anyRunning && dur !== undefined ? "" : undefined}
                      >
                        {dur !== undefined ? took(dur) : "–"}
                      </span>
                    </span>
                  </div>
                  {!r.hidden && (open || closing === s.id) && details(s, !open, r.depth)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
