"use client";
import { useSchedule } from "../internal/use-schedule";

import { formatElapsed as took } from "../internal/duration";
import { cva } from "class-variance-authority";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";
import { CloseIcon } from "../internal/inline-icons";

export type SeqParticipant = {
  id: string;
  name: string;

  kind?: "person" | "agent" | "tool";

  logo?: ReactNode;

  color?: string;

  model?: string;
  description?: string;
};

export type SeqMessage = {
  id: string;
  from: string;
  to: string;

  label: string;

  kind?: "call" | "reply";

  replyTo?: string;

  status?: "failed" | "waiting";

  at?: number;

  frame?: string;

  detail?: string;
};

export type ExecutionSequenceProps = {
  participants: SeqParticipant[];
  messages: SeqMessage[];
  title?: string;

  running?: boolean;

  onSelect?: (message: SeqMessage | null) => void;

  times?: boolean;

  formatTime?: (ms: number) => string;
  className?: string;
};

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  const m = Math.floor(s / 60);
  return m < 60
    ? `${m}:${String(s % 60).padStart(2, "0")}`
    : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

const real = (n?: number): n is number => n !== undefined && Number.isFinite(n);

const COLORS = [
  "var(--ui-violet)",
  "var(--ui-cyan)",
  "var(--success)",
  "var(--ui-pink)",
  "var(--ui-indigo)",
  "var(--ui-teal)",
];

const ROW = 36;
const SELF_ROW = 44;
const ARROW = 25;
const FRAME_TOP = 22;
const FRAME_END = 8;
const DRAW = 460;

const chipVariants = cva(
  "max-w-full overflow-hidden rounded-[5px] px-1.5 py-px text-[11px] leading-4 whitespace-nowrap text-ellipsis forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      tone: {
        default: "bg-muted text-muted-foreground",
        frame: "bg-muted text-muted-foreground text-[10px] font-medium tracking-[0.5px] uppercase",
        run: "bg-info-soft text-info",
        msg: "[background:color-mix(in_srgb,var(--ui-asqc-c)_11%,var(--popover))] [color:color-mix(in_srgb,var(--ui-asqc-c)_72%,var(--foreground))]",
        fail: "bg-destructive-soft text-destructive",
        wait: "bg-warning-soft text-warning",
      },
    },
    defaultVariants: {
      tone: "default",
    },
  },
);

const CLOSE_BTN_CLASS =
  "-my-0.5 -me-1 ms-auto grid size-[22px] flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground outline-none transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(hover:none)_and_(pointer:coarse)]:-my-2 [@media(hover:none)_and_(pointer:coarse)]:-me-2 [@media(hover:none)_and_(pointer:coarse)]:ms-auto [@media(hover:none)_and_(pointer:coarse)]:size-8 motion-reduce:transition-none";

const Mark = ({ p, busy, color }: { p: SeqParticipant; busy: boolean; color?: string }) => {
  if (p.logo)
    return (
      <span className="grid size-4 flex-none place-items-center [&>svg]:block [&>svg]:size-3.5 [&>svg]:flex-none [&>img]:size-3.5">
        {p.logo}
      </span>
    );
  const cells = p.kind === "person" ? Array(9).fill(1) : pixelPattern(p.id);
  const isBusy = busy && p.kind !== "person";
  return (
    <span
      className="grid size-4 flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]"
      data-busy={isBusy ? "" : undefined}
      data-person={p.kind === "person" ? "" : undefined}
      style={color ? ({ "--ui-asqc-c": color } as CSSProperties) : undefined}
    >
      {cells.map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-[var(--ui-asqc-c)]",
            on ? "opacity-100" : isBusy ? "opacity-[0.16]" : "opacity-0",
            isBusy && "motion-safe:[animation:blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
};

function BusySheen() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const anim = el.animate([{ top: "-48px" }, { top: "100%" }], {
      duration: 1400,
      iterations: Infinity,
      easing: "linear",
    });
    return () => anim.cancel();
  }, []);
  return (
    <span
      ref={ref}
      className="pointer-events-none absolute inset-x-0 h-12 [background:linear-gradient(to_bottom,transparent,color-mix(in_srgb,var(--ui-asqc-c)_55%,transparent)_50%,transparent)] motion-reduce:hidden"
      aria-hidden="true"
    />
  );
}

type Placed = { m: SeqMessage; top: number; a: number; b: number; color: string; index: number };

const x = (f: number) => `calc(var(--ui-asqc-g) + (100% - var(--ui-asqc-g)) * ${f})`;
const span = (f: number) => `calc((100% - var(--ui-asqc-g)) * ${f})`;

