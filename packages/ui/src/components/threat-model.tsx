"use client";

import { isSupportedColor as okColor } from "../internal/values";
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
import { scrollOverflowWithKeys } from "../lib/scroll-overflow";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Threat Model – where an agent's data goes, as a data-flow diagram with trust boundaries, in a single self-contained file.
 *   · who and what the agent talks to as white cards: people, agents (pixel mark), outside services (logo) and data stores
 *   · trust boundaries as quiet gray areas with their name as a tag – your cloud, the model provider, third parties
 *   · every flow is a soft connector with a tag that says what travels on it – a lock when it's encrypted, and red (or
 *     amber) when the flow is a risk, e.g. personal data leaving your cloud unredacted
 *   · a request is traced flow by flow: a light runs along each connector in turn and a soft fill passes through the card
 *     it reaches – red where the flow is a risk
 *   · click (or Enter on) a tag for its card: what moves where, which boundary it crosses, its controls, the risk and
 *     the fix – and Mark fixed
 */

export type ThreatNodeKind = "person" | "agent" | "service" | "store";

export type ThreatNode = {
  id: string;
  /** "Support agent", "Customers" */
  name: string;
  /** A line under it – "Claude Sonnet", "Postgres" */
  detail?: string;
  kind: ThreatNodeKind;
  /** Grid column and row – halves are fine */
  col: number;
  row: number;
  /** A person's photo */
  photo?: string;
  /** A service's or store's logo */
  logo?: ReactNode;
  /** An agent's color – its pixel mark takes it */
  color?: string;
  /** A few short facts on the card's lower row – "eu-west-1", "30-day retention", "PCI DSS" */
  tags?: string[];
};

export type ThreatBoundary = {
  id: string;
  /** "Your cloud", "Model provider" */
  label: string;
  /** Ids of the nodes inside it – the area wraps them */
  nodes: string[];
};

export type ThreatData = "pii" | "secret" | "internal" | "public";

export type ThreatFlow = {
  id: string;
  from: string;
  to: string;
  /** What travels – "Chat message" */
  label: string;
  /** The kind of data – default internal */
  data?: ThreatData;
  /** Encrypted in transit */
  encrypted?: boolean;
  /** Personal data is masked before it leaves */
  redacted?: boolean;
  /** A risk on this flow – shown in red (high) or amber (medium) until fixed */
  risk?: {
    level: "high" | "medium";
    title: string;
    fix?: string;
  };
};

export type ThreatModelProps = {
  /** "Support agent" – names the diagram for screen readers */
  name: string;
  nodes: ThreatNode[];
  boundaries?: ThreatBoundary[];
  flows: ThreatFlow[];
  /** Flow ids in the order a request takes – traced one by one, again and again. Default: every flow in order */
  trace?: string[];
  /** Milliseconds per flow while tracing – default 1300 */
  pace?: number;
  /** Called with a flow id when its risk is marked fixed */
  onResolve?: (flowId: string) => void;
  className?: string;
};

/* ---------- Marks and icons ---------- */

type Dir = "x" | "left" | "y" | "up";

type Laid = ThreatFlow & {
  d: string;
  chip: {
    x: number;
    y: number;
  };
  from2: [number, number];
  to2: [number, number];
  dir: Dir;
  crosses: string[];
};

function Mark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      data-slot="threat-model-mark"
      className="grid flex-none [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] place-content-center w-4 h-4"
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id || "agent").map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] [background:var(--tmc-tint,color-mix(in_srgb,var(--info)_80%,transparent))]",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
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

function Face({ name, photo }: { name: string; photo?: string }) {
  const [failed, setFailed] = useState(false);
  const letter = Array.from(String(name || "?").trim())[0]?.toUpperCase() || "?";
  return (
    <span
      data-slot="threat-model-face"
      className="grid place-items-center w-full h-full overflow-hidden rounded-[inherit] text-[11px] font-semibold text-muted-foreground [&_img]:block [&_img]:w-full [&_img]:h-full [&_img]:object-cover"
    >
      {photo && !failed ? <img src={photo} alt="" onError={() => setFailed(true)} /> : letter}
    </span>
  );
}

/* Lock, alert, check, store, boundary, eye – Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn small */
const Icon = ({ d, size = 13, w = 1.8 }: { d: ReactNode; size?: number; w?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={w}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    {d}
  </svg>
);

const LockIcon = () => (
  <Icon
    d={
      <>
        <rect x="4.5" y="10" width="15" height="11" rx="3" />
        <path d="M8 10V7a4 4 0 1 1 8 0v3" />
      </>
    }
  />
);

const AlertIcon = () => (
  <Icon
    d={
      <>
        <path d="M5.32 9.81C7.73 5.6 8.93 3.5 10.59 2.96a4.5 4.5 0 0 1 2.82 0c1.66.54 2.86 2.64 5.27 6.85 2.41 4.21 3.61 6.32 3.25 8.03a4.5 4.5 0 0 1-1.41 2.46C19.22 21.5 16.82 21.5 12 21.5s-7.22 0-8.52-1.2a4.5 4.5 0 0 1-1.41-2.46c-.36-1.71.84-3.82 3.25-8.03Z" />
        <path d="M12 8v5" />
        <path d="M12 16.5v.01" />
      </>
    }
  />
);

const CheckIcon = () => (
  <Icon
    d={
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M8 12.5l2.7 2.7L16 9.8" />
      </>
    }
  />
);

const StoreIcon = () => (
  <Icon
    size={16}
    w={1.6}
    d={
      <>
        <ellipse cx="12" cy="5.5" rx="8" ry="3" />
        <path d="M4 5.5v6.5c0 1.66 3.58 3 8 3s8-1.34 8-3V5.5" />
        <path d="M4 12v6.5c0 1.66 3.58 3 8 3s8-1.34 8-3V12" />
      </>
    }
  />
);

const ServiceIcon = () => (
  <Icon
    size={16}
    w={1.6}
    d={
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M3.5 12h17M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5s1.2-6.1 3.5-8.5Z" />
      </>
    }
  />
);

const BoundaryIcon = () => (
  <Icon d={<rect x="3.5" y="3.5" width="17" height="17" rx="4" strokeDasharray="3 3" />} />
);

const EyeIcon = () => (
  <Icon
    d={
      <>
        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    }
  />
);

const FlowIcon = () => (
  <Icon
    d={
      <>
        <path d="M4 8h12m0 0-3-3m3 3-3 3" />
        <path d="M20 16H8m0 0 3-3m-3 3 3 3" />
      </>
    }
  />
);

const DataIcon = () => (
  <Icon
    d={
      <>
        <path d="M4 7h16M4 12h16M4 17h10" />
      </>
    }
  />
);

const DATA_TEXT: Record<ThreatData, string> = {
  pii: "Personal data",
  secret: "Secret",
  internal: "Internal",
  public: "Public",
};

const KIND_TEXT: Record<ThreatNodeKind, string> = {
  person: "Person",
  agent: "Agent",
  service: "Service",
  store: "Data store",
};

/* ---------- Geometry ---------- */

const G = {
  col: 340,
  row: 136,
  node: [204, 84] as const,
  bpad: 14,
  label: 28,
};

const PAD = {
  x: 204 / 2 + 14 + 2,
  y: 84 / 2 + 14 + 28 + 2,
};

const R = 12; // the corners of the connectors
const LAYERS = 4; // the light: a few dashes, each shorter, for a soft tail

const fin = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : 0);

