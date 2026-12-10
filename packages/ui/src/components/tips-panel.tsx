"use client";

import { cva } from "class-variance-authority";
import { useState, type ReactNode } from "react";
import { cn } from "../lib/utils";

export type Tip = {
  id: string;
  title: string;
  description: ReactNode;
  action: string;
  doneLabel?: string;
  primary?: boolean;
  onAction?: () => void;
};

export type TipsPanelProps = {
  title?: string;
  tips: Tip[];
  onClose?: () => void;
  closeLabel?: string;
  className?: string;
};

const tipsPanelButtonVariants = cva(
  "inline-flex min-h-7 max-w-full cursor-pointer items-center rounded-sm px-2.5 py-1 text-start text-[13px] leading-5 font-medium [overflow-wrap:anywhere] [-webkit-tap-highlight-color:transparent] transition-[box-shadow,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:min-h-[34px] forced-colors:border forced-colors:border-[ButtonText]",
  {
    variants: {
      variant: {
        default:
          "border border-border/80 bg-card text-foreground shadow-xs hover:border-border hover:bg-muted/40 dark:bg-muted/60 dark:hover:bg-muted",
        primary:
          "border border-transparent bg-primary text-primary-foreground shadow-none hover:bg-primary/90",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export function TipsPanel({
  title = "Tips",
  tips,
  onClose,
  closeLabel = "Close",
  className,
}: TipsPanelProps) {
  const [done, setDone] = useState<Set<string>>(new Set());

  const seen = new Map<string, number>();
  const keyed = tips.map((tip) => {
    const n = seen.get(tip.id) ?? 0;
    seen.set(tip.id, n + 1);
    return { tip, key: n ? `${tip.id}#${n}` : tip.id };
  });

  const doneCount = keyed.filter((k) => done.has(k.key)).length;

  return (
    <section
      data-slot="tips-panel"
      aria-label={title}
      className={cn(
        "box-border flex w-full max-w-[760px] flex-col rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased shadow-xs forced-colors:border-[CanvasText]",
        className,
      )}
    >
      <header
        data-slot="tips-panel-head"
        className="flex items-center justify-between gap-3 border-b border-border/70 px-4 py-3"
      >
        <h3
          data-slot="tips-panel-title"
          dir="auto"
          className="m-0 min-w-0 text-[15px] leading-6 font-medium text-foreground [overflow-wrap:anywhere]"
        >
          {title}
        </h3>
        <span
          data-slot="tips-panel-count"
          aria-live="polite"
          className="flex-none text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums"
        >
          {count.format(doneCount)}/{count.format(tips.length)} done
        </span>
      </header>

      <div
        data-slot="tips-panel-body"
        className="@container max-h-[var(--ui-tpc-max-height,420px)] overflow-y-auto [scrollbar-width:thin]"
      >
        <ul
          data-slot="tips-panel-grid"
          className="m-0 grid list-none grid-cols-1 gap-2 p-3 @[381px]:grid-cols-2 @[561px]:grid-cols-3"
        >
          {keyed.map(({ tip, key }, i) => {
            const isDone = done.has(key);
            return (
              <li
                key={key}
                data-slot="tips-panel-item"
                data-done={isDone || undefined}
                style={{ animationDelay: `${80 + Math.min(i, 12) * 50}ms` }}
                className={cn(
                  "flex flex-col items-start rounded-md border border-border/70 p-3 transition-colors duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[480ms] motion-safe:fill-mode-both motion-reduce:transition-none",
                  isDone && "bg-muted/45",
                )}
              >
                <p
                  data-slot="tips-panel-item-title"
                  dir="auto"
                  className="m-0 max-w-full text-start text-[13px] leading-5 font-medium text-foreground [overflow-wrap:anywhere]"
                >
                  {tip.title}
                </p>
                <p
                  data-slot="tips-panel-item-description"
                  dir="auto"
                  className="mt-0.5 mb-3 max-w-full flex-1 text-start text-[13px] leading-5 whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]"
                >
                  {tip.description}
                </p>
                {isDone ? (
                  <span
                    data-slot="tips-panel-done"
                    role="status"
                    className="inline-flex min-h-7 max-w-full items-center gap-1.5 text-[13px] leading-5 font-medium text-success [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] [@media(pointer:coarse)]:min-h-[34px]"
                  >
                    <CheckIcon />
                    {tip.doneLabel ?? "Done"}
                  </span>
                ) : (
                  <button
                    type="button"
                    data-slot="tips-panel-action"
                    className={tipsPanelButtonVariants({
                      variant: tip.primary ? "primary" : "default",
                    })}
                    onClick={() => {
                      setDone((d) => new Set(d).add(key));
                      tip.onAction?.();
                    }}
                  >
                    {tip.action}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {onClose && (
        <footer
          data-slot="tips-panel-foot"
          className="flex justify-end border-t border-border/70 p-2"
        >
          <button
            type="button"
            data-slot="tips-panel-close"
            className={tipsPanelButtonVariants({ variant: "default" })}
            onClick={onClose}
          >
            {closeLabel}
          </button>
        </footer>
      )}
    </section>
  );
}

const count = new Intl.NumberFormat("en");

export const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd
    data-slot="tips-panel-kbd"
    className="inline-grid h-[18px] min-w-5 place-items-center rounded-[5px] border border-border/80 bg-card px-[5px] align-[1px] [font-family:inherit] text-[11px] leading-none font-medium text-foreground shadow-xs dark:bg-muted/70 forced-colors:border-[CanvasText]"
  >
    {children}
  </kbd>
);

const CheckIcon = () => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    aria-hidden="true"
    className="block size-4 flex-none"
  >
    <circle cx="8" cy="8" r="6.5" fill="currentColor" />
    <path
      d="m5.6 8.1 1.7 1.7 3.2-3.4"
      fill="none"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="stroke-success-foreground"
    />
  </svg>
);
