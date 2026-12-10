"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "../lib/utils";

export type ProgressStep = {
  id: string;
  label: string;
  done?: boolean;
  icon?: ReactNode;
};

export type ProgressTrackerProps = {
  title?: string;
  steps: ProgressStep[];
  autoPlay?: boolean;
  interval?: number;
  onChange?: (steps: ProgressStep[]) => void;
  className?: string;
};

const num = new Intl.NumberFormat("en");

export function ProgressTracker({
  title = "Getting started",
  steps: initial,
  autoPlay = false,
  interval = 2200,
  onChange,
  className,
}: ProgressTrackerProps) {
  const [done, setDone] = useState(() => new Set(initial.filter((s) => s.done).map((s) => s.id)));
  const [playing, setPlaying] = useState(autoPlay);

  const seen = useRef(new Set(initial.map((s) => s.id)));
  const ids = initial.map((s) => s.id).join("|");
  useEffect(() => {
    const fresh = initial.filter((s) => !seen.current.has(s.id));
    fresh.forEach((s) => seen.current.add(s.id));
    if (fresh.some((s) => s.done)) {
      setDone((prev) => new Set([...prev, ...fresh.filter((s) => s.done).map((s) => s.id)]));
    }
  }, [ids]);

  const total = initial.length;
  const count = initial.filter((s) => done.has(s.id)).length;
  const progress = total ? count / total : 0;

  const toggle = (id: string) => {
    const next = new Set(done);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setDone(next);
    onChange?.(initial.map((s) => ({ ...s, done: next.has(s.id) })));
  };

  useEffect(() => {
    if (!playing) return;
    const open = initial.find((s) => !done.has(s.id));
    const t = window.setTimeout(
      () => {
        if (open) toggle(open.id);
        else setDone(new Set(initial.filter((s) => s.done).map((s) => s.id)));
      },
      open ? interval : interval * 2,
    );
    return () => clearTimeout(t);
  }, [playing, done]);

  return (
    <div
      data-slot="progress-tracker"
      data-complete={count === total || undefined}
      onPointerDown={() => setPlaying(false)}
      onKeyDown={() => setPlaying(false)}
      className={cn(
        "box-border w-full max-w-[360px] rounded-panel border border-border/70 bg-card px-1.5 pt-3.5 pb-1.5 text-foreground shadow-card antialiased motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:animation-duration-300 motion-safe:fill-mode-both",
        className,
      )}
    >
      <div className="flex items-baseline justify-between gap-3 px-2.5">
        <h3
          className="m-0 min-w-0 wrap-anywhere font-medium text-foreground text-sm leading-5"
          dir="auto"
          title={title}
        >
          {title}
        </h3>
        <span
          className="tabular-nums whitespace-nowrap text-muted-foreground text-xs"
          aria-hidden="true"
        >
          <span
            key={count}
            className="inline-block text-foreground font-medium motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-300"
          >
            {num.format(count)}
          </span>
          /{num.format(total)}
        </span>
      </div>

      <div
        className="relative h-1.5 mx-2.5 mt-2.5 mb-2 rounded-full overflow-hidden bg-muted"
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={count}
        aria-valuetext={`${num.format(count)} of ${num.format(total)} done`}
      >
        <span
          className="absolute inset-0 rounded-[inherit] origin-left overflow-hidden bg-info motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-out"
          style={{ transform: `scaleX(${progress})` }}
        >
          <span
            key={count}
            className="absolute inset-0 bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.4)_50%,transparent_62%)] bg-[length:300%_100%] bg-no-repeat motion-safe:animate-[shimmer_1200ms_ease-out_both] motion-reduce:hidden"
          />
        </span>
      </div>

      <ul className="grid grid-cols-[minmax(0,1fr)] gap-0.5 m-0 p-0 list-none">
        {initial.map((step, index) => {
          const checked = done.has(step.id);
          return (
            <li
              key={step.id}
              className="relative motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:blur-in-3 motion-safe:animation-duration-300 motion-safe:fill-mode-both"
              style={{ animationDelay: `${120 + Math.min(index, 12) * 60}ms` }}
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                className="flex items-center gap-3 w-full m-0 rounded-lg border-0 bg-transparent px-2.5 py-1.5 text-inherit text-[13.5px] leading-5 text-left cursor-pointer hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring motion-safe:transition-colors motion-safe:duration-150"
                onClick={() => toggle(step.id)}
              >
                <span
                  className={cn(
                    "relative shrink-0 grid place-items-center size-4 rounded-full border motion-safe:transition-[background-color,border-color,transform] motion-safe:duration-200",
                    checked
                      ? "bg-info border-info text-info-foreground"
                      : "bg-transparent border-input",
                  )}
                  aria-hidden="true"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className={cn(
                      "size-3 fill-none stroke-current stroke-[2.4] [stroke-linecap:round] [stroke-linejoin:round] [stroke-dasharray:1] motion-safe:transition-[stroke-dashoffset] motion-safe:duration-300",
                      checked
                        ? "[stroke-dashoffset:0] motion-safe:delay-100"
                        : "[stroke-dashoffset:1]",
                    )}
                  >
                    <path d="M6.5 12.5l3.5 3.5 7.5-8" pathLength={1} />
                  </svg>
                </span>
                <span
                  className={cn(
                    "flex-1 min-w-0 truncate motion-safe:transition-colors motion-safe:duration-250",
                    checked && "text-muted-foreground",
                  )}
                  title={step.label || undefined}
                >
                  <span
                    dir="auto"
                    className={cn(
                      "bg-[linear-gradient(currentColor,currentColor)] bg-[position:0_58%] bg-no-repeat motion-safe:transition-[background-size] motion-safe:duration-400",
                      checked
                        ? "bg-[length:100%_1.5px] motion-safe:delay-150"
                        : "bg-[length:0%_1.5px]",
                    )}
                  >
                    {step.label || "\u00a0"}
                  </span>
                </span>
                {step.icon && (
                  <span
                    className={cn(
                      "grid size-4 shrink-0 place-items-center overflow-hidden text-muted-foreground [&_svg]:size-full [&_img]:size-full [&_img]:object-contain motion-safe:transition-opacity motion-safe:duration-250",
                      checked && "opacity-45",
                    )}
                    aria-hidden="true"
                  >
                    {step.icon}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
