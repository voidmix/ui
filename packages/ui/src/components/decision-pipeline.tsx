"use client";

import {
  PageChevron as Chevron,
  PauseGlyph as Pause,
  PlayGlyph as Play,
} from "../internal/inline-icons";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { getEventTarget } from "../lib/dom";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Decision Pipeline – one request through a chain of small, typed model calls, in a single self-contained file.
 *   · the input, then each step – extract, check, infer, route – and the action it ends in, as cards in two rows
 *   · every step answers one question with a typed value and a score, and says how long it took and what it cost
 *   · the value a step hands on travels along the line to the next card and stays there as a small tag
 *   · the action card adds it up: how many calls, how long, how much
 */

export type PipeStep = {
  id: string;
  /** Short – "Extract" */
  label: string;
  /** What kind of question – "Extraction", "Fact check", "Inference", "Decision" – picks its icon */
  kind: "extract" | "check" | "infer" | "route" | (string & {});
  /** The question it answers, as a line of code – may be changed per run */
  ask?: string;
};
export type PipeResult = {
  /** The run's own question for this step – overrides the step's */
  ask?: string;
  /** The typed value it returned – "true", "refund", "amount 38 · plan Pro" */
  value: ReactNode;
  /** How sure it was, 0–1 */
  score?: number;
  /** What it hands on, shown on the line to the next card – the value when left out */
  wire?: string;
  /** Nothing to find in the input – the value shows quietly */
  missing?: boolean;
  /** Milliseconds */
  ms: number;
  /** Dollars */
  cost: number;
};
export type PipeRun = {
  id: string;
  /** Where it came from – "Intercom" – with its logo */
  source?: {
    name: string;
    logo?: ReactNode;
  };
  title: string;
  text?: string;
  /** One result per step id */
  results: Record<string, PipeResult>;
  /** Where it ended – an action with its logo, or a person */
  action: {
    label: string;
    via?: string;
    logo?: ReactNode;
    status: string;
    person?: boolean;
  };
};
export type DecisionPipelineProps = {
  steps: PipeStep[];
  runs: PipeRun[];
  /** Plays the runs one after another – on by default; reduced motion shows each one finished */
  autoPlay?: boolean;
  className?: string;
};

/* ---------- Internal types & helpers ---------- */

type Wire = {
  id: number;
  d: string;
  from: [number, number];
  to: [number, number];
  mid: [number, number];
  side?: boolean;
};

const R = 12; // the corners of the lines
const LAYERS = 4; // the light: a few dashes, each shorter, for a soft tail
const WORK = 760; // a card at work
const WORK_IN = 600; // the input coming in
const PASS = 560; // the value travelling to the next card
const HOLD = 2800; // once the run is done
const COLS = 3;

const fix = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : undefined;

/** Time as people read it – 0.31 ms, 380 ms, 12.5 s, 2.1 min; nothing known shows a dash */
const fmtMs = (ms: number) =>
  !Number.isFinite(ms) || ms < 0
    ? "–"
    : ms < 0.01
      ? "<0.01 ms"
      : ms < 10
        ? `${ms.toFixed(2)} ms`
        : ms < 1000
          ? `${Math.round(ms)} ms`
          : ms < 60000
            ? `${(ms / 1000).toFixed(1)} s`
            : `${(ms / 60000).toFixed(1)} min`;

/** Cost in dollars – micro-cents keep two significant digits ($0.00002), whole amounts get separators ($1,284.50) */
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const fmtCost = (c: number) =>
  !Number.isFinite(c) || c < 0
    ? "–"
    : c === 0
      ? "$0"
      : c < 0.000001
        ? "<$0.000001"
        : c < 0.01
          ? `$${Number(c.toPrecision(2))}`
          : money.format(c);

/* Shared styles */
const cardBase =
  "relative z-1 grid grid-rows-[auto_1fr_auto] gap-2 min-w-0 p-1.5 rounded-[12px] bg-card shadow-card ring-[0.5px] ring-border/70 transition-[opacity,box-shadow] duration-300 motion-reduce:transition-none has-[>[data-slot=decision-pipeline-hit]:hover]:shadow-md [&>*]:relative [&>[data-slot=decision-pipeline-wave]]:absolute [&>[data-slot=decision-pipeline-hit]]:absolute forced-colors:border forced-colors:border-[CanvasText]";

const logoTileBase =
  "grid flex-none place-items-center size-7 rounded-md bg-card shadow-xs ring-[0.5px] ring-border/70 text-muted-foreground [&>svg]:size-4";

const iconBtnBase =
  "grid flex-none place-items-center size-6 p-0 border-0 rounded-sm bg-transparent font-inherit text-muted-foreground cursor-pointer [-webkit-tap-highlight-color:transparent] transition-[background-color,color] duration-150 motion-reduce:transition-none hover:bg-muted/70 hover:text-foreground";

const skelClass =
  "inline-block w-[72px] h-2 rounded-[4px] [background:linear-gradient(90deg,var(--muted)_30%,color-mix(in_srgb,var(--muted)_40%,transparent)_50%,var(--muted)_70%)] [background-size:200%_100%] motion-safe:animate-[shimmer-sweep_1.4s_linear_infinite]";

const traySurface =
  "bg-[color-mix(in_srgb,var(--foreground)_5%,var(--card))] shadow-[inset_0_0_0_0.5px_var(--border)] text-muted-foreground text-[11px] whitespace-nowrap";

