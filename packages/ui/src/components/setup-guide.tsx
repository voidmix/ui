"use client";
import { useSchedule } from "../internal/use-schedule";

import { cva } from "class-variance-authority";
import { useId, useState } from "react";
import { cn } from "../lib/utils";

export type SetupTask = {
  id: string;
  label: string;
  done?: boolean;
};

export type SetupGroup = {
  id: string;
  title: string;
  tasks: SetupTask[];
};

export type SetupGuideProps = {
  title?: string;
  groups: SetupGroup[];
  onEdit?: () => void;
  onClose?: () => void;
  onChange?: (done: string[]) => void;
  className?: string;
};

const count = new Intl.NumberFormat("en");

const taskButtonVariants = cva(
  "group/task flex w-full items-start gap-2.5 rounded-sm border-0 bg-transparent px-2 py-1.5 text-start [transition:opacity_260ms_ease,transform_320ms_cubic-bezier(0.22,1,0.36,1),color_260ms_ease,background-color_100ms_ease] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:py-[9px]",
  {
    variants: {
      state: {
        current: "cursor-pointer text-foreground hover:bg-muted/60",
        locked: "cursor-default text-muted-foreground",
        done: "cursor-pointer text-muted-foreground hover:bg-muted/60",
      },
    },
    defaultVariants: {
      state: "current",
    },
  },
);

const taskMarkVariants = cva(
  "mt-0.5 grid size-4 flex-none place-items-center rounded-full transition-shadow duration-150 ease-out motion-reduce:transition-none [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none",
  {
    variants: {
      state: {
        current:
          "shadow-[inset_0_0_0_1px_var(--input)] group-hover/task:shadow-[inset_0_0_0_1px_var(--info)] forced-colors:border forced-colors:border-[ButtonText]",
        locked: "text-muted-foreground/55",
        done: "text-info",
      },
    },
    defaultVariants: {
      state: "current",
    },
  },
);

