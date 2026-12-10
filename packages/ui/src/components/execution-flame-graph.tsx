"use client";

import { Input as BaseInput } from "@base-ui/react/input";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/*
 * Agent Flame Graph – a multi-agent run's call stack as an icicle.
 * Like the flame chart of a performance panel, but for agents: the run on top, under it its subagents, under them
 * their LLM calls and tool calls – every block as wide as it took. One quiet card, the run in numbers on top.
 *   · switch between Time, Tokens and Cost – every block glides to its new width
 *   · click a block (or press Enter) to zoom into it: it slides out to the full width, a breadcrumb shows the path;
 *     a crumb, Esc or Backspace zooms back out
 *   · search highlights the matching blocks across the graph and fades the rest – "14 matches · 38% of time"
 *   · hover or focus a block for a small card: what it is, its own time and its total, tokens, cost, model or tool –
 *     a failed block's card offers Retry (or press R on it); on a touch screen a tap keeps the card open
 *   · a live run grows at its right edge – the running blocks carry a soft sheen and a glowing leading edge
 *   · agents carry their pixel mark (it twinkles while they run), LLM and tool calls their maker's logo
 * Keyboard: the graph is one tab stop – ← → move along a row, ↑ to the parent, ↓ to the first child, Enter zooms,
 * Esc / Backspace zooms out, R retries a failed block.
 */

export type FlameKind = "agent" | "llm" | "tool";
export type FlameStatus = "running" | "done" | "failed";
export type FlameMetric = "time" | "tokens" | "cost";

export type FlameNode = {
  id: string;
  name: string;
  kind: FlameKind;
  /** Leave it out with an `end` for done, without one for running */
  status?: FlameStatus;
  /** When it started, in ms from the start of the run */
  start: number;
  /** When it ended, in ms from the start of the run – leave it out while it runs. With status "running" it is how far
   *  the block reaches for now, e.g. a retried call re-running in its place */
  end?: number;
  /** Its own tokens – an agent's children are added on top */
  tokens?: number;
  /** Its own cost – an agent's children are added on top */
  cost?: number;
  /** The model of an LLM call or an agent */
  model?: string;
  /** The app behind a tool call, e.g. "GitHub" */
  tool?: string;
  /** A few muted words in the card – the prompt's purpose, the arguments */
  detail?: string;
  /** What went wrong – shown in the card of a failed block */
  error?: string;
  /** The model maker's or the tool's logo (12px) – agents always get their pixel mark */
  icon?: ReactNode;
  /** An agent's own color for its pixel mark – defaults to blue */
  color?: string;
  children?: FlameNode[];
};

export type ExecutionFlameGraphProps = {
  root: FlameNode;
  /** The clock, in ms from the start of the run – e.g. a faster one for a demo */
  now?: number;
  /** When the run started (epoch ms) – without `now`, the component keeps its own clock from here while it runs */
  startedAt?: number;
  /** What sizes the blocks – controlled */
  metric?: FlameMetric;
  defaultMetric?: FlameMetric;
  onMetricChange?: (metric: FlameMetric) => void;
  /** The id of the block that fills the width – controlled, null for the whole run */
  zoomId?: string | null;
  defaultZoomId?: string | null;
  onZoomChange?: (id: string | null, node: FlameNode) => void;
  /** The search – controlled */
  query?: string;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  /** Offers Retry on failed blocks – in their card, or R on a focused failed block */
  onRetry?: (block: FlameNode) => void;
  title?: string;
  /** The first crumb of the breadcrumb (default "Run") */
  rootLabel?: string;
  /** Formats every cost – defaults to dollars, e.g. "$0.042" */
  formatCost?: (amount: number) => string;
  className?: string;
};

/* ---------- Helpers ---------- */

/** One block of the graph, with its numbers worked out */
type Item = {
  key: string;
  n: FlameNode;
  depth: number;
  parent?: Item;
  kids: Item[];
  /** Start and end in ms – a running block ends at "now" */
  s: number;
  e: number;
  /** Tokens and cost, its own plus everything below it */
  tok: number;
  usd: number;
  running: boolean;
  /** It, or something below it, still runs */
  live: boolean;
};

const ROW = 22;
const ROWS = 10;
const MOVE = 450;

const KIND: Record<FlameKind, string> = {
  agent: "Agent",
  llm: "LLM call",
  tool: "Tool call",
};

const METRICS: { id: FlameMetric; label: string }[] = [
  { id: "time", label: "Time" },
  { id: "tokens", label: "Tokens" },
  { id: "cost", label: "Cost" },
];

/** A block narrower than this shows no text, one wider than the second also its number */
const LABEL_MIN = 40;
const VALUE_MIN = 150;

const kindVars = (kind: FlameKind, failed?: boolean) => {
  if (failed) {
    return "[--k-bg:color-mix(in_srgb,var(--destructive)_11%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--destructive)_18%,transparent)] [--k-edge:color-mix(in_srgb,var(--destructive)_34%,transparent)] [--k-ink:var(--destructive)] [--k-hover:color-mix(in_srgb,var(--destructive)_62%,transparent)]";
  }
  if (kind === "llm") {
    return "[--k-bg:color-mix(in_srgb,var(--ui-indigo)_11%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--ui-indigo)_18%,transparent)] [--k-edge:color-mix(in_srgb,var(--ui-indigo)_32%,transparent)] dark:[--k-edge:color-mix(in_srgb,var(--ui-indigo)_40%,transparent)] [--k-ink:var(--ui-indigo)] [--k-hover:color-mix(in_srgb,var(--ui-indigo)_60%,transparent)]";
  }
  if (kind === "tool") {
    return "[--k-bg:color-mix(in_srgb,var(--ui-cyan)_10%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--ui-cyan)_16%,transparent)] [--k-edge:color-mix(in_srgb,var(--ui-cyan)_30%,transparent)] dark:[--k-edge:color-mix(in_srgb,var(--ui-cyan)_38%,transparent)] [--k-ink:var(--ui-cyan)] [--k-hover:color-mix(in_srgb,var(--ui-cyan)_58%,transparent)]";
  }
  return "[--k-bg:color-mix(in_srgb,var(--foreground)_5%,transparent)] dark:[--k-bg:color-mix(in_srgb,var(--foreground)_8%,transparent)] [--k-edge:color-mix(in_srgb,var(--foreground)_11%,transparent)] dark:[--k-edge:color-mix(in_srgb,var(--foreground)_15%,transparent)] [--k-ink:color-mix(in_srgb,var(--foreground)_80%,transparent)] [--k-hover:color-mix(in_srgb,var(--foreground)_24%,transparent)] dark:[--k-hover:color-mix(in_srgb,var(--foreground)_34%,transparent)]";
};

/** Only real, positive numbers – NaN, Infinity and negatives count as nothing */
const fin = (n?: number) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const strip = (s: string) => s.replace(/\.0$/, "");
const compact = (n: number) =>
  n < 1e9
    ? `${strip((n / 1e6).toFixed(1))}M`
    : n < 1e12
      ? `${strip((n / 1e9).toFixed(1))}B`
      : `${strip((n / 1e12).toFixed(1))}T`;
