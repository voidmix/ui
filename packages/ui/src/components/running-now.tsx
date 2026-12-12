"use client";
import { useSchedule } from "../internal/use-schedule";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type RunningTaskState = "running" | "paused" | "needs-you" | "done";

export type RunningTask = {
  id: string;
  title: string;
  step: string;
  done: number;
  total: number;
  state: RunningTaskState;
};

export type RunningNowLabels = {
  title: string;
  running: string;
  needsYou: string;
  needsYouOne: string;
  needsYouBadge: string;
  paused: string;
  pausedCount: string;
  done: string;
  pause: string;
  resume: string;
  open: string;
  openAll: string;
  empty: string;
  idle: string;
};

export type RunningNowProps = {
  tasks: RunningTask[];
  onPause?: (id: string) => void;
  onResume?: (id: string) => void;
  onOpen?: (id: string) => void;
  onOpenAll?: () => void;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  align?: "start" | "end";
  labels?: Partial<RunningNowLabels>;
  className?: string;
};

const defaults: RunningNowLabels = {
  title: "Background tasks",
  running: "running",
  needsYou: "need you",
  needsYouOne: "needs you",
  needsYouBadge: "Needs you",
  paused: "Paused",
  pausedCount: "paused",
  done: "Done",
  pause: "Pause",
  resume: "Resume",
  open: "Open",
  openAll: "Open Tasks",
  empty: "Nothing running right now",
  idle: "No tasks running",
};

const num = new Intl.NumberFormat("en-US");
const finite = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : 0);

const progressOf = (t: RunningTask) => {
  if (t.state === "done") return 1;
  const total = Math.max(0, finite(t.total));
  return total > 0 ? Math.min(1, Math.max(0, finite(t.done) / total)) : 0;
};

const progressColor = (t: RunningTask, value: number) =>
  t.state === "done"
    ? "var(--info)"
    : t.state === "paused"
      ? "var(--muted-foreground)"
      : value <= 0.25
        ? "var(--chart-1)"
        : value <= 0.5
          ? "var(--warning)"
          : "var(--ui-teal)";