const infoTrayClasses = (side: "top" | "bottom", isOpen: boolean) =>
  cn(
    "absolute inset-x-0 z-0 grid content-center px-3 [&[hidden]]:grid [&[hidden]]:invisible motion-reduce:transition-none",
    traySurface,
    side === "top"
      ? "bottom-[calc(100%-14px)] pt-[7px] pb-[21px] rounded-t-[12px]"
      : "top-[calc(100%-14px)] pt-[21px] pb-[7px] rounded-b-[12px]",
    isOpen
      ? "[clip-path:inset(-4px_-4px_-4px_-4px)] [transition:clip-path_340ms_cubic-bezier(0.32,0.72,0.24,1)]"
      : side === "top"
        ? "[clip-path:inset(100%_-4px_0_-4px)] [transition:clip-path_340ms_cubic-bezier(0.32,0.72,0.24,1),visibility_0s_linear_340ms]"
        : "[clip-path:inset(0_-4px_100%_-4px)] [transition:clip-path_340ms_cubic-bezier(0.32,0.72,0.24,1),visibility_0s_linear_340ms]",
    "@max-[720px]:relative @max-[720px]:top-auto @max-[720px]:bottom-auto @max-[720px]:order-2 @max-[720px]:overflow-hidden @max-[720px]:rounded-t-none @max-[720px]:rounded-b-[12px] @max-[720px]:[clip-path:none]",
    isOpen
      ? "@max-[720px]:max-h-16 @max-[720px]:-mt-[14px] @max-[720px]:pt-[21px] @max-[720px]:pb-[7px] @max-[720px]:[transition:max-height_340ms_cubic-bezier(0.32,0.72,0.24,1),margin_340ms_cubic-bezier(0.32,0.72,0.24,1),padding_340ms_cubic-bezier(0.32,0.72,0.24,1)]"
      : "@max-[720px]:max-h-0 @max-[720px]:mt-0 @max-[720px]:py-0 @max-[720px]:[transition:max-height_340ms_cubic-bezier(0.32,0.72,0.24,1),margin_340ms_cubic-bezier(0.32,0.72,0.24,1),padding_340ms_cubic-bezier(0.32,0.72,0.24,1),visibility_0s_linear_340ms]",
  );

/* The agent's mark – Collaboration Stream's 3×3 pixel pattern; a person is the full nine squares in the ink colour */
function Person() {
  return (
    <span
      data-slot="decision-pipeline-mark"
      className="grid [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center] size-4"
      aria-hidden="true"
    >
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} className="rounded-[0.75px] bg-foreground" />
      ))}
    </span>
  );
}

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 16px */
const ik = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;
const KIND_ICONS: Record<string, ReactNode> = {
  extract: (
    <svg {...ik}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2M8.5 11h5M11 8.5v5" />
    </svg>
  ),
  check: (
    <svg {...ik}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 12.3l2.4 2.4 4.8-5" />
    </svg>
  ),
  infer: (
    <svg {...ik}>
      <circle cx="6" cy="6" r="2.2" />
      <circle cx="6" cy="18" r="2.2" />
      <circle cx="18" cy="12" r="2.2" />
      <path d="M8.2 6.6c4 .8 5.6 2.6 7.6 4.6M8.2 17.4c4-.8 5.6-2.6 7.6-4.6" />
    </svg>
  ),
  route: (
    <svg {...ik}>
      <path d="M4 12h6l4-5h6M14 17h6M10 12l4 5" />
      <path d="M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5" />
    </svg>
  ),
};
const DocIcon = () => (
  <svg {...ik}>
    <path d="M6.5 3.5h7l4 4v12a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1Z" />
    <path d="M13.5 3.5v4h4M9 12.5h6M9 16h4" />
  </svg>
);
const Check = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12.5l4.5 4.5L19 7" />
  </svg>
);

/** A light running along a line – a few dashes, each a little shorter, for a soft tail */
function Light({ d }: { d: string }) {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    const g = ref.current;
    if (!g || reduced()) return;
    const paths = [...g.querySelectorAll("path")];
    const len = paths[0]?.getTotalLength() ?? 0;
    if (!len) return;
    const L = Math.min(72, len * 0.7);
    const runs = paths.map((el, k) => {
      const l = (L * (k + 1)) / LAYERS;
      el.style.strokeDasharray = `${l} ${len + L * 2}`;
      return el.animate([{ strokeDashoffset: l }, { strokeDashoffset: -(len + L) + l }], {
        duration: Math.max(PASS, Math.min(1100, len * 3)),
        easing: "cubic-bezier(0.45, 0, 0.25, 1)",
        fill: "forwards",
      });
    });
    return () => runs.forEach((r) => r.cancel());
  }, [d]);
  return (
    <g
      ref={ref}
      className="[filter:drop-shadow(0_0_3px_color-mix(in_srgb,var(--info)_60%,transparent))] [&>path]:fill-none [&>path]:stroke-info [&>path]:[stroke-width:2] [&>path]:[stroke-opacity:0.3] [&>path]:[stroke-linecap:butt] motion-reduce:hidden"
    >
      {Array.from({ length: LAYERS }, (_, k) => (
        <path
          key={k}
          d={d}
          style={{
            strokeDasharray: `0 ${1e6}`,
          }}
        />
      ))}
    </g>
  );
}

const BLOBS = [
  {
    pos: "-top-[40%] -left-[30%] size-[120%]",
    bg: "[background:radial-gradient(closest-side,color-mix(in_srgb,var(--info)_14%,transparent),transparent)]",
    t: 1500,
    d: -300,
  },
  {
    pos: "top-[10%] left-[30%] size-[95%]",
    bg: "[background:radial-gradient(closest-side,color-mix(in_srgb,var(--info)_11%,transparent),transparent)]",
    t: 1100,
    d: -600,
  },
  {
    pos: "top-[35%] -left-[10%] size-[80%]",
    bg: "[background:radial-gradient(closest-side,color-mix(in_srgb,var(--info)_12%,transparent),transparent)]",
    t: 1800,
    d: -900,
  },
] as const;

