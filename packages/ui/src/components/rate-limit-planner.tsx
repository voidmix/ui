"use client";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern } from "../internal/pixel-pattern";

export type PlannedRun = {
  id: string;
  name: string;

  at: number;

  peak: number;

  rise?: number;

  halfLife?: number;

  color?: string;

  days?: "daily" | "weekdays" | "weekend";
};

type Day = "weekdays" | "weekend";

export type RateLimitPlannerProps = {
  runs?: PlannedRun[];

  defaultRuns?: PlannedRun[];
  onRunsChange?: (runs: PlannedRun[]) => void;

  limit: number;

  buffer?: number;

  startHour?: number;

  checkpoint?: { at: number; label: string };

  now?: number;

  today?: Day;

  actual?: number[];

  selected?: string;
  onSelectedChange?: (id: string) => void;
  title?: string;
  className?: string;
};

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2";

const badgeVariants = cva(
  "inline-flex h-[22px] flex-none items-center rounded-sm px-2 text-[12px] leading-4 font-medium whitespace-nowrap tabular-nums transition-[background-color,color] duration-200 motion-reduce:transition-none",
  {
    variants: {
      state: {
        ok: "bg-success-soft text-success",
        close: "bg-warning-soft text-warning",
        over: "bg-destructive-soft text-destructive",
      },
    },
    defaultVariants: {
      state: "ok",
    },
  },
);

const squareBtnClass = cn(
  "relative m-0 grid size-5 cursor-pointer place-items-center rounded-[5px] border-0 bg-foreground/5 p-0 text-muted-foreground transition-[background-color,color] duration-140 hover:bg-foreground/10 hover:text-foreground aria-expanded:bg-foreground/10 aria-expanded:text-foreground motion-reduce:transition-none [&_svg]:size-3 [@media(hover:none)_and_(pointer:coarse)]:after:absolute [@media(hover:none)_and_(pointer:coarse)]:after:-inset-1.5 [@media(hover:none)_and_(pointer:coarse)]:after:content-['']",
  FOCUS_RING,
);

const fieldInputClass =
  "box-border m-0 h-7 w-full min-w-0 rounded-sm border-0 bg-card px-2 font-[inherit] text-[12.5px] text-foreground tabular-nums shadow-[inset_0_0_0_1px_var(--border)] outline-none transition-shadow duration-140 focus:shadow-[inset_0_0_0_1px_var(--input)] focus:outline-none motion-reduce:transition-none";

const DAY = 1440;
const STEP = 5;

const HEADROOM = 1.3;

const ROUND = 28;

const TAIL = 0.12;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const clock = (min: number) => {
  const m = ((Math.round(min) % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
const short = (n: number) =>
  n >= 1e6
    ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`
    : n >= 1e3
      ? `${Math.round(n / 1e3)}k`
      : `${Math.round(n)}`;
const finite = (v: number | undefined, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

const sane = (r: PlannedRun): PlannedRun => ({
  ...r,
  at: ((Math.round(finite(r.at, 0)) % 1440) + 1440) % 1440,
  peak: Math.max(0, finite(r.peak, 0)),
  rise: r.rise === undefined ? undefined : Math.max(1, finite(r.rise, 30)),
  halfLife: r.halfLife === undefined ? undefined : Math.max(1, finite(r.halfLife, 45)),
});

const PALETTE = [
  "var(--info)",
  "var(--chart-5)",
  "var(--ui-teal)",
  "var(--ui-pink)",
  "var(--ui-cyan)",
  "var(--success)",
  "var(--chart-4)",
];
const runsOn = (r: PlannedRun, day: Day) => !r.days || r.days === "daily" || r.days === day;

const loadAt = (r: PlannedRun, d: number, peak: number) => {
  if (d < 0) return 0;
  const rise = Math.max(1, r.rise ?? 30);
  if (d < rise) {
    const t = d / rise;
    return peak * t * t * (3 - 2 * t);
  }
  const u = d - rise;
  return peak * 0.5 ** ((Math.sqrt(u * u + ROUND * ROUND) - ROUND) / Math.max(1, r.halfLife ?? 45));
};

const busyFor = (r: PlannedRun) => {
  let d = Math.max(1, r.rise ?? 30);
  while (d < DAY && loadAt(r, d, 1) > TAIL) d += STEP;
  return d;
};

const addLoad = (into: Float64Array, r: PlannedRun, s: number, peak: number) => {
  for (let m = s; m < DAY; m++) {
    const v = loadAt(r, m - s, peak);
    if (v < peak * 0.002 && m - s > 60) break;
    into[m] += v;
  }
};

export function plannedLoad(
  runs: PlannedRun[],
  { startHour = 6, day = "weekdays" }: { startHour?: number; day?: Day } = {},
) {
  const out = new Float64Array(DAY);
  for (const r of runs)
    if (runsOn(r, day)) addLoad(out, r, (((r.at - startHour * 60) % DAY) + DAY) % DAY, r.peak);
  return out;
}

const smooth = (pts: [number, number][]) => {
  if (!pts.length) return "";
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[Math.max(0, i - 1)];
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const [x3, y3] = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C ${x1 + (x2 - x0) / 6} ${y1 + (y2 - y0) / 6}, ${x2 - (x3 - x1) / 6} ${y2 - (y3 - y1) / 6}, ${x2} ${y2}`;
  }
  return d;
};

function AgentMark({ id, dimmed }: { id: string; dimmed?: boolean }) {
  return (
    <span
      className={cn(
        "grid size-4 flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]",
        dimmed && "opacity-55",
      )}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-[var(--k,var(--rlpc-accent,var(--info)))]",
            on ? "opacity-100" : "opacity-0",
          )}
        />
      ))}
    </span>
  );
}

const CloseIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    aria-hidden="true"
    className="block"
  >
    <path d="m4.5 4.5 7 7m0-7-7 7" />
  </svg>
);
const MoreIcon = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="block">
    <circle cx="3.5" cy="8" r="1.25" />
    <circle cx="8" cy="8" r="1.25" />
    <circle cx="12.5" cy="8" r="1.25" />
  </svg>
);
const PlusIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    aria-hidden="true"
    className="block"
  >
    <path d="M8 3.5v9M3.5 8h9" />
  </svg>
);
const SpreadIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block"
  >
    <path d="M2.5 11.5c1.6 0 2-6 3.5-6s1.9 6 3.5 6 1.9-6 3.5-6" />
    <path d="M2.5 13.5h11" />
  </svg>
);