const dollars = (n: number) =>
  n <= 0
    ? "$0"
    : n < 0.001
      ? "<$0.001"
      : n < 0.01
        ? `$${n.toFixed(3)}`
        : n < 1000
          ? `$${n.toFixed(2)}`
          : n < 1e6
            ? `$${Math.round(n).toLocaleString("en-US")}`
            : `$${compact(n)}`;
const tokens = (n: number) =>
  n < 1000 ? String(Math.round(n)) : n < 999_950 ? `${strip((n / 1000).toFixed(1))}K` : compact(n);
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
const tickTime = (v: number) => {
  if (v === 0) return "0";
  if (v < 1000) return `${Math.round(v)}ms`;
  if (v < 60_000) return `${strip((v / 1000).toFixed(1))}s`;
  const s = Math.round(v / 1000);
  if (s < 3600) return s % 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s / 60}m`;
  const m = Math.round(s / 60);
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`;
};
const share = (p: number) =>
  p <= 0 ? "0%" : p < 0.01 ? "<1%" : `${Math.min(100, Math.round(p * 100))}%`;

/** The next round number at or above v – the axis of a live run snaps to these, so it rescales rarely */
const niceCeil = (v: number) => {
  if (!(v > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v * 0.999999) return m * p;
  return 10 * p;
};

/** Steps between ticks: clock-friendly for time, 1-2-5 for tokens and cost */
const TIME_STEPS = [
  1, 2, 5, 10, 20, 50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 15e3, 3e4, 6e4, 12e4, 3e5, 6e5, 9e5, 18e5,
  36e5, 72e5, 108e5, 216e5, 432e5, 864e5,
];
const stepFor = (raw: number, metric: FlameMetric) => {
  if (metric === "time") {
    const t = TIME_STEPS.find((s) => s >= raw);
    if (t) return t;
  }
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9))));
  return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? 10 * p;
};

const isRunning = (n: FlameNode) =>
  n.status === "running" || (n.status === undefined && n.end === undefined);
const nameOf = (n: FlameNode) =>
  n.name?.trim() ||
  (n.kind === "agent" ? "Untitled agent" : n.kind === "llm" ? "LLM call" : "Tool call");
const valueOf = (it: Item, m: FlameMetric) =>
  m === "time" ? it.e - it.s : m === "tokens" ? it.tok : it.usd;

/** The time it spent itself – its length minus the time its children cover */
const selfTime = (it: Item) => {
  const spans = it.kids
    .map((k) => [Math.max(k.s, it.s), Math.min(k.e, it.e)] as const)
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0]);
  let covered = 0;
  let to = -Infinity;
  for (const [a, b] of spans) {
    if (b <= to) continue;
    covered += b - Math.max(a, to);
    to = b;
  }
  return Math.max(0, it.e - it.s - covered);
};

/* ---------- Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com) ---------- */

const SearchIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <path
      d="M17.5 17.5L22 22"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M20 11C20 6.02944 15.9706 2 11 2C6.02944 2 2 6.02944 2 11C2 15.9706 6.02944 20 11 20C15.9706 20 20 15.9706 20 11Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

const CancelIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <path
      d="M19 5L5 19M5 5L19 19"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const RetryIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <path
      d="M20.4879 15C19.2524 18.4956 15.9187 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C15.7292 3 18.9286 5.26806 20.2941 8.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M15 9H18C19.4142 9 20.1213 9 20.5607 8.56066C21 8.12132 21 7.41421 21 6V3"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const PlayIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <path
      d="M18.8906 12.846C18.5371 14.189 16.8667 15.138 13.5257 17.0361C10.296 18.8709 8.6812 19.7884 7.37983 19.4196C6.8418 19.2671 6.35159 18.9776 5.95624 18.5787C5 17.6139 5 15.7426 5 12C5 8.2574 5 6.3861 5.95624 5.42132C6.35159 5.02245 6.8418 4.73288 7.37983 4.58042C8.6812 4.21165 10.296 5.12907 13.5257 6.96393C16.8667 8.86197 18.5371 9.811 18.8906 11.154C19.0365 11.7084 19.0365 12.2916 18.8906 12.846Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

const ChevronIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none [&:dir(rtl)]:scale-x-[-1]"
    aria-hidden="true"
  >
    <path
      d="M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** An agent's pixel mark – twinkles in a diagonal wave while it runs */
function Mark({
  id,
  color,
  busy,
  className,
}: {
  id: string;
  color?: string;
  busy?: boolean;
  className?: string;
}) {
  const cells = pixelPattern(id);
  return (
    <span
      data-slot="agent-flame-graph-mark"
      className={cn(
        "grid flex-none [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] place-content-center w-4 h-4 [--afg-m:var(--info)]",
        className,
      )}
      data-busy={busy ? "" : undefined}
      style={
        color
          ? ({
              "--afg-m": color,
            } as CSSProperties)
          : undefined
      }
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] [background:var(--afg-m)]",
            on ? "opacity-100" : "opacity-0",
            busy && on && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{
            animationDelay: `${WAVE[i]}ms`,
          }}
        />
      ))}
    </span>
  );
}

/* ---------- The component ---------- */