export function RunningNow({
  tasks,
  onPause,
  onResume,
  onOpen,
  onOpenAll,
  defaultOpen = false,
  open: openProp,
  onOpenChange,
  align = "end",
  labels: labelsProp,
  className,
}: RunningNowProps) {
  const schedule = useSchedule();

  const labels: RunningNowLabels = {
    ...defaults,
    ...(labelsProp?.needsYou && !labelsProp.needsYouOne
      ? { needsYouOne: labelsProp.needsYou }
      : null),
    ...labelsProp,
  };
  const list = (Array.isArray(tasks) ? tasks : []).filter(
    (t): t is RunningTask => !!t && typeof t === "object" && !!t.id,
  );
  const [openState, setOpenState] = useState(defaultOpen);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  };

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const panelId = useId();

  const running = list.filter((t) => t.state === "running").length;
  const waiting = list.filter((t) => t.state === "needs-you").length;
  const waitingWord = waiting === 1 ? labels.needsYouOne : labels.needsYou;
  const paused = list.filter((t) => t.state === "paused").length;
  const both = running > 0 && waiting > 0;
  const long = num.format(running).length + num.format(waiting).length > 4;

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!rootRef.current?.contains(getEventTarget(e) as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  });

  const panelRef = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    if (!open) return;
    const fit = () => {
      const el = panelRef.current;
      const root = rootRef.current;
      if (!el || !root) return;

      const box = root.getBoundingClientRect();
      const w = el.offsetWidth;

      const rtl = getComputedStyle(root).direction === "rtl";
      const left = (align === "start") !== rtl ? box.left : box.right - w;
      const vw = document.documentElement.clientWidth;
      const next =
        left < 16 ? 16 - left : left + w > vw - 16 ? Math.max(16 - left, vw - 16 - left - w) : 0;
      setShift(Math.round(next));
    };
    fit();
    window.addEventListener("resize", fit);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    if (rootRef.current) ro?.observe(rootRef.current);
    return () => {
      window.removeEventListener("resize", fit);
      ro?.disconnect();
    };
  }, [open, align]);

  const [announce, setAnnounce] = useState("");
  const seen = useRef<Map<string, RunningTaskState> | null>(null);
  useEffect(() => {
    const before = seen.current;
    const now = new Map(list.map((t) => [t.id, t.state]));
    seen.current = now;
    if (!before) return;
    const said: string[] = [];
    for (const t of list) {
      const was = before.get(t.id);
      if (was === t.state || was === undefined) continue;
      if (t.state === "needs-you") said.push(`${t.title} ${labels.needsYouBadge.toLowerCase()}`);
      if (t.state === "done") said.push(`${t.title}: ${labels.done.toLowerCase()}`);
    }
    if (said.length) setAnnounce(said.join(". "));
  });

  const rows = () => [
    ...(listRef.current?.querySelectorAll<HTMLButtonElement>('[data-slot="running-now-main"]') ??
      []),
  ];

  const focusIn = (last = false) =>
    schedule.frame(() => {
      const all = rows();
      (
        all[last ? all.length - 1 : 0] ??
        panelRef.current?.querySelector<HTMLButtonElement>("button") ??
        panelRef.current
      )?.focus();
    });
  const onTriggerKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    if (!open) setOpen(true);
    focusIn(e.key === "ArrowUp");
  };
  const onPanelKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    const all = rows();
    const li = (e.target as HTMLElement).closest?.('[data-slot="running-now-row"]');
    const i = all.findIndex((b) => b.parentElement === li);
    if (i < 0) return;
    const next =
      e.key === "ArrowDown"
        ? Math.min(all.length - 1, i + 1)
        : e.key === "ArrowUp"
          ? Math.max(0, i - 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? all.length - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    all[next]?.focus();
  };

  const lastFocus = useRef<{ el: HTMLElement; id?: string; index: number } | null>(null);
  const onPanelFocus = (e: FocusEvent<HTMLDivElement>) => {
    const li = (e.target as HTMLElement).closest<HTMLElement>('[data-slot="running-now-row"]');
    lastFocus.current = {
      el: e.target as HTMLElement,
      id: li?.dataset.id,
      index: li ? rows().findIndex((b) => b.parentElement === li) : -1,
    };
  };
  useLayoutEffect(() => {
    const f = lastFocus.current;
    if (!open || !f || f.el.isConnected) return;
    lastFocus.current = null;
    const active = getActiveElement();
    if (active && active !== document.body && active !== f.el) return;
    const all = rows();
    const same = all.find((b) => b.parentElement?.dataset.id === f.id);
    (
      same ??
      all[Math.min(f.index, all.length - 1)] ??
      panelRef.current?.querySelector<HTMLButtonElement>("button") ??
      panelRef.current
    )?.focus();
  });

  const summary =
    running || waiting
      ? [
          running ? `${num.format(running)} ${labels.running}` : "",
          waiting ? `${num.format(waiting)} ${waitingWord}` : "",
        ]
          .filter(Boolean)
          .join(", ")
      : paused
        ? `${num.format(paused)} ${labels.pausedCount}`
        : labels.idle;

  const wordClass = cn(both && "max-[359px]:hidden", both && long && "max-[419px]:hidden");

  return (
    <div
      ref={rootRef}
      data-slot="running-now"
      className={cn(
        "relative box-border inline-block max-w-full flex-none font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased [--rnc-row:52px] [@media(hover:none)_and_(pointer:coarse)]:[--rnc-row:56px]",
        className,
      )}
      data-open={open || undefined}
      data-align={align}
      data-both={both || undefined}
      data-long={long || undefined}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open && e.target === triggerRef.current) setOpen(false);
      }}
      onBlur={(e) => {
        if (open && e.relatedTarget && !rootRef.current?.contains(e.relatedTarget as Node))
          setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        data-slot="running-now-trigger"
        className="m-0 inline-flex h-7 max-w-full cursor-pointer items-center gap-2 rounded-sm border border-border/70 bg-card ps-2.5 pe-2 text-xs leading-4 whitespace-nowrap text-muted-foreground shadow-xs [-webkit-tap-highlight-color:transparent] transition-colors duration-[140ms] ease-out hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9 forced-colors:border-[ButtonText]"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-description={`${labels.title}: ${summary}`}
        onClick={(e) => {
          setOpen(!open);
          if (!open && e.detail === 0) focusIn();
        }}
        onKeyDown={onTriggerKey}
      >
        {running || waiting ? (
          <>
            {running > 0 && (
              <span className="inline-flex flex-none items-center gap-1">
                <span
                  className="me-0.5 size-2 flex-none rounded-full shadow-[inset_0_0_0_1.5px_var(--ui-teal)]"
                  aria-hidden="true"
                />
                <Swap
                  className="flex-none font-medium text-foreground tabular-nums"
                  value={num.format(running)}
                />
                <span className={wordClass}>{labels.running}</span>
              </span>
            )}
            {running > 0 && waiting > 0 && (
              <span className="flex-none text-muted-foreground/60" aria-hidden="true">
                ·
              </span>
            )}
            {waiting > 0 && (
              <span className="inline-flex flex-none items-center gap-1">
                <span
                  className="ms-px me-[3px] size-1.5 flex-none rounded-full bg-warning"
                  aria-hidden="true"
                />
                <Swap
                  className="flex-none font-medium text-foreground tabular-nums"
                  value={num.format(waiting)}
                />
                <span className={wordClass}>{waitingWord}</span>
              </span>
            )}
          </>
        ) : paused > 0 ? (
          <span className="inline-flex flex-none items-center gap-1">
            <span
              className="me-0.5 size-2 flex-none rounded-full shadow-[inset_0_0_0_1.5px_var(--input)]"
              data-idle=""
              aria-hidden="true"
            />
            <Swap
              className="flex-none font-medium text-foreground tabular-nums"
              value={num.format(paused)}
            />
            <span className={wordClass}>{labels.pausedCount}</span>
          </span>
        ) : (
          <span className="inline-flex flex-none items-center gap-1">
            <span
              className="me-0.5 size-2 flex-none rounded-full shadow-[inset_0_0_0_1.5px_var(--input)]"
              data-idle=""
              aria-hidden="true"
            />
            <span className={wordClass}>{labels.idle}</span>
          </span>
        )}
        <ChevronDown
          className={cn(
            "-ms-0.5 size-3 flex-none text-muted-foreground transition-[rotate] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>

      <div
        ref={panelRef}
        id={panelId}
        data-slot="running-now-panel"
        className={cn(
          "absolute top-[calc(100%+6px)] z-50 w-[min(340px,calc(100vw-32px))] rounded-lg border border-border/70 bg-popover p-1 text-popover-foreground shadow-float outline-none focus:outline-none [&[hidden]]:hidden motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText]",
          align === "start"
            ? "start-0 origin-top-left [&:dir(rtl)]:origin-top-right"
            : "end-0 origin-top-right [&:dir(rtl)]:origin-top-left",
        )}
        style={shift ? { translate: `${shift}px 0` } : undefined}
        role="dialog"
        aria-label={labels.title}
        tabIndex={-1}
        hidden={!open}
        onKeyDown={onPanelKey}
        onFocus={onPanelFocus}
      >
        <div data-slot="running-now-head" className="flex h-7 items-center gap-1.5 px-2">
          <span className="text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground">
            {labels.title}
          </span>
          <span className="text-[10px] leading-4 font-medium text-muted-foreground/65 tabular-nums">
            {num.format(list.length)}
          </span>
        </div>
        <div data-slot="running-now-body" className="grid grid-cols-[minmax(0,1fr)]">
          {list.length ? (
            <ul
              ref={listRef}
              data-slot="running-now-list"
              className="m-0 grid max-h-[min(calc(var(--rnc-row)*5.5),max(calc(var(--rnc-row)*2.5),calc(100dvh-200px)))] list-none grid-cols-[minmax(0,1fr)] overflow-y-auto overscroll-contain p-0 [scrollbar-width:thin]"
            >
              {list.map((t) => (
                <Row
                  key={t.id}
                  task={t}
                  labels={labels}
                  onPause={onPause}
                  onResume={onResume}
                  onOpen={onOpen}
                />
              ))}
            </ul>
          ) : (
            <p
              data-slot="running-now-empty"
              className="m-0 px-2 pt-3.5 pb-4 text-xs leading-4 text-muted-foreground"
            >
              {labels.empty}
            </p>
          )}
        </div>
        {onOpenAll && (
          <div
            data-slot="running-now-foot"
            className="-mx-1 mt-1 -mb-1 border-t border-border/70 p-1"
          >
            <button
              type="button"
              data-slot="running-now-all"
              className="group/all m-0 flex h-8 w-full cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent ps-[9px] pe-2 text-start text-foreground [-webkit-tap-highlight-color:transparent] transition-colors duration-[140ms] ease-out hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-10"
              onClick={onOpenAll}
            >
              <TasksIcon className="size-3.5 text-muted-foreground" />
              <span className="flex-1">{labels.openAll}</span>
              <ChevronRight className="size-3 text-muted-foreground transition-[translate] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/all:translate-x-0.5 motion-reduce:transition-none [&:dir(rtl)]:-scale-x-100 [&:dir(rtl)]:group-hover/all:-translate-x-0.5" />
            </button>
          </div>
        )}
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

function Row({
  task: t,
  labels,
  onPause,
  onResume,
  onOpen,
}: {
  task: RunningTask;
  labels: RunningNowLabels;
  onPause?: (id: string) => void;
  onResume?: (id: string) => void;
  onOpen?: (id: string) => void;
}) {
  const value = progressOf(t);
  const total = Math.max(0, finite(t.total));
  const done = t.state === "done" ? total : Math.min(total, Math.max(0, finite(t.done)));
  const step =
    t.state === "done"
      ? labels.done
      : t.state === "paused"
        ? `${labels.paused} · ${t.step}`
        : t.step;
  const state =
    t.state === "needs-you"
      ? labels.needsYouBadge
      : t.state === "paused"
        ? labels.paused
        : t.state === "done"
          ? labels.done
          : labels.running;
  const iconBtnClass =
    "m-0 grid size-7 cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground [-webkit-tap-highlight-color:transparent] transition-colors duration-[140ms] ease-out hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-9 [&_svg]:size-3.5";

  return (
    <li
      data-slot="running-now-row"
      className="relative flex h-[var(--rnc-row)] flex-none items-center rounded-sm transition-colors duration-[140ms] ease-out hover:bg-muted/50 motion-reduce:transition-none"
      data-state={t.state}
      data-id={t.id}
    >
      <button
        type="button"
        data-slot="running-now-main"
        className="m-0 flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-sm border-0 bg-transparent ps-[9px] pe-1.5 text-start [-webkit-tap-highlight-color:transparent] focus-visible:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        aria-description={`${t.title} – ${state}. ${t.state === "done" || !t.step ? "" : `${t.step}. `}${num.format(done)} of ${num.format(total)} steps`}
        onClick={() => onOpen?.(t.id)}
      >
        <Ring value={value} color={progressColor(t, value)} />
        <span className="grid min-w-0 flex-1">
          <span
            className={cn(
              "truncate font-medium",
              t.state === "done" ? "text-muted-foreground" : "text-foreground",
            )}
            dir="auto"
            title={t.title}
          >
            {t.title}
          </span>
          <Swap className="text-xs leading-4 text-muted-foreground" value={step} />
        </span>
        {t.state === "needs-you" ? (
          <span className="h-[18px] flex-none rounded-[5px] bg-warning-soft px-1.5 text-[11px] leading-[18px] font-medium whitespace-nowrap text-warning motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]">
            {labels.needsYouBadge}
          </span>
        ) : (
          <span className="flex-none text-xs leading-4 text-muted-foreground tabular-nums">
            {num.format(done)}/{num.format(total)}
          </span>
        )}
      </button>
      <span className="flex min-w-10 flex-none justify-end pe-1.5">
        {t.state === "needs-you" ? (
          <button
            type="button"
            className="m-0 grid h-7 w-auto cursor-pointer place-items-center rounded-sm border border-border/70 bg-card px-2 text-xs leading-4 font-medium text-foreground shadow-xs [-webkit-tap-highlight-color:transparent] transition-colors duration-[140ms] ease-out hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both [@media(hover:none)_and_(pointer:coarse)]:h-9 forced-colors:border-[ButtonText]"
            aria-label={`${labels.open} ${t.title} – ${labels.needsYouBadge.toLowerCase()}`}
            onClick={() => onOpen?.(t.id)}
          >
            {labels.open}
          </button>
        ) : t.state === "running" ? (
          <button
            type="button"
            className={iconBtnClass}
            aria-label={`${labels.pause} ${t.title}`}
            title={labels.pause}
            onClick={() => onPause?.(t.id)}
          >
            <PauseIcon />
          </button>
        ) : t.state === "paused" ? (
          <button
            type="button"
            className={iconBtnClass}
            aria-label={`${labels.resume} ${t.title}`}
            title={labels.resume}
            onClick={() => onResume?.(t.id)}
          >
            <PlayIcon />
          </button>
        ) : (
          <span
            className="grid size-7 place-items-center rounded-sm text-info [@media(hover:none)_and_(pointer:coarse)]:size-9 [&_svg]:size-3.5"
            aria-hidden="true"
          >
            <CheckIcon />
          </span>
        )}
      </span>
    </li>
  );
}

function Ring({ value, color }: { value: number; color: string }) {
  const r = 2;
  const c = 2 * Math.PI * r;
  return (
    <svg
      className="block flex-none transition-colors duration-[400ms] ease-out motion-reduce:transition-none"
      viewBox="0 0 14 14"
      width="14"
      height="14"
      aria-hidden="true"
      style={{ color }}
    >
      <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle
        className="transition-[stroke-dasharray] duration-[700ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        cx="7"
        cy="7"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={r * 2}
        style={{ strokeDasharray: `${c * value} ${c}` } as CSSProperties}
        transform="rotate(-90 7 7)"
      />
    </svg>
  );
}

function Swap({ value, className }: { value: string; className?: string }) {
  const [items, setItems] = useState<{ k: number; v: string; out?: boolean; fresh?: boolean }[]>([
    { k: 0, v: value },
  ]);
  const last = useRef(value);
  const n = useRef(0);
  useEffect(() => {
    if (value === last.current) return;
    last.current = value;
    const k = ++n.current;
    setItems((list) => [
      { k, v: value, fresh: true },
      ...list
        .filter((i) => !i.out)
        .slice(0, 1)
        .map((i) => ({ ...i, out: true, fresh: false })),
    ]);
    const timer = setTimeout(() => setItems((list) => list.filter((i) => !i.out)), 360);
    return () => clearTimeout(timer);
  }, [value]);
  return (
    <span className={cn("inline-grid min-w-0 overflow-hidden", className)}>
      {items.map((i) => (
        <span
          key={i.k}
          className={cn(
            "col-start-1 row-start-1 min-w-0 truncate",
            i.fresh &&
              "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:animation-duration-[340ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
            i.out &&
              "motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-top-2 motion-safe:animation-duration-[340ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both motion-reduce:invisible",
          )}
          data-out={i.out || undefined}
          data-fresh={i.fresh || undefined}
          aria-hidden={i.out || undefined}
          dir="auto"
          title={i.out ? undefined : i.v}
        >
          {i.v}
        </span>
      ))}
    </span>
  );
}

const Svg = ({ children, className }: { children: ReactNode; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn("block flex-none", className)}
    aria-hidden="true"
  >
    {children}
  </svg>
);
const PauseIcon = () => (
  <Svg>
    <path d="M4 7C4 5.59 4 4.88 4.44 4.44C4.88 4 5.59 4 7 4C8.41 4 9.12 4 9.56 4.44C10 4.88 10 5.59 10 7V17C10 18.41 10 19.12 9.56 19.56C9.12 20 8.41 20 7 20C5.59 20 4.88 20 4.44 19.56C4 19.12 4 18.41 4 17V7Z" />
    <path d="M14 7C14 5.59 14 4.88 14.44 4.44C14.88 4 15.59 4 17 4C18.41 4 19.12 4 19.56 4.44C20 4.88 20 5.59 20 7V17C20 18.41 20 19.12 19.56 19.56C19.12 20 18.41 20 17 20C15.59 20 14.88 20 14.44 19.56C14 19.12 14 18.41 14 17V7Z" />
  </Svg>
);
const PlayIcon = () => (
  <Svg>
    <path d="M18.89 12.85C18.54 14.19 16.87 15.14 13.53 17.04C10.3 18.87 8.68 19.79 7.38 19.42C6.84 19.27 6.35 18.98 5.96 18.58C5 17.61 5 15.74 5 12C5 8.26 5 6.39 5.96 5.42C6.35 5.02 6.84 4.73 7.38 4.58C8.68 4.21 10.3 5.13 13.53 6.96C16.87 8.86 18.54 9.81 18.89 11.15C19.04 11.71 19.04 12.29 18.89 12.85Z" />
  </Svg>
);
const CheckIcon = () => (
  <Svg>
    <path d="M5 14L8.5 17.5L19 6.5" />
  </Svg>
);
const TasksIcon = ({ className }: { className?: string }) => (
  <Svg className={className}>
    <path d="M13.5 2H8.5C7.67 2 7 2.67 7 3.5C7 4.33 7.67 5 8.5 5H13.5C14.33 5 15 4.33 15 3.5C15 2.67 14.33 2 13.5 2Z" />
    <path d="M7 15H10.43M7 11H15" />
    <path d="M19 13.5V9.48C19 6.65 19 5.24 18.12 4.36C17.48 3.72 16.55 3.55 15 3.5M12 22L9 22C6.17 22 4.76 22 3.88 21.12C3 20.24 3 18.83 3 16L3 9.48C3 6.65 3 5.24 3.88 4.36C4.52 3.72 5.44 3.55 7 3.5" />
    <path d="M14 20C14 20 15 20 16 22C16 22 18.17 17 21 16" />
  </Svg>
);
const ChevronDown = ({ className }: { className?: string }) => (
  <svg
    className={cn("block flex-none", className)}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M18 9C18 9 13.58 15 12 15C10.42 15 6 9 6 9" />
  </svg>
);
const ChevronRight = ({ className }: { className?: string }) => (
  <svg
    className={cn("block flex-none", className)}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M9 6C9 6 15 10.42 15 12C15 13.58 9 18 9 18" />
  </svg>
);