export function RateLimitPlanner({
  runs: runsProp,
  defaultRuns = [],
  onRunsChange,
  limit: limitProp,
  buffer = 0.8,
  startHour = 6,
  checkpoint,
  now,
  today = "weekdays",
  actual,
  selected: selectedProp,
  onSelectedChange,
  title = "Rate limit",
  className,
}: RateLimitPlannerProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [innerRuns, setInnerRuns] = useState(defaultRuns);

  const runs = useMemo(() => (runsProp ?? innerRuns).map(sane), [runsProp, innerRuns]);
  const limit = Number.isFinite(limitProp) && limitProp > 0 ? limitProp : 1;
  const setRuns = (next: PlannedRun[]) => {
    if (runsProp === undefined) setInnerRuns(next);
    onRunsChange?.(next);
  };

  const peakOf = (r: PlannedRun) => r.peak;
  const active = useMemo(() => runs.filter((r) => runsOn(r, today)), [runs, today]);

  const colorOf = (r: PlannedRun) =>
    r.color ??
    PALETTE[
      Math.max(
        0,
        runs.findIndex((x) => x.id === r.id),
      ) % PALETTE.length
    ];
  const [innerSel, setInnerSel] = useState<string | undefined>();
  const selectedRaw = selectedProp ?? innerSel;
  const nowPos = now !== undefined ? (((now - startHour * 60) % DAY) + DAY) % DAY : null;
  const selected = active.some((r) => r.id === selectedRaw)
    ? selectedRaw
    : (
        active.find(
          (r) => nowPos === null || (((r.at - startHour * 60) % DAY) + DAY) % DAY >= nowPos,
        ) ?? active[0]
      )?.id;
  const select = (id: string) => {
    setInnerSel(id);
    onSelectedChange?.(id);
  };

  const start = startHour * 60;

  const pos = (at: number) => (((at - start) % DAY) + DAY) % DAY;
  const nowM = now !== undefined ? pos(now) : null;

  const locked = (r: PlannedRun) => nowM !== null && pos(r.at) < nowM;

  const measured = useMemo(() => {
    if (nowM === null || !actual?.length) return undefined;
    let last = 0;
    return actual.map((v) => (Number.isFinite(v) && v >= 0 ? (last = v) : last));
  }, [actual, nowM]);

  const series = useMemo(() => {
    const total = new Float64Array(DAY);
    const sel = new Float64Array(DAY);
    const without = new Float64Array(DAY);
    for (const r of active) {
      const s = pos(r.at);
      addLoad(total, r, s, peakOf(r));
      addLoad(r.id === selected ? sel : without, r, s, peakOf(r));
    }
    return { total, sel, without };
  }, [active, selected, start]);

  const sum = useMemo(() => {
    let peakM = 0;
    let amount = 0;
    for (let m = 0; m < DAY; m++) {
      amount += series.total[m];
      if (series.total[m] > series.total[peakM]) peakM = m;
    }
    const over: [number, number][] = [];
    for (let m = 0; m < DAY; m++) {
      if (series.total[m] <= limit) continue;
      const last = over[over.length - 1];
      if (last && last[1] === m - 1) last[1] = m;
      else over.push([m, m]);
    }
    return {
      peakM,
      peak: series.total[peakM],
      amount,
      over,
      overWithout: series.without.some((v) => v > limit),
    };
  }, [series, limit]);

  const pace = useMemo(() => {
    if (!measured || nowM === null || nowM < 30) return null;
    let a = 0;
    let p = 0;
    for (let m = Math.max(0, nowM - 60); m < Math.min(nowM, measured.length); m++) {
      a += measured[m];
      p += series.total[m];
    }
    if (p < 1) return null;
    const ratio = a / p;
    let at = nowM;
    for (let m = nowM; m < DAY; m++) if (series.total[m] > series.total[at]) at = m;
    return { ratio, peak: series.total[at] * ratio, at };
  }, [measured, nowM, series]);

  const fit = useMemo(() => {
    const r = active.find((x) => x.id === selected);
    if (!r || locked(r) || !sum.over.length || sum.overWithout) return null;
    const peak = peakOf(r);
    const fits = (s: number) => {
      for (let m = s; m < DAY; m++) {
        const v = loadAt(r, m - s, peak);
        if (v < 1 && m - s > 60) return true;
        if (series.without[m] + v > limit) return false;
      }
      return true;
    };
    const from = pos(r.at);
    const min = nowM ?? 0;
    for (let k = STEP; k < DAY; k += STEP)
      for (const s of [from - k, from + k])
        if (s >= min && s < DAY - 60 && fits(s)) return { run: r, at: (s + start) % DAY };
    return null;
  }, [active, selected, series, sum, limit, nowM]);

  const bestStart = (
    r: PlannedRun,
    others: Float64Array,
    from: number,
    near: number,
    reach = DAY,
  ) => {
    const peak = peakOf(r);
    let best = near;
    let score = Infinity;
    const first = Math.max(from, near - reach);
    const last = Math.min(DAY - busyFor(r), near + reach);
    for (let s = Math.ceil(first / 15) * 15; s <= last; s += 15) {
      let high = 0;
      for (let m = s; m < DAY; m++) {
        const v = loadAt(r, m - s, peak);
        if (v < peak * 0.01 && m - s > 60) break;
        high = Math.max(high, others[m] + v);
      }

      const k = high + Math.abs(s - near) * 1e-6;
      if (k < score) {
        score = k;
        best = s;
      }
    }
    return best;
  };

  const [gliding, setGliding] = useState(false);
  const glideTimer = useRef(0);
  const glide = () => {
    setGliding(true);
    window.clearTimeout(glideTimer.current);
    glideTimer.current = window.setTimeout(() => setGliding(false), 900);
  };

  const spreadOut = () => {
    const at = new Map(runs.map((r) => [r.id, r.at]));
    const planned = new Map(runs.map((r) => [r.id, pos(r.at)]));
    const movable = active.filter((r) => !locked(r));
    for (let pass = 0; pass < 3; pass++) {
      for (const r of movable) {
        const others = new Float64Array(DAY);
        for (const o of active)
          if (o.id !== r.id) addLoad(others, o, pos(at.get(o.id)!), peakOf(o));

        at.set(r.id, (bestStart(r, others, nowM ?? 0, planned.get(r.id)!, 180) + start) % DAY);
      }
    }
    glide();
    setRuns(runs.map((r) => ({ ...r, at: at.get(r.id)! })));
  };

  const addRun = () => {
    const peaks = active.map((r) => r.peak).sort((a, b) => a - b);
    const r: PlannedRun = {
      id: `run-${Date.now().toString(36)}`,
      name: "New run",
      at: 0,
      peak: peaks[Math.floor(peaks.length / 2)] ?? Math.round(limit / 3),
      rise: 40,
      halfLife: 70,
      days: today,
    };

    const from = Math.ceil((nowM ?? 0) / 15) * 15;
    const len = busyFor(r);
    let s = -1;
    for (let t = from; t <= DAY - len && s < 0; t += 15) {
      let ok = true;
      for (let m = t; m < t + len && ok; m++)
        ok = series.total[m] + loadAt(r, m - t, peakOf(r)) <= limit * buffer;
      if (ok) s = t;
    }
    if (s < 0) s = bestStart(r, series.total, from, from);
    const next = { ...r, at: (s + start) % DAY };
    glide();
    setRuns([...runs, next]);
    select(next.id);

    setFresh(next.id);
    window.setTimeout(() => setFresh((f) => (f === next.id ? null : f)), 600);
    window.setTimeout(() => setEditing(next.id), 320);
  };

  const [fresh, setFresh] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<string[]>([]);
  const runsRef = useRef(runs);
  runsRef.current = runs;
  const rootRef = useRef<HTMLDivElement>(null);
  const removeRun = (id: string) => {
    if (editing === id) setEditing(null);

    const root = rootRef.current;
    const row = root?.querySelector(`[data-run="${CSS.escape(id)}"]`);
    const hadFocus = !!row && row.contains(getActiveElement());
    setLeaving((l) => [...l, id]);
    window.setTimeout(() => {
      setLeaving((l) => l.filter((x) => x !== id));
      glide();
      setRuns(runsRef.current.filter((r) => r.id !== id));
      if (hadFocus && root) {
        const ids = active.map((r) => r.id);
        const next = ids[ids.indexOf(id) + 1] ?? ids[ids.indexOf(id) - 1];
        window.requestAnimationFrame(() =>
          (
            root.querySelector<HTMLElement>(
              next
                ? `[data-run="${CSS.escape(next)}"] [data-slot="rate-limit-planner-bar"]`
                : '[data-slot="rate-limit-planner-add"]',
            ) ?? root.querySelector<HTMLElement>('[data-slot="rate-limit-planner-add"]')
          )?.focus(),
        );
      }
    }, 240);
  };

  const [editing, setEditing] = useState<string | null>(null);
  const editor = useRef<HTMLDivElement>(null);
  const update = (id: string, patch: Partial<PlannedRun>) =>
    setRuns(runsRef.current.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const closeEditor = (refocus: boolean) => {
    const id = editing;

    const back = id
      ? editor.current
          ?.closest('[data-slot="rate-limit-planner"]')
          ?.querySelector<HTMLElement>(`[data-more="${CSS.escape(id)}"]`)
      : null;
    setEditing(null);
    if (refocus && back) window.requestAnimationFrame(() => back.focus());
  };
  useEffect(() => {
    if (!editing) return;
    editor.current?.querySelector<HTMLInputElement>("input")?.focus();

    const away = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element | null;
      if (editor.current?.contains(t) || t?.closest?.(`[data-more]`)) return;
      setEditing(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [editing]);

  const chart = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = chart.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const n = Math.max(2, Math.round(size.w / 4) + 1);
  const atIndex = (minute: number) => clamp(Math.round((minute / (DAY - 1)) * (n - 1)), 0, n - 1);

  const target = useMemo(() => {
    const total = new Float32Array(n);
    const sel = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const m = Math.min(DAY - 1, Math.round((i / (n - 1)) * (DAY - 1)));
      total[i] = series.total[m] / limit;
      sel[i] = series.sel[m] / limit;
    }
    return { total, sel };
  }, [series, n, limit]);
  const shown = useRef<{ total: Float32Array; sel: Float32Array } | null>(null);
  const [, setFrame] = useState(0);
  if (!shown.current || shown.current.total.length !== n)
    shown.current = { total: new Float32Array(n), sel: new Float32Array(n) };
  useEffect(() => {
    const cur = shown.current!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const tick = () => {
      let moving = false;
      for (let i = 0; i < n; i++) {
        for (const key of ["total", "sel"] as const) {
          const d = target[key][i] - cur[key][i];
          if (Math.abs(d) > 0.0005) {
            cur[key][i] += reduced ? d : d * 0.2;
            moving = true;
          } else cur[key][i] = target[key][i];
        }
      }
      setFrame((f) => f + 1);
      if (moving) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, n]);

  const X = (i: number) => (i / (n - 1)) * size.w;

  const Y = (share: number) => size.h * (1 - clamp(share, 0, HEADROOM) / HEADROOM);
  const cur = shown.current;
  const linePts = (arr: Float32Array, to = n - 1) =>
    Array.from(arr.subarray(0, to + 1), (v, i) => [X(i), Y(v)] as [number, number]);

  const nowIdx = nowM !== null ? atIndex(nowM) : -1;
  const measuredAtNow =
    measured && nowM !== null && measured.length
      ? measured[Math.min(nowM, measured.length) - 1] / limit
      : null;
  const planLine = (() => {
    if (measuredAtNow === null || nowIdx < 0) return cur.total;
    const out = Float32Array.from(cur.total);
    const step = measuredAtNow - cur.total[nowIdx];
    for (let i = nowIdx; i < n; i++)
      out[i] = Math.max(0, out[i] + step * Math.exp(-(((i - nowIdx) / (n - 1)) * DAY) / 40));
    return out;
  })();
  const totalLine = size.w ? smooth(linePts(planLine)) : "";
  const selLine = size.w ? smooth(linePts(cur.sel)) : "";
  const area = (line: string) => (line ? `${line} L ${size.w} ${size.h} L 0 ${size.h} Z` : "");
  const limitY = Y(1);
  const bufferY = Y(buffer);
  const nowX = nowM !== null ? (nowM / DAY) * size.w : null;

  const actualLine = useMemo(() => {
    if (!measured || nowM === null || !size.w) return "";
    const pts: [number, number][] = [];
    const last = atIndex(Math.min(nowM, measured.length) - 1);
    for (let i = 0; i <= last; i++) {
      const m = Math.min(measured.length - 1, Math.round((i / (n - 1)) * (DAY - 1)));
      pts.push([X(i), Y((measured[m] ?? 0) / limit)]);
    }

    pts.push([
      (nowM / DAY) * size.w,
      Y((measured[Math.min(nowM, measured.length) - 1] ?? 0) / limit),
    ]);
    return smooth(pts);
  }, [measured, nowM, n, size.w, size.h, limit]);

  let peakI = 0;
  for (let i = 1; i < n; i++) if (cur.total[i] > cur.total[peakI]) peakI = i;
  const shownOver: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    if (cur.total[i] <= 1) continue;
    const last = shownOver[shownOver.length - 1];
    if (last && last[1] === i - 1) last[1] = i;
    else shownOver.push([i, i]);
  }

  const lanes = useRef<HTMLDivElement>(null);
  const grab = useRef<{ id: string; offset: number } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const minuteAt = (clientX: number) => {
    const box = lanes.current?.getBoundingClientRect();
    return box ? ((clientX - box.left) / box.width) * DAY : 0;
  };
  const moveTo = (id: string, minuteInWindow: number) => {
    const m = clamp(
      Math.round(minuteInWindow / STEP) * STEP,
      nowM !== null ? Math.ceil(nowM / STEP) * STEP : 0,
      DAY - 60,
    );
    const at = (m + start) % DAY;
    const r = runs.find((x) => x.id === id);
    if (r && r.at !== at) setRuns(runs.map((x) => (x.id === id ? { ...x, at } : x)));
  };
  const onDown = (r: PlannedRun) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    select(r.id);
    if (locked(r)) return;
    grab.current = { id: r.id, offset: minuteAt(e.clientX) - pos(r.at) };
    setDragging(r.id);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const g = grab.current;
    if (g) moveTo(g.id, minuteAt(e.clientX) - g.offset);
  };
  const onUp = () => {
    grab.current = null;
    setDragging(null);
  };

  const onKey = (r: PlannedRun) => (e: KeyboardEvent<HTMLButtonElement>) => {
    if (locked(r)) return;
    if (e.key === "Enter") {
      e.preventDefault();
      return setEditing(r.id);
    }
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      return removeRun(r.id);
    }
    const by = e.shiftKey ? 60 : 15;
    const k = e.key;
    const to =
      k === "ArrowRight" || k === "ArrowUp"
        ? pos(r.at) + by
        : k === "ArrowLeft" || k === "ArrowDown"
          ? pos(r.at) - by
          : k === "PageUp"
            ? pos(r.at) + 60
            : k === "PageDown"
              ? pos(r.at) - 60
              : k === "Home"
                ? 0
                : k === "End"
                  ? DAY
                  : null;
    if (to === null) return;
    e.preventDefault();
    select(r.id);
    moveTo(r.id, to);
  };

  const [hover, setHover] = useState<number | null>(null);
  const onHover = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (grab.current) return setHover(null);
    const box = e.currentTarget.getBoundingClientRect();
    const m = ((e.clientX - box.left) / box.width) * DAY;
    setHover(m >= 0 && m < DAY ? Math.floor(m) : null);
  };
  const hoverValue =
    hover === null
      ? 0
      : measured && nowM !== null && hover < nowM
        ? (measured[hover] ?? 0)
        : series.total[hover];

  const pct = (m: number) => `${(m / DAY) * 100}%`;
  const over = sum.over.length > 0;
  const close = !over && sum.peak > limit * buffer;
  const selRun = active.find((x) => x.id === selected);
  const cp = checkpoint
    ? { ...checkpoint, m: pos(checkpoint.at), load: series.total[pos(checkpoint.at)] }
    : null;
  const ticks = Array.from({ length: 8 }, (_, k) => ({
    m: k * 180,
    label: `${String((startHour + k * 3) % 24).padStart(2, "0")}:00`,
  }));
  const overSpan = over
    ? `${clock(sum.over[0][0] + start)}–${clock(sum.over[sum.over.length - 1][1] + start + 1)}`
    : "";
  const percent = (v: number) => `${Math.round((v / limit) * 100)}%`;

  const N = ({ v, w }: { v: string; w: number }) => (
    <span
      className="inline-block min-w-[calc(var(--w)*1ch)] text-right"
      style={{ "--w": w } as CSSProperties}
    >
      {v}
    </span>
  );
  const verdict = over ? (
    sum.overWithout ? (
      <>
        Over the limit even without {selRun?.name ?? "this run"} – try Spread out, or move another
        run
      </>
    ) : (
      <>
        {selRun?.name ?? "This run"} takes the day over the limit at {clock(sum.over[0][0] + start)}
        .{fit ? <> It fits at {clock(fit.at)}.</> : null}
      </>
    )
  ) : pace && Math.abs(pace.ratio - 1) >= 0.03 ? (
    <>
      Today runs <N v={`${Math.round(Math.abs(pace.ratio - 1) * 100)}%`} w={3.9} />{" "}
      {pace.ratio > 1 ? "above" : "below"} plan – at this pace the peak reaches{" "}
      <N v={percent(pace.peak)} w={4.9} /> of the limit at {clock(pace.at + start)}
    </>
  ) : cp ? (
    cp.load >= limit / 100 ? (
      <>
        <N v={short(cp.load)} w={3.9} /> / min still running when the {cp.label.toLowerCase()}{" "}
        starts at {clock(cp.at)}
      </>
    ) : (
      <>
        All quiet by the {cp.label.toLowerCase()} at {clock(cp.at)}
      </>
    )
  ) : (
    <>Stays under the limit all day</>
  );

  const accentColor = selRun ? colorOf(selRun) : "var(--info)";
  const peakOver = cur.total[peakI] > 1;
  const peakLeft = peakI > (n - 1) * 0.72;
  const cpLeft = cp ? (cp.m / DAY) * size.w + 170 > size.w : false;
  const cpQuiet = cp ? sum.peak > 0 && Math.abs(((sum.peakM - cp.m) / DAY) * size.w) < 110 : false;
  const nowQuiet =
    sum.peak > 0 && nowX !== null && Math.abs((sum.peakM / DAY) * size.w - nowX) < 110;

  return (
    <div
      ref={rootRef}
      data-slot="rate-limit-planner"
      className={cn(
        "@container/rlpc box-border w-full min-w-0 rounded-lg bg-card font-sans text-[13px] leading-5 text-muted-foreground shadow-card antialiased forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      data-over={over ? "" : undefined}
      data-gliding={gliding ? "" : undefined}
      style={{ "--rlpc-accent": accentColor } as CSSProperties}
    >
      <header
        data-slot="rate-limit-planner-head"
        className="flex items-start justify-between gap-3 px-4 pt-4 @max-[560px]/rlpc:flex-wrap @max-[560px]/rlpc:px-3.5 @max-[560px]/rlpc:pt-3.5"
      >
        <div className="min-w-0">
          <h3 className="m-0 p-0 text-[15px] leading-6 font-medium text-foreground">{title}</h3>
          <p className="m-0 mt-0.5 p-0 text-[12px] leading-[18px] text-muted-foreground tabular-nums">
            {active.length} {active.length === 1 ? "run" : "runs"} · {short(sum.amount)} tokens ·{" "}
            {short(limit)} / min
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span
            data-slot="rate-limit-planner-badge"
            className={badgeVariants({ state: over ? "over" : close ? "close" : "ok" })}
            data-state={over ? "over" : close ? "close" : "ok"}
          >
            {over
              ? `Over limit · ${overSpan}`
              : close
                ? `Close to limit · peak ${percent(sum.peak)}`
                : `Under limit · peak ${percent(sum.peak)}`}
          </span>
          <button
            type="button"
            className={cn(
              "m-0 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-card pe-2.5 ps-2 font-[inherit] text-[12.5px] font-medium text-foreground shadow-card transition-[box-shadow,opacity] duration-160 hover:enabled:shadow-[0_0_0_0.5px_var(--input),0_1px_3px_rgb(0_0_0/0.08)] disabled:cursor-default disabled:opacity-45 motion-reduce:transition-none [&_svg]:size-4 [&_svg]:text-muted-foreground forced-colors:border forced-colors:border-[ButtonText]",
              FOCUS_RING,
            )}
            onClick={spreadOut}
            disabled={!active.some((r) => !locked(r))}
          >
            <SpreadIcon />
            Spread out
          </button>
        </div>
      </header>

      <div
        data-slot="rate-limit-planner-body"
        className="relative pt-[30px] pe-4 pb-1 ps-0 [--rlpc-who:196px] @max-[560px]/rlpc:pe-3.5 @max-[560px]/rlpc:[--rlpc-who:34px]"
      >
        <div className="grid h-[132px] grid-cols-[var(--rlpc-who)_minmax(0,1fr)]">
          <div className="relative" aria-hidden="true">
            <span
              className="absolute right-2.5 -mt-2 text-[11px] leading-4 text-destructive tabular-nums @max-[560px]/rlpc:right-1.5"
              style={{ top: limitY } as CSSProperties}
              data-limit=""
            >
              {short(limit)}
            </span>
            <span
              className="absolute right-2.5 -mt-2 text-[11px] leading-4 text-muted-foreground tabular-nums @max-[560px]/rlpc:right-1.5"
              style={{ top: bufferY } as CSSProperties}
            >
              {short(limit * buffer)}
            </span>
          </div>
          <div
            ref={chart}
            data-slot="rate-limit-planner-chart"
            className="relative min-w-0 cursor-crosshair border-b-[0.5px] border-input"
            onPointerMove={onHover}
            onPointerLeave={() => setHover(null)}
          >
            <svg
              className="absolute inset-0 block overflow-visible"
              width={size.w}
              height={size.h}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`${uid}-gray`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" style={{ stopColor: "var(--muted)" }} />
                  <stop offset="1" style={{ stopColor: "var(--muted)" }} stopOpacity="0" />
                </linearGradient>
                <linearGradient id={`${uid}-blue`} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0"
                    style={{
                      stopColor:
                        "color-mix(in srgb, var(--rlpc-accent, var(--info)) 15%, transparent)",
                    }}
                  />
                  <stop
                    offset="1"
                    style={{
                      stopColor:
                        "color-mix(in srgb, var(--rlpc-accent, var(--info)) 15%, transparent)",
                    }}
                    stopOpacity="0"
                  />
                </linearGradient>
                <pattern
                  id={`${uid}-hatch`}
                  width="6"
                  height="6"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect
                    className="fill-[color-mix(in_srgb,var(--destructive)_6%,transparent)]"
                    width="6"
                    height="6"
                  />
                  <line
                    className="stroke-[color-mix(in_srgb,var(--destructive)_32%,transparent)] [stroke-width:1.5]"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="6"
                  />
                </pattern>
                <clipPath id={`${uid}-over`}>
                  <rect x="0" y="0" width={size.w} height={Math.max(0, limitY)} />
                </clipPath>
                <clipPath id={`${uid}-future`}>
                  <rect
                    x={nowX ?? 0}
                    y="-20"
                    width={Math.max(0, size.w - (nowX ?? 0))}
                    height={size.h + 40}
                  />
                </clipPath>
              </defs>
              <line
                className="stroke-input [stroke-width:1] [stroke-dasharray:2_3]"
                x1="0"
                x2={size.w}
                y1={Math.round(bufferY) + 0.5}
                y2={Math.round(bufferY) + 0.5}
              />
              {shownOver.map(([a, b]) => (
                <rect
                  key={a}
                  fill={`url(#${uid}-hatch)`}
                  x={X(Math.max(0, a - 0.5))}
                  y="0"
                  width={Math.max(2, X(Math.min(n - 1, b + 0.5)) - X(Math.max(0, a - 0.5)))}
                  height={size.h}
                />
              ))}
              <path
                d={area(totalLine)}
                fill={`url(#${uid}-gray)`}
                clipPath={measured ? `url(#${uid}-future)` : undefined}
              />
              <path d={area(selLine)} fill={`url(#${uid}-blue)`} />
              <line
                className="stroke-destructive opacity-60 [stroke-width:1] [stroke-dasharray:3_4]"
                x1="0"
                x2={size.w}
                y1={limitY}
                y2={limitY}
              />
              <path
                className={cn(
                  "fill-none stroke-input [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round]",
                  measured && "[stroke-dasharray:4_4]",
                )}
                data-plan={measured ? "" : undefined}
                d={totalLine}
                clipPath={measured ? `url(#${uid}-future)` : undefined}
              />
              {actualLine && (
                <path
                  className="fill-none stroke-muted-foreground [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round]"
                  data-actual=""
                  d={actualLine}
                />
              )}
              <path
                className="fill-none stroke-[var(--rlpc-accent,var(--info))] [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round] transition-[stroke] duration-200 motion-reduce:transition-none"
                data-sel=""
                d={selLine}
              />
              <path
                className="fill-none stroke-destructive [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round]"
                data-over=""
                d={totalLine}
                clipPath={`url(#${uid}-over)`}
              />
              {cp && (
                <line
                  className="stroke-input [stroke-width:1] [stroke-dasharray:2_3]"
                  x1={(cp.m / DAY) * size.w}
                  x2={(cp.m / DAY) * size.w}
                  y1="0"
                  y2={size.h}
                />
              )}
              {nowX !== null && (
                <line
                  className="stroke-muted-foreground [stroke-width:1]"
                  x1={nowX}
                  x2={nowX}
                  y1="0"
                  y2={size.h}
                />
              )}
              {hover !== null && (
                <line
                  className="stroke-input [stroke-width:1]"
                  x1={(hover / DAY) * size.w}
                  x2={(hover / DAY) * size.w}
                  y1="0"
                  y2={size.h}
                />
              )}
            </svg>
            {nowX !== null && (
              <span
                className={cn(
                  "pointer-events-none absolute -top-5 max-w-[min(180px,48%)] -translate-x-1/2 truncate text-[11px] leading-4 font-medium whitespace-nowrap text-muted-foreground tabular-nums",
                  nowQuiet && "opacity-0",
                )}
                data-now=""
                data-quiet={nowQuiet ? "" : undefined}
                style={{ left: nowX } as CSSProperties}
                aria-hidden="true"
              >
                Now {clock(now ?? 0)}
              </span>
            )}
            {cp && (
              <span
                className={cn(
                  "pointer-events-none absolute -top-5 max-w-[min(180px,48%)] truncate text-[11px] leading-4 whitespace-nowrap text-muted-foreground tabular-nums",
                  cpLeft ? "-ml-1.5 -translate-x-full text-right" : "ml-1.5",
                  cpQuiet && "opacity-0",
                )}
                data-side={cpLeft ? "left" : undefined}
                data-quiet={cpQuiet ? "" : undefined}
                style={{ left: pct(cp.m) } as CSSProperties}
                aria-hidden="true"
              >
                {cp.label} {clock(cp.at)}
              </span>
            )}
            {sum.peak > 0 && (
              <span
                className="pointer-events-none absolute w-0"
                data-over={peakOver ? "" : undefined}
                data-side={peakLeft ? "left" : undefined}
                style={{ left: X(peakI), top: Y(cur.total[peakI]) } as CSSProperties}
                aria-hidden="true"
              >
                <i
                  className={cn(
                    "absolute -top-[3.5px] -left-[3.5px] size-[7px] rounded-full bg-card",
                    peakOver
                      ? "shadow-[inset_0_0_0_1.5px_var(--destructive)]"
                      : "shadow-[inset_0_0_0_1.5px_var(--input)]",
                  )}
                />
                <b
                  className={cn(
                    "absolute bottom-2 h-5 rounded-[5px] px-[7px] text-[11.5px] leading-5 font-medium whitespace-nowrap tabular-nums",
                    peakLeft ? "right-0 left-auto translate-x-0" : "left-0 -translate-x-1/2",
                    peakOver
                      ? "bg-[color-mix(in_srgb,var(--destructive)_14%,var(--card))] text-destructive"
                      : "bg-[color-mix(in_srgb,var(--foreground)_7%,var(--card))] text-foreground",
                  )}
                >
                  Peak {short(sum.peak)} · {clock(sum.peakM + start)}
                </b>
              </span>
            )}
            {hover !== null && (
              <span
                className={cn(
                  "pointer-events-none absolute z-[3] -mt-[30px] rounded-[5px] bg-foreground px-1.5 py-0.5 text-[11px] leading-4 whitespace-nowrap text-card tabular-nums",
                  hover > DAY * 0.72 ? "-ml-2 -translate-x-full" : "ml-2",
                )}
                data-side={hover > DAY * 0.72 ? "left" : undefined}
                style={{ left: pct(hover), top: Y(hoverValue / limit) } as CSSProperties}
                aria-hidden="true"
              >
                {clock(hover + start)} · {short(hoverValue)} / min
                {measured && nowM !== null && hover < nowM ? " measured" : ""}
              </span>
            )}
          </div>
        </div>

        <div className="grid h-[26px] grid-cols-[var(--rlpc-who)_minmax(0,1fr)]" aria-hidden="true">
          <span />
          <div className="relative">
            {ticks.map((t) => (
              <span
                key={t.m}
                className="absolute top-[5px] -translate-x-1/2 text-[11px] leading-4 text-muted-foreground tabular-nums first:translate-x-0 @max-[560px]/rlpc:even:hidden"
                style={{ left: pct(t.m) } as CSSProperties}
              >
                {t.label}
              </span>
            ))}
          </div>
        </div>

        <div
          data-slot="rate-limit-planner-lanes"
          className="relative grid"
          role="group"
          aria-label="Scheduled runs"
        >
          <div
            ref={lanes}
            className="pointer-events-none absolute top-0 right-0 bottom-[34px] left-[var(--rlpc-who)]"
            aria-hidden="true"
          >
            {ticks.slice(1).map((t) => (
              <i
                key={t.m}
                className="absolute top-0 bottom-0 w-0 border-l-[0.5px] border-border"
                style={{ left: pct(t.m) } as CSSProperties}
              />
            ))}
            {cp && (
              <i
                className="absolute top-0 bottom-0 w-0 border-l-[0.5px] border-dashed border-input"
                data-dashed=""
                style={{ left: pct(cp.m) } as CSSProperties}
              />
            )}
            {nowX !== null && (
              <i
                className="absolute top-0 bottom-0 w-0 border-l border-muted-foreground"
                data-now=""
                style={{ left: pct(nowM ?? 0) } as CSSProperties}
              />
            )}
          </div>
          {active.map((r) => {
            const s = pos(r.at);
            const len = Math.min(busyFor(r), DAY - s);
            const on = r.id === selected;
            const past = locked(r);
            const state = past ? (nowM !== null && nowM < s + len ? "running" : "done") : undefined;
            const isFresh = fresh === r.id;
            const isLeaving = leaving.includes(r.id);
            const isEditing = editing === r.id;
            const tight = (len / DAY) * size.w < 38;

            const hits = sum.over
              .map(([a, b]) => [Math.max(a, s), Math.min(b + 1, s + len)] as const)
              .filter(([a, b]) => b > a)
              .map(([a, b]) => ({ left: (a - s) / len, width: (b - a) / len }));
            return (
              <div
                key={r.id}
                data-slot="rate-limit-planner-lane"
                className={cn(
                  "group/lane relative grid h-[34px] grid-cols-[var(--rlpc-who)_minmax(0,1fr)] transition-[background-color,height,opacity] duration-160 @max-[560px]/rlpc:h-[52px] @max-[560px]/rlpc:grid-rows-[28px_24px] motion-reduce:transition-none",
                  on && "bg-[color-mix(in_srgb,var(--k)_5%,transparent)]",
                  isEditing && "z-[4]",
                  isFresh &&
                    "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
                  isLeaving &&
                    "pointer-events-none h-0 overflow-hidden opacity-0 duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] @max-[560px]/rlpc:h-0",
                )}
                data-on={on ? "" : undefined}
                data-state={state}
                data-fresh={isFresh ? "" : undefined}
                data-leaving={isLeaving ? "" : undefined}
                data-editing={isEditing ? "" : undefined}
                data-run={r.id}
                style={{ "--k": colorOf(r) } as CSSProperties}
                onPointerDown={() => select(r.id)}
              >
                <div className="flex min-w-0 items-center gap-2 pe-3 ps-4 @max-[560px]/rlpc:col-span-full @max-[560px]/rlpc:row-start-1 @max-[560px]/rlpc:pe-16 @max-[560px]/rlpc:ps-3.5">
                  <AgentMark id={r.id} dimmed={Boolean(state)} />
                  <span
                    className={cn(
                      "min-w-0 truncate",
                      state ? "text-muted-foreground" : "text-foreground",
                    )}
                    title={r.name}
                  >
                    {r.name}
                  </span>
                  <span
                    className={cn(
                      "ms-auto text-[12px] whitespace-nowrap tabular-nums",
                      on ? "text-[var(--k)]" : "text-muted-foreground",
                    )}
                  >
                    {state === "running" ? "Running" : clock(r.at)}
                  </span>
                </div>
                <div className="relative min-w-0 @max-[560px]/rlpc:col-start-2 @max-[560px]/rlpc:row-start-2">
                  <button
                    type="button"
                    role="slider"
                    data-slot="rate-limit-planner-bar"
                    className={cn(
                      "absolute top-[9px] m-0 flex h-4 min-w-[18px] items-center justify-end overflow-hidden rounded-[5px] border-0 px-1.5 font-[inherit] text-[10.5px] leading-4 font-medium tabular-nums touch-none @max-[560px]/rlpc:top-0.5 forced-colors:border forced-colors:border-[CanvasText]",
                      past
                        ? "cursor-default"
                        : dragging === r.id
                          ? "cursor-grabbing"
                          : "cursor-grab",
                      state
                        ? "bg-muted text-muted-foreground shadow-[inset_0_0_0_0.5px_var(--input)]"
                        : on
                          ? "bg-[color-mix(in_srgb,var(--k)_15%,transparent)] text-[color-mix(in_srgb,var(--k)_85%,var(--foreground))] shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--k)_50%,transparent)] hover:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--k)_50%,transparent)]"
                          : "bg-[color-mix(in_srgb,var(--k)_8%,transparent)] text-[color-mix(in_srgb,var(--k)_70%,var(--foreground))] shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--k)_30%,transparent)] hover:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--k)_40%,transparent)]",
                      gliding
                        ? "[transition:left_700ms_cubic-bezier(0.22,1,0.36,1),width_700ms_cubic-bezier(0.22,1,0.36,1),background-color_160ms_ease,box-shadow_160ms_ease,color_160ms_ease] motion-reduce:transition-none"
                        : "transition-[background-color,box-shadow,color] duration-160 motion-reduce:transition-none",
                      state === "running" &&
                        "before:pointer-events-none before:absolute before:inset-0 before:bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--card)_70%,transparent),transparent)] before:bg-[position:-60px_0] before:bg-[length:60px_100%] before:bg-no-repeat before:content-[''] motion-safe:before:animate-[shimmer-glint_1500ms_linear_infinite]",
                      isFresh &&
                        "motion-safe:animate-[clip-reveal_520ms_cubic-bezier(0.22,1,0.36,1)_120ms_both]",
                      FOCUS_RING,
                    )}
                    data-on={on ? "" : undefined}
                    data-state={state}
                    data-drag={dragging === r.id ? "" : undefined}
                    data-tight={tight ? "" : undefined}
                    style={
                      {
                        left: `min(${pct(s)}, calc(100% - 18px))`,
                        width: pct(len),
                      } as CSSProperties
                    }
                    aria-label={r.name}
                    aria-valuemin={nowM ?? 0}
                    aria-valuemax={DAY - 60}
                    aria-valuenow={s}
                    aria-valuetext={`${r.name} starts at ${clock(r.at)}, up to ${short(peakOf(r))} tokens a minute${past ? ", already started" : ""}`}
                    aria-disabled={past || undefined}
                    aria-describedby={`${uid}-verdict`}
                    onPointerDown={onDown(r)}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerCancel={onUp}
                    onFocus={() => select(r.id)}
                    onKeyDown={onKey(r)}
                  >
                    {hits.map((h) => (
                      <span
                        key={h.left}
                        className="pointer-events-none absolute top-0 bottom-0 bg-[repeating-linear-gradient(-45deg,color-mix(in_srgb,var(--destructive)_32%,transparent)_0_1.5px,color-mix(in_srgb,var(--destructive)_6%,transparent)_1.5px_4.5px)] transition-[left,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                        style={
                          { left: `${h.left * 100}%`, width: `${h.width * 100}%` } as CSSProperties
                        }
                      />
                    ))}
                    <span
                      className={cn(
                        "relative overflow-hidden whitespace-nowrap",
                        tight && "hidden",
                      )}
                    >
                      {short(peakOf(r))}
                    </span>
                  </button>
                  {!past && (
                    <span
                      className={cn(
                        "pointer-events-none absolute top-[7px] right-0 flex gap-1 opacity-0 transition-opacity duration-140 group-hover/lane:pointer-events-auto group-hover/lane:opacity-100 group-focus-within/lane:pointer-events-auto group-focus-within/lane:opacity-100 @max-[560px]/rlpc:-top-6 motion-reduce:transition-none",
                        isEditing && "pointer-events-auto opacity-100",
                        on &&
                          "[@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100",
                      )}
                    >
                      <button
                        type="button"
                        className={squareBtnClass}
                        aria-label={`Remove ${r.name}`}
                        title="Remove"
                        onClick={() => removeRun(r.id)}
                      >
                        <CloseIcon />
                      </button>
                      <button
                        type="button"
                        className={squareBtnClass}
                        data-more={r.id}
                        aria-label={`Edit ${r.name}`}
                        aria-haspopup="dialog"
                        aria-expanded={isEditing}
                        title="Edit"
                        onClick={() => setEditing((e) => (e === r.id ? null : r.id))}
                      >
                        <MoreIcon />
                      </button>
                    </span>
                  )}
                  {isEditing && (
                    <div
                      ref={editor}
                      data-slot="rate-limit-planner-editor"
                      className="absolute right-0 bottom-[calc(100%-2px)] z-[5] grid w-[272px] cursor-default grid-cols-2 gap-2.5 rounded-lg bg-popover p-3 shadow-float @max-[560px]/rlpc:w-[min(272px,calc(100cqw-28px))] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                      role="dialog"
                      aria-label={`Edit ${r.name}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onBlur={(e) => {
                        const to = e.relatedTarget as Element | null;
                        if (to && !e.currentTarget.contains(to) && !to.closest("[data-more]"))
                          setEditing(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.stopPropagation();
                          closeEditor(true);
                        }
                      }}
                    >
                      <label className="col-span-full grid min-w-0 gap-1">
                        <span className="text-[11px] leading-4 font-medium text-muted-foreground">
                          Name
                        </span>
                        <input
                          type="text"
                          className={fieldInputClass}
                          value={r.name}
                          onChange={(e) => update(r.id, { name: e.target.value })}
                        />
                      </label>
                      <label className="grid min-w-0 gap-1">
                        <span className="text-[11px] leading-4 font-medium text-muted-foreground">
                          Starts
                        </span>
                        <input
                          type="time"
                          step={300}
                          className={fieldInputClass}
                          value={clock(r.at)}
                          onChange={(e) => {
                            const [hh, mm] = e.target.value.split(":").map(Number);
                            if (Number.isFinite(hh) && Number.isFinite(mm)) {
                              glide();
                              moveTo(r.id, pos(hh * 60 + mm));
                            }
                          }}
                        />
                      </label>
                      <label className="grid min-w-0 gap-1">
                        <span className="text-[11px] leading-4 font-medium text-muted-foreground">
                          Peak
                        </span>
                        <span className="relative block">
                          <input
                            type="number"
                            min={1}
                            step={1}
                            className={cn(fieldInputClass, "pe-[52px]")}
                            value={Math.round(r.peak / 1000)}
                            onChange={(e) =>
                              update(r.id, {
                                peak: Math.max(1, Number(e.target.value) || 1) * 1000,
                              })
                            }
                          />
                          <i className="pointer-events-none absolute top-0 end-2 text-[11.5px] leading-7 not-italic text-muted-foreground">
                            k / min
                          </i>
                        </span>
                      </label>
                      <label className="grid min-w-0 gap-1">
                        <span className="text-[11px] leading-4 font-medium text-muted-foreground">
                          Climbs for
                        </span>
                        <span className="relative block">
                          <input
                            type="number"
                            min={1}
                            step={5}
                            className={cn(fieldInputClass, "pe-[52px]")}
                            value={r.rise ?? 30}
                            onChange={(e) =>
                              update(r.id, { rise: Math.max(1, Number(e.target.value) || 1) })
                            }
                          />
                          <i className="pointer-events-none absolute top-0 end-2 text-[11.5px] leading-7 not-italic text-muted-foreground">
                            min
                          </i>
                        </span>
                      </label>
                      <label className="grid min-w-0 gap-1">
                        <span className="text-[11px] leading-4 font-medium text-muted-foreground">
                          Halves every
                        </span>
                        <span className="relative block">
                          <input
                            type="number"
                            min={5}
                            step={5}
                            className={cn(fieldInputClass, "pe-[52px]")}
                            value={r.halfLife ?? 45}
                            onChange={(e) =>
                              update(r.id, { halfLife: Math.max(5, Number(e.target.value) || 5) })
                            }
                          />
                          <i className="pointer-events-none absolute top-0 end-2 text-[11.5px] leading-7 not-italic text-muted-foreground">
                            min
                          </i>
                        </span>
                      </label>
                      <div className="col-span-full flex justify-end">
                        <button
                          type="button"
                          className={cn(
                            "m-0 h-[26px] cursor-pointer rounded-sm border-0 bg-primary px-2.5 font-[inherit] text-[12px] font-medium text-primary-foreground transition-opacity duration-160 hover:opacity-[0.86] motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]",
                            FOCUS_RING,
                          )}
                          onClick={() => closeEditor(true)}
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {!active.length && (
            <div className="relative grid h-[34px] grid-cols-[var(--rlpc-who)_minmax(0,1fr)] items-center @max-[560px]/rlpc:h-10">
              <span />
              <p className="m-0 p-0 text-[12.5px] text-muted-foreground @max-[560px]/rlpc:col-span-full @max-[560px]/rlpc:ps-3.5">
                No runs planned for today yet
              </p>
            </div>
          )}
          <div className="grid h-[34px] grid-cols-[var(--rlpc-who)_minmax(0,1fr)]">
            <div className="flex min-w-0 items-center gap-2 pe-3 ps-4 @max-[560px]/rlpc:col-span-full @max-[560px]/rlpc:ps-3.5">
              <button
                type="button"
                data-slot="rate-limit-planner-add"
                className={cn(
                  "m-0 -ms-1.5 inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-[5px] border-0 bg-transparent pe-2 ps-1.5 font-[inherit] text-[12.5px] text-muted-foreground transition-[background-color,color] duration-140 hover:bg-muted hover:text-foreground motion-reduce:transition-none [&_svg]:size-3.5",
                  FOCUS_RING,
                )}
                onClick={addRun}
              >
                <PlusIcon />
                Add run
              </button>
            </div>
          </div>
        </div>
      </div>

      <footer
        data-slot="rate-limit-planner-foot"
        className="mt-0.5 flex min-h-12 items-center justify-between gap-3 pt-1 pe-3 pb-2.5 ps-4 @max-[560px]/rlpc:flex-wrap @max-[560px]/rlpc:px-3.5 @max-[560px]/rlpc:pb-3"
      >
        <p
          id={`${uid}-verdict`}
          className="m-0 min-w-0 p-0 text-[12.5px] leading-[18px] text-muted-foreground tabular-nums"
          aria-live="polite"
        >
          {verdict}
        </p>
        {fit && (
          <button
            type="button"
            className={cn(
              "m-0 h-7 flex-none cursor-pointer rounded-sm border-0 bg-primary px-2.5 font-[inherit] text-[12.5px] leading-7 font-medium text-primary-foreground tabular-nums transition-opacity duration-160 hover:opacity-[0.86] motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]",
              FOCUS_RING,
            )}
            onClick={() => {
              glide();
              moveTo(fit.run.id, pos(fit.at));
            }}
          >
            Move to {clock(fit.at)}
          </button>
        )}
      </footer>
    </div>
  );
}