/** An elbow: across, a rounded bend, up or down, a rounded bend, across – or down, across, down for a node straight above or below */
function path(x1: number, y1: number, x2: number, y2: number, vertical: boolean) {
  if (vertical) {
    const dx = x2 - x1;
    if (Math.abs(dx) < 1) return `M${x1} ${y1}V${y2}`;
    const my = (y1 + y2) / 2;
    const r = Math.max(0, Math.min(R, Math.abs(dx) / 2, Math.abs(my - y1)));
    const s = Math.sign(dx);
    const dir = y2 >= y1 ? 1 : -1;
    return `M${x1} ${y1}V${my - dir * r}Q${x1} ${my} ${x1 + s * r} ${my}H${x2 - s * r}Q${x2} ${my} ${x2} ${my + dir * r}V${y2}`;
  }
  const dy = y2 - y1;
  if (Math.abs(dy) < 1) return `M${x1} ${y1}H${x2}`;
  const mx = (x1 + x2) / 2;
  const r = Math.max(0, Math.min(R, Math.abs(dy) / 2, Math.abs(mx - x1)));
  const s = Math.sign(dy);
  const dir = x2 >= x1 ? 1 : -1;
  return `M${x1} ${y1}H${mx - dir * r}Q${mx} ${y1} ${mx} ${y1 + s * r}V${y2 - s * r}Q${mx} ${y2} ${mx + dir * r} ${y2}H${x2}`;
}

/** A light running once along a connector – a few dashes, each a little shorter, for a soft tail. Calls onArrive as it reaches the end */
function Light({
  d,
  ms,
  risk,
  onArrive,
}: {
  d: string;
  ms: number;
  risk?: "high" | "medium";
  onArrive: () => void;
}) {
  const ref = useRef<SVGGElement>(null);
  const arrive = useRef(onArrive);
  arrive.current = onArrive;

  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    const paths = [...g.querySelectorAll("path")];
    const len = paths[0]?.getTotalLength?.() ?? 0;
    const duration = Math.min(ms * 0.75, Math.max(600, len * 3));
    if (!len || reduced() || typeof paths[0]?.animate !== "function") {
      const t = window.setTimeout(() => arrive.current(), reduced() ? 0 : duration);
      return () => window.clearTimeout(t);
    }
    const L = Math.min(72, len * 0.7);
    const runs = paths.map((el, k) => {
      const l = (L * (k + 1)) / LAYERS;
      el.style.strokeDasharray = `${l} ${len + L * 2}`;
      return el.animate(
        [
          {
            strokeDashoffset: l,
          },
          {
            strokeDashoffset: -(len + L) + l,
          },
        ],
        {
          duration,
          easing: "cubic-bezier(0.45, 0, 0.25, 1)",
          fill: "forwards",
        },
      );
    });
    // The head reaches the end a little before the tail has run out
    const t = window.setTimeout(() => arrive.current(), duration * 0.72);
    return () => {
      window.clearTimeout(t);
      runs.forEach((r) => r.cancel());
    };
  }, [d, ms]);

  return (
    <g
      ref={ref}
      data-slot="threat-model-light"
      className={cn(
        "motion-reduce:hidden [filter:drop-shadow(0_0_3px_color-mix(in_srgb,var(--tmc-glow)_60%,transparent))]",
        risk === "high"
          ? "[--tmc-glow:var(--destructive)]"
          : risk === "medium"
            ? "[--tmc-glow:var(--warning)]"
            : "[--tmc-glow:var(--info)]",
      )}
      data-risk={risk}
    >
      {Array.from(
        {
          length: LAYERS,
        },
        (_, k) => (
          <path
            key={k}
            d={d}
            className="fill-none [stroke:var(--tmc-glow)] [stroke-width:2] [stroke-opacity:0.3] [stroke-linecap:butt]"
            style={{
              strokeDasharray: `0 ${1e6}`,
            }}
          />
        ),
      )}
    </g>
  );
}

const WAVE_BLOBS = [
  { t: 1500, d: -300, className: "w-[120%] h-[120%] -top-[40%] -left-[30%] [--c:var(--tmc-w1)]" },
  { t: 1100, d: -600, className: "w-[95%] h-[95%] top-[10%] left-[30%] [--c:var(--tmc-w2)]" },
  { t: 1800, d: -900, className: "w-[80%] h-[80%] top-[35%] -left-[10%] [--c:var(--tmc-w3)]" },
] as const;

/** The card a flow reaches: a soft fill runs once through it – in where its connector comes in, out the far side – drifting as it goes */
function Wave({ run, dir, risk }: { run: number; dir: Dir; risk?: "high" | "medium" }) {
  const floodRef = useRef<HTMLSpanElement>(null);
  const blobRefs = useRef<(HTMLElement | null)[]>([]);
  const [on, setOn] = useState(0);

  useEffect(() => {
    if (!run) return;
    setOn(0);
    let b = 0;
    const a = scheduleMotionFrame(() => (b = scheduleMotionFrame(() => setOn(run))));
    return () => {
      cancelMotionFrame(a);
      cancelMotionFrame(b);
    };
  }, [run]);

  const fx = dir === "left" ? -1 : dir === "x" ? 1 : 0;
  const fy = dir === "up" ? -1 : dir === "y" ? 1 : 0;

  useEffect(() => {
    if (!on || reduced()) return;
    const flood = floodRef.current;
    if (!flood || typeof flood.animate !== "function") return;
    const anims: Animation[] = [];
    anims.push(
      flood.animate(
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
      ),
    );
    WAVE_BLOBS.forEach((b, idx) => {
      const el = blobRefs.current[idx];
      if (!el || typeof el.animate !== "function") return;
      anims.push(
        el.animate(
          [
            { transform: "translate(0, 0) rotate(0deg) scale(1)" },
            { transform: "translate(28%, 18%) rotate(60deg) scale(1.12)", offset: 0.33 },
            { transform: "translate(-12%, 32%) rotate(-40deg) scale(0.9)", offset: 0.66 },
            { transform: "translate(34%, -16%) rotate(110deg) scale(1.08)" },
          ],
          {
            duration: b.t,
            delay: b.d,
            easing: "ease-in-out",
            iterations: Infinity,
            direction: "alternate",
          },
        ),
      );
      anims.push(
        el.animate(
          [
            { borderRadius: "46% 54% 52% 48% / 50% 46% 54% 50%" },
            { borderRadius: "58% 42% 40% 60% / 42% 58% 44% 56%" },
          ],
          {
            duration: b.t * 0.7,
            easing: "ease-in-out",
            iterations: Infinity,
            direction: "alternate",
          },
        ),
      );
      anims.push(
        el.animate([{ opacity: 0.6 }, { opacity: 1 }], {
          duration: b.t * 0.6,
          delay: b.d,
          easing: "ease-in-out",
          iterations: Infinity,
          direction: "alternate",
        }),
      );
    });
    return () => {
      anims.forEach((a) => a.cancel());
    };
  }, [on, fx, fy]);

  return (
    <span
      data-slot="threat-model-wave"
      className={cn(
        "absolute inset-0 z-0 overflow-hidden rounded-[inherit] pointer-events-none motion-reduce:hidden",
        risk === "high"
          ? "[--tmc-w1:color-mix(in_srgb,var(--destructive)_12%,transparent)] [--tmc-w2:color-mix(in_srgb,var(--destructive)_9%,transparent)] [--tmc-w3:color-mix(in_srgb,var(--destructive)_8%,transparent)] [--tmc-flood:var(--destructive)]"
          : risk === "medium"
            ? "[--tmc-w1:color-mix(in_srgb,var(--warning)_14%,transparent)] [--tmc-w2:color-mix(in_srgb,var(--warning)_10%,transparent)] [--tmc-w3:color-mix(in_srgb,var(--warning)_9%,transparent)] [--tmc-flood:var(--warning)]"
            : "[--tmc-w1:color-mix(in_srgb,var(--info)_12%,transparent)] dark:[--tmc-w1:color-mix(in_srgb,var(--info)_16%,transparent)] [--tmc-w2:color-mix(in_srgb,var(--info)_10%,transparent)] dark:[--tmc-w2:color-mix(in_srgb,var(--info)_12%,transparent)] [--tmc-w3:color-mix(in_srgb,var(--info)_10%,transparent)] dark:[--tmc-w3:color-mix(in_srgb,var(--info)_14%,transparent)] [--tmc-flood:var(--info)]",
      )}
      data-dir={dir}
      data-risk={risk}
      data-run={on ? "" : undefined}
      aria-hidden="true"
    >
      <span
        ref={floodRef}
        data-slot="threat-model-flood"
        className={cn(
          "absolute opacity-0 before:content-[''] before:absolute before:inset-0 before:[background:color-mix(in_srgb,var(--tmc-flood,var(--info))_5%,transparent)] before:[mask-image:linear-gradient(var(--tmc-wdir,90deg),transparent,#000_22%,#000_78%,transparent)]",
          dir === "y" || dir === "up" ? "[--tmc-wdir:180deg]" : "[--tmc-wdir:90deg]",
        )}
        style={{
          inset: `${fy * -20}% ${fx * -20}%`,
          transform: `translate(${fx * -110}%, ${fy * -110}%)`,
        }}
      >
        {WAVE_BLOBS.map((b, idx) => (
          <i
            key={idx}
            ref={(el) => {
              blobRefs.current[idx] = el;
            }}
            className={cn(
              "absolute rounded-[46%_54%_52%_48%/50%_46%_54%_50%] [background:radial-gradient(closest-side,var(--c),transparent)] blur-[8px]",
              b.className,
            )}
          />
        ))}
      </span>
    </span>
  );
}