/** The step at work: a soft blue fill runs once through the card, in from the side its line comes in */
function Wave({ on, dir = "x" }: { on: boolean; dir?: "x" | "y" }) {
  const floodRef = useRef<HTMLSpanElement>(null);
  const animsRef = useRef<Animation[]>([]);
  const fx = dir === "x" ? 1 : 0;
  const fy = dir === "y" ? 1 : 0;
  const maskDir = dir === "x" ? "90deg" : "180deg";

  useEffect(() => {
    if (!on || reduced()) return;
    let b = 0;
    const a = scheduleMotionFrame(() => {
      b = scheduleMotionFrame(() => {
        const flood = floodRef.current;
        if (!flood) return;
        animsRef.current.forEach((anim) => anim.cancel());
        const pass = flood.animate(
          [
            { opacity: 0, transform: `translate(${fx * -110}%, ${fy * -110}%)` },
            { opacity: 1, offset: 0.18 },
            { opacity: 1, offset: 0.78 },
            { opacity: 0, transform: `translate(${fx * 110}%, ${fy * 110}%)` },
          ],
          {
            duration: 1050,
            easing: "cubic-bezier(0.35, 0.05, 0.45, 0.95)",
            fill: "both",
          },
        );
        const blobs = [...flood.querySelectorAll("i")];
        const blobAnims = blobs.map((el, idx) => {
          const cfg = BLOBS[idx] ?? BLOBS[0];
          return el.animate(
            [
              { transform: "translate(0, 0) rotate(0deg) scale(1)" },
              { transform: "translate(28%, 18%) rotate(60deg) scale(1.12)", offset: 0.33 },
              { transform: "translate(-12%, 32%) rotate(-40deg) scale(0.9)", offset: 0.66 },
              { transform: "translate(34%, -16%) rotate(110deg) scale(1.08)" },
            ],
            {
              duration: cfg.t,
              delay: cfg.d,
              easing: "ease-in-out",
              direction: "alternate",
              iterations: Infinity,
            },
          );
        });
        animsRef.current = [pass, ...blobAnims];
        void pass.finished.then(
          () => blobAnims.forEach((anim) => anim.cancel()),
          () => {},
        );
      });
    });
    return () => {
      cancelMotionFrame(a);
      cancelMotionFrame(b);
    };
  }, [on, fx, fy]);

  useEffect(() => () => animsRef.current.forEach((anim) => anim.cancel()), []);

  return (
    <span
      data-slot="decision-pipeline-wave"
      className="absolute inset-0 z-0 overflow-hidden rounded-[inherit] pointer-events-none motion-reduce:hidden"
      data-dir={dir}
      aria-hidden="true"
    >
      <span
        ref={floodRef}
        className="absolute opacity-0 before:content-[''] before:absolute before:inset-0 before:bg-[color-mix(in_srgb,var(--info)_5%,transparent)] before:[mask-image:linear-gradient(var(--wdir),transparent,#000_22%,#000_78%,transparent)] before:[-webkit-mask-image:linear-gradient(var(--wdir),transparent,#000_22%,#000_78%,transparent)]"
        style={
          {
            inset: `${fy * -20}% ${fx * -20}%`,
            transform: `translate(${fx * -110}%, ${fy * -110}%)`,
            "--wdir": maskDir,
          } as CSSProperties
        }
      >
        {BLOBS.map((b, idx) => (
          <i
            key={idx}
            className={cn(
              "absolute rounded-[46%_54%_52%_48%/50%_46%_54%_50%] blur-[8px]",
              b.pos,
              b.bg,
            )}
          />
        ))}
      </span>
    </span>
  );
}

/** Content that changes with the run: the old blurs out and lifts away while the new blurs in from below */
function Swap({
  id,
  children,
  className,
  layerClassName,
}: {
  id: string;
  children: ReactNode;
  className?: string;
  layerClassName?: string;
}) {
  const [old, setOld] = useState<{
    id: string;
    node: ReactNode;
  } | null>(null);
  const last = useRef({
    id,
    node: children,
  });
  useEffect(() => {
    if (last.current.id === id) return;
    setOld(last.current);
    const t = window.setTimeout(() => setOld(null), 460);
    return () => window.clearTimeout(t);
  }, [id]);
  useEffect(() => {
    last.current = {
      id,
      node: children,
    };
  });
  return (
    <div className={cn("grid grid-cols-[minmax(0,1fr)] min-w-0", className)}>
      {old && old.id !== id && (
        <div
          key={`old-${old.id}`}
          className={cn(
            "[grid-area:1/1] min-w-0 pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:blur-out-6 motion-safe:slide-out-to-top-2 motion-safe:duration-[260ms] motion-safe:ease-linear motion-safe:fill-mode-both",
            layerClassName,
          )}
          data-leave=""
          aria-hidden="true"
        >
          {old.node}
        </div>
      )}
      <div
        key={id}
        className={cn(
          "[grid-area:1/1] min-w-0",
          old &&
            "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-6 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[460ms] motion-safe:delay-[120ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
          layerClassName,
        )}
        data-enter={old ? "" : undefined}
      >
        {children}
      </div>
    </div>
  );
}

/* ---------- Component ---------- */

