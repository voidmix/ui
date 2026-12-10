"use client";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { cn } from "../lib/utils";

export type ProjectTask = {
  id: string;
  label: string;
  done?: boolean;
  assignee?: string;
};
export type ProjectMember = {
  name: string;
  avatar?: string;
};
export type ProjectTone = "red" | "amber" | "green" | "blue" | "violet" | "gray";
export type ProjectOption = {
  id: string;
  label: string;
  tone?: ProjectTone;
  icon?: ReactNode;
};

export type ProjectCardProps = {
  title: string;
  tasks: ProjectTask[];
  onTasksChange?: (tasks: ProjectTask[]) => void;
  statuses?: ProjectOption[];
  status?: string;
  onStatusChange?: (id: string) => void;
  due?: string;
  members?: ProjectMember[];
  action?: { label: string; onClick: () => void };
  hint?: ReactNode;
  trigger?: "hover" | "click";
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

const DEFAULT_STATUSES: ProjectOption[] = [
  { id: "todo", label: "To do", tone: "violet" },
  { id: "progress", label: "In progress", tone: "amber" },
  { id: "review", label: "In review", tone: "blue" },
  { id: "done", label: "Done", tone: "green" },
];

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((p) => p.match(/[\p{L}\p{N}]/u)?.[0] ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
const TONES: ProjectTone[] = ["red", "amber", "green", "blue", "violet", "gray"];

const toneOf = (tone?: string): ProjectTone =>
  TONES.includes(tone as ProjectTone) ? (tone as ProjectTone) : "gray";
const count = new Intl.NumberFormat("en");

const MAX_FACES = 4;

const hue = (name: string) => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

const statusToneVariants = cva("", {
  variants: {
    tone: {
      red: "bg-destructive-soft text-destructive [--tone-color:var(--destructive)]",
      amber: "bg-warning-soft text-warning [--tone-color:var(--warning)]",
      green: "bg-success-soft text-success [--tone-color:var(--success)]",
      blue: "bg-info-soft text-info [--tone-color:var(--info)]",
      violet:
        "bg-[color-mix(in_srgb,var(--ui-violet)_12%,transparent)] text-[var(--ui-violet)] [--tone-color:var(--ui-violet)]",
      gray: "bg-muted text-muted-foreground [--tone-color:var(--muted-foreground)]",
    },
  },
  defaultVariants: {
    tone: "gray",
  },
});

const optionToneVariants = cva("", {
  variants: {
    tone: {
      red: "[--tone-color:var(--destructive)]",
      amber: "[--tone-color:var(--warning)]",
      green: "[--tone-color:var(--success)]",
      blue: "[--tone-color:var(--info)]",
      violet: "[--tone-color:var(--ui-violet)]",
      gray: "[--tone-color:var(--muted-foreground)]",
    },
  },
  defaultVariants: {
    tone: "gray",
  },
});

function arc(from: number, to: number, r: number, c: number) {
  const point = (t: number) => {
    const a = t * Math.PI * 2 - Math.PI / 2;
    return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  };
  return `M ${point(from)} A ${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${point(to)}`;
}

function ToneIcon({ tone }: { tone: ProjectTone }) {
  const line = {
    stroke: "currentColor",
    strokeWidth: 1.2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      className="block flex-none"
      aria-hidden="true"
    >
      {(tone === "gray" || tone === "violet") && (
        <circle cx="6" cy="6" r="4.25" {...line} strokeDasharray="2.2 2.25" />
      )}
      {tone === "amber" && (
        <>
          <circle cx="6" cy="6" r="4.25" {...line} />
          <path d="M6 3.4a2.6 2.6 0 0 1 0 5.2V3.4Z" fill="currentColor" />
        </>
      )}
      {tone === "blue" && (
        <>
          <path d="M1.2 6S3 2.7 6 2.7 10.8 6 10.8 6 9 9.3 6 9.3 1.2 6 1.2 6Z" {...line} />
          <circle cx="6" cy="6" r="1.4" fill="currentColor" />
        </>
      )}
      {tone === "green" && (
        <>
          <circle cx="6" cy="6" r="4.25" {...line} />
          <path d="m4.1 6.1 1.3 1.3 2.5-2.7" {...line} />
        </>
      )}
      {tone === "red" && (
        <>
          <circle cx="6" cy="6" r="4.25" {...line} />
          <path d="M6 3.8v2.6M6 8.2v.01" {...line} />
        </>
      )}
    </svg>
  );
}

const ArrowIcon = ({ className }: { className?: string }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    className={cn("block flex-none", className)}
    aria-hidden="true"
  >
    <path
      d="M2.5 6h7M6.5 3l3 3-3 3"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CheckMark = ({ done, hot }: { done?: boolean; hot?: boolean }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <circle
      className={cn(
        "fill-none [stroke-width:1.1] transition-[stroke] duration-150 ease-out motion-reduce:transition-none forced-colors:stroke-[ButtonText]",
        hot ? "stroke-muted-foreground" : "stroke-input",
      )}
      cx="8"
      cy="8"
      r="6.3"
    />
    <circle
      className={cn(
        "origin-[8px_8px] fill-info transition-transform duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:fill-[Highlight]",
        done ? "scale-100" : "scale-0",
      )}
      cx="8"
      cy="8"
      r="7"
    />
    <path
      className={cn(
        "fill-none stroke-info-foreground [stroke-dasharray:9] [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.5] transition-[stroke-dashoffset] delay-[80ms] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:stroke-[HighlightText]",
        done ? "[stroke-dashoffset:0]" : "[stroke-dashoffset:9]",
      )}
      d="m5.2 8.2 1.9 1.9 3.7-4"
    />
  </svg>
);

function Avatar({
  member,
  size = "default",
  pressed,
  className,
}: {
  member: ProjectMember;
  size?: "default" | "sm";
  pressed?: boolean;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <span
      data-slot="project-card-avatar"
      aria-hidden="true"
      className={cn(
        "grid flex-none place-items-center overflow-hidden rounded-full bg-[hsl(var(--ui-pcc-hue)_60%_92%)] font-medium leading-none text-[hsl(var(--ui-pcc-hue)_40%_30%)] transition-shadow duration-200 ease-out motion-reduce:transition-none dark:bg-[hsl(var(--ui-pcc-hue)_26%_26%)] dark:text-[hsl(var(--ui-pcc-hue)_60%_82%)] [&_img]:size-full [&_img]:object-cover",
        size === "sm" ? "size-[18px] text-[8px]" : "size-5 text-[9px]",
        pressed
          ? "shadow-[0_0_0_1.5px_var(--card),0_0_0_2.5px_var(--info)] forced-colors:outline forced-colors:outline-2 forced-colors:outline-[Highlight]"
          : "shadow-[0_0_0_1.5px_var(--card)]",
        className,
      )}
      style={{ "--ui-pcc-hue": hue(member.name) } as CSSProperties}
    >
      {member.avatar && !broken ? (
        <img src={member.avatar} alt="" onError={() => setBroken(true)} />
      ) : (
        initials(member.name)
      )}
    </span>
  );
}

export function ProjectCard({
  title,
  tasks,
  onTasksChange,
  statuses = DEFAULT_STATUSES,
  status,
  onStatusChange,
  due,
  members = [],
  action,
  hint,
  trigger = "hover",
  open,
  defaultOpen = false,
  onOpenChange,
  className,
}: ProjectCardProps) {
  const uid = useId();
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const isOpen = open ?? innerOpen;

  const [done, setDone] = useState<Record<string, boolean>>({});
  const [innerStatus, setInnerStatus] = useState<string | undefined>();

  const seenIds: Record<string, number> = {};
  const list = tasks.map((t) => {
    const n = (seenIds[t.id] = (seenIds[t.id] ?? -1) + 1);
    const key = n ? `${t.id}#${n}` : t.id;
    return {
      ...t,
      key,
      done: onTasksChange ? Boolean(t.done) : (done[key] ?? Boolean(t.done)),
    };
  });
  const doneCount = list.filter((t) => t.done).length;
  const statusNow =
    statuses.find((o) => o.id === (onStatusChange ? status : (innerStatus ?? status))) ??
    statuses[0];

  const [hot, setHot] = useState<string | null>(null);

  const [peek, setPeek] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const person = peek ?? pinned;
  const theirs = (t: ProjectTask) => !person || t.assignee === person;

  const rootRef = useRef<HTMLDivElement>(null);

  const timer = useRef(0);
  const change = (next: boolean) => {
    window.clearTimeout(timer.current);
    if (next === isOpen) return;
    if (!next) {
      setChoosing(false);
      setHot(null);
      setPeek(null);
    }
    setInnerOpen(next);
    onOpenChange?.(next);
  };
  const later = (next: boolean, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => change(next), ms);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const hover = trigger === "hover";
  const onEnter = (e: PointerEvent) => {
    if (hover && e.pointerType === "mouse") later(true, 90);
  };
  const onLeave = (e: PointerEvent) => {
    if (hover && e.pointerType === "mouse") later(false, 220);
  };

  useEffect(() => {
    if (!isOpen) return;
    const down = (e: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(getEventTarget(e) as Node)) change(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  });

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !isOpen) return;
    e.stopPropagation();
    if (choosing) return setChoosing(false);
    change(false);
    rootRef.current
      ?.querySelector<HTMLElement>('[data-slot="project-card-toggle"]')
      ?.focus({ preventScroll: true });
  };

  const toggle = (key: string) => {
    const next = list.map((t) => (t.key === key ? { ...t, done: !t.done } : t));
    setDone(Object.fromEntries(next.map((t) => [t.key, Boolean(t.done)])));
    onTasksChange?.(
      next.map(({ id: taskId, label, done: isDone, assignee }) => ({
        id: taskId,
        label,
        done: isDone,
        assignee,
      })),
    );
  };
  const pick = (id: string) => {
    setInnerStatus(id);
    onStatusChange?.(id);
    setChoosing(false);
  };

  const hotTask = list.find((t) => t.key === hot);
  const left = list.length - doneCount;
  let caption: ReactNode = hint ?? (left === 0 ? "All done" : `${count.format(left)} left`);
  let captionKey = "rest";
  if (hotTask) {
    caption = hotTask.assignee ? (
      <>
        {hotTask.done ? "Done by" : "Assigned to"} <b>{hotTask.assignee}</b>
      </>
    ) : hotTask.done ? (
      "Done"
    ) : (
      "Nobody on it yet"
    );
    captionKey = `task-${hotTask.key}`;
  } else if (person) {
    const own = list.filter((t) => t.assignee === person);
    caption = (
      <>
        <b>{person}</b> · {count.format(own.filter((t) => t.done).length)} of{" "}
        {count.format(own.length)} done
      </>
    );
    captionKey = `person-${person}`;
  }

  const SIZE = 32;
  const R = 12.5;
  const gap = list.length > 1 ? Math.min(0.055, (1 / list.length) * 0.35) : 0;
  const slice = 1 / Math.max(list.length, 1);

  return (
    <div
      ref={rootRef}
      data-slot="project-card"
      data-open={isOpen ? "" : undefined}
      className={cn(
        "@container box-border w-full max-w-[320px] font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased [&_b]:font-medium [&_b]:text-foreground",
        className,
      )}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onKeyDown={onKeyDown}
    >
      <div
        data-slot="project-card-surface"
        className="rounded-lg border border-border/70 bg-card shadow-xs forced-colors:border-[CanvasText]"
      >
        <div
          data-slot="project-card-head"
          className="relative flex items-center gap-2.5 p-3 @max-[290px]:gap-2 @max-[290px]:p-2.5"
        >
          <button
            type="button"
            data-slot="project-card-toggle"
            className="absolute inset-0 m-0 cursor-pointer rounded-[inherit] border-0 bg-transparent p-0 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            aria-expanded={isOpen}
            aria-controls={`${uid}-body`}
            aria-label={`${title}: ${count.format(doneCount)} of ${count.format(list.length)} done, ${statusNow?.label ?? ""}${due ? `, due ${due}` : ""}`}
            onClick={() => change(!isOpen)}
          />

          <span
            data-slot="project-card-progress"
            className="pointer-events-none relative grid size-8 flex-none place-items-center [&>*]:col-start-1 [&>*]:row-start-1"
            data-live={isOpen ? "" : undefined}
          >
            <svg
              width={SIZE}
              height={SIZE}
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              fill="none"
              className="block flex-none"
              aria-hidden="true"
              onPointerLeave={() => setHot(null)}
            >
              {list.length === 1 ? (
                <circle
                  className={cn(
                    "cursor-pointer fill-none [stroke-linecap:round] [transition:stroke_220ms_ease,stroke-width_240ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease] motion-reduce:transition-none",
                    isOpen && "pointer-events-auto",
                    hot === list[0].key ? "[stroke-width:4.25]" : "[stroke-width:3]",
                    list[0].done
                      ? "stroke-info forced-colors:stroke-[Highlight]"
                      : hot === list[0].key
                        ? "stroke-foreground/25 dark:stroke-foreground/30"
                        : "stroke-foreground/10 dark:stroke-foreground/15",
                  )}
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={R}
                  data-done={list[0].done ? "" : undefined}
                  data-hot={hot === list[0].key ? "" : undefined}
                  onPointerEnter={() => setHot(list[0].key)}
                  onClick={() => toggle(list[0].key)}
                />
              ) : (
                list.map((t, i) => {
                  const isHot = hot === t.key;
                  const isDim = !theirs(t);
                  return (
                    <path
                      key={t.key}
                      className={cn(
                        "cursor-pointer fill-none [stroke-linecap:round] [transition:stroke_220ms_ease,stroke-width_240ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease] motion-reduce:transition-none",
                        isOpen && "pointer-events-auto",
                        isHot ? "[stroke-width:4.25]" : "[stroke-width:3]",
                        t.done
                          ? "stroke-info forced-colors:stroke-[Highlight]"
                          : isHot
                            ? "stroke-foreground/25 dark:stroke-foreground/30"
                            : "stroke-foreground/10 dark:stroke-foreground/15",
                        isDim && "opacity-30",
                      )}
                      d={arc(i * slice + gap / 2, (i + 1) * slice - gap / 2, R, SIZE / 2)}
                      data-done={t.done ? "" : undefined}
                      data-hot={isHot ? "" : undefined}
                      data-dim={isDim ? "" : undefined}
                      onPointerEnter={() => setHot(t.key)}
                      onClick={() => toggle(t.key)}
                    />
                  );
                })
              )}
            </svg>
            <span
              data-slot="project-card-count"
              className="pointer-events-none text-xs leading-none font-medium text-foreground tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-80 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
              key={doneCount}
            >
              {doneCount}
            </span>
          </span>

          <span
            data-slot="project-card-titles"
            className="pointer-events-none relative grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)]"
          >
            <span
              data-slot="project-card-title"
              className="truncate text-start text-[13px] leading-5 font-medium text-foreground"
              dir="auto"
              title={title}
            >
              {title}
            </span>
            <span
              data-slot="project-card-sub"
              className="flex h-6 min-w-0 items-center gap-1.5 text-xs leading-4 whitespace-nowrap text-muted-foreground @max-[290px]:gap-1"
            >
              {statusNow && (
                <button
                  type="button"
                  data-slot="project-card-status"
                  className={cn(
                    "m-0 inline-flex h-6 min-w-0 max-w-full flex-[0_1_auto] cursor-pointer items-center gap-[5px] rounded-[5px] border-0 ps-[5px] pe-1.5 text-xs leading-4 font-medium [-webkit-tap-highlight-color:transparent] transition-shadow duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[290px]:ps-1 @max-[290px]:pe-[5px] forced-colors:border forced-colors:border-[ButtonText] [&_svg]:block [&_svg]:flex-none",
                    statusToneVariants({ tone: toneOf(statusNow.tone) }),
                    isOpen &&
                      "pointer-events-auto hover:shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--tone-color)_35%,transparent)]",
                    choosing &&
                      "shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--tone-color)_35%,transparent)]",
                  )}
                  data-tone={toneOf(statusNow.tone)}
                  title={statusNow.label}
                  aria-expanded={choosing}
                  aria-controls={`${uid}-status`}
                  tabIndex={isOpen ? 0 : -1}
                  onClick={() => setChoosing((c) => !c)}
                >
                  {statusNow.icon ?? <ToneIcon tone={toneOf(statusNow.tone)} />}
                  <span className="min-w-0 truncate" dir="auto">
                    {statusNow.label}
                  </span>
                </button>
              )}
              {due && (
                <span
                  data-slot="project-card-due"
                  className="min-w-0 flex-[0_1_auto] truncate tabular-nums"
                  dir="auto"
                  title={due}
                >
                  <span className="@max-[290px]:hidden">Due </span>
                  {due}
                </span>
              )}
            </span>
          </span>

          {members.length > 0 && (
            <span
              data-slot="project-card-people"
              className="pointer-events-none relative flex flex-none items-center gap-0.5"
              onPointerLeave={() => setPeek(null)}
            >
              {members.slice(0, MAX_FACES).map((m, i) => {
                const isOn = person === m.name;
                const isOff = Boolean(person && person !== m.name);
                return (
                  <button
                    key={`${m.name}#${i}`}
                    data-slot="project-card-member"
                    title={m.name}
                    type="button"
                    className={cn(
                      "relative m-0 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 [-webkit-tap-highlight-color:transparent] [transition:transform_240ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none",
                      isOpen && "pointer-events-auto",
                      isOn && "[&>span]:scale-110",
                      isOff && "opacity-40",
                    )}
                    aria-label={`${initials(m.name)} · Filter subtasks for ${m.name}`}
                    aria-pressed={pinned === m.name}
                    data-on={isOn ? "" : undefined}
                    data-off={isOff ? "" : undefined}
                    tabIndex={isOpen ? 0 : -1}
                    onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(m.name)}
                    onFocus={() => setPeek(m.name)}
                    onBlur={() => setPeek(null)}
                    onClick={() => setPinned((p) => (p === m.name ? null : m.name))}
                  >
                    <Avatar member={m} pressed={pinned === m.name} />
                  </button>
                );
              })}
              {members.length > MAX_FACES && (
                <span
                  data-slot="project-card-more"
                  className={cn(
                    "relative grid h-5 w-auto min-w-5 flex-none place-items-center overflow-hidden rounded-lg bg-muted px-[3px] text-[9px] leading-none font-medium text-muted-foreground tabular-nums shadow-[0_0_0_1.5px_var(--card)] transition-shadow duration-200 ease-out motion-reduce:transition-none @max-[290px]:-ms-2",
                    isOpen && "pointer-events-auto",
                  )}
                  title={members
                    .slice(MAX_FACES)
                    .map((m) => m.name)
                    .join(", ")}
                >
                  +{count.format(members.length - MAX_FACES)}
                </span>
              )}
            </span>
          )}
        </div>

        <div
          id={`${uid}-body`}
          data-slot="project-card-body-fold"
          className={cn(
            "grid motion-reduce:transition-none",
            isOpen
              ? "grid-rows-[1fr] opacity-100 [transition:grid-template-rows_520ms_cubic-bezier(0.22,1,0.36,1),opacity_380ms_ease_120ms]"
              : "grid-rows-[0fr] opacity-0 [transition:grid-template-rows_520ms_cubic-bezier(0.22,1,0.36,1),opacity_260ms_ease]",
          )}
          inert={!isOpen}
        >
          <div
            data-slot="project-card-body"
            className="min-h-0 overflow-hidden px-3 @max-[290px]:px-2.5"
          >
            <div
              id={`${uid}-status`}
              data-slot="project-card-status-fold"
              className={cn(
                "grid motion-reduce:transition-none",
                choosing
                  ? "grid-rows-[1fr] opacity-100 [transition:grid-template-rows_520ms_cubic-bezier(0.22,1,0.36,1),opacity_380ms_ease_120ms]"
                  : "grid-rows-[0fr] opacity-0 [transition:grid-template-rows_520ms_cubic-bezier(0.22,1,0.36,1),opacity_260ms_ease]",
              )}
              data-open={choosing ? "" : undefined}
              inert={!choosing}
            >
              <div className="min-h-0 overflow-hidden">
                <div
                  data-slot="project-card-options"
                  className="no-scrollbar -mx-3 -mt-0.5 flex gap-1 overflow-x-auto px-3 pt-[3px] pb-3 @max-[290px]:-mx-2.5 @max-[290px]:px-2.5 @max-[290px]:pb-2.5 [&::-webkit-scrollbar]:hidden"
                  role="radiogroup"
                  aria-label="Status"
                >
                  {statuses.map((o, i) => {
                    const checked = o.id === statusNow?.id;
                    return (
                      <button
                        key={`${o.id}#${i}`}
                        data-slot="project-card-option"
                        title={o.label}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        className={cn(
                          "m-0 inline-flex h-6 max-w-full flex-none cursor-pointer items-center gap-[5px] rounded-sm border-0 py-0.5 ps-1.5 pe-[7px] text-xs leading-4 font-medium whitespace-nowrap shadow-[inset_0_0_0_0.5px_var(--border)] [-webkit-tap-highlight-color:transparent] transition-colors duration-[120ms] ease-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[290px]:px-1.5 [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:py-0 [&_svg]:block [&_svg]:flex-none [&_svg]:text-[var(--tone-color)]",
                          optionToneVariants({ tone: toneOf(o.tone) }),
                          checked
                            ? "bg-muted text-foreground forced-colors:border forced-colors:border-[Highlight]"
                            : "bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                        )}
                        data-tone={toneOf(o.tone)}
                        onClick={() => pick(o.id)}
                      >
                        {o.icon ?? (
                          <span
                            className="size-1.5 flex-none rounded-[1.5px] bg-[var(--tone-color)] @max-[290px]:hidden"
                            aria-hidden="true"
                          />
                        )}
                        <span className="min-w-0 truncate" dir="auto">
                          {o.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {list.length > 0 && (
              <ul
                data-slot="project-card-tasks"
                className="m-0 -mx-1.5 max-h-[352px] list-none overflow-y-auto overscroll-contain border-t-[0.5px] border-transparent [background:linear-gradient(var(--border),var(--border))_6px_0_/_calc(100%-12px)_0.5px_no-repeat_border-box] px-1.5 py-1.5"
                onPointerLeave={() => setHot(null)}
              >
                {list.map((t) => {
                  const owner = members.find((m) => m.name === t.assignee);
                  const isHot = hot === t.key;
                  const isDim = !theirs(t);
                  return (
                    <li key={t.key}>
                      <button
                        type="button"
                        data-slot="project-card-task"
                        className={cn(
                          "group/task m-0 -mx-1.5 flex h-8 w-[calc(100%+12px)] cursor-pointer items-center gap-2.5 rounded-sm border-0 bg-transparent px-1.5 text-start [-webkit-tap-highlight-color:transparent] [transition:background-color_90ms_ease-out,color_200ms_ease,opacity_220ms_ease] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[38px]",
                          isHot && "bg-muted/50",
                          isDim && "opacity-35",
                          t.done ? "text-muted-foreground" : "text-foreground",
                        )}
                        role="checkbox"
                        aria-checked={t.done}
                        data-hot={isHot ? "" : undefined}
                        data-dim={isDim ? "" : undefined}
                        onPointerEnter={(e) => e.pointerType === "mouse" && setHot(t.key)}
                        onFocus={() => setHot(t.key)}
                        onBlur={() => setHot(null)}
                        onClick={() => toggle(t.key)}
                      >
                        <CheckMark done={t.done} hot={isHot} />
                        <span
                          className="min-w-0 flex-1 truncate text-start"
                          dir="auto"
                          title={t.label}
                        >
                          {t.label}
                        </span>
                        {owner && (
                          <Avatar
                            member={owner}
                            size="sm"
                            className={cn(
                              "translate-x-1 opacity-0 [transition:opacity_200ms_ease,transform_240ms_cubic-bezier(0.22,1,0.36,1)] group-focus-visible/task:translate-x-0 group-focus-visible/task:opacity-100 motion-reduce:transition-none [&:dir(rtl)]:-translate-x-1 [@media(pointer:coarse)]:translate-x-0 [@media(pointer:coarse)]:opacity-100",
                              isHot && "translate-x-0 opacity-100 [&:dir(rtl)]:translate-x-0",
                            )}
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div
          data-slot="project-card-foot-fold"
          className={cn(
            "grid motion-reduce:transition-none",
            isOpen
              ? "grid-rows-[1fr] opacity-100 [transition:grid-template-rows_520ms_cubic-bezier(0.22,1,0.36,1),opacity_380ms_ease_120ms]"
              : "grid-rows-[0fr] opacity-0 [transition:grid-template-rows_520ms_cubic-bezier(0.22,1,0.36,1),opacity_260ms_ease]",
          )}
          inert={!isOpen}
        >
          <div className="min-h-0 overflow-hidden">
            <div
              data-slot="project-card-foot"
              className="flex h-11 items-center gap-2 border-t border-border/70 ps-3 pe-2 @max-[290px]:ps-2.5 [@media(pointer:coarse)]:h-[52px]"
            >
              <span
                data-slot="project-card-caption"
                className="min-w-0 flex-1 truncate text-start text-xs leading-4 text-muted-foreground tabular-nums"
                aria-live="polite"
              >
                <span
                  key={captionKey}
                  dir="auto"
                  className="inline-block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[280ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
                >
                  {caption}
                </span>
              </span>
              {action && (
                <button
                  type="button"
                  data-slot="project-card-action"
                  className="group/action m-0 inline-flex h-7 min-w-0 max-w-[60%] flex-[0_1_auto] cursor-pointer items-center gap-1 rounded-sm border-0 bg-primary ps-2.5 pe-[7px] text-[13px] leading-5 font-medium whitespace-nowrap text-primary-foreground [-webkit-tap-highlight-color:transparent] transition-opacity duration-150 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] forced-colors:border forced-colors:border-[ButtonText]"
                  title={action.label}
                  onClick={action.onClick}
                >
                  <span className="min-w-0 truncate">{action.label}</span>
                  <ArrowIcon className="transition-transform duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/action:translate-x-0.5 motion-reduce:transition-none [&:dir(rtl)]:-scale-x-100" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
