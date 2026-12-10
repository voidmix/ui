"use client";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Agent Org Chart – people and AI agents in one org chart, in a single self-contained file.
 *   · people are cards with a photo, a name and a role, and below it who they look after – the agents' marks and
 *     "Owns 3 agents", or the photos of the people who report to them
 *   · agents are cards with their twinkling pixel mark, a name, the model with its maker's logo, and the logos of the
 *     tools they use on small overlapping tiles
 *   · reporting lines run from a hollow dot under a card to a filled arrowhead on the one below; they're measured from
 *     the layout, so they sit right at every width
 *   · an escalation travels up the lines from the agent to its person – a light runs ahead, the line behind it turns
 *     amber and the light keeps running up it while it's open; at the person it waits with Reply and Approve
 * Point at or focus a card and its chain up to the top comes forward; click it for a card with the details.
 */

export type OrgStatus = "working" | "waiting" | "idle";
export type OrgTool = {
  name: string;
  /** The tool's logo – any node, drawn at 11px on a white tile. Without it the tile shows the first letter */
  logo?: ReactNode;
};
export type OrgNode = {
  id: string;
  kind: "person" | "agent";
  name: string;
  /** Whom it reports to – a person's manager, an agent's owner, a sub-agent's agent. Without it, it sits at the top */
  parent?: string;
  /** A person: the role, e.g. "Support lead" */
  role?: string;
  /** A person: the photo's URL – without it the full pixel mark in the ink color */
  avatar?: string;
  /** An agent: the model it runs on */
  model?: string;
  /** An agent: the model maker's logo – any node, drawn at 12px */
  logo?: ReactNode;
  /** An agent: the tools it uses – the first three as overlapping logo tiles, then +N */
  tools?: OrgTool[];
  /** An agent: what it is doing (default idle) – an open escalation makes it waiting */
  status?: OrgStatus;
  /** An agent: what it is working on right now, for its card */
  task?: string;
  /** An agent: its color – by default one from the palette, in order */
  color?: string;
};
export type OrgEscalation = {
  id: string;
  /** The agent that escalates */
  from: string;
  /** Who it goes to – by default the nearest person above it */
  to?: string;
  /** What it is about, e.g. "Refund over €500 – approve?" */
  label?: string;
};
export type AgentOwnershipChartProps = {
  nodes: OrgNode[];
  /** Open escalations – a new one travels up the lines to its person */
  escalations?: OrgEscalation[];
  /** Shows Approve on an escalation in its person's card */
  onApprove?: (escalation: OrgEscalation) => void;
  /** Shows Reply on an escalation in its person's card */
  onReply?: (escalation: OrgEscalation) => void;
  title?: string;
  className?: string;
};

/* ---------- Helpers ---------- */

type Box = {
  x: number;
  y: number;
  w: number;
  h: number;
};
type Pt = [number, number];

const PERSON = [1, 1, 1, 1, 1, 1, 1, 1, 1];

/** Agent colors, in order – the design system's palette */
const PALETTE = [
  "var(--info)",
  "var(--ui-violet)",
  "var(--ui-teal)",
  "var(--ui-pink)",
  "var(--success)",
  "var(--ui-cyan)",
];

const STATUS: Record<OrgStatus, string> = {
  working: "Working",
  waiting: "Waiting",
  idle: "Idle",
};

/** Sizes the tree is drawn with – the cards keep them in every state */
const W_MIN = 160;
const W_MAX = 200;
const GAP = 14;
const GAP_MIN = 8;
const SCALE_MIN = 0.7;
const PHONE = 480;
const PAD = 16;
const TRAVEL = 1400;
const REST = 900;
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
const ease = (t: number) =>
  t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** A polyline with rounded corners – every line in the chart, and the way an escalation travels */
const rounded = (pts: Pt[], r = 8) => {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const [cx, cy] = pts[i + 1];
    const l1 = Math.hypot(bx - ax, by - ay);
    const l2 = Math.hypot(cx - bx, cy - by);
    const k = Math.min(r, l1 / 2, l2 / 2);
    if (!l1 || !l2 || !k) {
      d += ` L${bx},${by}`;
      continue;
    }
    d += ` L${bx - ((bx - ax) / l1) * k},${by - ((by - ay) / l1) * k} Q${bx},${by} ${bx + ((cx - bx) / l2) * k},${by + ((cy - by) / l2) * k}`;
  }
  const [lx, ly] = pts[pts.length - 1];
  return `${d} L${lx},${ly}`;
};

/** A filled arrowhead with its tip on (x, y), pointing down or right */
const head = ([x, y]: Pt, dir: "down" | "right") =>
  dir === "down"
    ? `M${x - 4},${y - 7}L${x},${y}L${x + 4},${y - 7}Z`
    : `M${x - 7},${y - 4}L${x},${y}L${x - 7},${y + 4}Z`;

const statusVariants = cva("ml-auto flex-none font-medium whitespace-nowrap", {
  variants: {
    status: {
      idle: "text-muted-foreground/55",
      working: "",
      waiting:
        "bg-warning-soft text-warning forced-colors:border forced-colors:border-[CanvasText]",
    },
    badge: {
      true: "m-0 h-5 rounded-sm px-1.5 text-[12px] leading-5 forced-colors:border forced-colors:border-[CanvasText]",
      false: "text-[11.5px] leading-4",
    },
  },
  compoundVariants: [
    {
      status: "idle",
      badge: true,
      class: "bg-muted text-muted-foreground/70",
    },
    {
      status: "working",
      badge: false,
      class:
        "bg-[linear-gradient(100deg,var(--muted-foreground)_35%,var(--foreground)_50%,var(--muted-foreground)_65%)] bg-[position:0_0] bg-[length:260%_100%] bg-clip-text text-transparent motion-safe:[animation:shimmer_2.4s_linear_infinite] motion-reduce:bg-none motion-reduce:text-muted-foreground",
    },
    {
      status: "working",
      badge: true,
      class: "bg-muted text-muted-foreground",
    },
    {
      status: "waiting",
      badge: false,
      class: "-mr-1 h-[18px] rounded-[5px] px-[5px] leading-[18px]",
    },
  ],
  defaultVariants: {
    badge: false,
  },
});

const leadVariants = cva("relative grid flex-none place-items-center", {
  variants: {
    kind: {
      person: "rounded-full bg-muted/80 [--aocc-c:var(--foreground)]",
      agent:
        "[background:color-mix(in_srgb,var(--aocc-c)_11%,var(--card))] dark:[background:color-mix(in_srgb,var(--aocc-c)_16%,var(--card))] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--aocc-c)_32%,transparent)]",
    },
    size: {
      card: "size-[30px]",
      small: "size-7",
      tiny: "size-[18px]",
      stack: "size-3.5",
    },
  },
  compoundVariants: [
    {
      kind: "agent",
      size: "card",
      class: "rounded-md",
    },
    {
      kind: "agent",
      size: "small",
      class: "rounded-md",
    },
    {
      kind: "agent",
      size: "tiny",
      class: "rounded-[5px]",
    },
    {
      kind: "agent",
      size: "stack",
      class: "rounded-[3.5px]",
    },
  ],
  defaultVariants: {
    size: "card",
  },
});

