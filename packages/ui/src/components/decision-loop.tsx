"use client";

import { PauseGlyph as Pause, PlayGlyph as Play } from "../internal/inline-icons";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Decision Loop – how an AI decision becomes an action, in a single self-contained file.
 *   · Input on the left: the event that came in, its text and its data as small chips
 *   · Model in the middle: it decides – one typed choice with a score, the other options as quiet bars
 *   · Rules under it: plain code between the model and the world – each line ticks or crosses; the threshold is one of
 *     them and has its own stepper
 *   · Actions on the right: where a decision goes when every rule holds – and Human review, on a dashed line, when one
 *     doesn't
 *   · a thin line runs back from the actions to the input: once the outcome is known, the model's hit rate moves
 * Soft connectors join the cards like Agent Workbench's, and a light runs along the one in use. Click the model or an
 * action for its card.
 */

export type LoopField = {
  label: string;
  value: string | number;
};
export type LoopEvent = {
  id: string;
  /** Where it came from – "Intercom" – with its logo */
  source?: {
    name: string;
    logo?: ReactNode;
  };
  title: string;
  text?: string;
  /** Its data, as chips – { label: "Amount", value: "$38" } */
  fields?: LoopField[];
  /** What the model decided: an action id, and a score for every option it weighed */
  decision: {
    choice: string;
    scores: Record<string, number>;
  };
  /** Known afterwards – whether the decision was right */
  outcome?: "right" | "wrong";
};
export type LoopAction = {
  id: string;
  label: string;
  via?: string;
  logo?: ReactNode;
  count?: number;
};
export type LoopRule = {
  id: string;
  /** How it reads, as code – "amount <= 50" */
  code: string;
  /** Why it's there – in its title */
  why?: string;
  test: (event: LoopEvent) => boolean;
};
/** One line in an info card – an optional small icon, a quiet label, its value on the right */
export type LoopDetail = {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
};
export type DecisionLoopProps = {
  events: LoopEvent[];
  actions: LoopAction[];
  /** The rules after the model – the threshold comes first by itself */
  rules?: LoopRule[];
  /** The model: its name, a line under it, and its card's details */
  model: {
    id: string;
    name: string;
    subtitle?: string;
    details?: LoopDetail[];
  };
  /** Who looks when a rule fails */
  review?: {
    label: string;
    via?: string;
    count?: number;
  };
  threshold?: number;
  defaultThreshold?: number;
  onThresholdChange?: (t: number) => void;
  /** Takes the next event by itself – on by default; reduced motion keeps it still */
  autoPlay?: boolean;
  /** Called once a decision has gone somewhere – an action id or "review" */
  onRoute?: (event: LoopEvent, to: string) => void;
  className?: string;
};

/* ---------- Internal types & helpers ---------- */

type Phase = "in" | "model" | "toRules" | "rules" | "route" | "learn";
type Wire = {
  id: string;
  d: string;
  from: [number, number];
  to: [number, number];
  dashed?: boolean;
  mid?: [number, number];
};

const R = 12; // the corners of the connectors
const LAYERS = 4; // the light: a few dashes, each shorter, for a soft tail

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const fix = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, 0, 1) : 0);
const pct = (v: number) => `${Math.round(v * 100)}%`;
/** Counts: 1,284 – and 12.4K / 1.3M once they get long */
const count = (v: number) =>
  new Intl.NumberFormat(
    "en",
    v >= 10000
      ? {
          notation: "compact",
          maximumFractionDigits: 1,
        }
      : {},
  ).format(Number.isFinite(v) ? v : 0);

const TIMES: Record<Phase, number> = {
  in: 900,
  model: 1100,
  toRules: 600,
  rules: 0,
  route: 1200,
  learn: 1100,
};
const RULE_MS = 360;
/** When the input's content swaps, after its fill starts – about when the fill reaches the middle of the card */
const SWAP_AFTER = 300;
/** A rule's code read as chips – "amount <= 50" → amount · ≤ · 50; anything else stays one chip */
const OPS: Record<string, string> = {
  ">=": "≥",
  "<=": "≤",
  "<": "<",
  ">": ">",
  "==": "is",
  "===": "is",
  "!=": "is not",
  "!==": "is not",
};
const parts = (code: string) => {
  const m = code.trim().match(/^(.+?)\s*(===|!==|==|!=|>=|<=|<|>)\s*(.+)$/);
  return m
    ? {
        field: m[1],
        op: OPS[m[2]] ?? m[2],
        value: m[3],
      }
    : null;
};

const CHIP_TONES = ["blue", "purple", "teal", "orange", "pink", "green"] as const;
const CHIP_TONE_VAR: Record<(typeof CHIP_TONES)[number], string> = {
  blue: "var(--info)",
  purple: "var(--ui-violet)",
  teal: "var(--ui-teal)",
  orange: "var(--chart-1)",
  pink: "var(--ui-pink)",
  green: "var(--success)",
};

/** How far the threshold goes – in steps of .05 from the chip's arrows */
const MIN_T = 0.5;
const MAX_T = 0.95;

/* Shared styles */
const cardBase =
  "relative z-1 grid gap-2 min-w-0 p-1.5 rounded-[12px] bg-card shadow-card ring-[0.5px] ring-border/70 has-[>[data-slot=decision-loop-hit]:hover]:shadow-md data-open:shadow-md data-open:z-4 [&>*]:relative [&>[data-slot=decision-loop-hit]]:absolute [&>[data-slot=decision-loop-wave]]:absolute [&>[data-slot=decision-loop-pop]]:absolute forced-colors:border forced-colors:border-[CanvasText]";

const logoTileBase =
  "grid flex-none place-items-center size-7 rounded-md bg-card shadow-xs ring-[0.5px] ring-border/70 text-muted-foreground [&>svg]:size-4";

