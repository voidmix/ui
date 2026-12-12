"use client";
import { useSchedule } from "../internal/use-schedule";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { getActiveElement } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { createUseNow } from "../internal/use-now";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

export type PlanStepStatus = "pending" | "active" | "done" | "failed" | "skipped";

export type PlanStep = {
  id: string;
  title: string;
  detail?: string;
  tool?: string;
  status?: PlanStepStatus;
  duration?: number;
  error?: string;
};

export type RunPlanEditorProps = {
  steps?: PlanStep[];
  defaultSteps?: PlanStep[];
  status?: "draft" | "running" | "done";
  onChange?: (steps: PlanStep[]) => void;
  onRun?: (steps: PlanStep[]) => void;
  onCancel?: () => void;
  onRetry?: (stepId: string) => void;
  title?: string;
  estimate?: string;
  className?: string;
};

let uid = 0;
const makeId = () => `step-${Date.now().toString(36)}-${(uid++).toString(36)}`;
const RAYS = Array.from({ length: 8 }, (_, i) => i);

const move = <T,>(list: T[], from: number, to: number) => {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

const translateOf = (el: HTMLElement) => {
  const t = getComputedStyle(el).transform;
  if (!t || t === "none") return 0;
  try {
    return new DOMMatrixReadOnly(t).m42;
  } catch {
    return 0;
  }
};

const valid = (ms?: number) => (typeof ms === "number" && Number.isFinite(ms) ? ms : undefined);
const pad = (n: number) => String(n).padStart(2, "0");

const long = (r: number) => {
  const m = Math.floor(r / 60);
  if (m < 60) return `${m}m ${pad(r % 60)}s`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ${pad(m % 60)}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
};

const fmt = (ms: number) => {
  const s = Math.max(0, valid(ms) ?? 0) / 1000;
  if (s < 10) return `${s.toFixed(1)}s`;
  if (s < 60) return `${Math.round(s)}s`;
  return long(Math.round(s));
};

const fmtWhole = (ms: number) => {
  const r = Math.max(1, Math.round((valid(ms) ?? 0) / 1000));
  return r < 60 ? `${r}s` : long(r);
};
const count = new Intl.NumberFormat("en");

const useNow = createUseNow(100);

const Ticking = ({ since, whole }: { since?: number; whole?: boolean }) => {
  const now = useNow(since !== undefined);
  const ms = since !== undefined ? now - since : 0;
  return <>{whole ? fmtWhole(ms) : fmt(ms)}</>;
};

const STATUS_TEXT: Record<PlanStepStatus, string> = {
  pending: "Pending",
  active: "In progress",
  done: "Done",
  failed: "Failed",
  skipped: "Skipped",
};

type Drag = {
  id: string;
  pointer: number;
  ids: string[];
  from: number;
  to: number;
  startY: number;
  scale: number;
  dy: number;
  tops: number[];
  heights: number[];
};

const markerVariants = cva(
  "relative z-1 grid size-5 place-items-center rounded-full text-[11px] leading-none font-medium tabular-nums transition-[background-color,color,box-shadow] duration-320 motion-reduce:transition-none",
  {
    variants: {
      state: {
        pending: "bg-card text-muted-foreground shadow-xs ring-1 ring-inset ring-border",
        active: "bg-card text-info shadow-none",
        done: "bg-info text-info-foreground shadow-none",
        failed: "bg-destructive-soft text-destructive shadow-none",
        skipped:
          "bg-card text-muted-foreground shadow-none outline-1 outline-dashed -outline-offset-1 outline-muted-foreground/50",
      },
    },
  },
);

const planButtonVariants = cva(
  "m-0 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm border-0 font-inherit text-[13px] font-medium whitespace-nowrap transition-[background-color,opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-9 motion-reduce:transition-none motion-reduce:active:scale-100",
  {
    variants: {
      variant: {
        primary:
          "bg-primary ps-2.5 pe-2 text-primary-foreground hover:opacity-88 disabled:cursor-default disabled:opacity-40 disabled:active:scale-100 forced-colors:border forced-colors:border-[ButtonText] [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none [&_svg]:fill-current",
        secondary:
          "bg-card px-2.5 text-foreground shadow-xs ring-1 ring-border hover:bg-muted/50 forced-colors:border forced-colors:border-[ButtonText] [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none [&_svg]:fill-none [&_svg]:stroke-muted-foreground [&_svg]:[stroke-width:1.1] [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round]",
        iconSecondary:
          "bg-card ps-2 pe-2.5 text-foreground shadow-xs ring-1 ring-border hover:bg-muted/50 forced-colors:border forced-colors:border-[ButtonText] [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none [&_svg]:fill-none [&_svg]:stroke-muted-foreground [&_svg]:[stroke-width:1.1] [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round]",
      },
    },
  },
);

const markerPopClass =
  "col-start-1 row-start-1 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both";

const drawPathClass =
  "[stroke-dasharray:1] [stroke-dashoffset:1] motion-safe:[animation:stroke-to-zero_420ms_cubic-bezier(0.22,1,0.36,1)_80ms_forwards] motion-reduce:[stroke-dashoffset:0]";

export function RunPlanEditor({
  steps: controlled,
  defaultSteps = [],
  status = "draft",
  onChange,
  onRun,
  onCancel,
  onRetry,
  title,
  estimate,
  className,
}: RunPlanEditorProps) {
  const schedule = useSchedule();

  const [inner, setInner] = useState(defaultSteps);
  const steps = controlled ?? inner;
  const draft = status === "draft";
  const latest = useRef(steps);
  latest.current = steps;

  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  const editingRef = useRef(editing);
  editingRef.current = editing;
  const [adding, setAdding] = useState("");
  const [removing, setRemoving] = useState<string[]>([]);
  const [dragId, setDragId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [total, setTotal] = useState<number | null>(null);

  const root = useRef<HTMLDivElement>(null);
  const addInput = useRef<HTMLInputElement>(null);
  const rows = useRef(new Map<string, HTMLLIElement>());
  const tops = useRef(new Map<string, number>());
  const drag = useRef<Drag | null>(null);
  const refocus = useRef<string | null>(null);
  const born = useRef(new Set<string>());
  const timers = useRef(new Set<number>());
  const starts = useRef(new Map<string, number>());
  const measured = useRef(new Map<string, number>());
  const runStart = useRef<number | null>(null);
  const seen = useRef(new Map<string, PlanStepStatus>());
  const hintId = useId();

  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(() => {
      timers.current.delete(t);
      fn();
    }, ms);
    timers.current.add(t);
  };
  useEffect(() => {
    const bag = timers.current;
    return () => bag.forEach((t) => window.clearTimeout(t));
  }, []);

  const commit = (next: PlanStep[]) => {
    if (controlled === undefined) setInner(next);
    onChange?.(next);
  };

  const announce = (text: string) => setMessage((m) => (m === text ? `${text}\u00a0` : text));

  const orderKey = steps.map((s) => s.id).join("\n");
  const prevKey = useRef(orderKey);
  useLayoutEffect(() => {
    const changed = prevKey.current !== orderKey;
    prevKey.current = orderKey;
    const next = new Map<string, number>();
    const motion = changed && !reduced();
    rows.current.forEach((el, id) => {
      const top = el.offsetTop;
      next.set(id, top);
      if (!changed) return;
      const old = tops.current.get(id);
      if (motion && old !== undefined && old !== top) {
        el.style.transition = "none";
        el.style.transform = `translateY(${old - top}px)`;
        el.getBoundingClientRect();
      }
      el.style.transition = "";
      el.style.transform = "";
    });
    tops.current = next;

    if (refocus.current) {
      const el = rows.current.get(refocus.current);
      refocus.current = null;
      if (el && getActiveElement() !== el) el.focus();
    }
  });

  const prevStatus = useRef(status);
  useLayoutEffect(() => {
    const was = prevStatus.current;
    prevStatus.current = status;
    if (status === "running" && (runStart.current === null || was === "done"))
      runStart.current = Date.now();
    if (status === "draft") {
      runStart.current = null;
      setTotal(null);
    }
    if (status === "done") {
      const sum = latest.current.reduce(
        (acc, s) => acc + (valid(s.duration) ?? measured.current.get(s.id) ?? 0),
        0,
      );
      setTotal(runStart.current !== null ? Date.now() - runStart.current : sum);
    }
  }, [status]);

  useLayoutEffect(() => {
    steps.forEach((s) => {
      const st = s.status ?? "pending";
      if (st === "active") {
        if (!starts.current.has(s.id)) starts.current.set(s.id, Date.now());
      } else if (starts.current.has(s.id)) {
        if (st === "done") measured.current.set(s.id, Date.now() - starts.current.get(s.id)!);
        starts.current.delete(s.id);
      }
      if (st === "pending") measured.current.delete(s.id);
    });
  });

  useEffect(() => {
    const said: string[] = [];
    steps.forEach((s, i) => {
      const st = s.status ?? "pending";
      const was = seen.current.get(s.id);
      if (!draft && was !== undefined && was !== st) {
        if (st === "done") said.push(`Step ${i + 1} done: ${s.title}`);
        if (st === "failed")
          said.push(`Step ${i + 1} failed: ${s.title}${s.error ? `. ${s.error}` : ""}`);
        if (st === "skipped") said.push(`Step ${i + 1} skipped`);
      }
      seen.current.set(s.id, st);
    });
    if (said.length) announce(said.join(". "));
  });

  useEffect(() => {
    if (status === "running") announce("Running plan");
    if (status === "done" && total !== null) announce(`Plan done in ${fmtWhole(total)}`);
  }, [status, total]);

  useEffect(() => {
    if (draft) return;
    setEditing(null);
    setAdding("");
  }, [draft]);

  const focusRow = (id: string | undefined) => {
    if (id) rows.current.get(id)?.focus();
    else addInput.current?.focus();
  };

  const moveBy = (id: string, delta: number) => {
    const list = latest.current;
    const from = list.findIndex((s) => s.id === id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= list.length) return;
    refocus.current = id;
    commit(move(list, from, to));
    announce(`Moved “${list[from].title}” to position ${to + 1} of ${list.length}`);
  };

  const remove = (id: string) => {
    if (!draft || removing.includes(id)) return;
    const list = latest.current;
    const i = list.findIndex((s) => s.id === id);
    if (i < 0) return;
    const el = rows.current.get(id);
    if (el?.contains(getActiveElement())) focusRow((list[i + 1] ?? list[i - 1])?.id);
    announce(`Removed “${list[i].title}”`);
    if (!el || reduced()) {
      commit(list.filter((s) => s.id !== id));
      return;
    }
    el.style.height = `${el.offsetHeight}px`;
    el.getBoundingClientRect();
    setRemoving((r) => [...r, id]);
    later(() => {
      el.style.height = "";
      setRemoving((r) => r.filter((x) => x !== id));
      commit(latest.current.filter((s) => s.id !== id));
    }, 260);
  };

  const startEdit = (id: string) => {
    if (!draft) return;
    const s = latest.current.find((x) => x.id === id);
    if (s) setEditing({ id, value: s.title });
  };

  const finishEdit = (save: boolean, keyboard = false) => {
    const e = editingRef.current;
    if (!e) return;
    editingRef.current = null;
    setEditing(null);
    if (keyboard) refocus.current = e.id;
    const value = e.value.trim();
    const s = latest.current.find((x) => x.id === e.id);
    if (save && s && value && value !== s.title) {
      commit(latest.current.map((x) => (x.id === e.id ? { ...x, title: value } : x)));
      announce(`Renamed to “${value}”`);
    }
  };

  const add = () => {
    const value = adding.trim();
    if (!value) return;
    const id = makeId();
    born.current.add(id);
    commit([...latest.current, { id, title: value }]);
    setAdding("");
    announce(`Added “${value}” as step ${latest.current.length + 1}`);
  };

  const onRowKey = (e: ReactKeyboardEvent<HTMLLIElement>, id: string) => {
    if (!draft || e.target !== e.currentTarget) return;
    const list = latest.current;
    const i = list.findIndex((s) => s.id === id);
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      moveBy(id, e.key === "ArrowUp" ? -1 : 1);
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const next = list[i + (e.key === "ArrowUp" ? -1 : 1)];
      if (next) focusRow(next.id);
      else if (e.key === "ArrowDown") addInput.current?.focus();
    } else if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault();
      startEdit(id);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      remove(id);
    }
  };

  const onGripDown = (e: ReactPointerEvent<HTMLSpanElement>, id: string) => {
    if (!draft || e.button !== 0 || editingRef.current || removing.length) return;
    const ids = latest.current.map((s) => s.id);
    const els = ids.map((x) => rows.current.get(x));
    if (els.some((x) => !x)) return;
    const list = els as HTMLLIElement[];
    const from = ids.indexOf(id);
    const el = list[from];
    const scale = el.offsetHeight ? el.getBoundingClientRect().height / el.offsetHeight : 1;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    drag.current = {
      id,
      pointer: e.pointerId,
      ids,
      from,
      to: from,
      startY: e.clientY,
      scale: scale || 1,
      dy: 0,
      tops: list.map((x) => x.offsetTop),
      heights: list.map((x) => x.offsetHeight),
    };
    setDragId(id);
  };

  const onGripMove = (e: ReactPointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const last = d.ids.length - 1;
    const min = d.tops[0] - d.tops[d.from];
    const max = d.tops[last] + d.heights[last] - (d.tops[d.from] + d.heights[d.from]);
    d.dy = Math.min(max, Math.max(min, (e.clientY - d.startY) / d.scale));
    rows.current.get(d.id)?.style.setProperty("transform", `translateY(${d.dy}px)`);

    const center = d.tops[d.from] + d.dy + d.heights[d.from] / 2;
    let to = 0;
    d.ids.forEach((_, i) => {
      if (i !== d.from && d.tops[i] + d.heights[i] / 2 < center) to++;
    });
    if (to === d.to) return;
    d.to = to;
    const h = d.heights[d.from];
    d.ids.forEach((id, i) => {
      if (i === d.from) return;
      const shift =
        d.from < to && i > d.from && i <= to ? -h : to < d.from && i >= to && i < d.from ? h : 0;
      const el = rows.current.get(id);
      if (el) el.style.transform = shift ? `translateY(${shift}px)` : "";
    });
  };

  const onGripUp = (e: ReactPointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    setDragId(null);
    if (d.to === d.from) {
      const el = rows.current.get(d.id);
      if (el) el.style.transform = "";
      return;
    }
    rows.current.forEach((el, id) => {
      tops.current.set(id, el.offsetTop + translateOf(el));
      el.style.transition = "none";
      el.style.transform = "";
    });
    const list = latest.current;
    const moved = list.find((s) => s.id === d.id);
    commit(move(list, d.from, d.to));
    schedule.frame(() => rows.current.forEach((el) => (el.style.transition = "")));
    if (moved) announce(`Moved “${moved.title}” to position ${d.to + 1} of ${list.length}`);
  };

  const n = steps.length;
  const statusOf = (s: PlanStep): PlanStepStatus => s.status ?? "pending";
  const activeAt = steps.findIndex((s) => statusOf(s) === "active");
  const failedAt = steps.findIndex((s) => statusOf(s) === "failed");
  const finished = steps.filter((s) => statusOf(s) === "done" || statusOf(s) === "skipped").length;

  let phase: "draft" | "running" | "failed" | "done" = "draft";
  let label = "";
  if (status === "done") {
    phase = "done";
    label = `Done in ${fmtWhole(total ?? 0)}`;
  } else if (status === "running") {
    if (failedAt >= 0 && activeAt < 0) {
      phase = "failed";
      label = `Stopped · step ${count.format(failedAt + 1)} failed`;
    } else {
      phase = "running";
      label = `Running · ${count.format(activeAt >= 0 ? activeAt + 1 : Math.min(finished + 1, n))} of ${count.format(n)}`;
    }
  }

  const footEnterClass =
    "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both";

  return (
    <div
      ref={root}
      data-slot="agent-plan"
      className={cn(
        "@container/plan relative box-border grid w-full max-w-[440px] grid-cols-[minmax(0,1fr)] font-sans text-[13px] leading-5 font-normal text-foreground text-start antialiased",
        draft ? "[--inset:30px]" : "[--inset:10px]",
        dragId && "cursor-grabbing select-none",
        className,
      )}
      data-status={status}
      data-dragging={dragId ? "" : undefined}
    >
      <div
        data-slot="agent-plan-card"
        className="relative rounded-lg bg-card shadow-card ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText]"
      >
        <div
          data-slot="agent-plan-head"
          className="grid grid-cols-[minmax(0,1fr)] gap-1 px-4 pt-4 pb-2.5 @max-[340px]/plan:px-3.5 @max-[340px]/plan:pt-3.5"
        >
          <div className="flex min-h-4 items-center gap-2.5 text-xs leading-4 text-muted-foreground">
            <span className="inline-flex flex-none items-center gap-1.5">
              <span
                className="size-4 flex-none text-muted-foreground/80 [&_svg]:block [&_svg]:size-full [&_svg]:overflow-visible [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-width:1.1] [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round]"
                aria-hidden="true"
              >
                <svg viewBox="0 0 16 16">
                  <path d="M6.5 4.5h7M6.5 8h7M6.5 11.5h7" />
                  <circle cx="3.25" cy="4.5" r=".6" className="fill-current" />
                  <circle cx="3.25" cy="8" r=".6" className="fill-current" />
                  <circle cx="3.25" cy="11.5" r=".6" className="fill-current" />
                </svg>
              </span>
              <span className="truncate tabular-nums">
                Plan · {count.format(n)} {n === 1 ? "step" : "steps"}
              </span>
            </span>
            {draft && estimate ? (
              <span
                className="ms-auto inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap tabular-nums"
                title={estimate}
              >
                <svg
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  className="block size-4 flex-none overflow-visible fill-none stroke-current text-muted-foreground/80 [stroke-width:1.1] [stroke-linecap:round] [stroke-linejoin:round]"
                >
                  <circle cx="8" cy="8" r="6" />
                  <path d="M8 5v3.2l2 1.3" />
                </svg>
                <span className="truncate">
                  <span className="sr-only">Estimated time </span>
                  {estimate}
                </span>
              </span>
            ) : null}
          </div>
          {title && (
            <h3
              className="m-0 text-[15px] leading-6 font-medium text-balance text-foreground [overflow-wrap:anywhere] text-start"
              dir="auto"
            >
              {title}
            </h3>
          )}
        </div>

        <p id={hintId} className="sr-only">
          Press Enter to rename, Alt plus arrow keys to move, Delete to remove.
        </p>

        <ol
          data-slot="agent-plan-list"
          className="relative m-0 list-none px-1.5 pb-1.5 @max-[340px]/plan:px-1"
          aria-label={title ? `Plan: ${title}` : "Plan"}
        >
          {steps.map((s, i) => {
            const st = statusOf(s);
            const isEditing = draft && editing?.id === s.id;
            const isDragging = dragId === s.id;
            const isRemoving = removing.includes(s.id);
            const isBorn = born.current.has(s.id);
            const ran = valid(s.duration) ?? measured.current.get(s.id);
            const started = starts.current.get(s.id);
            const markerState: PlanStepStatus = draft ? "pending" : st;
            return (
              <li
                key={s.id}
                ref={(el) => {
                  if (el) rows.current.set(s.id, el);
                  return () => {
                    rows.current.delete(s.id);
                  };
                }}
                data-slot="agent-plan-step"
                className={cn(
                  "group/step relative grid grid-cols-[20px_minmax(0,1fr)_auto] items-start gap-x-2.5 rounded-sm py-2 ps-[var(--inset)] pe-2.5 outline-none [transition:transform_420ms_cubic-bezier(0.22,1,0.36,1),padding_420ms_cubic-bezier(0.22,1,0.36,1),height_260ms_cubic-bezier(0.22,1,0.36,1),opacity_180ms_ease,background-color_140ms_ease,box-shadow_200ms_ease] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring motion-reduce:transition-none @max-[340px]/plan:gap-x-2 @max-[340px]/plan:pe-2",
                  draft && "hover:bg-muted/45",
                  isDragging &&
                    "z-2 !bg-card shadow-float ring-1 ring-border [transition:background-color_140ms_ease,box-shadow_200ms_ease]",
                  isRemoving && "pointer-events-none !h-0 overflow-hidden py-0 opacity-0",
                  isBorn &&
                    "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
                )}
                data-step={draft ? undefined : st}
                data-dragging={isDragging ? "" : undefined}
                data-removing={isRemoving ? "" : undefined}
                data-enter={isBorn ? "" : undefined}
                onAnimationEnd={(e) => {
                  if (e.target === e.currentTarget) born.current.delete(s.id);
                }}
                tabIndex={draft && !isEditing ? 0 : undefined}
                aria-describedby={draft ? hintId : undefined}
                aria-current={st === "active" && !draft ? "step" : undefined}
                onKeyDown={(e) => onRowKey(e, s.id)}
              >
                {draft && (
                  <span
                    className={cn(
                      "absolute top-2 start-1.5 grid h-5 w-[18px] touch-none cursor-grab place-items-center rounded-[5px] fill-current text-muted-foreground/45 opacity-0 transition-[opacity,color,background-color] duration-150 group-hover/step:opacity-100 group-focus-visible/step:opacity-100 hover:bg-muted hover:text-muted-foreground [@media(hover:none)]:opacity-100 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-x-1.5 [@media(pointer:coarse)]:after:-inset-y-2 [@media(pointer:coarse)]:after:content-[''] motion-reduce:transition-none [&_svg]:block [&_svg]:size-4",
                      isDragging && "cursor-grabbing bg-muted text-muted-foreground opacity-100",
                    )}
                    aria-hidden="true"
                    title="Drag to reorder"
                    onPointerDown={(e) => onGripDown(e, s.id)}
                    onPointerMove={onGripMove}
                    onPointerUp={onGripUp}
                    onPointerCancel={onGripUp}
                  >
                    <svg viewBox="0 0 16 16">
                      <circle cx="6" cy="4" r="1.1" />
                      <circle cx="10" cy="4" r="1.1" />
                      <circle cx="6" cy="8" r="1.1" />
                      <circle cx="10" cy="8" r="1.1" />
                      <circle cx="6" cy="12" r="1.1" />
                      <circle cx="10" cy="12" r="1.1" />
                    </svg>
                  </span>
                )}

                <span
                  data-slot="agent-plan-marker"
                  className={markerVariants({ state: markerState })}
                  aria-hidden="true"
                >
                  {draft || st === "pending" ? (
                    <span className="col-start-1 row-start-1">{i + 1}</span>
                  ) : st === "active" ? (
                    <Spinner className={markerPopClass} />
                  ) : st === "done" ? (
                    <svg
                      viewBox="0 0 16 16"
                      className={cn(
                        markerPopClass,
                        "block size-3 overflow-visible fill-none stroke-current [stroke-width:1.6] [stroke-linecap:round] [stroke-linejoin:round]",
                      )}
                    >
                      <path d="M4.2 8.4 6.8 11l5-5.6" pathLength={1} className={drawPathClass} />
                    </svg>
                  ) : st === "failed" ? (
                    <svg
                      viewBox="0 0 16 16"
                      className={cn(
                        markerPopClass,
                        "block size-3 overflow-visible fill-none stroke-current [stroke-width:1.6] [stroke-linecap:round] [stroke-linejoin:round]",
                      )}
                    >
                      <path d="M8 4.2v4.4M8 11.6h.01" />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 16 16"
                      className={cn(
                        markerPopClass,
                        "block size-3 overflow-visible fill-none stroke-current [stroke-width:1.6] [stroke-linecap:round] [stroke-linejoin:round]",
                      )}
                    >
                      <path d="M5 8h6" />
                    </svg>
                  )}
                </span>

                <div className="grid min-w-0 gap-0.5">
                  {isEditing ? (
                    <input
                      className="-mx-[7px] -my-1 h-7 w-[calc(100%+14px)] rounded-sm border-0 bg-card px-1.5 font-inherit font-medium tracking-inherit text-foreground shadow-[0_0_0_1px_var(--ring),0_0_0_3px_color-mix(in_srgb,var(--ring)_18%,transparent)] outline-none"
                      dir="auto"
                      value={editing.value}
                      aria-label={`Rename step ${i + 1}`}
                      autoFocus
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => setEditing({ id: s.id, value: e.target.value })}
                      onBlur={() => finishEdit(true)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          finishEdit(true, true);
                        } else if (e.key === "Escape") {
                          e.preventDefault();
                          e.stopPropagation();
                          finishEdit(false, true);
                        }
                      }}
                    />
                  ) : (
                    <span
                      className={cn(
                        "font-medium [overflow-wrap:anywhere] text-start transition-colors duration-300 motion-reduce:transition-none",
                        draft && "cursor-text",
                        !draft && st === "pending"
                          ? "text-foreground/70"
                          : !draft && st === "skipped"
                            ? "text-muted-foreground line-through decoration-muted-foreground/50"
                            : "text-foreground",
                      )}
                      dir="auto"
                      onDoubleClick={() => startEdit(s.id)}
                    >
                      {s.title}
                    </span>
                  )}
                  {(s.detail || s.tool) && (
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-4 text-muted-foreground">
                      {s.detail && (
                        <span
                          className="min-w-0 whitespace-pre-line [overflow-wrap:anywhere] text-start"
                          dir="auto"
                        >
                          {s.detail}
                        </span>
                      )}
                      {s.tool && (
                        <code
                          className="max-w-full truncate rounded-[5px] bg-muted px-[5px] font-mono text-[11px] leading-4 tracking-normal text-foreground/75"
                          title={s.tool}
                        >
                          {s.tool}
                        </code>
                      )}
                    </span>
                  )}
                  {!draft && <span className="sr-only">, {STATUS_TEXT[st]}</span>}
                  {!draft && st === "failed" && (
                    <span className="mt-1 grid justify-items-start gap-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both">
                      <span
                        className="text-xs leading-4 whitespace-pre-line [overflow-wrap:anywhere] text-start text-destructive"
                        dir="auto"
                      >
                        {s.error ?? "This step failed"}
                      </span>
                      {onRetry && (
                        <button
                          type="button"
                          className={planButtonVariants({ variant: "iconSecondary" })}
                          onClick={() => onRetry(s.id)}
                        >
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d="M13 8a5 5 0 1 1-1.6-3.7" />
                            <path d="M13 3v2.6h-2.6" />
                          </svg>
                          Retry from here
                        </button>
                      )}
                    </span>
                  )}
                </div>

                <span className="flex min-h-5 items-center text-xs whitespace-nowrap tabular-nums text-muted-foreground">
                  {draft ? (
                    <button
                      type="button"
                      className="-my-1 -me-1.5 grid size-7 cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground/80 opacity-0 transition-[opacity,color,background-color] duration-150 group-hover/step:opacity-100 group-focus-visible/step:opacity-100 hover:bg-muted/60 hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(hover:none)]:opacity-100 [@media(pointer:coarse)]:-my-2 [@media(pointer:coarse)]:-me-2.5 [@media(pointer:coarse)]:size-9 motion-reduce:transition-none [&_svg]:block [&_svg]:size-4 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-width:1.1] [&_svg]:[stroke-linecap:round]"
                      aria-label={`Remove step ${i + 1}: ${s.title}`}
                      onClick={() => remove(s.id)}
                    >
                      <svg viewBox="0 0 16 16" aria-hidden="true">
                        <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
                      </svg>
                    </button>
                  ) : st === "active" ? (
                    <span
                      className="text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[300ms] motion-safe:fill-mode-both"
                      aria-hidden="true"
                    >
                      <Ticking since={started} />
                    </span>
                  ) : st === "done" && ran !== undefined ? (
                    <span className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[300ms] motion-safe:fill-mode-both">
                      <span className="sr-only">took </span>
                      {fmt(ran)}
                    </span>
                  ) : st === "skipped" ? (
                    <span
                      className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[300ms] motion-safe:fill-mode-both"
                      aria-hidden="true"
                    >
                      Skipped
                    </span>
                  ) : null}
                </span>

                {i < n - 1 && (
                  <span
                    className={cn(
                      "pointer-events-none absolute top-[31px] -bottom-[5px] start-[calc(var(--inset)+9.5px)] w-px overflow-hidden bg-border transition-opacity duration-300 after:absolute after:inset-0 after:origin-top after:bg-info after:transition-transform after:duration-[560ms] after:ease-[cubic-bezier(0.22,1,0.36,1)] after:content-[''] motion-reduce:transition-none motion-reduce:after:transition-none",
                      !draft ? "opacity-100 delay-[240ms]" : "opacity-0",
                      !draft && (st === "done" || st === "skipped")
                        ? "after:scale-y-100"
                        : "after:scale-y-0",
                    )}
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>

        <div
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            draft ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
          )}
          inert={!draft}
        >
          <div className="min-h-0 overflow-hidden">
            <label className="mx-1.5 -mt-1 mb-2 grid cursor-text grid-cols-[20px_minmax(0,1fr)] items-center gap-x-2.5 rounded-sm py-1.5 ps-[var(--inset)] pe-2.5 transition-colors duration-150 hover:bg-muted/45 focus-within:bg-muted/45 motion-reduce:transition-none @max-[340px]/plan:mx-1 @max-[340px]/plan:gap-x-2 @max-[340px]/plan:pe-2">
              <span
                className="grid size-5 place-items-center text-muted-foreground/80 [&_svg]:block [&_svg]:size-4 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-width:1.1] [&_svg]:[stroke-linecap:round]"
                aria-hidden="true"
              >
                <svg viewBox="0 0 16 16">
                  <path d="M8 4.5v7M4.5 8h7" />
                </svg>
              </span>
              <input
                ref={addInput}
                value={adding}
                placeholder="Add step"
                aria-label="Add a step at the end"
                enterKeyHint="done"
                className="h-5 w-full min-w-0 border-0 bg-transparent p-0 font-inherit tracking-inherit text-foreground outline-none placeholder:text-muted-foreground/55 placeholder:opacity-100"
                onChange={(e) => setAdding(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    add();
                  } else if (e.key === "Escape") {
                    setAdding("");
                  } else if (e.key === "ArrowUp" && !adding) {
                    const last = latest.current[latest.current.length - 1];
                    if (last) {
                      e.preventDefault();
                      focusRow(last.id);
                    }
                  }
                }}
              />
            </label>
          </div>
        </div>

        <div
          data-slot="agent-plan-footer"
          className="flex min-h-12 items-center gap-3 border-t border-border/70 ps-4 pe-2.5 text-xs leading-4 text-muted-foreground [@media(pointer:coarse)]:min-h-14 @max-[340px]/plan:ps-3.5"
          key={phase}
          data-phase={phase}
        >
          {phase === "draft" ? (
            <>
              <span
                className={cn("min-w-0 truncate @max-[400px]/plan:hidden", footEnterClass)}
                aria-hidden="true"
              >
                Drag to reorder · double-click to rename
              </span>
              <span className={cn("ms-auto flex flex-none gap-2", footEnterClass)}>
                {onCancel && (
                  <button
                    type="button"
                    className={planButtonVariants({ variant: "secondary" })}
                    onClick={onCancel}
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  className={planButtonVariants({ variant: "primary" })}
                  disabled={!n}
                  onClick={() => onRun?.(latest.current)}
                >
                  Run plan
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M5.5 3.8v8.4L12 8z" />
                  </svg>
                </button>
              </span>
            </>
          ) : (
            <>
              <span
                className={cn(
                  "inline-flex min-w-0 items-center gap-2 text-[13px] leading-5",
                  phase === "failed" ? "text-destructive" : "text-foreground",
                  footEnterClass,
                )}
              >
                <span
                  className={cn(
                    "size-4 flex-none",
                    phase === "failed" ? "text-destructive-soft" : "text-info",
                  )}
                  aria-hidden="true"
                >
                  {phase === "running" ? (
                    <Spinner className="m-px" />
                  ) : phase === "done" ? (
                    <svg viewBox="0 0 16 16" className="block size-full overflow-visible">
                      <circle cx="8" cy="8" r="7" className="fill-current" />
                      <path
                        d="M5.2 8.2 7.1 10l3.7-4"
                        pathLength={1}
                        className={cn(
                          drawPathClass,
                          "fill-none stroke-info-foreground [stroke-width:1.4] [stroke-linecap:round] [stroke-linejoin:round]",
                        )}
                      />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 16 16" className="block size-full overflow-visible">
                      <circle cx="8" cy="8" r="7" className="fill-current" />
                      <path
                        d="M8 4.8v3.8M8 11.2h.01"
                        className="fill-none stroke-destructive [stroke-width:1.6] [stroke-linecap:round] [stroke-linejoin:round]"
                      />
                    </svg>
                  )}
                </span>
                <span
                  className={cn(
                    "relative truncate tabular-nums",
                    phase === "done" && "font-medium",
                    phase === "running" &&
                      "bg-[linear-gradient(90deg,var(--muted-foreground)_0_38%,color-mix(in_srgb,var(--muted-foreground)_35%,var(--card))_50%,var(--muted-foreground)_62%_100%)] dark:bg-[linear-gradient(90deg,var(--muted-foreground)_0_38%,var(--foreground)_50%,var(--muted-foreground)_62%_100%)] bg-[length:300%_100%] bg-clip-text text-transparent motion-safe:[animation:shimmer_1600ms_linear_infinite] motion-reduce:bg-none motion-reduce:text-muted-foreground",
                  )}
                  data-text={label}
                >
                  {label}
                </span>
              </span>
              {phase === "running" ? (
                <span
                  className={cn(
                    "ms-auto pe-1.5 whitespace-nowrap tabular-nums text-muted-foreground/60",
                    footEnterClass,
                  )}
                  aria-hidden="true"
                >
                  <Ticking since={runStart.current ?? undefined} whole />
                </span>
              ) : phase === "done" && onRun ? (
                <span className={cn("ms-auto flex flex-none gap-2", footEnterClass)}>
                  <button
                    type="button"
                    className={planButtonVariants({ variant: "iconSecondary" })}
                    onClick={() => onRun(latest.current)}
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M13 8a5 5 0 1 1-1.6-3.7" />
                      <path d="M13 3v2.6h-2.6" />
                    </svg>
                    Run again
                  </button>
                </span>
              ) : null}
            </>
          )}
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {message}
      </p>
    </div>
  );
}

function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("block size-3.5 overflow-visible", className)} viewBox="0 0 16 16">
      {RAYS.map((i) => (
        <line
          key={i}
          x1="8"
          y1="1.75"
          x2="8"
          y2="4.75"
          transform={`rotate(${i * 45} 8 8)`}
          className="stroke-current opacity-[0.18] [stroke-width:1.4] [stroke-linecap:round] motion-safe:[animation:spinner-ray_800ms_linear_infinite] motion-reduce:opacity-60"
          style={{ animationDelay: `${(i - 8) * 100}ms` }}
        />
      ))}
    </svg>
  );
}