export function SetupGuide({
  title = "Setup guide",
  groups,
  onEdit,
  onClose,
  onChange,
  className,
}: SetupGuideProps) {
  const schedule = useSchedule();

  const idPrefix = useId();
  const [done, setDone] = useState(
    () => new Set(groups.flatMap((g) => g.tasks.filter((t) => t.done).map((t) => t.id))),
  );
  const firstOpen = groups.find((g) => g.tasks.some((t) => !done.has(t.id)));
  const [open, setOpen] = useState<string | null>(firstOpen?.id ?? null);
  const [minimized, setMinimized] = useState(false);

  const total = groups.reduce((n, g) => n + g.tasks.length, 0);
  const doneCount = groups.reduce((n, g) => n + g.tasks.filter((t) => done.has(t.id)).length, 0);
  const progress = total ? Math.min(1, doneCount / total) : 0;

  const toggle = (group: SetupGroup, id: string) => {
    const next = new Set(done);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setDone(next);
    onChange?.([...next]);

    if (group.tasks.every((t) => next.has(t.id))) {
      const following = groups.find((g) => g.tasks.some((t) => !next.has(t.id)));
      schedule.delay(() => setOpen(following?.id ?? null), 420);
    }
  };

  return (
    <section
      data-slot="setup-guide"
      aria-label={title}
      className={cn(
        "@container box-border w-full max-w-[320px] rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased shadow-xs forced-colors:border-[CanvasText]",
        className,
      )}
    >
      <header
        data-slot="setup-guide-head"
        className="flex items-center justify-between gap-3 pt-3 ps-4 pe-2.5 @max-[300px]:ps-3"
      >
        <h3
          data-slot="setup-guide-title"
          title={title}
          dir="auto"
          className="m-0 min-w-0 truncate text-start text-[15px] leading-6 font-medium text-foreground"
        >
          {title}
        </h3>
        <div data-slot="setup-guide-actions" className="flex flex-none items-center gap-0.5">
          {onEdit && (
            <button
              type="button"
              data-slot="setup-guide-edit"
              onClick={onEdit}
              className="h-7 cursor-pointer rounded-sm border-0 bg-transparent px-2 text-[13px] leading-5 font-medium text-muted-foreground transition-colors duration-100 ease-out hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-9"
            >
              Edit
            </button>
          )}
          <button
            type="button"
            data-slot="setup-guide-toggle"
            aria-label={minimized ? "Expand setup guide" : "Minimize setup guide"}
            aria-expanded={!minimized}
            onClick={() => setMinimized((m) => !m)}
            className="grid size-7 cursor-pointer place-items-center rounded-sm border-0 bg-transparent text-muted-foreground transition-colors duration-100 ease-out hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-9 [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none"
          >
            {minimized ? <ExpandIcon /> : <MinimizeIcon />}
          </button>
          {onClose && (
            <button
              type="button"
              data-slot="setup-guide-close"
              aria-label="Close setup guide"
              onClick={onClose}
              className="grid size-7 cursor-pointer place-items-center rounded-sm border-0 bg-transparent text-muted-foreground transition-colors duration-100 ease-out hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-9 [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none"
            >
              <CloseIcon />
            </button>
          )}
        </div>
      </header>

      <div
        data-slot="setup-guide-progress"
        className="flex items-center gap-2.5 px-4 pt-2 pb-3 @max-[300px]:px-3"
      >
        <span
          data-slot="setup-guide-track"
          role="progressbar"
          aria-label={`${title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          className="block h-1 flex-1 overflow-hidden rounded-[2px] bg-muted forced-colors:border forced-colors:border-[CanvasText]"
        >
          <span
            data-slot="setup-guide-fill"
            style={{ transform: `scaleX(${progress})` }}
            className="block h-full origin-left rounded-[inherit] bg-info transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none [&:dir(rtl)]:origin-right forced-colors:bg-[Highlight]"
          />
        </span>
        <span
          data-slot="setup-guide-count"
          aria-hidden="true"
          className="flex-none text-xs leading-4 text-muted-foreground tabular-nums"
        >
          {count.format(doneCount)}/{count.format(total)}
        </span>
      </div>

      <div
        data-slot="setup-guide-body"
        data-hidden={minimized || undefined}
        className={cn(
          "grid [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_260ms_ease] motion-reduce:transition-none",
          minimized ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
        )}
      >
        <div
          data-slot="setup-guide-groups"
          className="grid min-h-0 gap-0.5 overflow-hidden border-t border-border/70 px-1 before:block before:h-0.5 before:content-[''] after:block after:h-0.5 after:content-['']"
        >
          {groups.map((group, groupIndex) => {
            const isOpen = open === group.id;
            const finished = group.tasks.every((t) => done.has(t.id));
            const current = group.tasks.find((t) => !done.has(t.id))?.id;
            const currentIndex = group.tasks.findIndex((t) => t.id === current);
            const panelId = `${idPrefix}-${group.id}`;
            return (
              <div
                key={`${groupIndex}-${group.id}`}
                data-slot="setup-guide-group"
                data-open={isOpen || undefined}
                className={cn(
                  "rounded-md transition-colors duration-200 ease-out motion-reduce:transition-none",
                  isOpen && "bg-muted/45",
                )}
              >
                <button
                  type="button"
                  data-slot="setup-guide-group-head"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpen(isOpen ? null : group.id)}
                  className={cn(
                    "flex w-full cursor-pointer items-start justify-between gap-3 rounded-md border-0 bg-transparent py-2 ps-3 pe-2 text-start transition-colors duration-100 ease-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[300px]:ps-2.5 [@media(pointer:coarse)]:py-3",
                    !isOpen && "hover:bg-muted/60",
                  )}
                >
                  <span
                    data-slot="setup-guide-group-title"
                    data-done={finished || undefined}
                    dir="auto"
                    className={cn(
                      "relative min-w-0 text-start text-[13px] leading-5 font-medium [overflow-wrap:anywhere] transition-colors duration-300 ease-out after:absolute after:inset-x-0 after:top-[52%] after:h-px after:origin-left after:bg-current after:transition-transform after:duration-[420ms] after:ease-[cubic-bezier(0.22,1,0.36,1)] after:content-[''] motion-reduce:transition-none motion-reduce:after:transition-none [&:dir(rtl)]:after:origin-right",
                      finished
                        ? "text-muted-foreground after:scale-x-100"
                        : "text-foreground after:scale-x-0",
                    )}
                  >
                    {group.title}
                  </span>
                  <ChevronIcon open={isOpen} />
                </button>
                <div
                  data-slot="setup-guide-panel"
                  id={panelId}
                  inert={!isOpen}
                  className={cn(
                    "grid transition-[grid-template-rows] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                    isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                  )}
                >
                  <ul
                    data-slot="setup-guide-tasks"
                    className="m-0 min-h-0 list-none overflow-hidden px-1 [&>li:last-child]:pb-1.5"
                  >
                    {group.tasks.map((task, index) => {
                      const isDone = done.has(task.id);
                      const locked = !isDone && currentIndex !== -1 && index > currentIndex;
                      const state = isDone ? "done" : locked ? "locked" : "current";
                      return (
                        <li key={`${index}-${task.id}`}>
                          <button
                            type="button"
                            data-slot="setup-guide-task"
                            data-state={state}
                            disabled={locked}
                            aria-pressed={isDone}
                            onClick={() => toggle(group, task.id)}
                            className={cn(
                              taskButtonVariants({ state }),
                              isOpen
                                ? "translate-y-0 opacity-100 [transition-delay:80ms,80ms,0ms,0ms]"
                                : "-translate-y-1 opacity-0",
                            )}
                          >
                            <span
                              data-slot="setup-guide-mark"
                              aria-hidden="true"
                              className={taskMarkVariants({ state })}
                            >
                              {state === "done" ? (
                                <CheckIcon />
                              ) : state === "locked" ? (
                                <LockedIcon />
                              ) : null}
                            </span>
                            <span
                              data-slot="setup-guide-task-label"
                              dir="auto"
                              className={cn(
                                "min-w-0 text-start text-[13px] leading-5 whitespace-pre-line line-through decoration-1 [overflow-wrap:anywhere] transition-[text-decoration-color] duration-[260ms] ease-out motion-reduce:transition-none",
                                state === "done" ? "decoration-current" : "decoration-transparent",
                              )}
                            >
                              {task.label}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const ChevronIcon = ({ open }: { open: boolean }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={cn(
      "mt-0.5 block size-4 flex-none text-muted-foreground transition-transform duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
      open && "rotate-180",
    )}
  >
    <path d="m4.5 6.25 3.5 3.5 3.5-3.5" />
  </svg>
);

const MinimizeIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M9.5 2.5v4h4M9.5 6.5l4.5-4.5M6.5 13.5v-4h-4M6.5 9.5 2 14" />
  </svg>
);

const ExpandIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M10 2h4v4M14 2 9.5 6.5M6 14H2v-4M2 14l4.5-4.5" />
  </svg>
);

const CloseIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="m4 4 8 8M12 4l-8 8" />
  </svg>
);

const CheckIcon = () => (
  <svg
    viewBox="0 0 16 16"
    aria-hidden="true"
    className="block size-4 flex-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
  >
    <circle cx="8" cy="8" r="7" fill="currentColor" />
    <path
      d="m5.2 8.2 1.9 1.9 3.7-3.9"
      fill="none"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="stroke-info-foreground"
    />
  </svg>
);

const LockedIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden="true">
    <circle cx="8" cy="8" r="6.5" strokeDasharray="2 2" />
  </svg>
);
