"use client";
import { useSchedule } from "../internal/use-schedule";

import { cva } from "class-variance-authority";
import { useRequestActions } from "../internal/use-request-actions";
import { useIsomorphicLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { useState, useRef } from "react";
import { cn } from "../lib/utils";

export type Decision = {
  requestId?: string;
  id: string;
  title: string;
  detail?: string;
  primary: string;
  secondary: string;
  collapsed?: boolean;
};

export type DecisionQueueProps = {
  decisions: Decision[];
  onDecide?: (decision: Decision, answer: "primary" | "secondary") => void;
  className?: string;
};

type State = { open: boolean; answered?: string; gone?: boolean };

const decisionButtonVariants = cva(
  "inline-flex min-h-7 max-w-full cursor-pointer items-center justify-center rounded-sm px-2.5 py-1 text-center text-[13px] leading-5 font-medium [overflow-wrap:anywhere] [-webkit-tap-highlight-color:transparent] transition-[background-color,box-shadow,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:min-h-9 [@media(pointer:coarse)]:px-3.5 [@media(pointer:coarse)]:py-2 forced-colors:border forced-colors:border-[ButtonText]",
  {
    variants: {
      variant: {
        primary:
          "border border-transparent bg-primary text-primary-foreground shadow-none hover:bg-primary/90",
        secondary:
          "border border-border/80 bg-card text-foreground shadow-xs hover:border-border hover:bg-muted/40 dark:bg-muted/60 dark:hover:bg-muted",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  },
);

export function DecisionQueue({ decisions, onDecide, className }: DecisionQueueProps) {
  const schedule = useSchedule();

  const revisions = new Map(
    decisions.map((d) => [
      d.id,
      JSON.stringify([d.requestId, d.title, d.detail, d.primary, d.secondary]),
    ]),
  );
  const actions = useRequestActions<void>(revisions);
  const [state, setState] = useState<Record<string, State>>(() =>
    Object.fromEntries(decisions.map((d) => [d.id, { open: !d.collapsed }])),
  );
  const current = useRef(revisions);
  useIsomorphicLayoutEffect(() => {
    const prev = current.current;
    current.current = revisions;
    if (
      prev.size !== revisions.size ||
      decisions.some((d) => prev.get(d.id) !== revisions.get(d.id))
    ) {
      setState((old) =>
        Object.fromEntries(
          decisions.map((d) => [
            d.id,
            prev.get(d.id) === revisions.get(d.id) ? old[d.id] : { open: !d.collapsed },
          ]),
        ),
      );
    }
  });
  const patch = (id: string, next: Partial<State>) =>
    setState((s) => ({ ...s, [id]: { ...s[id], ...next } }));

  const open = decisions.filter((d) => !state[d.id]?.answered).length;
  const count = new Intl.NumberFormat("en").format(open);

  const decide = (d: Decision, answer: "primary" | "secondary") => {
    void actions.run(
      d.id,
      () => onDecide?.(d, answer),
      undefined,
      () => {
        patch(d.id, { answered: answer === "primary" ? d.primary : d.secondary });

        schedule.delay(() => {
          if (current.current.get(d.id) !== revisions.get(d.id)) return;
          setState((s) => {
            if (!s[d.id]?.answered) return s;
            const next = { ...s, [d.id]: { ...s[d.id], gone: true } };
            const folded = decisions.find(
              (x) => x.id !== d.id && !next[x.id]?.open && !next[x.id]?.answered,
            );
            if (folded) next[folded.id] = { ...next[folded.id], open: true };
            return next;
          });
        }, 1100);
      },
    );
  };

  return (
    <section
      data-slot="decision-inbox"
      data-clear={open === 0 || undefined}
      className={cn(
        "@container box-border w-full max-w-[440px] overflow-hidden rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased shadow-xs forced-colors:border-[CanvasText]",
        className,
      )}
    >
      {actions.failed && <p role="alert">Decision failed. Try again.</p>}
      <header
        data-slot="decision-inbox-head"
        aria-live="polite"
        className="flex h-11 items-center gap-2 border-b border-border/70 px-4 text-[13px] leading-5 font-medium text-foreground @max-[340px]:px-3.5"
      >
        {open > 0 ? (
          <>
            <AlertIcon className="text-warning motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-60 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both" />
            <span className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both">
              {count} {open === 1 ? "needs" : "need"} your input
            </span>
          </>
        ) : (
          <>
            <DoneIcon className="text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-60 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both" />
            <span className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both">
              All caught up
            </span>
          </>
        )}
      </header>

      <div data-slot="decision-inbox-list">
        {decisions.map((d, i) => {
          const s = state[d.id] ?? { open: true };
          const prevGone = i > 0 && Boolean(state[decisions[i - 1].id]?.gone);
          return (
            <div
              key={d.id}
              data-slot="decision-inbox-row"
              data-gone={s.gone || undefined}
              inert={s.gone}
              className={cn(
                "grid [transition:grid-template-rows_460ms_cubic-bezier(0.22,1,0.36,1),opacity_300ms_ease] motion-reduce:transition-none",
                s.gone ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
              )}
            >
              <div className="min-h-0 overflow-hidden">
                <div
                  data-slot="decision-inbox-item"
                  data-open={s.open || undefined}
                  data-answered={s.answered ? true : undefined}
                  className={cn(
                    i > 0 &&
                      (prevGone ? "border-t border-transparent" : "border-t border-border/70"),
                    s.open
                      ? "px-4 pt-3.5 pb-4 @max-[340px]:px-3.5 @max-[340px]:pt-3 @max-[340px]:pb-3.5"
                      : "p-0",
                  )}
                >
                  {s.open ? (
                    <p
                      data-slot="decision-inbox-title"
                      dir="auto"
                      className="m-0 block w-full text-start text-[13px] leading-5 font-medium text-foreground [overflow-wrap:anywhere]"
                    >
                      {d.title}
                    </p>
                  ) : (
                    <button
                      type="button"
                      data-slot="decision-inbox-title"
                      dir="auto"
                      title={d.title}
                      onClick={() => patch(d.id, { open: true })}
                      className="m-0 block w-full cursor-pointer wrap-anywhere border-0 bg-transparent px-4 py-3.5 text-start text-[13px] leading-5 font-normal text-muted-foreground [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out hover:bg-muted/50 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none @max-[340px]:px-3.5"
                    >
                      {d.title}
                    </button>
                  )}
                  <div
                    data-slot="decision-inbox-body"
                    data-open={s.open || undefined}
                    className={cn(
                      "grid transition-[grid-template-rows] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                      s.open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                    )}
                  >
                    <div className="-mx-1 -mb-1 min-h-0 overflow-hidden px-1 pb-1">
                      {d.detail && (
                        <p
                          data-slot="decision-inbox-detail"
                          dir="auto"
                          className="mt-0.5 mb-0 text-[13px] leading-5 whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]"
                        >
                          {d.detail}
                        </p>
                      )}
                      <div
                        data-slot="decision-inbox-actions"
                        className="mt-3 flex min-h-7 flex-wrap items-center gap-2 [@media(pointer:coarse)]:min-h-9"
                      >
                        {s.answered ? (
                          <span
                            data-slot="decision-inbox-done"
                            role="status"
                            className="inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-sm bg-success-soft py-1 ps-2 pe-2.5 text-[13px] leading-5 font-medium text-success [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] [@media(pointer:coarse)]:min-h-9 [@media(pointer:coarse)]:py-2 [@media(pointer:coarse)]:ps-3 [@media(pointer:coarse)]:pe-3.5 forced-colors:border forced-colors:border-[CanvasText]"
                          >
                            <DoneIcon />
                            <span dir="auto" className="min-w-0">
                              {s.answered}
                            </span>
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              data-slot="decision-inbox-primary"
                              dir="auto"
                              className={decisionButtonVariants({ variant: "primary" })}
                              disabled={actions.get(d.id)?.pending}
                              onClick={() => decide(d, "primary")}
                            >
                              {d.primary}
                            </button>
                            <button
                              type="button"
                              data-slot="decision-inbox-secondary"
                              dir="auto"
                              className={decisionButtonVariants({ variant: "secondary" })}
                              disabled={actions.get(d.id)?.pending}
                              onClick={() => decide(d, "secondary")}
                            >
                              {d.secondary}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <p
          data-slot="decision-inbox-empty"
          className={cn(
            "m-0 px-4 py-3.5 text-[13px] leading-5 text-muted-foreground @max-[340px]:p-3.5",
            open === 0
              ? "block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:delay-300 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
              : "hidden",
          )}
        >
          Nothing waiting on you – new decisions show up here.
        </p>
      </div>
    </section>
  );
}

const AlertIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    aria-hidden="true"
    className={cn("block size-4 flex-none", className)}
  >
    <path
      d="M6.7 2.3a1.5 1.5 0 0 1 2.6 0l5.4 9.4A1.5 1.5 0 0 1 13.4 14H2.6a1.5 1.5 0 0 1-1.3-2.3Z"
      fill="currentColor"
    />
    <path
      d="M8 5.8v3.2"
      strokeWidth="1.4"
      strokeLinecap="round"
      fill="none"
      className="stroke-card"
    />
    <circle cx="8" cy="11.3" r="0.8" className="fill-card" />
  </svg>
);

const DoneIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    aria-hidden="true"
    className={cn("block size-4 flex-none", className)}
  >
    <circle cx="8" cy="8" r="6.5" fill="currentColor" />
    <path
      d="m5.3 8.2 1.8 1.8 3.6-3.8"
      fill="none"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="stroke-card"
    />
  </svg>
);
