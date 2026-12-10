"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "../lib/utils";

export type ThinkingSource = {
  label: string;
  icon?: ReactNode;
  href?: string;
  tooltip?: string;
};

export type ThinkingStep =
  | {
      kind: "search";
      label: string;
      activeLabel?: string;
      sources: ThinkingSource[];
      moreSources?: ThinkingSource[];
    }
  | { kind: "step"; label: string };

export type ThinkingStateProps = {
  steps: ThinkingStep[];
  doneLabel?: string;
  stepMs?: number;
  loop?: boolean;
  onDone?: (seconds: number) => void;
  className?: string;
};

const CHIP_MS = 160;

export function ThinkingState({
  steps,
  doneLabel = "Finished thinking",
  stepMs = 1300,
  loop = false,
  onDone,
  className,
}: ThinkingStateProps) {
  const list = useMemo(() => tidy(steps), [steps]);
  const pace = Number.isFinite(stepMs) && stepMs >= 0 ? stepMs : 1300;
  const [run, setRun] = useState(0);

  const [shown, setShown] = useState(Math.min(1, list.length));
  const [done, setDone] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [startAt, setStartAt] = useState(() => Date.now());
  const [open, setOpen] = useState(true);
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  const started = useRef(0);

  const touched = useRef(false);

  useEffect(() => {
    started.current = Date.now();
    setStartAt(started.current);
    setShown(Math.min(1, list.length));
    setDone(false);
    setSeconds(0);
    setOpen(true);
    setExpanded(new Set());
    const timers: number[] = [];

    let at = 0;
    list.forEach((step, i) => {
      if (i > 0) timers.push(window.setTimeout(() => setShown(i + 1), at));
      at +=
        pace +
        (step.kind === "search" ? (Math.min(step.sources.length, MAX_STAGGER) + 1) * CHIP_MS : 0);
    });
    timers.push(
      window.setTimeout(() => {
        const s = Math.max(1, Math.round((Date.now() - started.current) / 1000));
        setSeconds(s);
        setDone(true);
        onDone?.(s);
      }, at),
    );
    if (loop)
      timers.push(window.setTimeout(() => !touched.current && setRun((r) => r + 1), at + 4000));
    return () => timers.forEach(clearTimeout);
  }, [run, list, pace, loop]);

  const active = done ? -1 : shown - 1;

  return (
    <div
      key={run}
      data-slot="thinking-state"
      data-done={done || undefined}
      className={cn(
        "@container relative box-border w-full max-w-[440px] rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground antialiased shadow-xs",
        className,
      )}
    >
      <button
        type="button"
        data-slot="thinking-state-head"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "group/head flex h-11 w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent pe-3 ps-4 text-start transition-colors duration-150 hover:bg-muted/35 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[360px]:pe-2.5 @max-[360px]:ps-3.5 [@media(pointer:coarse)]:h-[52px] [-webkit-tap-highlight-color:transparent]",
          open ? "rounded-t-[9px] rounded-b-none" : "rounded-[9px]",
        )}
      >
        <span
          aria-hidden="true"
          className="grid size-4 flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]"
        >
          {Array.from({ length: 9 }, (_, i) => (
            <i
              key={done ? `done-${i}` : `busy-${i}`}
              style={{ animationDelay: `${PIXEL_DELAYS[i]}ms` }}
              className={cn(
                "rounded-[0.75px] bg-info forced-colors:bg-[CanvasText]",
                done
                  ? "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-400 motion-safe:fill-mode-both"
                  : "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
              )}
            />
          ))}
        </span>

        <span
          key={done ? "done" : "busy"}
          className="inline-flex min-w-0 flex-1 gap-2 font-medium whitespace-nowrap text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:duration-400 motion-safe:fill-mode-both"
        >
          {done ? (
            `Worked for ${format(seconds)}`
          ) : (
            <>
              <span className="relative text-muted-foreground">
                Thinking
                <ShimmerOverlay text="Thinking" />
              </span>
              <span className="font-normal tabular-nums text-muted-foreground">
                <Elapsed since={startAt} />
              </span>
            </>
          )}
        </span>

        <span
          aria-hidden="true"
          className="-me-1.5 grid size-7 flex-none place-items-center rounded-sm text-muted-foreground/75 transition-colors duration-150 group-hover/head:text-foreground motion-reduce:transition-none"
        >
          <svg
            viewBox="0 0 16 16"
            className={cn(
              "block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1] transition-transform duration-250 ease-out motion-reduce:transition-none",
              !open && "-rotate-90 [&:dir(rtl)]:rotate-90",
            )}
          >
            <path d="M4.5 6.25 8 9.75l3.5-3.5" />
          </svg>
        </span>
      </button>

      <div
        data-slot="thinking-state-body"
        data-open={open}
        className={cn(
          "grid border-t transition-[grid-template-rows,opacity,border-color] duration-350 ease-out motion-reduce:transition-none",
          open
            ? "grid-rows-[1fr] border-border/70 opacity-100"
            : "grid-rows-[0fr] border-transparent opacity-0",
        )}
      >
        <div className={cn("min-h-0", open ? "overflow-visible" : "overflow-hidden")} inert={!open}>
          <ol
            data-slot="thinking-state-list"
            aria-live="polite"
            className="m-0 list-none px-4 pt-3.5 pb-1 @max-[360px]:px-3.5 @max-[360px]:pt-3 @max-[360px]:pb-0.5"
          >
            {list.slice(0, shown).map((step, i) => {
              const isActive = i === active;
              const label =
                step.kind === "search" && isActive ? (step.activeLabel ?? "Searching") : step.label;
              return (
                <li
                  key={i}
                  data-slot="thinking-state-item"
                  data-kind={step.kind}
                  data-active={isActive || undefined}
                  className="relative grid grid-cols-[16px_minmax(0,1fr)] gap-2.5 pb-3 not-last:before:pointer-events-none not-last:before:absolute not-last:before:start-[7.5px] not-last:before:top-[22px] not-last:before:bottom-0.5 not-last:before:w-px not-last:before:origin-top not-last:before:bg-border not-last:before:content-[''] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:duration-500 motion-safe:fill-mode-both motion-safe:not-last:before:animate-[scale-y_520ms_var(--ui-ease)_both] forced-colors:not-last:before:bg-[CanvasText]"
                >
                  <span className="grid h-5 w-4 place-items-center" aria-hidden="true">
                    {step.kind === "search" ? (
                      <svg
                        viewBox="0 0 24 24"
                        className="block size-4 flex-none fill-none stroke-muted-foreground/75 [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6]"
                      >
                        <path d="M22 12A10 10 0 1 0 12 22" />
                        <path d="M20 5.7c-.93.07-2.13.43-2.96 1.5-1.5 1.94-3 2.1-4 1.46-1.5-.97-.24-2.54-2-3.4-1.15-.56-1.31-2.07-.67-3.26" />
                        <path d="M2 11c.76.66 1.83 1.27 3.09 1.27 2.6 0 3.12.5 3.12 2.48s0 1.99.52 3.48c.34.97.46 1.94-.22 2.77" />
                        <path d="m19.9 19.93 2.1 2.07m-.89-4.95a4.05 4.05 0 1 1-8.11 0 4.05 4.05 0 0 1 8.11 0Z" />
                      </svg>
                    ) : (
                      <span
                        className={cn(
                          "transition-[background-color,border-radius] duration-300 motion-reduce:transition-none",
                          isActive
                            ? "size-1.5 rounded-[1.5px] bg-info motion-safe:animate-[pulse-soft_1s_ease-in-out_infinite] forced-colors:bg-[CanvasText]"
                            : "size-[5px] rounded-full bg-muted-foreground/45 forced-colors:bg-[GrayText]",
                        )}
                      />
                    )}
                  </span>

                  <div className="min-w-0">
                    <span
                      dir="auto"
                      className={cn(
                        "relative inline-block max-w-full text-start whitespace-pre-line [overflow-wrap:anywhere] transition-colors duration-300 motion-reduce:transition-none",
                        isActive ? "text-muted-foreground" : "text-foreground/75",
                      )}
                    >
                      {label}
                      {isActive && <ShimmerOverlay text={label} />}
                    </span>

                    {step.kind === "search" && (
                      <div
                        data-slot="thinking-state-sources"
                        className="mt-2 flex flex-wrap gap-1.5 pt-px pb-0.5"
                      >
                        {[
                          ...step.sources,
                          ...(expanded.has(i) ? (step.moreSources ?? []) : []),
                        ].map((source, j) => (
                          <Source
                            key={source.label + j}
                            source={source}
                            delay={
                              j < step.sources.length
                                ? 120 + Math.min(j, MAX_STAGGER) * CHIP_MS
                                : Math.min(j - step.sources.length, MAX_STAGGER) * 70
                            }
                          />
                        ))}
                        {step.moreSources?.length ? (
                          <button
                            type="button"
                            data-slot="thinking-state-more"
                            aria-expanded={expanded.has(i)}
                            style={{
                              animationDelay: `${120 + Math.min(step.sources.length, MAX_STAGGER) * CHIP_MS}ms`,
                            }}
                            onClick={() => {
                              touched.current = true;
                              setExpanded((prev) => {
                                const next = new Set(prev);
                                if (next.has(i)) next.delete(i);
                                else next.add(i);
                                return next;
                              });
                            }}
                            className="relative inline-flex h-[26px] max-w-full cursor-pointer items-center gap-1.5 rounded-sm border border-border/70 bg-transparent px-2 text-xs leading-4 font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted/45 hover:text-foreground aria-expanded:bg-muted/75 aria-expanded:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:duration-400 motion-safe:fill-mode-both motion-reduce:transition-none [@media(pointer:coarse)]:h-8 [-webkit-tap-highlight-color:transparent]"
                          >
                            {expanded.has(i)
                              ? "Show less"
                              : `+${step.moreSources.length.toLocaleString("en-US")} more`}
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}

            {done && (
              <li
                data-slot="thinking-state-item"
                data-kind="done"
                className="relative grid grid-cols-[16px_minmax(0,1fr)] gap-2.5 pb-3 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:duration-500 motion-safe:fill-mode-both"
              >
                <span className="grid h-5 w-4 place-items-center" aria-hidden="true">
                  <svg
                    viewBox="0 0 16 16"
                    className="block size-4 flex-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-450 motion-safe:fill-mode-both"
                  >
                    <circle cx="8" cy="8" r="6.5" className="fill-info" />
                    <path
                      d="M5.4 8.3l1.75 1.75L10.7 6.4"
                      pathLength={1}
                      className="fill-none stroke-info-foreground [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.4] [stroke-dasharray:1] [stroke-dashoffset:1] motion-safe:animate-[stroke-to-zero_360ms_var(--ui-ease)_180ms_forwards] motion-reduce:[stroke-dashoffset:0]"
                    />
                  </svg>
                </span>
                <div className="min-w-0">
                  <span
                    dir="auto"
                    className="relative inline-block max-w-full text-start font-medium whitespace-pre-line text-foreground [overflow-wrap:anywhere]"
                  >
                    {doneLabel}
                  </span>
                </div>
              </li>
            )}
          </ol>
        </div>
      </div>
    </div>
  );
}

function ShimmerOverlay({ text }: { text: string }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.85)_50%,transparent_62%)] bg-[length:300%_100%] bg-no-repeat bg-clip-text text-transparent dark:bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.95)_50%,transparent_62%)] motion-safe:animate-[shimmer_1.6s_linear_infinite] motion-reduce:hidden"
    >
      {text}
    </span>
  );
}