export function DecisionPipeline({
  steps,
  runs,
  autoPlay = true,
  className,
}: DecisionPipelineProps) {
  const n = runs.length;
  const [at, setAt] = useState(0);
  const run = n ? runs[Math.min(at, n - 1)] : undefined;
  // The cards in order: the input, each step, the action
  const count = steps.length + 2;
  const last = count - 1;
  const [still, setStill] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const [playing, setPlaying] = useState(autoPlay);

  // Info cards: a step or the action, one open at a time – the run waits while one is open
  const [pop, setPop] = useState<string | null>(null);
  useEffect(() => {
    if (!pop) return;
    const down = (e: PointerEvent) => {
      const el = getEventTarget(e) as Element | null;
      if (el?.closest('[data-slot="decision-pipeline-info"], [data-slot="decision-pipeline-hit"]'))
        return;
      setPop(null);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setPop(null);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [pop]);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const hit = (id: string, label: string) => ({
    "data-slot": "decision-pipeline-hit",
    "aria-label": label,
    "aria-expanded": pop === id,
    "aria-controls": `${uid}-${id === "__action" ? "action" : id}`,
    onClick: () => setPop((p) => (p === id ? null : id)),
  });

  // Where the run is: tick 2k = card k at work, 2k + 1 = its value travelling to card k + 1; past the end = done
  const END = 2 * last + 1;
  const [tick, setTick] = useState(0);
  const t = still ? END : tick;
  useEffect(() => {
    if (!run || still || !playing || pop) return;
    const ms = tick >= END ? HOLD : tick % 2 ? PASS : tick === 0 ? WORK_IN : WORK;
    const id = window.setTimeout(() => {
      if (tick < END) setTick((k) => k + 1);
      else if (n > 1) {
        setTick(0);
        setAt((i) => (i + 1) % n);
      }
    }, ms);
    return () => window.clearTimeout(id);
  }, [run, tick, END, playing, still, n, pop]);
  const step = (d: 1 | -1) => {
    if (!n) return;
    setAt((i) => (i + d + n) % n);
    // Stepping by hand: the next run shows finished
    setTick(playing && !still ? 0 : END);
  };
  const working = (k: number) => !still && playing && t === 2 * k;
  const done = (k: number) => t > 2 * k;
  const passing = (k: number) => !still && playing && t === 2 * k + 1;

  // The lines, drawn from the cards' boxes – along a row, or down and back along the floor to the next row
  const root = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const [wires, setWires] = useState<Wire[]>([]);
  const [size, setSize] = useState({
    w: 0,
    h: 0,
  });
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const place = () => {
      const box = el.getBoundingClientRect();
      const k = el.offsetWidth ? box.width / el.offsetWidth : 1;
      const stacked = getComputedStyle(el).getPropertyValue("--dppc-stacked").trim() === "1";
      const rect = (i: number) => {
        // Stacked, an open tray pushes the cards below: the line then starts under the tray, at the slot's edge
        const card = cards.current[i];
        const node =
          stacked && card?.parentElement?.dataset.slot === "decision-pipeline-slot"
            ? card.parentElement
            : card;
        if (!node) return null;
        const r = node.getBoundingClientRect();
        return {
          l: (r.left - box.left) / k,
          t: (r.top - box.top) / k,
          r: (r.right - box.left) / k,
          b: (r.bottom - box.top) / k,
        };
      };
      const next: Wire[] = [];
      for (let i = 0; i < last; i++) {
        const a = rect(i);
        const b = rect(i + 1);
        if (!a || !b) continue;
        if (stacked || b.t >= a.b - 1) {
          // Down to the next row: from under this card, along the floor between the rows, into the next card's top
          const x1 = (a.l + a.r) / 2;
          const x2 = (b.l + b.r) / 2;
          const fy = (a.b + b.t) / 2;
          if (Math.abs(x1 - x2) < 2) {
            next.push({
              id: i,
              d: `M${x1} ${a.b}V${b.t}`,
              from: [x1, a.b],
              to: [x2, b.t],
              mid: [x1, fy],
            });
          } else {
            const dir = x2 < x1 ? -1 : 1;
            const r = Math.min(R, (b.t - a.b) / 2, Math.abs(x2 - x1) / 2);
            next.push({
              id: i,
              d: `M${x1} ${a.b}V${fy - r}Q${x1} ${fy} ${x1 + dir * r} ${fy}H${x2 - dir * r}Q${x2} ${fy} ${x2} ${fy + r}V${b.t}`,
              from: [x1, a.b],
              to: [x2, b.t],
              mid: [(x1 + x2) / 2, fy],
            });
          }
        } else {
          // Along the row
          const y1 = (a.t + a.b) / 2;
          const y2 = (b.t + b.b) / 2;
          const mx = (a.r + b.l) / 2;
          let d = `M${a.r} ${y1}H${b.l}`;
          if (Math.abs(y2 - y1) >= 2) {
            const dir = y2 > y1 ? 1 : -1;
            const r = Math.min(R, Math.abs(y2 - y1) / 2, (b.l - a.r) / 2);
            d = `M${a.r} ${y1}H${mx - r}Q${mx} ${y1} ${mx} ${y1 + dir * r}V${y2 - dir * r}Q${mx} ${y2} ${mx + r} ${y2}H${b.l}`;
          }
          next.push({
            id: i,
            d,
            from: [a.r, y1],
            to: [b.l, y2],
            mid: [mx, Math.min(y1, y2)],
            side: true,
          });
        }
      }
      setWires(next);
      setSize({
        w: el.offsetWidth,
        h: el.offsetHeight,
      });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    cards.current.forEach((c) => {
      if (!c) return;
      ro.observe(c);
      if (c.parentElement?.dataset.slot === "decision-pipeline-slot") ro.observe(c.parentElement);
    });
    return () => ro.disconnect();
  }, [count, !!run]); // eslint-disable-line react-hooks/exhaustive-deps

  // What each card hands on – the tag on its outgoing line
  const handed = (i: number): string | undefined => {
    if (!run) return;
    if (i === 0) return run.source?.name ? "text" : "input";
    const s = steps[i - 1];
    const res = s ? run.results[s.id] : undefined;
    if (!res) return "–";
    if (res.wire) return res.wire;
    // Nothing found: what goes on is null, not the "Not in input" note
    if (res.missing) return "null";
    return typeof res.value === "string" || typeof res.value === "number"
      ? String(res.value)
      : "value";
  };
  const totals = steps.reduce(
    (acc, s) => {
      const r = run?.results[s.id];
      return r
        ? {
            ms: acc.ms + (Number.isFinite(r.ms) ? r.ms : 0),
            cost: acc.cost + (Number.isFinite(r.cost) ? r.cost : 0),
            calls: acc.calls + 1,
          }
        : acc;
    },
    {
      ms: 0,
      cost: 0,
      calls: 0,
    },
  );
  const finished = t >= END - 1;

  // A step the run has no result for was skipped
  const skipped = (k: number) => k > 0 && k < last && !run?.results[steps[k - 1]?.id ?? ""];
  const status = (k: number) =>
    done(k) && skipped(k) ? (
      <span
        className="flex-none w-2 h-[1.5px] mx-1 rounded-[1px] bg-muted-foreground/50"
        data-skip=""
        role="img"
        aria-label="skipped"
      />
    ) : working(k) ? (
      <span
        className="flex-none size-3 rounded-full border-[1.5px] border-info/25 border-t-info motion-safe:animate-spin motion-safe:[animation-duration:800ms]"
        role="img"
        aria-label="working"
      />
    ) : done(k) ? (
      <span
        className="grid flex-none place-items-center size-3 text-success motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
        role="img"
        aria-label="done"
      >
        <Check />
      </span>
    ) : (
      <span
        className="flex-none size-[5px] mx-1 rounded-full bg-muted-foreground/50"
        role="img"
        aria-label="waiting"
      />
    );

  const inputTrayOpen = n > 1 && (still || !playing);
  const actionSide: "top" | "bottom" = Math.floor(last / COLS) === 0 ? "top" : "bottom";
  const actionOpen = pop === "__action";
  const actionDim = !done(last) && !working(last);

  return (
    <section
      data-slot="decision-pipeline"
      className={cn(
        "@container relative box-border block w-full font-sans text-[13px] leading-5 text-start text-muted-foreground tabular-nums antialiased [&_svg]:block [&_svg]:flex-none [&_b]:font-medium [&_b]:text-foreground",
        className,
      )}
      aria-label="Decision pipeline"
    >
      {!run ? (
        <p className="m-0 py-10 text-center text-muted-foreground">No runs yet</p>
      ) : (
        <div
          ref={root}
          data-slot="decision-pipeline-stage"
          className="relative grid grid-cols-[repeat(var(--dppc-cols,3),minmax(0,1fr))] auto-rows-fr gap-x-20 gap-y-[72px] [--dppc-stacked:0] @max-[720px]:[--dppc-stacked:1] @max-[720px]:grid-cols-[minmax(0,1fr)] @max-[720px]:auto-rows-auto @max-[720px]:gap-y-11"
          style={{ "--dppc-cols": Math.min(COLS, count) } as CSSProperties}
        >
          <svg
            data-slot="decision-pipeline-wires"
            className="absolute top-0 left-0 z-0 overflow-visible pointer-events-none"
            width={size.w}
            height={size.h}
            viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
            aria-hidden="true"
          >
            {wires.map((w) => (
              <path
                key={w.id}
                d={w.d}
                className="fill-none [stroke:color-mix(in_srgb,var(--info)_26%,transparent)] data-done:[stroke:color-mix(in_srgb,var(--info)_40%,transparent)] data-on:[stroke:color-mix(in_srgb,var(--info)_55%,transparent)] [stroke-width:1.25] [stroke-linecap:round] [transition:stroke_300ms_ease] motion-reduce:transition-none"
                data-on={passing(w.id) ? "" : undefined}
                data-done={done(w.id) ? "" : undefined}
              />
            ))}
            {wires
              .filter((w) => passing(w.id))
              .map((w) => (
                <Light key={`${w.id}-${at}`} d={w.d} />
              ))}
          </svg>

          <svg
            data-slot="decision-pipeline-ports"
            className="absolute top-0 left-0 z-2 overflow-visible pointer-events-none"
            width={size.w}
            height={size.h}
            viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
            aria-hidden="true"
          >
            {wires.flatMap((w) =>
              [w.from, w.to].map((p, k) => (
                <circle
                  key={`${w.id}${k}`}
                  cx={p[0]}
                  cy={p[1]}
                  r={3.25}
                  className="fill-card [stroke:color-mix(in_srgb,var(--info)_40%,transparent)] data-on:stroke-info [stroke-width:1.5] [transition:stroke_300ms_ease] motion-reduce:transition-none"
                  data-on={passing(w.id) || (done(w.id) && k === 0) ? "" : undefined}
                />
              )),
            )}
          </svg>

          {wires.map((w) => {
            const v = handed(w.id);
            const shown = t >= 2 * w.id + 1;
            return (
              <span
                key={`${run.id}-${w.id}`}
                data-slot="decision-pipeline-value"
                className={cn(
                  "absolute z-3 overflow-hidden px-1.5 rounded-[5px] bg-[color-mix(in_srgb,var(--info)_10%,var(--card))] text-info font-mono text-[10.5px] font-medium leading-[18px] whitespace-nowrap text-ellipsis pointer-events-none transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                  w.side ? "max-w-[100px]" : "max-w-[132px]",
                  "@max-[720px]:max-w-[160px]",
                  shown
                    ? cn(
                        "opacity-100 delay-[220ms]",
                        w.side
                          ? "[transform:translate(-50%,calc(-100%-6px))_scale(1)]"
                          : "[transform:translate(-50%,-50%)_scale(1)]",
                        "@max-[720px]:[transform:translate(10px,-50%)_scale(1)]",
                      )
                    : cn(
                        "opacity-0",
                        w.side
                          ? "[transform:translate(-50%,calc(-100%-6px))_scale(0.85)]"
                          : "[transform:translate(-50%,-50%)_scale(0.85)]",
                        "@max-[720px]:[transform:translate(10px,-50%)_scale(0.85)]",
                      ),
                )}
                data-above={w.side ? "" : undefined}
                data-shown={shown ? "" : undefined}
                style={{
                  left: w.mid[0],
                  top: w.mid[1],
                }}
                title={v}
                aria-hidden="true"
              >
                {v}
              </span>
            );
          })}

          {/* Input slot */}
          <div
            data-slot="decision-pipeline-slot"
            className="relative grid min-w-0"
            data-side="top"
            data-open={inputTrayOpen ? "" : undefined}
          >
            <div
              ref={(node) => void (cards.current[0] = node)}
              data-slot="decision-pipeline-card"
              className={cn(
                cardBase,
                inputTrayOpen &&
                  "shadow-[var(--shadow-card),0_-1px_3px_-1px_rgba(0,0,0,0.08)] @max-[720px]:shadow-[var(--shadow-card),0_1px_3px_-1px_rgba(0,0,0,0.1)]",
              )}
              data-on={working(0) ? "" : undefined}
            >
              {!still && <Wave on={working(0)} />}
              <div className="flex items-center gap-2.5 min-w-0 pt-1.5 px-1.5 pb-0.5">
                <Swap
                  id={run.id}
                  className="flex-1 min-w-0"
                  layerClassName="flex items-center gap-2.5 min-w-0"
                >
                  <span className={logoTileBase}>{run.source?.logo ?? <DocIcon />}</span>
                  <span className="grid flex-1 min-w-0 leading-4 [&>*]:overflow-hidden [&>*]:whitespace-nowrap [&>*]:text-ellipsis [&>span]:text-[12px] [&>span]:text-muted-foreground">
                    <b dir="auto" title={run.source?.name}>
                      {run.source?.name ?? "Request"}
                    </b>
                    <span>Input</span>
                  </span>
                </Swap>
                {n > 1 && !still && (
                  <ControlButton
                    type="button"
                    className={iconBtnBase}
                    aria-label={playing ? "Pause" : "Play"}
                    onClick={() => setPlaying((p) => !p)}
                  >
                    {playing ? <Pause /> : <Play />}
                  </ControlButton>
                )}
              </div>
              <div className="grid content-center gap-1.5 min-w-0 px-3 py-2.5 rounded-md bg-muted/50 shadow-[inset_0_0_0_0.5px_var(--border)]">
                <Swap
                  id={run.id}
                  layerClassName="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"
                >
                  <p
                    className="m-0 overflow-hidden text-[12px] font-medium leading-[18px] whitespace-nowrap text-ellipsis text-foreground"
                    dir="auto"
                    title={run.title}
                  >
                    {run.title}
                  </p>
                  {run.text && (
                    <p
                      className="m-0 line-clamp-2 wrap-anywhere text-[12px] leading-[18px] text-muted-foreground"
                      dir="auto"
                    >
                      {run.text}
                    </p>
                  )}
                </Swap>
              </div>
            </div>

            {n > 1 && (
              // Paused: a small gray tray grows up from behind the card's top edge with the run arrows – the card keeps its size; after the card, so Tab goes Pause → arrows
              <div
                data-slot="decision-pipeline-runs"
                className={cn(
                  "absolute inset-x-0 z-0 bottom-[calc(100%-14px)] grid [grid-auto-flow:column] justify-center items-center content-center gap-0.5 pt-px px-3 pb-[15px] rounded-t-[12px] [transition:clip-path_340ms_cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                  traySurface,
                  inputTrayOpen
                    ? "[clip-path:inset(-4px_-4px_-4px_-4px)]"
                    : "[clip-path:inset(100%_-4px_0_-4px)]",
                )}
                data-open={still || !playing ? "" : undefined}
                inert={!(still || !playing)}
              >
                <ControlButton
                  type="button"
                  className={cn(iconBtnBase, "size-5 hover:bg-muted")}
                  aria-label="Previous run"
                  onClick={() => step(-1)}
                >
                  <Chevron left />
                </ControlButton>
                <span className="min-w-[34px] text-center">
                  {Math.min(at, n - 1) + 1} / {n}
                </span>
                <ControlButton
                  type="button"
                  className={cn(iconBtnBase, "size-5 hover:bg-muted")}
                  aria-label="Next run"
                  onClick={() => step(1)}
                >
                  <Chevron />
                </ControlButton>
              </div>
            )}
          </div>

          {/* Step slots */}
          {steps.map((s, i) => {
            const k = i + 1;
            const res = run.results[s.id];
            const score = fix(res?.score);
            const shown = done(k) && !!res;
            // The line comes in from the left along a row, from above at the start of a row
            const fromTop = k % COLS === 0;
            const side: "top" | "bottom" = Math.floor(k / COLS) === 0 ? "top" : "bottom";
            const isOpen = pop === s.id;
            const isWait = !done(k) && !working(k);
            const isSkip = done(k) && !res;
            const dimmed = isWait || isSkip;
            return (
              <div
                key={s.id}
                data-slot="decision-pipeline-slot"
                className="relative grid min-w-0"
                data-side={side}
                data-open={isOpen ? "" : undefined}
              >
                <div
                  data-slot="decision-pipeline-info"
                  className={infoTrayClasses(side, isOpen)}
                  id={`${uid}-${s.id}`}
                  role="region"
                  aria-label={`${s.label} – in and out`}
                  hidden={!isOpen ? true : undefined}
                >
                  <span className="flex items-center gap-2.5 min-w-0 h-[13px] leading-[13px]">
                    <span className="flex-none w-[52px] text-[11px] text-muted-foreground">
                      Got
                    </span>
                    <code
                      className="min-w-0 overflow-hidden text-ellipsis font-mono text-[10.5px] text-info"
                      title={handed(k - 1)}
                    >
                      {handed(k - 1)}
                    </code>
                  </span>
                  <span className="flex items-center gap-2.5 min-w-0 h-[13px] leading-[13px]">
                    <span className="flex-none w-[52px] text-[11px] text-muted-foreground">
                      Hands on
                    </span>
                    <code
                      className="min-w-0 overflow-hidden text-ellipsis font-mono text-[10.5px] text-info"
                      title={shown ? handed(k) : undefined}
                    >
                      {shown ? handed(k) : "–"}
                    </code>
                  </span>
                </div>

                <div
                  ref={(node) => void (cards.current[k] = node)}
                  data-slot="decision-pipeline-card"
                  className={cn(
                    cardBase,
                    isOpen &&
                      (side === "top"
                        ? "shadow-[var(--shadow-card),0_-1px_3px_-1px_rgba(0,0,0,0.08)] @max-[720px]:shadow-[var(--shadow-card),0_1px_3px_-1px_rgba(0,0,0,0.1)]"
                        : "shadow-[var(--shadow-card),0_1px_3px_-1px_rgba(0,0,0,0.1)]"),
                  )}
                  data-skip={isSkip ? "" : undefined}
                  data-on={working(k) ? "" : undefined}
                  data-wait={isWait ? "" : undefined}
                >
                  {!still && <Wave on={working(k)} dir={fromTop ? "y" : "x"} />}
                  <ControlButton
                    type="button"
                    className="inset-0 z-1 m-0 p-0 border-0 rounded-[inherit] bg-transparent cursor-pointer [-webkit-tap-highlight-color:transparent]"
                    {...hit(s.id, `${s.label} – details`)}
                  />
                  <div
                    className={cn(
                      "flex items-center gap-2.5 min-w-0 pt-1.5 px-1.5 pb-0.5 transition-opacity duration-300 motion-reduce:transition-none",
                      dimmed && "opacity-55",
                    )}
                  >
                    <span className={logoTileBase}>{KIND_ICONS[s.kind] ?? KIND_ICONS.route}</span>
                    <span className="grid flex-1 min-w-0 leading-4 [&>*]:overflow-hidden [&>*]:whitespace-nowrap [&>*]:text-ellipsis [&>span]:text-[12px] [&>span]:text-muted-foreground">
                      <b dir="auto" title={s.label}>
                        {s.label}
                      </b>
                      <span>
                        {s.kind === "extract"
                          ? "Extraction"
                          : s.kind === "check"
                            ? "Fact check"
                            : s.kind === "infer"
                              ? "Inference"
                              : s.kind === "route"
                                ? "Decision"
                                : s.kind}
                      </span>
                    </span>
                    {status(k)}
                  </div>
                  <div
                    className={cn(
                      "grid content-center gap-1.5 min-w-0 px-3 py-2 rounded-md bg-muted/50 shadow-[inset_0_0_0_0.5px_var(--border)] transition-opacity duration-300 motion-reduce:transition-none",
                      dimmed && "opacity-55",
                    )}
                  >
                    <Swap
                      id={run.id}
                      layerClassName="grid grid-cols-[minmax(0,1fr)] content-start gap-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 h-6">
                        <span className="flex-none w-[46px] text-[11px] text-muted-foreground">
                          Asks
                        </span>
                        <span
                          className="flex-1 min-w-0 overflow-hidden text-[12px] whitespace-nowrap text-ellipsis text-muted-foreground"
                          dir="auto"
                          title={res?.ask ?? s.ask}
                        >
                          {res?.ask ?? s.ask ?? "–"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 min-w-0 h-6">
                        <span className="flex-none w-[46px] text-[11px] text-muted-foreground">
                          Answer
                        </span>
                        {shown ? (
                          <>
                            <span
                              className={cn(
                                "min-w-0 overflow-hidden whitespace-nowrap text-ellipsis motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-6 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
                                res.missing
                                  ? "flex-[0_1_auto] px-1.5 rounded-[5px] shadow-[inset_0_0_0_1px_var(--border)] text-muted-foreground text-[11px] font-normal leading-[18px]"
                                  : "flex-1 text-[12px] font-medium text-foreground",
                              )}
                              data-missing={res.missing ? "" : undefined}
                              dir="auto"
                            >
                              {res.value}
                            </span>
                            {score !== undefined && (
                              <span className="flex-none ml-auto px-[5px] rounded-[5px] bg-info-soft text-info text-[11px] font-medium leading-[18px] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-6 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[420ms] motion-safe:delay-[80ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both">
                                {score.toFixed(2)}
                              </span>
                            )}
                          </>
                        ) : done(k) ? (
                          <span className="flex-1 min-w-0 overflow-hidden text-[12px] whitespace-nowrap text-ellipsis text-muted-foreground">
                            Skipped
                          </span>
                        ) : (
                          <i className={skelClass} />
                        )}
                      </div>
                    </Swap>
                  </div>
                  <div className="flex justify-between gap-2 px-1.5 pb-0.5 text-[11px] leading-4 text-muted-foreground">
                    <span>{shown ? fmtMs(res.ms) : "–"}</span>
                    <span>{shown ? fmtCost(res.cost) : ""}</span>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Action slot */}
          <div
            data-slot="decision-pipeline-slot"
            className="relative grid min-w-0"
            data-side={actionSide}
            data-open={actionOpen ? "" : undefined}
          >
            <div
              data-slot="decision-pipeline-info"
              className={infoTrayClasses(actionSide, actionOpen)}
              id={`${uid}-action`}
              role="region"
              aria-label={`${run.action.label} – in and out`}
              hidden={!actionOpen ? true : undefined}
            >
              <span className="flex items-center gap-2.5 min-w-0 h-[13px] leading-[13px]">
                <span className="flex-none w-[52px] text-[11px] text-muted-foreground">Got</span>
                <code
                  className="min-w-0 overflow-hidden text-ellipsis font-mono text-[10.5px] text-info"
                  title={handed(last - 1)}
                >
                  {handed(last - 1)}
                </code>
              </span>
              <span className="flex items-center gap-2.5 min-w-0 h-[13px] leading-[13px]">
                <span className="flex-none w-[52px] text-[11px] text-muted-foreground">Run</span>
                <span className="min-w-0 overflow-hidden text-ellipsis text-foreground">
                  {finished
                    ? `${totals.calls} calls · ${fmtMs(totals.ms)} · ${fmtCost(totals.cost)}`
                    : "–"}
                </span>
              </span>
            </div>

            <div
              ref={(node) => void (cards.current[last] = node)}
              data-slot="decision-pipeline-card"
              className={cn(
                cardBase,
                actionOpen &&
                  (actionSide === "top"
                    ? "shadow-[var(--shadow-card),0_-1px_3px_-1px_rgba(0,0,0,0.08)] @max-[720px]:shadow-[var(--shadow-card),0_1px_3px_-1px_rgba(0,0,0,0.1)]"
                    : "shadow-[var(--shadow-card),0_1px_3px_-1px_rgba(0,0,0,0.1)]"),
              )}
              data-on={working(last) ? "" : undefined}
              data-wait={actionDim ? "" : undefined}
              data-person={run.action.person ? "" : undefined}
            >
              {!still && <Wave on={working(last)} />}
              <ControlButton
                type="button"
                className="inset-0 z-1 m-0 p-0 border-0 rounded-[inherit] bg-transparent cursor-pointer [-webkit-tap-highlight-color:transparent]"
                {...hit("__action", `${run.action.label} – details`)}
              />
              <div
                className={cn(
                  "flex items-center gap-2.5 min-w-0 pt-1.5 px-1.5 pb-0.5 transition-opacity duration-300 motion-reduce:transition-none",
                  actionDim && "opacity-55",
                )}
              >
                <Swap
                  id={run.id}
                  className="flex-1 min-w-0"
                  layerClassName="flex items-center gap-2.5 min-w-0"
                >
                  <span className={logoTileBase}>
                    {run.action.person ? <Person /> : (run.action.logo ?? <DocIcon />)}
                  </span>
                  <span className="grid flex-1 min-w-0 leading-4 [&>*]:overflow-hidden [&>*]:whitespace-nowrap [&>*]:text-ellipsis [&>span]:text-[12px] [&>span]:text-muted-foreground">
                    <b dir="auto" title={run.action.label}>
                      {run.action.label}
                    </b>
                    <span dir="auto">{run.action.via ?? "Action"}</span>
                  </span>
                </Swap>
                {status(last)}
              </div>
              <div
                className={cn(
                  "grid content-center gap-1.5 min-w-0 px-3 py-2 rounded-md bg-muted/50 shadow-[inset_0_0_0_0.5px_var(--border)] transition-opacity duration-300 motion-reduce:transition-none",
                  actionDim && "opacity-55",
                )}
              >
                <Swap
                  id={run.id}
                  layerClassName="grid grid-cols-[minmax(0,1fr)] content-start gap-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0 h-6">
                    <span className="flex-none w-[46px] text-[11px] text-muted-foreground">
                      Result
                    </span>
                    {done(last) ? (
                      <span
                        className={cn(
                          "min-w-0 overflow-hidden px-[7px] rounded-[5px] text-[11px] font-medium leading-5 whitespace-nowrap text-ellipsis motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-6 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
                          run.action.person
                            ? "bg-warning-soft text-warning"
                            : "bg-success-soft text-success",
                        )}
                        data-person={run.action.person ? "" : undefined}
                        dir="auto"
                        title={run.action.status}
                      >
                        {run.action.status}
                      </span>
                    ) : (
                      <i className={skelClass} />
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 min-w-0 h-6">
                    <span className="flex-none w-[46px] text-[11px] text-muted-foreground">
                      Calls
                    </span>
                    {finished ? (
                      <span className="flex-1 min-w-0 overflow-hidden text-[12px] font-medium whitespace-nowrap text-ellipsis text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-6 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both">
                        {totals.calls} model {totals.calls === 1 ? "call" : "calls"}
                      </span>
                    ) : (
                      <i className={skelClass} />
                    )}
                  </div>
                </Swap>
              </div>
              <div className="flex justify-between gap-2 px-1.5 pb-0.5 text-[11px] leading-4 text-muted-foreground">
                <span>{finished ? `${fmtMs(totals.ms)} total` : "–"}</span>
                <span>{finished ? fmtCost(totals.cost) : ""}</span>
              </div>
            </div>
          </div>

          <p
            className="absolute size-px overflow-hidden [clip-path:inset(50%)] whitespace-nowrap m-0"
            aria-live="polite"
          >
            {finished
              ? `${run.title}: ${run.action.label}, ${run.action.status} – ${totals.calls} calls in ${fmtMs(totals.ms)} for ${fmtCost(totals.cost)}`
              : ""}
          </p>
        </div>
      )}
    </section>
  );
}

export default DecisionPipeline;