export function ExecutionFlameGraph({
  root,
  now: nowProp,
  startedAt,
  metric: metricProp,
  defaultMetric = "time",
  onMetricChange,
  zoomId,
  defaultZoomId = null,
  onZoomChange,
  query: queryProp,
  defaultQuery = "",
  onQueryChange,
  title = "Flame graph",
  rootLabel = "Run",
  formatCost = dollars,
  onRetry,
  className,
}: ExecutionFlameGraphProps) {
  const tipId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const blockEls = useRef(new Map<string, HTMLDivElement>());

  /* ---------- Controlled or not ---------- */

  const [innerMetric, setInnerMetric] = useState<FlameMetric>(defaultMetric);
  const metric = metricProp ?? innerMetric;
  const setMetric = (m: FlameMetric) => {
    setInnerMetric(m);
    onMetricChange?.(m);
  };
  const [innerQuery, setInnerQuery] = useState(defaultQuery);
  const query = queryProp ?? innerQuery;
  const setQuery = (q: string) => {
    setInnerQuery(q);
    onQueryChange?.(q);
  };
  const [innerZoom, setInnerZoom] = useState<string | null>(defaultZoomId);
  const wantZoom = zoomId === undefined ? innerZoom : zoomId;

  /* ---------- The clock ---------- */

  const anyRunning = (n: FlameNode): boolean => isRunning(n) || (n.children ?? []).some(anyRunning);
  const liveData = anyRunning(root);
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined || startedAt === undefined || !liveData) return;
    const t = window.setInterval(() => setTick(Date.now()), 100);
    return () => window.clearInterval(t);
  }, [liveData, nowProp, startedAt]);
  const lastEnd = (n: FlameNode): number =>
    Math.max(fin(n.end ?? n.start), ...(n.children ?? []).map(lastEnd));
  const now = fin(
    nowProp ?? (startedAt !== undefined && liveData ? tick - startedAt : lastEnd(root)),
  );

  /* ---------- The tree, flat, with its numbers ---------- */

  const items: Item[] = [];
  const seen = new Set<string>();
  let maxDepth = 0;
  const build = (n: FlameNode, depth: number, parent?: Item): Item => {
    // Duplicate ids still get their own block
    const key = seen.has(n.id) ? `${n.id}~${items.length}` : n.id;
    seen.add(key);
    const running = isRunning(n);
    const s = fin(n.start);
    const it: Item = {
      key,
      n,
      depth,
      parent,
      kids: [],
      s,
      e: running
        ? n.status === "running" && n.end !== undefined
          ? Math.max(fin(n.end), s)
          : Math.max(now, s)
        : Math.max(fin(n.end ?? n.start), s),
      tok: fin(n.tokens),
      usd: fin(n.cost),
      running,
      live: running,
    };
    items.push(it);
    maxDepth = Math.max(maxDepth, depth);
    for (const c of n.children ?? []) {
      const k = build(c, depth + 1, it);
      it.kids.push(k);
      it.tok += k.tok;
      it.usd += k.usd;
      it.live ||= k.live;
      // A parent always reaches as far as its children do
      it.e = Math.max(it.e, k.e);
    }
    return it;
  };
  const top = build(root, 0);
  const view = (wantZoom != null && items.find((i) => i.n.id === wantZoom)) || top;
  const zoomTo = (it?: Item) => {
    if (!it) return;
    const id = it === top ? null : it.n.id;
    setInnerZoom(id);
    onZoomChange?.(id, it.n);
  };

  /* ---------- Where every block goes: x and width in the metric, then in pixels ---------- */

  const pos = new Map<string, { x: number; w: number }>();
  if (metric === "time")
    for (const it of items)
      pos.set(it.key, {
        x: it.s,
        w: it.e - it.s,
      });
  else {
    // Tokens and cost: an icicle – children packed side by side from their parent's left edge
    const pack = (it: Item, x: number) => {
      pos.set(it.key, {
        x,
        w: valueOf(it, metric),
      });
      let c = x;
      for (const k of it.kids) {
        pack(k, c);
        c += valueOf(k, metric);
      }
    };
    pack(top, 0);
  }
  const vp = pos.get(view.key)!;
  // A live block leaves room to grow, on a round number – a finished one fills the width exactly
  const span = vp.w > 0 ? (view.live ? niceCeil(vp.w * 1.06) : vp.w) : 1;
  const d0 = vp.x;
  const empty = vp.w <= 0;
  const [W, setW] = useState(0);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    const raf = scheduleMotionFrame(() => setReady(true));
    return () => {
      ro.disconnect();
      cancelMotionFrame(raf);
    };
  }, []);
  const narrow = W > 0 && W < 460;

  // Deep zooms slide the rows up, so the zoomed block keeps its parent and grandparent above it
  const shift = Math.max(0, view.depth - 2);
  // A fixed height for the graph – nothing jumps on a zoom; deeper trees scroll inside
  const rows = ROWS;
  const toPx = (v: number) => ((v - d0) / span) * W;
  type Place = {
    L: number;
    w: number;
    y: number;
    shown: boolean;
    ctx: boolean;
    inView: boolean;
  };
  const place = new Map<string, Place>();
  const pathKeys = new Set<string>();
  for (let p: Item | undefined = view.parent; p; p = p.parent) pathKeys.add(p.key);
  const inside = (it: Item) => {
    for (let p: Item | undefined = it; p; p = p.parent) if (p === view) return true;
    return false;
  };
  for (const it of items) {
    const p = pos.get(it.key)!;
    let L = toPx(p.x);
    let R = toPx(p.x + p.w);
    const y = (it.depth - shift) * ROW;
    const outside = R <= 0.5 || L >= W - 0.5 || empty;
    if (outside) {
      // Off to the side: it slides out of view, never to absurd numbers
      L = clamp(L, -2 * W, 3 * W);
      R = clamp(R, L, L + 2 * W);
    } else {
      L = Math.max(0, L);
      R = Math.min(W, R);
    }
    const raw = R - L;
    const w = raw >= 3 ? raw - 1 : raw;
    const ctx = pathKeys.has(it.key);
    const inView = ctx || inside(it);
    place.set(it.key, {
      L,
      w,
      y,
      ctx,
      inView,
      shown: !outside && raw >= 1 && y >= 0 && inView,
    });
  }
  const shown = items.filter((it) => place.get(it.key)!.shown);

  // Blocks glide only when the picture changes – zoom, metric, a rescale – and follow a live clock closely otherwise
  const moveKey = `${metric}|${view.key}|${d0}|${span}`;
  const [moveSeen, setMoveSeen] = useState(moveKey);
  const [moving, setMoving] = useState(false);
  if (moveSeen !== moveKey) {
    setMoveSeen(moveKey);
    setMoving(true);
  }
  useEffect(() => {
    if (!moving) return;
    const t = window.setTimeout(() => setMoving(false), MOVE + 80);
    return () => window.clearTimeout(t);
  }, [moving, moveSeen]);

  // The first picture builds top-down, a row at a time; later blocks just grow in
  const initialKeys = useRef<Set<string> | null>(null);
  if (!initialKeys.current) {
    initialKeys.current = new Set(items.map((it) => it.key));
  }

  /* ---------- The axis ---------- */

  const ticks: number[] = [];
  if (W > 0 && !empty) {
    const step = stepFor(span / Math.max(2, Math.floor(W / 96)), metric);
    for (let v = 0; v < span - step * 0.3 && ticks.length < 40; v += step) ticks.push(v);
  }
  const tickLabel = (v: number) =>
    metric === "time"
      ? tickTime(v)
      : metric === "tokens"
        ? tokens(v)
        : v === 0
          ? "0"
          : formatCost(v);
  const nowX = metric === "time" && view.live && !empty ? toPx(now) : null;

  /* ---------- Search ---------- */

  const q = query.trim().toLowerCase();
  const matchSet = new Set<string>();
  // Agents match by name only – their model would light up every block under them
  if (q)
    for (const it of items)
      if (
        [nameOf(it.n), ...(it.n.kind === "agent" ? [] : [it.n.model, it.n.tool, it.n.detail])].some(
          (t) => t?.toLowerCase().includes(q),
        )
      )
        matchSet.add(it.key);
  const hasMatchAbove = (it: Item) => {
    for (let p = it.parent; p; p = p.parent) if (matchSet.has(p.key)) return true;
    return false;
  };
  let found = "";
  let foundShort = "";
  if (q) {
    const n = matchSet.size;
    const tops = items.filter((it) => matchSet.has(it.key) && !hasMatchAbove(it));
    const whole = valueOf(top, metric);
    let part = 0;
    if (metric === "time") {
      // Time: the stretch the matches cover, so parallel calls don't count twice
      const iv = tops.map((t) => [t.s, t.e] as const).sort((a, b) => a[0] - b[0]);
      let to = -Infinity;
      for (const [a, b] of iv) {
        if (b <= to) continue;
        part += b - Math.max(a, to);
        to = b;
      }
    } else part = tops.reduce((s, t) => s + valueOf(t, metric), 0);
    const pct = whole > 0 ? share(part / whole) : "";
    found = n
      ? `${n.toLocaleString("en-US")} ${n === 1 ? "match" : "matches"}${pct ? ` · ${pct} of ${metric === "time" ? "time" : metric}` : ""}`
      : "No matches";
    foundShort = n ? `${n.toLocaleString("en-US")}${pct ? ` · ${pct}` : ""}` : "None";
  }
  const [finding, setFinding] = useState(false);
  const searchOpen = !narrow || finding || !!query;

  /* ---------- Hover, focus and the card ---------- */

  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const pointerX = useRef<number | null>(null);
  const leaveT = useRef(0);
  // Touch has no hover: a tapped block keeps its card open until a tap somewhere else
  const [pinKey, setPinKey] = useState<string | null>(null);
  const pointerKind = useRef("mouse");
  const tipKey = [hoverKey, focusKey, pinKey].find((k) => k && place.get(k)?.shown) ?? null;
  useEffect(() => {
    if (!pinKey) return;
    const away = (e: PointerEvent) => {
      const t = getEventTarget(e) as Node;
      if (tipRef.current?.contains(t) || [...blockEls.current.values()].some((b) => b.contains(t)))
        return;
      setPinKey(null);
    };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }, [pinKey]);
  const tipItem = tipKey ? items.find((i) => i.key === tipKey) : undefined;
  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (!tip || !tipKey) return;
    try {
      if ("showPopover" in tip && !tip.matches(":popover-open")) tip.showPopover();
    } catch {
      /* not supported – it stays a fixed element */
    }
    let raf = 0;
    const follow = () => {
      const b = blockEls.current.get(tipKey);
      const v = viewRef.current;
      if (b && v) {
        const r = b.getBoundingClientRect();
        const vr = v.getBoundingClientRect();
        const left = Math.max(r.left, vr.left);
        const right = Math.max(left, Math.min(r.right, vr.right));
        const ax =
          hoverKey === tipKey && pointerX.current !== null
            ? clamp(pointerX.current, left, right)
            : (left + right) / 2;
        const vw = document.documentElement.clientWidth || window.innerWidth;
        const vh = window.innerHeight;
        const w = tip.offsetWidth;
        const h = tip.offsetHeight;
        let y = r.bottom + 8;
        let side = "below";
        if (y + h > vh - 8 && r.top - h - 8 > 8) {
          y = r.top - h - 8;
          side = "above";
        }
        tip.style.left = `${Math.round(clamp(ax - w / 2, 8, Math.max(8, vw - w - 8)))}px`;
        tip.style.top = `${Math.round(y)}px`;
        tip.dataset.side = side;
      }
      raf = scheduleMotionFrame(follow);
    };
    follow();
    return () => cancelMotionFrame(raf);
  }, [tipKey, hoverKey]);
  useEffect(() => () => window.clearTimeout(leaveT.current), []);

  // In a scaled-down preview (a library card) the card would be out of scale – it stays away there
  const scaled = () => {
    const el = rootRef.current;
    return !!el && el.offsetWidth > 0 && el.getBoundingClientRect().width / el.offsetWidth < 0.7;
  };

  /* ---------- Keyboard: one block in the tab order ---------- */

  const [active, setActive] = useState<string>(top.key);
  const activeKey = place.get(active)?.shown ? active : view.key;
  const byRow = new Map<number, Item[]>();
  for (const it of shown) byRow.set(it.depth, [...(byRow.get(it.depth) ?? []), it]);
  for (const r of byRow.values()) r.sort((a, b) => place.get(a.key)!.L - place.get(b.key)!.L);
  const focusItem = (it?: Item) => {
    if (!it || !place.get(it.key)?.shown) return;
    setActive(it.key);
    blockEls.current.get(it.key)?.focus();
  };
  // A focused block that slid out of view hands the focus to the zoomed block
  useEffect(() => {
    const el = getActiveElement() as HTMLElement | null;
    const k = el?.dataset?.afgcKey;
    if (k && blockEls.current.get(k) === el && !place.get(k)?.shown) focusItem(view);
  });
  const onBlockKey = (e: KeyboardEvent<HTMLDivElement>, it: Item) => {
    const row = byRow.get(it.depth) ?? [];
    const i = row.indexOf(it);
    const keys: Record<string, () => void> = {
      ArrowLeft: () => focusItem(row[i - 1]),
      ArrowRight: () => focusItem(row[i + 1]),
      ArrowUp: () => focusItem(it.parent),
      ArrowDown: () =>
        focusItem(
          it.kids
            .filter((k) => place.get(k.key)?.shown)
            .sort((a, b) => place.get(a.key)!.L - place.get(b.key)!.L)[0],
        ),
      Home: () => focusItem(view),
      Enter: () => zoomTo(it === view ? it.parent : it),
      " ": () => zoomTo(it === view ? it.parent : it),
      Escape: () => (view.parent ? zoomTo(view.parent) : setFocusKey(null)),
      Backspace: () => view.parent && zoomTo(view.parent),
      r: () => retry(it),
      R: () => retry(it),
    };
    if (
      !keys[e.key] ||
      ((e.key === "r" || e.key === "R") && (!canRetry(it) || e.metaKey || e.ctrlKey || e.altKey))
    )
      return;
    e.preventDefault();
    e.stopPropagation();
    keys[e.key]();
  };

  /* ---------- Breadcrumb ---------- */

  const path: Item[] = [];
  for (let p: Item | undefined = view; p; p = p.parent) path.unshift(p);
  const keep = narrow ? 3 : 5;
  const crumbs: (Item | "more")[] =
    path.length > keep ? [path[0], "more", ...path.slice(path.length - (keep - 2))] : path;

  /* ---------- The run in numbers ---------- */

  const total = `${took(top.e - top.s)} · ${tokens(top.tok)} tokens · ${formatCost(top.usd)}`;
  const valueText = (it: Item) =>
    metric === "time"
      ? took(it.e - it.s)
      : metric === "tokens"
        ? tokens(it.tok)
        : formatCost(it.usd);
  const mIndex = METRICS.findIndex((m) => m.id === metric);
  const emptyText =
    items.length === 1 && top.e - top.s <= 0 && !top.tok && !top.usd
      ? "Nothing has run yet"
      : metric === "time"
        ? "No time recorded here"
        : metric === "tokens"
          ? "No tokens used here"
          : "Nothing spent here";

  const canRetry = (it: Item) => !!onRetry && !it.running && it.n.status === "failed";
  const retry = (it: Item) => {
    if (!canRetry(it)) return;
    onRetry!(it.n);
    // The button leaves with the failed state – the focus goes back to the block
    if (tipRef.current?.contains(getActiveElement())) blockEls.current.get(it.key)?.focus();
  };
  const hold = () => window.clearTimeout(leaveT.current);
  const release = () => {
    window.clearTimeout(leaveT.current);
    leaveT.current = window.setTimeout(() => setHoverKey(null), 160);
  };

  const tipCard = (it: Item) => {
    const n = it.n;
    const tot = it.e - it.s;
    const self = selfTime(it);
    const sub = n.kind === "tool" ? n.tool : n.model && n.model !== n.name ? n.model : undefined;
    const isPinned = pinKey === it.key;
    return (
      <div
        ref={tipRef}
        id={tipId}
        popover="manual"
        data-slot="agent-flame-graph-tip"
        role={canRetry(it) ? "dialog" : "tooltip"}
        aria-label={canRetry(it) ? `${nameOf(n)} failed` : undefined}
        className={cn(
          "fixed inset-auto top-0 left-0 z-50 w-[280px] max-w-[calc(100vw-16px)] m-0 p-3 overflow-visible border border-border/70 rounded-panel bg-popover shadow-float font-sans text-[13px] leading-5 text-start text-muted-foreground antialiased pointer-events-none data-[actions]:pointer-events-auto [&::backdrop]:hidden forced-colors:border-[CanvasText]",
          "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1 data-[side=above]:motion-safe:slide-in-from-bottom-1 motion-safe:duration-[160ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:fill-mode-both",
          kindVars(n.kind, !it.running && n.status === "failed"),
        )}
        data-kind={n.kind}
        data-status={it.running ? "running" : n.status}
        data-actions={canRetry(it) || isPinned ? "" : undefined}
        data-pinned={isPinned ? "" : undefined}
        onPointerEnter={hold}
        onPointerLeave={release}
        onBlur={(e) => {
          const to = e.relatedTarget as Node | null;
          if (to && (tipRef.current?.contains(to) || blockEls.current.get(it.key) === to)) return;
          setFocusKey(null);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.preventDefault();
          e.stopPropagation();
          blockEls.current.get(it.key)?.focus();
        }}
      >
        <div data-slot="agent-flame-graph-tip-head" className="flex items-center gap-2.5 min-w-0">
          <span
            data-slot="agent-flame-graph-tip-icon"
            className="grid flex-none place-items-center w-7 h-7 rounded-[7px] [background:var(--k-bg)] [box-shadow:inset_0_0_0_0.5px_var(--k-edge)]"
          >
            {n.kind === "agent" ? (
              <Mark id={n.id} color={n.color} busy={it.running} />
            ) : n.icon ? (
              <span className="grid flex-none place-items-center w-3.5 h-3.5 [&>svg]:w-3.5 [&>svg]:h-3.5">
                {n.icon}
              </span>
            ) : (
              <span className="w-2 h-2 rounded-[2px] [background:var(--k-hover)]" />
            )}
          </span>
          <span className="grid flex-1 min-w-0">
            <span
              data-slot="agent-flame-graph-tip-name"
              className="line-clamp-2 [overflow-wrap:anywhere] font-medium text-foreground"
              dir="auto"
            >
              {nameOf(n)}
            </span>
            <span
              data-slot="agent-flame-graph-tip-kind"
              className="truncate text-[12px] leading-4 text-muted-foreground"
              dir="auto"
            >
              {KIND[n.kind]}
              {sub ? ` · ${sub}` : ""}
            </span>
          </span>
          {it.running ? (
            <span
              data-slot="agent-flame-graph-badge"
              className="inline-flex flex-none items-center gap-[5px] h-[18px] px-1.5 py-0 rounded-[4px] bg-info-soft text-info text-[12px] font-medium leading-4 whitespace-nowrap"
              data-status="running"
            >
              Running
            </span>
          ) : n.status === "failed" ? (
            <span
              data-slot="agent-flame-graph-badge"
              className="inline-flex flex-none items-center gap-[5px] h-[18px] px-1.5 py-0 rounded-[4px] bg-destructive-soft text-destructive text-[12px] font-medium leading-4 whitespace-nowrap"
              data-status="failed"
            >
              Failed
            </span>
          ) : null}
        </div>
        <dl
          data-slot="agent-flame-graph-tip-stats"
          className="grid grid-cols-2 [gap:6px_12px] m-0 mt-2.5 pt-2.5 border-t border-border/70"
        >
          <div className="grid min-w-0">
            <dt className="text-[12px] leading-4 text-muted-foreground">Total</dt>
            <dd className="m-0 truncate font-medium text-foreground tabular-nums">{took(tot)}</dd>
          </div>
          <div className="grid min-w-0">
            <dt className="text-[12px] leading-4 text-muted-foreground">Self</dt>
            <dd className="m-0 truncate font-medium text-foreground tabular-nums">
              {took(self)}
              {it.kids.length > 0 && tot > 0 ? (
                <span className="font-normal text-muted-foreground"> · {share(self / tot)}</span>
              ) : null}
            </dd>
          </div>
          <div className="grid min-w-0">
            <dt className="text-[12px] leading-4 text-muted-foreground">Tokens</dt>
            <dd className="m-0 truncate font-medium text-foreground tabular-nums">
              {it.tok ? tokens(it.tok) : "–"}
            </dd>
          </div>
          <div className="grid min-w-0">
            <dt className="text-[12px] leading-4 text-muted-foreground">Cost</dt>
            <dd className="m-0 truncate font-medium text-foreground tabular-nums">
              {it.usd ? formatCost(it.usd) : "–"}
            </dd>
          </div>
        </dl>
        {n.status === "failed" && n.error ? (
          <p
            data-slot="agent-flame-graph-tip-error"
            className="m-0 mt-2.5 px-2 py-1.5 rounded-sm bg-destructive-soft text-destructive text-[12px] leading-4 line-clamp-4 [overflow-wrap:anywhere]"
            dir="auto"
          >
            {n.error}
          </p>
        ) : null}
        {n.detail ? (
          <p
            data-slot="agent-flame-graph-tip-detail"
            className="m-0 mt-2 line-clamp-2 [overflow-wrap:anywhere] text-[12px] leading-4 text-muted-foreground"
            dir="auto"
          >
            {n.detail}
          </p>
        ) : null}
        {canRetry(it) ? (
          <div data-slot="agent-flame-graph-tip-actions" className="flex items-center gap-2.5 mt-3">
            <ControlButton
              type="button"
              data-slot="agent-flame-graph-retry"
              className="inline-flex flex-none items-center gap-1.5 h-7 [@media(pointer:coarse)]:h-9 ps-2 pe-2.5 py-0 border border-border/70 rounded-sm bg-card shadow-xs text-foreground text-[13px] font-medium leading-5 cursor-pointer transition-[background-color,box-shadow,transform] duration-150 hover:bg-muted active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border-[CanvasText]"
              onClick={() => retry(it)}
            >
              <RetryIcon />
              Retry
            </ControlButton>
            {!isPinned && (
              <span
                className="min-w-0 truncate text-[12px] leading-4 text-muted-foreground [@media(hover:none)]:hidden"
                aria-hidden="true"
              >
                or press{" "}
                <kbd className="inline-grid place-items-center min-w-[18px] h-[18px] ms-0.5 px-1 rounded-[4px] bg-muted font-sans font-medium text-muted-foreground">
                  R
                </kbd>
              </span>
            )}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div
      ref={rootRef}
      data-slot="agent-flame-graph"
      className={cn(
        "relative box-border w-full min-w-0 rounded-panel bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_0_rgb(0_0_0/0.4)] font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased [--afg-t:140ms_linear] data-[moving]:[--afg-t:450ms_cubic-bezier(0.32,0.72,0,1)]",
        className,
      )}
      data-live={top.live ? "" : undefined}
      data-ready={ready ? "" : undefined}
      data-moving={moving ? "" : undefined}
      data-narrow={narrow ? "" : undefined}
      data-finding={narrow && searchOpen ? "" : undefined}
      onKeyDown={(e) => {
        // Esc and Backspace zoom out from anywhere but the search field
        if ((e.target as HTMLElement).tagName === "INPUT" || !view.parent) return;
        if (e.key === "Escape" || e.key === "Backspace") {
          e.preventDefault();
          zoomTo(view.parent);
        }
      }}
    >
      <div
        data-slot="agent-flame-graph-top"
        className={cn(
          "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 items-center",
          narrow
            ? cn(
                "gap-y-3 pt-3 px-3 pb-0",
                searchOpen
                  ? "[grid-template-areas:'tools_tools''switch_switch''rule_rule''crumbs_crumbs']"
                  : "[grid-template-areas:'head_tools''switch_switch''rule_rule''crumbs_crumbs']",
              )
            : "pt-3.5 px-4 pb-0 [grid-template-areas:'head_switch''rule_rule''crumbs_tools']",
        )}
      >
        <div
          data-slot="agent-flame-graph-heading"
          className={cn("[grid-area:head] grid min-w-0", narrow && searchOpen && "hidden")}
        >
          <span className="flex items-center gap-2 min-w-0">
            <span
              data-slot="agent-flame-graph-title"
              className="min-w-0 truncate font-medium text-foreground"
              dir="auto"
            >
              {title}
            </span>
            {top.live ? (
              <span
                data-slot="agent-flame-graph-badge"
                className="inline-flex flex-none items-center gap-[5px] h-[18px] px-1.5 py-0 rounded-[4px] bg-info-soft text-info text-[12px] font-medium leading-4 whitespace-nowrap"
                data-status="running"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full bg-current motion-safe:animate-[pulse-soft_1400ms_ease-in-out_infinite]"
                  aria-hidden="true"
                />
                Live
              </span>
            ) : null}
          </span>
          <span
            data-slot="agent-flame-graph-total"
            className={cn(
              "min-w-0 truncate text-[12px] leading-4 tabular-nums text-muted-foreground",
              top.live &&
                "bg-[linear-gradient(90deg,currentColor_0%,currentColor_38%,color-mix(in_srgb,var(--foreground)_24%,transparent)_50%,currentColor_62%,currentColor_100%)] bg-[position:0_0] bg-[length:300%_100%] bg-clip-text [-webkit-text-fill-color:transparent] motion-safe:animate-[shimmer_1400ms_linear_infinite] motion-reduce:bg-none motion-reduce:[-webkit-text-fill-color:currentColor]",
            )}
            data-live={top.live ? "" : undefined}
          >
            {total}
          </span>
        </div>
        <div
          data-slot="agent-flame-graph-switch"
          className={cn(
            "[grid-area:switch] relative grid auto-cols-fr grid-flow-col p-0.5 rounded-md bg-foreground/[0.05] dark:bg-foreground/[0.07]",
            narrow ? "justify-self-stretch h-8" : "justify-self-end h-7",
          )}
          role="radiogroup"
          aria-label="Size blocks by"
          style={
            {
              "--afg-i": mIndex,
            } as CSSProperties
          }
        >
          <span
            data-slot="agent-flame-graph-thumb"
            className="absolute top-0.5 bottom-0.5 start-0.5 w-[calc((100%-4px)/3)] rounded-sm bg-card shadow-xs translate-x-[calc(var(--afg-i)*100%)] [&:dir(rtl)]:-translate-x-[calc(var(--afg-i)*100%)] transition-transform duration-[320ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[Highlight]"
            aria-hidden="true"
          />
          {METRICS.map((m, i) => (
            <ControlButton
              key={m.id}
              type="button"
              role="radio"
              aria-checked={metric === m.id}
              tabIndex={metric === m.id ? 0 : -1}
              data-slot="agent-flame-graph-opt"
              className={cn(
                "relative px-3 py-0 border-0 rounded-sm bg-transparent text-[12px] font-medium leading-4 text-center whitespace-nowrap text-muted-foreground cursor-pointer transition-colors duration-150 hover:text-foreground aria-checked:text-foreground aria-checked:cursor-default focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
                narrow ? "h-7" : "h-6",
              )}
              onClick={() => setMetric(m.id)}
              onKeyDown={(e) => {
                const d =
                  e.key === "ArrowRight" || e.key === "ArrowDown"
                    ? 1
                    : e.key === "ArrowLeft" || e.key === "ArrowUp"
                      ? -1
                      : 0;
                if (!d) return;
                e.preventDefault();
                const next = METRICS[(i + d + METRICS.length) % METRICS.length];
                setMetric(next.id);
                const btns =
                  e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                    "[role=radio]",
                  );
                btns?.[(i + d + METRICS.length) % METRICS.length]?.focus();
              }}
            >
              {m.label}
            </ControlButton>
          ))}
        </div>
        <span
          data-slot="agent-flame-graph-rule"
          className={cn(
            "[grid-area:rule] h-[0.5px] bg-foreground/[0.06] dark:bg-foreground/[0.08]",
            narrow ? "mx-[-12px] mt-0" : "mx-[-16px] mt-3.5",
          )}
          aria-hidden="true"
        />
        <nav
          data-slot="agent-flame-graph-crumbs"
          className={cn(
            "[grid-area:crumbs] flex items-center min-w-0 overflow-hidden",
            narrow ? "h-10 -mt-2" : "h-11",
          )}
          aria-label="Zoom path"
        >
          {crumbs.map((c, i) =>
            c === "more" ? (
              <span
                key="more"
                data-slot="agent-flame-graph-crumb-item"
                className="flex flex-[0_1_auto] items-center min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-1 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:fill-mode-both"
              >
                <span
                  className="grid flex-none place-items-center w-3.5 text-muted-foreground/50"
                  aria-hidden="true"
                >
                  <ChevronIcon />
                </span>
                <span className="px-1 py-0 text-muted-foreground" aria-hidden="true">
                  …
                </span>
              </span>
            ) : (
              <span
                key={c.key}
                data-slot="agent-flame-graph-crumb-item"
                className={cn(
                  "flex flex-[0_1_auto] items-center min-w-0 last-of-type:shrink-[0.4] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-1 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:fill-mode-both",
                  i === 0 && "shrink-0",
                )}
                data-first={i === 0 ? "" : undefined}
              >
                {i > 0 ? (
                  <span
                    className="grid flex-none place-items-center w-3.5 text-muted-foreground/50"
                    aria-hidden="true"
                  >
                    <ChevronIcon />
                  </span>
                ) : null}
                <ControlButton
                  type="button"
                  data-slot="agent-flame-graph-crumb"
                  className={cn(
                    "flex items-center gap-1.5 min-w-0 max-w-[200px] h-6 [@media(pointer:coarse)]:h-8 px-1.5 py-0 border-0 rounded-sm bg-transparent text-muted-foreground whitespace-nowrap cursor-pointer transition-colors duration-150 hover:bg-muted hover:text-foreground aria-[current]:font-medium aria-[current]:text-foreground aria-[current]:bg-transparent aria-[current]:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
                    kindVars(c.n.kind, !c.running && c.n.status === "failed"),
                  )}
                  data-kind={c.n.kind}
                  aria-current={c === view ? "location" : undefined}
                  onClick={() => c !== view && zoomTo(c)}
                >
                  <span
                    className="grid flex-none place-items-center w-3.5 h-3.5 text-muted-foreground"
                    aria-hidden="true"
                  >
                    {c === top ? (
                      <PlayIcon />
                    ) : c.n.kind === "agent" ? (
                      <Mark id={c.n.id} color={c.n.color} className="scale-[0.85]" />
                    ) : c.n.icon ? (
                      <span className="grid flex-none place-items-center w-3 h-3 [&>svg]:w-3 [&>svg]:h-3">
                        {c.n.icon}
                      </span>
                    ) : (
                      <span className="w-[7px] h-[7px] rounded-[2px] [background:var(--k-hover)]" />
                    )}
                  </span>
                  <span className="min-w-0 truncate" dir="auto">
                    {c === top ? rootLabel : nameOf(c.n)}
                  </span>
                </ControlButton>
              </span>
            ),
          )}
          {view === top && !narrow && !empty ? (
            <span
              data-slot="agent-flame-graph-hint"
              className="min-w-0 ms-2 truncate text-[12px] leading-4 text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-1 motion-safe:duration-[260ms] motion-safe:fill-mode-both"
            >
              Click a block to zoom in
            </span>
          ) : null}
        </nav>
        <div
          data-slot="agent-flame-graph-tools"
          className={cn(
            "[grid-area:tools] flex items-center justify-end gap-2.5 min-w-0",
            narrow ? "h-9" : "h-11",
          )}
        >
          <span
            data-slot="agent-flame-graph-count"
            className={cn(
              "min-w-0 truncate text-[12px] leading-4 tabular-nums text-muted-foreground empty:hidden",
              narrow && "order-1",
            )}
            role="status"
          >
            {q ? (narrow ? foundShort : found) : null}
          </span>
          {searchOpen ? (
            <label
              data-slot="agent-flame-graph-search"
              className={cn(
                "flex items-center gap-[7px] min-w-[120px] ps-[9px] pe-1 py-0 rounded-sm bg-foreground/[0.045] dark:bg-foreground/[0.06] text-muted-foreground [box-shadow:inset_0_0_0_0.5px_transparent] transition-[box-shadow,background-color] duration-150 focus-within:bg-card focus-within:[box-shadow:inset_0_0_0_1px_var(--input)] motion-reduce:transition-none",
                narrow ? "flex-1 h-8" : "flex-[0_1_200px] h-7",
              )}
            >
              <SearchIcon />
              <BaseInput
                ref={inputRef}
                type="search"
                placeholder="Search"
                value={query}
                aria-label="Search blocks"
                autoFocus={narrow && finding}
                className="flex-1 min-w-0 h-full p-0 border-0 outline-none bg-transparent text-[inherit] leading-[inherit] text-foreground placeholder:text-muted-foreground appearance-none [&::-webkit-search-cancel-button]:appearance-none"
                onChange={(e) => setQuery(e.target.value)}
                onBlur={() => !query && setFinding(false)}
                onKeyDown={(e) => {
                  if (e.key !== "Escape") return;
                  e.preventDefault();
                  e.stopPropagation();
                  if (query) setQuery("");
                  else {
                    setFinding(false);
                    inputRef.current?.blur();
                  }
                }}
              />
              {query || (narrow && finding) ? (
                <ControlButton
                  type="button"
                  data-slot="agent-flame-graph-clear"
                  className="grid flex-none place-items-center w-5 h-5 [@media(pointer:coarse)]:w-7 [@media(pointer:coarse)]:h-7 p-0 border-0 rounded-[4px] bg-transparent text-muted-foreground cursor-pointer transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                  aria-label={query ? "Clear search" : "Close search"}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    if (query) {
                      setQuery("");
                      inputRef.current?.focus();
                    } else setFinding(false);
                  }}
                >
                  <CancelIcon />
                </ControlButton>
              ) : null}
            </label>
          ) : (
            <ControlButton
              type="button"
              data-slot="agent-flame-graph-find"
              className="grid flex-none place-items-center w-7 h-7 [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:h-9 p-0 border-0 rounded-sm bg-transparent text-muted-foreground cursor-pointer transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
              aria-label="Search blocks"
              onClick={() => setFinding(true)}
            >
              <SearchIcon />
            </ControlButton>
          )}
        </div>
      </div>
      <div
        data-slot="agent-flame-graph-chart"
        className={cn("relative", narrow ? "pt-6 px-2 pb-2.5" : "pt-6 px-3 pb-3.5")}
        style={
          {
            "--afg-rows": rows,
          } as CSSProperties
        }
      >
        <div
          data-slot="agent-flame-graph-grid"
          className={cn(
            "absolute top-0 overflow-hidden pointer-events-none",
            narrow ? "right-2 bottom-2.5 left-2" : "right-3 bottom-3.5 left-3",
          )}
          aria-hidden="true"
        >
          {ticks.map((v) => {
            const x = (v / span) * W;
            return (
              <span
                key={`${metric}-${v}`}
                data-slot="agent-flame-graph-tick"
                className={cn(
                  "absolute top-0 bottom-0 left-0 w-[0.5px] motion-safe:animate-[fade-in_320ms_ease_both]",
                  v === 0 ? "bg-border" : "bg-border/60",
                )}
                data-zero={v === 0 ? "" : undefined}
                style={{
                  transform: `translateX(${x}px)`,
                }}
              >
                {x < W - 56 ? (
                  <span className="absolute top-0.5 left-[5px] text-[12px] leading-4 text-muted-foreground whitespace-nowrap tabular-nums">
                    {tickLabel(v)}
                  </span>
                ) : null}
              </span>
            );
          })}
          {nowX !== null && nowX >= 0 && nowX <= W ? (
            <span
              data-slot="agent-flame-graph-now"
              className={cn(
                "absolute top-0 bottom-0 -left-[0.5px] w-px bg-info/60 before:content-[''] before:absolute before:top-5 before:-left-0.5 before:w-[5px] before:h-[5px] before:rounded-full before:bg-info before:shadow-[0_0_0_3px_var(--card)]",
                ready && "[transition:transform_var(--afg-t)] motion-reduce:transition-none",
              )}
              style={{
                transform: `translateX(${nowX}px)`,
              }}
            />
          ) : null}
        </div>
        <div
          ref={viewRef}
          data-slot="agent-flame-graph-view"
          className="relative h-[calc(var(--afg-rows)*22px)] overflow-x-hidden overflow-y-auto overscroll-contain no-scrollbar [&::-webkit-scrollbar]:hidden"
        >
          <div
            data-slot="agent-flame-graph-layer"
            className="relative min-h-full"
            role="tree"
            aria-label={`${title} – ${rootLabel}${
              path.length > 1
                ? ` › ${path
                    .slice(1)
                    .map((p) => nameOf(p.n))
                    .join(" › ")}`
                : ""
            }`}
            style={{
              height: (maxDepth - shift + 1) * ROW,
            }}
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") pointerX.current = e.clientX;
            }}
          >
            {items.map((it) => {
              const p = place.get(it.key)!;
              const n = it.n;
              const status = it.running ? "running" : n.status === "failed" ? "failed" : "done";
              const label = p.shown && p.w >= LABEL_MIN;
              const showVal = label && p.w >= VALUE_MIN;
              return (
                <div
                  key={it.key}
                  ref={(el) => {
                    if (el) blockEls.current.set(it.key, el);
                    else blockEls.current.delete(it.key);
                  }}
                  data-slot="agent-flame-graph-block"
                  data-afgc-key={it.key}
                  className={cn(
                    "absolute top-px left-0 h-5 overflow-hidden rounded-[4px] [background:linear-gradient(var(--k-bg),var(--k-bg)),var(--card)] [box-shadow:inset_0_0_0_0.5px_var(--k-edge)] cursor-pointer outline-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
                    "hover:[box-shadow:inset_0_0_0_1px_var(--k-hover)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    "data-[off]:opacity-0 data-[off]:pointer-events-none data-[ctx]:opacity-55 data-[ctx]:hover:opacity-80 data-[dim]:opacity-[0.28] data-[match]:[box-shadow:inset_0_0_0_1px_var(--k-hover)]",
                    "motion-safe:animate-[clip-reveal_560ms_cubic-bezier(0.32,0.72,0,1)_backwards]",
                    ready &&
                      "[transition:transform_var(--afg-t),width_var(--afg-t),opacity_240ms_ease,box-shadow_160ms_ease] motion-reduce:transition-none",
                    status === "running" &&
                      "before:content-[''] before:absolute before:inset-0 before:[background:linear-gradient(90deg,transparent,var(--card),transparent)_-60px_0/60px_100%_no-repeat] before:opacity-70 before:motion-safe:animate-[shimmer-glint_1500ms_linear_infinite] after:content-[''] after:absolute after:top-0 after:right-0 after:bottom-0 after:w-[min(28px,100%)] after:[background:linear-gradient(90deg,transparent,var(--k-edge))] after:motion-safe:animate-[fade-half_1100ms_ease-in-out_infinite_alternate]",
                    kindVars(n.kind, status === "failed"),
                  )}
                  role="treeitem"
                  aria-level={it.depth + 1}
                  aria-current={it === view ? "true" : undefined}
                  aria-selected={it === view}
                  aria-hidden={p.shown ? undefined : true}
                  aria-description={`${nameOf(n)}, ${KIND[n.kind]}${it.running ? ", running" : n.status === "failed" ? ", failed" : ""}, ${took(it.e - it.s)}${it.tok ? `, ${tokens(it.tok)} tokens` : ""}${it.usd ? `, ${formatCost(it.usd)}` : ""}`}
                  aria-describedby={tipKey === it.key ? tipId : undefined}
                  aria-keyshortcuts={canRetry(it) ? "R" : undefined}
                  tabIndex={p.shown && activeKey === it.key ? 0 : -1}
                  data-kind={n.kind}
                  data-status={status}
                  data-off={p.shown ? undefined : ""}
                  data-ctx={p.ctx ? "" : undefined}
                  data-dim={q && !matchSet.has(it.key) ? "" : undefined}
                  data-match={q && matchSet.has(it.key) ? "" : undefined}
                  data-label={label ? "" : undefined}
                  data-value={showVal ? "" : undefined}
                  style={{
                    transform: `translate(${p.L.toFixed(2)}px, ${p.y}px)`,
                    width: `${Math.max(0, p.w).toFixed(2)}px`,
                    animationDelay: initialKeys.current?.has(it.key)
                      ? `${80 + it.depth * 70}ms`
                      : "0ms",
                  }}
                  onPointerDown={(e) => {
                    pointerKind.current = e.pointerType;
                  }}
                  onClick={() => {
                    setActive(it.key);
                    zoomTo(it === view ? it.parent : it);
                    setPinKey(pointerKind.current !== "mouse" && !scaled() ? it.key : null);
                  }}
                  onKeyDown={(e) => onBlockKey(e, it)}
                  onFocus={(e) => {
                    setActive(it.key);
                    if (e.currentTarget.matches(":focus-visible") && !scaled()) setFocusKey(it.key);
                  }}
                  onBlur={(e) => {
                    // Tabbing into its card (the Retry button) keeps the card open
                    if (e.relatedTarget && tipRef.current?.contains(e.relatedTarget as Node))
                      return;
                    setFocusKey((k) => (k === it.key ? null : k));
                  }}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== "mouse" || scaled()) return;
                    window.clearTimeout(leaveT.current);
                    pointerX.current = e.clientX;
                    setHoverKey(it.key);
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType !== "mouse") return;
                    window.clearTimeout(leaveT.current);
                    // A beat longer for a card with a button, so the pointer can reach it
                    leaveT.current = window.setTimeout(
                      () => setHoverKey((k) => (k === it.key ? null : k)),
                      canRetry(it) ? 220 : 70,
                    );
                  }}
                >
                  <span
                    className={cn(
                      "relative z-1 flex items-center gap-[5px] h-full ps-1.5 pe-0.5 py-0 text-[12px] leading-4 [color:var(--k-ink)] whitespace-nowrap transition-opacity duration-150 motion-reduce:transition-none",
                      label ? "opacity-100" : "opacity-0",
                      n.kind === "agent" && "font-medium",
                    )}
                  >
                    {n.kind === "agent" ? (
                      <Mark id={n.id} color={n.color} busy={it.running} className="-mx-0.5" />
                    ) : n.icon ? (
                      <span className="grid flex-none place-items-center w-3 h-3 [&>svg]:w-3 [&>svg]:h-3">
                        {n.icon}
                      </span>
                    ) : null}
                    <span
                      className={cn("flex-[0_1_auto] min-w-0 truncate", !showVal && "pe-1")}
                      dir="auto"
                    >
                      {nameOf(n)}
                    </span>
                    <span
                      className={cn(
                        "flex-none h-4 ms-auto px-1 py-0 rounded-[2px] bg-card font-normal tabular-nums",
                        showVal ? "block" : "hidden",
                        status === "failed" ? "text-destructive" : "text-muted-foreground",
                      )}
                    >
                      {valueText(it)}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
          {empty ? (
            <div
              data-slot="agent-flame-graph-empty"
              className="absolute inset-0 grid place-items-center text-muted-foreground"
            >
              {emptyText}
            </div>
          ) : null}
        </div>
      </div>
      {tipItem ? tipCard(tipItem) : null}
    </div>
  );
}

export default ExecutionFlameGraph;