function Source({ source, delay }: { source: ThinkingSource; delay: number }) {
  const tip = source.tooltip ?? source.href?.replace(/^https?:\/\//, "");
  const isCount = !source.icon;
  const inner = (
    <>
      {source.icon && (
        <span
          className="grid size-3.5 flex-none place-items-center overflow-hidden rounded-[4px] ring-1 ring-border/70 [&_img]:size-full [&_img]:object-contain [&_svg]:size-full"
          onErrorCapture={(e) => (e.currentTarget.style.display = "none")}
        >
          {source.icon}
        </span>
      )}
      <span className="truncate" dir="auto" title={tip ? undefined : source.label}>
        {source.label}
      </span>
      {tip && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-2 w-max max-w-[min(320px,80vw)] -translate-x-1/2 translate-y-1 rounded-sm border border-border/80 bg-popover px-2 py-1 text-xs leading-4 [overflow-wrap:anywhere] text-muted-foreground opacity-0 shadow-float transition-[opacity,transform] duration-200 ease-out group-hover/source:translate-y-0 group-hover/source:opacity-100 group-hover/source:delay-250 group-focus-visible/source:translate-y-0 group-focus-visible/source:opacity-100 group-focus-visible/source:delay-250 motion-reduce:transition-none"
        >
          {tip}
        </span>
      )}
    </>
  );
  const chipClassName = cn(
    "group/source relative inline-flex h-[26px] max-w-full items-center gap-1.5 rounded-sm border border-border/70 text-xs leading-4 no-underline motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:duration-400 motion-safe:fill-mode-both [@media(pointer:coarse)]:h-8",
    isCount
      ? "bg-transparent px-2 text-muted-foreground"
      : "bg-card pe-2 ps-1.5 text-foreground shadow-xs",
    source.href &&
      "cursor-pointer transition-colors duration-150 hover:bg-muted/45 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none",
  );
  const props = {
    "data-slot": "thinking-state-source",
    "data-count": isCount || undefined,
    className: chipClassName,
    style: { animationDelay: `${delay}ms` },
  };
  return source.href ? (
    <a {...props} href={source.href} target="_blank" rel="noreferrer">
      {inner}
    </a>
  ) : (
    <span {...props}>{inner}</span>
  );
}

const PIXEL_DELAYS = [0, 120, 240, 120, 240, 360, 240, 360, 480];

const format = (secs: number) => {
  const s = Number.isFinite(secs) ? Math.max(0, Math.floor(secs)) : 0;
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${String(m % 60).padStart(2, "0")}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
};

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  return <>{format((now - since) / 1000)}</>;
}

const MAX_STAGGER = 12;

const sourcesOf = (value: unknown): ThinkingSource[] =>
  Array.isArray(value)
    ? value
        .filter((s) => s && typeof s === "object")
        .map((s) => ({ ...s, label: String(s.label ?? "") }))
    : [];

const tidy = (steps: unknown): ThinkingStep[] =>
  Array.isArray(steps)
    ? steps
        .filter((s) => s && typeof s === "object")
        .map((s) =>
          s.kind === "search"
            ? {
                ...s,
                label: String(s.label ?? ""),
                sources: sourcesOf(s.sources),
                moreSources: sourcesOf(s.moreSources),
              }
            : { kind: "step" as const, label: String(s.label ?? "") },
        )
    : [];
