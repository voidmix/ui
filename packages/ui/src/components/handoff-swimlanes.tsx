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
import { scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { CloseIcon } from "../internal/inline-icons";

/*
 * Handoff Swimlanes – who does what in an agent run, and where the work changes hands, in a single self-contained file.
 *   · each task is a box in the lane of whoever does it, in the order the work happens, left to right
 *   · a handoff is an arrow from one box to the next – across lanes when the work changes hands
 *   · an approval is a diamond; the run starts at a thin circle and ends at a thick one
 *   · done boxes are quiet, the running one shimmers in its agent's color, waiting is amber, failed is red
 *   · a light runs along every handoff that's happening right now
 * Click a box, a diamond or a lane and its card opens under it – an approval waiting for you can be approved right there.
 */

export type SwimLane = {
  id: string;
  name: string;
  /** person – you or a teammate, the full pixel mark; agent – its own pixel mark; tool – its logo */
  kind?: "person" | "agent" | "tool";
  /** What it does here – "Plans", "Writes code" */
  role?: string;
  /** A logo instead of the pixel mark – e.g. the tool's */
  logo?: ReactNode;
  /** The agent's color – by default the first agent is blue, the others take the palette in order */
  color?: string;
  /** A line on what it does, in its card */
  description?: string;
};

export type SwimStatus = "queued" | "active" | "waiting" | "done" | "failed" | "skipped";

export type SwimTask = {
  id: string;
  /** The lane it sits in */
  lane: string;
  title: string;
  /** queued by default */
  status?: SwimStatus;
  /** task – a box; gate – an approval diamond; start / end – the run's start and end circles */
  kind?: "task" | "gate" | "start" | "end";
  /** The tasks that hand over to this one – by default the one before it in the list; [] starts a new branch */
  after?: string[];
  /** How long it took or has been running – "2m 10s" */
  duration?: string;
  /** In its card: what it did, what came out, why it failed */
  detail?: string;
};

export type HandoffSwimlanesProps = {
  lanes: SwimLane[];
  tasks: SwimTask[];
  title?: string;
  /** A click or Enter on a task – its card opens; null when it closes */
  onSelect?: (task: SwimTask | null) => void;
  /** Shows Approve and Reject in the card of a gate that's waiting */
  onApprove?: (task: SwimTask) => void;
  onReject?: (task: SwimTask) => void;
  /** Height of a lane in px – 60 by default, 48 at least; lower it when the diagram shares the page with more */
  laneHeight?: number;
  /** Room in px the diagram may fill in height – when the width alone would scale it down, it grows back into this room (up to its own size) and scrolls sideways instead */
  fitHeight?: number;
  className?: string;
};

/* ---------- Helpers ---------- */

type Node = {
  t: SwimTask;
  status: SwimStatus;
  kind: NonNullable<SwimTask["kind"]>;
  col: number;
  lane: number;
  x: number;
  y: number;
  w: number;
};

type Edge = {
  from: Node;
  to: Node;
  d: string;
  head: string;
  state: "done" | "live" | "next";
};

/** The agents after the first take these in order */
const COLORS = [
  "var(--ui-violet)",
  "var(--ui-cyan)",
  "var(--success)",
  "var(--ui-pink)",
  "var(--ui-indigo)",
  "var(--ui-teal)",
];

const STATUS: Record<SwimStatus, string> = {
  queued: "Queued",
  active: "Running",
  waiting: "Waiting",
  done: "Done",
  failed: "Failed",
  skipped: "Skipped",
};

const KIND: Record<NonNullable<SwimLane["kind"]>, string> = {
  person: "Person",
  agent: "Agent",
  tool: "Tool",
};

/* Geometry, px */
const LANE_HEIGHT = 60;
const BOX_W = 104;
const COL = 136;
const GATE_COL = 64;
/** The start sits at the left of its column, the end at the right of a wider one */
const START_COL = 30;
const END_COL = 64;
const DIAMOND = 26;
const EVENT = 18;

const stateBadgeVariants = cva(
  "inline-flex h-5 items-center gap-[5px] rounded-[5px] px-[7px] font-medium whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      state: {
        queued: "bg-muted text-muted-foreground",
        active: "bg-info-soft text-info",
        waiting: "bg-warning-soft text-warning",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
      },
    },
    defaultVariants: {
      state: "queued",
    },
  },
);

const chipVariants = cva(
  "max-w-full overflow-hidden rounded-[5px] px-1.5 py-px text-[11px] leading-4 whitespace-nowrap text-ellipsis forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        default: "bg-muted text-muted-foreground",
        queued: "bg-muted text-muted-foreground",
        skipped: "bg-muted text-muted-foreground",
        active: "bg-info-soft text-info",
        done: "bg-success-soft text-success",
        waiting: "bg-warning-soft text-warning",
        failed: "bg-destructive-soft text-destructive",
      },
    },
    defaultVariants: {
      status: "default",
    },
  },
);

/* ---------- Marks and icons ---------- */