const iconBtnBase =
  "grid flex-none place-items-center size-6 p-0 border-0 rounded-sm bg-transparent font-inherit text-muted-foreground cursor-pointer [-webkit-tap-highlight-color:transparent] transition-[background-color,color] duration-150 motion-reduce:transition-none hover:bg-muted/70 hover:text-foreground";

const popBase =
  "absolute top-[calc(100%+8px)] left-0 z-5 grid gap-2.5 w-full min-w-[220px] p-1.5 rounded-[12px] bg-popover shadow-float ring-[0.5px] ring-border motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]";

const factsBase =
  "grid m-0 px-2 py-[3px] rounded-md bg-muted/50 shadow-[inset_0_0_0_0.5px_var(--border)] text-[11px] leading-5 [&>div]:flex [&>div]:gap-4 [&>div]:min-w-0 [&_dt]:flex [&_dt]:flex-none [&_dt]:items-center [&_dt]:gap-1.5 [&_dt]:text-muted-foreground [&_dd]:flex-1 [&_dd]:m-0 [&_dd]:min-w-0 [&_dd]:overflow-hidden [&_dd]:text-foreground [&_dd]:text-end [&_dd]:whitespace-nowrap [&_dd]:text-ellipsis";

function Mark({ id, busy, person }: { id: string; busy?: boolean; person?: boolean }) {
  const cells = person ? [1, 1, 1, 1, 1, 1, 1, 1, 1] : pixelPattern(id);
  return (
    <span
      data-slot="decision-loop-mark"
      className="grid [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center] size-4"
      data-busy={busy ? "" : undefined}
      data-person={person ? "" : undefined}
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px]",
            person ? "bg-foreground" : "bg-info",
            busy
              ? on
                ? "opacity-100 motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]"
                : "opacity-[0.16]"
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

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 16px */
const Check = ({ className }: { className?: string }) => (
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
    className={className}
  >
    <path d="M5 12.5l4.5 4.5L19 7" />
  </svg>
);
const Cross = ({ className }: { className?: string }) => (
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
    className={className}
  >
    <path d="M7 7l10 10M17 7L7 17" />
  </svg>
);

const ChevronLeft = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M15 6l-6 6 6 6" />
  </svg>
);
const ChevronRight = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M9 6l6 6-6 6" />
  </svg>
);
/* Info card icons – Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 14px */
const sk = {
  width: 13,
  height: 13,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;
const MessageIcon = () => (
  <svg {...sk}>
    <path d="M4.5 5.5h15a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4.5 3.5v-3.5h-1a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Z" />
  </svg>
);
const GaugeIcon = () => (
  <svg {...sk}>
    <path d="M4 16a8 8 0 1 1 16 0" />
    <path d="M12 16l4-5" />
  </svg>
);
const OutcomeIcon = ({ wrong }: { wrong?: boolean }) => (
  <svg {...sk}>
    <circle cx="12" cy="12" r="8.5" />
    {wrong ? <path d="M9 9l6 6M15 9l-6 6" /> : <path d="M8 12.5l2.7 2.7L16 9.8" />}
  </svg>
);
const Code = () => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5" />
  </svg>
);

/** A light running along a connector – a few dashes, each a little shorter, for a soft tail */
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
        duration: Math.max(600, len * 3),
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

