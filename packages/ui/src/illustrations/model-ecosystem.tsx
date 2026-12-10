"use client";

import "./model-ecosystem.css";
import { Tooltip } from "@animate-ui/react/primitives/base-ui/tooltip";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
} from "motion/react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { usePortalContainer } from "../ui/overlay-container";
import { orbitModels } from "./internal/model-orbit-logos";

/*
 * Model Orbit – a wide card illustration, in a single self-contained file.
 * A wide gray track seen at a slant. AI model makers sit on it at even steps as app tiles with their marks, leaning back
 * with the track – nearer ones larger, the ones at the back smaller and paler – each with a number; point at one and a
 * dark tip shows its name. Thin blue beams arc from every tile to a white hub with the agent's pixel mark, landing on its
 * edge, and short blue sparks run along them now and then. Drag sideways to turn it; it glides to a stop when let go.
 * The artwork is drawn on a 960 × 540 viewBox. Decoration, so it is one image for screen readers.
 */

export type OrbitModel = {
  name: string;
  /** The maker's mark, drawn in a 24 × 24 box */
  logo: ReactNode;
};

export type ModelEcosystemProps = {
  /** The models on the rim, in order around it – eight by default */
  models?: OrbitModel[];
  /** Show the small numbers next to the chips */
  labels?: boolean;
  /** Drag (or use the arrow keys) to turn the ring – on by default */
  draggable?: boolean;
  className?: string;
  /** Accessible description of the scene */
  label?: string;
};

/* ---------- The scene ---------- */

const W = 960;
const H = 540;
const CX = 480;
const CY = 242;
/** The ring's radius and how flat the slant makes it */
const R = 432;
const FLAT = 0.5;
/** How far the chips lean back with the ring – a little less flat than the ring, so the marks stay readable */
const LEAN = 0.62;
/** The chips sit at even steps around the rim, the first one nearest (90°) – -90° is the far side */
const MAX = 12;
const spot = (i: number, count: number) => 90 + (i * 360) / count;
/** The hub's pixel mark: a 3×3 grid, mirrored left to right */
const HUB = [1, 0, 1, 1, 1, 1, 1, 0, 1];

/** An ellipse of radius r around the center, as a path – two of them make the track */
const oval = (r: number) =>
  `M${CX - r} ${CY} a${r} ${r * FLAT} 0 1 0 ${2 * r} 0 a${r} ${r * FLAT} 0 1 0 ${-2 * r} 0 Z`;

