"use client";

import { cva } from "class-variance-authority";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { SmallCloseIcon as CloseIcon } from "../internal/inline-icons";

/*
 * Agent Metro Map – a multi-agent run drawn as a metro map, in a single self-contained file.
 *   · every agent is a line in its own color, every step a station on it; where agents hand work over, their lines
 *     meet at an interchange – a larger white circle with a dark grey ring
 *   · lines run straight and bend at 45°, with softly rounded corners, like a real metro map
 *   · each agent rides its line as a small white train with its pixel mark; the stretch behind it is solid, the stretch
 *     ahead faint – when it moves on, the train glides to the next station, the line fills in behind it and a light
 *     runs ahead
 *   · a station waiting for a person turns amber and can be approved in its card; a failed one is red
 * The lines are listed on top. Point at a line or a station and what belongs to it comes forward; click a station or
 * a line and its card opens.
 */

export type MetroStation = {
  id: string;
  label: string;
  /** Where it sits on the map's grid – columns left to right, rows top to bottom */
  col: number;
  row: number;
  /** Where its name should go – below by default; if a line leaves the station on that side, the name moves to the
   *  next free spot around it, so it never sits on a line */
  labelSide?: "below" | "above" | "left" | "right";
  /** waiting – needs a person, amber; failed – red. Done and current follow from where the trains are */
  status?: "waiting" | "failed";
  /** In its card: what happens there */
  detail?: string;
  /** The tools used there – small overlapping logo tiles in its card */
  tools?: {
    name: string;
    logo?: ReactNode;
  }[];
  /** How long it took, in its card – "2m 10s" */
  duration?: string;
};
export type MetroLine = {
  id: string;
  /** The agent riding it */
  name: string;
  /** Its stations in order, by id */
  stations: string[];
  /** Where its train is now – by default at the first station */
  at?: string;
  /** done – the train has reached the end */
  status?: "running" | "done" | "idle";
  color?: string;
  /** The model it runs on, and its maker's logo */
  model?: string;
  logo?: ReactNode;
};
export type RunRouteMapProps = {
  lines: MetroLine[];
  stations: MetroStation[];
  title?: string;
  /** Show Approve and Reject in the card of a station that's waiting – the card closes after either */
  onApprove?: (station: MetroStation) => void;
  onReject?: (station: MetroStation) => void;
  /** A click on a station or a line – its card opens; null when it closes */
  onSelect?: (
    item:
      | {
          station: MetroStation;
        }
      | {
          line: MetroLine;
        }
      | null,
  ) => void;
  className?: string;
};

/* ---------- Helpers ---------- */

type Pt = [number, number];

/** The lines after the first take these in order – the first is the library's info blue */
const COLORS = [
  "var(--info)",
  "var(--ui-violet)",
  "var(--ui-teal)",
  "var(--chart-1)",
  "var(--ui-pink)",
  "var(--ui-indigo)",
];
/** The interchanges' ring – a dark grey in light mode, soft light grey in dark mode, never stark black/white */
const HUB_COLOR = "color-mix(in srgb, var(--foreground) 58%, var(--card))";

const TILE_CLASS =
  "grid size-[18px] flex-none place-items-center rounded-[5px] bg-card shadow-xs ring-1 ring-border/80 dark:ring-border [&>img]:size-[11px] [&>svg]:size-[11px] [&>b]:text-[9px] [&>b]:leading-none [&>b]:font-medium [&>b]:text-muted-foreground forced-colors:border forced-colors:border-[CanvasText]";

const SIDE_TRANSFORM: Record<string, string> = {
  below: "[transform:translate(-50%,12px)]",
  above: "[transform:translate(-50%,calc(-100%-12px))]",
  right: "[transform:translate(14px,-50%)]",
  left: "[transform:translate(calc(-100%-14px),-50%)]",
  "below-right": "[transform:translate(6px,8px)]",
  "below-left": "[transform:translate(calc(-100%-6px),8px)]",
  "above-right": "[transform:translate(6px,calc(-100%-8px))]",
  "above-left": "[transform:translate(calc(-100%-6px),calc(-100%-8px))]",
};

const stationNameVariants = cva(
  "absolute top-0 left-0 max-w-[120px] overflow-hidden rounded-[4px] bg-card px-[3px] py-0 text-[12px] leading-4 font-medium whitespace-nowrap text-ellipsis transition-colors duration-200 motion-reduce:transition-none",
  {
    variants: {
      state: {
        ahead: "text-muted-foreground",
        waiting: "text-warning",
        failed: "text-destructive",
        now: "text-foreground",
        done: "text-card-foreground",
      },
    },
    defaultVariants: {
      state: "done",
    },
  },
);

const chipVariants = cva(
  "max-w-full overflow-hidden rounded-[5px] px-1.5 py-px text-[11px] leading-4 whitespace-nowrap text-ellipsis forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      state: {
        default: "bg-muted text-muted-foreground",
        ahead: "bg-muted text-muted-foreground",
        now: "bg-info-soft text-info",
        done: "bg-success-soft text-success",
        waiting: "bg-warning-soft text-warning",
        failed: "bg-destructive-soft text-destructive",
      },
    },
    defaultVariants: {
      state: "default",
    },
  },
);

