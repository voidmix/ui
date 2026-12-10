"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cn } from "../lib/utils";
import { AgentChartCard } from "./agent-chart-card";
import { AgentPixelMark } from "./agent-pixel-mark";

export type RunWindowProps = {
  /** Ruler bounds in minutes from midnight. For an overnight window, use values above 1440. */
  range: [number, number];
  start: number;
  end: number;
  now?: number;
  /** Enable moving and resizing by supplying a controlled change handler. */
  onChange?: (start: number, end: number) => void;
  /** Smallest change in minutes. Defaults to 5. */
  step?: number;
  agent?: { id: string; name: string };
  label?: string;
  title?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
};

type EditTarget = "move" | "start" | "end";
type Drag = { target: EditTarget; pointerId: number; x: number; start: number; end: number };

const ease = [0.32, 0.72, 0.24, 1] as const;
const sliderFocus =
  "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card";
const gripStyle =
  "pointer-events-none absolute top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-white shadow-sm";

function finite(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function clock(minutes: number) {
  const value = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function duration(minutes: number) {
  const value = Math.max(0, Math.round(minutes));
  if (value < 60) return `${value}m`;
  return `${Math.floor(value / 60)}h ${String(value % 60).padStart(2, "0")}m`;
}

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="2" y="3" width="12" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M5.25 1.75v2.5M10.75 1.75v2.5M2 6.75h12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <rect x="5" y="9" width="6" height="2.5" rx="1" fill="currentColor" />
    </svg>
  );
}

function TimeLabels({
  lo,
  hi,
  start,
  end,
  width,
  instant,
}: {
  lo: number;
  hi: number;
  start: number;
  end: number;
  width: number;
  instant: boolean;
}) {
  const position = (minute: number) => ((minute - lo) / (hi - lo)) * width;
  const singleWidth = 38;
  const combinedWidth = 80;
  const gutter = 6;
  const labelLeft = (minute: number, size: number) =>
    clamp(position(minute) - size / 2, 0, Math.max(0, width - size));
  const joined = labelLeft(end, singleWidth) - labelLeft(start, singleWidth) < singleWidth + gutter;

  const marks = joined
    ? [{ minute: (start + end) / 2, text: `${clock(start)}–${clock(end)}`, width: combinedWidth }]
    : [
        { minute: start, text: clock(start), width: singleWidth },
        { minute: end, text: clock(end), width: singleWidth },
      ];
  const strong = marks.map((mark) => {
    const left = labelLeft(mark.minute, mark.width);
    return { ...mark, left };
  });
  const last = strong[strong.length - 1];
  const leftLabel = strong[0].left >= singleWidth + gutter;
  const rightLabel = last.left + last.width + gutter <= width - singleWidth;

  return (
    <div
      className="relative h-[26px] min-w-0 text-[11px] leading-3.5 tabular-nums"
      dir="ltr"
      aria-hidden="true"
    >
      {leftLabel && (
        <span className="absolute top-0 left-0 pb-2 text-muted-foreground after:absolute after:bottom-0 after:left-0 after:h-[5px] after:w-px after:bg-border">
          {clock(lo)}
        </span>
      )}
      {strong.map((mark, index) => (
        <motion.span
          key={joined ? "range" : index}
          className="absolute top-0 max-w-full truncate text-center font-medium text-foreground"
          style={{ width: mark.width }}
          initial={false}
          animate={{ left: mark.left }}
          transition={{ duration: instant ? 0 : 0.2, ease }}
        >
          {mark.text}
        </motion.span>
      ))}
      {strong.map((mark, index) => (
        <motion.span
          key={joined ? "tick-range" : `tick-${index}`}
          className="absolute bottom-1 h-[5px] w-px -translate-x-1/2 bg-foreground"
          initial={false}
          animate={{ left: `${((mark.minute - lo) / (hi - lo)) * 100}%` }}
          transition={{ duration: instant ? 0 : 0.2, ease }}
        />
      ))}
      {rightLabel && (
        <span className="absolute top-0 right-0 pb-2 text-muted-foreground after:absolute after:right-0 after:bottom-0 after:h-[5px] after:w-px after:bg-border">
          {clock(hi)}
        </span>
      )}
    </div>
  );
}