/** The hub chip's radius – the beams land on its edge */
const HUB_R = 32;
type Beam = { x0: number; y0: number; cx: number; cy: number; x1: number; y1: number };
/** A beam from a tile to the hub: it bows upward a little on its way in (more for the near ones) and ends on the hub's edge */
const beamFor = (x: number, y: number, near: number): Beam => {
  const cx = (x + CX) / 2;
  const cy = Math.min(y, CY) - 30 - 50 * near;
  const len = Math.hypot(CX - cx, CY - cy) || 1;
  const dx = (CX - cx) / len;
  const dy = (CY - cy) / len;
  const t = 1 / Math.sqrt((dx / HUB_R) ** 2 + (dy / (HUB_R * LEAN)) ** 2);
  return { x0: x, y0: y, cx, cy, x1: CX - dx * t, y1: CY - dy * t };
};
/** A point on a beam, t from 0 (tile) to 1 (hub) */
const along = (b: Beam, t: number) => {
  const u = 1 - t;
  return {
    x: u * u * b.x0 + 2 * u * t * b.cx + t * t * b.x1,
    y: u * u * b.y0 + 2 * u * t * b.cy + t * t * b.y1,
  };
};
/** Sparks: short colored streaks that run along random beams toward the hub, fading from the head to the tail */
function Sparks({ id, beams }: { id: string; beams: { b: Beam; near: number }[] }) {
  const POOL = 7;
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const grads = useRef<(SVGLinearGradientElement | null)[]>([]);
  const beamsRef = useRef(beams);
  beamsRef.current = beams;
  useEffect(() => {
    // Each spark waits a random moment, then runs one beam in 0.9–1.6 s
    const sparks = Array.from({ length: POOL }, () => ({
      beam: 0,
      start: performance.now() + Math.random() * 2500,
      dur: 1200,
    }));
    let frame = 0;
    const tick = (now: number) => {
      const list = beamsRef.current;
      sparks.forEach((sp, k) => {
        const path = paths.current[k];
        const grad = grads.current[k];
        if (!path || !grad || !list.length) return;
        if (now < sp.start) {
          path.style.opacity = "0";
          return;
        }
        const p = (now - sp.start) / sp.dur;
        if (p >= 1) {
          // Rest a little, then pick a new beam
          sp.beam = Math.floor(Math.random() * list.length);
          sp.start = now + 300 + Math.random() * 2200;
          sp.dur = 900 + Math.random() * 700;
          path.style.opacity = "0";
          return;
        }
        const { b, near } = list[Math.min(sp.beam, list.length - 1)];
        const head = Math.min(1, p * 1.25);
        const tail = Math.max(0, head - 0.28);
        const pts = Array.from({ length: 9 }, (_, j) => along(b, tail + ((head - tail) * j) / 8));
        path.setAttribute(
          "d",
          "M" + pts.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(" L"),
        );
        const a = pts[0];
        const z = pts[pts.length - 1];
        grad.setAttribute("x1", a.x.toFixed(1));
        grad.setAttribute("y1", a.y.toFixed(1));
        grad.setAttribute("x2", z.x.toFixed(1));
        grad.setAttribute("y2", z.y.toFixed(1));
        // Fades in as it leaves the tile, out as it reaches the hub; paler at the back
        const edge = Math.min(1, p / 0.12, (1 - p) / 0.18);
        path.style.opacity = String(Math.max(0, edge) * (0.35 + near * 0.65));
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <g aria-hidden="true">
      <defs>
        {Array.from({ length: POOL }, (_, k) => (
          <linearGradient
            key={k}
            id={`${id}-spark${k}`}
            gradientUnits="userSpaceOnUse"
            ref={(el) => {
              grads.current[k] = el;
            }}
          >
            <stop offset="0" className="ui-mor-spark-color" stopOpacity="0" />
            <stop offset="1" className="ui-mor-spark-color" stopOpacity="1" />
          </linearGradient>
        ))}
      </defs>
      {Array.from({ length: POOL }, (_, k) => (
        <path
          key={k}
          className="ui-mor-spark"
          stroke={`url(#${id}-spark${k})`}
          ref={(el) => {
            paths.current[k] = el;
          }}
          style={{ opacity: 0 }}
        />
      ))}
    </g>
  );
}

const pointAt = (deg: number, r = R) => {
  const a = (deg * Math.PI) / 180;
  return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) * FLAT, near: (Math.sin(a) + 1) / 2 };
};

export function ModelEcosystem({
  models,
  labels = true,
  draggable = true,
  className,
  label = "AI model makers around a ring, each linked to its center",
}: ModelEcosystemProps) {
  const id = "ui-mor" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const container = usePortalContainer();
  const list: OrbitModel[] = models ?? orbitModels(id);
  const reduceMotion = useReducedMotion();
  const turn = useMotionValue(0);
  const [angle, setAngle] = useState(0);
  useMotionValueEvent(turn, "change", setAngle);
  const [dragging, setDragging] = useState(false);
  const [hover, setHover] = useState<{ index: number; anchor: SVGGElement } | null>(null);
  const drag = useRef<{ id: number; x: number; time: number; velocity: number } | null>(null);
  const orbit = useRef<HTMLDivElement>(null);
  const visible = useInView(orbit);
  const canDrag = draggable && list.length > 0;

  useEffect(() => {
    return () => turn.stop();
  }, [turn]);

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!canDrag || event.button !== 0 || !event.isPrimary) return;
    turn.stop();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, time: performance.now(), velocity: 0 };
    setHover(null);
    setDragging(true);
  };

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.id) return;
    const now = performance.now();
    const degreesPerPixel = 180 / Math.max(240, event.currentTarget.clientWidth);
    const step = (current.x - event.clientX) * degreesPerPixel;
    current.velocity = (step * 1000) / Math.max(8, now - current.time);
    current.x = event.clientX;
    current.time = now;
    turn.set(turn.get() + step);
  };

  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.id) return;
    drag.current = null;
    setDragging(false);
    if (event.type !== "pointerup" || reduceMotion || performance.now() - current.time > 100)
      return;
    const velocity = Math.max(-720, Math.min(720, current.velocity));
    const power = 0.16;
    animate(turn, turn.get() + power * velocity, {
      type: "inertia",
      velocity,
      power,
      timeConstant: 170,
      restDelta: 0.02,
    });
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!canDrag || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    setHover(null);
    turn.stop();
    const step = 180 / Math.min(MAX, list.length);
    turn.set(turn.get() + (event.key === "ArrowLeft" ? step : -step));
  };

  // Chips, far side first so the near ones sit on top
  const nodes = list
    .slice(0, MAX)
    .map((model, index, all) => ({
      ...model,
      i: index,
      ...pointAt(spot(index, all.length) + angle),
    }))
    .sort((a, b) => a.y - b.y);

  const beams = nodes.map((n) => ({ b: beamFor(n.x, n.y, n.near), near: n.near, i: n.i }));
  const hoveredName = hover ? list[hover.index]?.name.trim() : "";
  const showTip = Boolean(hover && hoveredName && !dragging);

  return (
    <div
      ref={orbit}
      className={[
        "ui-mor @container/mor relative block aspect-video w-full min-w-0 touch-pan-y rounded-control font-sans outline-none select-none data-draggable:cursor-grab data-dragging:cursor-grabbing! focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      role="img"
      aria-label={canDrag ? `${label} – drag or use the arrow keys to turn it` : label}
      aria-description={
        nodes.length
          ? list
              .slice(0, MAX)
              .map((model) => model.name)
              .join(", ")
          : undefined
      }
      tabIndex={canDrag ? 0 : undefined}
      data-draggable={canDrag || undefined}
      data-dragging={dragging || undefined}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      onKeyDown={onKey}
    >
      <svg
        className="ui-mor-art block size-full overflow-visible"
        viewBox={`0 0 ${W} ${H}`}
        aria-hidden="true"
      >
        <defs>
          {/* A soft shadow under each chip */}
          <filter id={`${id}-lift`} x="-60%" y="-60%" width="220%" height="240%">
            <feDropShadow
              dx="0"
              dy="6"
              stdDeviation="8"
              className="ui-mor-shadow"
              floodOpacity="0.08"
            />
            <feDropShadow
              dx="0"
              dy="1"
              stdDeviation="1"
              className="ui-mor-shadow"
              floodOpacity="0.06"
            />
          </filter>
        </defs>

        {/* A wide track, beams arcing from every tile to a glowing hub */}
        <defs>
          <linearGradient
            id={`${id}-band`}
            x1="0"
            y1={CY - R * FLAT}
            x2="0"
            y2={CY + R * FLAT}
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" className="ui-mor-band-far" />
            <stop offset="1" className="ui-mor-band-near" />
          </linearGradient>
          <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="0" className="ui-mor-glow-in" />
            <stop offset="1" className="ui-mor-glow-out" />
          </radialGradient>
          {nodes.map((n) => (
            <linearGradient
              key={n.i}
              id={`${id}-beam${n.i}`}
              x1={n.x}
              y1={n.y}
              x2={beamFor(n.x, n.y, n.near).x1}
              y2={beamFor(n.x, n.y, n.near).y1}
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" className="ui-mor-beam-from" />
              <stop offset="1" className="ui-mor-beam-to" />
            </linearGradient>
          ))}
        </defs>
        <ellipse fill={`url(#${id}-glow)`} cx={CX} cy={CY} rx={R * 0.55} ry={R * 0.55 * FLAT} />
        <ellipse className="ui-mor-ripple" cx={CX} cy={CY} rx={R * 0.2} ry={R * 0.2 * FLAT} />
        <ellipse className="ui-mor-ripple" cx={CX} cy={CY} rx={R * 0.36} ry={R * 0.36 * FLAT} />
        <path
          className="ui-mor-track"
          fill={`url(#${id}-band)`}
          fillRule="evenodd"
          d={`${oval(R + 22)} ${oval(R - 22)}`}
        />
        <g transform={`translate(${CX} ${CY}) scale(1 ${LEAN})`}>
          <circle className="ui-mor-halo" r="44" />
          <circle className="ui-mor-chip" r={HUB_R} filter={`url(#${id}-lift)`} />
          {HUB.map((on, k) =>
            on ? (
              <rect
                key={k}
                className="ui-mor-pixel"
                x={-10 + (k % 3) * 7}
                y={-10 + Math.floor(k / 3) * 7}
                width="5"
                height="5"
                rx="1.2"
              />
            ) : null,
          )}
        </g>
        {/* The beams land on the hub's edge, on top of it */}
        {beams.map(({ b, near, i }) => {
          const d = `M${b.x0.toFixed(1)} ${b.y0.toFixed(1)} Q${b.cx.toFixed(1)} ${b.cy.toFixed(1)} ${b.x1.toFixed(1)} ${b.y1.toFixed(1)}`;
          return (
            <g key={`b${i}`} style={{ opacity: 0.3 + near * 0.7 }}>
              <path className="ui-mor-beam-glow" d={d} stroke={`url(#${id}-beam${i})`} />
              <path className="ui-mor-beam" d={d} stroke={`url(#${id}-beam${i})`} />
            </g>
          );
        })}
        {visible && !reduceMotion && beams.length > 0 && <Sparks id={id} beams={beams} />}

        {/* The chips */}
        {nodes.map((n) => {
          const s = 0.62 + n.near * 0.48;
          const fade = 0.35 + n.near * 0.65;
          return (
            <g
              key={`n${n.i}`}
              className="ui-mor-node"
              transform={`translate(${n.x.toFixed(1)} ${n.y.toFixed(1)}) scale(${s.toFixed(3)})`}
              style={{ opacity: fade }}
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch")
                  setHover({ index: n.i, anchor: event.currentTarget });
              }}
              onPointerLeave={() =>
                setHover((current) => (current?.index === n.i ? null : current))
              }
            >
              {/* The chip lies in the ring's plane: flattened like the ring, its mark with it */}
              <g transform={`scale(1 ${LEAN})`}>
                {/* An app tile with a hairline edge */}
                <rect
                  className="ui-mor-chip ui-mor-tile"
                  x="-30"
                  y="-30"
                  width="60"
                  height="60"
                  rx="18"
                  filter={`url(#${id}-lift)`}
                />
                <g transform="scale(1.15)">{n.logo}</g>
              </g>
              {labels && (
                <text
                  className="ui-mor-num pointer-events-none fill-muted-foreground text-[24px] font-medium tracking-[0.04em] tabular-nums @min-[28rem]/mor:text-[18px] @min-[40rem]/mor:text-xs"
                  x={n.x > W - 110 ? -36 : 37}
                  y="-22"
                  textAnchor={n.x > W - 110 ? "end" : "start"}
                >
                  {String(n.i + 1).padStart(2, "0")}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <Tooltip.Root
        open={showTip}
        disableHoverablePopup
        onOpenChange={(open) => {
          if (!open) setHover(null);
        }}
      >
        <Tooltip.Portal container={container}>
          <Tooltip.Positioner anchor={hover?.anchor} side="top" sideOffset={8} className="z-60">
            <Tooltip.Popup
              role="tooltip"
              className="max-w-55 truncate rounded-control bg-foreground px-2 py-1 text-xs leading-4 font-medium text-background shadow-card"
              render={
                <motion.div
                  initial={reduceMotion ? false : { opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.14, ease: "easeOut" }}
                />
              }
            >
              {hoveredName}
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    </div>
  );
}
