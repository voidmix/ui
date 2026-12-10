"use client";

import { useTouch } from "../internal/use-touch";
import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern } from "../internal/pixel-pattern";
import { prefersReducedMotion as isReducedMotion } from "../internal/reduced-motion";

export type TrailAuthor = {
  name: string;
  agent?: boolean;
  color?: string;
  avatar?: ReactNode;
};

export type TrailCommit = {
  id: string;
  message: string;
  author: TrailAuthor;
  coAuthor?: TrailAuthor;
  time?: number | Date | string;
  tag?: string;
  kind?: string;
  files?: number;
  added?: number;
  removed?: number;
  body?: string;
  commits?: TrailCommit[];
  pending?: boolean;
};

export type CommitTrailLabels = {
  title: string;
  empty: string;
  committing: string;
  untitled: string;
  copy: string;
  copied: string;
  with: string;
  now: string;
  switchBranch: string;
  file: string;
  branch: string;
  commits: (n: number) => string;
  files: (n: number) => string;
  landed: (who: string, message: string) => string;
};

export type CommitTrailProps = {
  commits: TrailCommit[];
  branches?: string[];
  branch?: string;
  defaultBranch?: string;
  onBranchChange?: (branch: string) => void;
  open?: string | null;
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  expanded?: string[];
  defaultExpanded?: string[];
  onExpandedChange?: (ids: string[]) => void;
  hasMore?: boolean;
  maxHeight?: number;
  locale?: string;
  kinds?: Record<string, { label?: string; color?: string }>;
  refs?: Record<string, string>;
  labels?: Partial<CommitTrailLabels>;
  className?: string;
};

const KINDS: Record<string, string> = {
  feat: "Feature",
  fix: "Fix",
  refactor: "Refactor",
  perf: "Perf",
  docs: "Docs",
  test: "Tests",
  chore: "Chore",
  release: "Release",
  merge: "Merge",
};

const KIND_COLOR: Record<string, string> = {
  feat: "var(--success)",
  fix: "var(--chart-1)",
  refactor: "var(--ui-violet)",
  perf: "var(--ui-teal)",
  docs: "var(--info)",
  test: "var(--warning)",
  chore: "var(--muted-foreground)",
  release: "var(--ui-pink)",
  merge: "var(--ui-indigo)",
};

const defaults: CommitTrailLabels = {
  title: "Commits",
  empty: "No commits yet",
  committing: "Committing",
  untitled: "No message",
  copy: "Copy hash",
  copied: "Copied",
  with: "with",
  now: "now",
  switchBranch: "Switch branch",
  file: "File",
  branch: "Branch",
  commits: (n) => `${n} ${n === 1 ? "commit" : "commits"}`,
  files: (n) => `${n} ${n === 1 ? "file" : "files"}`,
  landed: (who, message) => `${who} committed: ${message}`,
};

const stamp = (t: TrailCommit["time"]) => {
  if (t instanceof Date) return t.getTime();
  if (typeof t === "number") return Number.isFinite(t) ? t : NaN;
  if (typeof t === "string" && /^\d{4}-\d{2}-\d{2}/.test(t)) return Date.parse(t);
  return NaN;
};