function Row({
  r,
  n,
  fresh,
  timed,
  formatTime,
  current,
  dim,
  name,
  onPick,
  onKey,
  setRef,
  tagRef,
  open,
}: {
  r: Placed;
  n: number;
  fresh: boolean;
  timed: boolean;
  formatTime: (ms: number) => string;
  current: boolean;
  dim: boolean;
  name: (id: string) => string;
  onPick: () => void;
  onKey: (e: KeyboardEvent<HTMLLIElement>) => void;
  setRef: (el: HTMLLIElement | null) => void;
  tagRef: (el: HTMLSpanElement | null) => void;
  open: boolean;
}) {
  const { m, a, b } = r;
  const self = a === b;
  const right = b > a;
  const lo = Math.min(a, b);
  const edge = self && n > 1 && a === n - 1;
  const reply = m.kind === "reply";
  const wrap = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const ripple = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const loop = useRef<SVGPathElement>(null);
  const fade = `asqc-loop-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  useLayoutEffect(() => {
    if (!fresh || reduced()) return;
    const ease = "cubic-bezier(0.32, 0.72, 0.24, 1)";
    const all: Animation[] = [];
    if (self) {
      if (loop.current)
        all.push(
          loop.current.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
            duration: DRAW,
            easing: ease,
            fill: "backwards",
          }),
        );
    } else {
      if (wrap.current)
        all.push(
          wrap.current.animate(
            [
              { clipPath: right ? "inset(-6px 100% -6px 0)" : "inset(-6px 0 -6px 100%)" },
              { clipPath: "inset(-6px 0 -6px 0)" },
            ],
            {
              duration: DRAW,
              easing: ease,
            },
          ),
        );
      if (tip.current)
        all.push(
          tip.current.animate(
            [
              { left: right ? "0%" : "100%", opacity: 0 },
              { opacity: 1, offset: 0.25 },
              { left: right ? "100%" : "0%", opacity: 1, offset: 0.85 },
              { left: right ? "100%" : "0%", opacity: 0 },
            ],
            { duration: DRAW + 120, easing: ease, fill: "both" },
          ),
        );
    }
    if (ripple.current)
      all.push(
        ripple.current.animate(
          [
            { transform: "translate(-50%, -50%) scale(0.4)", opacity: 0.7 },
            { transform: "translate(-50%, -50%) scale(2.6)", opacity: 0 },
          ],
          {
            duration: 620,
            delay: DRAW - 60,
            easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
            fill: "both",
          },
        ),
      );
    if (text.current)
      all.push(
        text.current.animate(
          [
            { opacity: 0, transform: "translateY(4px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 320, delay: 120, easing: ease, fill: "backwards" },
        ),
      );
    return () => all.forEach((x) => x.cancel());
  }, []);

  const said = `${name(m.from)}${self ? "" : ` to ${name(m.to)}`}: ${m.label}${m.status === "failed" ? ", failed" : m.status === "waiting" ? ", waiting for you" : ""}${
    timed && real(m.at) ? `, ${formatTime(m.at)}` : ""
  }`;

  const tagClass = cn(
    "inline-block max-w-full overflow-hidden rounded-[5px] px-1.5 align-top text-ellipsis [background:color-mix(in_srgb,var(--ui-asqc-c)_11%,var(--card))] [color:color-mix(in_srgb,var(--ui-asqc-c)_72%,var(--foreground))] transition-[box-shadow,background-color] duration-150 group-hover/msg:[background:color-mix(in_srgb,var(--ui-asqc-c)_17%,var(--card))] motion-reduce:transition-none",
    open && "[box-shadow:inset_0_0_0_1px_color-mix(in_srgb,var(--ui-asqc-c)_45%,transparent)]",
  );

  return (
    <li
      ref={setRef}
      data-slot="agent-sequence-msg"
      className={cn(
        "group/msg absolute inset-x-0 z-4 cursor-pointer rounded-sm outline-none transition-opacity duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[dim]:opacity-[0.28] motion-reduce:transition-none",
        self ? "h-11" : "h-9",
      )}
      data-reply={reply ? "" : undefined}
      data-state={m.status}
      data-dim={dim ? "" : undefined}
      data-self={self ? "" : undefined}
      data-open={open ? "" : undefined}
      aria-haspopup="dialog"
      aria-expanded={open}
      style={
        {
          top: r.top,
          "--ui-asqc-c": r.color,
          "--ui-asqc-arrow": "color-mix(in srgb, var(--ui-asqc-c) 85%, transparent)",
        } as CSSProperties
      }
      tabIndex={current ? 0 : -1}
      aria-label={said}
      onClick={onPick}
      onKeyDown={onKey}
    >
      {timed && real(m.at) ? (
        <span
          className={cn(
            "absolute left-0 w-[calc(var(--ui-asqc-g)-10px)] text-right text-[11px] leading-4 tabular-nums text-muted-foreground max-[480px]:text-[10px]",
            self ? "top-2.5" : "top-[17px]",
          )}
        >
          {formatTime(m.at)}
        </span>
      ) : null}
      {self ? (
        <>
          <svg
            className="absolute top-[5px] block flex-none overflow-visible [stroke:color-mix(in_srgb,var(--ui-asqc-c)_80%,transparent)] [stroke-width:1] [stroke-linecap:round] [stroke-linejoin:round]"
            style={{ left: `calc(${x((a + 0.5) / n)} + 4px)` }}
            width="18"
            height="26"
            viewBox="0 0 18 26"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={fade} gradientUnits="userSpaceOnUse" x1="0" y1="1" x2="0" y2="25">
                <stop offset="0" style={{ stopColor: "var(--ui-asqc-c)", stopOpacity: 0.15 }} />
                <stop offset="1" style={{ stopColor: "var(--ui-asqc-c)", stopOpacity: 0.85 }} />
              </linearGradient>
            </defs>
            <path
              ref={loop}
              pathLength={1}
              d="M0 1H10a6 6 0 0 1 6 6V19a6 6 0 0 1-6 6H1"
              strokeDasharray="1"
              stroke={`url(#${fade})`}
            />
          </svg>
          <span
            ref={text}
            className={cn(
              "absolute top-[9px] p-0 text-[12px] leading-[18px] whitespace-nowrap",
              edge ? "text-right" : "text-left",
            )}
            data-left={edge ? "" : undefined}
            dir="auto"
            title={m.label}
            style={
              edge
                ? {
                    right: `calc(100% - ${x((a + 0.5) / n)} + 10px)`,
                    maxWidth: `calc(${x((a + 0.5) / n)} - var(--ui-asqc-g) - 14px)`,
                  }
                : {
                    left: `calc(${x((a + 0.5) / n)} + 30px)`,
                    maxWidth: `calc(${span(1 - (a + 0.5) / n)} - 36px)`,
                  }
            }
          >
            {m.label ? (
              <span ref={tagRef} className={tagClass}>
                {m.label}
              </span>
            ) : null}
          </span>
          <span
            ref={ripple}
            className="pointer-events-none absolute size-3.5 rounded-full opacity-0 [background:color-mix(in_srgb,var(--ui-asqc-c)_45%,transparent)]"
            style={{ left: `calc(${x((a + 0.5) / n)} + 5px)`, top: 30 }}
            aria-hidden="true"
          />
        </>
      ) : (
        <>
          <span
            ref={text}
            className="absolute top-0.5 px-1.5 py-0 text-center text-[12px] leading-[18px] whitespace-nowrap"
            dir="auto"
            title={m.label}
            style={{ left: x(lo / n), width: span((Math.abs(b - a) + 1) / n) }}
          >
            {m.label ? (
              <span ref={tagRef} className={tagClass}>
                {m.label}
              </span>
            ) : null}
          </span>
          <span
            ref={wrap}
            className="absolute top-5 h-2.5"
            data-left={right ? undefined : ""}
            style={{
              left: `calc(${x((lo + 0.5) / n)} + 4px)`,
              width: `calc(${span(Math.abs(b - a) / n)} - 8px)`,
            }}
            aria-hidden="true"
          >
            <i
              className={cn(
                "absolute top-[4.5px] h-px",
                m.status === "failed"
                  ? right
                    ? "right-[9px] left-0"
                    : "right-0 left-[9px]"
                  : "inset-x-0",
                reply
                  ? right
                    ? "[background:repeating-linear-gradient(90deg,var(--ui-asqc-arrow)_0_3px,transparent_3px_6px)]"
                    : "[background:repeating-linear-gradient(270deg,var(--ui-asqc-arrow)_0_3px,transparent_3px_6px)]"
                  : "[background:var(--ui-asqc-arrow)]",
                right
                  ? "[mask-image:linear-gradient(90deg,rgba(0,0,0,0.12),#000)]"
                  : "[mask-image:linear-gradient(270deg,rgba(0,0,0,0.12),#000)]",
              )}
            />
            {m.status === "failed" ? (
              <svg
                className={cn(
                  "absolute top-[1.5px] block flex-none fill-none [stroke:var(--ui-asqc-arrow)] [stroke-width:1.25] [stroke-linecap:round]",
                  right ? "right-0" : "left-0 -scale-x-100",
                )}
                data-cross=""
                width="7"
                height="7"
                viewBox="0 0 7 7"
                fill="none"
              >
                <path d="M1 1l5 5M6 1 1 6" />
              </svg>
            ) : null}
            <span
              ref={tip}
              className={cn(
                "pointer-events-none absolute top-[3px] h-1 w-[30px] rounded-[2px] opacity-0 blur-[1.5px]",
                right
                  ? "-ml-[30px] [background:linear-gradient(90deg,transparent,color-mix(in_srgb,var(--ui-asqc-c)_85%,transparent))]"
                  : "ml-0 [background:linear-gradient(270deg,transparent,color-mix(in_srgb,var(--ui-asqc-c)_85%,transparent))]",
              )}
            />
          </span>
          <span
            ref={ripple}
            className="pointer-events-none absolute size-3.5 rounded-full opacity-0 [background:color-mix(in_srgb,var(--ui-asqc-c)_45%,transparent)]"
            style={{ left: `calc(${x((b + 0.5) / n)} + ${right ? -4 : 4}px)`, top: ARROW }}
            aria-hidden="true"
          />
        </>
      )}
    </li>
  );
}