function Mark({
  id,
  color,
  busy,
  compact,
}: {
  id: string;
  color: string;
  busy?: boolean;
  compact?: boolean;
}) {
  return (
    <span
      data-slot="agent-metro-map-mark"
      className={cn(
        "grid flex-none place-content-center",
        compact
          ? "size-[11px] [grid-template-columns:repeat(3,2.5px)] [grid-auto-rows:2.5px] gap-px"
          : "size-4 [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px]",
      )}
      data-busy={busy ? "" : undefined}
      style={
        {
          "--ammc-c": color,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          className={cn(
            "rounded-[0.75px] [background:var(--ammc-c)]",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
            busy && "motion-safe:[animation:blink_1.2s_ease-in-out_infinite_both]",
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

/** A polyline with softly rounded corners – straight stretches stay straight, and a corner at a station stays sharp, so
 *  the line always runs through the station's middle (the station's circle hides the corner) */
const rounded = (pts: Pt[], keep?: Set<string>, r = 10) => {
  const p = pts.filter((q, i) => i === 0 || q[0] !== pts[i - 1][0] || q[1] !== pts[i - 1][1]);
  if (p.length < 2) return p.length ? `M${p[0][0]} ${p[0][1]}` : "";
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [ax, ay] = p[i - 1];
    const [bx, by] = p[i];
    const [cx, cy] = p[i + 1];
    const l1 = Math.hypot(bx - ax, by - ay);
    const l2 = Math.hypot(cx - bx, cy - by);
    const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
    if (Math.abs(cross) < 0.01 || !l1 || !l2 || keep?.has(`${bx},${by}`)) {
      d += `L${bx} ${by}`;
      continue;
    }
    const k = Math.min(r, l1 / 2, l2 / 2);
    d += `L${bx - ((bx - ax) / l1) * k} ${by - ((by - ay) / l1) * k}Q${bx} ${by} ${bx + ((cx - bx) / l2) * k} ${by + ((cy - by) / l2) * k}`;
  }
  const last = p[p.length - 1];
  return `${d}L${last[0]} ${last[1]}`;
};

/**
 * Metro routing between two stations: straight, a 45° diagonal, straight again. Out of an interchange the diagonal
 * comes first, into one last – so the straight stretch never runs along the other lines that meet there
 */
const route = (a: Pt, b: Pt, mode: "first" | "last" | "middle" = "middle"): Pt[] => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (Math.abs(dy) < 0.5 || Math.abs(dx) < 0.5) return [a, b];
  const d = Math.min(Math.abs(dy), Math.abs(dx));
  // Nearly diagonal already: one straight line from middle to middle – a bend just beside a station would make the
  // line look as if it met the circle off-centre
  if (Math.abs(Math.abs(dx) - Math.abs(dy)) < 24) return [a, b];
  const sx = Math.sign(dx);
  if (Math.abs(dx) >= Math.abs(dy) && mode === "first") return [a, [a[0] + sx * d, b[1]], b];
  if (Math.abs(dx) >= Math.abs(dy) && mode === "last") return [a, [b[0] - sx * d, a[1]], b];
  if (Math.abs(dx) >= Math.abs(dy)) {
    const mx = (a[0] + b[0]) / 2;
    return [a, [mx - (sx * d) / 2, a[1]], [mx + (sx * d) / 2, b[1]], b];
  }
  const sy = Math.sign(dy);
  const my = (a[1] + b[1]) / 2;
  return [a, [a[0], my - (sy * d) / 2], [b[0], my + (sy * d) / 2], b];
};

/** A polyline moved sideways by o px – the corners mitred, so the moved line stays parallel to the original */
const offset = (pts: Pt[], o: number): Pt[] => {
  if (!o || pts.length < 2) return pts;
  const normal = (a: Pt, b: Pt): Pt => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  };
  return pts.map((p, i) => {
    const n1 = i > 0 ? normal(pts[i - 1], p) : null;
    const n2 = i < pts.length - 1 ? normal(p, pts[i + 1]) : null;
    if (!n1 || !n2) {
      const n = (n1 ?? n2)!;
      return [p[0] + n[0] * o, p[1] + n[1] * o];
    }
    const m: Pt = [n1[0] + n2[0], n1[1] + n2[1]];
    const ml = Math.hypot(m[0], m[1]) || 1;
    const k = o / ((m[0] / ml) * n1[0] + (m[1] / ml) * n1[1] || 1);
    return [p[0] + (m[0] / ml) * k, p[1] + (m[1] / ml) * k];
  });
};

/** Lines sharing a stretch run side by side, this far apart (centre to centre) */
const GAP = 3.5;

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 12px */

/* ---------- The light running ahead of a train ---------- */

const TAIL = 64;
const LAYERS = 8;
function Light({ d, ms }: { d: string; ms: number }) {
  const refs = useRef<(SVGPathElement | null)[]>([]);
  useLayoutEffect(() => {
    const layer = refs.current.filter(Boolean) as SVGPathElement[];
    if (!layer.length || typeof layer[0].animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const len = layer[0].getTotalLength();
    const anims = layer.map((el, k) => {
      const l = (TAIL * (k + 1)) / LAYERS;
      el.style.strokeDasharray = `${l} ${len + TAIL * 2}`;
      return el.animate(
        [
          {
            strokeDashoffset: l,
          },
          {
            strokeDashoffset: -(len + TAIL) + l,
          },
        ],
        {
          duration: ms,
          easing: "cubic-bezier(0.45, 0, 0.3, 1)",
          fill: "both",
        },
      );
    });
    return () => anims.forEach((a) => a.cancel());
  }, [d, ms]);
  return (
    <g data-slot="agent-metro-map-light" className="motion-reduce:hidden">
      {Array.from(
        {
          length: LAYERS,
        },
        (_, k) => (
          <path
            key={k}
            className="fill-none stroke-white [stroke-width:2.25] [stroke-linecap:butt] [stroke-opacity:0.28] [stroke-dasharray:0_2000]"
            ref={(el) => void (refs.current[k] = el)}
            d={d}
          />
        ),
      )}
    </g>
  );
}

/* ---------- The card: in the top layer, so no edge cuts it ---------- */

function Card({
  anchor,
  bounds,
  label,
  focusIn,
  onClose,
  children,
}: {
  anchor: HTMLElement;
  bounds: {
    current: HTMLElement | null;
  };
  label: string;
  focusIn?: boolean;
  onClose: (back?: boolean) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusIn)
      (
        ref.current?.querySelector<HTMLElement>('[data-slot="agent-metro-map-btn-primary"]') ??
        ref.current?.querySelector<HTMLElement>('[data-slot="agent-metro-map-card-close"]')
      )?.focus();
  }, [focusIn]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      el.showPopover?.();
    } catch {
      /* already open */
    }
    const put = () => {
      const a = anchor.getBoundingClientRect();
      const box = (bounds.current ?? document.body).getBoundingClientRect();
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const lo = Math.max(8, box.left);
      const hi = Math.min(window.innerWidth - 8, box.right);
      const left = Math.min(Math.max(a.left + a.width / 2 - w / 2, lo), Math.max(lo, hi - w));
      let top = a.bottom + 10;
      let side = "below";
      if (top + h > window.innerHeight - 8 && a.top - 10 - h > 8) {
        top = a.top - 10 - h;
        side = "above";
      }
      el.style.left = `${Math.round(left)}px`;
      el.style.top = `${Math.round(top)}px`;
      el.dataset.side = side;
    };
    put();
    const ro = new ResizeObserver(put);
    ro.observe(el);
    window.addEventListener("scroll", put, true);
    window.addEventListener("resize", put);
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", put, true);
      window.removeEventListener("resize", put);
      try {
        el.hidePopover?.();
      } catch {
        /* already closed */
      }
    };
  }, [anchor, bounds]);
  // A click anywhere else closes it – a station or a line opens its own; Esc closes it from anywhere
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element;
      if (
        ref.current?.contains(t) ||
        anchor.contains(t) ||
        t.closest?.(
          '[data-slot="agent-metro-map-station"], [data-slot="agent-metro-map-legend-item"]',
        )
      )
        return;
      onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(true);
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [anchor, onClose]);
  return (
    <div
      ref={ref}
      popover="manual"
      role="dialog"
      aria-label={label}
      data-slot="agent-metro-map-card"
      className="fixed inset-auto m-0 grid w-[min(256px,calc(100vw-24px))] gap-2 overflow-visible rounded-md border-0 bg-popover px-2.5 pt-2.5 pb-[11px] text-left font-sans text-[12px] leading-4 tracking-[-0.15px] text-muted-foreground shadow-float ring-1 ring-border/80 antialiased [&:not(:popover-open)]:hidden [&_p]:m-0 [&_svg]:block [&_svg]:flex-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 data-[side=below]:motion-safe:slide-in-from-top-1 data-[side=above]:motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
    >
      {children}
    </div>
  );
}

