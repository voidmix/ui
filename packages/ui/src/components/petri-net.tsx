"use client";

import { isSupportedColor as okColor } from "../internal/values";
import { cva } from "class-variance-authority";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { getEventTarget } from "../lib/dom";
import { scrollOverflowWithKeys } from "../lib/scroll-overflow";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { usePetriRun } from "./internal/use-petri-run";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Petri Net – agents working in parallel and waiting on each other, in a single self-contained file.
 *   · places hold tokens – the work that is ready; transitions are the steps an agent (or a person) does
 *   · a transition can fire only when every place before it holds a token: it takes one from each, its agent works,
 *     and it puts one into every place after it – so forks run in parallel and joins wait for all their inputs
 *   · places are white circles with a hairline edge; steps are cards – who does it on a tinted tile, the step,
 *     which of its inputs hold a token and its state
 *   · a step that can fire gets a blue state, the one working shimmers with its agent's mark twinkling, a person's step
 *     waits with an amber light and their photo; a light runs along the arcs it uses
 *   · click (or Enter on) a step for its card: who does it, what it needs and what it gives – and Fire or Approve
 *   · it can play a run by itself (run), with Pause and Reset in the head
 */

export type PetriPlace = {
  id: string;
  label: string;
  /** Grid column and row – columns run left to right, rows top to bottom; halves are fine (1.5) */
  col: number;
  row: number;
  /** Tokens at the start */
  tokens?: number;
  /** end draws the final place with a check once it holds a token */
  kind?: "end";
};

export type PetriTransition = {
  id: string;
  label: string;
  col: number;
  row: number;
  /** Places it takes a token from – all of them must hold one */
  inputs: string[];
  /** Places it puts a token into */
  outputs: string[];
  /** The agent that does it – id draws its pixel mark */
  agent?: {
    id: string;
    name: string;
    color?: string;
  };
  /** A person instead – the step waits for them (amber) until they approve */
  person?: {
    name: string;
    photo?: string;
  };
};

export type PetriNetProps = {
  name: string;
  places: PetriPlace[];
  transitions: PetriTransition[];
  /**
   * A run to play by itself – transition ids in order; an array of ids fires them together. It waits until each one can
   * fire, and a person's step waits a little longer, as if they were deciding. Without it, nothing fires on its own
   */
  run?: (string | string[])[];
  /** Start the run over when it is done – default true */
  loop?: boolean;
  /** Milliseconds an arc takes to fill – default 650; the agent works twice as long */
  pace?: number;
  /** Called whenever a transition fires */
  onFire?: (transitionId: string) => void;
  className?: string;
};

type Arc = {
  key: string;
  t: string;
  place: string;
  dir: "in" | "out";
  d: string;
  end: [number, number];
};

type StepState = "ready" | "wait" | "work" | "moving" | "done" | "idle";

/* ---------- Marks and icons ---------- */

const stepStateTextVariants = cva(
  "ms-auto inline-flex flex-none items-center gap-1 text-[12px] leading-4",
  {
    variants: {
      state: {
        ready: "text-info",
        moving: "text-info",
        work: "text-info",
        wait: "text-warning",
        done: "text-success",
        idle: "text-muted-foreground",
      },
    },
    defaultVariants: {
      state: "idle",
    },
  },
);

const tagVariants = cva(
  "h-5 flex-none rounded-[5px] px-[7px] text-[11.5px] leading-5 font-medium whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      state: {
        ready: "bg-info-soft text-info",
        work: "bg-info-soft text-info",
        moving: "bg-info-soft text-info",
        wait: "bg-warning-soft text-warning",
        done: "bg-success-soft text-success",
        idle: "bg-muted text-muted-foreground",
      },
    },
    defaultVariants: {
      state: "idle",
    },
  },
);