function Card({
  anchor,
  place,
  bounds,
  clip,
  label,
  onClose,
  children,
}: {
  anchor: HTMLElement;
  place: "below" | "right";
  bounds: { current: HTMLElement | null };
  clip: { current: HTMLElement | null };
  label: string;
  onClose: (back?: boolean) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      el.showPopover?.();
    } catch {
      // ignore if already open or unsupported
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
      let left: number;
      let top: number;
      let side = place === "below" ? "below" : "right";
      if (place === "right" && a.right + 10 + w > hi)
        side = a.left - 10 - w >= lo ? "left" : "below";
      if (side === "below") {
        left = a.left + a.width / 2 - w / 2;
        top = a.bottom + 8;
      } else {
        left = side === "right" ? a.right + 10 : a.left - 10 - w;
        top = a.top + a.height / 2 - 20;
      }
      left = Math.min(Math.max(left, lo), Math.max(lo, hi - w));

      if (a.bottom > 0 && a.top < window.innerHeight)
        top = Math.min(Math.max(top, 8), window.innerHeight - h - 8);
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
        // ignore if already closed or unsupported
      }
    };
  }, [anchor, place, bounds, clip, onClose]);

  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element;
      if (
        ref.current?.contains(t) ||
        anchor.contains(t) ||
        t.closest?.('[data-slot="agent-sequence-head-chip"], [data-slot="agent-sequence-msg"]')
      )
        return;
      onClose();
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [anchor, onClose]);
  return (
    <div
      ref={ref}
      popover="manual"
      role="dialog"
      aria-label={label}
      data-slot="agent-sequence-card"
      className="fixed inset-auto m-0 grid w-[min(248px,calc(100vw-24px))] gap-2 overflow-visible rounded-md border-0 bg-popover px-2.5 pt-2.5 pb-[11px] font-sans text-[12px] leading-4 text-left text-muted-foreground antialiased shadow-float ring-1 ring-border [&:not(:popover-open)]:hidden motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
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

const KIND: Record<NonNullable<SeqParticipant["kind"]>, string> = {
  person: "Person",
  agent: "Agent",
  tool: "Tool",
};

function AgentInfo({
  p,
  color,
  busy,
  sent,
  got,
  calls,
  work,
  onClose,
}: {
  p: SeqParticipant;
  color: string;
  busy: boolean;
  sent: number;
  got: number;
  calls: number;
  work?: number;
  onClose: () => void;
}) {
  const kind = p.kind ?? "agent";
  return (
    <>
      <div className="flex min-h-5 min-w-0 items-center gap-1.5">
        <Mark p={p} busy={busy} color={color} />
        <p
          className="m-0 min-w-0 flex-1 overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis text-foreground"
          dir="auto"
          title={p.name}
        >
          {p.name}
        </p>
        <button type="button" className={CLOSE_BTN_CLASS} aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      <p className="m-0 flex min-w-0 flex-wrap gap-1">
        <span className={chipVariants()}>{KIND[kind]}</span>
        {kind !== "person" ? (
          <span
            className={chipVariants({ tone: busy ? "run" : "default" })}
            data-tone={busy ? "run" : undefined}
          >
            {busy ? "Working" : "Idle"}
          </span>
        ) : null}
        {p.model ? (
          <span className={chipVariants()} title={p.model}>
            {p.model}
          </span>
        ) : null}
      </p>
      {p.description ? (
        <p className="m-0 line-clamp-3 wrap-anywhere text-muted-foreground" dir="auto">
          {p.description}
        </p>
      ) : null}
      <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(48px,1fr))] gap-1.5 border-t-[0.5px] border-border pt-2">
        <div className="min-w-0">
          <dt className="text-[11px] leading-[14px] text-muted-foreground">Sent</dt>
          <dd className="m-0 font-medium tabular-nums text-foreground">{sent}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] leading-[14px] text-muted-foreground">Received</dt>
          <dd className="m-0 font-medium tabular-nums text-foreground">{got}</dd>
        </div>
        {kind !== "person" ? (
          <div className="min-w-0">
            <dt className="text-[11px] leading-[14px] text-muted-foreground">
              {kind === "tool" ? "Calls" : "Tasks"}
            </dt>
            <dd className="m-0 font-medium tabular-nums text-foreground">{calls}</dd>
          </div>
        ) : null}
        {work !== undefined && kind !== "person" ? (
          <div className="min-w-0">
            <dt className="text-[11px] leading-[14px] text-muted-foreground">Busy</dt>
            <dd className="m-0 font-medium tabular-nums text-foreground">{took(work)}</dd>
          </div>
        ) : null}
      </dl>
    </>
  );
}