function Mark({
  lane,
  busy,
  color,
  size = "default",
}: {
  lane: SwimLane;
  busy?: boolean;
  color: string;
  size?: "default" | "md" | "sm";
}) {
  if (lane.logo) {
    return (
      <span
        data-slot="handoff-swimlanes-logo"
        className={cn(
          "flex-none place-items-center",
          size === "sm"
            ? "inline-grid mt-[1.5px] me-[5px] size-3 align-top [&_svg]:size-3 [&_img]:size-3"
            : "grid size-4 [&_svg]:size-3.5 [&_img]:size-3.5",
        )}
      >
        {lane.logo}
      </span>
    );
  }
  const cells = lane.kind === "person" ? Array(9).fill(1) : pixelPattern(lane.id);
  const isBusy = Boolean(busy && lane.kind !== "person");
  return (
    <span
      data-slot="handoff-swimlanes-mark"
      className={cn(
        "flex-none place-content-center",
        size === "sm"
          ? "inline-grid mt-[1.5px] me-[5px] size-3 align-top grid-cols-[repeat(3,2.5px)] auto-rows-[2.5px] gap-[1px]"
          : size === "md"
            ? "grid size-3.5 grid-cols-[repeat(3,2.5px)] auto-rows-[2.5px] gap-[1.25px]"
            : "grid size-4 grid-cols-[repeat(3,3px)] auto-rows-[3px] gap-[1.5px]",
      )}
      data-busy={isBusy ? "" : undefined}
      style={{ "--lane-c": color } as CSSProperties}
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-[var(--lane-c)]",
            on ? "opacity-100" : isBusy ? "opacity-[0.16]" : "opacity-0",
            isBusy && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
}

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 12px */
const Glyph = ({
  status,
  inline,
  className,
}: {
  status: SwimStatus;
  inline?: boolean;
  className?: string;
}) => {
  const cls = cn(
    "block flex-none",
    inline ? "inline-grid mt-[1.5px] me-[5px] size-3 align-top" : "inline-block",
    className,
  );
  if (status === "done")
    return (
      <svg
        className={cls}
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M5 12.5 9.5 17 19 7"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  if (status === "failed")
    return (
      <svg
        className={cls}
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M17 7 7 17M7 7l10 10"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  if (status === "waiting")
    return (
      <svg
        className={cls}
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2" />
        <path
          d="M12 7.5V12l3 2"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  if (status === "skipped")
    return (
      <svg
        className={cls}
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path d="M6 12h12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  return null;
};

const ArrowIcon = () => (
  <svg
    className="block flex-none [&:dir(rtl)]:-scale-x-100"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M5 12h14m-5-5 5 5-5 5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* ---------- The light along a handoff ---------- */

/**
 * A short light running along a handoff that's happening now – as thick as the line, full at its head and fading out
 * to nothing behind it: several dashes of growing length end at the same head, each faint, so they stack up to full
 * there and thin out towards the tail – and bend with the line's rounded corners
 */
const TAIL = 56;
const LAYERS = 8;

function Light({ d, delay }: { d: string; delay: number }) {
  const refs = useRef<(SVGPathElement | null)[]>([]);
  useLayoutEffect(() => {
    const layer = refs.current.filter(Boolean) as SVGPathElement[];
    if (!layer.length || typeof layer[0].animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const len = layer[0].getTotalLength();
    const ms = Math.max(700, Math.min(1600, len * 6));
    const anims = layer.map((el, k) => {
      const l = (TAIL * (k + 1)) / LAYERS;
      el.style.strokeDasharray = `${l} ${len + TAIL * 2}`;
      // The head runs from the start to past the end, so the tail follows it out
      return el.animate([{ strokeDashoffset: l }, { strokeDashoffset: -(len + TAIL) + l }], {
        duration: ms,
        delay,
        endDelay: 700,
        iterations: Infinity,
        easing: "cubic-bezier(0.45, 0, 0.3, 1)",
        fill: "both",
      });
    });
    return () => anims.forEach((a) => a.cancel());
  }, [d, delay]);
  return (
    <g data-slot="handoff-swimlanes-light" className="motion-reduce:hidden">
      {Array.from({ length: LAYERS }, (_, k) => (
        <path
          key={k}
          ref={(el) => void (refs.current[k] = el)}
          d={d}
          className="fill-none stroke-[var(--lane-c)] [stroke-width:1.5] [stroke-linecap:butt] [stroke-opacity:0.24] [stroke-dasharray:0_1000] [filter:drop-shadow(0_0_1.5px_color-mix(in_srgb,var(--lane-c)_35%,transparent))]"
        />
      ))}
    </g>
  );
}

/* ---------- The card: in the top layer, so no scroller or card edge cuts it ---------- */

function Card({
  anchor,
  bounds,
  clip,
  label,
  focusIn,
  onClose,
  children,
}: {
  anchor: HTMLElement;
  bounds: { current: HTMLElement | null };
  /** The sideways scroller – once its anchor is scrolled out of it, the card closes */
  clip: { current: HTMLElement | null };
  label: string;
  /** Opened with the keyboard – focus moves to Approve, so it's one key away */
  focusIn?: boolean;
  onClose: (back?: boolean) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusIn)
      (
        ref.current?.querySelector<HTMLElement>('[data-slot="handoff-swimlanes-action-primary"]') ??
        ref.current?.querySelector<HTMLElement>('[data-slot="handoff-swimlanes-action"]')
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
      const view = clip.current?.getBoundingClientRect();
      if (view && (a.right < view.left + 8 || a.left > view.right - 8)) {
        onClose();
        return;
      }
      const box = (bounds.current ?? document.body).getBoundingClientRect();
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const lo = Math.max(8, box.left);
      const hi = Math.min(window.innerWidth - 8, box.right);
      let left = Math.min(Math.max(a.left + a.width / 2 - w / 2, lo), Math.max(lo, hi - w));
      // Below if there's room on screen, otherwise above
      let top = a.bottom + 8;
      let side = "below";
      if (top + h > window.innerHeight - 8 && a.top - 8 - h > 8) {
        top = a.top - 8 - h;
        side = "above";
      }
      left = Math.round(left);
      el.style.left = `${left}px`;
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
  }, [anchor, bounds, clip, onClose]);
  // A click anywhere else closes it – a box or a lane opens its own instead
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element;
      if (
        ref.current?.contains(t) ||
        anchor.contains(t) ||
        t.closest?.(
          '[data-slot="handoff-swimlanes-node"], [data-slot="handoff-swimlanes-lane-btn"]',
        )
      )
        return;
      onClose();
    };
    // Esc closes it from anywhere – also while focus is still on what opened it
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
      data-slot="handoff-swimlanes-card"
      className={cn(
        "fixed inset-auto m-0 box-border grid w-[min(256px,calc(100vw-24px))] gap-2 overflow-visible rounded-md border-0 bg-popover px-2.5 pt-2.5 pb-[11px] text-start font-sans text-[12px] leading-4 tracking-[-0.15px] text-muted-foreground antialiased shadow-float ring-1 ring-border/80 [&:not(:popover-open)]:hidden",
        "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:data-[side=below]:slide-in-from-top-1 motion-safe:data-[side=above]:slide-in-from-bottom-1 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
        "forced-colors:border forced-colors:border-[CanvasText]",
      )}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose(true);
        }
      }}
    >
      {children}
    </div>
  );
}

/* ---------- The diagram ---------- */

export function HandoffSwimlanes({
  lanes,
  tasks,
  title = "Handoffs",
  onSelect,
  onApprove,
  onReject,
  laneHeight,
  fitHeight,
  className,
}: HandoffSwimlanesProps) {
  const LANE = Math.max(48, laneHeight ?? LANE_HEIGHT);
  const root = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // The track's width decides how much room the lane names get
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const narrow = w > 0 && w < 520;
  const LABEL = narrow ? 44 : 112;

  // Each lane's color: people in ink, tools grey, the first agent blue and the others the palette
  const colors = useMemo(() => {
    let n = 0;
    return new Map(
      lanes.map((l) => {
        const kind = l.kind ?? "agent";
        const c =
          l.color ??
          (kind === "person"
            ? "var(--foreground)"
            : kind === "tool"
              ? "var(--muted-foreground)"
              : n++ === 0
                ? "var(--info)"
                : COLORS[(n - 2) % COLORS.length]);
        return [l.id, c];
      }),
    );
  }, [lanes]);

  const layout = useMemo(() => {
    const laneAt = new Map(lanes.map((l, i) => [l.id, i]));
    const shown = tasks.filter(
      (t, i, all) => laneAt.has(t.lane) && all.findIndex((o) => o.id === t.id) === i,
    );
    const ids = new Set(shown.map((t) => t.id));
    // Who hands over to whom: the listed ones, or the one before it
    const deps = new Map(
      shown.map((t, i) => [
        t.id,
        (t.after ?? (i > 0 ? [shown[i - 1].id] : [])).filter((d) => ids.has(d) && d !== t.id),
      ]),
    );
    // Column: one after the latest task handing over to it – loops are cut where they close
    const col = new Map<string, number>();
    const seen = new Set<string>();
    const place = (id: string): number => {
      if (col.has(id)) return col.get(id)!;
      if (seen.has(id)) return 0;
      seen.add(id);
      const c = Math.max(-1, ...deps.get(id)!.map(place)) + 1;
      col.set(id, c);
      return c;
    };
    shown.forEach((t) => place(t.id));
    const cols = Math.max(0, ...col.values()) + (shown.length ? 1 : 0);
    // A column is as wide as its widest kind – boxes need room, diamonds and circles less
    const widths = Array.from({ length: cols }, (_, c) =>
      Math.max(
        START_COL,
        ...shown
          .filter((t) => col.get(t.id) === c)
          .map((t) =>
            t.kind === "gate"
              ? GATE_COL
              : t.kind === "start"
                ? START_COL
                : t.kind === "end"
                  ? END_COL
                  : COL,
          ),
      ),
    );
    // Room to spare spreads out over the columns, so the diagram fills the card
    const natural = LABEL + 8 + widths.reduce((a, b) => a + b, 0) + 4;
    // The scroller reaches into the card's padding – 18px on each side
    const room = w - 36;
    const spare = cols && room - 2 > natural ? Math.min(room - 2 - natural, cols * 72) / cols : 0;
    widths.forEach((_, c) => (widths[c] += spare));
    // Short of room, the task columns give up to 12px each – past that the whole diagram scales a little, so the gaps keep room for a clear run into each arrowhead
    const taskCols = widths.filter((x) => x >= COL).length;
    const squeeze =
      w && room < natural && taskCols ? Math.min(12, (natural - room + 2) / taskCols) : 0;
    widths.forEach((x, c) => x >= COL && (widths[c] = x - squeeze));
    // The boxes give most of it, the gaps the rest
    const boxW = BOX_W - squeeze * 0.75;
    const left = widths.map((_, c) => LABEL + 8 + widths.slice(0, c).reduce((a, b) => a + b, 0));
    const nodes = new Map<string, Node>(
      shown.map((t) => {
        const c = col.get(t.id)!;
        const kind = t.kind ?? "task";
        const box = kind === "task" ? boxW : kind === "gate" ? DIAMOND : EVENT;
        return [
          t.id,
          {
            t,
            status: t.status ?? (kind === "start" ? "done" : "queued"),
            kind,
            col: c,
            lane: laneAt.get(t.lane)!,
            x:
              kind === "start"
                ? left[c]
                : kind === "end"
                  ? left[c] + widths[c] - box - 2
                  : left[c] + (widths[c] - box) / 2,
            y: laneAt.get(t.lane)! * LANE + LANE / 2,
            w: box,
          },
        ];
      }),
    );
    // The handoffs: straight within a lane, an elbow with round corners across lanes, turning just before the target
    const edges: Edge[] = [];
    shown.forEach((t) => {
      const to = nodes.get(t.id)!;
      deps.get(t.id)!.forEach((d) => {
        const from = nodes.get(d)!;
        if (from.col >= to.col) return;
        const x1 = from.x + from.w;
        const x2 = to.x - 1;
        const y1 = from.y;
        const y2 = to.y;
        let d0: string;
        if (Math.abs(y1 - y2) < 1) d0 = `M${x1} ${y1}H${x2 - 6}`;
        else {
          const s = y2 > y1 ? 1 : -1;
          const r = 4;
          // Turn halfway across the gap after the source, so both ends get a good horizontal run
          const gap = Math.min(x2 - x1, Math.max(28, (x2 - x1) / (to.col - from.col)));
          // …but always leave a clear run into the arrowhead, so the last stretch reads as a line, not just a tip
          const mx = Math.max(x1 + r + 1, x2 - Math.max(r + 20, gap / 2));
          d0 = `M${x1} ${y1}H${mx - r}Q${mx} ${y1} ${mx} ${y1 + s * r}V${y2 - s * r}Q${mx} ${y2} ${mx + r} ${y2}H${x2 - 6}`;
        }
        // A filled triangle, its tip on the target
        const head = `M${x2 - 7} ${y2 - 4}L${x2} ${y2}L${x2 - 7} ${y2 + 4}Z`;
        const done = from.status === "done" || from.status === "skipped";
        const state =
          done && (to.status === "active" || to.status === "waiting")
            ? "live"
            : done && to.status !== "queued"
              ? "done"
              : "next";
        edges.push({ from, to, d: d0, head, state });
      });
    });
    // Nothing in the lanes yet – they still span the card, with the message in the middle
    const width = cols
      ? (left[cols - 1] ?? LABEL) + (widths[cols - 1] ?? 0) + 4
      : Math.max(LABEL + 160, room);
    // Keyboard order: column by column, top to bottom
    const order = [...nodes.values()].sort((a, b) => a.col - b.col || a.lane - b.lane);
    // Stop scaling once the diagram would make its controls too small.
    const widthFit = w && width > room ? Math.max(0.25, room / width) : 1;
    // Given room in height, it scales back up into it – never past its own size – and the track pans sideways
    const heightFit =
      fitHeight && lanes.length ? Math.min(1, fitHeight / (lanes.length * LANE)) : 0;
    const fit = Math.max(widthFit, heightFit, 2 / 3);
    return {
      nodes,
      edges,
      order,
      width,
      height: lanes.length * LANE,
      boxW,
      fit,
      pan: fit > widthFit + 0.001,
    };
  }, [lanes, tasks, LABEL, w, LANE, fitHeight]);

  // One card at a time – a task's or a lane's
  const [open, setOpen] = useState<{
    kind: "task" | "lane";
    id: string;
    el: HTMLElement;
    kb?: boolean;
  } | null>(null);
  const close = useCallback(
    (back?: boolean) => {
      setOpen((o) => {
        if (back && o) scheduleMotionFrame(() => o.el.focus());
        if (o?.kind === "task") onSelect?.(null);
        return null;
      });
    },
    [onSelect],
  );
  const all = [...layout.nodes.values()].filter((n) => n.kind === "task" || n.kind === "gate");
  // A failed task whose work was handed on (a retry, a fix) is behind the run – it counts as done, not as the run failing
  const handedOn = new Set(
    layout.edges.filter((e) => e.to.status !== "queued").map((e) => e.from.t.id),
  );
  const settled = (n: (typeof all)[number]) =>
    n.status === "done" ||
    n.status === "skipped" ||
    (n.status === "failed" && handedOn.has(n.t.id));
  const done = all.filter(settled).length;
  const state = all.some((n) => n.status === "failed" && !handedOn.has(n.t.id))
    ? "failed"
    : all.some((n) => n.status === "waiting")
      ? "waiting"
      : all.some((n) => n.status === "active")
        ? "active"
        : all.length && done === all.length
          ? "done"
          : "queued";
  const label = {
    failed: "Failed",
    waiting: "Waiting for you",
    active: "Running",
    done: "Done",
    queued: "Not started",
  }[state];
  const busyLanes = new Set(all.filter((n) => n.status === "active").map((n) => n.t.lane));
  const openNode = open?.kind === "task" ? layout.nodes.get(open.id) : undefined;
  const openLane = open?.kind === "lane" ? lanes.find((l) => l.id === open.id) : undefined;

  return (
    <section
      ref={root}
      data-slot="handoff-swimlanes"
      className={cn(
        "relative box-border grid w-full gap-3 rounded-panel bg-[var(--ui-hsc-card,var(--card))] px-[18px] pt-4 pb-3.5 text-start font-sans text-[13px] leading-5 tracking-[-0.15px] text-muted-foreground antialiased shadow-card ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      aria-label={title}
    >
      <div
        data-slot="handoff-swimlanes-head"
        className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"
      >
        <b
          data-slot="handoff-swimlanes-title"
          className="min-w-[min(140px,100%)] flex-1 overflow-hidden font-medium text-foreground whitespace-nowrap text-ellipsis"
          dir="auto"
        >
          {title}
        </b>
        {all.length ? (
          <span
            data-slot="handoff-swimlanes-summary"
            className="ms-auto inline-flex items-center gap-2.5 text-[12px] leading-4"
          >
            <span className="tabular-nums whitespace-nowrap text-muted-foreground">
              {done} of {all.length}
            </span>
            <span
              data-slot="handoff-swimlanes-state"
              className={stateBadgeVariants({ state })}
              data-state={state}
              role="status"
            >
              {state === "active" ? (
                <span
                  className="size-1.5 rounded-full bg-current motion-safe:animate-[pulse-soft_1.6s_ease-in-out_infinite]"
                  aria-hidden="true"
                />
              ) : null}
              {label}
            </span>
          </span>
        ) : null}
      </div>

      <div
        ref={scroller}
        data-slot="handoff-swimlanes-scroll"
        className="mx-[-18px] min-w-0 overflow-hidden px-[18px] data-[pan]:overflow-x-auto data-[pan]:overscroll-x-contain"
        data-narrow={narrow ? "" : undefined}
        data-pan={layout.pan ? "" : undefined}
        role={layout.pan ? "region" : undefined}
        aria-label={layout.pan ? "Scrollable workflow diagram" : undefined}
        tabIndex={layout.pan ? 0 : undefined}
      >
        {lanes.length ? (
          <div
            data-slot="handoff-swimlanes-canvas"
            className="relative [direction:ltr]"
            style={
              {
                width: layout.width,
                height: layout.height,
                zoom: layout.fit < 1 ? layout.fit : undefined,
                "--lane-label": `${LABEL}px`,
              } as CSSProperties
            }
          >
            {lanes.map((l) => {
              const c = colors.get(l.id)!;
              const mine = all.filter((n) => n.t.lane === l.id);
              return (
                <div
                  key={l.id}
                  data-slot="handoff-swimlanes-lane"
                  className="relative border-t-[0.5px] border-border"
                  style={{ height: LANE }}
                >
                  <ControlButton
                    type="button"
                    data-slot="handoff-swimlanes-lane-btn"
                    className={cn(
                      "group/lane sticky left-0 z-4 flex h-full w-[var(--lane-label)] cursor-pointer items-center gap-2 rounded-sm border-0 bg-[linear-gradient(to_right,var(--ui-hsc-card,var(--card))_88%,transparent)] py-0 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                      narrow ? "justify-center px-0" : "ps-0.5 pe-2",
                    )}
                    aria-label={narrow ? l.name : undefined}
                    aria-description={`${l.name}${l.role ? `, ${l.role}` : ""} – ${mine.length} ${mine.length === 1 ? "task" : "tasks"}`}
                    aria-expanded={open?.kind === "lane" && open.id === l.id}
                    onClick={(e) => {
                      const el = e.currentTarget;
                      setOpen((o) =>
                        o?.kind === "lane" && o.id === l.id ? null : { kind: "lane", id: l.id, el },
                      );
                    }}
                  >
                    <Mark lane={l} busy={busyLanes.has(l.id)} color={c} />
                    {narrow ? null : (
                      <span className="grid min-w-0">
                        <span
                          className="overflow-hidden font-medium text-foreground/90 whitespace-nowrap text-ellipsis group-hover/lane:text-foreground"
                          dir="auto"
                        >
                          {l.name}
                        </span>
                        {l.role ? (
                          <span
                            className="overflow-hidden text-[12px] leading-4 text-muted-foreground whitespace-nowrap text-ellipsis"
                            dir="auto"
                          >
                            {l.role}
                          </span>
                        ) : null}
                      </span>
                    )}
                  </ControlButton>
                </div>
              );
            })}
            {!layout.nodes.size ? (
              <p className="absolute top-1/2 right-0 left-[var(--lane-label)] z-1 m-0 -translate-y-1/2 p-0 text-center text-[13px] text-muted-foreground">
                Nothing to hand over yet
              </p>
            ) : null}

            <svg
              data-slot="handoff-swimlanes-edges"
              className="pointer-events-none absolute inset-0 z-1 block overflow-visible"
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              aria-hidden="true"
            >
              {layout.edges.map((e, i) => {
                const edgeColor =
                  e.to.status === "waiting" ? "var(--warning)" : colors.get(e.to.t.lane)!;
                const drawDelay = `${120 + e.from.col * 70}ms`;
                return (
                  <g
                    key={`${e.from.t.id}-${e.to.t.id}`}
                    data-slot="handoff-swimlanes-edge"
                    data-state={e.state}
                    className={cn(
                      "transition-colors duration-300 motion-reduce:transition-none",
                      e.state === "live"
                        ? "text-[color-mix(in_srgb,var(--lane-c)_70%,transparent)]"
                        : e.state === "next"
                          ? "text-foreground/16"
                          : "text-foreground/30",
                    )}
                    style={{ "--lane-c": edgeColor } as CSSProperties}
                  >
                    <path
                      d={e.d}
                      pathLength={1}
                      className={cn(
                        "fill-none stroke-current [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round]",
                        e.state === "next"
                          ? "[stroke-dasharray:0.012_0.018]"
                          : "[stroke-dasharray:1] motion-safe:animate-[stroke-draw_520ms_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
                      )}
                      style={e.state === "next" ? undefined : { animationDelay: drawDelay }}
                    />
                    {e.state === "live" ? <Light d={e.d} delay={(i % 3) * 300} /> : null}
                  </g>
                );
              })}
              {layout.edges.map((e) => {
                const edgeColor =
                  e.to.status === "waiting" ? "var(--warning)" : colors.get(e.to.t.lane)!;
                const headDelay = `${520 + e.from.col * 70}ms`;
                return (
                  <g
                    key={`h-${e.from.t.id}-${e.to.t.id}`}
                    data-slot="handoff-swimlanes-arrowhead"
                    data-state={e.state}
                    className={cn(
                      "transition-colors duration-300 motion-reduce:transition-none",
                      e.state === "live"
                        ? "text-[color-mix(in_srgb,var(--lane-c)_70%,transparent)]"
                        : e.state === "next"
                          ? "text-foreground/16"
                          : "text-foreground/30",
                    )}
                    style={{ "--lane-c": edgeColor } as CSSProperties}
                  >
                    <path
                      d={e.head}
                      className="fill-[var(--ui-hsc-card,var(--card))] stroke-[var(--ui-hsc-card,var(--card))] [stroke-width:3] [stroke-linejoin:round] motion-safe:animate-[fade-in_240ms_ease_backwards]"
                      style={{ animationDelay: headDelay }}
                    />
                    <path
                      d={e.head}
                      className="fill-current stroke-none motion-safe:animate-[fade-in_240ms_ease_backwards]"
                      style={{ animationDelay: headDelay }}
                    />
                  </g>
                );
              })}
            </svg>

            <svg
              data-slot="handoff-swimlanes-dots"
              className="pointer-events-none absolute inset-0 z-3 block overflow-visible"
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              aria-hidden="true"
            >
              {[
                ...new Map(
                  layout.edges
                    .filter((e) => e.from.kind !== "start" && e.from.kind !== "gate")
                    .map((e) => [e.from.t.id, e]),
                ).values(),
              ].map((e) => {
                const liveEdge = layout.edges.find((o) => o.from === e.from && o.state === "live");
                const dotState = liveEdge
                  ? "live"
                  : e.from.status === "done" || e.from.status === "skipped"
                    ? "done"
                    : "next";
                const dotColor = liveEdge
                  ? liveEdge.to.status === "waiting"
                    ? "var(--warning)"
                    : colors.get(liveEdge.to.t.lane)
                  : undefined;
                return (
                  <circle
                    key={e.from.t.id}
                    data-slot="handoff-swimlanes-dot"
                    data-state={dotState}
                    cx={e.from.x + e.from.w}
                    cy={e.from.y}
                    r={3.25}
                    className={cn(
                      "fill-card dark:fill-popover [stroke-width:1.5] transition-[stroke] duration-300 motion-safe:animate-[fade-in_240ms_ease_backwards] motion-reduce:transition-none",
                      dotState === "live"
                        ? "stroke-[color-mix(in_srgb,var(--lane-c)_70%,transparent)]"
                        : dotState === "next"
                          ? "stroke-foreground/16"
                          : "stroke-foreground/30",
                    )}
                    style={
                      {
                        "--lane-c": dotColor,
                        animationDelay: `${80 + e.from.col * 70}ms`,
                      } as CSSProperties
                    }
                  />
                );
              })}
            </svg>

            {layout.order.map((n) => {
              const lane = lanes[n.lane];
              const c = colors.get(lane.id)!;
              const isOpen = open?.kind === "task" && open.id === n.t.id;
              const name =
                n.kind === "start"
                  ? `Start – ${n.t.title}`
                  : n.kind === "end"
                    ? `End – ${n.t.title}`
                    : n.t.title;
              const washBg =
                n.kind === "task" && (n.status === "done" || n.status === "active")
                  ? {
                      backgroundImage: `radial-gradient(90% 130% at 0% 0%, color-mix(in srgb, ${c} ${n.status === "active" ? "18%" : "13%"}, transparent), transparent 70%), radial-gradient(70% 120% at 100% 100%, color-mix(in srgb, ${c} ${n.status === "active" ? "10.8%" : "7.8%"}, transparent), transparent 70%)`,
                    }
                  : undefined;
              const hitSize = n.kind === "task" ? n.w : Math.max(n.w, Math.ceil(24 / layout.fit));
              const style = {
                left: Math.min(layout.width - hitSize, Math.max(LABEL, n.x - (hitSize - n.w) / 2)),
                top: n.y,
                width: hitSize,
                height: n.kind === "task" ? undefined : hitSize,
                "--lane-c": c,
                animationDelay: `${80 + n.col * 70}ms`,
                ...washBg,
              } as CSSProperties;
              return (
                <ControlButton
                  key={n.t.id}
                  type="button"
                  data-slot="handoff-swimlanes-node"
                  className={cn(
                    "group/node absolute z-2 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
                    n.kind === "task" &&
                      cn(
                        "flex h-10 items-center overflow-hidden rounded-md bg-card px-2.5 text-[12px] leading-[15px] text-foreground/90 shadow-xs ring-1 ring-border/70 transition-[box-shadow,background-color,color] duration-200 hover:ring-input hover:shadow-card data-[open]:ring-input data-[open]:shadow-card dark:bg-popover motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                        n.status === "done" && "text-muted-foreground",
                        n.status === "active" &&
                          "text-foreground ring-0 shadow-[0_0_0_1px_color-mix(in_srgb,var(--lane-c)_55%,transparent),0_2px_8px_-2px_color-mix(in_srgb,var(--lane-c)_35%,transparent)] after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-[linear-gradient(100deg,transparent_30%,color-mix(in_srgb,var(--lane-c)_14%,transparent)_50%,transparent_70%)] after:bg-[length:250%_100%] motion-safe:after:animate-[shimmer-sweep_1.8s_ease-in-out_infinite]",
                        n.status === "waiting" &&
                          "bg-warning-soft text-warning dark:bg-warning-soft",
                        n.status === "failed" &&
                          "bg-destructive-soft text-destructive dark:bg-destructive-soft",
                        (n.status === "queued" || n.status === "skipped") &&
                          "text-muted-foreground",
                      ),
                    n.kind === "gate" && "grid place-items-center rounded-[4px]",
                    (n.kind === "start" || n.kind === "end") &&
                      "grid place-items-center rounded-full",
                  )}
                  data-kind={n.kind}
                  data-status={n.status}
                  data-open={isOpen ? "" : undefined}
                  style={style}
                  aria-expanded={isOpen}
                  aria-label={n.kind === "task" ? undefined : name}
                  aria-description={`${name} – ${lane.name}, ${STATUS[n.status]}`}
                  onClick={(e) => {
                    const el = e.currentTarget;
                    const next = isOpen
                      ? null
                      : {
                          kind: "task" as const,
                          id: n.t.id,
                          el,
                          kb: e.detail === 0,
                        };
                    setOpen(next);
                    onSelect?.(next ? n.t : null);
                  }}
                >
                  {n.kind === "task" ? (
                    <span
                      className={cn(
                        "line-clamp-2 min-w-0 text-left [overflow-wrap:anywhere]",
                        n.status === "skipped" && "line-through decoration-muted-foreground/45",
                      )}
                      dir="auto"
                    >
                      {n.status === "active" ? (
                        <Mark lane={lane} busy color={c} size="sm" />
                      ) : (
                        <Glyph
                          status={n.status}
                          inline
                          className={n.status === "done" ? "text-[var(--lane-c)]" : undefined}
                        />
                      )}
                      {n.t.title}
                    </span>
                  ) : n.kind === "gate" ? (
                    <>
                      <span
                        className={cn(
                          "relative grid size-[26px] place-items-center before:absolute before:size-[18px] before:rotate-45 before:rounded-[3px] before:bg-card before:shadow-xs before:ring-1 before:ring-border/70 before:transition-[background-color,box-shadow] before:duration-200 before:content-[''] group-hover/node:before:ring-input group-hover/node:before:shadow-card group-data-[open]/node:before:ring-input dark:before:bg-popover motion-reduce:before:transition-none forced-colors:before:border forced-colors:before:border-[CanvasText]",
                          n.status === "waiting" &&
                            "before:bg-warning-soft before:ring-warning/60 dark:before:bg-warning-soft",
                          n.status === "failed" &&
                            "before:bg-destructive-soft dark:before:bg-destructive-soft",
                        )}
                      >
                        {n.status === "waiting" ? (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute size-[20px] rotate-45 rounded-[4px] ring-2 ring-warning/45 motion-safe:animate-[pulse-soft_2s_ease-in-out_infinite]"
                          />
                        ) : null}
                        <Glyph
                          status={n.status}
                          className={cn(
                            "relative",
                            n.status === "waiting"
                              ? "text-warning"
                              : n.status === "failed"
                                ? "text-destructive"
                                : n.status === "done"
                                  ? "text-[var(--lane-c)]"
                                  : "text-muted-foreground",
                          )}
                        />
                      </span>
                      <span
                        className={cn(
                          "absolute top-[calc(100%+4px)] left-1/2 h-[18px] max-w-24 -translate-x-1/2 overflow-hidden rounded-[5px] bg-card px-1.5 py-px text-[11px] leading-4 font-medium whitespace-nowrap text-ellipsis shadow-xs ring-1 ring-border/70 dark:bg-popover forced-colors:border forced-colors:border-[CanvasText]",
                          n.status === "waiting"
                            ? "bg-warning-soft text-warning shadow-none ring-0 dark:bg-warning-soft"
                            : n.status === "failed"
                              ? "bg-destructive-soft text-destructive shadow-none ring-0 dark:bg-destructive-soft"
                              : "text-muted-foreground",
                        )}
                        dir="auto"
                      >
                        {n.t.title}
                      </span>
                    </>
                  ) : (
                    <span
                      className={cn(
                        "size-[18px] rounded-full bg-card transition-[box-shadow] duration-300 dark:bg-popover motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                        n.kind === "end"
                          ? n.status === "done"
                            ? "shadow-[inset_0_0_0_3px_var(--foreground)]"
                            : "shadow-[inset_0_0_0_3px_color-mix(in_srgb,var(--foreground)_16%,transparent)] group-hover/node:shadow-[inset_0_0_0_3px_var(--foreground)]"
                          : "shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--foreground)_30%,transparent)] group-hover/node:shadow-[inset_0_0_0_1.5px_var(--foreground)]",
                      )}
                    />
                  )}
                </ControlButton>
              );
            })}
          </div>
        ) : (
          <p className="m-0 px-0 py-6 text-center text-[13px] text-muted-foreground">
            Nothing to hand over yet
          </p>
        )}
      </div>

      {openNode && open ? (
        <Card
          anchor={open.el}
          bounds={root}
          clip={scroller}
          label={openNode.t.title}
          focusIn={open.kb}
          onClose={close}
        >
          {(() => {
            const lane = lanes[openNode.lane];
            const c = colors.get(lane.id)!;
            const ins = layout.edges.filter((e) => e.to === openNode).map((e) => e.from);
            const outs = layout.edges.filter((e) => e.from === openNode).map((e) => e.to);
            const who = (list: Node[]) =>
              [...new Set(list.map((n) => n.t.lane))].map((id) => {
                const l = lanes.find((o) => o.id === id)!;
                return (
                  <span
                    key={id}
                    className="inline-flex min-w-0 items-center gap-[5px] font-medium text-foreground"
                  >
                    <Mark lane={l} color={colors.get(id)!} size="md" />
                    <span
                      className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                      dir="auto"
                    >
                      {l.name}
                    </span>
                  </span>
                );
              });
            const kind =
              openNode.kind === "gate"
                ? "Approval"
                : openNode.kind === "start"
                  ? "Start"
                  : openNode.kind === "end"
                    ? "End"
                    : "Task";
            const waiting = openNode.kind === "gate" && openNode.status === "waiting";
            return (
              <>
                <div className="flex min-h-5 min-w-0 items-center gap-1.5">
                  <span className={chipVariants({ status: "default" })}>{kind}</span>
                  {openNode.kind === "task" || openNode.kind === "gate" ? (
                    <span
                      className={chipVariants({ status: openNode.status })}
                      data-status={openNode.status}
                    >
                      {STATUS[openNode.status]}
                    </span>
                  ) : null}
                  {openNode.t.duration ? (
                    <span className="tabular-nums whitespace-nowrap text-muted-foreground">
                      {openNode.t.duration}
                    </span>
                  ) : null}
                  <ControlButton
                    type="button"
                    className="ms-auto -my-0.5 -me-1 grid size-[22px] flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-8"
                    aria-label="Close"
                    onClick={() => close(true)}
                  >
                    <CloseIcon />
                  </ControlButton>
                </div>
                <p
                  className="m-0 text-[13px] leading-[18px] font-medium text-foreground [overflow-wrap:anywhere]"
                  dir="auto"
                >
                  {openNode.t.title}
                </p>
                <p className="m-0 flex min-w-0 items-center gap-2">
                  <span className="inline-flex min-w-0 items-center gap-[5px] font-medium text-foreground">
                    <Mark lane={lane} busy={openNode.status === "active"} color={c} size="md" />
                    <span
                      className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                      dir="auto"
                    >
                      {lane.name}
                    </span>
                  </span>
                  {lane.role ? (
                    <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-muted-foreground">
                      {lane.role}
                    </span>
                  ) : null}
                </p>
                {openNode.t.detail ? (
                  <p
                    className="m-0 line-clamp-4 text-muted-foreground [overflow-wrap:anywhere]"
                    dir="auto"
                  >
                    {openNode.t.detail}
                  </p>
                ) : null}
                {ins.length || outs.length ? (
                  <dl className="m-0 grid gap-1.5 border-t-[0.5px] border-border pt-2">
                    {ins.length ? (
                      <div className="grid grid-cols-[40px_minmax(0,1fr)] items-start gap-1.5">
                        <dt className="inline-flex h-[18px] items-center gap-[3px] text-muted-foreground">
                          From
                        </dt>
                        <dd className="m-0 flex min-w-0 flex-wrap gap-x-2.5 gap-y-0.5">
                          {who(ins)}
                        </dd>
                      </div>
                    ) : null}
                    {outs.length ? (
                      <div className="grid grid-cols-[40px_minmax(0,1fr)] items-start gap-1.5">
                        <dt className="inline-flex h-[18px] items-center gap-[3px] text-muted-foreground">
                          To <ArrowIcon />
                        </dt>
                        <dd className="m-0 flex min-w-0 flex-wrap gap-x-2.5 gap-y-0.5">
                          {who(outs)}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                ) : null}
                {waiting && (onApprove || onReject) ? (
                  <div className="flex justify-end gap-1.5 border-t-[0.5px] border-border pt-2">
                    {onReject ? (
                      <ControlButton
                        type="button"
                        data-slot="handoff-swimlanes-action"
                        className="inline-flex h-7 cursor-pointer items-center rounded-sm border-0 bg-card px-2.5 text-[13px] font-medium text-foreground shadow-xs ring-1 ring-border/70 transition-[box-shadow] duration-150 hover:ring-input hover:shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:min-h-8 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                        onClick={() => {
                          onReject(openNode.t);
                          close(true);
                        }}
                      >
                        Reject
                      </ControlButton>
                    ) : null}
                    {onApprove ? (
                      <ControlButton
                        type="button"
                        data-slot="handoff-swimlanes-action-primary"
                        className="inline-flex h-7 cursor-pointer items-center rounded-sm border-0 bg-primary px-2.5 text-[13px] font-medium text-primary-foreground transition-opacity duration-150 hover:opacity-88 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:min-h-8 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                        onClick={() => {
                          onApprove(openNode.t);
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

      {openLane && open ? (
        <Card anchor={open.el} bounds={root} clip={scroller} label={openLane.name} onClose={close}>
          {(() => {
            const mine = all.filter((n) => n.t.lane === openLane.id);
            const handIn = layout.edges.filter(
              (e) => e.to.t.lane === openLane.id && e.from.t.lane !== openLane.id,
            ).length;
            const handOut = layout.edges.filter(
              (e) => e.from.t.lane === openLane.id && e.to.t.lane !== openLane.id,
            ).length;
            const kind = openLane.kind ?? "agent";
            return (
              <>
                <div className="flex min-h-5 min-w-0 items-center gap-1.5">
                  <Mark
                    lane={openLane}
                    busy={busyLanes.has(openLane.id)}
                    color={colors.get(openLane.id)!}
                  />
                  <p
                    className="m-0 min-w-0 flex-1 overflow-hidden text-[13px] leading-5 font-medium text-foreground whitespace-nowrap text-ellipsis"
                    dir="auto"
                  >
                    {openLane.name}
                  </p>
                  <ControlButton
                    type="button"
                    className="ms-auto -my-0.5 -me-1 grid size-[22px] flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-8"
                    aria-label="Close"
                    onClick={() => close(true)}
                  >
                    <CloseIcon />
                  </ControlButton>
                </div>
                <p className="m-0 flex min-w-0 flex-wrap gap-1">
                  <span className={chipVariants({ status: "default" })}>{KIND[kind]}</span>
                  {openLane.role ? (
                    <span className={chipVariants({ status: "default" })}>{openLane.role}</span>
                  ) : null}
                  {kind !== "person" ? (
                    <span
                      className={chipVariants({
                        status: busyLanes.has(openLane.id) ? "active" : "default",
                      })}
                      data-status={busyLanes.has(openLane.id) ? "active" : undefined}
                    >
                      {busyLanes.has(openLane.id) ? "Working" : "Idle"}
                    </span>
                  ) : null}
                </p>
                {openLane.description ? (
                  <p
                    className="m-0 line-clamp-4 text-muted-foreground [overflow-wrap:anywhere]"
                    dir="auto"
                  >
                    {openLane.description}
                  </p>
                ) : null}
                <dl className="m-0 grid grid-cols-2 gap-1.5 border-t-[0.5px] border-border pt-2">
                  <div className="min-w-0">
                    <dt className="overflow-hidden text-[11px] leading-3.5 text-muted-foreground whitespace-nowrap text-ellipsis">
                      Tasks
                    </dt>
                    <dd className="m-0 font-medium text-foreground tabular-nums">{mine.length}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="overflow-hidden text-[11px] leading-3.5 text-muted-foreground whitespace-nowrap text-ellipsis">
                      Done
                    </dt>
                    <dd className="m-0 font-medium text-foreground tabular-nums">
                      {mine.filter((n) => n.status === "done").length}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="overflow-hidden text-[11px] leading-3.5 text-muted-foreground whitespace-nowrap text-ellipsis">
                      Handed to it
                    </dt>
                    <dd className="m-0 font-medium text-foreground tabular-nums">{handIn}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="overflow-hidden text-[11px] leading-3.5 text-muted-foreground whitespace-nowrap text-ellipsis">
                      Handed on
                    </dt>
                    <dd className="m-0 font-medium text-foreground tabular-nums">{handOut}</dd>
                  </div>
                </dl>
              </>
            );
          })()}
        </Card>
      ) : null}
    </section>
  );
}

export default HandoffSwimlanes;