function Mark({ id, busy, color }: { id: string; busy?: boolean; color?: string }) {
  return (
    <span
      data-slot="petri-net-mark"
      className="grid size-4 flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]"
      data-busy={busy ? "" : undefined}
      style={color ? ({ "--pnc-mark": color } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id || "agent").map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-[var(--pnc-mark,var(--info))]",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
            busy && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
}

function Face({
  name,
  photo,
  size = "sm",
  waiting,
}: {
  name: string;
  photo?: string;
  size?: "sm" | "md";
  waiting?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const letter = Array.from(String(name || "?").trim())[0]?.toUpperCase() || "?";
  return (
    <span
      data-slot="petri-net-face"
      className={cn(
        "grid flex-none place-items-center overflow-hidden rounded-full bg-muted text-[10px] font-semibold text-muted-foreground",
        size === "md" ? "size-7" : "size-[22px]",
        waiting &&
          "ring-[1.5px] ring-warning ring-offset-[1.5px] ring-offset-card motion-safe:animate-[pulse-soft_1.4s_ease-in-out_infinite]",
      )}
      aria-hidden="true"
    >
      {photo && !failed ? (
        <img
          src={photo}
          alt=""
          className="block size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        letter
      )}
    </span>
  );
}

/* Play, pause, reset and check – Hugeicons Free (MIT, © Hugeicons, hugeicons.com) */
const PlayIcon = () => (
  <svg
    className="block flex-none"
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M18.89 12.85c-.35 1.34-2.02 2.29-5.36 4.19-3.23 1.83-4.84 2.75-6.14 2.38a3.2 3.2 0 0 1-1.42-.83C5 17.6 5 15.73 5 12s0-5.6.97-6.59c.4-.4.89-.69 1.42-.84 1.3-.36 2.91.56 6.14 2.39 3.34 1.9 5.01 2.85 5.36 4.19.15.55.15 1.14 0 1.7Z" />
  </svg>
);

const PauseIcon = () => (
  <svg
    className="block flex-none"
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <rect x="5" y="4" width="5" height="16" rx="1.8" />
    <rect x="14" y="4" width="5" height="16" rx="1.8" />
  </svg>
);

const ResetIcon = () => (
  <svg
    className="block flex-none"
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M20 12a8 8 0 1 1-2.34-5.66L20 8.5" />
    <path d="M20 4v4.5h-4.5" />
  </svg>
);

/**
 * A light running along an arc while its step is active: stacked dashes of growing length share one
 * head, so it's full at the front and fades to nothing behind; it loops until the step moves on
 */
const RUN_EASE = [0.45, 0, 0.25, 1] as const;

/** When (0–1 of the loop) the eased light's head reaches a point of the line – so the arrowhead lights up right then */
function arrival(at: number) {
  const [x1, y1, x2, y2] = RUN_EASE;
  const bez = (t: number, a: number, b: number) =>
    3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let best = 0;
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    if (bez(t, y1, y2) >= at) {
      best = bez(t, x1, x2);
      break;
    }
  }
  return best;
}

function RunLight({ d, ms, tip }: { d: string; ms: number; tip: [number, number] }) {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    const g = ref.current;
    if (!g || reduced()) return;
    const duration = Math.max(500, ms);
    const runs = [...g.querySelectorAll<SVGPathElement>("path[data-dash]")].map((el, k, all) => {
      const l = (0.22 * (all.length - k)) / all.length;
      el.style.strokeDasharray = `${l} 3`;
      return el.animate([{ strokeDashoffset: l }, { strokeDashoffset: l - 1.15 }], {
        duration,
        easing: `cubic-bezier(${RUN_EASE.join(", ")})`,
        iterations: Infinity,
      });
    });
    // The arrowhead takes the light's color the moment its head arrives, then lets it go
    const head = g.querySelector<SVGPathElement>("path[data-tip]");
    const at = arrival(1 / 1.15);
    if (head)
      runs.push(
        head.animate(
          [
            { opacity: 0, offset: 0 },
            { opacity: 0, offset: Math.max(0, at - 0.05) },
            { opacity: 1, offset: at },
            { opacity: 1, offset: Math.min(0.97, at + 0.08) },
            { opacity: 0, offset: Math.min(0.99, at + 0.26) },
            { opacity: 0, offset: 1 },
          ],
          {
            duration,
            iterations: Infinity,
          },
        ),
      );
    return () => runs.forEach((r) => r.cancel());
  }, [d, ms]);
  const [x, y] = tip;
  return (
    <g
      ref={ref}
      data-slot="petri-net-run-light"
      className="[filter:drop-shadow(0_0_2px_color-mix(in_srgb,var(--info)_55%,transparent))] motion-reduce:hidden"
    >
      {[0, 1, 2, 3].map((k) => (
        <path
          key={k}
          data-dash=""
          d={d}
          pathLength={1}
          className="fill-none stroke-info [stroke-width:2] [stroke-linecap:round] [stroke-opacity:0.26]"
          style={{ strokeDasharray: "0 3" }}
        />
      ))}
      <path
        data-tip=""
        d={`M${x} ${y - 2.4}L${x + 4.9} ${y}L${x} ${y + 2.4}Z`}
        className="fill-info stroke-none"
        style={{ opacity: 0 }}
      />
    </g>
  );
}