/** The step at work: a soft blue fill runs once through the card – in where its line comes in, out the far side – drifting as it goes */
function Wave({ on, dir = "x" }: { on: boolean; dir?: "x" | "y" | "up" }) {
  const floodRef = useRef<HTMLSpanElement>(null);
  const animsRef = useRef<Animation[]>([]);
  const fx = dir === "x" ? 1 : 0;
  const fy = dir === "y" ? 1 : dir === "up" ? -1 : 0;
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
            duration: 1150,
            easing: "cubic-bezier(0.35, 0.05, 0.45, 0.95)",
            fill: "both",
          },
        );
        const blobs = [...flood.querySelectorAll("i")];
        const blobAnims = blobs.flatMap((el, idx) => {
          const cfg = BLOBS[idx] ?? BLOBS[0];
          return [
            el.animate(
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
            ),
            el.animate(
              [
                { borderRadius: "46% 54% 52% 48% / 50% 46% 54% 50%" },
                { borderRadius: "58% 42% 40% 60% / 42% 58% 44% 56%" },
              ],
              {
                duration: cfg.t * 0.7,
                easing: "ease-in-out",
                direction: "alternate",
                iterations: Infinity,
              },
            ),
            el.animate([{ opacity: 0.6 }, { opacity: 1 }], {
              duration: cfg.t * 0.6,
              delay: cfg.d,
              easing: "ease-in-out",
              direction: "alternate",
              iterations: Infinity,
            }),
          ];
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
      data-slot="decision-loop-wave"
      className="absolute inset-0 z-0 overflow-hidden rounded-[inherit] pointer-events-none motion-reduce:hidden"
      data-dir={dir}
      aria-hidden="true"
    >
      <span
        ref={floodRef}
        className="absolute opacity-0 before:content-[''] before:absolute before:inset-0 before:bg-[color-mix(in_srgb,var(--info)_5%,transparent)] before:[mask-image:linear-gradient(var(--wdir),transparent,#000_22%,#000_78%,transparent)] before:[-webkit-mask-image:linear-gradient(var(--wdir),transparent,#000_22%,#000_78%,transparent)]"
        style={
          {
            inset: `${Math.abs(fy) * -20}% ${Math.abs(fx) * -20}%`,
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

/**
 * Content that changes with the event: the old blurs out and lifts away while the new blurs in from below, both in the
 * same place – like Agent Issue Stack's cycle
 */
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
  // When the id changes: keep what was there as the leaving layer, then let it go
  useEffect(() => {
    if (last.current.id === id) return;
    setOld(last.current);
    const t = window.setTimeout(() => setOld(null), 460);
    return () => window.clearTimeout(t);
  }, [id]);
  // Always remember the latest content, for the next change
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

export function DecisionLoop({
  events,
  actions,
  rules = [],
  model,
  review = {
    label: "Human review",
  },
  threshold,
  defaultThreshold = 0.85,
  onThresholdChange,
  autoPlay = true,
  onRoute,
  className,
}: DecisionLoopProps) {
  const [own, setOwn] = useState(() => Math.round(fix(defaultThreshold) * 100) / 100);
  const t =
    threshold !== undefined && Number.isFinite(threshold)
      ? Math.round(fix(threshold) * 100) / 100
      : own;
  const setT = (v: number) => {
    const next = Math.round(clamp(v, MIN_T, MAX_T) * 100) / 100;
    if (threshold === undefined) setOwn(next);
    onThresholdChange?.(next);
  };

  // The rules in order: the threshold first, then the given ones
  const allRules = useMemo<LoopRule[]>(
    () => [
      {
        id: "__score",
        code: `score >= ${t.toFixed(2)}`,
        why: "Sure enough to act alone",
        test: (e) => fix(e.decision.scores[e.decision.choice]) >= t,
      },
      ...rules,
    ],
    [rules, t],
  );

  // Where we are: which event, which step, how many rules are checked so far
  const n = events.length;
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<Phase>("in");
  const [checked, setChecked] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const event = n ? events[Math.min(at, n - 1)] : undefined;
  // The input card swaps its content once the fill has swept in and covers the card – it wipes the old one away and
  // brings the new one with it
  const [inAt, setInAt] = useState(at);
  useEffect(() => {
    if (still) return setInAt(at);
    const timerId = window.setTimeout(() => setInAt(at), SWAP_AFTER);
    return () => window.clearTimeout(timerId);
  }, [at, still]);
  const shownEvent = n ? (events[Math.min(inAt, n - 1)] ?? event) : undefined;
  const results = event
    ? allRules.map((r) => {
        try {
          return !!r.test(event);
        } catch {
          return false;
        }
      })
    : [];
  const failed = results.findIndex((ok) => !ok);
  // Where it goes: the chosen action when every rule holds, else a person
  const target =
    event && failed === -1 && actions.some((a) => a.id === event.decision.choice)
      ? event.decision.choice
      : "review";

  // Counts and the last thing each action did; the model's hit rate from known outcomes
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries([
      ...actions.map((a) => [a.id, a.count ?? 0]),
      ["review", review.count ?? 0],
    ]),
  );
  const [last, setLast] = useState<
    Record<
      string,
      {
        title: string;
        score: number;
        outcome?: "right" | "wrong";
      }
    >
  >({});
  const [hits, setHits] = useState({
    right: 0,
    known: 0,
  });

  // The steps run one after another; on the last one the outcome comes back, then the next event
  const timer = useRef(0);
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (!event || !playing || still) return;
    const go = (ms: number, fn: () => void) => (timer.current = window.setTimeout(fn, ms));
    if (phase === "in") go(TIMES.in, () => setPhase("model"));
    else if (phase === "model") go(TIMES.model, () => setPhase("toRules"));
    else if (phase === "toRules") go(TIMES.toRules, () => (setChecked(0), setPhase("rules")));
    else if (phase === "rules") {
      // One rule after the other; the first that fails stops the check
      const stop = failed === -1 ? allRules.length : failed + 1;
      if (checked < stop) go(RULE_MS, () => setChecked((c) => c + 1));
      else go(240, () => setPhase("route"));
    } else if (phase === "route")
      go(TIMES.route, () => {
        setCounts((c) => ({
          ...c,
          [target]: (c[target] ?? 0) + 1,
        }));
        setLast((l) => ({
          ...l,
          [target]: {
            title: event.title,
            score: fix(event.decision.scores[event.decision.choice]),
          },
        }));
        onRoute?.(event, target);
        setPhase("learn");
      });
    else if (phase === "learn")
      go(TIMES.learn, () => {
        if (event.outcome) {
          setHits((h) => ({
            right: h.right + (event.outcome === "right" ? 1 : 0),
            known: h.known + 1,
          }));
          setLast((l) =>
            l[target]
              ? {
                  ...l,
                  [target]: {
                    ...l[target],
                    outcome: event.outcome,
                  },
                }
              : l,
          );
        }
        setChecked(0);
        setAt((i) => (i + 1) % n);
        setPhase("in");
      });
    return () => window.clearTimeout(timer.current);
  }, [phase, checked, playing, still, at, n]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reduced motion: no steps – the event shows decided and checked, and the arrows step through by hand
  const settled = still || !playing;
  const shownPhase: Phase = still ? "route" : phase;
  const ruleState = (i: number): "ok" | "fail" | "wait" | "skip" => {
    const reached =
      still ||
      shownPhase === "route" ||
      shownPhase === "learn" ||
      (shownPhase === "rules" && i < checked);
    if (!reached) return "wait";
    if (failed !== -1 && i > failed) return "skip";
    return results[i] ? "ok" : "fail";
  };
  const decided = shownPhase !== "in";
  const showBars = shownPhase !== "in";
  const routed = shownPhase === "route" || shownPhase === "learn";

  // Where the cards stand – the connectors are drawn from their boxes and redrawn whenever the layout moves
  const root = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<HTMLDivElement>(null);
  const rulesRef = useRef<HTMLDivElement>(null);
  const actionRefs = useRef(new Map<string, HTMLDivElement>());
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
      const rect = (node: HTMLElement | null | undefined) => {
        if (!node) return null;
        const r = node.getBoundingClientRect();
        return {
          l: (r.left - box.left) / k,
          t: (r.top - box.top) / k,
          r: (r.right - box.left) / k,
          b: (r.bottom - box.top) / k,
        };
      };
      const stacked = getComputedStyle(el).getPropertyValue("--dlpc-stacked").trim() === "1";
      const next: Wire[] = [];
      const inp = rect(inputRef.current);
      const mod = rect(modelRef.current);
      const rul = rect(rulesRef.current);
      if (!stacked && inp && mod && rul) {
        // An elbow: across, a rounded bend, down or up, a rounded bend, across
        const elbow = (x1: number, y1: number, x2: number, y2: number) => {
          if (Math.abs(y2 - y1) < 2) return `M${x1} ${y1}H${x2}`;
          const mx = (x1 + x2) / 2;
          const dir = y2 > y1 ? 1 : -1;
          const r = Math.min(R, Math.abs(y2 - y1) / 2, Math.abs(x2 - x1) / 2);
          return `M${x1} ${y1}H${mx - r}Q${mx} ${y1} ${mx} ${y1 + dir * r}V${y2 - dir * r}Q${mx} ${y2} ${mx + r} ${y2}H${x2}`;
        };
        const iy = (inp.t + inp.b) / 2;
        const my = (mod.t + mod.b) / 2;
        next.push({
          id: "in",
          d: elbow(inp.r, iy, mod.l, my),
          from: [inp.r, iy],
          to: [mod.l, my],
        });
        const cx = (mod.l + mod.r) / 2;
        next.push({
          id: "rules",
          d: `M${cx} ${mod.b}V${rul.t}`,
          from: [cx, mod.b],
          to: [cx, rul.t],
        });
        const ry = (rul.t + rul.b) / 2;
        const outs = [...actions.map((a) => a.id), "review"];
        let lowest = 0;
        let colL = Infinity;
        let colR = 0;
        outs.forEach((id) => {
          const c = rect(actionRefs.current.get(id));
          if (!c) return;
          const y = (c.t + c.b) / 2;
          lowest = Math.max(lowest, c.b);
          colL = Math.min(colL, c.l);
          colR = Math.max(colR, c.r);
          next.push({
            id: `to-${id}`,
            d: elbow(rul.r, ry, c.l, y),
            from: [rul.r, ry],
            to: [c.l, y],
            dashed: id === "review",
          });
        });
        // Learn: from under the actions back along the floor to the input
        if (lowest) {
          const floor = Math.max(lowest, rul.b, inp.b) + 26;
          const sx = (colL + colR) / 2;
          const ex = (inp.l + inp.r) / 2;
          const r = R;
          next.push({
            id: "learn",
            d: `M${sx} ${lowest}V${floor - r}Q${sx} ${floor} ${sx - r} ${floor}H${ex + r}Q${ex} ${floor} ${ex} ${floor - r}V${inp.b}`,
            from: [sx, lowest],
            to: [ex, inp.b],
            dashed: true,
            mid: [(sx + ex) / 2, floor],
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
    // A card that grows by itself – the arrows sliding open – moves its lines too
    [inputRef.current, modelRef.current, rulesRef.current].forEach((c) => c && ro.observe(c));
    return () => ro.disconnect();
  }, [actions.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const learnWire = wires.find((w) => w.id === "learn");

  // The wire in use carries the light
  const live =
    still || !playing
      ? null
      : shownPhase === "in"
        ? "in"
        : shownPhase === "toRules"
          ? "rules"
          : shownPhase === "route"
            ? `to-${target}`
            : shownPhase === "learn"
              ? "learn"
              : null;

  // Info cards: the model and each action – one open at a time
  const [pop, setPop] = useState<string | null>(null);
  useEffect(() => {
    if (!pop) return;
    const down = (e: PointerEvent) => {
      const el = getEventTarget(e) as Element | null;
      if (el?.closest('[data-slot="decision-loop-pop"], [data-slot="decision-loop-hit"]')) return;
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
  const hit = (id: string, label: string) => ({
    "data-slot": "decision-loop-hit",
    "aria-label": label,
    "aria-expanded": pop === id,
    onClick: (e: ReactMouseEvent) => {
      e.stopPropagation();
      setPop((p) => (p === id ? null : id));
    },
  });
  const choice = event ? actions.find((a) => a.id === event.decision.choice) : undefined;
  const ranked = event
    ? Object.entries(event.decision.scores)
        .map(([id, s]) => {
          const a = actions.find((x) => x.id === id);
          return {
            id,
            s: fix(s),
            label: a?.label ?? id,
            logo: a?.logo,
          };
        })
        .sort((a, b) => b.s - a.s)
        .slice(0, 4)
    : [];
  const score = event ? fix(event.decision.scores[event.decision.choice]) : 0;
  const step = (d: 1 | -1) => {
    if (!n) return;
    setAt((i) => (i + d + n) % n);
    setChecked(0);
    // Paused: the event shows decided and checked, as it would end – playing on starts it from the top
    setPhase(still || !playing ? "route" : "in");
  };

  return (
    <section
      data-slot="decision-loop"
      className={cn(
        "@container relative box-border block w-full font-sans text-[13px] leading-5 text-start text-muted-foreground tabular-nums antialiased [&_svg]:block [&_svg]:flex-none [&_b]:font-medium [&_b]:text-foreground",
        className,
      )}
      aria-label={`${model.name} – decision loop`}
    >
      {!event ? (
        <p className="m-0 py-10 text-center text-muted-foreground">No events yet</p>
      ) : (
        <div
          ref={root}
          data-slot="decision-loop-stage"
          className="relative grid grid-cols-[minmax(0,1.12fr)_minmax(0,1.12fr)_minmax(0,0.86fr)] [grid-template-areas:'input_model_actions'_'input_rules_actions'] items-center gap-x-9 gap-y-7 pb-11 [--dlpc-stacked:0] @max-[760px]:[--dlpc-stacked:1] @max-[760px]:grid-cols-[minmax(0,1fr)] @max-[760px]:[grid-template-areas:'input'_'model'_'rules'_'actions'] @max-[760px]:gap-y-3 @max-[760px]:pb-0"
        >
          <svg
            data-slot="decision-loop-wires"
            className="absolute top-0 left-0 z-0 overflow-visible pointer-events-none @max-[760px]:hidden"
            width={size.w}
            height={size.h}
            viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
            aria-hidden="true"
          >
            {wires.map((w) => (
              <path
                key={w.id}
                d={w.d}
                className="fill-none [stroke:color-mix(in_srgb,var(--info)_26%,transparent)] data-on:[stroke:color-mix(in_srgb,var(--info)_55%,transparent)] data-dashed:[stroke-dasharray:4_4] [stroke-width:1.25] [stroke-linecap:round] [transition:stroke_300ms_ease] motion-reduce:transition-none"
                data-dashed={w.dashed ? "" : undefined}
                data-on={live === w.id ? "" : undefined}
              />
            ))}
            {wires
              .filter((w) => w.id === live)
              .map((w) => (
                <Light key={`${w.id}-${at}`} d={w.d} />
              ))}
          </svg>

          <svg
            data-slot="decision-loop-ports"
            className="absolute top-0 left-0 z-2 overflow-visible pointer-events-none @max-[760px]:hidden"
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
                  data-on={live === w.id ? "" : undefined}
                />
              )),
            )}
          </svg>

          {learnWire?.mid && (
            <span
              data-slot="decision-loop-learn"
              className="absolute z-2 px-1.5 rounded-[5px] text-[11px] font-medium leading-[18px] -translate-x-1/2 -translate-y-1/2 bg-[color-mix(in_srgb,var(--info)_10%,var(--card))] data-on:bg-[color-mix(in_srgb,var(--info)_18%,var(--card))] text-info transition-[background-color] duration-300 motion-reduce:transition-none @max-[760px]:hidden forced-colors:border forced-colors:border-[CanvasText]"
              data-on={live === "learn" ? "" : undefined}
              style={{
                left: learnWire.mid[0],
                top: learnWire.mid[1],
              }}
              aria-hidden="true"
            >
              Learn
            </span>
          )}

          {/* Input card */}
          <div
            ref={inputRef}
            data-slot="decision-loop-input"
            className={cn(cardBase, "[grid-area:input] gap-y-0")}
            data-on={shownPhase === "in" ? "" : undefined}
          >
            {!still && <Wave on={shownPhase === "in"} dir="up" />}
            <div className="flex items-center gap-2.5 min-w-0 pt-1.5 px-1.5 pb-0.5">
              <Swap
                id={shownEvent!.id}
                className="flex-1 min-w-0"
                layerClassName="flex items-center gap-2.5 min-w-0"
              >
                <span className={logoTileBase}>{shownEvent!.source?.logo ?? <Code />}</span>
                <span className="grid flex-1 min-w-0 leading-4 [&>*]:overflow-hidden [&>*]:whitespace-nowrap [&>*]:text-ellipsis [&>span]:text-[12px] [&>span]:text-muted-foreground">
                  <b dir="auto" title={shownEvent!.source?.name}>
                    {shownEvent!.source?.name ?? "Event"}
                  </b>
                  <span>Input</span>
                </span>
              </Swap>
              <ControlButton
                type="button"
                className={cn(iconBtnBase, "relative z-2")}
                aria-label={playing ? "Pause" : "Play"}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing && !still ? <Pause /> : <Play />}
              </ControlButton>
            </div>
            <div className="mt-2 min-h-[132px] px-3 py-2.5 rounded-md bg-muted/50 shadow-[inset_0_0_0_0.5px_var(--border)]">
              <Swap
                id={shownEvent!.id}
                layerClassName="grid grid-cols-[minmax(0,1fr)] content-start gap-2"
              >
                <p
                  className="m-0 overflow-hidden text-[12px] leading-[18px] font-medium whitespace-nowrap text-ellipsis text-foreground"
                  dir="auto"
                  title={shownEvent!.title}
                >
                  {shownEvent!.title}
                </p>
                {shownEvent!.text && (
                  <p
                    className="m-0 line-clamp-3 wrap-anywhere text-[12px] leading-[18px] text-muted-foreground"
                    dir="auto"
                  >
                    {shownEvent!.text}
                  </p>
                )}
                {shownEvent!.fields && shownEvent!.fields.length > 0 && (
                  <ul className="flex flex-wrap gap-1 m-0 p-0 list-none">
                    {shownEvent!.fields.slice(0, 6).map((f, i) => {
                      const tone = CHIP_TONES[i % CHIP_TONES.length];
                      return (
                        <li
                          key={`${f.label}-${i}`}
                          title={`${f.label}: ${f.value}`}
                          data-tone={tone}
                          className="max-w-full overflow-hidden px-1.5 rounded-[5px] bg-[color-mix(in_srgb,var(--tone)_11%,var(--card))] dark:bg-[color-mix(in_srgb,var(--tone)_16%,var(--card))] text-[color-mix(in_srgb,var(--tone)_75%,#000)] dark:text-[color-mix(in_srgb,var(--tone)_70%,#fff)] text-[11px] font-medium leading-[18px] whitespace-nowrap text-ellipsis [&>span]:font-normal [&>span]:opacity-70"
                          style={{ "--tone": CHIP_TONE_VAR[tone] } as CSSProperties}
                        >
                          <span>{f.label}</span> {String(f.value)}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Swap>
            </div>
            {n > 1 && (
              // Paused: the arrows slide open under the card instead of popping in
              <div
                className="grid grid-rows-[0fr] mt-0 opacity-0 data-open:grid-rows-[1fr] data-open:mt-1 data-open:opacity-100 [transition:grid-template-rows_320ms_cubic-bezier(0.32,0.72,0.24,1),margin-top_320ms_cubic-bezier(0.32,0.72,0.24,1),opacity_200ms_ease] data-open:[transition:grid-template-rows_320ms_cubic-bezier(0.32,0.72,0.24,1),margin-top_320ms_cubic-bezier(0.32,0.72,0.24,1),opacity_260ms_ease_80ms] motion-reduce:transition-none"
                data-open={settled ? "" : undefined}
                inert={!settled}
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="flex items-center justify-center gap-2 pt-1 pb-1.5 text-[12px] text-muted-foreground">
                    <ControlButton
                      type="button"
                      className={iconBtnBase}
                      aria-label="Previous event"
                      onClick={() => step(-1)}
                    >
                      <ChevronLeft />
                    </ControlButton>
                    <span>
                      {Math.min(at, n - 1) + 1} / {n}
                    </span>
                    <ControlButton
                      type="button"
                      className={iconBtnBase}
                      aria-label="Next event"
                      onClick={() => step(1)}
                    >
                      <ChevronRight />
                    </ControlButton>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Model card */}
          <div
            ref={modelRef}
            data-slot="decision-loop-model"
            className={cn(cardBase, "[grid-area:model]")}
            data-on={shownPhase === "model" ? "" : undefined}
            data-open={pop === "model" ? "" : undefined}
          >
            {!still && <Wave on={shownPhase === "model"} />}
            {model.details && model.details.length > 0 && (
              <ControlButton
                type="button"
                className="absolute inset-0 z-1 m-0 p-0 border-0 rounded-[inherit] bg-transparent cursor-pointer [-webkit-tap-highlight-color:transparent]"
                title={model.name}
                {...hit("model", `${model.name} – details`)}
              />
            )}
            <div className="flex items-center gap-2.5 min-w-0 pt-1.5 px-1.5 pb-0.5">
              <span className={logoTileBase}>
                <Mark id={model.id} busy={shownPhase === "model"} />
              </span>
              <span className="grid flex-1 min-w-0 leading-4 [&>*]:overflow-hidden [&>*]:whitespace-nowrap [&>*]:text-ellipsis [&>span]:text-[12px] [&>span]:text-muted-foreground">
                <b dir="auto">{model.name}</b>
                <span>{model.subtitle ?? "Model"}</span>
              </span>
              <span
                className="flex-none px-1.5 rounded-[5px] bg-muted text-muted-foreground text-[11px] font-medium leading-[18px]"
                title="Right of the decisions whose outcome is known"
              >
                {hits.known ? `${pct(hits.right / hits.known)} right` : "Typed output"}
              </span>
            </div>
            <div
              className="flex items-center gap-2 min-w-0 px-3 py-2 rounded-md bg-muted/50 shadow-[inset_0_0_0_0.5px_var(--border)]"
              data-shown={decided ? "" : undefined}
            >
              <span className="flex-none text-[11px] text-muted-foreground">Choice</span>
              <b
                className={cn(
                  "flex-1 min-w-0 overflow-hidden text-[12px] leading-[18px] whitespace-nowrap text-ellipsis",
                  !decided && "!font-normal !text-muted-foreground",
                )}
                dir="auto"
              >
                {decided ? (choice?.label ?? event.decision.choice) : "Deciding…"}
              </b>
              <span
                className={cn(
                  "flex-none px-[5px] rounded-[5px] text-[11px] font-medium leading-[18px]",
                  decided && score < t ? "bg-warning-soft text-warning" : "bg-info-soft text-info",
                )}
                data-low={decided && score < t ? "" : undefined}
              >
                {decided ? score.toFixed(2) : "–"}
              </span>
            </div>
            <ul className="grid gap-1 m-0 pt-0.5 px-1.5 pb-1 list-none" aria-label="Scores">
              {ranked.map((r) => {
                const isTop = r.id === event.decision.choice;
                return (
                  <li
                    key={r.id}
                    data-top={isTop ? "" : undefined}
                    className="grid grid-cols-[minmax(0,96px)_minmax(0,1fr)_32px] items-center gap-2 h-[18px] text-[12px]"
                  >
                    <span
                      className={cn(
                        "flex items-center gap-1.5 min-w-0 [&>span:last-child]:min-w-0 [&>span:last-child]:overflow-hidden [&>span:last-child]:whitespace-nowrap [&>span:last-child]:text-ellipsis",
                        isTop ? "text-foreground" : "text-muted-foreground",
                      )}
                      dir="auto"
                    >
                      <span
                        className={cn(
                          "grid flex-none place-items-center size-3.5 [&>svg]:size-[13px]",
                          !isTop && "opacity-55 grayscale-40",
                        )}
                        aria-hidden="true"
                      >
                        {r.logo ?? <Code />}
                      </span>
                      <span>{r.label}</span>
                    </span>
                    <span className="h-1 overflow-hidden rounded-[2px] bg-muted">
                      <i
                        className={cn(
                          "block h-full rounded-[inherit] transition-[width] duration-700 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                          isTop ? "bg-info" : "bg-muted-foreground/40",
                        )}
                        style={{
                          width: showBars ? `${r.s * 100}%` : "0%",
                        }}
                      />
                    </span>
                    <span className="text-end text-muted-foreground">
                      {showBars ? r.s.toFixed(2) : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
            {pop === "model" && model.details && model.details.length > 0 && (
              <div
                data-slot="decision-loop-pop"
                className={popBase}
                role="dialog"
                aria-label={`${model.name} details`}
              >
                <dl className={factsBase}>
                  {model.details.map((d) => (
                    <div key={d.label}>
                      <dt>
                        {d.icon && (
                          <span className="grid flex-none place-items-center size-3.5 text-muted-foreground [&>svg]:size-[13px]">
                            {d.icon}
                          </span>
                        )}
                        {d.label}
                      </dt>
                      <dd>{d.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          {/* Rules card */}
          <div
            ref={rulesRef}
            data-slot="decision-loop-rules"
            className={cn(cardBase, "[grid-area:rules]")}
            data-on={shownPhase === "rules" ? "" : undefined}
          >
            {!still && <Wave on={shownPhase === "rules"} dir="y" />}
            <div className="flex items-center gap-2.5 min-w-0 pt-1.5 px-1.5 pb-0.5">
              <span className={logoTileBase}>
                <Code />
              </span>
              <span className="grid flex-1 min-w-0 leading-4 [&>*]:overflow-hidden [&>*]:whitespace-nowrap [&>*]:text-ellipsis [&>span]:text-[12px] [&>span]:text-muted-foreground">
                <b>Rules</b>
                <span>Code, before anything happens</span>
              </span>
            </div>
            <ol className="grid m-0 p-0 rounded-md list-none bg-muted/50 shadow-[inset_0_0_0_0.5px_var(--border)]">
              {allRules.map((r, i) => {
                const st = ruleState(i);
                const p = parts(r.code);
                return (
                  <li
                    key={r.id}
                    data-state={st}
                    title={r.why}
                    className={cn(
                      "relative min-w-0 transition-opacity duration-200 motion-reduce:transition-none",
                      st === "skip" && "opacity-40",
                    )}
                  >
                    {i > 0 && (
                      <span className="relative block h-0" aria-hidden="true">
                        <span className="hidden">and</span>
                      </span>
                    )}
                    <span
                      className={cn(
                        "flex items-center gap-[5px] min-w-0 h-[34px] px-2 rounded-md transition-[background-color] duration-[240ms] motion-reduce:transition-none",
                        st === "fail" && "bg-destructive-soft/60",
                      )}
                    >
                      <span
                        className={cn(
                          "flex-none h-[18px] px-[5px] rounded-[5px] text-[10px] font-medium leading-[18px] tracking-[0.4px] uppercase",
                          i
                            ? "bg-warning-soft text-warning"
                            : "bg-[color-mix(in_srgb,var(--ui-pink)_12%,transparent)] text-[color-mix(in_srgb,var(--ui-pink)_80%,#000)] dark:text-[var(--ui-pink)]",
                        )}
                        data-kw={i ? "and" : "if"}
                      >
                        {i ? "And" : "If"}
                      </span>
                      {p ? (
                        <>
                          <code
                            className="min-w-0 overflow-hidden px-1.5 rounded-[5px] bg-muted/60 shadow-[inset_0_0_0_0.5px_var(--border)] font-mono text-[11px] leading-5 whitespace-nowrap text-ellipsis text-foreground"
                            dir="ltr"
                          >
                            {p.field}
                          </code>
                          <span className="flex-none text-[11px] font-medium text-success">
                            {p.op}
                          </span>
                          {r.id === "__score" ? (
                            <span
                              className="inline-flex flex-none items-center h-5 rounded-[5px] bg-info-soft text-info"
                              role="group"
                              aria-label="Acts alone above"
                            >
                              <ControlButton
                                type="button"
                                className="grid place-items-center w-4 h-5 p-0 border-0 rounded-[5px] bg-transparent text-inherit cursor-pointer opacity-70 transition-[opacity,background-color] duration-150 motion-reduce:transition-none hover:not-aria-disabled:opacity-100 hover:not-aria-disabled:bg-info/12 aria-disabled:cursor-default aria-disabled:opacity-30 [&>svg]:size-[11px]"
                                aria-label="Lower the threshold"
                                aria-disabled={t <= MIN_T || undefined}
                                onClick={() => t > MIN_T && setT(t - 0.05)}
                              >
                                <ChevronLeft />
                              </ControlButton>
                              <code
                                className="px-px font-mono text-[11px] leading-5"
                                dir="ltr"
                                aria-live="polite"
                              >
                                {t.toFixed(2)}
                              </code>
                              <ControlButton
                                type="button"
                                className="grid place-items-center w-4 h-5 p-0 border-0 rounded-[5px] bg-transparent text-inherit cursor-pointer opacity-70 transition-[opacity,background-color] duration-150 motion-reduce:transition-none hover:not-aria-disabled:opacity-100 hover:not-aria-disabled:bg-info/12 aria-disabled:cursor-default aria-disabled:opacity-30 [&>svg]:size-[11px]"
                                aria-label="Raise the threshold"
                                aria-disabled={t >= MAX_T || undefined}
                                onClick={() => t < MAX_T && setT(t + 0.05)}
                              >
                                <ChevronRight />
                              </ControlButton>
                            </span>
                          ) : (
                            <code
                              className="flex-none min-w-0 overflow-hidden px-1.5 rounded-[5px] bg-muted/60 shadow-[inset_0_0_0_0.5px_var(--border)] font-mono text-[11px] leading-5 whitespace-nowrap text-ellipsis text-foreground"
                              data-value=""
                              dir="ltr"
                            >
                              {p.value}
                            </code>
                          )}
                        </>
                      ) : (
                        <code
                          className="min-w-0 overflow-hidden px-1.5 rounded-[5px] bg-muted/60 shadow-[inset_0_0_0_0.5px_var(--border)] font-mono text-[11px] leading-5 whitespace-nowrap text-ellipsis text-foreground"
                          dir="ltr"
                        >
                          {r.code}
                        </code>
                      )}
                      <span
                        className={cn(
                          "grid flex-none place-items-center size-3 ml-auto",
                          st === "ok"
                            ? "text-success"
                            : st === "fail"
                              ? "text-destructive"
                              : "text-muted-foreground/50",
                        )}
                        role="img"
                        aria-label={
                          st === "ok"
                            ? "holds"
                            : st === "fail"
                              ? "fails"
                              : st === "skip"
                                ? "not checked"
                                : "waiting"
                        }
                      >
                        {st === "ok" ? (
                          <Check className="motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both" />
                        ) : st === "fail" ? (
                          <Cross className="motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both" />
                        ) : st === "wait" ? (
                          <span className="size-[11px] rounded-full border-[1.5px] border-info/25 border-t-info motion-safe:animate-spin motion-safe:[animation-duration:800ms]" />
                        ) : (
                          <i className="size-1 rounded-full bg-current" />
                        )}
                      </span>
                    </span>
                  </li>
                );
              })}
              <li
                className="flex items-center gap-[5px] min-w-0 h-[34px] px-2 text-[11px] text-muted-foreground"
                data-to={target === "review" ? "review" : "auto"}
                data-shown={routed ? "" : undefined}
              >
                <span
                  className={cn(
                    "flex-none h-[18px] px-[5px] rounded-[5px] text-[10px] font-medium leading-[18px] tracking-[0.4px] uppercase",
                    routed && target === "review"
                      ? "bg-muted text-muted-foreground"
                      : "bg-success-soft text-success",
                  )}
                  data-kw="then"
                >
                  Then
                </span>
                <span
                  className={cn(
                    "flex-none whitespace-nowrap",
                    routed && (target === "review" ? "text-muted-foreground" : "text-foreground"),
                  )}
                >
                  Act alone
                </span>
                <span
                  className={cn(
                    "flex-none ml-1.5 h-[18px] px-[5px] rounded-[5px] text-[10px] font-medium leading-[18px] tracking-[0.4px] uppercase",
                    routed && target === "review"
                      ? "bg-warning-soft text-warning"
                      : "bg-muted text-muted-foreground",
                  )}
                  data-kw="else"
                >
                  Else
                </span>
                <span
                  className={cn(
                    "flex-[0_1_auto] min-w-0 overflow-hidden whitespace-nowrap text-ellipsis",
                    routed && target === "review" ? "text-foreground" : "text-muted-foreground",
                  )}
                  data-else=""
                >
                  Ask a person
                </span>
              </li>
            </ol>
          </div>

          {/* Actions column */}
          <ul
            data-slot="decision-loop-actions"
            className="[grid-area:actions] grid gap-2.5 m-0 p-0 list-none @max-[760px]:grid-cols-2 @max-[420px]:grid-cols-1"
          >
            {[
              ...actions,
              {
                id: "review",
                label: review.label,
                via: review.via,
                logo: undefined,
                count: review.count,
              } as LoopAction,
            ].map((a) => {
              const isReview = a.id === "review";
              const on = routed && target === a.id;
              const l = last[a.id];
              return (
                <li key={a.id}>
                  <div
                    ref={(node) => {
                      if (node) actionRefs.current.set(a.id, node);
                      else actionRefs.current.delete(a.id);
                    }}
                    data-slot="decision-loop-action"
                    className={cn(cardBase, isReview && "mt-1.5 @max-[760px]:mt-0")}
                    data-review={isReview ? "" : undefined}
                    data-on={on ? "" : undefined}
                    data-open={pop === a.id ? "" : undefined}
                  >
                    {!still && <Wave on={on} />}
                    <ControlButton
                      type="button"
                      className="absolute inset-0 z-1 m-0 p-0 border-0 rounded-[inherit] bg-transparent cursor-pointer [-webkit-tap-highlight-color:transparent]"
                      title={[a.label, a.via].filter(Boolean).join(" · ")}
                      {...hit(a.id, `${a.label} – last decision`)}
                    />
                    <div className="flex items-center gap-2.5 min-w-0 py-1 px-1.5">
                      <span className={logoTileBase}>
                        {isReview ? <Mark id="person" person /> : (a.logo ?? <Code />)}
                      </span>
                      <span className="grid flex-1 min-w-0 leading-4 [&>*]:overflow-hidden [&>*]:whitespace-nowrap [&>*]:text-ellipsis [&>span]:text-[12px] [&>span]:text-muted-foreground">
                        <b dir="auto">{a.label}</b>
                        <span dir="auto">
                          {a.via ?? (isReview ? "When a rule fails" : "Action")}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "flex-none min-w-[22px] px-[5px] rounded-[5px] text-[11px] font-medium leading-[18px] text-center motion-safe:animate-in motion-safe:zoom-in-95 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)]",
                          on
                            ? isReview
                              ? "bg-warning-soft text-warning"
                              : "bg-info-soft text-info"
                            : "bg-muted text-muted-foreground",
                        )}
                        key={counts[a.id]}
                      >
                        {count(counts[a.id] ?? 0)}
                      </span>
                    </div>
                    {pop === a.id && (
                      <div
                        data-slot="decision-loop-pop"
                        className={cn(popBase, "right-0 left-auto")}
                        role="dialog"
                        aria-label={`${a.label}, last decision`}
                      >
                        {l ? (
                          <dl className={factsBase}>
                            <div>
                              <dt>
                                <span className="grid flex-none place-items-center size-3.5 text-muted-foreground [&>svg]:size-[13px]">
                                  <MessageIcon />
                                </span>
                                Last
                              </dt>
                              <dd dir="auto">{l.title}</dd>
                            </div>
                            <div>
                              <dt>
                                <span className="grid flex-none place-items-center size-3.5 text-muted-foreground [&>svg]:size-[13px]">
                                  <GaugeIcon />
                                </span>
                                Score
                              </dt>
                              <dd>{l.score.toFixed(2)}</dd>
                            </div>
                            <div>
                              <dt>
                                <span className="grid flex-none place-items-center size-3.5 text-muted-foreground [&>svg]:size-[13px]">
                                  <OutcomeIcon wrong={l.outcome === "wrong"} />
                                </span>
                                Outcome
                              </dt>
                              <dd>
                                {l.outcome === "right"
                                  ? "Right"
                                  : l.outcome === "wrong"
                                    ? "Wrong"
                                    : "Not known yet"}
                              </dd>
                            </div>
                          </dl>
                        ) : (
                          <p className="m-0 p-0.5 text-[12px] text-muted-foreground">
                            Nothing went here yet
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <p
            className="absolute size-px overflow-hidden [clip-path:inset(50%)] whitespace-nowrap m-0"
            aria-live="polite"
          >
            {shownPhase === "learn" || still
              ? `${event.title}: ${choice?.label ?? event.decision.choice} at ${score.toFixed(2)} → ${target === "review" ? review.label : (choice?.label ?? target)}`
              : ""}
          </p>
        </div>
      )}
    </section>
  );
}

export default DecisionLoop;