/* ---------- The map ---------- */

/* Geometry, px */
const COL_MIN = 76;
const COL_MAX = 128;
const ROW = 88;
const PAD_X = 34;
const PAD_TOP = 22;
const PAD_BOTTOM = 22;
const MOVE = 1100;

/* ---------- A train ---------- */

function Train({
  id,
  color,
  busy,
  at,
  path,
  n,
  dim,
  onArrive,
}: {
  id: string;
  color: string;
  busy: boolean;
  at: Pt;
  path?: string;
  n: number;
  dim: boolean;
  onArrive: () => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const probe = useRef<SVGPathElement>(null);
  const arrive = useRef(onArrive);
  arrive.current = onArrive;
  // Gliding along the line: the point on the path for the eased progress, every frame
  useLayoutEffect(() => {
    const el = ref.current;
    const p = probe.current;
    if (!el) return;
    if (!path || !p || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.transform = `translate(${at[0]}px, ${at[1]}px) translate(-50%, -50%)`;
      if (path) arrive.current();
      return;
    }
    const len = p.getTotalLength();
    const start = performance.now();
    let raf = 0;
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / MOVE);
      const q = p.getPointAtLength(len * ease(t));
      el.style.transform = `translate(${q.x}px, ${q.y}px) translate(-50%, -50%)`;
      if (t < 1) raf = scheduleMotionFrame(step);
      else arrive.current();
    };
    raf = scheduleMotionFrame(step);
    return () => cancelMotionFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, n, at[0], at[1]]);
  return (
    <>
      {path ? (
        <svg className="absolute size-0 overflow-hidden" aria-hidden="true">
          <path ref={probe} d={path} />
        </svg>
      ) : null}
      <span
        ref={ref}
        data-slot="agent-metro-map-train"
        className="pointer-events-none absolute top-0 left-0 z-3 grid size-5 place-items-center rounded-[6px] [background:linear-gradient(color-mix(in_srgb,var(--ammc-c)_14%,transparent),color-mix(in_srgb,var(--ammc-c)_14%,transparent)),var(--card)] [box-shadow:0_0_0_0.5px_color-mix(in_srgb,var(--ammc-c)_45%,transparent),0_1px_3px_rgb(0_0_0/0.08)] transition-opacity duration-[260ms] ease-out will-change-transform data-[dim]:opacity-30 motion-reduce:transition-none"
        data-dim={dim ? "" : undefined}
        style={
          {
            "--ammc-c": color,
          } as CSSProperties
        }
        aria-hidden="true"
      >
        <Mark id={id} color={color} busy={busy} compact />
      </span>
    </>
  );
}

