"use client";

import { cva } from "class-variance-authority";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type Recommendation = {
  id: string;
  label: string;
  reason: ReactNode;
  signal: 0 | 1 | 2 | 3;
};

export type SmartRecommendationProps = {
  title?: string;
  options: Recommendation[];
  onAccept?: (option: Recommendation) => void;
  onUndo?: (option: Recommendation) => void;
  defaultOpen?: boolean;
  className?: string;
};

const signalText = ["No signal", "Weak signal", "Good signal", "Strong signal"];

const level = (s: unknown): 0 | 1 | 2 | 3 => {
  const n = Math.round(Number(s));
  return (Number.isFinite(n) ? Math.min(3, Math.max(0, n)) : 0) as 0 | 1 | 2 | 3;
};

const lowerFirst = (s: string) =>
  /^\p{Lu}\p{Ll}/u.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;

const actionButtonVariants = cva(
  "inline-flex h-7 min-w-0 max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-sm text-[13px] leading-5 font-medium whitespace-nowrap transition-[background-color,border-color,box-shadow,transform] duration-150 ease-out active:scale-97 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-9 [-webkit-tap-highlight-color:transparent]",
  {
    variants: {
      variant: {
        secondary:
          "flex-none border border-border/80 bg-card pe-2.5 ps-2 text-foreground shadow-xs hover:border-border hover:bg-muted/40 aria-expanded:bg-muted/60 [@media(pointer:coarse)]:pe-3.5 [@media(pointer:coarse)]:ps-3 [&_svg]:text-muted-foreground",
        primary:
          "border border-transparent bg-primary px-2.5 text-primary-foreground hover:bg-primary/90 [@media(pointer:coarse)]:px-3.5 forced-colors:border-[ButtonBorder]",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  },
);

export function SmartRecommendation({
  title = "Smart recommendation",
  options,
  onAccept,
  onUndo,
  defaultOpen = true,
  className,
}: SmartRecommendationProps) {
  const [chosen, setChosen] = useState(0);
  const [accepted, setAccepted] = useState<number | null>(null);
  const [open, setOpen] = useState(defaultOpen);
  const [menu, setMenu] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const [flip, setFlip] = useState(false);
  useLayoutEffect(() => {
    const alt = menuRef.current;
    const pop = popRef.current;
    const card = cardRef.current;
    if (!menu || !alt || !pop || !card || getComputedStyle(alt).position === "static")
      return setFlip(false);

    setFlip(
      alt.getBoundingClientRect().right - pop.offsetWidth < card.getBoundingClientRect().left - 24,
    );
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent) =>
      !menuRef.current?.contains(getEventTarget(e) as Node) && setMenu(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [menu]);

  const at = chosen < options.length ? chosen : 0;
  const current = options[at];

  if (!current) return null;
  const isRecommended = at === 0;
  const done = accepted === at;
  const signal = level(current.signal);
  const acceptText = `Accept ${lowerFirst(String(current.label))}`;

  return (
    <section
      ref={cardRef}
      data-slot="smart-recommendation"
      data-accepted={done || undefined}
      aria-label={title}
      className={cn(
        "@container box-border w-full max-w-[440px] rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased shadow-xs",
        className,
      )}
    >
      <button
        type="button"
        data-slot="smart-recommendation-head"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="group/head flex h-11 w-full cursor-pointer items-center gap-2 rounded-t-[9px] border-0 bg-transparent pe-3 ps-4 text-start transition-colors duration-150 hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none @max-[340px]:pe-2.5 @max-[340px]:ps-3.5 [@media(pointer:coarse)]:h-12 [-webkit-tap-highlight-color:transparent]"
      >
        <SparkMark />
        <span className="min-w-0 truncate font-medium text-foreground" dir="auto" title={title}>
          {title}
        </span>
        {!isRecommended && (
          <span
            data-slot="smart-recommendation-pill"
            className="flex-none rounded-[5px] bg-[color-mix(in_srgb,var(--ui-indigo)_12%,transparent)] px-1.5 text-xs leading-5 font-medium text-[var(--ui-indigo)] dark:bg-[color-mix(in_srgb,var(--ui-indigo)_20%,transparent)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-300 motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
          >
            Alternative
          </span>
        )}
        <span
          className={cn(
            "ms-auto grid size-5 flex-none place-items-center text-muted-foreground/75 transition-[transform,color] duration-300 ease-out group-hover/head:text-foreground motion-reduce:transition-none",
            !open && "-rotate-90 [&:dir(rtl)]:rotate-90",
          )}
        >
          <Icon d="m4.5 6.25 3.5 3.5 3.5-3.5" />
        </span>
      </button>

      <div
        data-slot="smart-recommendation-body"
        data-open={open || undefined}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-350 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <p
          key={at}
          dir="auto"
          className={cn(
            "m-0 min-h-0 overflow-hidden px-4 text-start text-[13px] leading-5 whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-350 motion-safe:fill-mode-both @max-[340px]:px-3.5 [&_strong]:font-medium [&_strong]:text-foreground",
            open && "pb-3.5",
          )}
        >
          {current.reason}
        </p>
      </div>

      <footer
        data-slot="smart-recommendation-foot"
        className="flex min-h-12 flex-wrap items-center justify-between gap-x-2.5 gap-y-2 border-t border-border/70 py-2.5 pe-2.5 ps-4 @max-[340px]:ps-3.5"
      >
        <span
          data-slot="smart-recommendation-signal"
          data-level={signal}
          title={signalText[signal]}
          className="inline-flex items-center gap-2 text-xs leading-4 whitespace-nowrap text-muted-foreground"
        >
          <SignalBars value={signal} />
          {signalText[signal]}
        </span>

        <div
          data-slot="smart-recommendation-actions"
          className="ms-auto flex min-w-0 max-w-full items-center gap-2 @max-[420px]:relative"
        >
          {options.length > 1 && !done && (
            <div ref={menuRef} className="relative flex-none @max-[420px]:static">
              <button
                type="button"
                data-slot="smart-recommendation-alternatives"
                className={actionButtonVariants({ variant: "secondary" })}
                aria-haspopup="menu"
                aria-expanded={menu}
                onClick={() => setMenu((m) => !m)}
              >
                <Icon d="M5 12.5v-9M2.75 5.75 5 3.5l2.25 2.25M11 3.5v9M8.75 10.25 11 12.5l2.25-2.25" />
                Alternatives
              </button>
              {menu && (
                <div
                  ref={popRef}
                  data-slot="smart-recommendation-menu"
                  data-flip={flip || undefined}
                  role="menu"
                  className={cn(
                    "absolute bottom-[calc(100%+6px)] z-5 grid max-h-[min(320px,60vh)] w-[248px] grid-cols-[minmax(0,1fr)] gap-0.5 overflow-y-auto overscroll-contain rounded-lg border border-border/80 bg-popover p-1 shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:fill-mode-both @max-[420px]:w-[min(248px,calc(100cqw-20px))]",
                    flip ? "right-auto left-0" : "right-0",
                  )}
                >
                  {options.map((o, i) => {
                    const optSignal = level(o.signal);
                    const selected = i === at;
                    return (
                      <button
                        key={`${o.id}-${i}`}
                        type="button"
                        data-slot="smart-recommendation-option"
                        role="menuitemradio"
                        aria-checked={selected}
                        onClick={() => {
                          setChosen(i);
                          setMenu(false);
                          setOpen(true);
                        }}
                        className={cn(
                          "flex h-8 w-full cursor-pointer items-center justify-between gap-2.5 rounded-sm border-0 bg-transparent pe-2.5 ps-2 text-start text-[13px] leading-5 text-popover-foreground transition-colors duration-100 ease-out hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-10 [-webkit-tap-highlight-color:transparent]",
                          selected &&
                            "bg-info-soft/75 ring-1 ring-inset ring-info/35 hover:bg-info-soft forced-colors:border forced-colors:border-[Highlight]",
                        )}
                      >
                        <span className="inline-flex min-w-0 flex-[0_1_auto] items-center gap-1.5">
                          <span className="min-w-0 truncate" dir="auto" title={o.label}>
                            {o.label}
                          </span>
                          {i === 0 && (
                            <span className="flex-none rounded-[5px] bg-info-soft px-[5px] text-[11px] leading-[18px] font-medium text-info forced-colors:border forced-colors:border-[CanvasText]">
                              Recommended
                            </span>
                          )}
                        </span>
                        <SignalBars value={optSignal} ariaLabel={signalText[optSignal]} />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {done ? (
            <>
              <span
                data-slot="smart-recommendation-done"
                role="status"
                className="inline-flex h-7 min-w-0 items-center gap-1.5 rounded-sm bg-success-soft pe-2.5 ps-2 text-[13px] leading-5 font-medium text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-300 motion-safe:fill-mode-both [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:pe-3.5 [@media(pointer:coarse)]:ps-3 forced-colors:border forced-colors:border-[CanvasText]"
              >
                <Icon d="m3.5 8.5 3 3 6-7" />
                <span className="min-w-0 truncate" title={`${current.label} accepted`}>
                  <bdi>{current.label}</bdi> accepted
                </span>
              </span>
              <button
                type="button"
                data-slot="smart-recommendation-undo"
                className={actionButtonVariants({ variant: "secondary" })}
                onClick={() => {
                  setAccepted(null);
                  onUndo?.(current);
                }}
              >
                <Icon d="M3.5 6.5h6.25a2.75 2.75 0 0 1 0 5.5H8M5.75 4.25 3.5 6.5l2.25 2.25" />
                Undo
              </button>
            </>
          ) : (
            <button
              type="button"
              data-slot="smart-recommendation-accept"
              className={actionButtonVariants({ variant: "primary" })}
              title={acceptText}
              onClick={() => {
                setAccepted(at);
                setMenu(false);
                onAccept?.(current);
              }}
            >
              <span className="min-w-0 truncate">{acceptText}</span>
            </button>
          )}
        </div>
      </footer>
    </section>
  );
}

function SignalBars({ value, ariaLabel }: { value: 0 | 1 | 2 | 3; ariaLabel?: string }) {
  return (
    <span
      data-slot="smart-recommendation-bars"
      data-level={value}
      className="inline-flex flex-none items-end gap-0.5"
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
    >
      {([1, 2, 3] as const).map((n) => {
        const on = value >= n;
        return (
          <span
            key={n}
            data-on={on || undefined}
            className={cn(
              "w-[3px] rounded-[1px] transition-colors duration-250 ease-out motion-reduce:transition-none",
              n === 1 ? "h-[5px]" : n === 2 ? "h-2" : "h-[11px]",
              on
                ? value === 1
                  ? "bg-warning forced-colors:bg-[CanvasText]"
                  : value === 2
                    ? "bg-info forced-colors:bg-[CanvasText]"
                    : "bg-success forced-colors:bg-[CanvasText]"
                : value === 0 && n === 1
                  ? "bg-muted-foreground/40 forced-colors:bg-[GrayText]"
                  : "bg-foreground/12 dark:bg-foreground/15 forced-colors:bg-[GrayText]",
            )}
          />
        );
      })}
    </span>
  );
}

const SparkMark = () => (
  <svg viewBox="0 0 16 16" className="block size-4 flex-none fill-info" aria-hidden="true">
    <path d="M6.5 2.2c.2 0 .36.14.4.33.53 2.6 1.4 3.48 4 4.02a.4.4 0 0 1 0 .79c-2.6.53-3.47 1.4-4 4a.4.4 0 0 1-.8 0c-.53-2.6-1.4-3.47-4-4a.4.4 0 0 1 0-.79c2.6-.54 3.47-1.42 4-4.02a.4.4 0 0 1 .4-.33Z" />
    <path d="M12 9.6c.12 0 .22.08.25.2.28 1.3.72 1.75 2.03 2.03a.25.25 0 0 1 0 .49c-1.31.28-1.75.72-2.03 2.03a.25.25 0 0 1-.5 0c-.28-1.31-.72-1.75-2.03-2.03a.25.25 0 0 1 0-.49c1.31-.28 1.75-.73 2.03-2.03a.25.25 0 0 1 .25-.2Z" />
  </svg>
);

const Icon = ({ d }: { d: string }) => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