function ago(t: TrailCommit["time"], now: number, nowLabel: string) {
  const at = stamp(t);
  if (Number.isNaN(at)) return typeof t === "string" ? t : "";
  const s = Math.max(0, (now - at) / 1000);
  if (s < 45) return nowLabel;
  const m = Math.round(s / 60);
  if (m < 60) return `${Math.max(1, m)}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  if (d < 30) return `${Math.floor(d / 7)}w`;
  if (d < 365) return `${Math.floor(d / 30)}mo`;
  return `${Math.floor(d / 365)}y`;
}

const when = (t: TrailCommit["time"], locale: string) => {
  const at = stamp(t);
  if (Number.isNaN(at)) return typeof t === "string" ? t : "";
  return new Date(at).toLocaleString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const count = (n: unknown) =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
const fmt = (n: number) => n.toLocaleString("en-US");

const clean = (commits: unknown, depth = 0): TrailCommit[] =>
  (Array.isArray(commits) ? commits : [])
    .filter(
      (c): c is TrailCommit =>
        !!c &&
        typeof c === "object" &&
        typeof (c as TrailCommit).id === "string" &&
        !!(c as TrailCommit).id,
    )
    .map((c) => ({
      ...c,
      message: String(c.message ?? "")
        .replace(/\s+/g, " ")
        .trim(),
      author:
        c.author && typeof c.author === "object"
          ? { ...c.author, name: String(c.author.name ?? "").trim() }
          : { name: "" },
      commits: depth === 0 ? clean(c.commits, 1) : undefined,
    }));

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const markerVariants = cva(
  "relative me-3.5 grid h-4 w-[18px] flex-none place-items-center before:absolute before:start-px before:size-4 before:rounded-full before:content-[''] before:transition-colors before:duration-300 motion-reduce:before:transition-none [&_svg]:relative [&_svg]:block [&_svg]:flex-none [&_path]:fill-none [&_path]:[stroke-width:1.5] [&_path]:[stroke-linecap:round] [&_path]:[stroke-linejoin:round] [&_circle]:fill-none [&_circle]:[stroke-width:1.5] [&_circle]:[stroke-linecap:round] [&_circle]:[stroke-linejoin:round]",
  {
    variants: {
      kind: {
        done: "before:bg-info-soft motion-safe:before:animate-in motion-safe:before:zoom-in-50 motion-safe:before:animation-duration-[380ms] motion-safe:before:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:before:fill-mode-both",
        running: "before:bg-card",
      },
    },
  },
);

function Mark({ who }: { who: TrailAuthor }) {
  return (
    <span
      className="grid size-2.5 flex-none grid-cols-[repeat(3,2.5px)] auto-rows-[2.5px] place-content-center gap-px"
      style={who.color ? ({ "--mark-c": who.color } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      {pixelPattern(who.name || "agent").map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-[var(--mark-c,var(--info))] transition-opacity duration-[240ms] motion-reduce:transition-none",
            on ? "opacity-100" : "opacity-0",
          )}
        />
      ))}
    </span>
  );
}

function Name({ who }: { who: TrailAuthor }) {
  return (
    <span className="inline-flex items-center gap-[5px] align-top">
      {who.agent ? (
        <Mark who={who} />
      ) : who.avatar ? (
        <span
          className="grid size-3 flex-none place-items-center text-muted-foreground [&_img]:block [&_img]:size-3 [&_img]:rounded-full [&_img]:object-cover [&_svg]:block [&_svg]:size-3 [&_svg]:rounded-full"
          aria-hidden="true"
        >
          {who.avatar}
        </span>
      ) : null}
      {who.name || "—"}
    </span>
  );
}

function RunningRing() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || isReducedMotion() || typeof el.animate !== "function") return;
    const anim = el.animate(
      [
        { opacity: 0, transform: "scale(0.5)" },
        { opacity: 0, transform: "scale(0.5)", offset: 0.56 },
        { opacity: 0.6, transform: "scale(0.8)", offset: 0.62 },
        { opacity: 0, transform: "scale(1.4)", offset: 0.9 },
        { opacity: 0, transform: "scale(1.4)" },
      ],
      { duration: LOOP_MS, easing: "ease-out", iterations: Infinity },
    );
    return () => anim.cancel();
  }, []);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute start-px size-4 rounded-full opacity-0 shadow-[0_0_0_1.5px_var(--info)] motion-reduce:hidden"
    />
  );
}

function Marker({ pending, hasSpark }: { pending?: boolean; hasSpark?: boolean }) {
  if (pending)
    return (
      <span
        data-slot="commit-trail-marker"
        className={markerVariants({ kind: "running" })}
        data-kind="running"
        aria-hidden="true"
      >
        {hasSpark ? <RunningRing /> : null}
        <svg viewBox="0 0 16 16" width="16" height="16">
          <circle className="stroke-info/15" cx="8" cy="8" r="6.25" />
          <circle
            className="origin-[8px_8px] stroke-info [stroke-dasharray:12_28] motion-safe:[animation:spin_900ms_linear_infinite]"
            cx="8"
            cy="8"
            r="6.25"
            pathLength={40}
          />
        </svg>
      </span>
    );
  return (
    <span
      data-slot="commit-trail-marker"
      className={markerVariants({ kind: "done" })}
      data-kind="done"
      aria-hidden="true"
    >
      <svg viewBox="0 0 16 16" width="16" height="16">
        <path
          d="M5 8.3L7 10.2L11 6"
          pathLength={1}
          className="stroke-info [stroke-width:1.7] [stroke-dasharray:1] motion-safe:[animation:stroke-draw_360ms_120ms_cubic-bezier(0.22,1,0.36,1)_both]"
        />
      </svg>
    </span>
  );
}

function Kind({
  kind,
  kinds,
  sub,
}: {
  kind: string;
  kinds?: Record<string, { label?: string; color?: string }>;
  sub?: boolean;
}) {
  const key = kind.trim().toLowerCase();
  const own = kinds?.[key];
  const label = own?.label ?? KINDS[key] ?? kind;
  const color = own?.color ?? KIND_COLOR[key] ?? "var(--muted-foreground)";
  return (
    <span
      data-slot="commit-trail-kind"
      className={cn(
        "ms-auto max-w-24 flex-none truncate rounded-sm bg-[color-mix(in_srgb,var(--k)_12%,transparent)] text-[11px] font-medium text-foreground forced-colors:border forced-colors:border-[CanvasText]",
        sub ? "h-[18px] px-1.5 leading-[18px]" : "h-5 px-[7px] leading-5",
      )}
      title={label}
      style={{ "--k": color } as CSSProperties}
    >
      <bdi>{label}</bdi>
    </span>
  );
}

const Icon = ({ d, size = 14 }: { d: string[]; size?: number }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block flex-none"
  >
    {d.map((p) => (
      <path key={p} d={p} />
    ))}
  </svg>
);

const COPY = [
  "M7.5 14.5C7.5 11.2002 7.5 9.55025 8.52513 8.52513C9.55025 7.5 11.2002 7.5 14.5 7.5C17.7998 7.5 19.4497 7.5 20.4749 8.52513C21.5 9.55025 21.5 11.2002 21.5 14.5C21.5 17.7998 21.5 19.4497 20.4749 20.4749C19.4497 21.5 17.7998 21.5 14.5 21.5C11.2002 21.5 9.55025 21.5 8.52513 20.4749C7.5 19.4497 7.5 17.7998 7.5 14.5Z",
  "M7.5 16.5C6.10355 16.5 5.40533 16.5 4.84402 16.3036C3.83866 15.9518 3.0482 15.1613 2.69641 14.156C2.5 13.5947 2.5 12.8964 2.5 11.5V9.5C2.5 6.20017 2.5 4.55025 3.52513 3.52513C4.55025 2.5 6.20017 2.5 9.5 2.5H11.5C12.8964 2.5 13.5947 2.5 14.156 2.69641C15.1613 3.0482 15.9518 3.83866 16.3036 4.84402C16.5 5.40533 16.5 6.10355 16.5 7.5",
];
const TICK = ["M5 14L8.5 17.5L19 6.5"];

const BRANCH = [
  "M7 19H13C15.8284 19 17.2426 19 18.1213 18.1213C19 17.2426 19 15.8284 19 13V10M19 10C19.7002 10 21.0085 11.9943 21.5 12.5M19 10C18.2998 10 16.9915 11.9943 16.5 12.5",
  "M5 7L5 17",
  "M7 5a2 2 0 1 1-4 0a2 2 0 1 1 4 0",
  "M21 5a2 2 0 1 1-4 0a2 2 0 1 1 4 0",
  "M7 19a2 2 0 1 1-4 0a2 2 0 1 1 4 0",
];
const FILE = [
  "M8 7L16 7",
  "M8 11L12 11",
  "M13 21.5V21C13 18.1716 13 16.7574 13.8787 15.8787C14.7574 15 16.1716 15 19 15H19.5M20 13.3431V10C20 6.22876 20 4.34315 18.8284 3.17157C17.6569 2 15.7712 2 12 2C8.22877 2 6.34315 2 5.17157 3.17157C4 4.34314 4 6.22876 4 10L4 14.5442C4 17.7892 4 19.4117 4.88607 20.5107C5.06508 20.7327 5.26731 20.9349 5.48933 21.1139C6.58831 22 8.21082 22 11.4558 22C12.1614 22 12.5141 22 12.8372 21.886C12.9044 21.8623 12.9702 21.835 13.0345 21.8043C13.3436 21.6564 13.593 21.407 14.0919 20.9081L18.8284 16.1716C19.4065 15.5935 19.6955 15.3045 19.8478 14.9369C20 14.5694 20 14.1606 20 13.3431Z",
];

const plain = (message: string) => message.replace(/`([^`]+)`/g, "$1");
const isFile = (name: string) => /\.[a-z0-9]{1,6}$/i.test(name);

function Message({
  text,
  onHover,
  sub,
}: {
  text: string;
  onHover?: (name: string, el: HTMLElement | null) => void;
  sub?: boolean;
}) {
  const parts = text.split(/`([^`]+)`/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <span
            key={i}
            className={cn(
              "mx-px inline cursor-default rounded-sm bg-muted/65 ps-1 pe-[5px] font-mono leading-4 text-foreground/75 shadow-[inset_0_0_0_0.5px_var(--border)] transition-[background-color,box-shadow] duration-150 [-webkit-box-decoration-break:clone] [box-decoration-break:clone] hover:bg-foreground/6 hover:shadow-[inset_0_0_0_0.5px_var(--input)] motion-reduce:transition-none [&>svg]:me-[3px] [&>svg]:inline-block [&>svg]:align-[-1.5px] [&>svg]:text-muted-foreground/60",
              sub ? "py-px text-[10.5px]" : "py-0.5 text-[11px]",
            )}
            onPointerEnter={(e) => e.pointerType === "mouse" && onHover?.(part, e.currentTarget)}
            onPointerLeave={() => onHover?.(part, null)}
          >
            <Icon d={isFile(part) ? FILE : BRANCH} size={11} />
            <span className="whitespace-nowrap">{part}</span>
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}
const CHEVRON = ["M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9"];

export function CommitTrail({
  commits,
  branches,
  branch: branchProp,
  defaultBranch,
  onBranchChange,
  open: openProp,
  defaultOpen = null,
  onOpenChange,
  expanded: expandedProp,
  defaultExpanded = [],
  onExpandedChange,
  hasMore = false,
  maxHeight,
  locale = "en-US",
  kinds,
  refs,
  labels: labelsProp,
  className,
}: CommitTrailProps) {
  const labels: CommitTrailLabels = { ...defaults, ...labelsProp };
  const list = clean(commits);
  const uid = useId();
  const now = useNow();
  const touch = useTouch();
  const rootRef = useRef<HTMLDivElement>(null);

  const [tip, setTip] = useState<{ name: string; el: HTMLElement } | null>(null);

  const sparkRows = (i: number) => {
    let k = 0;
    for (let j = i + 1; j < list.length && k < 1; j++) {
      k++;
      const x = list[j];
      if (x.pending || (x.commits?.length && expanded.includes(x.id)) || openId === x.id) break;
    }
    return k;
  };
  const tipTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hover = (name: string, el: HTMLElement | null) => {
    clearTimeout(tipTimer.current);
    if (!el) return setTip(null);
    tipTimer.current = setTimeout(() => setTip({ name, el }), 400);
  };
  useEffect(() => () => clearTimeout(tipTimer.current), []);

  const [openState, setOpenState] = useState<string | null>(defaultOpen);
  const openId = openProp !== undefined ? openProp : openState;
  const setOpen = (id: string | null) => {
    if (openProp === undefined) setOpenState(id);
    onOpenChange?.(id);
  };

  const [expandedState, setExpandedState] = useState<string[]>(defaultExpanded);
  const expanded = expandedProp ?? expandedState;
  const toggle = (id: string) => {
    const next = expanded.includes(id) ? expanded.filter((x) => x !== id) : [...expanded, id];
    if (expandedProp === undefined) setExpandedState(next);
    onExpandedChange?.(next);
  };

  const branchList = (branches ?? []).filter((b) => typeof b === "string" && b);
  const [branchState, setBranchState] = useState(defaultBranch ?? branchList[0] ?? "");
  const branch = branchProp ?? branchState;
  const pickBranch = (b: string) => {
    if (branchProp === undefined) setBranchState(b);
    onBranchChange?.(b);
  };

  const seen = useRef<Set<string> | null>(null);
  const shown = useRef(branch);
  const known = shown.current === branch ? seen.current : null;
  const [announce, setAnnounce] = useState("");
  const settled = useRef(new Map<string, boolean>());
  useEffect(() => {
    const before = settled.current;
    const first = seen.current === null || shown.current !== branch;
    shown.current = branch;
    seen.current = new Set([...(first ? [] : (seen.current ?? [])), ...list.map((c) => c.id)]);
    const landed = list.find(
      (c, i) =>
        !c.pending && (before.get(c.id) === true || (!first && !before.has(c.id) && i === 0)),
    );
    settled.current = new Map(list.map((c) => [c.id, !!c.pending]));
    if (first || !landed) return;
    setAnnounce(labels.landed(landed.author.name, plain(landed.message) || labels.untitled));
  });

  const all = list.flatMap((c) => [c, ...(c.commits ?? [])]);
  useEffect(() => {
    if (openId && !all.some((c) => c.id === openId && !c.pending)) setOpen(null);
  });

  const rows = () =>
    [
      ...(rootRef.current?.querySelectorAll<HTMLButtonElement>('[data-slot="commit-trail-row"]') ??
        []),
    ].filter((el) => !el.closest("[inert]"));
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, close?: () => void) => {
    const visible = rows();
    const i = visible.indexOf(e.currentTarget);
    let to = -1;
    if (e.key === "ArrowDown") to = Math.min(visible.length - 1, i + 1);
    else if (e.key === "ArrowUp") to = Math.max(0, i - 1);
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = visible.length - 1;
    else if (e.key === "Escape" && close) {
      e.preventDefault();
      close();
      return;
    }
    if (to < 0) return;
    e.preventDefault();
    visible[to]?.focus();
  };

  const total = all.filter((c) => !c.pending).length;
  const style = maxHeight ? ({ maxHeight: `${maxHeight}px` } as CSSProperties) : undefined;

  return (
    <div
      ref={rootRef}
      data-slot="commit-trail"
      className={cn(
        "@container relative block box-border w-full max-w-[440px] rounded-xl bg-card px-2 pt-1 pb-2.5 font-sans text-[13px] leading-5 font-normal text-start text-foreground shadow-card ring-1 ring-border/70 antialiased forced-colors:border forced-colors:border-[CanvasText] [--row:32px] [--sub:24px] [@media(hover:none)_and_(pointer:coarse)]:[--row:40px] [@media(hover:none)_and_(pointer:coarse)]:[--sub:28px]",
        className,
      )}
      data-open={openId ? "" : undefined}
    >
      <div data-slot="commit-trail-head" className="-mx-2 flex h-9 items-center gap-3 px-4">
        {branchList.length > 1 ? (
          <BranchMenu
            branches={branchList}
            branch={branch}
            onPick={pickBranch}
            label={labels.switchBranch}
          />
        ) : (
          <span
            className="inline-flex min-w-0 max-w-full flex-1 cursor-default items-center gap-1 rounded-sm font-medium text-foreground"
            data-static=""
          >
            <span className="min-w-0 truncate" dir="auto">
              {branch || labels.title}
            </span>
          </span>
        )}
        <span className="flex-none text-xs leading-4 tabular-nums text-muted-foreground" dir="auto">
          {labels.commits(total)}
        </span>
      </div>
      {list.length ? null : (
        <p className="m-0 px-2.5 pt-2 pb-1.5 text-xs leading-4 text-muted-foreground">
          {labels.empty}
        </p>
      )}
      <div
        data-slot="commit-trail-scroll"
        className="overflow-y-auto overscroll-contain [scrollbar-width:thin] [&[hidden]]:hidden"
        style={style}
        hidden={!list.length}
      >
        <ol
          data-slot="commit-trail-list"
          className={cn("m-0 list-none p-0 pt-0.5", hasMore && "pb-3.5")}
          aria-label={branch ? `${labels.title} – ${branch}` : labels.title}
          data-more={hasMore || undefined}
        >
          {list.map((c, i, allItems) => {
            const subs = c.commits ?? [];
            const isMerge = subs.length > 0;
            const isOpen = openId === c.id && !c.pending && !isMerge;
            const isExpanded = isMerge && expanded.includes(c.id);
            const enter = !!known && !known.has(c.id);
            const prev = list[i - 1];
            const next = list[i + 1];
            const p = allItems.findIndex((x) => x.pending);
            const reach = p >= 0 ? sparkRows(p) : 0;
            const climbs = (j: number) => p >= 0 && j >= p && j < p + reach;
            const lineIn = !prev
              ? undefined
              : prev.pending || c.pending || climbs(i - 1)
                ? "off"
                : "on";
            const lineOut =
              !next && !hasMore
                ? undefined
                : c.pending || next?.pending || climbs(i)
                  ? "off"
                  : "on";
            const name = c.author.name || "—";
            const by = c.coAuthor ? `${name} ${labels.with} ${c.coAuthor.name}` : name;
            const sub = `${uid}-${i}`;
            const pendingSparkRows = c.pending ? sparkRows(i) : 0;
            const hasKind = !!c.kind && !c.pending;
            const dimmed = !!openId && !isOpen;

            const body = (
              <>
                <Marker pending={c.pending} hasSpark={pendingSparkRows >= 1} />
                <span
                  className={cn(
                    "me-4 min-w-0 flex-[0_1_auto] truncate text-[match-parent] transition-colors duration-300 motion-reduce:transition-none",
                    !c.message
                      ? "text-muted-foreground/60"
                      : c.pending || isOpen
                        ? "text-foreground"
                        : "text-foreground/75",
                  )}
                  title={plain(c.message) || labels.untitled}
                  data-untitled={c.message ? undefined : ""}
                >
                  <bdi>
                    {c.message ? (
                      <Message text={c.message} onHover={hover} />
                    ) : c.pending ? (
                      labels.committing
                    ) : (
                      labels.untitled
                    )}
                  </bdi>
                </span>
                <span className="sr-only">{` – ${by}`}</span>
                {c.tag ? (
                  <span
                    className="me-2.5 h-[18px] max-w-[88px] flex-none truncate rounded-sm bg-muted/70 px-1.5 text-[11px] leading-[18px] font-medium tabular-nums text-foreground/75 @max-[340px]:hidden"
                    title={c.tag}
                  >
                    <bdi>{c.tag}</bdi>
                  </span>
                ) : null}
                {isMerge ? (
                  <>
                    <span
                      className={cn(
                        "ms-1 grid flex-none text-muted-foreground/60 opacity-0 transition-opacity duration-150 group-hover/row:opacity-100 group-focus-visible/row:opacity-100 [@media(hover:none)_and_(pointer:coarse)]:opacity-100 motion-reduce:transition-none [&>svg]:transition-[rotate] [&>svg]:duration-200 [&>svg]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:[&>svg]:transition-none",
                        isExpanded
                          ? "[&>svg]:rotate-0"
                          : "[&>svg]:-rotate-90 [&:dir(rtl)_svg]:rotate-90",
                      )}
                    >
                      <Icon d={CHEVRON} size={12} />
                    </span>
                    <span className="sr-only">{`, ${labels.commits(subs.length)}`}</span>
                  </>
                ) : null}
                {hasKind ? <Kind kind={c.kind!} kinds={kinds} /> : null}
                <span
                  className={cn(
                    "box-content flex-none truncate text-end text-xs leading-4 tabular-nums text-muted-foreground",
                    c.pending ? "w-auto" : "w-[30px]",
                    hasKind ? "ms-0 ps-2.5" : "ms-auto ps-3",
                  )}
                >
                  <bdi>
                    {c.pending ? (
                      <span className="bg-[linear-gradient(90deg,var(--info)_0_40%,color-mix(in_srgb,var(--info)_35%,var(--card))_50%,var(--info)_60%_100%)] bg-[length:250%_100%] bg-clip-text font-medium text-transparent motion-safe:[animation:shimmer_1300ms_linear_infinite] motion-reduce:bg-none motion-reduce:text-info">
                        {labels.committing}
                      </span>
                    ) : (
                      ago(c.time, now, labels.now)
                    )}
                  </bdi>
                </span>
              </>
            );

            const rowClass = cn(
              "group/row relative z-2 m-0 flex h-[var(--row)] w-full items-center rounded-sm border-0 bg-transparent px-2 font-inherit text-inherit text-start [&>:not([data-slot='commit-trail-marker'])]:transition-opacity [&>:not([data-slot='commit-trail-marker'])]:duration-[260ms] motion-reduce:[&>:not([data-slot='commit-trail-marker'])]:transition-none",
              dimmed && "[&>:not([data-slot='commit-trail-marker'])]:opacity-40",
              enter
                ? "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:animation-duration-[520ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
                : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[520ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
            );

            const rowDelayStyle = enter
              ? undefined
              : ({ animationDelay: `${Math.min(i, 12) * 35}ms` } as CSSProperties);

            return (
              <li
                key={c.id}
                data-slot="commit-trail-item"
                className={cn(
                  "relative before:pointer-events-none before:absolute before:start-[16.25px] before:top-0 before:h-[calc(var(--row)/2-8px)] before:w-[1.5px] before:content-[''] before:transition-[background-color,opacity] before:duration-[400ms] after:pointer-events-none after:absolute after:start-[16.25px] after:top-[calc(var(--row)/2+8px)] after:bottom-0 after:w-[1.5px] after:content-[''] after:transition-[background-color,opacity] after:duration-[400ms] motion-reduce:before:transition-none motion-reduce:after:transition-none",
                  lineIn === undefined
                    ? "before:invisible"
                    : lineIn === "on"
                      ? "before:bg-info"
                      : "before:bg-input",
                  lineOut === undefined
                    ? "after:invisible"
                    : lineOut === "on"
                      ? "after:bg-info"
                      : "after:bg-input",
                  isExpanded && "after:opacity-0",
                  hasMore &&
                    i === list.length - 1 &&
                    "after:-bottom-3.5 after:[mask-image:linear-gradient(#000_calc(100%-24px),transparent)]",
                )}
                data-in={lineIn}
                data-out={lineOut}
                data-open={isOpen || undefined}
                data-expanded={isExpanded || undefined}
                data-pending={c.pending || undefined}
                data-enter={enter || undefined}
              >
                {c.pending ? <Spark rows={pendingSparkRows} row={touch ? ROW_TOUCH : ROW} /> : null}
                {c.pending ? (
                  <div
                    className={rowClass}
                    style={rowDelayStyle}
                    role="group"
                    aria-label={`${name}: ${labels.committing} – ${plain(c.message)}`}
                    title={by}
                  >
                    {body}
                  </div>
                ) : (
                  <button
                    type="button"
                    data-slot="commit-trail-row"
                    className={cn(
                      rowClass,
                      "cursor-pointer transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
                      isOpen && "bg-muted/60",
                    )}
                    style={rowDelayStyle}
                    data-cmtc-row=""
                    title={by}
                    aria-expanded={isMerge ? isExpanded : isOpen}
                    aria-controls={sub}
                    onClick={() => (isMerge ? toggle(c.id) : setOpen(isOpen ? null : c.id))}
                    onKeyDown={(e) =>
                      onKey(
                        e,
                        isMerge
                          ? isExpanded
                            ? () => toggle(c.id)
                            : undefined
                          : isOpen
                            ? () => setOpen(null)
                            : undefined,
                      )
                    }
                  >
                    {body}
                  </button>
                )}
                {isMerge ? (
                  <>
                    <span
                      className={cn(
                        "pointer-events-none absolute start-2 top-[calc(var(--row)/2+8px)] bottom-0 z-1 w-7 transition-opacity duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none [&:dir(rtl)]:-scale-x-100",
                        isExpanded ? "opacity-100" : "opacity-0",
                      )}
                      aria-hidden="true"
                    >
                      <svg
                        className="absolute top-0 left-0 block flex-none"
                        viewBox="0 0 28 14"
                        width="28"
                        height="14"
                      >
                        <path
                          d={`M${X} 0 C${X} 8 ${XS} 6 ${XS} 14`}
                          className="fill-none stroke-info [stroke-width:1.5]"
                        />
                      </svg>
                      <span className="absolute top-3.5 bottom-3.5 left-[20.25px] w-[1.5px] bg-info" />
                      <svg
                        className="absolute bottom-0 left-0 block flex-none"
                        viewBox="0 0 28 14"
                        width="28"
                        height="14"
                      >
                        <path
                          d={`M${XS} 0 C${XS} 8 ${X} 6 ${X} 14`}
                          className="fill-none stroke-info [stroke-width:1.5]"
                        />
                      </svg>
                    </span>
                    <div
                      className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[open]:grid-rows-[1fr] motion-reduce:transition-none"
                      id={sub}
                      data-open={isExpanded || undefined}
                      inert={!isExpanded || undefined}
                    >
                      <ul
                        className="m-0 min-h-0 list-none overflow-hidden p-0 before:block before:h-0.5 before:content-[''] after:block after:h-3.5 after:content-['']"
                        aria-label={plain(c.message) || labels.commits(subs.length)}
                      >
                        {subs.map((s, k) => {
                          const sOpen = openId === s.id;
                          const sDimmed = !!openId && !sOpen;
                          const sName = s.author.name || "—";
                          const sBy = s.coAuthor
                            ? `${sName} ${labels.with} ${s.coAuthor.name}`
                            : sName;
                          return (
                            <li
                              key={s.id}
                              className={cn(
                                "transition-[opacity,translate] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                                isExpanded
                                  ? "translate-y-0 opacity-100"
                                  : "-translate-y-1 opacity-0",
                              )}
                              data-open={sOpen || undefined}
                            >
                              <button
                                type="button"
                                data-slot="commit-trail-row"
                                className={cn(
                                  "relative z-2 m-0 flex h-[var(--sub)] w-full cursor-pointer items-center gap-3 rounded-sm border-0 bg-transparent ps-[26.5px] pe-2 font-inherit text-xs leading-4 text-start text-muted-foreground transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [&>:not([data-slot='commit-trail-dot'])]:transition-opacity [&>:not([data-slot='commit-trail-dot'])]:duration-[260ms] motion-reduce:[&>:not([data-slot='commit-trail-dot'])]:transition-none",
                                  sOpen && "bg-muted/60",
                                  sDimmed && "[&>:not([data-slot='commit-trail-dot'])]:opacity-40",
                                )}
                                data-cmtc-row=""
                                title={sBy}
                                aria-expanded={sOpen}
                                aria-controls={`${sub}-${k}`}
                                onClick={() => setOpen(sOpen ? null : s.id)}
                                onKeyDown={(e) => onKey(e, sOpen ? () => setOpen(null) : undefined)}
                              >
                                <span
                                  data-slot="commit-trail-dot"
                                  className="relative me-[2.5px] size-[5px] flex-none rounded-full bg-info transition-colors duration-300 motion-reduce:transition-none"
                                  aria-hidden="true"
                                />
                                <span
                                  className={cn(
                                    "me-4 min-w-0 flex-[0_1_auto] truncate text-[match-parent]",
                                    !s.message
                                      ? "text-muted-foreground/60"
                                      : sOpen && "text-foreground",
                                  )}
                                  title={plain(s.message) || labels.untitled}
                                  data-untitled={s.message ? undefined : ""}
                                >
                                  <bdi>
                                    {s.message ? (
                                      <Message text={s.message} onHover={hover} sub />
                                    ) : (
                                      labels.untitled
                                    )}
                                  </bdi>
                                </span>
                                <span className="sr-only">{` – ${sBy}`}</span>
                                {s.kind ? <Kind kind={s.kind} kinds={kinds} sub /> : null}
                                <span
                                  className={cn(
                                    "box-content w-[30px] flex-none truncate text-end text-[11px] leading-4 tabular-nums text-muted-foreground",
                                    s.kind ? "-ms-0.5 ps-0" : "ms-auto",
                                  )}
                                >
                                  <bdi>{ago(s.time, now, labels.now)}</bdi>
                                </span>
                              </button>
                              <Details
                                id={`${sub}-${k}`}
                                commit={s}
                                open={sOpen}
                                labels={labels}
                                locale={locale}
                                nested
                              />
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </>
                ) : c.pending ? null : (
                  <Details id={sub} commit={c} open={isOpen} labels={labels} locale={locale} />
                )}
              </li>
            );
          })}
        </ol>
      </div>
      {tip ? (
        <RefCard
          name={tip.name}
          anchor={tip.el}
          detail={refs?.[tip.name]}
          labels={labels}
          onGone={() => setTip(null)}
        />
      ) : null}
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

const SLICES = 14;
const SLICE = 2;
const LOOP_MS = 2400;

function Spark({ rows, row }: { rows: number; row: number }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const len = rows * row - 8;
  const d = `M${X} ${len} V0`;

  useEffect(() => {
    const svg = svgRef.current;
    if (rows < 1 || !svg || isReducedMotion()) return;
    const tail = SLICES * SLICE;
    const anims: Animation[] = [];
    svg.querySelectorAll<SVGPathElement>("[data-slice]").forEach((path, i) => {
      if (typeof path.animate !== "function") return;
      const k = (SLICES - i) * SLICE;
      anims.push(
        path.animate(
          [
            { strokeDashoffset: `${k}px`, easing: "cubic-bezier(0.45, 0, 0.3, 1)" },
            { strokeDashoffset: `${k - len - tail}px`, offset: 0.62 },
            { strokeDashoffset: `${k - len - tail}px` },
          ],
          { duration: LOOP_MS, iterations: Infinity },
        ),
      );
    });
    return () => anims.forEach((a) => a.cancel());
  }, [rows, len, d]);

  if (rows < 1) return null;
  return (
    <svg
      ref={svgRef}
      data-slot="commit-trail-spark"
      className="pointer-events-none absolute start-2 top-[calc(var(--row)/2+8px)] z-1 block flex-none overflow-visible motion-reduce:hidden [&:dir(rtl)]:-scale-x-100"
      viewBox={`0 0 28 ${len}`}
      width="28"
      height={len}
      aria-hidden="true"
    >
      {Array.from({ length: SLICES }, (_, i) => (
        <path
          key={i}
          data-slice=""
          d={d}
          className="fill-none stroke-info [stroke-width:1.5] [stroke-linecap:butt]"
          style={{ opacity: (i + 1) / SLICES, strokeDasharray: `${SLICE} 9999` } as CSSProperties}
        />
      ))}
    </svg>
  );
}

function RefCard({
  name,
  anchor,
  detail,
  labels,
  onGone,
}: {
  name: string;
  anchor: HTMLElement;
  detail?: string;
  labels: CommitTrailLabels;
  onGone: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number; below: boolean } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      el.showPopover?.();
    } catch {
      // ignore popover errors in unsupported browsers
    }
    const r = anchor.getBoundingClientRect();
    const h = el.offsetHeight;
    const w = el.offsetWidth;
    const below = r.top - h - 8 < 4;
    const left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 8), window.innerWidth - w - 8);
    setPlace({ left, top: below ? r.bottom + 6 : r.top - h - 6, below });
    const gone = () => onGone();
    window.addEventListener("scroll", gone, true);
    return () => {
      window.removeEventListener("scroll", gone, true);
      try {
        el.hidePopover?.();
      } catch {
        // ignore popover errors
      }
    };
  }, [anchor]);
  const file = isFile(name);
  return (
    <div
      ref={ref}
      popover="manual"
      data-slot="commit-trail-ref-card"
      className={cn(
        "pointer-events-none fixed inset-auto z-50 m-0 flex h-6 w-max max-w-[320px] items-center gap-[5px] overflow-hidden rounded-md border-0 bg-primary ps-[7px] pe-2 font-sans text-[11px] leading-4 text-start whitespace-nowrap text-primary-foreground shadow-[0_2px_8px_rgb(0_0_0/0.16)] antialiased dark:bg-popover dark:text-popover-foreground dark:ring-1 dark:ring-border/80 forced-colors:border forced-colors:border-[CanvasText]",
        place?.below
          ? "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:animation-duration-[140ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
          : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[140ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
      )}
      data-below={place?.below || undefined}
      style={{
        left: place?.left ?? -9999,
        top: place?.top ?? -9999,
        visibility: place ? undefined : "hidden",
      }}
      aria-hidden="true"
    >
      <span className="grid flex-none opacity-60">
        <Icon d={file ? FILE : BRANCH} size={12} />
      </span>
      <span className="flex-none font-mono font-medium">{name}</span>
      <span className="min-w-0 truncate opacity-65" dir="auto">
        {detail || (file ? labels.file : labels.branch)}
      </span>
    </div>
  );
}

function Details({
  id,
  commit: c,
  open,
  labels,
  locale,
  nested,
}: {
  id: string;
  commit: TrailCommit;
  open: boolean;
  labels: CommitTrailLabels;
  locale: string;
  nested?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = () => {
    navigator.clipboard?.writeText(c.id).then(
      () => setCopied(true),
      () => undefined,
    );
  };
  const files = count(c.files);
  const added = count(c.added);
  const removed = count(c.removed);
  const date = when(c.time, locale);
  const body = typeof c.body === "string" ? c.body.trim() : "";

  return (
    <div
      data-slot="commit-trail-details"
      className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[open]:grid-rows-[1fr] motion-reduce:transition-none"
      id={id}
      data-open={open || undefined}
      data-nested={nested || undefined}
      inert={!open || undefined}
    >
      <div className="min-h-0 overflow-hidden">
        <div
          className={cn(
            "grid gap-0.5 pt-0.5 pe-2.5 pb-2.5 text-xs leading-4 text-muted-foreground transition-[opacity,translate] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            nested ? "ps-[46px]" : "ps-10",
            open ? "translate-y-0 opacity-100" : "-translate-y-[3px] opacity-0",
          )}
        >
          <p className="m-0 flex h-6 min-w-0 items-center gap-1.5 whitespace-nowrap tabular-nums">
            <span
              className="min-w-[6ch] max-w-[75%] flex-none truncate text-foreground/80"
              dir="auto"
            >
              <Name who={c.author} />
              {c.coAuthor ? (
                <span className="text-muted-foreground">{` ${labels.with} `}</span>
              ) : null}
              {c.coAuthor ? <Name who={c.coAuthor} /> : null}
            </span>
            {date ? (
              <>
                <span className="flex-none text-muted-foreground" aria-hidden="true">
                  ·
                </span>
                <span className="min-w-0 flex-[0_3_auto] truncate" dir="auto">
                  {date}
                </span>
              </>
            ) : null}
          </p>
          <p className="m-0 flex h-6 min-w-0 items-center gap-1.5 whitespace-nowrap tabular-nums">
            <code className="font-mono text-xs text-foreground/80" title={c.id}>
              {c.id.slice(0, 7)}
            </code>
            <button
              type="button"
              className={cn(
                "ms-[-4px] me-[-2px] grid size-6 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 transition-[background-color,color] duration-150 hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [@media(hover:none)_and_(pointer:coarse)]:-my-1.5 [@media(hover:none)_and_(pointer:coarse)]:size-9 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
                copied
                  ? "text-success [&>svg]:motion-safe:animate-in [&>svg]:motion-safe:zoom-in-50 [&>svg]:motion-safe:animation-duration-[320ms] [&>svg]:motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] [&>svg]:motion-safe:fill-mode-both"
                  : "text-muted-foreground",
              )}
              aria-label={copied ? labels.copied : labels.copy}
              title={copied ? labels.copied : labels.copy}
              onClick={copy}
              data-done={copied || undefined}
            >
              <Icon d={copied ? TICK : COPY} size={13} />
            </button>
            {files !== null ? (
              <>
                <span className="flex-none text-muted-foreground" aria-hidden="true">
                  ·
                </span>
                <span>{labels.files(files)}</span>
              </>
            ) : null}
            {added !== null || removed !== null ? (
              <span className="ms-0.5 inline-flex flex-none gap-1.5" dir="ltr">
                {added !== null ? <span className="text-success">+{fmt(added)}</span> : null}
                {removed !== null ? (
                  <span className="text-destructive">−{fmt(removed)}</span>
                ) : null}
              </span>
            ) : null}
          </p>
          {body ? (
            <p
              className="m-0 mt-1 leading-[18px] whitespace-pre-line wrap-anywhere text-foreground/75"
              dir="auto"
            >
              {body}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function BranchMenu({
  branches,
  branch,
  onPick,
  label,
}: {
  branches: string[];
  branch: string;
  onPick: (b: string) => void;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const items = () => [
    ...(menu.current?.querySelectorAll<HTMLButtonElement>("[role=menuitemradio]") ?? []),
  ];

  useLayoutEffect(() => {
    if (!open) return;
    const all = items();
    (all.find((b) => b.getAttribute("aria-checked") === "true") ?? all[0])?.focus({
      preventScroll: true,
    });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (
        !menu.current?.contains(getEventTarget(e) as Node) &&
        !btn.current?.contains(getEventTarget(e) as Node)
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const close = (focus = true) => {
    setOpen(false);
    if (focus) btn.current?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = items();
    const i = all.indexOf(getActiveElement() as HTMLButtonElement);
    const go = (n: number) => {
      e.preventDefault();
      all[(n + all.length) % all.length]?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(all.length - 1);
    else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") close(false);
  };

  return (
    <span className="relative flex min-w-0 flex-1">
      <button
        ref={btn}
        type="button"
        data-slot="commit-trail-branch"
        className="group/branch m-0 inline-flex min-w-0 max-w-full cursor-pointer items-center gap-1 rounded-sm border-0 bg-transparent p-0 font-inherit font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(hover:none)_and_(pointer:coarse)]:h-9 [-webkit-tap-highlight-color:transparent]"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}: ${branch}`}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="min-w-0 truncate" dir="auto">
          {branch}
        </span>
        <span className="grid text-muted-foreground/60 transition-[rotate,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/branch:text-foreground/75 group-aria-expanded/branch:rotate-180 group-aria-expanded/branch:text-foreground/75 motion-reduce:transition-none">
          <Icon d={CHEVRON} size={12} />
        </span>
      </button>
      {open ? (
        <div
          ref={menu}
          id={id}
          data-slot="commit-trail-menu"
          className="absolute start-0 top-[calc(100%+4px)] z-5 grid max-h-[260px] w-max min-w-[180px] max-w-[280px] origin-top-left overflow-auto rounded-xl bg-popover p-1 shadow-float ring-1 ring-border/80 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both [&:dir(rtl)]:origin-top-right forced-colors:border forced-colors:border-[CanvasText]"
          role="menu"
          aria-label={label}
          onKeyDown={onKey}
        >
          {branches.map((b) => (
            <button
              key={b}
              type="button"
              role="menuitemradio"
              aria-checked={b === branch}
              className="m-0 flex h-[30px] min-w-0 cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent px-2 font-inherit text-start text-popover-foreground hover:bg-muted/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [@media(hover:none)_and_(pointer:coarse)]:h-11 [-webkit-tap-highlight-color:transparent]"
              tabIndex={-1}
              onClick={() => {
                onPick(b);
                close();
              }}
            >
              <span className="min-w-0 flex-1 truncate" dir="auto" title={b}>
                {b}
              </span>
              {b === branch ? (
                <span className="grid text-info">
                  <Icon d={TICK} size={14} />
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </span>
  );
}

const ROW = 32;
const ROW_TOUCH = 40;
const X = 9;
const XS = 21;