export function RunRouteMap({
  lines,
  stations,
  title = "Metro map",
  onApprove,
  onReject,
  onSelect,
  className,
}: RunRouteMapProps) {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // Each line's color: the first blue, then the palette
  const colors = useMemo(
    () => new Map(lines.map((l, i) => [l.id, l.color ?? COLORS[i % COLORS.length]])),
    [lines],
  );
  const layout = useMemo(() => {
    const byId = new Map<string, MetroStation>();
    stations.forEach(
      (s) =>
        !byId.has(s.id) && Number.isFinite(s.col) && Number.isFinite(s.row) && byId.set(s.id, s),
    );
    const list = [...byId.values()];
    const cols = list.length
      ? Math.max(...list.map((s) => s.col)) - Math.min(...list.map((s) => s.col))
      : 0;
    const rows = list.length
      ? Math.max(...list.map((s) => s.row)) - Math.min(...list.map((s) => s.row))
      : 0;
    const c0 = list.length ? Math.min(...list.map((s) => s.col)) : 0;
    const r0 = list.length ? Math.min(...list.map((s) => s.row)) : 0;
    // The columns spread over the width; short of room the map scales down to fit
    const room = w || 800;
    const colW = cols ? Math.max(COL_MIN, Math.min(COL_MAX, (room - PAD_X * 2) / cols)) : COL_MAX;
    const width = PAD_X * 2 + cols * colW;
    // Room for the names: above the top row if any sit above, below the bottom row if any sit below
    const top = PAD_TOP + (list.some((s) => s.row === r0 && s.labelSide === "above") ? 30 : 0);
    const bottom =
      PAD_BOTTOM +
      (list.some((s) => s.row === r0 + rows && (s.labelSide ?? "below") === "below") ? 30 : 0);
    const height = top + rows * ROW + bottom;
    // Whole pixels, so every line runs exactly through the middle of its stations
    const at = (s: MetroStation): Pt => [
      Math.round(PAD_X + (s.col - c0) * colW),
      Math.round(top + (s.row - r0) * ROW),
    ];
    // Each line: its stations that exist, in order, and the points of its route
    const shown = lines
      .map((l) => ({
        l,
        ids: l.stations.filter((id, i, all) => byId.has(id) && all.indexOf(id) === i),
      }))
      .filter((o) => o.ids.length > 0);
    // Stations on two lines or more are interchanges – lines leave and enter them on a diagonal
    const count = new Map<string, number>();
    shown.forEach(({ ids }) => ids.forEach((id) => count.set(id, (count.get(id) ?? 0) + 1)));
    const hub = (id: string) => (count.get(id) ?? 0) > 1;
    // Who runs between which two stations – lines sharing a stretch run side by side there, like on a real metro map
    const pairKey = (a: string, b: string) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);
    const users = new Map<string, string[]>();
    shown.forEach(({ l, ids }) =>
      ids.slice(1).forEach((id, i) => {
        const k = pairKey(ids[i], id);
        if (!users.get(k)?.includes(l.id)) users.set(k, [...(users.get(k) ?? []), l.id]);
      }),
    );
    const routes = new Map(
      shown.map(({ l, ids }) => {
        // The points of the whole line, and where each station sits among them
        const pts: Pt[] = [at(byId.get(ids[0])!)];
        const idx: number[] = [0];
        ids.slice(1).forEach((id, i) => {
          const from = ids[i];
          // Every line between the same two stations takes the same route – drawn from the lower id to the higher
          const [a, b] = from < id ? [from, id] : [id, from];
          let seg = route(
            at(byId.get(a)!),
            at(byId.get(b)!),
            hub(b) ? "last" : hub(a) ? "first" : "middle",
          );
          const share = users.get(pairKey(a, b)) ?? [l.id];
          seg = offset(seg, (share.indexOf(l.id) - (share.length - 1) / 2) * GAP);
          if (from !== a) seg = [...seg].reverse();
          // Side by side on this stretch, centred again at the station – the station's circle hides the step
          if (seg[0][0] !== pts[pts.length - 1][0] || seg[0][1] !== pts[pts.length - 1][1])
            pts.push(seg[0]);
          pts.push(...seg.slice(1));
          idx.push(pts.length - 1);
        });
        const pos = Math.max(0, ids.indexOf(l.at ?? ids[0]));
        return [
          l.id,
          {
            l,
            ids,
            pts,
            idx,
            pos,
          },
        ];
      }),
    );
    // How many lines pass each station – two or more make an interchange
    const through = new Map<string, string[]>();
    shown.forEach(({ l, ids }) =>
      ids.forEach((id) => through.set(id, [...(through.get(id) ?? []), l.id])),
    );
    const fit = w && width > w ? w / width : 1;
    const keep = new Set(list.map((s) => at(s).join(",")));
    // Which way the lines leave each station – in eighths of a turn, 0 east, 2 south, 4 west, 6 north
    const ways = new Map<string, Set<number>>();
    routes.forEach((r) =>
      r.ids.forEach((id, i) => {
        const c = r.pts[r.idx[i]];
        const set = ways.get(id) ?? new Set<number>();
        // The way the line really goes – past any short stub hidden under the circle
        for (const step of [-1, 1]) {
          let k = r.idx[i] + step;
          while (r.pts[k] && Math.hypot(r.pts[k][0] - c[0], r.pts[k][1] - c[1]) < 14) k += step;
          const n = r.pts[k];
          if (!n) continue;
          set.add(((Math.round(Math.atan2(n[1] - c[1], n[0] - c[0]) / (Math.PI / 4)) % 8) + 8) % 8);
        }
        ways.set(id, set);
      }),
    );
    // Each spot around a station, and the ways a line would run through a name put there
    const SPOTS: [string, number[]][] = [
      ["below", [1, 2, 3]],
      ["above", [5, 6, 7]],
      ["right", [0]],
      ["left", [4]],
      ["below-right", [1]],
      ["below-left", [3]],
      ["above-right", [7]],
      ["above-left", [5]],
    ];
    // Where a name would sit for each spot – a box around its text, estimated from its length
    type Box = [number, number, number, number];
    const box = (st: MetroStation, spot: string): Box => {
      const [x, y] = at(st);
      const w = Math.min(126, Array.from(st.label).length * 6.6 + 6);
      const h = 16;
      const place: Record<string, [number, number]> = {
        below: [x - w / 2, y + 12],
        above: [x - w / 2, y - 12 - h],
        right: [x + 14, y - h / 2],
        left: [x - 14 - w, y - h / 2],
        "below-right": [x + 6, y + 8],
        "below-left": [x - 6 - w, y + 8],
        "above-right": [x + 6, y - 8 - h],
        "above-left": [x - 6 - w, y - 8 - h],
      };
      const [bx, by] = place[spot];
      return [bx, by, w, h];
    };
    const hits = (a: Box, b: Box) =>
      a[0] < b[0] + b[2] + 4 &&
      b[0] < a[0] + a[2] + 4 &&
      a[1] < b[1] + b[3] + 2 &&
      b[1] < a[1] + a[3] + 2;
    const placed: Box[] = [];
    // The stations' circles count as taken too
    const dots: Box[] = list.map((st) => {
      const [x, y] = at(st);
      return [x - 6, y - 6, 12, 12];
    });
    const side = new Map<string, string>();
    list.forEach((st, i) => {
      const taken = ways.get(st.id) ?? new Set<number>();
      const want = st.labelSide ?? "below";
      const order = [want, ...SPOTS.map(([n]) => n).filter((n) => n !== want)];
      const clear = (n: string) => !SPOTS.find(([k]) => k === n)![1].some((d) => taken.has(d));
      const roomy = (n: string) => {
        const b = box(st, n);
        const touch = (d: Box) =>
          b[0] < d[0] + d[2] && d[0] < b[0] + b[2] && b[1] < d[1] + d[3] && d[1] < b[1] + b[3];
        return !placed.some((o) => hits(o, b)) && !dots.some((d, j) => j !== i && touch(d));
      };
      // Free of lines and of other names first, then free of lines, then what it asked for
      const pick = order.find((n) => clear(n) && roomy(n)) ?? order.find(clear) ?? want;
      side.set(st.id, pick);
      placed.push(box(st, pick));
    });
    return {
      byId,
      list,
      routes,
      through,
      width,
      height,
      fit,
      at,
      keep,
      side,
    };
  }, [lines, stations, w]);

  // When a train moves on: it glides from the station it was at to the new one, the line fills in behind it
  const prev = useRef(new Map<string, number>());
  const [moving, setMoving] = useState<
    Map<
      string,
      {
        from: number;
        to: number;
        n: number;
      }
    >
  >(new Map());
  useEffect(() => {
    const next = new Map(moving);
    let changed = false;
    layout.routes.forEach((r, id) => {
      const before = prev.current.get(id);
      if (before !== undefined && r.pos > before) {
        next.set(id, {
          from: before,
          to: r.pos,
          n: (moving.get(id)?.n ?? 0) + 1,
        });
        changed = true;
      } else if (before !== undefined && r.pos < before) {
        next.delete(id);
        changed = true;
      }
      prev.current.set(id, r.pos);
    });
    if (changed) setMoving(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);
  const done = useCallback((id: string, n: number) => {
    setMoving((m) => {
      if (m.get(id)?.n !== n) return m;
      const next = new Map(m);
      next.delete(id);
      return next;
    });
  }, []);

  // Pointing at a line or a station brings it forward
  const [hover, setHover] = useState<{
    line?: string;
    station?: string;
  } | null>(null);
  const [open, setOpen] = useState<{
    kind: "station" | "line";
    id: string;
    el: HTMLElement;
    kb?: boolean;
  } | null>(null);
  const close = useCallback(
    (back?: boolean) => {
      setOpen((o) => {
        if (back && o) scheduleMotionFrame(() => o.el.focus());
        if (o) onSelect?.(null);
        return null;
      });
    },
    [onSelect],
  );
  const focusLine = hover?.line ?? (open?.kind === "line" ? open.id : undefined);
  const focusStation = hover?.station ?? (open?.kind === "station" ? open.id : undefined);
  const lineLit = (id: string) =>
    focusLine
      ? focusLine === id
      : focusStation
        ? !!layout.through.get(focusStation)?.includes(id)
        : false;
  const anyFocus = !!focusLine || !!focusStation;

  // A station's state: waiting or failed if it says so, current if a train is there, done if one has passed it
  const stationState = (s: MetroStation) => {
    if (s.status) return s.status;
    let now = false;
    let passed = false;
    for (const r of layout.routes.values()) {
      const i = r.ids.indexOf(s.id);
      if (i < 0) continue;
      if (i === r.pos && r.l.status !== "done" && r.l.status !== "idle") now = true;
      else if (i < r.pos || (i === r.pos && r.l.status === "done")) passed = true;
    }
    return now ? ("now" as const) : passed ? ("done" as const) : ("ahead" as const);
  };
  const progress = (r: { ids: string[]; pos: number; l: MetroLine }) =>
    r.l.status === "done" ? r.ids.length : r.pos;
  const openStation = open?.kind === "station" ? layout.byId.get(open.id) : undefined;
  const openLine = open?.kind === "line" ? layout.routes.get(open.id) : undefined;

  return (
    <section
      ref={root}
      data-slot="agent-metro-map"
      className={cn(
        "relative box-border grid w-full gap-4 rounded-panel bg-card px-[22px] pt-5 pb-[18px] text-left font-sans text-[13px] leading-5 tracking-[-0.15px] text-muted-foreground shadow-card ring-1 ring-border/70 antialiased [&_b]:font-medium [&_b]:text-foreground [&_p]:m-0 [&_svg]:block [&_svg]:flex-none forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      aria-label={title}
    >
      <div
        data-slot="agent-metro-map-head"
        className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2"
      >
        <b
          className="min-w-[min(140px,100%)] flex-1 overflow-hidden whitespace-nowrap text-ellipsis"
          dir="auto"
        >
          {title}
        </b>
        <ul
          data-slot="agent-metro-map-legend"
          className="m-0 flex list-none flex-wrap gap-1.5 p-0"
          aria-label="Lines"
        >
          {[...layout.routes.values()].map((r) => {
            const c = colors.get(r.l.id)!;
            const here = layout.byId.get(r.ids[r.pos]);
            const isOpen = open?.kind === "line" && open.id === r.l.id;
            return (
              <li key={r.l.id}>
                <ControlButton
                  type="button"
                  data-slot="agent-metro-map-legend-item"
                  className="inline-flex h-7 max-w-[220px] cursor-pointer items-center gap-[7px] rounded-[7px] border-0 bg-card pr-2 pl-[9px] font-inherit text-[12px] font-medium tracking-inherit text-foreground shadow-xs ring-1 ring-border/75 transition-[box-shadow,opacity] duration-200 hover:shadow-card hover:ring-input aria-[expanded=true]:shadow-card aria-[expanded=true]:ring-input data-[dim]:opacity-45 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]"
                  style={
                    {
                      "--ammc-c": c,
                    } as CSSProperties
                  }
                  data-dim={anyFocus && !lineLit(r.l.id) ? "" : undefined}
                  aria-expanded={isOpen}
                  aria-label={`${r.l.name} line${r.l.model ? `, ${r.l.model}` : ""} – ${r.l.status === "done" ? "arrived" : `at ${here?.label ?? "the start"}`}, ${progress(r)} of ${r.ids.length} stations`}
                  onPointerEnter={() =>
                    setHover({
                      line: r.l.id,
                    })
                  }
                  onPointerLeave={() => setHover(null)}
                  onFocus={() =>
                    setHover({
                      line: r.l.id,
                    })
                  }
                  onBlur={() => setHover(null)}
                  onClick={(e) => {
                    const el = e.currentTarget;
                    const next = isOpen
                      ? null
                      : {
                          kind: "line" as const,
                          id: r.l.id,
                          el,
                          kb: e.detail === 0,
                        };
                    setOpen(next);
                    onSelect?.(
                      next
                        ? {
                            line: r.l,
                          }
                        : null,
                    );
                  }}
                >
                  <span
                    className="h-[3px] w-3 flex-none rounded-[2px] [background:var(--ammc-c)]"
                    aria-hidden="true"
                  />
                  <span
                    className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                    dir="auto"
                  >
                    {r.l.name}
                  </span>
                  {r.l.logo ? (
                    <span className={TILE_CLASS} aria-hidden="true">
                      {r.l.logo}
                    </span>
                  ) : null}
                </ControlButton>
              </li>
            );
          })}
        </ul>
      </div>
      <div ref={track} data-slot="agent-metro-map-track" className="min-w-0 overflow-hidden">
        {layout.list.length ? (
          <div
            data-slot="agent-metro-map-canvas"
            className="relative mx-auto my-0 [direction:ltr]"
            style={
              {
                width: layout.width,
                height: layout.height,
                zoom: layout.fit < 1 ? layout.fit : undefined,
              } as CSSProperties
            }
            data-focus={anyFocus ? "" : undefined}
          >
            <svg
              data-slot="agent-metro-map-lines"
              className="pointer-events-none absolute inset-0 overflow-visible"
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              aria-hidden="true"
            >
              {[...layout.routes.values()].map((r, i) => {
                const c = colors.get(r.l.id)!;
                const mv = moving.get(r.l.id);
                const behindTo = mv
                  ? mv.from
                  : progress(r) >= r.ids.length
                    ? r.ids.length - 1
                    : r.pos;
                const behind = r.pts.slice(0, r.idx[behindTo] + 1);
                const grow = mv ? r.pts.slice(r.idx[mv.from], r.idx[mv.to] + 1) : null;
                const lit = lineLit(r.l.id);
                return (
                  <g
                    key={r.l.id}
                    data-slot="agent-metro-map-line"
                    className={cn(
                      "transition-opacity duration-[260ms] ease-out motion-safe:[animation:fade-in_500ms_ease_backwards] motion-reduce:transition-none",
                      anyFocus && !lit && "opacity-25",
                    )}
                    data-lit={lit ? "" : undefined}
                    style={
                      {
                        "--ammc-c": c,
                        animationDelay: `${80 + i * 90}ms`,
                      } as CSSProperties
                    }
                  >
                    <path
                      className="fill-none [stroke:var(--ammc-c)] [stroke-width:2.25] [stroke-linecap:round] [stroke-linejoin:round] [stroke-opacity:0.24]"
                      d={rounded(r.pts, layout.keep)}
                    />
                    {behind.length > 1 ? (
                      <path
                        className="fill-none [stroke:var(--ammc-c)] [stroke-width:2.25] [stroke-linecap:round] [stroke-linejoin:round]"
                        d={rounded(behind, layout.keep)}
                      />
                    ) : null}
                    {grow && grow.length > 1 ? (
                      <>
                        <path
                          key={`g${mv!.n}`}
                          className="fill-none [stroke:var(--ammc-c)] [stroke-width:2.25] [stroke-linecap:round] [stroke-linejoin:round] [stroke-dasharray:1] motion-safe:[animation:stroke-draw_ease-in-out_both]"
                          d={rounded(grow, layout.keep)}
                          pathLength={1}
                          style={{
                            animationDuration: `${MOVE}ms`,
                          }}
                        />
                        <Light key={`l${mv!.n}`} d={rounded(grow, layout.keep)} ms={MOVE + 200} />
                      </>
                    ) : null}
                  </g>
                );
              })}
              {layout.list.map((s) => {
                const [x, y] = layout.at(s);
                const via = layout.through.get(s.id) ?? [];
                const big = via.length > 1;
                const state = stationState(s);
                const lit = focusStation === s.id || (focusLine ? via.includes(focusLine) : false);
                const isOpen = open?.kind === "station" && open.id === s.id;
                const dim = anyFocus && !lit;
                return (
                  <circle
                    key={s.id}
                    data-slot="agent-metro-map-ring"
                    className={cn(
                      "fill-card [stroke:var(--ammc-c)] [stroke-width:2] [transform-box:fill-box] [transform-origin:center] transition-[transform,stroke,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:[animation:fade-in_400ms_ease_300ms_backwards] motion-reduce:transition-none",
                      (lit || isOpen) && "scale-[1.15]",
                      dim && "opacity-35",
                      state === "ahead" &&
                        (big
                          ? "[stroke:color-mix(in_srgb,var(--ammc-c)_40%,var(--card))]"
                          : "[stroke:color-mix(in_srgb,var(--ammc-c)_30%,var(--card))]"),
                      state === "waiting" &&
                        "[fill:color-mix(in_srgb,var(--warning)_18%,var(--card))] stroke-warning [stroke-width:2.5] motion-safe:[animation:pulse-soft_2s_ease-in-out_infinite]",
                      state === "failed" &&
                        "[fill:color-mix(in_srgb,var(--destructive)_14%,var(--card))] stroke-destructive",
                    )}
                    cx={x}
                    cy={y}
                    r={5}
                    data-big={big ? "" : undefined}
                    data-state={state}
                    data-lit={lit ? "" : undefined}
                    data-open={isOpen ? "" : undefined}
                    data-dim={dim ? "" : undefined}
                    style={
                      {
                        "--ammc-c": via.length === 1 ? colors.get(via[0]) : HUB_COLOR,
                      } as CSSProperties
                    }
                  />
                );
              })}
            </svg>
            {layout.list.map((s) => {
              const [x, y] = layout.at(s);
              const via = layout.through.get(s.id) ?? [];
              const big = via.length > 1;
              const state = stationState(s);
              const isOpen = open?.kind === "station" && open.id === s.id;
              const lit = focusStation === s.id || (focusLine ? via.includes(focusLine) : false);
              const c = via.length === 1 ? colors.get(via[0])! : HUB_COLOR;
              const names = via.map((id) => layout.routes.get(id)?.l.name).filter(Boolean);
              const sideKey = layout.side.get(s.id) ?? "below";
              return (
                <ControlButton
                  key={s.id}
                  type="button"
                  data-slot="agent-metro-map-station"
                  className="group/station absolute z-2 block size-0 cursor-pointer border-0 bg-transparent p-0 font-inherit tracking-inherit transition-opacity duration-[260ms] ease-out focus-visible:outline-none data-[dim]:opacity-35 motion-safe:[animation:fade-in_400ms_ease_300ms_backwards] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                  data-big={big ? "" : undefined}
                  data-state={state}
                  data-side={sideKey}
                  data-lit={lit ? "" : undefined}
                  data-dim={anyFocus && !lit ? "" : undefined}
                  style={
                    {
                      left: x,
                      top: y,
                      "--ammc-c": c,
                    } as CSSProperties
                  }
                  aria-expanded={isOpen}
                  aria-label={`${s.label}${big ? " – interchange" : ""}, ${names.join(" and ")} line${names.length > 1 ? "s" : ""}, ${state === "now" ? "a train is here" : state === "done" ? "passed" : state === "waiting" ? "waiting for you" : state === "failed" ? "failed" : "not reached yet"}`}
                  onPointerEnter={() =>
                    setHover({
                      station: s.id,
                    })
                  }
                  onPointerLeave={() => setHover(null)}
                  onFocus={() =>
                    setHover({
                      station: s.id,
                    })
                  }
                  onBlur={() => setHover(null)}
                  onClick={(e) => {
                    const el = e.currentTarget;
                    const next = isOpen
                      ? null
                      : {
                          kind: "station" as const,
                          id: s.id,
                          el,
                          kb: e.detail === 0,
                        };
                    setOpen(next);
                    onSelect?.(
                      next
                        ? {
                            station: s,
                          }
                        : null,
                    );
                  }}
                >
                  <span
                    data-slot="agent-metro-map-dot"
                    className="absolute -top-[7px] -left-[7px] size-3.5 rounded-full group-focus-visible/station:outline-2 group-focus-visible/station:outline-offset-2 group-focus-visible/station:outline-ring [@media(pointer:coarse)]:-top-[11px] [@media(pointer:coarse)]:-left-[11px] [@media(pointer:coarse)]:size-[22px]"
                  />
                  <span
                    data-slot="agent-metro-map-name"
                    className={cn(stationNameVariants({ state }), SIDE_TRANSFORM[sideKey])}
                    dir="auto"
                  >
                    {s.label}
                  </span>
                </ControlButton>
              );
            })}
            {[...layout.routes.values()].map((r) => {
              const c = colors.get(r.l.id)!;
              const mv = moving.get(r.l.id);
              // No train on a line that hasn't started or has arrived – unless it's still gliding in
              if (!mv && (r.l.status === "idle" || r.l.status === "done")) return null;
              return (
                <Train
                  key={r.l.id}
                  id={r.l.id}
                  color={c}
                  busy={r.l.status !== "done" && r.l.status !== "idle"}
                  at={r.pts[r.idx[r.pos]]}
                  path={
                    mv
                      ? rounded(r.pts.slice(r.idx[mv.from], r.idx[mv.to] + 1), layout.keep)
                      : undefined
                  }
                  n={mv?.n ?? 0}
                  dim={anyFocus && !lineLit(r.l.id)}
                  onArrive={() => mv && done(r.l.id, mv.n)}
                />
              );
            })}
          </div>
        ) : (
          <p className="px-0 py-6 text-center text-[13px] text-muted-foreground">No lines yet</p>
        )}
      </div>
      {openStation && open ? (
        <Card
          anchor={open.el}
          bounds={root}
          label={openStation.label}
          focusIn={open.kb}
          onClose={close}
        >
          {(() => {
            const via = layout.through.get(openStation.id) ?? [];
            const state = stationState(openStation);
            const label = {
              now: "Train here",
              done: "Passed",
              ahead: "Not reached",
              waiting: "Waiting for you",
              failed: "Failed",
            }[state];
            return (
              <>
                <div className="flex min-h-5 min-w-0 items-center gap-1">
                  <span className={chipVariants({ state: "default" })}>
                    {via.length > 1 ? "Interchange" : "Station"}
                  </span>
                  <span className={chipVariants({ state })} data-state={state}>
                    {label}
                  </span>
                  {openStation.duration ? (
                    <span className="whitespace-nowrap text-muted-foreground tabular-nums">
                      {openStation.duration}
                    </span>
                  ) : null}
                  <ControlButton
                    type="button"
                    data-slot="agent-metro-map-card-close"
                    className="-my-0.5 -mr-1 ml-auto grid size-[22px] flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground hover:bg-muted hover:text-foreground [@media(pointer:coarse)]:size-7 [-webkit-tap-highlight-color:transparent]"
                    aria-label="Close"
                    onClick={() => close(true)}
                  >
                    <CloseIcon />
                  </ControlButton>
                </div>
                <p
                  className="wrap-anywhere text-[13px] leading-[18px] font-medium text-foreground"
                  dir="auto"
                >
                  {openStation.label}
                </p>
                {openStation.detail ? (
                  <p className="line-clamp-4 wrap-anywhere" dir="auto">
                    {openStation.detail}
                  </p>
                ) : null}
                <ul
                  className="m-0 grid list-none gap-1 border-t border-border/70 px-0 pt-2 pb-0"
                  aria-label="Lines"
                >
                  {via.map((id) => {
                    const r = layout.routes.get(id)!;
                    const i = r.ids.indexOf(openStation.id);
                    return (
                      <li
                        key={id}
                        className="flex min-w-0 items-center gap-1.5"
                        style={
                          {
                            "--ammc-c": colors.get(id),
                          } as CSSProperties
                        }
                      >
                        <span
                          className="h-[3px] w-3 flex-none rounded-[2px] [background:var(--ammc-c)]"
                          aria-hidden="true"
                        />
                        <span
                          className="min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-popover-foreground"
                          dir="auto"
                        >
                          {r.l.name}
                        </span>
                        <span className="ml-auto flex-none text-muted-foreground tabular-nums">
                          stop {i + 1} of {r.ids.length}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {openStation.tools?.length ? (
                  <ul
                    className="m-0 grid list-none gap-1 border-t border-border/70 px-0 pt-2 pb-0"
                    aria-label="Tools"
                  >
                    {openStation.tools.map((t, k) => (
                      <li
                        key={k}
                        className="flex min-w-0 items-center gap-1.5 text-popover-foreground"
                      >
                        <span className={TILE_CLASS} aria-hidden="true">
                          {t.logo ?? <b>{Array.from(t.name)[0]?.toUpperCase()}</b>}
                        </span>
                        <span
                          className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                          dir="auto"
                        >
                          {t.name}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {state === "waiting" && (onApprove || onReject) ? (
                  <div className="flex justify-end gap-1.5 border-t border-border/70 pt-2">
                    {onReject ? (
                      <ControlButton
                        type="button"
                        data-slot="agent-metro-map-btn"
                        className="inline-flex h-7 cursor-pointer items-center rounded-sm border-0 bg-card px-2.5 py-0 font-inherit text-[13px] font-medium tracking-inherit text-foreground shadow-xs ring-1 ring-border/80 transition-[box-shadow,opacity] duration-150 hover:shadow-card hover:ring-input motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]"
                        onClick={() => {
                          onReject(openStation);
                          close(true);
                        }}
                      >
                        Reject
                      </ControlButton>
                    ) : null}
                    {onApprove ? (
                      <ControlButton
                        type="button"
                        data-slot="agent-metro-map-btn-primary"
                        className="inline-flex h-7 cursor-pointer items-center rounded-sm border-0 bg-primary px-2.5 py-0 font-inherit text-[13px] font-medium tracking-inherit text-primary-foreground shadow-none transition-opacity duration-150 hover:opacity-[0.88] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[Highlight]"
                        onClick={() => {
                          onApprove(openStation);
                          close(true);
                        }}
                      >
                        Approve
                      </ControlButton>
                    ) : null}
                  </div>
                ) : null}
              </>
            );
          })()}
        </Card>
      ) : null}
      {openLine && open ? (
        <Card
          anchor={open.el}
          bounds={root}
          label={`${openLine.l.name} line`}
          focusIn={open.kb}
          onClose={close}
        >
          <div className="flex min-h-5 min-w-0 items-center gap-1">
            <Mark
              id={openLine.l.id}
              color={colors.get(openLine.l.id)!}
              busy={openLine.l.status !== "done" && openLine.l.status !== "idle"}
            />
            <p
              className="min-w-0 flex-1 overflow-hidden pl-0.5 text-[13px] leading-5 font-medium whitespace-nowrap text-ellipsis text-foreground"
              dir="auto"
            >
              {openLine.l.name}
            </p>
            <ControlButton
              type="button"
              data-slot="agent-metro-map-card-close"
              className="-my-0.5 -mr-1 ml-auto grid size-[22px] flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground hover:bg-muted hover:text-foreground [@media(pointer:coarse)]:size-7 [-webkit-tap-highlight-color:transparent]"
              aria-label="Close"
              onClick={() => close(true)}
            >
              <CloseIcon />
            </ControlButton>
          </div>
          {openLine.l.model ? (
            <p className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
              {openLine.l.logo ? (
                <span className={TILE_CLASS} aria-hidden="true">
                  {openLine.l.logo}
                </span>
              ) : null}
              <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis" dir="auto">
                {openLine.l.model}
              </span>
            </p>
          ) : null}
          <ol
            data-slot="agent-metro-map-card-stops"
            className="relative m-0 grid list-none gap-0.5 border-t border-border/70 px-0 pt-2 pb-0"
            style={
              {
                "--ammc-c": colors.get(openLine.l.id),
              } as CSSProperties
            }
          >
            {openLine.ids.map((id, i) => {
              const s = layout.byId.get(id)!;
              const prog = progress(openLine);
              const passed = i < prog;
              const here = i === openLine.pos && openLine.l.status !== "done";
              const prevPassed = i > 0 && i - 1 < prog;
              return (
                <li
                  key={id}
                  className={cn(
                    "relative flex min-h-5 items-center gap-2 pl-0.5",
                    passed || here ? "text-popover-foreground" : "text-muted-foreground",
                    i > 0 &&
                      "before:absolute before:-top-[9px] before:left-[6px] before:h-[14px] before:w-[3px] before:rounded-[2px] before:content-['']",
                    i > 0 &&
                      (prevPassed
                        ? "before:[background:var(--ammc-c)]"
                        : "before:[background:color-mix(in_srgb,var(--ammc-c)_28%,var(--popover))]"),
                  )}
                  data-passed={passed ? "" : undefined}
                  data-here={here ? "" : undefined}
                >
                  <span
                    className={cn(
                      "relative z-1 size-[11px] flex-none rounded-full bg-popover",
                      passed || here
                        ? "[box-shadow:inset_0_0_0_2.5px_var(--ammc-c)]"
                        : "[box-shadow:inset_0_0_0_2.5px_color-mix(in_srgb,var(--ammc-c)_30%,var(--popover))]",
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={cn(
                      "min-w-0 overflow-hidden whitespace-nowrap text-ellipsis",
                      here && "font-medium",
                    )}
                    dir="auto"
                  >
                    {s.label}
                  </span>
                  {here ? (
                    <span className={chipVariants({ state: "now" })} data-state="now">
                      Now
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </Card>
      ) : null}
    </section>
  );
}

export default RunRouteMap;