/* ---------- The model ---------- */

export function ThreatModel({
  name,
  nodes: rawNodes,
  boundaries: rawBoundaries = [],
  flows: rawFlows,
  trace,
  pace = 1300,
  onResolve,
  className,
}: ThreatModelProps) {
  const uniq = <
    T extends {
      id: string;
    },
  >(
    list: T[] | undefined,
  ) => {
    const seen = new Set<string>();
    return (Array.isArray(list) ? list : []).filter(
      (x) => x && typeof x.id === "string" && !seen.has(x.id) && !!seen.add(x.id),
    );
  };

  const nodes = uniq(rawNodes);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const boundaries = uniq(rawBoundaries)
    .map((b) => ({
      ...b,
      nodes: (Array.isArray(b.nodes) ? b.nodes : []).filter((id) => byId.has(id)),
    }))
    .filter((b) => b.nodes.length);
  const flows = uniq(rawFlows).filter((f) => byId.has(f.from) && byId.has(f.to) && f.from !== f.to);
  const ms = Number.isFinite(pace) ? Math.min(4000, Math.max(500, pace)) : 1300;
  const [NW, NH] = G.node;
  const px = (n: ThreatNode) => PAD.x + Math.max(0, fin(n.col)) * G.col;
  const py = (n: ThreatNode) => PAD.y + Math.max(0, fin(n.row)) * G.row;
  const boundaryOf = (id: string) => boundaries.find((b) => b.nodes.includes(id))?.id;
  const nameOf = (id: string) => byId.get(id)?.name?.trim() || "Untitled";

  // Lay out every flow: out of the side facing its target, into the side facing back, a tag in the middle
  const laid: Laid[] = flows.map((f) => {
    const a = byId.get(f.from)!;
    const b = byId.get(f.to)!;
    const ax = px(a);
    const ay = py(a);
    const bx = px(b);
    const by = py(b);
    const vertical = Math.abs(ax - bx) < 2;
    let x1, y1, x2, y2, dir: Dir, chip;
    if (vertical) {
      const down = by > ay;
      y1 = ay + ((down ? 1 : -1) * NH) / 2;
      y2 = by - ((down ? 1 : -1) * NH) / 2;
      x1 = ax;
      x2 = bx;
      dir = down ? "y" : "up";
      chip = {
        x: ax,
        y: (y1 + y2) / 2,
      };
    } else {
      const right = bx > ax;
      x1 = ax + ((right ? 1 : -1) * NW) / 2;
      x2 = bx - ((right ? 1 : -1) * NW) / 2;
      y1 = ay;
      y2 = by;
      dir = right ? "x" : "left";
      chip = {
        x: (x1 + x2) / 2,
        y: (y1 + y2) / 2,
      };
    }
    const fromB = boundaryOf(f.from);
    const toB = boundaryOf(f.to);
    const label = (id?: string) =>
      id ? boundaries.find((x) => x.id === id)?.label?.trim() || "Unnamed" : "Outside";
    return {
      ...f,
      d: path(x1, y1, x2, y2, vertical),
      chip,
      from2: [x1, y1],
      to2: [x2, y2],
      dir,
      crosses: fromB === toB ? [] : [label(fromB), label(toB)],
    };
  });

  const maxCol = Math.max(0, ...nodes.map((n) => Math.max(0, fin(n.col))));
  const maxRow = Math.max(0, ...nodes.map((n) => Math.max(0, fin(n.row))));
  const W = PAD.x * 2 + maxCol * G.col;
  const H = PAD.y + maxRow * G.row + NH / 2 + G.bpad + 2;

  // Boundaries wrap their nodes, with room for their tag on top
  const areas = boundaries.map((b) => {
    const ns = b.nodes.map((id) => byId.get(id)!);
    const l = Math.min(...ns.map((n) => px(n) - NW / 2)) - G.bpad;
    const r = Math.max(...ns.map((n) => px(n) + NW / 2)) + G.bpad;
    const t = Math.min(...ns.map((n) => py(n) - NH / 2)) - G.bpad - G.label;
    const btm = Math.max(...ns.map((n) => py(n) + NH / 2)) + G.bpad;
    return {
      ...b,
      l,
      t,
      w: r - l,
      h: btm - t,
    };
  });

  // Fixed risks – kept here, reported through onResolve
  const [fixed, setFixed] = useState<Set<string>>(() => new Set());
  const risky = (f: ThreatFlow) => !!f.risk && !fixed.has(f.id);
  const level = (f?: ThreatFlow) =>
    f && risky(f) ? (f.risk!.level === "medium" ? "medium" : "high") : undefined;

  // What a card shows on its lower row: personal data it receives, how many flows touch it, its open risks
  const touching = (id: string) => flows.filter((f) => f.from === id || f.to === id);
  const flowCount = (id: string) => touching(id).length;
  const holdsPii = (id: string) =>
    flows.some((f) => f.to === id && f.data === "pii") && byId.get(id)?.kind !== "person";
  const riskCount = (id: string) => flows.filter((f) => f.to === id && risky(f)).length;
  const risksAt = (id: string) => {
    const r = flows.filter((f) => f.to === id && risky(f));
    return r.length ? (r.some((f) => level(f) === "high") ? "high" : "medium") : undefined;
  };

  // Tracing a request: one flow at a time – a light along its connector, then a soft fill through the card it reaches
  const order = (trace?.length ? trace : flows.map((f) => f.id)).filter((id) =>
    flows.some((f) => f.id === id),
  );
  const [step, setStep] = useState(0);
  const [held, setHeld] = useState(false);
  const [arrived, setArrived] = useState<{
    node: string;
    run: number;
    dir: Dir;
    risk?: "high" | "medium";
  } | null>(null);
  const live = order.length ? laid.find((f) => f.id === order[step % order.length]) : undefined;

  useEffect(() => {
    if (held || !order.length) return;
    const last = step % order.length === order.length - 1;
    const t = window.setTimeout(() => setStep((s) => s + 1), ms + (last ? 1400 : 200));
    return () => window.clearTimeout(t);
  }, [step, held, order.length, ms]);

  // The zoom to fit – never larger, never below 62%, then it scrolls sideways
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

  // Narrow: the diagram scrolls sideways – a soft fade on the side that has more to show
  const [more, setMore] = useState<{
    l: boolean;
    r: boolean;
  }>({
    l: false,
    r: false,
  });

  useEffect(() => {
    const f = frame.current;
    if (!f) return;
    const check = () => {
      const max = f.scrollWidth - f.clientWidth;
      const x = Math.abs(f.scrollLeft);
      // In RTL the scroll starts at the right edge – the same test, mirrored
      const rtl = getComputedStyle(f).direction === "rtl";
      const fromStart = max > 2 && x > 2;
      const toEnd = max > 2 && x < max - 2;
      const l = rtl ? toEnd : fromStart;
      const r = rtl ? fromStart : toEnd;
      setMore((m) =>
        m.l === l && m.r === r
          ? m
          : {
              l,
              r,
            },
      );
    };
    check();
    f.addEventListener("scroll", check, {
      passive: true,
    });
    const ro = new ResizeObserver(check);
    ro.observe(f);
    return () => {
      f.removeEventListener("scroll", check);
      ro.disconnect();
    };
  }, [zoom, W]);

  // A flow's or a node's card – on click or Enter, one at a time; tracing holds while one is open
  const [open, setOpenFlow] = useState<string | null>(null);
  const [openNode, setOpenNode] = useState<string | null>(null);
  const setOpen = (next: string | null | ((o: string | null) => string | null)) => {
    setOpenNode(null);
    setOpenFlow(next);
  };
  const toggleNode = (id: string) => {
    setOpenFlow(null);
    setOpenNode((o) => (o === id ? null : id));
  };
  useEffect(() => setHeld(!!open || !!openNode), [open, openNode]);

  // Keyboard: Enter or Space opens a card and moves focus into it; Esc closes it and hands focus back to what opened it
  const trigger = useRef<HTMLElement | null>(null);
  const focusPop = useRef(false);
  const opened = (e: { currentTarget: HTMLElement; detail: number }) => {
    trigger.current = e.currentTarget;
    focusPop.current = e.detail === 0;
  };
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const popId = "threat-model-pop-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [popAt, setPopAt] = useState({
    top: 0,
    left: 0,
    width: 300,
  });

  useLayoutEffect(() => {
    if (!open && !openNode) return;
    const host = root.current;
    const chip = stage.current?.querySelector<HTMLElement>(
      open ? `[data-chip="${CSS.escape(open)}"]` : `[data-node="${CSS.escape(openNode!)}"]`,
    );
    if (!host || !chip) return;
    const h = host.getBoundingClientRect();
    const k = host.offsetWidth ? h.width / host.offsetWidth : 1;
    const r = chip.getBoundingClientRect();
    // The card is drawn at the diagram's zoom, so its text matches the cards' – width and height as they show
    const width = Math.min(300 * zoom, host.offsetWidth - 16);
    const popH = popRef.current ? popRef.current.getBoundingClientRect().height / k : 0;
    const below = (r.bottom - h.top) / k + 8;
    const above = (r.top - h.top) / k - 8 - popH;
    // What's visible: the root, widened to the nearest ancestor that clips – the page's own scroller doesn't count
    let minY = -Infinity;
    let maxY = Infinity;
    for (
      let el = host.parentElement;
      el && el !== document.body && el !== document.documentElement;
      el = el.parentElement
    ) {
      if (getComputedStyle(el).overflowY === "visible") continue;
      const c = el.getBoundingClientRect();
      minY = (c.top - h.top) / k + 6;
      maxY = (c.bottom - h.top) / k - 6;
      break;
    }
    // Centered below the square or card; above when it would be cut off below and fits up there; else the roomier
    // side, nudged in so it stays in view
    const fitsBelow = below + popH <= maxY;
    const fitsAbove = above >= minY;
    const top =
      !popH || fitsBelow
        ? below
        : fitsAbove
          ? above
          : maxY - below >= (r.top - h.top) / k - minY
            ? Math.max(minY, maxY - popH)
            : Math.max(minY, above);
    const cx = (r.left + r.width / 2 - h.left) / k;
    setPopAt({
      top,
      left: Math.max(8, Math.min(host.offsetWidth - width - 8, cx - width / 2)),
      width: width / zoom,
    });
  }, [open, openNode, zoom]);

  useEffect(() => {
    if (!open && !openNode) return;
    const down = (e: PointerEvent) => {
      const el = getEventTarget(e) as Element | null;
      if (
        el?.closest?.(
          '[data-slot="threat-model-chip"], [data-slot="threat-model-hit"], [data-slot="threat-model-pop"]',
        )
      )
        return;
      setOpen(null);
    };
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      const t = trigger.current;
      if (t && (root.current?.contains(getActiveElement()) || getActiveElement() === document.body))
        t.focus();
    };
    // Scrolling the diagram sideways would leave the card behind – it closes instead
    const scrolled = () => setOpen(null);
    const f = frame.current;
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    f?.addEventListener("scroll", scrolled, {
      passive: true,
    });
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
      f?.removeEventListener("scroll", scrolled);
    };
  }, [open, openNode]);

  const onKeyChip = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Escape") setOpen(null);
  };

  useEffect(() => {
    if ((!open && !openNode) || !focusPop.current) return;
    focusPop.current = false;
    popRef.current?.focus();
  }, [open, openNode]);

  const card = open ? laid.find((f) => f.id === open) : undefined;
  const nodeCard = openNode ? byId.get(openNode) : undefined;
  const cardLevel = level(card);
  const cardDataKey = card?.data && DATA_TEXT[card.data] ? card.data : "internal";

  return (
    <section
      ref={root}
      data-slot="threat-model"
      className={cn(
        "relative box-border block w-full font-sans text-[13px] leading-5 text-start tabular-nums text-muted-foreground antialiased",
        className,
      )}
      aria-label={`Threat model: ${name?.trim() || "Untitled"}`}
    >
      <div
        ref={frame}
        data-slot="threat-model-frame"
        tabIndex={0}
        role="region"
        aria-label="Threat model diagram"
        onKeyDown={scrollOverflowWithKeys}
        className="overflow-x-auto overscroll-x-contain [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[more=end]:[mask-image:linear-gradient(90deg,#000_calc(100%-40px),transparent)] data-[more=start]:[mask-image:linear-gradient(90deg,transparent,#000_40px)] data-[more=both]:[mask-image:linear-gradient(90deg,transparent,#000_40px,#000_calc(100%-40px),transparent)]"
        data-more={more.l && more.r ? "both" : more.l ? "start" : more.r ? "end" : undefined}
      >
        {nodes.length ? (
          <div
            ref={stage}
            data-slot="threat-model-stage"
            className="relative mx-auto my-0"
            style={{
              width: W,
              height: H,
              zoom,
            }}
            role="group"
            aria-label={`Data flows of ${name?.trim() || "the system"}`}
          >
            {areas.map((a) => (
              <div
                key={a.id}
                data-slot="threat-model-boundary"
                className="absolute rounded-[calc(var(--radius-panel)+2px)] bg-foreground/[0.018] dark:bg-foreground/[0.022] [box-shadow:inset_0_0_0_0.5px_var(--border)] forced-colors:border forced-colors:border-[CanvasText]"
                style={{
                  left: a.l,
                  top: a.t,
                  width: a.w,
                  height: a.h,
                }}
              >
                <span
                  data-slot="threat-model-boundary-label"
                  className="absolute top-2.5 start-3 max-w-[calc(100%-24px)] truncate px-1.5 py-0 rounded-[5px] bg-card [box-shadow:0_0_0_0.5px_var(--border)] text-muted-foreground text-[11px] font-medium leading-[18px]"
                  dir="auto"
                >
                  {a.label?.trim() || "Boundary"}
                </span>
              </div>
            ))}
            <svg
              data-slot="threat-model-wires"
              className="block flex-none absolute top-0 left-0 z-1 overflow-visible pointer-events-none"
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              aria-hidden="true"
            >
              {laid.map((f) => {
                const isLive = live?.id === f.id;
                const r = isLive ? level(f) : undefined;
                return (
                  <path
                    key={f.id}
                    d={f.d}
                    data-slot="threat-model-wire"
                    className={cn(
                      "fill-none [stroke-width:1.25] [stroke-linecap:round] [transition:stroke_300ms_ease] motion-reduce:transition-none",
                      r === "high"
                        ? "[stroke:color-mix(in_srgb,var(--destructive)_55%,transparent)]"
                        : r === "medium"
                          ? "[stroke:color-mix(in_srgb,var(--warning)_60%,transparent)]"
                          : isLive
                            ? "[stroke:color-mix(in_srgb,var(--info)_55%,transparent)]"
                            : "[stroke:color-mix(in_srgb,var(--info)_26%,transparent)] dark:[stroke:color-mix(in_srgb,var(--info)_32%,transparent)]",
                    )}
                    data-on={isLive ? "" : undefined}
                    data-risk={r}
                  />
                );
              })}
              {live ? (
                <Light
                  key={`${live.id}-${step}`}
                  d={live.d}
                  ms={ms}
                  risk={level(live)}
                  onArrive={() =>
                    setArrived((a) => ({
                      node: live.to,
                      run: (a?.run ?? 0) + 1,
                      dir: live.dir,
                      risk: level(live),
                    }))
                  }
                />
              ) : null}
            </svg>
            <svg
              data-slot="threat-model-ports"
              className="block flex-none absolute top-0 left-0 z-3 overflow-visible pointer-events-none"
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              aria-hidden="true"
            >
              {laid.flatMap((f) => {
                const isLive = live?.id === f.id;
                const r = isLive ? level(f) : undefined;
                return [f.from2, f.to2].map((p, k) => (
                  <circle
                    key={`${f.id}${k}`}
                    cx={p[0]}
                    cy={p[1]}
                    r={3.25}
                    data-slot="threat-model-port"
                    className={cn(
                      "fill-card [stroke-width:1.5] [transition:stroke_300ms_ease] motion-reduce:transition-none",
                      r === "high"
                        ? "[stroke:var(--destructive)]"
                        : r === "medium"
                          ? "[stroke:var(--warning)]"
                          : isLive
                            ? "[stroke:var(--info)]"
                            : "[stroke:color-mix(in_srgb,var(--info)_40%,transparent)]",
                    )}
                    data-on={isLive ? "" : undefined}
                    data-risk={r}
                  />
                ));
              })}
            </svg>
            {nodes.map((n) => {
              const busy = n.kind === "agent" && live?.from === n.id && !held;
              const reached = arrived?.node === n.id;
              const nodeRisk = risksAt(n.id);
              return (
                <div
                  key={n.id}
                  data-node={n.id}
                  data-slot="threat-model-node"
                  className="absolute z-2 data-[open]:z-5 grid [grid-template-rows:auto_1fr] gap-1.5 p-1.5 -translate-x-1/2 -translate-y-1/2 rounded-panel border border-border/70 bg-card shadow-card has-[[data-slot=threat-model-hit]:hover]:shadow-float data-[open]:shadow-float transition-shadow duration-150 motion-reduce:transition-none [&>:not([data-slot=threat-model-wave])]:relative forced-colors:border-[CanvasText]"
                  data-kind={n.kind}
                  data-open={openNode === n.id ? "" : undefined}
                  style={{
                    left: px(n),
                    top: py(n),
                    width: NW,
                    height: NH,
                  }}
                >
                  <Wave
                    run={reached ? arrived!.run : 0}
                    dir={reached ? arrived!.dir : "x"}
                    risk={reached ? arrived!.risk : undefined}
                  />
                  <ControlButton
                    type="button"
                    data-slot="threat-model-hit"
                    className="absolute inset-0 z-3 m-0 p-0 border-0 rounded-[inherit] bg-transparent cursor-pointer [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    title={[n.name?.trim() || "Untitled", n.detail?.trim()]
                      .filter(Boolean)
                      .join(" · ")}
                    aria-label={`${n.name?.trim() || "Untitled"}, ${KIND_TEXT[n.kind] ?? "node"}, ${flowCount(n.id)} ${flowCount(n.id) === 1 ? "flow" : "flows"}${riskCount(n.id) ? `, ${riskCount(n.id)} open ${riskCount(n.id) === 1 ? "risk" : "risks"}` : ""}`}
                    aria-expanded={openNode === n.id}
                    aria-controls={openNode === n.id ? popId : undefined}
                    onClick={(e) => {
                      opened(e);
                      toggleNode(n.id);
                    }}
                  />
                  <div
                    data-slot="threat-model-head"
                    className="flex items-center gap-2.5 min-w-0 px-1.5 pt-1 pb-0"
                  >
                    <span
                      data-slot="threat-model-logo"
                      className="grid flex-none place-items-center w-7 h-7 overflow-hidden rounded-md border border-border/60 bg-card shadow-xs text-muted-foreground [&>svg]:w-4 [&>svg]:h-4"
                      data-kind={n.kind}
                      style={
                        n.kind === "agent" && okColor(n.color)
                          ? ({
                              "--tmc-tint": n.color,
                            } as CSSProperties)
                          : undefined
                      }
                    >
                      {n.kind === "person" ? (
                        <Face name={n.name} photo={n.photo} />
                      ) : n.kind === "agent" ? (
                        <Mark id={n.id} busy={busy} />
                      ) : (
                        (n.logo ?? (n.kind === "store" ? <StoreIcon /> : <ServiceIcon />))
                      )}
                    </span>
                    <span
                      data-slot="threat-model-who"
                      className="grid flex-1 min-w-0 leading-4 [&>*]:min-w-0 [&>*]:truncate [&_bdi]:[unicode-bidi:isolate]"
                    >
                      <b dir="auto" className="font-medium text-foreground">
                        {n.name?.trim() || "Untitled"}
                      </b>
                      <span dir="auto" className="text-[12px] text-muted-foreground">
                        {n.detail?.trim() || KIND_TEXT[n.kind] || ""}
                      </span>
                    </span>
                  </div>
                  <div
                    data-slot="threat-model-meta"
                    className="flex items-center gap-2 min-w-0 ps-1.5 pe-1 py-0 rounded-md bg-muted/50 [box-shadow:inset_0_0_0_0.5px_var(--border)]"
                  >
                    <span
                      data-slot="threat-model-meta-tags"
                      className="flex flex-1 gap-1 min-w-0 overflow-hidden [mask-image:linear-gradient(90deg,#000_calc(100%-14px),transparent)] [&:dir(rtl)]:[mask-image:linear-gradient(270deg,#000_calc(100%-14px),transparent)]"
                    >
                      {holdsPii(n.id) ? (
                        <span
                          data-slot="threat-model-tag"
                          className="flex-none max-w-full truncate px-1.5 py-0 rounded-[5px] bg-info-soft text-info text-[11px] font-medium leading-[18px]"
                          data-data="pii"
                          title="Receives personal data"
                        >
                          PII
                        </span>
                      ) : null}
                      {(Array.isArray(n.tags) ? n.tags : [])
                        .filter((t) => typeof t === "string" && t.trim())
                        .slice(0, 3)
                        .map((t, i) => (
                          <span
                            key={i}
                            data-slot="threat-model-tag"
                            className="flex-none max-w-full truncate px-1.5 py-0 rounded-[5px] bg-card [box-shadow:0_0_0_0.5px_var(--border)] text-muted-foreground text-[11px] font-medium leading-[18px]"
                            dir="auto"
                          >
                            {t}
                          </span>
                        ))}
                    </span>
                    {nodeRisk ? (
                      <span
                        data-slot="threat-model-count"
                        className={cn(
                          "inline-flex flex-none items-center gap-1 h-[18px] px-[5px] py-0 rounded-[5px] text-[11px] font-medium [&>svg]:w-3 [&>svg]:h-3",
                          nodeRisk === "high"
                            ? "bg-destructive-soft text-destructive"
                            : "bg-warning-soft text-warning",
                        )}
                        data-risk={nodeRisk}
                      >
                        <AlertIcon />
                        {riskCount(n.id)}
                      </span>
                    ) : (
                      <span
                        data-slot="threat-model-count"
                        className="inline-flex flex-none items-center gap-1 h-[18px] px-[5px] py-0 rounded-[5px] text-[11px] font-medium text-muted-foreground [&>svg]:w-3 [&>svg]:h-3"
                        title={`${flowCount(n.id)} ${flowCount(n.id) === 1 ? "flow" : "flows"}`}
                      >
                        <FlowIcon />
                        {flowCount(n.id)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
            {laid.map((f) => {
              const r = level(f);
              const isLive = live?.id === f.id && !held;
              const isOpen = open === f.id;
              return (
                <ControlButton
                  key={f.id}
                  type="button"
                  data-chip={f.id}
                  data-slot="threat-model-chip"
                  className={cn(
                    "group/chip absolute z-4 hover:z-5 data-[open]:z-5 grid place-items-center w-7 h-7 [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:h-9 -translate-x-1/2 -translate-y-1/2 m-0 p-0 border-0 rounded-md cursor-pointer [-webkit-tap-highlight-color:transparent] transition-colors duration-200 ease-in-out motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg]:w-4 [&>svg]:h-4 forced-colors:border forced-colors:border-[CanvasText]",
                    r === "high"
                      ? isLive || isOpen
                        ? "[background:color-mix(in_srgb,var(--destructive)_22%,var(--card))] text-destructive"
                        : "[background:color-mix(in_srgb,var(--destructive)_13%,var(--card))] hover:[background:color-mix(in_srgb,var(--destructive)_22%,var(--card))] text-destructive"
                      : r === "medium"
                        ? isLive || isOpen
                          ? "[background:color-mix(in_srgb,var(--warning)_27%,var(--card))] text-warning"
                          : "[background:color-mix(in_srgb,var(--warning)_17%,var(--card))] hover:[background:color-mix(in_srgb,var(--warning)_27%,var(--card))] text-warning"
                        : isLive
                          ? "[background:color-mix(in_srgb,var(--info)_13%,var(--card))] text-info hover:[background:color-mix(in_srgb,var(--foreground)_11%,var(--card))] hover:text-foreground"
                          : isOpen
                            ? "[background:color-mix(in_srgb,var(--foreground)_11%,var(--card))] text-foreground"
                            : "[background:color-mix(in_srgb,var(--foreground)_6%,var(--card))] hover:[background:color-mix(in_srgb,var(--foreground)_11%,var(--card))] text-muted-foreground hover:text-foreground",
                  )}
                  data-risk={r}
                  data-live={isLive ? "" : undefined}
                  data-open={isOpen ? "" : undefined}
                  style={{
                    left: f.chip.x,
                    top: f.chip.y,
                  }}
                  aria-label={`${f.label?.trim() || "Data"} from ${nameOf(f.from)} to ${nameOf(f.to)}${r ? `, ${r} risk` : ""}`}
                  aria-expanded={isOpen}
                  aria-controls={isOpen ? popId : undefined}
                  onClick={(e) => {
                    opened(e);
                    setOpen((o) => (o === f.id ? null : f.id));
                  }}
                  onKeyDown={onKeyChip}
                >
                  {r ? <AlertIcon /> : f.encrypted ? <LockIcon /> : <DataIcon />}
                  <span
                    data-slot="threat-model-tip"
                    className={cn(
                      "absolute bottom-[calc(100%+8px)] left-1/2 z-1 max-w-[220px] truncate px-2.5 py-0 rounded-md bg-foreground text-background text-[13px] font-medium leading-[30px] opacity-0 pointer-events-none -translate-x-1/2 translate-y-[3px] [transition:opacity_140ms_ease,transform_140ms_ease] motion-reduce:transition-none",
                      !isOpen &&
                        "group-hover/chip:opacity-100 group-hover/chip:translate-y-0 group-hover/chip:delay-[80ms] group-focus-visible/chip:opacity-100 group-focus-visible/chip:translate-y-0 group-focus-visible/chip:delay-[80ms]",
                    )}
                    role="tooltip"
                    dir="auto"
                  >
                    {f.label?.trim() || "Data"}
                  </span>
                </ControlButton>
              );
            })}
          </div>
        ) : (
          <p
            data-slot="threat-model-empty"
            className="m-0 px-0 py-10 text-center text-muted-foreground"
          >
            Nothing modelled yet
          </p>
        )}
      </div>
      {nodeCard ? (
        <div
          ref={popRef}
          id={popId}
          data-slot="threat-model-pop"
          className="absolute z-6 origin-top-left grid grid-cols-[minmax(0,1fr)] gap-1.5 w-[min(300px,calc(100%-16px))] p-1.5 rounded-panel border border-border/80 bg-popover text-popover-foreground shadow-float focus-visible:outline-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText]"
          tabIndex={-1}
          role="dialog"
          aria-label={nodeCard.name?.trim() || "Untitled"}
          style={{
            top: popAt.top,
            left: popAt.left,
            width: popAt.width,
            scale: String(zoom),
          }}
        >
          <div
            data-slot="threat-model-head"
            className="flex items-center gap-2.5 min-w-0 px-1.5 pt-1 pb-1.5"
          >
            <span
              data-slot="threat-model-logo"
              className="grid flex-none place-items-center w-7 h-7 overflow-hidden rounded-md border border-border/60 bg-card shadow-xs text-muted-foreground [&>svg]:w-3.5 [&>svg]:h-3.5"
              data-kind={nodeCard.kind}
              style={
                nodeCard.kind === "agent" && okColor(nodeCard.color)
                  ? ({
                      "--tmc-tint": nodeCard.color,
                    } as CSSProperties)
                  : undefined
              }
            >
              {nodeCard.kind === "person" ? (
                <Face name={nodeCard.name} photo={nodeCard.photo} />
              ) : nodeCard.kind === "agent" ? (
                <Mark id={nodeCard.id} />
              ) : (
                (nodeCard.logo ?? (nodeCard.kind === "store" ? <StoreIcon /> : <ServiceIcon />))
              )}
            </span>
            <span
              data-slot="threat-model-who"
              className="grid flex-1 min-w-0 leading-4 [&>*]:min-w-0 [&>*]:truncate [&_bdi]:[unicode-bidi:isolate]"
            >
              <b dir="auto" className="font-medium text-foreground">
                {nodeCard.name?.trim() || "Untitled"}
              </b>
              <span dir="auto" className="text-[12px] text-muted-foreground">
                {nodeCard.detail?.trim() || KIND_TEXT[nodeCard.kind] || ""}
              </span>
            </span>
            <span
              data-slot="threat-model-tag"
              className="flex-none px-1.5 py-0 rounded-[5px] bg-muted text-muted-foreground text-[11px] font-medium leading-[18px]"
            >
              {KIND_TEXT[nodeCard.kind] ?? "Node"}
            </span>
          </div>
          <dl
            data-slot="threat-model-facts"
            className="grid m-0 px-2 py-[3px] rounded-md bg-muted/50 [box-shadow:inset_0_0_0_0.5px_var(--border)] text-[11px] leading-5"
          >
            <div className="flex gap-4 min-w-0 py-px">
              <dt className="flex flex-none items-center gap-1.5 text-muted-foreground">
                <span
                  data-slot="threat-model-fact-icon"
                  className="grid flex-none place-items-center w-3.5 h-3.5 text-muted-foreground [&>svg]:w-[13px] [&>svg]:h-[13px]"
                >
                  <BoundaryIcon />
                </span>
                Boundary
              </dt>
              <dd
                className="flex-1 min-w-0 m-0 p-0 text-foreground text-end wrap-anywhere"
                dir="auto"
              >
                {boundaries.find((b) => b.nodes.includes(nodeCard.id))?.label?.trim() || "Outside"}
              </dd>
            </div>
            <div className="flex gap-4 min-w-0 py-px">
              <dt className="flex flex-none items-center gap-1.5 text-muted-foreground">
                <span
                  data-slot="threat-model-fact-icon"
                  className="grid flex-none place-items-center w-3.5 h-3.5 text-muted-foreground [&>svg]:w-[13px] [&>svg]:h-[13px]"
                >
                  <EyeIcon />
                </span>
                Personal data
              </dt>
              <dd className="flex-1 min-w-0 m-0 p-0 text-foreground text-end wrap-anywhere">
                {holdsPii(nodeCard.id)
                  ? "Receives it"
                  : nodeCard.kind === "person"
                    ? "Its own"
                    : "None"}
              </dd>
            </div>
            {(Array.isArray(nodeCard.tags) ? nodeCard.tags : []).filter(
              (t) => typeof t === "string" && t.trim(),
            ).length ? (
              <div className="flex gap-4 min-w-0 py-px">
                <dt className="flex flex-none items-center gap-1.5 text-muted-foreground">
                  <span
                    data-slot="threat-model-fact-icon"
                    className="grid flex-none place-items-center w-3.5 h-3.5 text-muted-foreground [&>svg]:w-[13px] [&>svg]:h-[13px]"
                  >
                    <DataIcon />
                  </span>
                  Facts
                </dt>
                <dd
                  className="flex-1 min-w-0 m-0 p-0 text-foreground text-end wrap-anywhere"
                  dir="auto"
                >
                  {nodeCard.tags!.filter((t) => typeof t === "string" && t.trim()).join(" · ")}
                </dd>
              </div>
            ) : null}
          </dl>
          {touching(nodeCard.id).length ? (
            <ul
              data-slot="threat-model-flows"
              className="grid grid-cols-[minmax(0,1fr)] gap-0 m-0 pt-0 pb-0.5 px-0 list-none"
              aria-label="Flows"
            >
              {laid
                .filter((f) => f.from === nodeCard.id || f.to === nodeCard.id)
                .map((f) => {
                  const out = f.from === nodeCard.id;
                  const r = level(f);
                  return (
                    <li key={f.id}>
                      <ControlButton
                        type="button"
                        data-slot="threat-model-flow"
                        className="group/flow flex items-center gap-[7px] w-full min-w-0 h-[26px] [@media(pointer:coarse)]:min-h-9 m-0 px-1.5 py-0 border-0 rounded-sm bg-transparent font-[inherit] text-[11.5px] leading-4 text-start text-inherit cursor-pointer [-webkit-tap-highlight-color:transparent] transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                        data-risk={r}
                        onClick={(e) => {
                          focusPop.current = e.detail === 0;
                          trigger.current =
                            stage.current?.querySelector<HTMLElement>(
                              `[data-chip="${CSS.escape(f.id)}"]`,
                            ) ?? trigger.current;
                          setOpen(f.id);
                        }}
                      >
                        <span
                          data-slot="threat-model-flow-icon"
                          className={cn(
                            "grid flex-none place-items-center w-[18px] h-[18px] rounded-[5px] [&>svg]:w-[11px] [&>svg]:h-[11px]",
                            r === "high"
                              ? "[background:color-mix(in_srgb,var(--destructive)_12%,var(--card))] text-destructive"
                              : r === "medium"
                                ? "[background:color-mix(in_srgb,var(--warning)_16%,var(--card))] text-warning"
                                : "[background:color-mix(in_srgb,var(--foreground)_5%,var(--card))] text-muted-foreground",
                          )}
                          data-risk={r}
                        >
                          {r ? <AlertIcon /> : f.encrypted ? <LockIcon /> : <DataIcon />}
                        </span>
                        <span
                          data-slot="threat-model-flow-label"
                          className="flex-1 min-w-0 truncate text-muted-foreground group-hover/flow:text-foreground"
                          dir="auto"
                        >
                          {f.label?.trim() || "Data"}
                        </span>
                        <span
                          data-slot="threat-model-flow-to"
                          className="flex-[0_1_auto] min-w-0 max-w-[50%] truncate text-muted-foreground"
                          dir="auto"
                        >
                          {out ? "to" : "from"} <bdi>{nameOf(out ? f.to : f.from)}</bdi>
                        </span>
                      </ControlButton>
                    </li>
                  );
                })}
            </ul>
          ) : (
            <p
              data-slot="threat-model-none"
              className="m-0 px-1.5 pt-0.5 pb-1 text-[12px] text-muted-foreground"
            >
              No flows yet
            </p>
          )}
        </div>
      ) : null}
      {card ? (
        <div
          ref={popRef}
          id={popId}
          data-slot="threat-model-pop"
          className="absolute z-6 origin-top-left grid grid-cols-[minmax(0,1fr)] gap-1.5 w-[min(300px,calc(100%-16px))] p-1.5 rounded-panel border border-border/80 bg-popover text-popover-foreground shadow-float focus-visible:outline-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText]"
          tabIndex={-1}
          role="dialog"
          aria-label={card.label?.trim() || "Data"}
          style={{
            top: popAt.top,
            left: popAt.left,
            width: popAt.width,
            scale: String(zoom),
          }}
        >
          <div
            data-slot="threat-model-head"
            className="flex items-center gap-2.5 min-w-0 px-1.5 pt-1 pb-1.5"
          >
            <span
              data-slot="threat-model-logo"
              className={cn(
                "grid flex-none place-items-center w-7 h-7 overflow-hidden rounded-md border border-border/60 bg-card shadow-xs [&>svg]:w-3.5 [&>svg]:h-3.5",
                cardLevel === "high"
                  ? "text-destructive"
                  : cardLevel === "medium"
                    ? "text-warning"
                    : "text-muted-foreground",
              )}
              data-risk={cardLevel}
            >
              {cardLevel ? <AlertIcon /> : card.encrypted ? <LockIcon /> : <DataIcon />}
            </span>
            <span
              data-slot="threat-model-who"
              className="grid flex-1 min-w-0 leading-4 [&>*]:min-w-0 [&>*]:truncate [&_bdi]:[unicode-bidi:isolate]"
            >
              <b dir="auto" className="font-medium text-foreground">
                {card.label?.trim() || "Data"}
              </b>
              {/* Read left to right in any direction, so the arrow always points from sender to receiver */}
              <span dir="ltr" className="text-[12px] text-muted-foreground">
                <bdi>{nameOf(card.from)}</bdi> → <bdi>{nameOf(card.to)}</bdi>
              </span>
            </span>
            <span
              data-slot="threat-model-tag"
              className={cn(
                "flex-none px-1.5 py-0 rounded-[5px] text-[11px] font-medium leading-[18px]",
                cardDataKey === "pii"
                  ? "bg-info-soft text-info"
                  : cardDataKey === "secret"
                    ? "bg-warning-soft text-warning"
                    : "bg-muted text-muted-foreground",
              )}
              data-data={cardDataKey}
            >
              {(card.data && DATA_TEXT[card.data]) || "Internal"}
            </span>
          </div>
          <dl
            data-slot="threat-model-facts"
            className="grid m-0 px-2 py-[3px] rounded-md bg-muted/50 [box-shadow:inset_0_0_0_0.5px_var(--border)] text-[11px] leading-5"
          >
            <div className="flex gap-4 min-w-0 py-px">
              <dt className="flex flex-none items-center gap-1.5 text-muted-foreground">
                <span
                  data-slot="threat-model-fact-icon"
                  className="grid flex-none place-items-center w-3.5 h-3.5 text-muted-foreground [&>svg]:w-[13px] [&>svg]:h-[13px]"
                >
                  <BoundaryIcon />
                </span>
                Boundary
              </dt>
              <dd
                className="flex-1 min-w-0 m-0 p-0 text-foreground text-end wrap-anywhere"
                dir="auto"
              >
                {card.crosses.length
                  ? card.crosses.map((c, i) => (
                      <bdi key={i}>
                        {i ? " → " : ""}
                        {c}
                      </bdi>
                    ))
                  : "Stays inside"}
              </dd>
            </div>
            <div className="flex gap-4 min-w-0 py-px">
              <dt className="flex flex-none items-center gap-1.5 text-muted-foreground">
                <span
                  data-slot="threat-model-fact-icon"
                  className="grid flex-none place-items-center w-3.5 h-3.5 text-muted-foreground [&>svg]:w-[13px] [&>svg]:h-[13px]"
                >
                  <LockIcon />
                </span>
                In transit
              </dt>
              <dd
                className="flex-1 min-w-0 m-0 p-0 text-foreground text-end wrap-anywhere data-[bad]:text-destructive"
                data-bad={card.encrypted ? undefined : ""}
              >
                {card.encrypted ? "Encrypted" : "Not encrypted"}
              </dd>
            </div>
            {card.data === "pii" ? (
              <div className="flex gap-4 min-w-0 py-px">
                <dt className="flex flex-none items-center gap-1.5 text-muted-foreground">
                  <span
                    data-slot="threat-model-fact-icon"
                    className="grid flex-none place-items-center w-3.5 h-3.5 text-muted-foreground [&>svg]:w-[13px] [&>svg]:h-[13px]"
                  >
                    <EyeIcon />
                  </span>
                  Personal data
                </dt>
                <dd
                  className="flex-1 min-w-0 m-0 p-0 text-foreground text-end wrap-anywhere data-[bad]:text-destructive"
                  data-bad={card.redacted ? undefined : ""}
                >
                  {card.redacted ? "Redacted" : "Sent as is"}
                </dd>
              </div>
            ) : null}
          </dl>
          {card.risk ? (
            <div
              data-slot="threat-model-risk"
              className={cn(
                "grid gap-0.5 px-2 pt-[7px] pb-2 rounded-md",
                cardLevel === "high"
                  ? "bg-destructive-soft"
                  : cardLevel === "medium"
                    ? "bg-warning-soft"
                    : "bg-success-soft",
              )}
              data-level={cardLevel ?? "fixed"}
            >
              <span
                data-slot="threat-model-risk-head"
                className={cn(
                  "flex items-start gap-1.5 text-[12px] leading-[18px] [&>svg]:flex-none [&>svg]:w-[13px] [&>svg]:h-[13px] [&>svg]:mt-[2.5px]",
                  cardLevel === "high"
                    ? "[&>svg]:text-destructive"
                    : cardLevel === "medium"
                      ? "[&>svg]:text-warning"
                      : "[&>svg]:text-success",
                )}
              >
                {cardLevel ? <AlertIcon /> : <CheckIcon />}
                <b dir="auto" className="min-w-0 font-medium text-foreground wrap-anywhere">
                  {cardLevel
                    ? card.risk.title?.trim() ||
                      `${cardLevel === "medium" ? "Medium" : "High"} risk`
                    : "Marked fixed"}
                </b>
              </span>
              {cardLevel && card.risk.fix?.trim() ? (
                <span
                  data-slot="threat-model-fix"
                  className="ps-[19px] text-[11px] leading-4 text-muted-foreground wrap-anywhere"
                  dir="auto"
                >
                  {card.risk.fix}
                </span>
              ) : null}
            </div>
          ) : null}
          {cardLevel ? (
            <ControlButton
              type="button"
              data-slot="threat-model-btn"
              className="inline-flex items-center justify-center gap-1.5 h-7 [@media(pointer:coarse)]:min-h-9 m-0 px-2.5 py-0 border-0 rounded-md bg-muted/65 [box-shadow:inset_0_0_0_0.5px_var(--border)] text-foreground text-[12px] font-medium cursor-pointer [-webkit-tap-highlight-color:transparent] transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [&>svg]:w-[13px] [&>svg]:h-[13px] [&>svg]:text-success forced-colors:border forced-colors:border-[CanvasText]"
              onClick={() => {
                setFixed((s) => new Set(s).add(card.id));
                onResolve?.(card.id);
                // The button goes away – keep the focus in the card
                popRef.current?.focus();
              }}
            >
              <CheckIcon />
              Mark fixed
            </ControlButton>
          ) : null}
        </div>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {live && !held
          ? `${live.label}: ${nameOf(live.from)} to ${nameOf(live.to)}${level(live) ? ` – ${live.risk!.title}` : ""}`
          : ""}
      </span>
    </section>
  );
}

export default ThreatModel;