/** A pixel mark – an agent's, twinkling while it works; a person's is the full mark */
function Mark({ cells, busy, className }: { cells: number[]; busy?: boolean; className?: string }) {
  return (
    <span
      data-slot="agent-org-chart-mark"
      className={cn(
        "grid size-4 flex-none place-content-center [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px]",
        className,
      )}
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <i
          key={i}
          className={cn(
            "rounded-[0.75px] [background:var(--aocc-c,var(--info))]",
            on ? "opacity-100" : "opacity-0",
            busy && on && "motion-safe:[animation:blink_1.2s_ease-in-out_infinite_both]",
          )}
          data-on={on ? "" : undefined}
          style={{
            animationDelay: `${WAVE[i]}ms`,
          }}
        />
      ))}
    </span>
  );
}

/** A number that rolls to its new value – the new one slides up into place */
function Roll({ n }: { n: number }) {
  // Only a change rolls – the first number is simply there
  const first = useRef(n);
  const still = n === first.current;
  return (
    <span className="inline-flex overflow-hidden align-top">
      <span
        key={n}
        className={cn(
          "block",
          !still &&
            "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
        )}
        data-still={still ? "" : undefined}
      >
        {n}
      </span>
    </span>
  );
}

/** A person's photo – the full pixel mark if it doesn't load */
function Photo({ src, markClassName }: { src: string; markClassName?: string }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  return broken ? (
    <Mark cells={PERSON} className={markClassName} />
  ) : (
    <img
      src={src}
      alt=""
      draggable={false}
      className="block size-full rounded-[inherit] object-cover ring-1 ring-inset ring-border/70"
      onError={() => setBroken(true)}
    />
  );
}

/** The amber line behind an escalation – it fills from the agent up to its person, and stays while it is open */
function Trail({ d, p }: { d: string; p: number }) {
  const ref = useRef<SVGPathElement>(null);
  const [len, setLen] = useState(0);
  useLayoutEffect(() => {
    const l = ref.current?.getTotalLength?.() ?? 0;
    if (Math.abs(l - len) > 0.5) setLen(l);
  });
  return (
    <path
      ref={ref}
      d={d}
      data-slot="agent-org-chart-trail"
      className="fill-none [stroke:var(--aocc-esc)] [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round]"
      style={
        len
          ? {
              strokeDasharray: len,
              strokeDashoffset: len * (1 - p),
            }
          : {
              opacity: 0,
            }
      }
    />
  );
}

/**
 * A light running up the escalation's way, again and again while it's open – as thick as the line, full at its head
 * and fading out behind: dashes of growing length end at the same head, each faint, so they stack up to full there
 */
const TAIL = 96;
const LAYERS = 8;
function Light({ d }: { d: string }) {
  const refs = useRef<(SVGPathElement | null)[]>([]);
  useLayoutEffect(() => {
    const layer = refs.current.filter(Boolean) as SVGPathElement[];
    if (!layer.length || typeof layer[0].animate !== "function" || reduced()) return;
    const len = layer[0].getTotalLength();
    const run = TRAVEL / (TRAVEL + REST);
    const anims = layer.map((el, k) => {
      const l = (TAIL * (k + 1)) / LAYERS;
      el.style.strokeDasharray = `${l} ${len + TAIL * 2}`;
      return el.animate(
        [
          {
            strokeDashoffset: l,
            easing: EASE,
          },
          {
            strokeDashoffset: -(len + TAIL) + l,
            offset: run,
          },
          {
            strokeDashoffset: -(len + TAIL) + l,
          },
        ],
        {
          duration: TRAVEL + REST,
          iterations: Infinity,
          fill: "both",
        },
      );
    });
    return () => anims.forEach((a) => a.cancel());
  }, [d]);
  return (
    <g data-slot="agent-org-chart-light" className="motion-reduce:hidden">
      {Array.from(
        {
          length: LAYERS,
        },
        (_, k) => (
          <path
            key={k}
            className="fill-none stroke-warning [stroke-width:1.5] [stroke-linecap:butt] [stroke-opacity:0.4] [stroke-dasharray:0_10000]"
            ref={(el) => void (refs.current[k] = el)}
            d={d}
          />
        ),
      )}
    </g>
  );
}

/* ---------- Component ---------- */