export function RunWindowView({
  range,
  start: rawStart,
  end: rawEnd,
  now,
  onChange,
  step = 5,
  agent,
  label,
  title = "Run Window",
  icon,
  actionLabel = "Open",
  onAction,
  className,
}: RunWindowProps) {
  const reducedMotion = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);
  const [trackWidth, setTrackWidth] = useState<number | null>(null);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(([entry]) => setTrackWidth(entry.contentRect.width));
    observer.observe(track);
    return () => observer.disconnect();
  }, []);

  const snap = Math.max(1, finite(step) ? step : 5);
  const lo = finite(range?.[0]) ? range[0] : 0;
  const hi = finite(range?.[1]) && range[1] > lo ? range[1] : lo + 60;
  const total = hi - lo;
  const minimum = Math.min(snap * 2, total);
  const start = clamp(finite(rawStart) ? rawStart : lo, lo, hi - minimum);
  const end = clamp(finite(rawEnd) ? rawEnd : start + minimum, start + minimum, hi);
  const length = end - start;
  const percent = (minutes: number) => `${(minutes / total) * 100}%`;
  const editable = Boolean(onChange);
  const instant = Boolean(reducedMotion) || dragging;
  const state = !finite(now) ? "planned" : now < start ? "ahead" : now < end ? "running" : "done";
  const elapsed = finite(now) ? clamp((now - start) / length, 0, 1) : 0;
  const status = !finite(now)
    ? `${clock(start)} – ${clock(end)}`
    : now < start
      ? `Starts in ${duration(start - now)}`
      : now < end
        ? `Running · ${duration(end - now)} left`
        : "Done";
  const clockRange = `${clock(start)} to ${clock(end)}`;

  const tickStep =
    total <= 360 ? 15 : total <= 1440 ? 60 : Math.max(180, Math.ceil(total / 14_400) * 180);
  const firstTick = Math.ceil(lo / tickStep) * tickStep;
  const ticks = Array.from(
    { length: Math.max(0, Math.floor((hi - firstTick) / tickStep) + 1) },
    (_, index) => firstTick + index * tickStep,
  );

  function update(target: EditTarget, from: number, to: number, by: number) {
    const delta = Math.round(by / snap) * snap;
    let nextStart = from;
    let nextEnd = to;
    if (target === "move") {
      nextStart = clamp(from + delta, lo, hi - (to - from));
      nextEnd = nextStart + to - from;
    } else if (target === "start") {
      nextStart = clamp(from + delta, lo, to - minimum);
    } else {
      nextEnd = clamp(to + delta, from + minimum, hi);
    }
    if (nextStart !== start || nextEnd !== end) onChange?.(nextStart, nextEnd);
  }

  function beginDrag(target: EditTarget, event: PointerEvent<HTMLDivElement>) {
    if (!editable || event.button !== 0 || drag.current) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { target, pointerId: event.pointerId, x: event.clientX, start, end };
    setDragging(true);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    const width = trackRef.current?.getBoundingClientRect().width;
    if (!active || active.pointerId !== event.pointerId || !width) return;
    update(active.target, active.start, active.end, ((event.clientX - active.x) / width) * total);
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  function onKey(target: EditTarget, event: KeyboardEvent<HTMLDivElement>) {
    const { key, shiftKey } = event;
    const stepSize = shiftKey ? 30 : snap;
    const limit = total + snap;
    const delta = {
      ArrowLeft: -stepSize,
      ArrowDown: -stepSize,
      ArrowRight: stepSize,
      ArrowUp: stepSize,
      Home: -limit,
      End: limit,
    }[key];
    if (delta === undefined) return;
    event.preventDefault();
    update(target, start, end, delta);
  }

  const controls = [
    {
      target: "move",
      label: "Move the window",
      min: lo,
      max: hi - length,
      value: start,
      text: clockRange,
    },
    {
      target: "start",
      label: "Start",
      min: lo,
      max: end - minimum,
      value: start,
      text: clock(start),
    },
    { target: "end", label: "End", min: start + minimum, max: hi, value: end, text: clock(end) },
  ] as const;

  return (
    <AgentChartCard
      title={title}
      icon={icon ?? <CalendarIcon />}
      iconClassName="text-(--run-window-icon)"
      actionLabel={actionLabel}
      onAction={onAction}
      className={cn(
        "@container/run-window [--run-window-icon:#f04438] [--run-window-start:#ee3e9e] [--run-window-end:#f04438] [--run-window-unelapsed:rgb(255_255_255/42%)] [--run-window-live-ink:#a6256b] dark:[--run-window-icon:#ff6b5f] dark:[--run-window-start:#e2449c] dark:[--run-window-end:#f25a4e] dark:[--run-window-unelapsed:color-mix(in_srgb,var(--card)_50%,transparent)] dark:[--run-window-live-ink:#f589c4]",
        className,
      )}
      panelClassName="content-center gap-1.5 px-[18px] py-3 @max-[420px]/run-window:px-3.5"
      data-state={state}
    >
      {trackWidth === null ? (
        <div className="h-[26px]" />
      ) : (
        <TimeLabels lo={lo} hi={hi} start={start} end={end} width={trackWidth} instant={instant} />
      )}

      <div
        ref={trackRef}
        className="relative h-[38px] min-w-0 rounded-control bg-linear-to-r from-transparent via-foreground/4 to-transparent"
        data-slot="run-window-track"
        dir="ltr"
        onPointerMove={moveDrag}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={finishDrag}
      >
        {ticks.map((minute) => {
          const major = minute % (tickStep === 15 ? 60 : tickStep * 6) === 0;
          return (
            <span
              key={minute}
              className={cn(
                "pointer-events-none absolute top-1/2 w-px -translate-y-1/2 bg-foreground/12",
                major ? "h-[18px]" : "h-3",
              )}
              style={{ left: percent(minute - lo) }}
              aria-hidden="true"
            />
          );
        })}
        {finite(now) && now >= lo && now <= hi && (
          <span
            className="pointer-events-none absolute -inset-y-1 z-10 w-[1.5px] -translate-x-1/2 rounded-full bg-foreground"
            data-slot="run-window-now"
            style={{ left: percent(now - lo) }}
            aria-hidden="true"
          />
        )}

        <motion.div
          className="group/window @container/window-block absolute inset-y-0.5 rounded-[7px]"
          data-slot="run-window-block"
          initial={false}
          animate={{ left: percent(start - lo), width: percent(length) }}
          transition={{ duration: instant ? 0 : 0.2, ease }}
        >
          <span
            data-slot="run-window-fill"
            className={cn(
              "absolute inset-0 overflow-hidden rounded-[inherit] bg-[linear-gradient(90deg,var(--run-window-start),var(--run-window-end))] shadow-[inset_0_0_0_0.5px_rgb(0_0_0/6%),0_4px_14px_-6px_var(--run-window-end)]",
              state === "done" && "opacity-75 saturate-[.6]",
            )}
            aria-hidden="true"
          >
            {state === "running" && (
              <>
                <motion.span
                  className="absolute inset-y-0 right-0 bg-(--run-window-unelapsed)"
                  initial={false}
                  animate={{ left: `${elapsed * 100}%` }}
                  transition={{ duration: instant ? 0 : 0.2, ease }}
                />
                {!reducedMotion && (
                  <motion.span
                    className="absolute inset-y-0 left-0 bg-[linear-gradient(100deg,transparent_30%,rgb(255_255_255/45%)_50%,transparent_70%)] bg-size-[220%_100%]"
                    initial={{ backgroundPosition: "120% 0" }}
                    animate={{ backgroundPosition: "-120% 0" }}
                    transition={{ duration: 2, ease: "linear", repeat: Infinity }}
                    style={{ width: `${elapsed * 100}%` }}
                  />
                )}
              </>
            )}
          </span>
          <span
            className={cn(
              "pointer-events-none absolute inset-y-0 right-[18px] flex min-w-0 items-center gap-[7px] overflow-hidden text-white @max-[56px]/window-block:hidden",
              editable ? "left-3.5" : "left-2.5",
            )}
          >
            <AgentPixelMark
              id={agent?.id ?? "agent"}
              animate={state === "running" && !reducedMotion}
            />
            {agent?.name && (
              <span
                dir="auto"
                className="min-w-0 truncate text-xs leading-4 font-medium text-shadow-sm"
              >
                {agent.name}
              </span>
            )}
          </span>
          {editable ? (
            controls.map(({ target, label, min, max, value, text }) => (
              <div
                key={target}
                className={cn(
                  "absolute touch-none select-none",
                  sliderFocus,
                  target === "move"
                    ? "inset-0 cursor-grab rounded-[inherit] active:cursor-grabbing"
                    : "top-1/2 grid h-full w-6 -translate-y-1/2 cursor-ew-resize place-items-center rounded-sm focus-visible:z-10",
                  target === "start" &&
                    "left-0 @max-[56px]/window-block:-left-5 @max-[56px]/window-block:rounded-r-none",
                  target === "end" &&
                    "right-0 @max-[56px]/window-block:-right-5 @max-[56px]/window-block:rounded-l-none",
                )}
                role="slider"
                tabIndex={0}
                aria-label={label}
                aria-valuemin={min}
                aria-valuemax={max}
                aria-valuenow={value}
                aria-valuetext={text}
                onPointerDown={(event) => beginDrag(target, event)}
                onKeyDown={(event) => onKey(target, event)}
              >
                {target === "start" && (
                  <span
                    className={cn(
                      gripStyle,
                      "left-1.5 opacity-0 motion-safe:transition-opacity group-hover/window:opacity-85 group-focus-within/window:opacity-85 pointer-coarse:opacity-85 @max-[56px]/window-block:right-0 @max-[56px]/window-block:left-auto @max-[56px]/window-block:bg-(--run-window-start)",
                    )}
                  />
                )}
                {target === "end" && (
                  <span
                    className={cn(
                      gripStyle,
                      "right-1.5 @max-[56px]/window-block:right-auto @max-[56px]/window-block:left-0 @max-[56px]/window-block:bg-(--run-window-end)",
                    )}
                  />
                )}
              </div>
            ))
          ) : (
            <span
              className={cn(gripStyle, "right-1.5 @max-[12px]/window-block:right-0.5")}
              aria-hidden="true"
            />
          )}
        </motion.div>
      </div>

      <div className="mt-1 flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs leading-4">
        <span className="min-w-0 text-foreground wrap-anywhere" dir="auto">
          {label || "Run"}{" "}
          <span className="text-muted-foreground tabular-nums">· {duration(length)}</span>
        </span>
        <motion.span
          key={state}
          className={cn(
            "min-w-0 text-muted-foreground tabular-nums wrap-anywhere",
            state === "running" && "text-(--run-window-live-ink)",
          )}
          initial={instant ? false : { opacity: 0, y: 2 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: instant ? 0 : 0.22, ease }}
        >
          {status}
        </motion.span>
      </div>
    </AgentChartCard>
  );
}