function MessageInfo({
  m,
  color,
  colors,
  from,
  to,
  sent,
  timing,
  onClose,
}: {
  m: SeqMessage;
  color: string;
  colors: Map<string, string>;
  from: SeqParticipant;
  to: SeqParticipant;
  sent?: string;
  timing?: string;
  onClose: () => void;
}) {
  const self = from.id === to.id;
  const kind = self ? "Note" : m.kind === "reply" ? "Reply" : "Call";
  return (
    <div className="grid min-w-0 gap-2" style={{ "--ui-asqc-c": color } as CSSProperties}>
      <div className="flex min-h-5 min-w-0 items-center gap-1.5">
        <span className="flex min-w-0 flex-1 items-center gap-[5px] text-muted-foreground">
          <Mark p={from} busy={false} color={colors.get(from.id)} />
          <span
            className="min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground"
            dir="auto"
            title={from.name}
          >
            {from.name}
          </span>
          {self ? null : (
            <>
              <svg
                className="block flex-none [&:dir(rtl)]:-scale-x-100"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                aria-label="to"
              >
                <path
                  d="M5 12h14m-5-5 5 5-5 5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <Mark p={to} busy={false} color={colors.get(to.id)} />
              <span
                className="min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground"
                dir="auto"
                title={to.name}
              >
                {to.name}
              </span>
            </>
          )}
        </span>
        <button type="button" className={CLOSE_BTN_CLASS} aria-label="Close" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      <p
        className="m-0 wrap-anywhere text-[13px] leading-[18px] [color:color-mix(in_srgb,var(--ui-asqc-c)_72%,var(--foreground))]"
        dir="auto"
      >
        {m.label}
      </p>
      <p className="m-0 flex min-w-0 flex-wrap gap-1">
        <span className={chipVariants({ tone: "msg" })} data-tone="msg">
          {kind}
        </span>
        {m.status === "failed" ? (
          <span className={chipVariants({ tone: "fail" })} data-tone="fail">
            Failed
          </span>
        ) : m.status === "waiting" ? (
          <span className={chipVariants({ tone: "wait" })} data-tone="wait">
            Needs you
          </span>
        ) : null}
        {m.frame ? (
          <span className={chipVariants({ tone: "frame" })} data-tone="frame">
            {m.frame}
          </span>
        ) : null}
      </p>
      {m.detail ? (
        <pre
          className="m-0 max-h-24 overflow-auto wrap-anywhere rounded-sm bg-muted px-2 py-1.5 font-mono text-[11px] leading-4 whitespace-pre-wrap text-foreground"
          dir="auto"
        >
          {m.detail}
        </pre>
      ) : null}
      {sent || timing ? (
        <p className="m-0 flex flex-wrap gap-x-2.5 gap-y-0.5 tabular-nums text-muted-foreground">
          {sent ? <span>Sent {sent}</span> : null}
          {timing ? <span>{timing}</span> : null}
        </p>
      ) : null}
    </div>
  );
}