/** Tokens in play – three pixels; steps fired – a check in a circle */
const TokensIcon = () => (
  <svg
    className="block flex-none text-muted-foreground"
    width="13"
    height="13"
    viewBox="0 0 16 16"
    fill="currentColor"
    aria-hidden="true"
  >
    <rect x="2.5" y="8.5" width="4.5" height="4.5" rx="1.1" />
    <rect x="9" y="8.5" width="4.5" height="4.5" rx="1.1" />
    <rect x="5.75" y="2.75" width="4.5" height="4.5" rx="1.1" />
  </svg>
);

const FiredIcon = () => (
  <svg
    className="block flex-none text-muted-foreground"
    width="13"
    height="13"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="8" cy="8" r="6.25" />
    <path d="M5.4 8.2l1.8 1.8 3.4-3.6" />
  </svg>
);

/** A thin ring that closes as the inputs hold their tokens */
function Progress({ value }: { value: number }) {
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const c = 2 * Math.PI * 4.5;
  return (
    <svg className="block flex-none" width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
      <circle
        cx="5.5"
        cy="5.5"
        r="4.5"
        className="fill-none stroke-foreground/20 [stroke-width:1.2]"
      />
      {v > 0 ? (
        <circle
          cx="5.5"
          cy="5.5"
          r="4.5"
          className="origin-[5.5px_5.5px] -rotate-90 fill-none stroke-muted-foreground [stroke-width:1.2] [stroke-linecap:round] transition-[stroke-dasharray] duration-400 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
          style={{ strokeDasharray: `${v * c} ${c}` }}
        />
      ) : null}
    </svg>
  );
}

const Tick = ({ size = 10, className }: { size?: number; className?: string }) => (
  <svg
    className={cn("block flex-none", className)}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 13l4 4L19 7" />
  </svg>
);

/* ---------- Geometry ---------- */

/** Grid spacing and node sizes – px in the net's own space; the net is zoomed to fit its card */
const G = {
  col: 132,
  row: 118,
  padX: 48,
  padY: 64,
  place: 28,
  step: [172, 94] as const,
};

const CORNER = 8;
/** The arrowhead's length – the line stops where the triangle begins, so no line shows under it or past it */
const TIP = 6;

const fin = (n: unknown, d = 0) => (typeof n === "number" && Number.isFinite(n) ? n : d);

/** An arc that runs across, up or down in the middle, across again – rounded corners */
function arc(x1: number, y1: number, x2: number, y2: number) {
  const dy = y2 - y1;
  if (Math.abs(dy) < 1) return `M${x1} ${y1}H${x2}`;
  const mx = Math.round((x1 + x2) / 2);
  const r = Math.max(0, Math.min(CORNER, Math.abs(dy) / 2, Math.abs(mx - x1), Math.abs(x2 - mx)));
  const s = Math.sign(dy);
  const dir = x2 >= x1 ? 1 : -1;
  return `M${x1} ${y1}H${mx - dir * r}Q${mx} ${y1} ${mx} ${y1 + s * r}V${y2 - s * r}Q${mx} ${y2} ${mx + dir * r} ${y2}H${x2}`;
}

const STATE_TEXT: Record<StepState, string> = {
  ready: "Can fire",
  wait: "Waiting for you",
  work: "Working",
  moving: "Firing",
  done: "Fired",
  idle: "Needs inputs",
};

const SHORT: Record<StepState, string> = {
  ready: "Ready",
  wait: "Waiting",
  work: "Working",
  moving: "Starting",
  done: "Done",
  idle: "",
};

/* ---------- The net ---------- */