export function AgentOwnershipChart({
  nodes: list,
  escalations: escIn,
  onApprove,
  onReply,
  title = "Org chart",
  className,
}: AgentOwnershipChartProps) {
  const label = useId();

  /* ----- The tree: an id each, once; a parent that doesn't exist, or a loop, puts a node at the top ----- */
  const raw = (Array.isArray(list) ? list : []).filter(
    (n, i, all) =>
      n &&
      typeof n.id === "string" &&
      n.id &&
      (n.kind === "person" || n.kind === "agent") &&
      all.findIndex((x) => x?.id === n.id) === i,
  );
  const byId = new Map(raw.map((n) => [n.id, n]));
  const parentOf = new Map<string, string | undefined>();
  for (const n of raw) {
    let p =
      typeof n.parent === "string" && byId.has(n.parent) && n.parent !== n.id
        ? n.parent
        : undefined;
    // Walk up – if it comes back round, the chain is a loop and this node goes to the top
    const seen = new Set([n.id]);
    for (let q = p; q; q = byId.get(q)?.parent) {
      if (seen.has(q)) {
        p = undefined;
        break;
      }
      seen.add(q);
      if (!byId.has(q)) break;
    }
    parentOf.set(n.id, p);
  }
  const kids = new Map<string, OrgNode[]>();
  const roots: OrgNode[] = [];
  for (const n of raw) {
    const p = parentOf.get(n.id);
    if (p) kids.set(p, [...(kids.get(p) ?? []), n]);
    else roots.push(n);
  }
  // In the order you'd read them – depth first, the way the arrow keys walk the list
  const order: OrgNode[] = [];
  const depth = new Map<string, number>();
  const walk = (n: OrgNode, d: number) => {
    order.push(n);
    depth.set(n.id, d);
    for (const k of kids.get(n.id) ?? []) walk(k, d + 1);
  };
  roots.forEach((r) => walk(r, 1));
  const chainOf = (id: string) => {
    const out: string[] = [];
    for (let q: string | undefined = id; q; q = parentOf.get(q)) out.push(q);
    return out;
  };
  const agents = order.filter((n) => n.kind === "agent");
  const colorOf = new Map(
    agents.map((n, i) => [n.id, str(n.color) || PALETTE[i % PALETTE.length]]),
  );
  /** The agents a person looks after – everything below them up to the next person */
  const span = (id: string): OrgNode[] =>
    (kids.get(id) ?? []).flatMap((k) => (k.kind === "agent" ? [k, ...span(k.id)] : []));
  const toolsOf = (n: OrgNode) =>
    Array.isArray(n.tools) ? n.tools.filter((t) => t && str(t.name)) : [];

  /* ----- Escalations: to the nearest person above, unless it says who ----- */
  const escalations = (Array.isArray(escIn) ? escIn : [])
    .filter(
      (e, i, all) =>
        e &&
        typeof e.id === "string" &&
        e.id &&
        byId.get(e.from)?.kind === "agent" &&
        all.findIndex((x) => x?.id === e.id) === i,
    )
    .map((e) => {
      const chain = chainOf(e.from);
      const to =
        typeof e.to === "string" && chain.slice(1).includes(e.to)
          ? e.to
          : chain.slice(1).find((id) => byId.get(id)?.kind === "person");
      return to
        ? {
            ...e,
            to,
            path: chain.slice(0, chain.indexOf(to) + 1),
          }
        : null;
    })
    .filter(
      (
        e,
      ): e is OrgEscalation & {
        to: string;
        path: string[];
      } => !!e,
    );
  const statusOf = (n: OrgNode): OrgStatus =>
    escalations.some((e) => e.from === n.id)
      ? "waiting"
      : n.status === "working" || n.status === "waiting"
        ? n.status
        : "idle";
  const inbox = (id: string) => escalations.filter((e) => e.to === id);

  // A new escalation starts travelling – how far it is comes from the clock, so it is right however often it renders
  const seen = useRef(new Set<string>());
  const travels = useRef(new Map<string, number>());
  const first = useRef(true);
  for (const e of escalations) {
    if (seen.current.has(e.id)) continue;
    seen.current.add(e.id);
    if (!first.current && !reduced()) travels.current.set(e.id, performance.now());
  }
  for (const id of travels.current.keys())
    if (!escalations.some((e) => e.id === id)) travels.current.delete(id);
  const [, setFrame] = useState(0);
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    first.current = false;
  });
  const moving = travels.current.size > 0;
  useEffect(() => {
    if (!moving) return;
    let raf = 0;
    const tick = () => {
      const t = performance.now();
      for (const [id, t0] of travels.current) if (t - t0 >= TRAVEL) travels.current.delete(id);
      setFrame((n) => n + 1);
      if (travels.current.size) raf = scheduleMotionFrame(tick);
    };
    raf = scheduleMotionFrame(tick);
    return () => cancelMotionFrame(raf);
  });
  const lastEsc = escalations[escalations.length - 1];
  useEffect(() => {
    if (!lastEsc) return;
    const from = byId.get(lastEsc.from);
    const to = byId.get(lastEsc.to);
    if (from && to)
      setAnnounce(
        `${str(from.name) || "An agent"} asks ${str(to.name) || "its owner"}${str(lastEsc.label) ? `: ${str(lastEsc.label)}` : ""}`,
      );
  }, [lastEsc?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = performance.now();
  const progress = (id: string) => {
    const t0 = travels.current.get(id);
    return t0 === undefined ? 1 : ease((now - t0) / TRAVEL);
  };

  /* ----- Tree or list: the tree when its leaves fit side by side, the cards as wide as there's room for ----- */
  const rootRef = useRef<HTMLElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const set = () => setWidth(el.clientWidth);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const leaves = order.filter((n) => !kids.get(n.id)?.length).length;
  // Narrower: first the gaps, then the cards, then the whole tree scales down – the list only on a phone
  const avail = width - PAD * 2;
  const gaps = Math.max(0, leaves - 1);
  const gap = leaves * W_MIN + gaps * GAP <= avail ? GAP : GAP_MIN;
  const cardW = Math.floor(
    Math.min(W_MAX, Math.max(W_MIN, leaves ? (avail - gaps * gap) / leaves : W_MAX)),
  );
  const scale = Math.min(1, avail / Math.max(1, leaves * cardW + gaps * gap));
  const mode: "tree" | "list" = width && (width < PHONE || scale < SCALE_MIN) ? "list" : "tree";
  const zoom = mode === "tree" && scale < 1 ? scale : 1;

  /* ----- Where every card is – measured after layout, so the lines can join them ----- */
  const els = useRef(new Map<string, HTMLElement>());
  const [geo, setGeo] = useState<{
    key: string;
    boxes: Map<string, Box>;
    w: number;
    h: number;
  }>({
    key: "",
    boxes: new Map(),
    w: 0,
    h: 0,
  });
  useLayoutEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const boxes = new Map<string, Box>();
    for (const [id, el] of els.current)
      boxes.set(id, {
        x: el.offsetLeft,
        y: el.offsetTop,
        w: el.offsetWidth,
        h: el.offsetHeight,
      });
    const key = `${mode}|${chart.offsetWidth}x${chart.offsetHeight}|${[...boxes].map(([id, b]) => `${id}:${b.x},${b.y},${b.w},${b.h}`).join(";")}`;
    if (key !== geo.key)
      setGeo({
        key,
        boxes,
        w: chart.offsetWidth,
        h: chart.offsetHeight,
      });
  });

  /** The line from a parent down to a child – its points, from the dot under the parent to the child's edge */
  const edge = (p: Box, c: Box): Pt[] => {
    if (mode === "tree") {
      const px = p.x + p.w / 2;
      const py = p.y + p.h;
      const cx = c.x + c.w / 2;
      const mid = py + (c.y - py) / 2;
      return Math.abs(px - cx) < 0.5
        ? [
            [px, py],
            [cx, c.y],
          ]
        : [
            [px, py],
            [px, mid],
            [cx, mid],
            [cx, c.y],
          ];
    }
    // Down from under the photo or mark – or, deep in, from just left of the child, where the steps get smaller
    const ax = Math.min(p.x + 25, c.x - 14);
    const my = c.y + 26;
    return [
      [ax, p.y + p.h],
      [ax, my],
      [c.x, my],
    ];
  };
  /** The drawn line stops short of the card for its arrowhead */
  const shorten = (pts: Pt[]): Pt[] => {
    const out = pts.map((q) => [...q] as Pt);
    const last = out[out.length - 1];
    if (mode === "tree") last[1] -= 6;
    else last[0] -= 6;
    return out;
  };
  /** The way an escalation goes: up every line from the agent to its person, behind the cards in between */
  const route = (path: string[]): Pt[] => {
    const pts: Pt[] = [];
    for (let i = 0; i < path.length - 1; i++) {
      const c = geo.boxes.get(path[i]);
      const p = geo.boxes.get(path[i + 1]);
      if (!c || !p) return [];
      pts.push(...edge(p, c).reverse());
    }
    return pts.filter((q, i) => i === 0 || q[0] !== pts[i - 1][0] || q[1] !== pts[i - 1][1]);
  };

  /* ----- Pointing at or focusing a card brings its chain forward ----- */
  const [hover, setHover] = useState<string | null>(null);
  const [keyed, setKeyed] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [opened, setOpened] = useState<{
    id: string;
    focus: boolean;
  } | null>(null);
  const openNode = opened && byId.has(opened.id) ? byId.get(opened.id)! : undefined;
  const active = hover ?? keyed ?? (openNode ? openNode.id : null);
  const chain = new Set(active && byId.has(active) ? chainOf(active) : []);
  const current = focusId && byId.has(focusId) ? focusId : (order[0]?.id ?? null);
  const popRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!opened) return;
    const close = (ev: PointerEvent) => {
      const t = getEventTarget(ev) as Node;
      if (!els.current.get(opened.id)?.contains(t) && !popRef.current?.contains(t)) setOpened(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [opened]);
  // Opened from the keyboard, focus goes straight to the first button in the card
  useEffect(() => {
    if (opened?.focus) popRef.current?.querySelector<HTMLElement>("[data-primary]")?.focus();
  }, [opened]);
  const go = (id: string | undefined) => {
    if (!id) return;
    setFocusId(id);
    els.current.get(id)?.focus();
  };
  const toggle = (id: string, focus: boolean) =>
    setOpened((o) =>
      o?.id === id
        ? null
        : {
            id,
            focus,
          },
    );
  const closeCard = () => {
    const id = opened?.id;
    setOpened(null);
    if (id) els.current.get(id)?.focus();
  };
  // Answered: the request goes, and focus goes back to the card it came from – the details stay open
  const answer = (n: OrgNode, fn: () => void) => {
    fn();
    els.current.get(n.id)?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLElement>, n: OrgNode) => {
    const i = order.findIndex((x) => x.id === n.id);
    const up = parentOf.get(n.id);
    const down = kids.get(n.id)?.[0]?.id;
    // Beside it: the card before or after it on the same level – a cousin too, so a row reads left to right
    const level = order.filter((x) => depth.get(x.id) === depth.get(n.id));
    const j = level.findIndex((x) => x.id === n.id);
    const tree = mode === "tree";
    if (e.key === (tree ? "ArrowUp" : "ArrowLeft")) go(up);
    else if (e.key === (tree ? "ArrowDown" : "ArrowRight")) go(down);
    else if (e.key === (tree ? "ArrowLeft" : "ArrowUp"))
      go(tree ? level[j - 1]?.id : order[i - 1]?.id);
    else if (e.key === (tree ? "ArrowRight" : "ArrowDown"))
      go(tree ? level[j + 1]?.id : order[i + 1]?.id);
    else if (e.key === "Home") go(order[0]?.id);
    else if (e.key === "End") go(order[order.length - 1]?.id);
    else if (e.key === "Enter" || e.key === " ") toggle(n.id, true);
    else if (e.key === "Escape" && opened) setOpened(null);
    else return;
    e.preventDefault();
  };

  /* ----- The detail card: below the one it belongs to, above it when the window ends ----- */
  useLayoutEffect(() => {
    const pop = popRef.current;
    const b = openNode ? geo.boxes.get(openNode.id) : undefined;
    const root = rootRef.current;
    const chart = chartRef.current;
    if (!pop || !b || !root || !chart) return;
    const ox = chart.offsetLeft;
    const oy = chart.offsetTop;
    const pw = pop.offsetWidth;
    const ph = pop.offsetHeight;
    // The chart may be scaled down – its cards are measured inside it, the card sits outside
    const left = Math.max(
      8,
      Math.min(root.clientWidth - pw - 8, ox + (b.x + b.w / 2) * zoom - pw / 2),
    );
    const below = oy + (b.y + b.h) * zoom + 8;
    const above = oy + b.y * zoom - ph - 8;
    // Room above and below: up to the window's edges – or a parent's, if it clips what runs out of it
    let lo = 0;
    let hi = window.innerHeight;
    for (let el = root.parentElement; el; el = el.parentElement) {
      const cs = getComputedStyle(el);
      if (cs.overflowY === "visible" && cs.overflowX === "visible") continue;
      const r = el.getBoundingClientRect();
      lo = Math.max(lo, r.top);
      hi = Math.min(hi, r.bottom);
    }
    const top = root.getBoundingClientRect().top;
    const roomBelow = hi - 8 - (top + below);
    const roomAbove = top + above + ph - (lo + 8);
    const up = roomBelow < ph && (roomAbove >= ph || roomAbove > roomBelow);
    pop.style.left = `${left}px`;
    pop.style.top = `${up ? above : below}px`;
    pop.dataset.side = up ? "above" : "below";
  });
  const people = order.filter((n) => n.kind === "person").length;
  const working = agents.filter((n) => statusOf(n) === "working").length;
  const waiting = agents.filter((n) => statusOf(n) === "waiting").length;
  const nameOf = (n?: OrgNode) =>
    n ? str(n.name) || (n.kind === "agent" ? "Agent" : "Someone") : "";
  const subOf = (n: OrgNode) =>
    n.kind === "agent" ? str(n.model) || "Agent" : str(n.role) || "Person";

  /** What leads a card: a person's photo – or the full mark – and an agent's mark on a wash of its color */
  const lead = (n: OrgNode, size: "card" | "small" | "stack" | "tiny" = "card") => {
    const st = n.kind === "agent" ? statusOf(n) : undefined;
    const dot = size === "card" && (n.kind === "agent" ? st === "waiting" : inbox(n.id).length > 0);
    const markClassName = cn(
      st === "idle" && "opacity-40",
      size === "stack" && "-m-px scale-[0.58]",
      size === "tiny" && "scale-[0.68]",
    );
    return (
      <span
        data-slot="agent-org-chart-lead"
        className={leadVariants({ kind: n.kind, size })}
        data-kind={n.kind}
        data-size={size}
        data-idle={st === "idle" ? "" : undefined}
        style={
          n.kind === "agent"
            ? ({
                "--aocc-c": colorOf.get(n.id),
              } as CSSProperties)
            : undefined
        }
      >
        {n.kind === "person" && str(n.avatar) ? (
          <Photo src={str(n.avatar)} markClassName={markClassName} />
        ) : (
          <Mark
            cells={n.kind === "agent" ? pixelPattern(n.id) : PERSON}
            busy={st === "working" && size !== "tiny"}
            className={markClassName}
          />
        )}
        {dot && (
          <span
            data-slot="agent-org-chart-dot"
            className={cn(
              "absolute rounded-full bg-warning motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
              n.kind === "person"
                ? "top-0 right-0 size-[7px] [box-shadow:0_0_0_1.5px_var(--card)]"
                : "-top-0.5 -right-0.5 size-[9px] [box-shadow:0_0_0_2px_var(--card)]",
            )}
          />
        )}
      </span>
    );
  };

  /** Tool logos on small white tiles, overlapping – three, then +N */
  const tiles = (tools: OrgTool[], max = 3, ringVar = "var(--muted)") => (
    <span className="inline-flex flex-none items-center" aria-hidden="true">
      {tools.slice(0, max).map((t, i) => (
        <span
          key={`${t.name}-${i}`}
          className="relative grid size-[18px] flex-none place-items-center rounded-[5px] bg-white text-black [box-shadow:0_0_0_1.5px_var(--aocc-ring,var(--card)),inset_0_0_0_0.5px_rgba(0,0,0,0.12)] dark:[box-shadow:0_0_0_1.5px_var(--aocc-ring,var(--card)),inset_0_0_0_0.5px_rgba(0,0,0,0.22)] [&:not(:first-child)]:-ml-[5px] [&>b]:text-[9.5px] [&>b]:leading-none [&>b]:font-semibold [&>b]:text-black/60 [&>img]:block [&>img]:size-[11px] [&>svg]:block [&>svg]:size-[11px]"
          style={
            {
              zIndex: max - i,
              "--aocc-ring": ringVar,
            } as CSSProperties
          }
        >
          {t.logo ?? <b>{Array.from(str(t.name))[0]?.toUpperCase()}</b>}
        </span>
      ))}
      {tools.length > max && (
        <span className="ml-1 text-[11.5px] font-medium text-muted-foreground tabular-nums">
          +{Math.min(99, tools.length - max)}
        </span>
      )}
    </span>
  );

  const card = (n: OrgNode, index: number) => {
    const k = kids.get(n.id) ?? [];
    const sib = parentOf.get(n.id) ? (kids.get(parentOf.get(n.id)!) ?? []) : roots;
    const team = n.kind === "person" ? span(n.id) : [];
    const reports = n.kind === "person" ? k.filter((x) => x.kind === "person") : [];
    const st = n.kind === "agent" ? statusOf(n) : undefined;
    const tools = n.kind === "agent" ? toolsOf(n) : [];
    const asks = inbox(n.id);
    const arrived = asks.find((e) => progress(e.id) >= 1);
    return (
      <div
        ref={(el) => {
          if (el) els.current.set(n.id, el);
          else els.current.delete(n.id);
        }}
        data-slot="agent-org-chart-card"
        className={cn(
          "relative z-1 grid flex-none cursor-pointer grid-rows-[52px_28px] rounded-lg bg-muted shadow-xs ring-1 ring-border/80 outline-none select-none transition-[opacity,box-shadow,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] hover:z-3 hover:shadow-card hover:ring-input data-[on]:z-3 data-[on]:shadow-card data-[on]:ring-input data-[open]:z-3 data-[open]:shadow-card data-[open]:ring-input data-[dim]:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
          mode === "list"
            ? "w-full"
            : "w-[var(--aocc-w)] hover:-translate-y-px data-[open]:-translate-y-px",
        )}
        data-kind={n.kind}
        data-dim={active && !chain.has(n.id) ? "" : undefined}
        data-on={active === n.id ? "" : undefined}
        data-open={opened?.id === n.id ? "" : undefined}
        data-ask={arrived ? "" : undefined}
        role="treeitem"
        aria-level={depth.get(n.id)}
        aria-setsize={sib.length}
        aria-posinset={sib.findIndex((x) => x.id === n.id) + 1}
        aria-expanded={k.length ? true : undefined}
        aria-selected={opened?.id === n.id}
        aria-haspopup="dialog"
        aria-description={[
          nameOf(n),
          subOf(n),
          st
            ? STATUS[st]
            : team.length
              ? `owns ${team.length} ${team.length === 1 ? "agent" : "agents"}`
              : reports.length
                ? `leads ${reports.length}`
                : "",
          tools.length ? `uses ${tools.map((t) => str(t.name)).join(", ")}` : "",
          asks.length ? `${asks.length} ${asks.length === 1 ? "request" : "requests"} waiting` : "",
        ]
          .filter(Boolean)
          .join(", ")}
        tabIndex={n.id === current ? 0 : -1}
        style={
          {
            "--aocc-c": n.kind === "agent" ? colorOf.get(n.id) : undefined,
            animationDelay: `${index * 50}ms`,
          } as CSSProperties
        }
        onMouseEnter={() => setHover(n.id)}
        onMouseLeave={() => setHover((h) => (h === n.id ? null : h))}
        onFocus={(ev) => {
          setFocusId(n.id);
          if (ev.currentTarget.matches(":focus-visible")) setKeyed(n.id);
        }}
        onBlur={() => setKeyed(null)}
        onKeyDown={(ev) => onKey(ev, n)}
        onClick={() => toggle(n.id, false)}
      >
        {arrived ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] ring-2 ring-warning/35 motion-safe:animate-out motion-safe:fade-out-0 motion-safe:animation-duration-[1400ms] motion-safe:ease-out motion-safe:fill-mode-both motion-reduce:hidden"
          />
        ) : null}
        <span
          data-slot="agent-org-chart-card-top"
          className={cn(
            "flex min-w-0 items-center gap-[9px] rounded-lg bg-card px-2.5 py-0 shadow-[0_0_0_0.5px_var(--border),0_1px_2px_0_rgb(0_0_0/0.04)]",
            n.kind === "agent" &&
              "[background:radial-gradient(90%_130%_at_0%_0%,color-mix(in_srgb,var(--aocc-c)_10%,transparent),transparent_70%),radial-gradient(70%_120%_at_100%_100%,color-mix(in_srgb,var(--aocc-c)_6%,transparent),transparent_70%),var(--card)] [box-shadow:0_0_0_0.5px_color-mix(in_srgb,var(--aocc-c)_26%,transparent),0_1px_2px_0_rgb(0_0_0/0.05)]",
            arrived &&
              "[background:radial-gradient(90%_130%_at_0%_0%,color-mix(in_srgb,var(--warning)_12%,transparent),transparent_70%),var(--card)] [box-shadow:0_0_0_0.5px_color-mix(in_srgb,var(--warning)_35%,transparent),0_1px_2px_0_rgb(0_0_0/0.05)]",
          )}
        >
          {lead(n)}
          <span className="grid min-w-0 flex-1">
            <span
              className="overflow-hidden text-[13px] leading-[17px] font-medium whitespace-nowrap text-ellipsis text-foreground"
              dir="auto"
            >
              {nameOf(n)}
            </span>
            <span
              className="flex min-w-0 items-center gap-1 text-[12px] leading-4 text-muted-foreground"
              dir="auto"
            >
              {n.kind === "agent" && n.logo ? (
                <span
                  className="grid size-3 flex-none place-items-center text-foreground [&>img]:block [&>img]:size-full [&>svg]:block [&>svg]:size-full"
                  aria-hidden="true"
                >
                  {n.logo}
                </span>
              ) : null}
              <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis">
                {subOf(n)}
              </span>
            </span>
          </span>
        </span>
        <span
          data-slot="agent-org-chart-card-foot"
          className={cn(
            "flex min-w-0 items-center gap-1.5 rounded-b-lg px-2.5 py-0 text-[11.5px] leading-4 text-muted-foreground",
            arrived &&
              "relative overflow-hidden after:pointer-events-none after:absolute after:inset-0 after:bg-[linear-gradient(100deg,transparent_30%,color-mix(in_srgb,var(--warning)_14%,transparent)_50%,transparent_70%)] after:bg-[length:60%_100%] after:bg-no-repeat after:content-[''] motion-safe:after:[animation:shimmer-sweep_1600ms_ease-out_1_both]",
          )}
        >
          {n.kind === "agent" ? (
            <>
              {tools.length ? (
                tiles(tools, 3, "var(--muted)")
              ) : (
                <span className="text-muted-foreground/55">No tools</span>
              )}
              <span className={statusVariants({ status: st!, badge: false })} data-status={st}>
                {STATUS[st!]}
              </span>
            </>
          ) : arrived ? (
            <span
              className="flex min-w-0 flex-1 items-center gap-1.5 motion-safe:[animation:fade-in_360ms_ease_both]"
              key={arrived.id}
            >
              {lead(byId.get(arrived.from)!, "tiny")}
              <span
                className="min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-warning"
                dir="auto"
              >
                {nameOf(byId.get(arrived.from))} asks
              </span>
              {asks.length > 1 && (
                <span className="ml-1 text-[11.5px] font-medium text-muted-foreground tabular-nums">
                  +{asks.length - 1}
                </span>
              )}
              <span className="ml-auto flex-none font-medium text-warning" aria-hidden="true">
                →
              </span>
            </span>
          ) : team.length || reports.length ? (
            <>
              <span className="inline-flex flex-none items-center gap-0.5" aria-hidden="true">
                {(team.length ? team : reports).slice(0, 3).map((x, i) => (
                  <span
                    key={x.id}
                    className="grid"
                    style={{
                      zIndex: 3 - i,
                    }}
                  >
                    {lead(x, "stack")}
                  </span>
                ))}
              </span>
              <span className="min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-muted-foreground">
                {team.length
                  ? `Owns ${team.length} ${team.length === 1 ? "agent" : "agents"}`
                  : `Leads ${reports.length} ${reports.length === 1 ? "person" : "people"}`}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground/55">No reports</span>
          )}
        </span>
      </div>
    );
  };

  let count = 0;
  const branch = (n: OrgNode) => {
    const k = kids.get(n.id) ?? [];
    const i = count++;
    const deep = (depth.get(n.id) ?? 1) >= 3;
    return (
      <div
        key={n.id}
        data-slot="agent-org-chart-branch"
        className={cn(mode === "tree" && "flex flex-col items-center")}
        role="none"
      >
        {card(n, i)}
        {k.length > 0 && (
          <div
            data-slot="agent-org-chart-kids"
            className={cn(
              "static flex",
              mode === "tree"
                ? "mt-9 gap-[var(--aocc-gap,14px)]"
                : cn("mt-2 flex-col gap-2", deep ? "pl-[22px]" : "pl-9"),
            )}
            role="group"
            data-deep={deep ? "" : undefined}
          >
            {k.map(branch)}
          </div>
        )}
      </div>
    );
  };

  // The lines: the chain in front – every line on the way up from the card you point at
  const lines = order
    .filter((n) => parentOf.get(n.id))
    .map((n, i) => {
      const p = geo.boxes.get(parentOf.get(n.id)!);
      const c = geo.boxes.get(n.id);
      if (!p || !c) return null;
      const pts = edge(p, c);
      return {
        id: n.id,
        parent: parentOf.get(n.id)!,
        i,
        d: rounded(shorten(pts)),
        head: head(pts[pts.length - 1], mode === "tree" ? "down" : "right"),
        dot: pts[0],
        on: chain.has(n.id),
      };
    })
    .filter((l): l is NonNullable<typeof l> => !!l);
  // In a fixed order – moving them would start their draw-in again; the lit ones are drawn once more on top
  const dots = [...new Map(lines.map((l) => [l.parent, l])).values()];
  // The lines an escalation runs up – their arrowheads and the dots they leave from turn amber with them
  const escLine = new Set(escalations.flatMap((e) => e.path.slice(0, -1)));
  const escDot = new Set(escalations.flatMap((e) => e.path.slice(1)));

  function details(n: OrgNode) {
    const up = byId.get(parentOf.get(n.id) ?? "");
    const owner =
      n.kind === "agent"
        ? chainOf(n.id)
            .map((id) => byId.get(id)!)
            .find((x) => x.kind === "person")
        : undefined;
    const team =
      n.kind === "person" ? span(n.id) : (kids.get(n.id) ?? []).filter((k) => k.kind === "agent");
    const st = n.kind === "agent" ? statusOf(n) : undefined;
    const esc = n.kind === "agent" ? escalations.find((e) => e.from === n.id) : undefined;
    const asks = inbox(n.id);
    const tools = n.kind === "agent" ? toolsOf(n) : [];
    const rows: [string, ReactNode][] = [];
    const who = (x: OrgNode) => (
      <span className="inline-flex max-w-full items-center gap-1.5 align-top">
        {lead(x, "tiny")}
        <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis" dir="auto">
          {nameOf(x)}
        </span>
      </span>
    );
    if (n.kind === "agent") {
      if (owner && owner.id !== up?.id) rows.push(["Owner", who(owner)]);
      if (up) rows.push([up.kind === "agent" ? "Runs under" : "Owner", who(up)]);
      if (str(n.task)) rows.push(["Now", str(n.task)]);
      if (esc)
        rows.push([
          "Asks",
          `${nameOf(byId.get(esc.to))}${str(esc.label) ? ` – ${str(esc.label)}` : ""}`,
        ]);
    } else if (up) rows.push(["Reports to", who(up)]);
    let primary = false;
    const mark = () => {
      if (primary) return undefined;
      primary = true;
      return "";
    };
    return (
      <>
        <span className="flex min-w-0 items-center gap-[9px]">
          {lead(n, "small")}
          <span className="grid min-w-0 flex-1">
            <span
              className="overflow-hidden text-[13px] leading-[18px] font-medium whitespace-nowrap text-ellipsis text-foreground"
              dir="auto"
            >
              {nameOf(n)}
            </span>
            <span
              className="flex min-w-0 items-center gap-1 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground"
              dir="auto"
            >
              {n.kind === "agent" && n.logo ? (
                <span
                  className="grid size-3 flex-none place-items-center text-foreground [&>img]:block [&>img]:size-full [&>svg]:block [&>svg]:size-full"
                  aria-hidden="true"
                >
                  {n.logo}
                </span>
              ) : null}
              <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis">
                {subOf(n)}
              </span>
            </span>
          </span>
          {st && (
            <span
              className={statusVariants({ status: st, badge: true })}
              data-status={st}
              data-badge=""
            >
              {STATUS[st]}
            </span>
          )}
        </span>
        {asks.map((e) => {
          const a = byId.get(e.from)!;
          return (
            <div
              key={e.id}
              data-slot="agent-org-chart-ask"
              className="mt-2.5 grid gap-1 rounded-[9px] p-2.5 [background:color-mix(in_srgb,var(--warning)_8%,var(--popover))] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--warning)_35%,transparent)]"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                {lead(a, "tiny")}
                <span
                  className="min-w-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis text-warning"
                  dir="auto"
                >
                  {nameOf(a)} asks
                </span>
              </span>
              <span
                className="line-clamp-3 wrap-anywhere text-[13px] leading-[18px] font-medium text-popover-foreground"
                dir="auto"
              >
                {str(e.label) || "Needs a hand"}
              </span>
              {(onReply || onApprove) && (
                <span className="mt-2 flex justify-end gap-1.5">
                  {onReply && (
                    <ControlButton
                      type="button"
                      className="inline-flex h-6 cursor-pointer items-center rounded-[5px] border-0 bg-card px-[7px] py-0 font-inherit text-[12px] font-medium text-foreground shadow-xs ring-1 ring-border/80 transition-[box-shadow,opacity] duration-150 hover:shadow-card hover:ring-input motion-reduce:transition-none [@media(pointer:coarse)]:h-7 [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]"
                      data-primary={onApprove ? undefined : mark()}
                      onClick={() =>
                        answer(n, () =>
                          onReply({
                            id: e.id,
                            from: e.from,
                            to: e.to,
                            label: e.label,
                          }),
                        )
                      }
                    >
                      Reply
                    </ControlButton>
                  )}
                  {onApprove && (
                    <ControlButton
                      type="button"
                      className="inline-flex h-6 cursor-pointer items-center rounded-[5px] border-0 bg-primary px-[7px] py-0 font-inherit text-[12px] font-medium text-primary-foreground shadow-none transition-opacity duration-150 hover:opacity-[0.86] motion-reduce:transition-none [@media(pointer:coarse)]:h-7 [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[Highlight]"
                      data-primary={mark()}
                      onClick={() =>
                        answer(n, () =>
                          onApprove({
                            id: e.id,
                            from: e.from,
                            to: e.to,
                            label: e.label,
                          }),
                        )
                      }
                    >
                      Approve
                    </ControlButton>
                  )}
                </span>
              )}
            </div>
          );
        })}
        {rows.length > 0 && (
          <dl className="mt-2.5 grid gap-1.5 border-t border-border/70 pt-2.5">
            {rows.map(([k, v]) => (
              <div
                key={k}
                className="grid grid-cols-[76px_minmax(0,1fr)] items-start gap-2 text-[12px] leading-[18px]"
              >
                <dt className="text-muted-foreground">{k}</dt>
                <dd
                  className="line-clamp-2 min-w-0 wrap-anywhere text-popover-foreground"
                  dir="auto"
                >
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {tools.length > 0 && (
          <>
            <span className="mt-2.5 border-t border-border/70 pt-2.5 text-[12px] leading-4 text-muted-foreground">
              Uses
            </span>
            <ul className="mt-2 grid grid-cols-2 gap-x-2.5 gap-y-1.5">
              {tools.slice(0, 8).map((t, i) => (
                <li
                  key={`${t.name}-${i}`}
                  className="flex h-5 min-w-0 items-center gap-[7px] text-[12px] leading-4 text-popover-foreground"
                >
                  {tiles([t], 1, "var(--popover)")}
                  <span
                    className="min-w-0 flex-[0_1_auto] overflow-hidden whitespace-nowrap text-ellipsis"
                    dir="auto"
                  >
                    {str(t.name)}
                  </span>
                </li>
              ))}
            </ul>
            {tools.length > 8 && (
              <span className="mt-1 text-[12px] leading-4 text-muted-foreground">
                and {tools.length - 8} more
              </span>
            )}
          </>
        )}
        {team.length > 0 && (
          <>
            <span className="mt-2.5 border-t border-border/70 pt-2.5 text-[12px] leading-4 text-muted-foreground">
              {n.kind === "person"
                ? `Owns ${team.length} ${team.length === 1 ? "agent" : "agents"}`
                : `${team.length} ${team.length === 1 ? "sub-agent" : "sub-agents"}`}
            </span>
            <ul className="mt-1.5 grid gap-0.5">
              {team.slice(0, 5).map((a) => (
                <li
                  key={a.id}
                  className="flex h-[26px] min-w-0 items-center gap-[7px] text-[12px] leading-4 text-popover-foreground"
                >
                  {lead(a, "tiny")}
                  <span
                    className="min-w-0 flex-[0_1_auto] overflow-hidden whitespace-nowrap text-ellipsis"
                    dir="auto"
                  >
                    {nameOf(a)}
                  </span>
                  {a.logo ? (
                    <span
                      className="ml-auto grid size-3 flex-none place-items-center text-foreground [&>img]:block [&>img]:size-full [&>svg]:block [&>svg]:size-full"
                      aria-hidden="true"
                    >
                      {a.logo}
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      statusVariants({ status: statusOf(a), badge: false }),
                      a.logo && "ml-1",
                    )}
                    data-status={statusOf(a)}
                  >
                    {STATUS[statusOf(a)]}
                  </span>
                </li>
              ))}
            </ul>
            {team.length > 5 && (
              <span className="mt-1 text-[12px] leading-4 text-muted-foreground">
                and {team.length - 5} more
              </span>
            )}
          </>
        )}
      </>
    );
  }

  return (
    <section
      ref={rootRef}
      data-slot="agent-org-chart"
      className={cn(
        "relative box-border grid w-full min-w-0 rounded-lg bg-transparent px-4 pt-3.5 pb-4 text-left font-sans text-[13px] leading-5 font-normal text-muted-foreground antialiased [--aocc-edge:color-mix(in_srgb,var(--foreground)_22%,var(--background))] [--aocc-edge-strong:color-mix(in_srgb,var(--foreground)_55%,var(--background))] [--aocc-edge-dim:color-mix(in_srgb,var(--foreground)_10%,var(--background))] [--aocc-esc:color-mix(in_srgb,var(--warning)_65%,var(--background))] [&_dd]:m-0 [&_dd]:p-0 [&_dl]:m-0 [&_dl]:p-0 [&_p]:m-0 [&_p]:p-0 [&_ul]:m-0 [&_ul]:list-none [&_ul]:p-0",
        className,
      )}
      aria-labelledby={label}
      data-mode={mode}
      style={
        {
          "--aocc-w": `${cardW}px`,
          "--aocc-gap": `${gap}px`,
        } as CSSProperties
      }
    >
      <header
        data-slot="agent-org-chart-bar"
        className="mb-4.5 flex min-h-5 min-w-0 items-center gap-2"
      >
        <span
          className="max-w-[60%] min-w-0 flex-none overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground"
          id={label}
          dir="auto"
        >
          {title || "Org chart"}
        </span>
        <span className="ml-auto flex min-w-0 flex-[0_1_auto] items-center gap-2">
          {waiting > 0 && (
            <span
              data-slot="agent-org-chart-badge"
              className="h-5 flex-none rounded-sm bg-warning-soft px-[7px] py-0 text-[12px] leading-5 font-medium whitespace-nowrap text-warning tabular-nums motion-safe:[animation:fade-in_240ms_ease_both] forced-colors:border forced-colors:border-[CanvasText]"
            >
              <Roll n={waiting} /> waiting
            </span>
          )}
          {order.length > 0 && (
            <span className="min-w-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground tabular-nums">
              {people > 0 && `${people} ${people === 1 ? "person" : "people"}`}
              {people > 0 && agents.length > 0 && " · "}
              {agents.length > 0 && (
                <>
                  <Roll n={working} />/{agents.length} working
                </>
              )}
            </span>
          )}
        </span>
      </header>
      <div
        ref={chartRef}
        data-slot="agent-org-chart-canvas"
        className="relative min-w-0"
        role="tree"
        aria-labelledby={label}
        data-active={active ? "" : undefined}
        style={
          zoom < 1
            ? {
                zoom,
              }
            : undefined
        }
        onMouseLeave={() => setHover(null)}
      >
        <svg
          data-slot="agent-org-chart-lines"
          className="pointer-events-none absolute top-0 left-0 z-0 overflow-visible"
          width={geo.w}
          height={geo.h}
          viewBox={`0 0 ${Math.max(1, geo.w)} ${Math.max(1, geo.h)}`}
          aria-hidden="true"
        >
          {lines.map((l) => (
            <g
              key={`${l.id}-${mode}`}
              className={cn(
                "transition-[color,opacity] duration-200 ease-out motion-reduce:transition-none",
                l.on
                  ? "[color:var(--aocc-edge-strong)]"
                  : active
                    ? "[color:var(--aocc-edge-dim)]"
                    : "[color:var(--aocc-edge)]",
              )}
              data-on={l.on ? "" : undefined}
            >
              <path
                d={l.d}
                pathLength={1}
                className="fill-none stroke-current [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round] [stroke-dasharray:1] motion-safe:[animation:stroke-draw_620ms_cubic-bezier(0.32,0.72,0.24,1)_backwards]"
                style={{ animationDelay: `${160 + l.i * 60}ms` }}
              />
            </g>
          ))}
          <g data-slot="agent-org-chart-lit">
            {lines
              .filter((l) => l.on)
              .map((l) => (
                <g
                  key={l.id}
                  className="[color:var(--aocc-edge-strong)] transition-[color,opacity] duration-200 ease-out motion-reduce:transition-none"
                  data-on=""
                >
                  <path
                    d={l.d}
                    className="fill-none stroke-current [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round]"
                  />
                </g>
              ))}
          </g>
          {escalations.map((e) => {
            const d = rounded(route(e.path));
            return d ? (
              <g key={e.id} data-slot="agent-org-chart-esc">
                <Trail d={d} p={progress(e.id)} />
                <Light d={d} />
              </g>
            ) : null;
          })}
          {lines.map((l) => {
            const isEsc = escLine.has(l.id);
            return (
              <g
                key={`${l.id}-${mode}`}
                className={cn(
                  "transition-[color,opacity] duration-200 ease-out motion-reduce:transition-none",
                  isEsc
                    ? "[color:var(--aocc-esc)]"
                    : l.on
                      ? "[color:var(--aocc-edge-strong)]"
                      : active
                        ? "[color:var(--aocc-edge-dim)]"
                        : "[color:var(--aocc-edge)]",
                )}
                data-on={l.on ? "" : undefined}
                data-esc={isEsc ? "" : undefined}
              >
                <path
                  className="fill-current stroke-none motion-safe:[animation:fade-in_200ms_ease_backwards]"
                  style={{ animationDelay: `${640 + l.i * 60}ms` }}
                  d={l.head}
                />
              </g>
            );
          })}
        </svg>
        <svg
          data-slot="agent-org-chart-dots"
          className="pointer-events-none absolute top-0 left-0 z-4 overflow-visible"
          width={geo.w}
          height={geo.h}
          viewBox={`0 0 ${Math.max(1, geo.w)} ${Math.max(1, geo.h)}`}
          aria-hidden="true"
        >
          {dots.map((l) => {
            const portOn = lines.some((x) => x.on && x.parent === l.parent);
            const portDim = !!(active && !chain.has(l.parent));
            const portEsc = escDot.has(l.parent);
            return (
              <circle
                key={`${l.parent}-${mode}`}
                cx={l.dot[0]}
                cy={l.dot[1]}
                r={3.25}
                className={cn(
                  "fill-card [stroke-width:1.5] transition-[stroke,opacity] duration-200 ease-out motion-safe:[animation:fade-in_240ms_ease_200ms_backwards] motion-reduce:transition-none",
                  portEsc
                    ? "[stroke:var(--aocc-esc)] opacity-100"
                    : portOn
                      ? "[stroke:var(--aocc-edge-strong)]"
                      : portDim
                        ? "[stroke:var(--aocc-edge)] opacity-50"
                        : "[stroke:var(--aocc-edge)]",
                )}
                data-on={portOn ? "" : undefined}
                data-dim={portDim ? "" : undefined}
                data-esc={portEsc ? "" : undefined}
              />
            );
          })}
        </svg>
        {roots.length === 0 && (
          <p className="px-0 py-6 text-center text-[13px] text-muted-foreground">No one here yet</p>
        )}
        <div
          data-slot="agent-org-chart-roots"
          className={cn(
            "static flex",
            mode === "tree" ? "justify-center gap-[var(--aocc-gap,14px)]" : "flex-col gap-2",
          )}
          role="none"
        >
          {roots.map(branch)}
        </div>
      </div>
      {openNode && (
        <div
          ref={popRef}
          data-slot="agent-org-chart-pop"
          className="absolute top-0 left-0 z-6 grid w-[min(284px,calc(100%-16px))] rounded-[12px] bg-popover p-3 shadow-float ring-1 ring-border/80 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 data-[side=below]:motion-safe:slide-in-from-top-1 data-[side=above]:motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
          role="dialog"
          aria-label={`${nameOf(openNode)} – details`}
          key={openNode.id}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              closeCard();
            }
          }}
          onBlur={(e) => {
            const to = e.relatedTarget as Node | null;
            if (to && !popRef.current?.contains(to) && !els.current.get(openNode.id)?.contains(to))
              setOpened(null);
          }}
        >
          {details(openNode)}
        </div>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </section>
  );
}