export function ExecutionSequence({
  participants,
  messages,
  title,
  running = true,
  onSelect,
  times,
  formatTime = clock,
  className,
}: ExecutionSequenceProps) {
  const schedule = useSchedule();

  const n = Math.max(1, participants.length);
  const col = useMemo(() => new Map(participants.map((p, i) => [p.id, i])), [participants]);
  const colorOf = useMemo(() => {
    const map = new Map<string, string>();
    let k = 0;
    for (const p of participants) {
      if (p.kind === "person") map.set(p.id, "var(--foreground)");
      else if (p.kind === "tool") map.set(p.id, p.color ?? "var(--muted-foreground)");
      else map.set(p.id, p.color ?? (k++ === 0 ? "var(--info)" : COLORS[(k - 2) % COLORS.length]));
    }
    return map;
  }, [participants]);
  const nameOf = (id: string) => participants[col.get(id) ?? -1]?.name ?? id;

  const shown = useMemo(
    () => messages.filter((m) => col.has(m.from) && col.has(m.to)),
    [messages, col],
  );
  const timed = times ?? (shown.length === 0 || shown.some((m) => real(m.at)));
  const end = shown.reduce((t, m) => (real(m.at) ? Math.max(t, m.at) : t), 0);

  const { rows, frames, height } = useMemo(() => {
    const rows: Placed[] = [];
    const frames: {
      key: string;
      label: string;
      top: number;
      bottom: number;
      lo: number;
      hi: number;
      selfAtHi: boolean;
    }[] = [];
    let y = 0;
    shown.forEach((m, index) => {
      const prev = shown[index - 1];
      const next = shown[index + 1];
      const opens = !!m.frame && prev?.frame !== m.frame;
      const closes = !!m.frame && next?.frame !== m.frame;
      if (opens) {
        y += FRAME_TOP;
        frames.push({
          key: m.id,
          label: m.frame!,
          top: y - FRAME_TOP + 4,
          bottom: 0,
          lo: Infinity,
          hi: -Infinity,
          selfAtHi: false,
        });
      }
      const a = col.get(m.from)!;
      const b = col.get(m.to)!;
      rows.push({
        m,
        top: y,
        a,
        b,
        color:
          m.status === "failed"
            ? "var(--destructive)"
            : m.status === "waiting"
              ? "var(--warning)"
              : colorOf.get(m.from)!,
        index,
      });
      if (m.frame) {
        const f = frames[frames.length - 1];
        f.lo = Math.min(f.lo, a, b);
        if (Math.max(a, b) >= f.hi) {
          f.selfAtHi = Math.max(a, b) > f.hi ? a === b : f.selfAtHi || a === b;
          f.hi = Math.max(a, b);
        }
      }
      y += a === b ? SELF_ROW : ROW;
      if (closes) {
        frames[frames.length - 1].bottom = y + 2;
        y += FRAME_END;
      }
    });
    return { rows, frames, height: y };
  }, [shown, col, colorOf]);

  const bars = useMemo(() => {
    const out: {
      key: string;
      end?: string;
      c: number;
      top: number;
      bottom: number | null;
      depth: number;
      color: string;
    }[] = [];
    rows.forEach((r) => {
      if (r.m.kind === "reply" || r.a === r.b) return;
      const end = rows.find((q) => q.index > r.index && q.m.replyTo === r.m.id);
      const top = r.top + ARROW;
      const bottom = end ? end.top + ARROW : null;
      const depth = Math.min(
        3,
        out.filter((o) => o.c === r.b && o.top < top && (o.bottom === null || o.bottom > top))
          .length,
      );
      out.push({
        key: r.m.id,
        end: end?.m.id,
        c: r.b,
        top,
        bottom,
        depth,
        color: colorOf.get(participants[r.b].id)!,
      });
    });
    return out;
  }, [rows, colorOf, participants]);

  const bodyHeight = Math.max(height, 56) + 12;
  const barEnd = (b: { top: number; bottom: number | null }) =>
    b.bottom ?? Math.max(height, b.top + 20) + 4;
  const lifeline = (c: number) => {
    const spans = bars
      .filter((b) => b.c === c)
      .map((b) => [b.top, barEnd(b)] as [number, number])
      .sort((p, q) => p[0] - q[0]);
    const out: [number, number][] = [];
    let y = -8;
    for (const [t, e] of spans) {
      if (t > y) out.push([y, t]);
      y = Math.max(y, e);
    }
    if (y < bodyHeight) out.push([y, bodyHeight]);
    return out;
  };
  const busy = new Set(bars.filter((b) => b.bottom === null).map((b) => participants[b.c].id));
  const failed = shown.some((m) => m.status === "failed");

  const seen = useRef<Set<string> | null>(null);
  if (seen.current === null) seen.current = new Set(messages.map((m) => m.id));
  const fresh = (id: string) => !seen.current!.has(id);
  useEffect(() => {
    const t = window.setTimeout(() => shown.forEach((m) => seen.current!.add(m.id)), DRAW + 700);
    return () => window.clearTimeout(t);
  }, [shown]);

  const [open, setOpen] = useState<{ kind: "agent" | "msg"; id: string } | null>(null);
  const picked = open?.kind === "msg" ? open.id : null;
  const [focus, setFocus] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const tags = useRef(new Map<string, HTMLSpanElement | null>());
  const heads = useRef(new Map<string, HTMLButtonElement | null>());
  const section = useRef<HTMLElement>(null);

  const scroller = useRef<HTMLDivElement>(null);
  const edges = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    el.toggleAttribute("data-more-start", el.scrollLeft > 2);
    el.toggleAttribute("data-more-end", el.scrollLeft < max - 2);
  }, []);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    edges();
    const ro = new ResizeObserver(edges);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [edges]);
  const pick = (m: SeqMessage | null) => {
    const id = m && m.id !== picked ? m.id : null;
    setOpen(id ? { kind: "msg", id } : null);
    onSelect?.(id ? m : null);
  };
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;

  const close = useCallback((back?: boolean) => {
    setOpen((o) => {
      if (o?.kind === "msg") window.setTimeout(() => selectRef.current?.(null));
      if (back && o) {
        const el =
          o.kind === "agent"
            ? heads.current.get(o.id)
            : items.current[rowsRef.current.findIndex((r) => r.m.id === o.id)];
        schedule.frame(() => el?.focus());
      }
      return null;
    });
  }, []);
  const related = useMemo(() => {
    if (!picked) return null;
    const m = shown.find((q) => q.id === picked);
    if (!m) return null;
    return new Set([
      m.id,
      ...(m.replyTo ? [m.replyTo] : []),
      ...shown.filter((q) => q.replyTo === m.id).map((q) => q.id),
    ]);
  }, [picked, shown]);
  useEffect(() => {
    if (open && !(open.kind === "msg" ? shown.some((m) => m.id === open.id) : col.has(open.id)))
      setOpen(null);
  }, [shown, open, col]);
  const last = rows.length - 1;
  const current = Math.min(focus, Math.max(0, last));
  const move = (i: number) => {
    const k = Math.max(0, Math.min(last, i));
    setFocus(k);
    items.current[k]?.focus();
  };
  const onKey = (i: number) => (e: KeyboardEvent<HTMLLIElement>) => {
    const keys: Record<string, () => void> = {
      ArrowDown: () => move(i + 1),
      ArrowUp: () => move(i - 1),
      Home: () => move(0),
      End: () => move(last),
      Enter: () => pick(rows[i].m),
      " ": () => pick(rows[i].m),
      Escape: () => open && close(),
    };
    const run = keys[e.key];
    if (!run) return;
    e.preventDefault();
    run();
  };

  const atOf = new Map(shown.map((m) => [m.id, m.at]));
  const workTime = (id: string) => {
    const c = col.get(id);
    let total = 0;
    let any = false;
    for (const b of bars) {
      if (b.c !== c) continue;
      const from = atOf.get(b.key);
      const to = b.end ? atOf.get(b.end) : end;
      if (real(from) && real(to)) {
        total += Math.max(0, to - from);
        any = true;
      }
    }
    return any ? total : undefined;
  };

  const [said, setSaid] = useState("");
  const lastId = shown[shown.length - 1]?.id;
  useEffect(() => {
    const m = shown[shown.length - 1];
    if (m && fresh(m.id))
      setSaid(`${nameOf(m.from)}${m.from === m.to ? "" : ` to ${nameOf(m.to)}`}: ${m.label}`);
  }, [lastId]);

  const plural = (k: number, one: string) => `${k} ${one}${k === 1 ? "" : "s"}`;
  const hasHours = timed && end >= 3_600_000;

  return (
    <section
      ref={section}
      data-slot="agent-sequence"
      className={cn(
        "relative box-border w-full font-sans text-[13px] leading-5 text-left text-muted-foreground antialiased [--ui-asqc-min:96px] max-[480px]:[--ui-asqc-min:84px] [--ui-asqc-g:calc(var(--ui-asqc-gw,1)*var(--ui-asqc-gutter))]",
        hasHours
          ? "[--ui-asqc-gutter:54px] max-[480px]:[--ui-asqc-gutter:48px]"
          : "[--ui-asqc-gutter:40px] max-[480px]:[--ui-asqc-gutter:34px]",
        className,
      )}
      aria-label={title || "Agent sequence"}
      data-hours={hasHours ? "" : undefined}
      style={{ "--ui-asqc-n": n, "--ui-asqc-gw": timed ? 1 : 0 } as CSSProperties}
    >
      <div
        data-slot="agent-sequence-bar"
        className="mb-4 flex min-w-0 flex-wrap items-center gap-2"
      >
        {title ? (
          <p
            className="m-0 min-w-[min(160px,100%)] flex-1 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground"
            dir="auto"
            title={title}
          >
            {title}
          </p>
        ) : null}
        <p className="m-0 ms-auto flex flex-wrap justify-end gap-x-2.5 gap-y-1 text-[12px] leading-4 tabular-nums text-muted-foreground">
          {busy.size && running ? (
            <span className="text-info">{busy.size} working</span>
          ) : failed ? (
            <span className="text-destructive">
              {plural(shown.filter((m) => m.status === "failed").length, "failure")}
            </span>
          ) : null}
          <span>{plural(shown.length, "message")}</span>
          {timed && shown.length ? <span>{formatTime(end)}</span> : null}
        </p>
      </div>

      <div
        data-slot="agent-sequence-scroll"
        className="@container overflow-x-auto pt-0.5 [overscroll-behavior-x:contain] [scrollbar-width:thin] data-[more-end]:[mask-image:linear-gradient(to_right,#000_calc(100%-32px),transparent)] data-[more-start]:[mask-image:linear-gradient(to_right,transparent,#000_32px)] data-[more-start]:data-[more-end]:[mask-image:linear-gradient(to_right,transparent,#000_32px,#000_calc(100%-32px),transparent)]"
        ref={scroller}
        onScroll={edges}
      >
        <div className="relative min-w-[calc(var(--ui-asqc-g)+var(--ui-asqc-n)*var(--ui-asqc-min))] [direction:ltr]">
          <div className="relative mb-2 h-7">
            {participants.map((p, i) => (
              <button
                key={p.id}
                ref={(el) => {
                  heads.current.set(p.id, el);
                }}
                type="button"
                data-slot="agent-sequence-head-chip"
                className="absolute top-0 m-0 inline-flex h-7 -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-[7px] border-0 bg-card ps-1.5 pe-[9px] font-inherit text-[12px] font-medium leading-4 whitespace-nowrap text-foreground shadow-xs ring-1 ring-border/70 outline-none transition-shadow duration-150 hover:shadow-card hover:ring-input data-[open]:shadow-card data-[open]:ring-input focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring max-[480px]:gap-[5px] max-[480px]:ps-[5px] max-[480px]:pe-2 [@media(hover:none)_and_(pointer:coarse)]:after:absolute [@media(hover:none)_and_(pointer:coarse)]:after:-inset-x-0.5 [@media(hover:none)_and_(pointer:coarse)]:after:-inset-y-2 [@media(hover:none)_and_(pointer:coarse)]:after:content-[''] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                data-kind={p.kind ?? "agent"}
                data-busy={busy.has(p.id) && running ? "" : undefined}
                data-open={open?.kind === "agent" && open.id === p.id ? "" : undefined}
                aria-haspopup="dialog"
                aria-expanded={open?.kind === "agent" && open.id === p.id}
                style={
                  {
                    left: x((i + 0.5) / n),
                    maxWidth: `calc(${span(1 / n)} - 6px)`,
                    "--ui-asqc-c": colorOf.get(p.id),
                  } as CSSProperties
                }
                title={p.name}
                onClick={() => {
                  if (open?.kind === "msg") onSelect?.(null);
                  setOpen((o) =>
                    o?.kind === "agent" && o.id === p.id ? null : { kind: "agent", id: p.id },
                  );
                }}
              >
                <Mark p={p} busy={busy.has(p.id) && running} />
                <span className="min-w-0 overflow-hidden text-ellipsis" dir="auto">
                  {p.name}
                </span>
              </button>
            ))}
          </div>

          <div className="relative" style={{ height: bodyHeight }}>
            {frames.map((f) => (
              <span
                key={f.key}
                className="pointer-events-none absolute rounded-md bg-card ring-[0.5px] ring-inset ring-border"
                style={{
                  top: f.top,
                  height: f.bottom - f.top,
                  left: `calc(${x((f.lo + 0.5) / n)} - 22px)`,
                  width: `min(calc(${span((f.hi - f.lo) / n)} + ${f.selfAtHi ? `${span(0.5 / n)} + 30px` : "44px"}), calc(100% - ${x((f.lo + 0.5) / n)} + 20px))`,
                }}
                aria-hidden="true"
              >
                <b
                  className="absolute top-1 left-1.5 z-4 max-w-[calc(100%-12px)] overflow-hidden rounded-[4px] bg-card px-[5px] text-[10px] font-medium leading-[14px] tracking-[0.5px] uppercase whitespace-nowrap text-ellipsis text-muted-foreground ring-[0.5px] ring-border"
                  dir="auto"
                >
                  {f.label}
                </b>
              </span>
            ))}
            {participants.map((p, i) =>
              lifeline(i).map(([top, bottom]) => (
                <i
                  key={`${p.id}-${top}`}
                  className="absolute -ml-[0.5px] w-px [background:repeating-linear-gradient(to_bottom,color-mix(in_srgb,var(--foreground)_14%,transparent)_0_3px,transparent_3px_7px)] dark:[background:repeating-linear-gradient(to_bottom,color-mix(in_srgb,var(--foreground)_16%,transparent)_0_3px,transparent_3px_7px)]"
                  style={{ left: x((i + 0.5) / n), top, height: bottom - top }}
                  aria-hidden="true"
                />
              )),
            )}
            {bars.map((b) => {
              const isOpen = b.bottom === null && running;
              const isFresh = fresh(b.key);
              return (
                <span
                  key={b.key}
                  className={cn(
                    "pointer-events-none absolute z-3 w-1.5 origin-top overflow-hidden rounded-[3px] [background:color-mix(in_srgb,var(--ui-asqc-c)_14%,transparent)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--ui-asqc-c)_55%,transparent)] transition-[height] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                    isFresh &&
                      "motion-safe:animate-[scale-y_420ms_cubic-bezier(0.32,0.72,0.24,1)_380ms_both]",
                  )}
                  data-open={isOpen ? "" : undefined}
                  data-fresh={isFresh ? "" : undefined}
                  style={
                    {
                      left: `calc(${x((b.c + 0.5) / n)} - 3px + ${b.depth * 4}px)`,
                      top: b.top,
                      height: barEnd(b) - b.top,
                      "--ui-asqc-c": b.color,
                    } as CSSProperties
                  }
                  aria-hidden="true"
                >
                  {isOpen ? <BusySheen /> : null}
                </span>
              );
            })}
            {rows.length ? (
              <ol className="absolute inset-0 m-0 list-none p-0" aria-label="Messages">
                {rows.map((r, i) => (
                  <Row
                    key={r.m.id}
                    r={r}
                    n={n}
                    fresh={fresh(r.m.id)}
                    timed={timed}
                    formatTime={formatTime}
                    current={i === current}
                    dim={!!related && !related.has(r.m.id)}
                    name={nameOf}
                    onPick={() => {
                      setFocus(i);
                      pick(r.m);
                    }}
                    onKey={onKey(i)}
                    setRef={(el) => {
                      items.current[i] = el;
                    }}
                    tagRef={(el) => {
                      tags.current.set(r.m.id, el);
                    }}
                    open={picked === r.m.id}
                  />
                ))}
              </ol>
            ) : (
              <p className="sticky left-0 m-0 w-[100cqw] pt-4 text-center text-[12px] text-muted-foreground">
                No messages yet
              </p>
            )}
          </div>
        </div>
      </div>
      {open?.kind === "agent" && heads.current.get(open.id) ? (
        <Card
          key={`a-${open.id}`}
          anchor={heads.current.get(open.id)!}
          place="below"
          bounds={section}
          clip={scroller}
          label={nameOf(open.id)}
          onClose={close}
        >
          <AgentInfo
            p={participants[col.get(open.id)!]}
            color={colorOf.get(open.id)!}
            busy={busy.has(open.id) && running}
            sent={shown.filter((m) => m.from === open.id && m.to !== open.id).length}
            got={shown.filter((m) => m.to === open.id && m.from !== open.id).length}
            calls={bars.filter((b) => b.c === col.get(open.id)).length}
            work={workTime(open.id)}
            onClose={() => close(true)}
          />
        </Card>
      ) : null}
      {open?.kind === "msg" && tags.current.get(open.id)
        ? (() => {
            const m = shown.find((q) => q.id === open.id)!;
            const call = m.replyTo ? shown.find((q) => q.id === m.replyTo) : undefined;
            const answer = shown.find((q) => q.replyTo === m.id);
            const r = rows.find((q) => q.m.id === m.id)!;
            const timing =
              m.kind === "reply" && call && real(call.at) && real(m.at)
                ? `Took ${took(m.at - call.at)}`
                : answer && real(answer.at) && real(m.at)
                  ? `Answered in ${took(answer.at - m.at)}`
                  : m.kind !== "reply" && m.from !== m.to && !answer && running
                    ? "Waiting for the reply"
                    : undefined;
            return (
              <Card
                key={`m-${open.id}`}
                anchor={tags.current.get(open.id)!}
                place="right"
                bounds={section}
                clip={scroller}
                label={m.label}
                onClose={close}
              >
                <MessageInfo
                  m={m}
                  color={r.color}
                  colors={colorOf}
                  from={participants[col.get(m.from)!]}
                  to={participants[col.get(m.to)!]}
                  sent={real(m.at) ? formatTime(m.at) : undefined}
                  timing={timing}
                  onClose={() => close(true)}
                />
              </Card>
            );
          })()
        : null}
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
    </section>
  );
}

export default ExecutionSequence;