export function PetriNet({
  name,
  places: rawPlaces,
  transitions: rawTransitions,
  run,
  loop = true,
  pace = 650,
  onFire,
  className,
}: PetriNetProps) {
  const uniq = <T extends { id: string }>(list: T[] | undefined) => {
    const seen = new Set<string>();
    return (Array.isArray(list) ? list : []).filter(
      (x) => x && typeof x.id === "string" && !seen.has(x.id) && !!seen.add(x.id),
    );
  };
  const places = uniq(rawPlaces);
  const placeIds = new Set(places.map((p) => p.id));
  // Arcs to places that don't exist are left out
  const transitions = uniq(rawTransitions).map((t) => ({
    ...t,
    inputs: (Array.isArray(t.inputs) ? t.inputs : []).filter((id) => placeIds.has(id)),
    outputs: (Array.isArray(t.outputs) ? t.outputs : []).filter((id) => placeIds.has(id)),
  }));
  const ms = Number.isFinite(pace) ? Math.min(3000, Math.max(200, pace)) : 650;
  const px = (col: number) => G.padX + Math.max(0, fin(col)) * G.col;
  const py = (row: number) => G.padY + Math.max(0, fin(row)) * G.row;

  const {
    marking,
    phase,
    fired,
    rang,
    last,
    playing,
    setPlaying,
    waiting,
    busy,
    fire,
    reset,
    enabled,
  } = usePetriRun({ places, transitions, run, loop, onFire, ms });

  const stage = useRef<HTMLDivElement>(null);
  const stepW = () => G.step[0];

  // Layout: arcs from every place to its steps and on to the next places, meeting the shapes' edges
  const byPlace = new Map(places.map((p) => [p.id, p]));
  const gap = 5;
  const arcs: Arc[] = transitions.flatMap((t) => [
    ...t.inputs.map((pid) => {
      const p = byPlace.get(pid)!;
      return {
        key: `${pid}>${t.id}`,
        t: t.id,
        place: pid,
        dir: "in" as const,
        d: arc(
          px(p.col) + G.place / 2 + gap,
          py(p.row),
          px(t.col) - stepW() / 2 - gap - TIP,
          py(t.row),
        ),
        end: [px(t.col) - stepW() / 2 - gap - TIP, py(t.row)] as [number, number],
      };
    }),
    ...t.outputs.map((pid) => {
      const p = byPlace.get(pid)!;
      return {
        key: `${t.id}>${pid}`,
        t: t.id,
        place: pid,
        dir: "out" as const,
        d: arc(
          px(t.col) + stepW() / 2 + gap,
          py(t.row),
          px(p.col) - G.place / 2 - gap - TIP,
          py(p.row),
        ),
        end: [px(p.col) - G.place / 2 - gap - TIP, py(p.row)] as [number, number],
      };
    }),
  ]);
  const maxCol = Math.max(
    1,
    ...places.map((p) => Math.max(0, fin(p.col))),
    ...transitions.map((t) => Math.max(0, fin(t.col))),
  );
  const maxRow = Math.max(
    0,
    ...places.map((p) => Math.max(0, fin(p.row))),
    ...transitions.map((t) => Math.max(0, fin(t.row))),
  );
  const W = G.padX * 2 + maxCol * G.col;
  const H = G.padY * 2 + maxRow * G.row;

  // The net is drawn at its own size and zoomed to fit its card – never larger, never below 62%, then it scrolls
  const frame = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const f = frame.current;
    if (!f) return;
    const fit = () => setZoom(Math.max(0.62, Math.min(1, (f.clientWidth - 2) / W)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(f);
    return () => ro.disconnect();
  }, [W]);

  // A step's card – on click or Enter only
  const [open, setOpen] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);
  const popId = `petri-net-pop-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [popAt, setPopAt] = useState({ top: 0, left: 0 });
  const popRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const host = root.current;
    const node = stage.current?.querySelector<HTMLElement>(`[data-step="${CSS.escape(open)}"]`);
    if (!host || !node) return;
    const h = host.getBoundingClientRect();
    const k = host.offsetWidth ? h.width / host.offsetWidth : 1;
    const r = node.getBoundingClientRect();
    const width = Math.min(280, host.offsetWidth - 16);
    const cx = (r.left + r.width / 2 - h.left) / k;
    // Below the step – or above it when it would run past the component's bottom, so a parent's edge never cuts it
    const popH = popRef.current?.offsetHeight ?? 0;
    const below = (r.bottom - h.top) / k + 10;
    const above = (r.top - h.top) / k - 10 - popH;
    const top = popH && below + popH > host.offsetHeight - 6 && above >= 6 ? above : below;
    setPopAt({
      top,
      left: Math.max(8, Math.min(host.offsetWidth - width - 8, cx - width / 2)),
    });
  }, [open, zoom]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const el = getEventTarget(e) as Element | null;
      if (el?.closest?.('[data-slot="petri-net-step"], [data-slot="petri-net-popover"]')) return;
      setOpen(null);
    };
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const tokens =
    Object.values(marking).reduce((a, b) => a + b, 0) + Object.values(phase).filter(Boolean).length;
  const firedCount = transitions.filter((t) => fired[t.id]).length;
  const working = Object.entries(phase)
    .filter(([, p]) => p === "work")
    .map(([id]) => id);
  const card = open ? transitions.find((t) => t.id === open) : undefined;

  const stateOf = (t: (typeof transitions)[number]): StepState =>
    phase[t.id] === "work"
      ? "work"
      : phase[t.id]
        ? "moving"
        : waiting === t.id
          ? "wait"
          : enabled(t, marking)
            ? t.person
              ? "wait"
              : "ready"
            : fired[t.id]
              ? "done"
              : "idle";

  // Which arcs fill in blue right now: a step's inputs while it takes its tokens and works, its outputs while it gives
  const flowing = (a: Arc) => {
    const p = phase[a.t];
    return a.dir === "in" ? !!p : p === "out";
  };

  const onKeyT = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Escape") setOpen(null);
  };

  return (
    <section
      ref={root}
      data-slot="petri-net"
      className={cn(
        "@container/pnc relative box-border grid w-full grid-cols-[minmax(0,1fr)] rounded-panel bg-card text-start font-sans text-[13px] leading-5 text-muted-foreground antialiased tabular-nums shadow-card ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      aria-label={`Petri net: ${name}`}
    >
      <header
        data-slot="petri-net-head"
        className="flex min-w-0 items-center gap-2 pt-3.5 pe-3.5 pb-0 ps-[18px] @max-[520px]/pnc:flex-wrap @max-[520px]/pnc:ps-3.5"
      >
        <Mark id={name || "net"} busy={busy} />
        <span
          className="me-auto min-w-0 flex-initial overflow-hidden font-medium text-foreground whitespace-nowrap text-ellipsis @max-[520px]/pnc:-order-1 @max-[520px]/pnc:me-0 @max-[520px]/pnc:basis-full"
          dir="auto"
        >
          {name?.trim() || "Untitled run"}
        </span>
        <span
          className="inline-flex flex-none items-center gap-[5px] text-[12px] leading-4 text-muted-foreground whitespace-nowrap"
          title={`${tokens} ${tokens === 1 ? "token" : "tokens"} in play`}
        >
          <TokensIcon />
          <b className="font-medium text-foreground">{tokens}</b>{" "}
          {tokens === 1 ? "token" : "tokens"}
        </span>
        <span
          className="ms-1.5 inline-flex flex-none items-center gap-[5px] text-[12px] leading-4 text-muted-foreground whitespace-nowrap"
          title={`${firedCount} of ${transitions.length} steps fired`}
        >
          <FiredIcon />
          <b className="font-medium text-foreground">
            {firedCount}/{transitions.length}
          </b>{" "}
          fired
        </span>
        {run?.length ? (
          <span className="ms-0.5 flex flex-none gap-0.5">
            <ControlButton
              type="button"
              className="grid size-7 cursor-pointer place-items-center rounded-[7px] border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-9 motion-reduce:transition-none"
              aria-label={playing ? "Pause" : "Play"}
              title={playing ? "Pause" : "Play"}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <PauseIcon /> : <PlayIcon />}
            </ControlButton>
            <ControlButton
              type="button"
              className="grid size-7 cursor-pointer place-items-center rounded-[7px] border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-9 motion-reduce:transition-none"
              aria-label="Reset"
              title="Reset"
              onClick={reset}
            >
              <ResetIcon />
            </ControlButton>
          </span>
        ) : null}
      </header>

      <div
        ref={frame}
        data-slot="petri-net-frame"
        tabIndex={0}
        role="region"
        aria-label="Petri net diagram"
        onKeyDown={scrollOverflowWithKeys}
        className="mt-2 mb-1 overflow-x-auto overscroll-x-contain [scrollbar-width:thin] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {places.length || transitions.length ? (
          <div
            ref={stage}
            data-slot="petri-net-stage"
            className="relative mx-auto my-0 [direction:ltr]"
            style={{ width: W, height: H, zoom }}
            role="group"
            aria-label={name}
          >
            <svg
              data-slot="petri-net-arcs"
              className="pointer-events-none absolute inset-0 block overflow-visible"
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              aria-hidden="true"
            >
              <defs>
                <marker
                  id={`${popId}-a`}
                  viewBox="0 0 8 8"
                  refX="0.5"
                  refY="4"
                  markerWidth={TIP}
                  markerHeight={TIP}
                  markerUnits="userSpaceOnUse"
                  orient="auto-start-reverse"
                >
                  <path
                    d="M0.5 0.8L7 4L0.5 7.2Z"
                    className="fill-foreground/20 dark:fill-foreground/25"
                  />
                </marker>
              </defs>
              {arcs.map((a) => (
                <path
                  key={a.key}
                  d={a.d}
                  className="fill-none stroke-foreground/15 [stroke-width:1.25] [stroke-linecap:round] dark:stroke-foreground/20"
                  markerEnd={`url(#${popId}-a)`}
                />
              ))}
              {arcs.filter(flowing).map((a) => (
                <RunLight key={`f${a.key}`} d={a.d} ms={ms * 1.25} tip={a.end} />
              ))}
            </svg>

            {places.map((p) => {
              const n = marking[p.id] ?? 0;
              const end = p.kind === "end";
              return (
                <div
                  key={p.id}
                  data-slot="petri-net-place"
                  className="absolute z-1 -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: px(p.col),
                    top: py(p.row),
                    width: G.place,
                    height: G.place,
                  }}
                  data-full={n ? "" : undefined}
                  data-end={end ? "" : undefined}
                  title={`${p.label} – ${n} ${n === 1 ? "token" : "tokens"}`}
                >
                  <span
                    className={cn(
                      "relative grid size-full place-items-center rounded-full bg-card shadow-xs ring-1 ring-border/70 transition-[box-shadow,background-color] duration-[260ms] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                      end &&
                        !n &&
                        "after:absolute after:inset-1 after:rounded-[inherit] after:ring-[0.5px] after:ring-inset after:ring-foreground/20 after:content-['']",
                      end && n > 0 && "bg-success-soft shadow-none ring-success/50",
                    )}
                  >
                    {end && n ? (
                      <span
                        className="grid text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                        key={`c${rang[p.id] ?? 0}`}
                      >
                        <Tick size={12} />
                      </span>
                    ) : n > 0 && n <= 3 ? (
                      <span
                        className="flex w-4 flex-wrap justify-center gap-[2.5px]"
                        data-n={n}
                        key={`d${n}-${rang[p.id] ?? 0}`}
                      >
                        {Array.from({ length: n }, (_, i) => (
                          <i
                            key={i}
                            className="size-[5px] rounded-[1.25px] bg-foreground/75 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:bg-[CanvasText]"
                          />
                        ))}
                      </span>
                    ) : n > 0 ? (
                      <span
                        className="text-[11.5px] font-semibold text-foreground/75 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                        key={`n${n}-${rang[p.id] ?? 0}`}
                      >
                        {n > 99 ? "99+" : n}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className="absolute top-[calc(100%+7px)] left-1/2 w-max max-w-[92px] -translate-x-1/2 overflow-hidden text-center text-[12px] leading-4 text-muted-foreground whitespace-nowrap text-ellipsis"
                    dir="auto"
                  >
                    {p.label}
                  </span>
                </div>
              );
            })}

            {transitions.map((t) => {
              const st = stateOf(t);
              const agentColor = okColor(t.agent?.color) ? t.agent!.color : undefined;
              const who = t.person ? (
                <Face
                  name={t.person.name}
                  photo={t.person.photo}
                  size="sm"
                  waiting={st === "wait"}
                />
              ) : t.agent ? (
                <Mark id={t.agent.id || t.id} busy={st === "work"} color={agentColor} />
              ) : (
                <span className="size-1.5 rounded-full bg-foreground/20" />
              );
              const have = phase[t.id]
                ? t.inputs.length
                : t.inputs.filter((pid) => (marking[pid] ?? 0) > 0).length;
              return (
                <ControlButton
                  key={t.id}
                  type="button"
                  data-slot="petri-net-step"
                  data-step={t.id}
                  data-state={st}
                  data-open={open === t.id ? "" : undefined}
                  className={cn(
                    "absolute z-2 flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-stretch justify-center gap-1.5 overflow-hidden rounded-panel border-0 bg-card px-[13px] pt-[11px] pb-3 text-left text-foreground whitespace-nowrap shadow-card ring-1 ring-border/70 transition-[box-shadow,background-color] duration-200 hover:ring-input data-[open]:ring-input focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                    "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-[length:250%_100%] after:bg-no-repeat after:transition-opacity after:duration-300 after:content-[''] motion-reduce:after:animate-none",
                    st === "work" || st === "moving"
                      ? "after:bg-[linear-gradient(105deg,transparent_30%,color-mix(in_srgb,var(--info)_11%,transparent)_46%,color-mix(in_srgb,var(--info)_16%,transparent)_50%,color-mix(in_srgb,var(--info)_11%,transparent)_54%,transparent_70%)] after:opacity-100 motion-safe:after:animate-[shimmer-sweep_1.6s_cubic-bezier(0.45,0,0.25,1)_infinite]"
                      : st === "wait"
                        ? "after:bg-[linear-gradient(105deg,transparent_30%,color-mix(in_srgb,var(--warning)_14%,transparent)_46%,color-mix(in_srgb,var(--warning)_20%,transparent)_50%,color-mix(in_srgb,var(--warning)_14%,transparent)_54%,transparent_70%)] after:opacity-100 motion-safe:after:animate-[shimmer-sweep_2.6s_cubic-bezier(0.45,0,0.25,1)_infinite]"
                        : "after:opacity-0",
                  )}
                  style={{
                    left: px(t.col),
                    top: py(t.row),
                    width: G.step[0],
                    height: G.step[1],
                  }}
                  aria-description={`${t.label}${t.person ? `, ${t.person.name}` : t.agent ? `, ${t.agent.name}` : ""} – ${STATE_TEXT[st].toLowerCase()}`}
                  aria-expanded={open === t.id}
                  aria-controls={open === t.id ? popId : undefined}
                  onClick={() => setOpen((o) => (o === t.id ? null : t.id))}
                  onKeyDown={onKeyT}
                >
                  <span className="flex h-[22px] min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        "grid size-[22px] flex-none place-items-center",
                        t.person
                          ? "rounded-full bg-transparent"
                          : "overflow-hidden rounded-[7px] bg-[color-mix(in_srgb,var(--pnc-tint,var(--info))_12%,transparent)]",
                      )}
                      data-person={t.person ? "" : undefined}
                      style={
                        agentColor ? ({ "--pnc-tint": agentColor } as CSSProperties) : undefined
                      }
                    >
                      {who}
                    </span>
                    <span
                      className="min-w-0 flex-1 overflow-hidden text-[12px] leading-4 font-medium text-muted-foreground text-ellipsis"
                      dir="auto"
                    >
                      {(t.person ? t.person.name?.trim() || "Person" : t.agent?.name?.trim()) ||
                        "Step"}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "min-w-0 overflow-hidden text-[14px] leading-5 font-medium text-foreground text-ellipsis",
                      st === "work" &&
                        "bg-[linear-gradient(90deg,var(--muted-foreground)_0_35%,var(--foreground)_50%,var(--muted-foreground)_65%_100%)] bg-[length:260%_100%] bg-clip-text text-transparent motion-safe:animate-[shimmer_1.8s_linear_infinite] motion-reduce:bg-none motion-reduce:text-foreground",
                    )}
                    dir="auto"
                    data-shine={st === "work" ? "" : undefined}
                  >
                    {t.label?.trim() || "Untitled step"}
                  </span>
                  <span className="flex h-4 min-w-0 items-center gap-1.5 text-[12px] leading-4 text-muted-foreground">
                    <span
                      className="inline-flex flex-none items-center gap-1.5"
                      title={`${have} of ${t.inputs.length} inputs hold a token`}
                    >
                      <Progress value={t.inputs.length ? have / t.inputs.length : 0} />
                      {have}/{t.inputs.length} {t.inputs.length === 1 ? "input" : "inputs"}
                    </span>
                    {SHORT[st] ? (
                      <span className={stepStateTextVariants({ state: st })} data-state={st}>
                        {st === "done" ? <Tick size={9} /> : null}
                        {SHORT[st]}
                      </span>
                    ) : null}
                  </span>
                </ControlButton>
              );
            })}
          </div>
        ) : (
          <p className="m-0 px-4 py-7 text-center text-[12.5px] text-muted-foreground">
            No places or transitions yet
          </p>
        )}
      </div>

      {card ? (
        <div
          ref={popRef}
          id={popId}
          data-slot="petri-net-popover"
          className="absolute z-6 grid w-[min(280px,calc(100%-16px))] gap-2.5 rounded-[12px] bg-popover p-3 shadow-float ring-1 ring-border/80 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
          role="dialog"
          aria-label={card.label}
          style={{ top: popAt.top, left: popAt.left }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={cn(
                "grid size-7 flex-none place-items-center overflow-hidden bg-card shadow-xs ring-1 ring-border/70",
                card.person ? "rounded-full" : "rounded-md",
              )}
              data-person={card.person ? "" : undefined}
            >
              {card.person ? (
                <Face name={card.person.name} photo={card.person.photo} size="md" />
              ) : card.agent ? (
                <Mark
                  id={card.agent.id || card.id}
                  busy={phase[card.id] === "work"}
                  color={okColor(card.agent.color) ? card.agent.color : undefined}
                />
              ) : null}
            </span>
            <span className="grid min-w-0 flex-1 leading-4">
              <b
                className="overflow-hidden font-medium text-foreground whitespace-nowrap text-ellipsis"
                dir="auto"
              >
                {card.label}
              </b>
              <span
                className="overflow-hidden text-[12px] text-muted-foreground whitespace-nowrap text-ellipsis"
                dir="auto"
              >
                {card.person?.name ?? card.agent?.name ?? "Step"}
              </span>
            </span>
            <span className={tagVariants({ state: stateOf(card) })} data-state={stateOf(card)}>
              {STATE_TEXT[stateOf(card)]}
            </span>
          </div>

          <dl className="m-0 grid gap-1.5 rounded-md bg-muted/60 px-2.5 py-2 text-[12px] ring-1 ring-inset ring-border">
            <div className="flex min-w-0 gap-3">
              <dt className="w-11 flex-none text-muted-foreground">Needs</dt>
              <dd className="m-0 flex min-w-0 flex-1 flex-wrap gap-x-2.5 gap-y-1 text-foreground">
                {card.inputs.length ? (
                  card.inputs.map((pid) => {
                    const ok = (marking[pid] ?? 0) > 0;
                    return (
                      <span
                        key={pid}
                        className={cn(
                          "inline-flex max-w-full items-center gap-[5px]",
                          ok ? "text-foreground" : "text-muted-foreground",
                        )}
                        data-ok={ok ? "" : undefined}
                      >
                        {ok ? (
                          <Tick className="text-success" />
                        ) : (
                          <i className="size-2 flex-none rounded-full border-[1.25px] border-dashed border-foreground/25" />
                        )}
                        <span
                          className="overflow-hidden whitespace-nowrap text-ellipsis"
                          dir="auto"
                        >
                          {byPlace.get(pid)?.label}
                        </span>
                      </span>
                    );
                  })
                ) : (
                  <span className="text-muted-foreground">Nothing – it can&apos;t fire</span>
                )}
              </dd>
            </div>
            <div className="flex min-w-0 gap-3">
              <dt className="w-11 flex-none text-muted-foreground">Gives</dt>
              <dd className="m-0 flex min-w-0 flex-1 flex-wrap gap-x-2.5 gap-y-1 text-foreground">
                {card.outputs.length ? (
                  card.outputs.map((pid) => (
                    <span
                      key={pid}
                      className="max-w-full overflow-hidden whitespace-nowrap text-ellipsis"
                      dir="auto"
                    >
                      {byPlace.get(pid)?.label}
                    </span>
                  ))
                ) : (
                  <span className="text-muted-foreground">Nothing</span>
                )}
              </dd>
            </div>
          </dl>

          {enabled(card, marking) ? (
            <ControlButton
              type="button"
              className="h-7 cursor-pointer justify-self-end rounded-md border-0 bg-primary px-3 text-[13px] font-medium text-primary-foreground transition-opacity duration-150 hover:opacity-88 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:min-h-8 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
              onClick={() => {
                if (fire(card.id)) setOpen(null);
              }}
            >
              {card.person ? "Approve" : "Fire"}
            </ControlButton>
          ) : null}
        </div>
      ) : null}

      <span className="sr-only" aria-live="polite">
        {working.length
          ? `${working.map((id) => transitions.find((t) => t.id === id)?.label).join(", ")} working`
          : waiting
            ? `Waiting for ${transitions.find((t) => t.id === waiting)?.person?.name ?? "approval"}`
            : last.trim()}
      </span>
    </section>
  );
}

export default PetriNet;
