"use client";
import { createUseNow } from "../internal/use-now";
import { useSchedule } from "../internal/use-schedule";

import { firstInitial as initial } from "../internal/identity";
import {
  memo,
  useCallback,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { getActiveElement } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type ReviewRisk = "high" | "medium" | "low";

export type ReviewFlag = { text: string; note: string; source?: string };

export type ReviewText = string | (string | ReviewFlag)[];

export type ReviewField = { label: string; value: ReviewText };

export type ReviewFile = {
  path: string;
  added?: number;
  removed?: number;
  diff?: ReviewText;
  start?: number;
};

export type ReviewStep = {
  title: ReviewText;
  tool?: string;
  icon?: ReactNode;
  detail?: ReviewText;
};
export type ReviewSource = { label: string; icon?: ReactNode; href?: string };

export type ReviewItem = {
  id: string;
  title: string;
  agent: string;
  model?: string;
  icon?: ReactNode;
  type: string;
  risk: ReviewRisk;
  confidence: number;
  createdAt: number | Date;
  reasoning?: string;
  fields?: ReviewField[];
  body?: ReviewText;
  bodyLabel?: string;
  format?: "text" | "code";
  files?: ReviewFile[];
  steps?: ReviewStep[];
  sources?: ReviewSource[];
};

export type ReviewResult = {
  decision: "approved" | "rejected";
  reason?: string;
  text?: string;
  fields?: Record<string, string>;
};

export type ReviewFilter = "all" | "high" | "unsure";

export type ReviewCenterHandle = {
  approve: () => void;
  reject: (reason?: string) => void;
  edit: () => void;
  setDraft: (text: string, field?: string) => void;
  save: () => void;
  cancel: () => void;
  skip: () => void;
  next: () => void;
  previous: () => void;
  undo: () => void;
  peek: (index: number | null) => void;
  select: (id: string) => void;
};

export type ReviewCenterProps = {
  items: ReviewItem[];
  onDecide?: (item: ReviewItem, result: ReviewResult) => void;
  onUndo?: (item: ReviewItem, result: ReviewResult) => void;
  onSkip?: (item: ReviewItem) => void;
  reviewed?: number;
  total?: number;
  sla?: number;
  now?: number;
  lowConfidence?: number;
  reasons?: string[];
  order?: "risk" | "oldest" | "given";
  filter?: ReviewFilter;
  defaultFilter?: ReviewFilter;
  onFilterChange?: (filter: ReviewFilter) => void;
  title?: string;
  ref?: Ref<ReviewCenterHandle>;
  className?: string;
};

const RISK: Record<ReviewRisk, { label: string; rank: number }> = {
  high: { label: "High risk", rank: 0 },
  medium: { label: "Medium risk", rank: 1 },
  low: { label: "Low risk", rank: 2 },
};
const REASONS = ["Wrong info", "Tone", "Not allowed", "Other"];

const STAMP = 180;
const EXIT = 300;
const UNDO_FOR = 6000;

const toMs = (d: number | Date) => {
  const v = typeof d === "number" ? d : d.getTime();
  return Number.isFinite(v) ? v : Infinity;
};
const waited = (ms: number) => {
  if (!Number.isFinite(ms)) return "";
  const m = Math.floor(Math.max(0, ms) / 60_000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
  return `${Math.floor(h / 24)}d`;
};
const partsOf = (t?: ReviewText): (string | ReviewFlag)[] =>
  t === undefined ? [] : typeof t === "string" ? [t] : t;
const plain = (t?: ReviewText) =>
  partsOf(t)
    .map((p) => (typeof p === "string" ? p : p.text))
    .join("");
const flagsIn = (t?: ReviewText) => partsOf(t).filter((p) => typeof p !== "string").length;
const pct = (c: number) =>
  Number.isFinite(c) ? `${Math.round(Math.max(0, Math.min(1, c)) * 100)}%` : "unknown";

const fmt = new Intl.NumberFormat("en");

const changed = (a: string, b: string): [string, string, string] => {
  let s = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let e = 0;
  while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  return [b.slice(0, s), b.slice(s, b.length - e), b.slice(b.length - e)];
};

const linesOf = (parts: (string | ReviewFlag)[]) => {
  const out: (string | ReviewFlag)[][] = [[]];
  for (const p of parts) {
    if (typeof p !== "string") {
      out[out.length - 1].push(p);
      continue;
    }
    p.split("\n").forEach((seg, i) => {
      if (i) out.push([]);
      if (seg) out[out.length - 1].push(seg);
    });
  }
  return out;
};

const textsOf = (it: ReviewItem): (ReviewText | undefined)[] => [
  ...(it.fields ?? []).map((f) => f.value),
  it.body,
  ...(it.files ?? []).map((f) => f.diff),
  ...(it.steps ?? []).flatMap((st) => [st.title, st.detail]),
];

const TOKENS =
  /(\/\/.*|--\s.*|"[^"]*"|'[^']*'|`[^`]*`|\b(?:const|let|var|return|if|else|await|async|function|export|import|from|new|throw|for|of|in|try|catch|null|undefined|true|false|SELECT|FROM|WHERE|UPDATE|SET|ALTER|TABLE|ADD|DROP|COLUMN|CREATE|INDEX|ON|NOT|NULL|DEFAULT|BEGIN|COMMIT|AND|IS)\b|\b[a-z_]\w*(?=\()|\b[A-Z][A-Za-z]+\b)/;
const KEYWORD =
  /^(?:const|let|var|return|if|else|await|async|function|export|import|from|new|throw|for|of|in|try|catch|null|undefined|true|false|[A-Z]{2,})$/;

const TOK_CLASS = {
  kw: "text-[var(--ui-pink)]",
  str: "text-[var(--ui-teal)]",
  fn: "text-[var(--ui-violet)]",
  type: "text-info",
  com: "text-muted-foreground",
} as const;

const tint = (src: string): ReactNode[] =>
  src.split(TOKENS).map((t, i) => {
    if (i % 2 === 0 || !t) return t;
    const kind = /^(\/\/|--)/.test(t)
      ? "com"
      : /^["'`]/.test(t)
        ? "str"
        : KEYWORD.test(t)
          ? "kw"
          : /^[A-Z]/.test(t)
            ? "type"
            : "fn";
    return (
      <span key={i} data-tok={kind} className={TOK_CLASS[kind]}>
        {t}
      </span>
    );
  });

type Mode = "view" | "reject" | "edit";
type Enter = "first" | "decide" | "down" | "up" | "fade";
type Done = { item: ReviewItem; result: ReviewResult; delay: number };
type Ghost = {
  item: ReviewItem;
  index: number;
  result?: ReviewResult;
  delay: number;
  key: number;
};
type Out = {
  item: ReviewItem;
  result: ReviewResult;
  draft: Record<string, string>;
  delay: number;
  key: number;
  dir: "approved" | "rejected";
};

const Tick = ({ className }: { className?: string }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn("block flex-none", className)}
  >
    <path
      d="M5 14L8.5 17.5L19 6.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);
const Cross = ({ className }: { className?: string }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn("block flex-none", className)}
  >
    <path
      d="M18 6L6.00081 17.9992M17.9992 18L6 6.00085"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);
const Pencil = ({ className }: { className?: string }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn("block flex-none", className)}
  >
    <path
      d="M16.4249 4.60509L17.4149 3.6151C18.2351 2.79497 19.5648 2.79497 20.3849 3.6151C21.205 4.43524 21.205 5.76493 20.3849 6.58507L19.3949 7.57506M16.4249 4.60509L9.76558 11.2644C9.25807 11.772 8.89804 12.4078 8.72397 13.1041L8 16L10.8959 15.276C11.5922 15.102 12.228 14.7419 12.7356 14.2344L19.3949 7.57506M16.4249 4.60509L19.3949 7.57506"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="1.6"
    />
    <path
      d="M18.9999 13.5C18.9999 16.7875 18.9999 18.4312 18.092 19.5376C17.9258 19.7401 17.7401 19.9258 17.5375 20.092C16.4312 21 14.7874 21 11.4999 21H11C7.22876 21 5.34316 21 4.17159 19.8284C3.00003 18.6569 3 16.7712 3 13V12.5C3 9.21252 3 7.56879 3.90794 6.46244C4.07417 6.2599 4.2599 6.07417 4.46244 5.90794C5.56879 5 7.21252 5 10.5 5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.6"
    />
  </svg>
);
const Next = ({ className }: { className?: string }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn("block flex-none", className)}
  >
    <path
      d="M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);
const Alert = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M13.9248 21H10.0752C5.44476 21 3.12955 21 2.27636 19.4939C1.42317 17.9879 2.60736 15.9914 4.97574 11.9985L6.90057 8.75333C9.17559 4.91778 10.3131 3 12 3C13.6869 3 14.8244 4.91777 17.0994 8.75332L19.0243 11.9985C21.3926 15.9914 22.5768 17.9879 21.7236 19.4939C20.8704 21 18.5552 21 13.9248 21Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
    <path
      d="M12 9V13"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
    <path
      d="M12 16.8V17"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.4"
    />
  </svg>
);
const UndoGlyph = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none text-muted-foreground"
  >
    <path
      d="M3 12C3 16.9706 7.02944 21 12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3C8.79275 3 5.97733 4.67765 4.38341 7.20327M3.29339 3.00076L3.46556 5.05452C3.58958 6.53384 3.65159 7.27349 4.13359 7.68914C4.61559 8.10479 5.32673 8.03185 6.74899 7.88595L8.79339 7.67625"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);
const LinkGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="block size-3 flex-none">
    <path
      d="M9.14339 10.691L9.35031 10.4841C11.329 8.50532 14.5372 8.50532 16.5159 10.4841C18.4947 12.4628 18.4947 15.671 16.5159 17.6497L13.6497 20.5159C11.671 22.4947 8.46279 22.4947 6.48405 20.5159C4.50532 18.5372 4.50532 15.329 6.48405 13.3503L6.9484 12.886"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
    />
    <path
      d="M17.0516 11.114L17.5159 10.6497C19.4947 8.67095 19.4947 5.46279 17.5159 3.48405C15.5372 1.50532 12.329 1.50532 10.3503 3.48405L7.48405 6.35031C5.50532 8.32904 5.50532 11.5372 7.48405 13.5159C9.46279 15.4947 12.671 15.4947 14.6497 13.5159L14.8566 13.309"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
    />
  </svg>
);
const Badge = ({ size = 16 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M18.9905 19H19M18.9905 19C18.3678 19.6175 17.2393 19.4637 16.4479 19.4637C15.4765 19.4637 15.0087 19.6537 14.3154 20.347C13.7251 20.9374 12.9337 22 12 22C11.0663 22 10.2749 20.9374 9.68457 20.347C8.99128 19.6537 8.52349 19.4637 7.55206 19.4637C6.76068 19.4637 5.63218 19.6175 5.00949 19C4.38181 18.3776 4.53628 17.2444 4.53628 16.4479C4.53628 15.4414 4.31616 14.9786 3.59938 14.2618C2.53314 13.1956 2.00002 12.6624 2 12C2.00001 11.3375 2.53312 10.8044 3.59935 9.73817C4.2392 9.09832 4.53628 8.46428 4.53628 7.55206C4.53628 6.76065 4.38249 5.63214 5 5.00944C5.62243 4.38178 6.7556 4.53626 7.55208 4.53626C8.46427 4.53626 9.09832 4.2392 9.73815 3.59937C10.8044 2.53312 11.3375 2 12 2C12.6625 2 13.1956 2.53312 14.2618 3.59937C14.9015 4.23907 15.5355 4.53626 16.4479 4.53626C17.2393 4.53626 18.3679 4.38247 18.9906 5C19.6182 5.62243 19.4637 6.75559 19.4637 7.55206C19.4637 8.55858 19.6839 9.02137 20.4006 9.73817C21.4669 10.8044 22 11.3375 22 12C22 12.6624 21.4669 13.1956 20.4006 14.2618C19.6838 14.9786 19.4637 15.4414 19.4637 16.4479C19.4637 17.2444 19.6182 18.3776 18.9905 19Z"
      stroke="currentColor"
      strokeWidth="1.6"
    />
    <path
      d="M9 12.8929C9 12.8929 10.2 13.5447 10.8 14.5C10.8 14.5 12.6 10.75 15 9.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.6"
    />
  </svg>
);

const avatarOf = (it: ReviewItem, large = false) => (
  <span
    className={cn(
      "grid flex-none place-items-center border border-border/70 bg-card shadow-xs text-[11px] font-medium text-foreground/75",
      large
        ? "size-8 rounded-md [&>svg]:block [&>svg]:size-4 [&>svg]:flex-none"
        : "size-6 rounded-sm [&>svg]:block [&>svg]:size-[13px] [&>svg]:flex-none",
    )}
    data-logo={it.icon ? "" : undefined}
    aria-hidden="true"
  >
    {it.icon ?? initial(it.agent)}
  </span>
);

const RISK_PILL_CLASS: Record<ReviewRisk, string> = {
  high: "bg-destructive-soft text-destructive",
  medium: "bg-warning-soft text-warning",
  low: "bg-success-soft text-success",
};

const KBD_CLASS =
  "inline-grid place-items-center min-w-4 h-4 px-1 rounded-[4px] bg-muted font-[inherit] text-[10px] font-medium leading-none tracking-normal text-muted-foreground";

type RowProps = {
  it: ReviewItem;
  ghost?: Ghost;
  current: boolean;
  focusable: boolean;
  enter?: { kind: "first" | "new" | "in"; delay: number };
  wait: string;
  sla?: string;
  skipped: boolean;
  onPick: (id: string) => void;
  setEl: (id: string, el: HTMLButtonElement | null) => void;
};

const QueueRow = memo(function QueueRow({
  it,
  ghost,
  current,
  focusable,
  enter,
  wait: w,
  sla,
  skipped,
  onPick,
  setEl,
}: RowProps) {
  const d = ghost?.result?.decision;
  const delay = ghost ? ghost.delay : (enter?.delay ?? 0);
  const leaveDelay = ghost ? ghost.delay + (d ? STAMP : 0) : delay;
  return (
    <li
      data-slot="review-center-queue-item"
      className={cn(
        "h-[58px] py-px overflow-hidden motion-reduce:animate-none",
        !ghost &&
          enter?.kind === "first" &&
          "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[460ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
        !ghost &&
          (enter?.kind === "new" || enter?.kind === "in") &&
          "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
        ghost &&
          "pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-top-1 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
      )}
      data-enter={enter?.kind}
      data-leaving={ghost ? "" : undefined}
      data-decision={d}
      style={{ animationDelay: `${leaveDelay}ms` }}
    >
      <button
        ref={ghost ? undefined : (el) => setEl(it.id, el)}
        type="button"
        data-slot="review-center-queue-row"
        className={cn(
          "relative grid grid-cols-[24px_minmax(0,1fr)] items-center gap-x-2.5 w-full h-14 px-2.5 rounded-md border text-start cursor-pointer transition-[background-color,box-shadow,border-color] duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:focus-visible:outline-[Highlight]",
          current
            ? "border-border/70 bg-card shadow-xs dark:bg-foreground/6 forced-colors:border-[Highlight]"
            : "border-transparent bg-transparent hover:bg-foreground/[0.025] dark:hover:bg-foreground/[0.03]",
        )}
        data-risk={it.risk}
        aria-current={current ? "true" : undefined}
        aria-description={`${it.title}. ${it.type}, ${RISK[it.risk].label.toLowerCase()}, ${pct(it.confidence)} confidence${w ? (w === "now" ? ", just in" : `, waiting ${w}`) : ""}${skipped ? ", skipped" : ""}`}
        tabIndex={focusable ? 0 : -1}
        onClick={() => !ghost && onPick(it.id)}
      >
        {avatarOf(it)}
        <span
          className={cn(
            "grid gap-0.5 min-w-0 transition-opacity duration-200 motion-reduce:transition-none",
            d && "opacity-50",
          )}
          style={d ? { transitionDelay: `${delay}ms` } : undefined}
        >
          <span className="flex items-center gap-2 min-w-0">
            <span
              className="flex-1 min-w-0 truncate text-start text-[13px] font-medium leading-[18px] text-foreground"
              dir="auto"
              title={it.title}
            >
              {it.title}
            </span>
            {d ? (
              <span
                className={cn(
                  "grid flex-none place-items-center size-4 rounded-[4px] motion-safe:animate-[fade-in_160ms_ease_backwards] motion-reduce:animate-none [&>svg]:size-3",
                  d === "rejected"
                    ? "bg-destructive-soft text-destructive"
                    : "bg-success-soft text-success",
                )}
                style={{ animationDelay: `${delay}ms` }}
                data-decision={d}
                aria-hidden="true"
              >
                {d === "rejected" ? <Cross /> : <Tick />}
              </span>
            ) : (
              <span
                className={cn(
                  "flex-none text-[12px] leading-4 tabular-nums",
                  sla === "over"
                    ? "text-destructive"
                    : sla === "near"
                      ? "text-warning"
                      : "text-muted-foreground",
                )}
                data-sla={sla}
              >
                {w}
              </span>
            )}
          </span>
          <span className="flex items-center gap-[5px] min-w-0 text-[12px] leading-4 text-muted-foreground whitespace-nowrap">
            <span className="min-w-0 truncate" dir="auto" title={it.type}>
              {it.type}
            </span>
            {skipped && <span className="flex-none text-muted-foreground">· skipped</span>}
          </span>
        </span>
      </button>
    </li>
  );
});

const useReviewTime = createUseNow(10000);
export function ReviewCenter({
  items,
  onDecide,
  onUndo,
  onSkip,
  reviewed = 0,
  total: totalProp,
  sla = 30 * 60_000,
  now: nowProp,
  lowConfidence = 0.7,
  reasons = REASONS,
  order = "risk",
  filter: filterProp,
  defaultFilter = "all",
  onFilterChange,
  title = "Review center",
  ref,
  className,
}: ReviewCenterProps) {
  const schedule = useSchedule();

  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const curRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const rowEls = useRef(new Map<string, HTMLButtonElement>());
  const flagEls = useRef(new Map<number, HTMLElement>());
  const later = schedule.delay;
  const tick = useReviewTime(nowProp === undefined);
  const now = nowProp ?? tick;
  const slaOf = (it: ReviewItem) => {
    const w = now - toMs(it.createdAt);
    return w >= sla ? "over" : w >= sla * 0.75 ? "near" : undefined;
  };

  const [innerFilter, setInnerFilter] = useState<ReviewFilter>(defaultFilter);
  const filter = filterProp ?? innerFilter;
  const [decided, setDecided] = useState<Record<string, Done>>({});
  const [history, setHistory] = useState<string[][]>([]);
  const [skipped, setSkipped] = useState<Record<string, true>>({});
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("view");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [peek, setPeek] = useState<number | null>(null);
  const [hoverFlag, setHoverFlag] = useState<number | null>(null);
  const [out, setOut] = useState<Out | null>(null);
  const [pressed, setPressed] = useState<string | null>(null);
  const [chip, setChip] = useState<{
    text: string;
    decision: ReviewResult["decision"];
    key: number;
  } | null>(null);
  const [said, setSaid] = useState("");

  const { pending, matches, list, ids, counts, done, total, oldest } = buildReviewList({
    items,
    reviewed,
    totalProp,
    lowConfidence,
    order,
    filter,
    decided,
  });

  const lastIndex = useRef(0);
  const found = list.findIndex((i) => i.id === currentId);
  const index = found >= 0 ? found : Math.min(lastIndex.current, list.length - 1);
  const current = index >= 0 ? list[index] : undefined;
  const flagCount = current ? textsOf(current).reduce((n, t) => n + flagsIn(t), 0) : 0;

  const nextEnter = useRef<Enter | null>("first");
  const entered = useRef<{ id?: string; mode: Enter }>({ mode: "first" });
  if (current?.id !== entered.current.id) {
    entered.current = { id: current?.id, mode: nextEnter.current ?? "down" };
    nextEnter.current = null;
  }

  useLayoutEffect(() => {
    lastIndex.current = Math.max(0, index);
    if (current && current.id !== currentId) setCurrentId(current.id);
  });
  useLayoutEffect(() => {
    setMode("view");
    setPeek(null);
    setHoverFlag(null);
    setDraft({});
    if (stageRef.current) stageRef.current.scrollTop = 0;
  }, [current?.id]);

  const { rows, enterOf } = useReviewRows({ items, later, decided, list, ids });

  const keep = useRef<"row" | "root" | null>(null);
  const holdFocus = () => {
    const a = getActiveElement();
    keep.current = listRef.current?.contains(a)
      ? "row"
      : rootRef.current?.contains(a)
        ? "root"
        : null;
  };
  useLayoutEffect(() => {
    const how = keep.current;
    if (!how) return;
    keep.current = null;
    const root = rootRef.current;
    const a = getActiveElement();
    if (how === "row" && current) rowEls.current.get(current.id)?.focus({ preventScroll: true });
    else if (!root?.contains(a) || a === document.body) root?.focus({ preventScroll: true });
  });

  useLayoutEffect(() => {
    const l = listRef.current;
    const li = current ? rowEls.current.get(current.id)?.parentElement : undefined;
    if (!l || !li || l.scrollHeight <= l.clientHeight) return;
    const top = li.offsetTop - 6;
    const bottom = li.offsetTop + li.offsetHeight + 6;
    if (top < l.scrollTop) l.scrollTo({ top, behavior: reduced() ? "auto" : "smooth" });
    else if (bottom > l.scrollTop + l.clientHeight)
      l.scrollTo({ top: bottom - l.clientHeight, behavior: reduced() ? "auto" : "smooth" });
  }, [current?.id]);

  const flash = (name: string) => {
    setPressed(name);
    later(() => setPressed((p) => (p === name ? null : p)), 220);
  };
  const say = (text: string) => setSaid(text);

  const decideRef = useRef<((targets: ReviewItem[], result: ReviewResult) => void) | null>(null);
  const decide = (targets: ReviewItem[], result: ReviewResult) => {
    if (!targets.length) return;
    holdFocus();
    const add: Record<string, Done> = {};
    targets.forEach((it) => (add[it.id] = { item: it, result, delay: 0 }));
    setDecided((d) => ({ ...d, ...add }));
    setHistory((h) => [...h.slice(-19), targets.map((t) => t.id)]);
    if (current && add[current.id] && !reduced()) {
      const key = performance.now();
      const delay = add[current.id].delay;
      nextEnter.current = "decide";
      setOut({
        item: current,
        result,
        draft: { ...draft },
        delay,
        key,
        dir: result.decision,
      });
      later(() => setOut((o) => (o?.key === key ? null : o)), delay + STAMP + EXIT + 100);
    } else if (current && add[current.id]) nextEnter.current = "fade";
    setMode("view");
    setPeek(null);
    const word = result.decision === "approved" ? "Approved" : "Rejected";
    const edited = result.text !== undefined || result.fields !== undefined;
    const text =
      targets.length > 1
        ? `${targets.length} approved`
        : `${word}${edited ? " with edits" : result.reason ? ` · ${result.reason}` : ""}`;
    const key = performance.now();
    setChip({ text, decision: result.decision, key });
    later(() => setChip((c) => (c?.key === key ? null : c)), UNDO_FOR);
    say(
      `${targets.length > 1 ? `${targets.length} items approved` : `${word}: ${targets[0].title}${result.reason ? `, ${result.reason}` : ""}`}. ${done + targets.length} of ${total} reviewed.`,
    );
    for (const t of targets) onDecide?.(t, result);
  };

  decideRef.current = decide;
  const approve = () => {
    if (!current) return;
    if (mode === "edit") return save();
    flash("approve");
    decide([current], { decision: "approved" });
  };
  const openReject = () => {
    if (!current) return;
    flash("reject");
    setMode(mode === "reject" ? "view" : "reject");
  };
  const reject = (reason: string) => {
    if (!current) return;
    flash(`reason:${reason}`);
    decide([current], { decision: "rejected", reason });
  };
  const draftOf = (it: ReviewItem) => {
    const d: Record<string, string> = {};
    for (const f of it.fields ?? []) d[`field:${f.label}`] = plain(f.value);
    if (it.body !== undefined) d.body = plain(it.body);
    return d;
  };
  const edit = (focus = true) => {
    if (!current) return;
    flash("edit");
    if (mode === "edit") return;
    setDraft(draftOf(current));
    setMode("edit");
    setPeek(null);
    if (focus)
      schedule.frame(() =>
        (
          editorRef.current ??
          rootRef.current?.querySelector<HTMLInputElement>('[data-slot="review-center-input"]')
        )?.focus({
          preventScroll: true,
        }),
      );
  };
  const save = () => {
    if (!current || mode !== "edit") return;
    flash("save");
    const base = draftOf(current);
    const result: ReviewResult = { decision: "approved" };
    if (draft.body !== undefined && draft.body !== base.body) result.text = draft.body;
    const fields: Record<string, string> = {};
    for (const f of current.fields ?? []) {
      const k = `field:${f.label}`;
      if (draft[k] !== undefined && draft[k] !== base[k]) fields[f.label] = draft[k];
    }
    if (Object.keys(fields).length) result.fields = fields;
    decide([current], result);
  };
  const cancel = () => {
    if (mode === "view") return;
    holdFocus();
    setMode("view");
    setDraft({});
  };
  const move = (step: number) => {
    if (list.length < 2 || !current) return;
    holdFocus();
    const i = (index + step + list.length) % list.length;
    nextEnter.current = step > 0 ? "down" : "up";
    setCurrentId(list[i].id);
  };
  const skip = () => {
    if (!current) return;
    flash("skip");
    setSkipped((s) => ({ ...s, [current.id]: true }));
    onSkip?.(current);
    say(`Skipped: ${current.title}`);
    move(1);
  };
  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    holdFocus();
    flash("undo");
    const back = last.map((id) => decided[id]).filter(Boolean);
    setDecided((d) => {
      const n = { ...d };
      for (const id of last) delete n[id];
      return n;
    });
    setHistory((h) => h.slice(0, -1));
    setChip(null);
    if (back[0]) {
      nextEnter.current = "up";
      setCurrentId(back[0].item.id);
      if (!matches(back[0].item, filter)) changeFilter("all");
    }
    say(
      `Undone – ${back.length > 1 ? `${back.length} items are` : `${back[0]?.item.title} is`} back in the queue.`,
    );
    for (const b of back) onUndo?.(b.item, b.result);
  };
  const cycleFlag = () => {
    if (!flagCount) return;
    setPeek((p) => (p === null ? 0 : p + 1 >= flagCount ? null : p + 1));
  };
  const changeFilter = (f: ReviewFilter) => {
    nextEnter.current = "fade";
    setInnerFilter(f);
    onFilterChange?.(f);
  };
  const select = (id: string) => {
    const i = list.findIndex((x) => x.id === id);
    if (i < 0 || i === index) return;
    nextEnter.current = i > index ? "down" : "up";
    setCurrentId(id);
  };

  const selectRef = useRef(select);
  selectRef.current = select;
  const pickRow = useCallback((id: string) => selectRef.current(id), []);
  const setRowEl = useCallback((id: string, el: HTMLButtonElement | null) => {
    if (el) rowEls.current.set(id, el);
    else rowEls.current.delete(id);
  }, []);

  useImperativeHandle(ref, () => ({
    approve,
    reject: (reason?: string) => (reason ? reject(reason) : openReject()),
    edit: () => edit(false),
    setDraft: (text: string, field?: string) =>
      setDraft((d) => ({ ...d, [field ? `field:${field}` : "body"]: text })),
    save,
    cancel,
    skip,
    next: () => move(1),
    previous: () => move(-1),
    undo,
    peek: (i: number | null) => setPeek(i),
    select,
  }));

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.nativeEvent.isComposing) return;
    const typing = (e.target as HTMLElement).closest(
      "textarea, input, select, [contenteditable='true']",
    );
    const mod = e.metaKey || e.ctrlKey;
    const run = (fn: () => void) => {
      e.preventDefault();
      fn();
    };
    if (mode === "edit" && mod && e.key === "Enter") return run(save);
    if (e.key === "Escape") {
      if (mode !== "view") return run(cancel);
      if (peek !== null) return run(() => setPeek(null));
      return;
    }
    if (typing || e.altKey) return;
    if (mod) {
      if (e.key.toLowerCase() === "z" && !e.shiftKey) run(undo);
      return;
    }
    if (mode === "reject") {
      const n = Number(e.key);
      if (n >= 1 && n <= reasons.length) return run(() => reject(reasons[n - 1]));
    }
    const keys: Record<string, () => void> = {
      a: approve,
      e: () => edit(),
      r: openReject,
      s: skip,
      j: () => move(1),
      arrowdown: () => move(1),
      k: () => move(-1),
      arrowup: () => move(-1),
      f: cycleFlag,
      z: undo,
      u: undo,
    };
    const fn = keys[e.key.toLowerCase()];
    if (fn) run(fn);
  };

  const tipIndex = hoverFlag ?? peek;
  const tipFlag = (() => {
    if (!current || tipIndex === null) return undefined;
    const allFlags = textsOf(current)
      .flatMap((t) => partsOf(t))
      .filter((p): p is ReviewFlag => typeof p !== "string");
    return allFlags[tipIndex];
  })();
  const tipId = `${uid}-tip`;
  useLayoutEffect(() => {
    const tip = tipRef.current;
    const stage = stageRef.current;
    const el = tipIndex !== null ? flagEls.current.get(tipIndex) : undefined;
    if (!tip || !stage || !el) return;
    const s = stage.getBoundingClientRect();
    const scale = stage.offsetWidth ? s.width / stage.offsetWidth : 1;

    const lines = el.getClientRects();
    const r = lines[0] ?? el.getBoundingClientRect();
    const rEnd = lines[lines.length - 1] ?? r;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const top = (r.top - s.top) / scale + stage.scrollTop;
    const bottom = (rEnd.bottom - s.top) / scale + stage.scrollTop;
    const center = (r.left + r.width / 2 - s.left) / scale;

    const fitsBelow = bottom + 8 + h <= stage.scrollTop + stage.clientHeight - 4;
    const above = !fitsBelow && top - h - 8 >= stage.scrollTop + 4;
    tip.style.top = `${above ? top - h - 8 : bottom + 8}px`;
    const left = Math.max(10, Math.min(center - w / 2, stage.offsetWidth - w - 10));
    tip.style.left = `${left}px`;
    tip.style.setProperty("--x", `${center - left}px`);
    tip.dataset.side = above ? "above" : "below";
  });

  const narrow = useReviewSizing({ rootRef, stageRef, curRef, ghostRef, out });

  const { text, editedText } = createReviewRenderers({
    flagEls,
    setPeek,
    setHoverFlag,
    tipIndex,
    tipId,
  });

  const detail = (it: ReviewItem, ghost?: Out) => {
    const live = !ghost;
    const counter = { n: 0 };
    const editing = live && mode === "edit";
    const edits = ghost?.draft ?? {};
    const base = ghost ? draftOf(it) : {};
    const d = ghost?.result.decision;
    const enterMode = ghost ? undefined : entered.current.mode;
    const outDelay = ghost?.delay ?? out?.delay ?? 0;

    return (
      <div
        ref={ghost ? ghostRef : curRef}
        key={ghost ? `out-${ghost.key}` : it.id}
        data-slot="review-center-detail"
        className={cn(
          "grid grid-cols-[minmax(0,1fr)] gap-4 px-6 pt-[22px] pb-6 bg-card @max-[820px]:px-5 @max-[820px]:pt-[18px] @max-[820px]:pb-5 @max-[639px]:gap-3.5 @max-[639px]:px-3.5 @max-[639px]:pt-4 @max-[639px]:pb-[18px] motion-reduce:animate-none",
          ghost
            ? "absolute inset-x-0 top-0 z-2 min-h-full pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-top-2 motion-safe:duration-[240ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
            : "relative",
          !ghost &&
            enterMode === "first" &&
            "[&>*]:motion-safe:animate-in [&>*]:motion-safe:fade-in-0 [&>*]:motion-safe:slide-in-from-bottom-2 [&>*]:motion-safe:duration-[420ms] [&>*]:motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] [&>*]:motion-safe:fill-mode-both [&>*]:motion-reduce:animate-none",
          !ghost &&
            enterMode === "decide" &&
            "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[320ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
          !ghost &&
            enterMode === "down" &&
            "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[280ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
          !ghost &&
            enterMode === "up" &&
            "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:duration-[280ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
          !ghost && enterMode === "fade" && "motion-safe:animate-[fade-in_240ms_ease_backwards]",
        )}
        data-ghost={ghost ? "" : undefined}
        data-decision={d}
        data-enter={enterMode}
        aria-hidden={ghost ? true : undefined}
        style={
          ghost
            ? { animationDelay: `${outDelay}ms` }
            : enterMode === "decide"
              ? { animationDelay: `${outDelay + 90}ms` }
              : undefined
        }
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {avatarOf(it, true)}
          <div className="grid flex-1 gap-0 min-w-0">
            <span className="flex items-center gap-2 min-w-0">
              <span
                className="min-w-0 truncate text-[13px] font-medium leading-5 text-foreground"
                dir="auto"
                title={it.agent}
              >
                {it.agent}
              </span>
              {it.risk !== "low" && (
                <span
                  className={cn(
                    "inline-flex flex-none items-center h-5 px-[7px] rounded-[5px] text-[12px] font-medium leading-4 whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
                    RISK_PILL_CLASS[it.risk],
                  )}
                  data-risk={it.risk}
                >
                  {RISK[it.risk].label}
                </span>
              )}
            </span>
            {it.model && (
              <span
                className="truncate text-[12px] leading-4 text-muted-foreground"
                title={it.model}
              >
                {it.model}
              </span>
            )}
          </div>
        </div>
        <div className="grid gap-1">
          <h3
            className="m-0 text-start text-[15px] font-medium leading-6 text-foreground text-balance [overflow-wrap:anywhere]"
            dir="auto"
          >
            {it.title}
          </h3>
        </div>
        {it.reasoning && (
          <p
            className="m-0 -mt-1.5 text-start text-[13px] leading-5 text-muted-foreground text-pretty [overflow-wrap:anywhere]"
            dir="auto"
          >
            <b className="font-medium text-foreground/80">Why </b>
            {it.reasoning}
          </p>
        )}
        <section
          data-slot="review-center-proposal"
          className="grid gap-4 min-w-0 pt-0.5"
          data-editing={editing ? "" : undefined}
          aria-label={`Proposal: ${it.type}`}
        >
          {!!it.fields?.length && (
            <dl className="m-0 flex flex-wrap gap-x-9 gap-y-3 p-0">
              {it.fields.map((f, fi) => {
                const k = `field:${f.label}`;
                return (
                  <div key={`${f.label}-${fi}`} className="grid gap-px min-w-0 max-w-full">
                    <dt className="text-[12px] leading-4 text-muted-foreground">{f.label}</dt>
                    <dd
                      className="m-0 min-w-0 truncate text-[13px] font-medium leading-[22px] text-foreground tabular-nums"
                      dir="auto"
                      title={editing ? undefined : plain(f.value)}
                    >
                      {editing ? (
                        <input
                          data-slot="review-center-input"
                          className="w-full min-w-[120px] h-6 -mx-1.5 px-1.5 py-0 rounded-[5px] border-0 bg-muted/50 shadow-[inset_0_0_0_1px_var(--border)] font-[inherit] font-medium text-foreground outline-none focus:shadow-[inset_0_0_0_1px_var(--info)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [-webkit-tap-highlight-color:transparent]"
                          value={draft[k] ?? ""}
                          aria-label={f.label}
                          onChange={(e) => setDraft((x) => ({ ...x, [k]: e.target.value }))}
                        />
                      ) : ghost && edits[k] !== undefined && edits[k] !== base[k] ? (
                        editedText(base[k], edits[k])
                      ) : (
                        text(f.value, live, counter)
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          )}
          {it.body !== undefined && (
            <div className="grid gap-1.5 min-w-0" data-format={it.format}>
              {it.bodyLabel && (
                <span className="text-[12px] leading-4 text-muted-foreground">{it.bodyLabel}</span>
              )}
              {editing ? (
                <div className="grid -mx-2 -my-1.5 rounded-md shadow-[inset_0_0_0_1px_var(--info),0_0_0_3px_color-mix(in_srgb,var(--info)_14%,transparent)]">
                  <div
                    className={cn(
                      "col-start-1 row-start-1 px-2 py-1.5 text-transparent whitespace-pre-wrap [overflow-wrap:anywhere]",
                      it.format === "code"
                        ? "font-mono text-[12px] leading-5 tracking-normal"
                        : "text-[13px] leading-[22px]",
                    )}
                    aria-hidden="true"
                  >
                    {editedText(plain(it.body), draft.body ?? "", true)}
                    {"\u200b"}
                  </div>
                  <textarea
                    ref={editorRef}
                    data-slot="review-center-editor"
                    className={cn(
                      "col-start-1 row-start-1 w-full h-full overflow-hidden resize-none border-0 bg-transparent px-2 py-1.5 text-foreground caret-info outline-none focus-visible:outline-none whitespace-pre-wrap [overflow-wrap:anywhere] [-webkit-tap-highlight-color:transparent]",
                      it.format === "code"
                        ? "font-mono text-[12px] leading-5 tracking-normal"
                        : "font-[inherit] text-[13px] leading-[22px]",
                    )}
                    value={draft.body ?? ""}
                    aria-label={it.bodyLabel ?? "Proposal"}
                    spellCheck={false}
                    onChange={(e) => setDraft((x) => ({ ...x, body: e.target.value }))}
                  />
                </div>
              ) : it.format === "code" &&
                !(ghost && edits.body !== undefined && edits.body !== base.body) ? (
                <div className="overflow-hidden rounded-lg border border-border/70 bg-card shadow-xs">
                  <div className="overflow-x-auto border-t border-border/70 pt-2 pb-0.5 font-mono text-[13px] font-normal leading-5 tracking-normal whitespace-pre [scrollbar-width:thin]">
                    {text(it.body, live, counter, "code")}
                  </div>
                </div>
              ) : (
                <p
                  className="m-0 border-s border-border ps-3.5 text-[13px] leading-[22px] text-foreground whitespace-pre-wrap [overflow-wrap:anywhere] text-pretty"
                  dir="auto"
                >
                  {ghost && edits.body !== undefined && edits.body !== base.body
                    ? editedText(base.body, edits.body)
                    : text(it.body, live, counter)}
                </p>
              )}
            </div>
          )}
          {!!it.files?.length && (
            <div className="overflow-hidden rounded-lg border border-border/70 bg-card shadow-xs">
              {it.files.map((f, fi) => (
                <div key={`${f.path}-${fi}`} className={cn(fi > 0 && "border-t border-border/70")}>
                  <div className="flex items-center gap-2 min-w-0 h-9 ps-[15.6px] pe-3 text-[13px] leading-5">
                    <span className="flex-1 min-w-0 truncate text-foreground" title={f.path}>
                      {f.path.includes("/") && (
                        <span className="text-muted-foreground">
                          {f.path.slice(0, f.path.lastIndexOf("/") + 1)}
                        </span>
                      )}
                      {f.path.slice(f.path.lastIndexOf("/") + 1)}
                    </span>
                    {f.added !== undefined && (
                      <span className="flex-none text-[12px] text-success tabular-nums">
                        +{fmt.format(f.added)}
                      </span>
                    )}
                    {f.removed !== undefined && (
                      <span className="flex-none text-[12px] text-destructive tabular-nums">
                        −{fmt.format(f.removed)}
                      </span>
                    )}
                  </div>
                  {f.diff !== undefined && (
                    <div className="overflow-x-auto border-t border-border/70 pt-2 pb-0.5 font-mono text-[13px] font-normal leading-5 tracking-normal whitespace-pre [scrollbar-width:thin]">
                      {text(f.diff, live, counter, "code", f.start ?? 1)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {!!it.steps?.length && (
            <ol className="m-0 grid gap-3 p-0 list-none">
              {it.steps.map((st, i) => {
                const flagged = flagsIn(st.title) + flagsIn(st.detail) > 0;
                return (
                  <li
                    key={i}
                    className="grid grid-cols-[22px_minmax(0,1fr)] gap-x-3"
                    data-flagged={flagged ? "" : undefined}
                  >
                    <span
                      className={cn(
                        "grid place-items-center size-[22px] rounded-full text-[11.5px] font-medium tabular-nums",
                        flagged
                          ? "bg-warning-soft text-warning shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--warning)_50%,transparent)]"
                          : "text-muted-foreground shadow-[inset_0_0_0_0.5px_var(--input)]",
                      )}
                      aria-hidden="true"
                    >
                      {i + 1}
                    </span>
                    <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0 pt-px">
                      <span
                        className="text-[13px] leading-5 text-foreground [overflow-wrap:anywhere]"
                        dir="auto"
                      >
                        {text(st.title, live, counter)}
                      </span>
                      {st.tool && (
                        <span
                          className="inline-flex items-center gap-[5px] min-w-0 max-w-full text-[12px] leading-5 text-muted-foreground whitespace-nowrap"
                          title={st.tool}
                        >
                          {st.icon && (
                            <span className="grid flex-none place-items-center size-3.5 text-muted-foreground [&>svg]:block [&>svg]:size-3 [&>svg]:flex-none">
                              {st.icon}
                            </span>
                          )}
                          <span className="min-w-0 truncate">{st.tool}</span>
                        </span>
                      )}
                      {st.detail !== undefined && (
                        <span
                          className="w-full text-[12.5px] leading-[19px] text-muted-foreground whitespace-pre-line [overflow-wrap:anywhere]"
                          dir="auto"
                        >
                          {text(st.detail, live, counter)}
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
        {!!it.sources?.length && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
            <ul
              className="m-0 flex flex-wrap gap-x-3.5 gap-y-1 min-w-0 p-0 list-none @max-[420px]:w-full"
              aria-label="Sources"
            >
              {it.sources.map((s, si) => {
                const inner = (
                  <>
                    <span className="grid flex-none place-items-center size-3.5 text-muted-foreground [&>svg]:block [&>svg]:size-3 [&>svg]:flex-none">
                      {s.icon ?? <LinkGlyph />}
                    </span>
                    <span className="min-w-0 truncate" dir="auto">
                      {s.label}
                    </span>
                  </>
                );
                return (
                  <li key={`${s.label}-${si}`} className="min-w-0 max-w-full" title={s.label}>
                    {s.href && live ? (
                      <a
                        className="inline-flex items-center gap-1.5 max-w-full text-[12px] leading-5 text-muted-foreground whitespace-nowrap no-underline transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none"
                        href={s.href}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {inner}
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 max-w-full text-[12px] leading-5 text-muted-foreground whitespace-nowrap">
                        {inner}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    );
  };

  const btn = (
    name: string,
    label: string,
    icon: ReactNode,
    key: string,
    onClick: () => void,
    opts: { primary?: boolean; disabled?: boolean; danger?: boolean } = {},
  ) => {
    const isPressed = pressed === name;
    return (
      <button
        type="button"
        data-slot={`review-center-btn-${name}`}
        className={cn(
          "inline-flex items-center gap-1.5 h-7 ps-1.5 pe-1.5 rounded-sm border text-[13px] font-medium whitespace-nowrap cursor-pointer transition-[transform,box-shadow,background-color,color,opacity,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-45 disabled:cursor-default motion-reduce:transition-none @max-[740px]:pe-2.5 [@media(pointer:coarse)]:pe-2.5 [@media(pointer:coarse)]:min-h-8 @max-[639px]:flex-1 @max-[639px]:justify-center @max-[639px]:px-2 @max-[420px]:[&>svg]:hidden [-webkit-tap-highlight-color:transparent] forced-colors:border-[ButtonText]",
          isPressed && "scale-[0.97] motion-reduce:scale-100",
          isPressed
            ? opts.danger
              ? "border-destructive/40 bg-destructive-soft text-destructive shadow-none [&>svg]:text-current"
              : opts.primary
                ? "border-success/40 bg-success-soft text-success shadow-none [&>svg]:text-current"
                : "border-border bg-muted text-foreground shadow-none [&>svg]:text-current"
            : opts.primary
              ? "border-transparent bg-primary text-primary-foreground shadow-xs hover:enabled:bg-primary/90 [&>svg]:text-current"
              : "border-border/70 bg-card text-foreground shadow-xs hover:enabled:border-input/80 hover:enabled:shadow-sm dark:bg-muted/60 dark:hover:enabled:bg-muted [&>svg]:text-muted-foreground",
        )}
        data-primary={opts.primary ? "" : undefined}
        data-danger={opts.danger ? "" : undefined}
        data-pressed={isPressed ? "" : undefined}
        data-tone={opts.danger ? "rejected" : opts.primary ? "approved" : undefined}
        disabled={opts.disabled}
        aria-keyshortcuts={key.length === 1 ? key.toUpperCase() : undefined}
        onClick={onClick}
      >
        {icon}
        <span className="me-0.5">{label}</span>
        <kbd
          className={cn(
            KBD_CLASS,
            "@max-[740px]:hidden [@media(pointer:coarse)]:hidden",
            opts.primary && !isPressed && "bg-primary-foreground/18 text-primary-foreground/80",
          )}
        >
          {key}
        </kbd>
      </button>
    );
  };

  const shownTip = !!tipFlag && mode !== "edit";
  const filters: { id: ReviewFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "high", label: "High risk" },
    { id: "unsure", label: "Unsure" },
  ];
  const filterTabs = (
    <div className="flex flex-1 gap-1 min-w-0" role="group" aria-label="Filter the queue">
      {filters.map((f) => {
        const active = filter === f.id;
        return (
          <button
            key={f.id}
            type="button"
            data-slot="review-center-filter"
            className={cn(
              "inline-flex items-center gap-[5px] px-2.5 py-1 rounded-sm border text-[12px] font-medium leading-4 whitespace-nowrap cursor-pointer transition-[background-color,color,box-shadow,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[420px]:gap-1 [-webkit-tap-highlight-color:transparent] forced-colors:border-[ButtonText]",
              active
                ? "border-border/70 bg-card text-foreground shadow-xs"
                : "border-transparent bg-transparent text-muted-foreground hover:text-foreground",
            )}
            aria-pressed={active}
            onClick={() => changeFilter(f.id)}
          >
            {f.label}
            <span className={cn("text-[11.5px] tabular-nums", "text-muted-foreground")}>
              {fmt.format(counts[f.id])}
            </span>
          </button>
        );
      })}
    </div>
  );
  const progress = total ? done / total : 0;
  const empty = !current;
  const oldestSla = oldest ? slaOf(oldest) : undefined;

  return (
    <div
      ref={rootRef}
      data-slot="review-center"
      className={cn(
        "@container relative box-border w-full rounded-panel border border-border/70 bg-card shadow-card outline-none font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased forced-colors:border-[CanvasText]",
        className,
      )}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onMouseDown={(e) => {
        if (!(e.target as HTMLElement).closest("button, a, input, textarea, mark"))
          schedule.frame(() => rootRef.current?.focus({ preventScroll: true }));
      }}
    >
      <header
        data-slot="review-center-head"
        className="relative flex flex-wrap items-center gap-x-3 gap-y-2 min-w-0 min-h-12 border-b border-border/70 py-2.5 ps-4 pe-3 @max-[639px]:ps-3.5 @max-[639px]:pe-2.5"
      >
        <span className="grid flex-none place-items-center w-4 -me-1 text-info">
          <Badge />
        </span>
        <span
          className="flex-[0_1_auto] min-w-0 truncate font-medium text-foreground"
          title={title}
        >
          {title}
        </span>
        <span className="flex flex-none items-center gap-2 text-[12px] leading-4 text-muted-foreground whitespace-nowrap @max-[639px]:order-5 @max-[639px]:w-full @max-[639px]:pe-1">
          <span
            className="relative w-20 h-1.5 overflow-hidden rounded-[3px] bg-foreground/5 dark:bg-foreground/8 @max-[639px]:flex-1"
            data-live={pending.length ? "" : undefined}
            aria-hidden="true"
          >
            <span
              className={cn(
                "absolute inset-y-0 start-0 overflow-hidden rounded-[3px] bg-info/15 shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--info)_35%,transparent)] transition-[width] duration-700 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                "after:content-[''] after:absolute after:top-0 after:end-0 after:bottom-0 after:w-[min(18px,100%)] after:bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--info)_70%,transparent))] after:opacity-55 motion-safe:after:animate-[fade-half_1100ms_ease-in-out_infinite_alternate] motion-reduce:after:animate-none",
                pending.length > 0 &&
                  "before:content-[''] before:absolute before:inset-0 before:[background:linear-gradient(90deg,transparent,var(--card),transparent)_-60px_0/60px_100%_no-repeat] before:opacity-70 motion-safe:before:animate-[shimmer-glint_1800ms_linear_infinite] motion-reduce:before:animate-none",
              )}
              style={{ width: `${progress * 100}%` }}
            />
          </span>
          <span className="tabular-nums">
            <b
              key={done}
              className="inline-block font-medium text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none"
            >
              {fmt.format(done)}
            </b>{" "}
            of {fmt.format(total)} reviewed
          </span>
        </span>
        {oldest && (
          <span className="flex-none -ms-1 text-[12px] leading-4 text-muted-foreground whitespace-nowrap before:content-['·'] before:me-2 before:text-muted-foreground/50 @max-[639px]:ms-auto @max-[639px]:pe-1 @max-[639px]:before:content-none">
            oldest{" "}
            <b
              className={cn(
                "font-medium tabular-nums",
                oldestSla === "over"
                  ? "text-destructive"
                  : oldestSla === "near"
                    ? "text-warning"
                    : "text-foreground/80",
              )}
              data-sla={oldestSla}
            >
              {waited(now - toMs(oldest.createdAt))}
            </b>
          </span>
        )}
        {chip && (
          <div
            data-slot="review-center-undo"
            className="flex flex-[0_1_auto] items-center gap-0.5 min-w-0 h-7 ms-auto ps-1 rounded-sm bg-card motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-right-2 [&:dir(rtl)]:motion-safe:slide-in-from-left-2 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none @max-[639px]:absolute @max-[639px]:top-auto @max-[639px]:end-2.5 @max-[639px]:bottom-2 @max-[639px]:z-2 @max-[639px]:max-w-[calc(100%-20px)]"
            key={chip.key}
            data-decision={chip.decision}
          >
            <span className="inline-flex items-center gap-[5px] min-w-0 truncate text-[12px] text-muted-foreground">
              {chip.decision === "rejected" ? (
                <Cross className="size-3.5 text-destructive" />
              ) : (
                <Tick className="size-3.5 text-success" />
              )}
              {chip.text}
            </span>
            <button
              type="button"
              data-slot="review-center-undo-btn"
              className={cn(
                "inline-flex flex-none items-center gap-[5px] h-6 ms-1 ps-1.5 pe-1 rounded-[5px] border border-transparent bg-transparent text-[12px] font-medium text-foreground cursor-pointer transition-[background-color,transform,box-shadow,border-color] duration-150 hover:border-border/70 hover:bg-card hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
                pressed === "undo" && "scale-[0.97] motion-reduce:scale-100",
              )}
              data-pressed={pressed === "undo" ? "" : undefined}
              onClick={undo}
              aria-keyshortcuts="Z"
            >
              <UndoGlyph />
              Undo
              <kbd className={cn(KBD_CLASS, "@max-[420px]:hidden [@media(pointer:coarse)]:hidden")}>
                Z
              </kbd>
            </button>
          </div>
        )}
      </header>

      <div
        data-slot="review-center-body"
        className="relative grid grid-cols-[296px_minmax(0,1fr)] h-[552px] overflow-hidden rounded-b-panel @max-[820px]:grid-cols-[268px_minmax(0,1fr)] @max-[639px]:flex @max-[639px]:flex-col @max-[639px]:h-auto"
        data-narrow={narrow ? "" : undefined}
      >
        <div
          data-slot="review-center-queue"
          className="flex flex-col min-w-0 min-h-0 border-e border-border/70 bg-muted/30 @max-[639px]:border-e-0 @max-[639px]:border-b"
        >
          <div className="flex flex-none items-center border-b border-border/70 bg-card p-2">
            {filterTabs}
          </div>
          <ul
            ref={listRef}
            data-slot="review-center-list"
            className="relative m-0 flex-1 min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain p-2 list-none [scrollbar-width:thin] @max-[639px]:flex-none @max-[639px]:h-[190px]"
            aria-label="Queue"
          >
            {rows.map(({ item: it, ghost }) => (
              <QueueRow
                key={ghost ? `${it.id}~out` : it.id}
                it={it}
                ghost={ghost}
                current={!ghost && current?.id === it.id}
                focusable={!ghost && (current?.id === it.id || (!current && it === list[0]))}
                enter={ghost ? undefined : enterOf.current.get(it.id)}
                wait={waited(now - toMs(it.createdAt))}
                sla={slaOf(it)}
                skipped={!!skipped[it.id]}
                onPick={pickRow}
                setEl={setRowEl}
              />
            ))}
            {!rows.length && (
              <li className="grid place-items-center h-[120px] list-none text-[12px] text-muted-foreground motion-safe:animate-[fade-in_300ms_ease_300ms_backwards] motion-reduce:animate-none">
                {pending.length ? "Nothing matches this filter" : "Nothing waiting"}
              </li>
            )}
          </ul>
        </div>

        <div className="relative flex flex-col min-w-0 min-h-0">
          <div
            ref={stageRef}
            data-slot="review-center-stage"
            className="relative flex-1 min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:thin] transition-[height] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none @max-[639px]:flex-none @max-[639px]:overflow-hidden"
          >
            {out && detail(out.item, out)}
            {current ? (
              detail(current)
            ) : (
              <div
                ref={curRef}
                data-slot="review-center-empty"
                className="grid place-content-center justify-items-center gap-0.5 min-h-full px-6 py-12 text-center motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none @max-[639px]:min-h-[220px] @max-[639px]:px-5 @max-[639px]:py-9"
                data-after={out ? "" : undefined}
                style={{ animationDelay: `${(out ? out.delay : 0) + 120}ms` }}
              >
                <span className="grid place-items-center size-10 mb-2.5 rounded-lg border border-border/70 bg-card text-success shadow-[var(--shadow-xs),0_0_0_4px_var(--success-soft)]">
                  <Badge size={22} />
                </span>
                <b className="text-[15px] font-medium leading-6 text-foreground">
                  {pending.length ? "Nothing matches this filter" : "All caught up"}
                </b>
                <span className="max-w-[280px] text-[13px] leading-5 text-muted-foreground text-balance">
                  {pending.length
                    ? `${fmt.format(pending.length)} more in the queue under All`
                    : `${fmt.format(done)} of ${fmt.format(total)} reviewed – new items from your agents show up here`}
                </span>
              </div>
            )}
            {shownTip && tipFlag && (
              <div
                ref={tipRef}
                id={tipId}
                role="tooltip"
                data-slot="review-center-tip"
                className="pointer-events-none absolute top-0 left-0 z-[6] grid gap-0.5 w-[min(300px,calc(100%-20px))] rounded-lg border border-border/80 bg-popover px-3 py-2.5 shadow-float [transform-origin:var(--x,50%)_bottom] data-[side=below]:[transform-origin:var(--x,50%)_top] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none forced-colors:border-[CanvasText]"
                key={tipIndex}
              >
                <span className="inline-flex items-center gap-1.5 text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-warning">
                  <Alert />
                  Agent&apos;s note
                </span>
                <p className="m-0 text-[13px] leading-5 text-foreground text-pretty [overflow-wrap:anywhere]">
                  {tipFlag.note}
                </p>
                {tipFlag.source && (
                  <span className="mt-1 justify-self-start rounded-[5px] bg-muted px-1.5 text-[12px] leading-5 text-foreground/80 [overflow-wrap:anywhere]">
                    {tipFlag.source}
                  </span>
                )}
              </div>
            )}
          </div>

          <div
            data-slot="review-center-actions"
            className="relative flex flex-none items-center gap-3 min-h-[52px] border-t border-border/70 bg-card px-4 py-3 @max-[639px]:flex-wrap @max-[639px]:px-3 @max-[639px]:pt-2.5 @max-[639px]:pb-3"
            data-mode={mode}
          >
            {mode === "view" && (
              <div
                className="flex flex-wrap items-center gap-2 min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none @max-[639px]:flex-1 @max-[639px]:flex-nowrap"
                key="view"
              >
                {btn("approve", "Approve", <Tick />, "A", approve, {
                  primary: true,
                  disabled: empty,
                })}
                {btn("edit", "Edit", <Pencil />, "E", () => edit(), {
                  disabled: empty || (!current?.body && !current?.fields?.length),
                })}
                {btn("reject", "Reject", <Cross />, "R", openReject, {
                  disabled: empty,
                  danger: true,
                })}
                {btn("skip", "Skip", <Next />, "S", skip, {
                  disabled: list.length < 2,
                })}
              </div>
            )}
            {mode === "reject" && (
              <div
                className="flex flex-wrap items-center gap-2 min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none @max-[639px]:flex-1 @max-[639px]:flex-wrap"
                key="reject"
                role="group"
                aria-label="Why reject it?"
              >
                <span className="me-0.5 text-[13px] font-medium text-foreground @max-[639px]:w-full">
                  Why?
                </span>
                {reasons.map((r, i) => {
                  const isPressed = pressed === `reason:${r}`;
                  return (
                    <button
                      key={r}
                      type="button"
                      data-slot="review-center-reason"
                      className={cn(
                        "inline-flex items-center gap-1.5 h-7 ps-1.5 pe-2.5 rounded-sm border text-[13px] font-medium whitespace-nowrap cursor-pointer transition-[transform,box-shadow,background-color,color,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:min-h-8 @max-[639px]:flex-[1_1_40%] @max-[639px]:justify-center [-webkit-tap-highlight-color:transparent] forced-colors:border-[ButtonText]",
                        isPressed
                          ? "scale-[0.97] border-destructive/40 bg-destructive-soft text-destructive shadow-none motion-reduce:scale-100"
                          : "border-border/70 bg-card text-foreground shadow-xs hover:border-destructive/40 dark:bg-muted/60",
                      )}
                      data-pressed={isPressed ? "" : undefined}
                      onClick={() => reject(r)}
                      aria-keyshortcuts={String(i + 1)}
                    >
                      <kbd className={cn(KBD_CLASS, "[@media(pointer:coarse)]:hidden")}>
                        {i + 1}
                      </kbd>
                      {r}
                    </button>
                  );
                })}
                <button
                  type="button"
                  data-slot="review-center-cancel"
                  className="h-7 px-2 rounded-sm border-0 bg-transparent text-[12px] text-muted-foreground cursor-pointer transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:min-h-8 [-webkit-tap-highlight-color:transparent]"
                  onClick={cancel}
                  aria-label="Cancel"
                >
                  Esc
                </button>
              </div>
            )}
            {mode === "edit" && (
              <div
                className="flex flex-wrap items-center gap-2 min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none @max-[639px]:flex-1 @max-[639px]:flex-nowrap"
                key="edit"
              >
                {btn("save", "Approve with edits", <Tick />, "⌘↵", save, {
                  primary: true,
                })}
                {btn("cancel", "Cancel", <Cross />, "Esc", cancel)}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {said}
      </div>
    </div>
  );
}

function buildReviewList({
  items,
  reviewed,
  totalProp,
  lowConfidence,
  order,
  filter,
  decided,
}: {
  items: ReviewItem[];
  reviewed: number;
  totalProp: number | undefined;
  lowConfidence: number;
  order: "risk" | "oldest" | "given";
  filter: ReviewFilter;
  decided: Record<string, Done>;
}) {
  const sorted =
    order === "given"
      ? items
      : [...items].sort(
          (a, b) =>
            (order === "risk" ? RISK[a.risk].rank - RISK[b.risk].rank : 0) ||
            toMs(a.createdAt) - toMs(b.createdAt),
        );
  const pending = sorted.filter((i) => !decided[i.id]);
  const matches = (i: ReviewItem, f: ReviewFilter) =>
    f === "all" || (f === "high" ? i.risk === "high" : i.confidence < lowConfidence);
  const list = pending.filter((i) => matches(i, filter));
  const ids = new Set(list.map((i) => i.id));
  const counts: Record<ReviewFilter, number> = {
    all: pending.length,
    high: pending.filter((i) => matches(i, "high")).length,
    unsure: pending.filter((i) => matches(i, "unsure")).length,
  };
  const done = reviewed + Object.keys(decided).length;
  const total = Math.max(totalProp ?? done + pending.length, done);
  const oldest = pending.reduce<ReviewItem | undefined>(
    (o, i) => (!o || toMs(i.createdAt) < toMs(o.createdAt) ? i : o),
    undefined,
  );
  return { pending, matches, list, ids, counts, done, total, oldest };
}

function useReviewRows({
  items,
  later,
  decided,
  list,
  ids,
}: {
  items: ReviewItem[];
  later: (fn: () => void, ms: number) => void;
  decided: Record<string, Done>;
  list: ReviewItem[];
  ids: Set<string>;
}) {
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const prevList = useRef<ReviewItem[]>([]);
  useLayoutEffect(() => {
    const prev = prevList.current;
    prevList.current = list;
    const gone = prev.map((item, i) => ({ item, i })).filter((g) => !ids.has(g.item.id));
    if (!gone.length || reduced()) return;
    const key = performance.now();
    const add: Ghost[] = gone.map((g) => ({
      item: g.item,
      index: g.i,
      result: decided[g.item.id]?.result,
      delay: decided[g.item.id]?.delay ?? 0,
      key,
    }));
    setGhosts((gs) => [...gs.filter((x) => !add.some((a) => a.item.id === x.item.id)), ...add]);
    const longest = Math.max(...add.map((a) => a.delay + (a.result ? STAMP : 0) + EXIT));
    later(() => setGhosts((gs) => gs.filter((x) => x.key !== key)), longest + 80);
  });
  const rows: { item: ReviewItem; ghost?: Ghost }[] = list.map((item) => ({ item }));
  for (const g of [...ghosts].filter((x) => !ids.has(x.item.id)).sort((a, b) => a.index - b.index))
    rows.splice(Math.min(g.index, rows.length), 0, { item: g.item, ghost: g });

  const seen = useRef(new Set<string>());
  const mounted = useRef(false);
  const enterOf = useRef(new Map<string, { kind: "first" | "new" | "in"; delay: number }>());
  let fresh = 0;
  for (const it of list) {
    if (enterOf.current.has(it.id)) continue;
    const kind = !mounted.current ? "first" : seen.current.has(it.id) ? "in" : "new";
    enterOf.current.set(it.id, {
      kind,
      delay: Math.min(420, kind === "first" ? 80 + fresh++ * 50 : fresh++ * 30),
    });
  }
  useLayoutEffect(() => {
    mounted.current = true;
    for (const it of items) seen.current.add(it.id);
    for (const id of [...enterOf.current.keys()]) if (!ids.has(id)) enterOf.current.delete(id);
  });
  return { rows, enterOf };
}

function useReviewSizing({
  rootRef,
  stageRef,
  curRef,
  ghostRef,
  out,
}: {
  rootRef: React.RefObject<HTMLDivElement | null>;
  stageRef: React.RefObject<HTMLDivElement | null>;
  curRef: React.RefObject<HTMLDivElement | null>;
  ghostRef: React.RefObject<HTMLDivElement | null>;
  out: Out | null;
}) {
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (!narrow) {
      stage.style.height = "";
      return;
    }

    const fit = () => {
      const c = curRef.current?.offsetHeight ?? 0;
      const hold = out && performance.now() - out.key < out.delay + STAMP;
      const g = hold ? (ghostRef.current?.offsetHeight ?? 0) : 0;
      stage.style.height = `${Math.max(c, g)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (curRef.current) ro.observe(curRef.current);
    const t = out
      ? window.setTimeout(fit, Math.max(0, out.key + out.delay + STAMP - performance.now()) + 10)
      : 0;
    return () => {
      ro.disconnect();
      window.clearTimeout(t);
    };
  });
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const ro = new ResizeObserver(() => setNarrow(root.clientWidth - 8 < 640));
    ro.observe(root);
    return () => ro.disconnect();
  }, []);
  return narrow;
}

function createReviewRenderers({
  flagEls,
  setPeek,
  setHoverFlag,
  tipIndex,
  tipId,
}: {
  flagEls: React.RefObject<Map<number, HTMLElement>>;
  setPeek: React.Dispatch<React.SetStateAction<number | null>>;
  setHoverFlag: React.Dispatch<React.SetStateAction<number | null>>;
  tipIndex: number | null;
  tipId: string;
}) {
  const text = (
    t: ReviewText | undefined,
    live: boolean,
    counter: { n: number },
    format?: "text" | "code",
    start = 1,
  ) => {
    const parts = partsOf(t);
    const flag = (p: ReviewFlag, k: number, inCode = false) => {
      const i = counter.n++;
      const on = live && tipIndex === i;
      return (
        <mark
          key={k}
          ref={
            live
              ? (el) => {
                  if (el) flagEls.current.set(i, el);
                  else flagEls.current.delete(i);
                }
              : undefined
          }
          data-slot="review-center-flag"
          className={cn(
            "rounded-[3px] text-warning cursor-help [box-decoration-break:clone] [-webkit-box-decoration-break:clone] transition-[background-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [&_[data-tok]]:!text-inherit",
            inCode ? "p-px m-0" : "px-0.5 py-px -mx-px",
            on
              ? "bg-warning/25 shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--warning)_55%,transparent)]"
              : "bg-warning-soft shadow-[inset_0_-1px_0_color-mix(in_srgb,var(--warning)_55%,transparent)] hover:bg-warning/25 hover:shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--warning)_55%,transparent)]",
          )}
          data-on={on ? "" : undefined}
          tabIndex={live ? 0 : -1}
          aria-describedby={on ? tipId : undefined}
          aria-label={`${p.text} – the agent is unsure`}
          onMouseEnter={live ? () => setHoverFlag(i) : undefined}
          onMouseLeave={live ? () => setHoverFlag((h) => (h === i ? null : h)) : undefined}
          onFocus={live ? () => setPeek(i) : undefined}
          onBlur={live ? () => setPeek((p2) => (p2 === i ? null : p2)) : undefined}
        >
          {p.text}
        </mark>
      );
    };
    const inline = (ps: (string | ReviewFlag)[], code = false) =>
      ps.map((p, k) =>
        typeof p === "string" ? <span key={k}>{code ? tint(p) : p}</span> : flag(p, k, code),
      );
    if (format !== "code") return inline(parts);

    let o = start;
    let n = start;
    return linesOf(parts).map((line, k) => {
      const first = line[0];
      const lead = typeof first === "string" ? first : "";
      if (lead.startsWith("@@")) {
        const m = /-(\d+)(?:,\d+)? \+(\d+)/.exec(lead);
        if (m) {
          o = Number(m[1]);
          n = Number(m[2]);
        }
        return (
          <span key={k} className="block ps-[calc(2ch+31.2px)] pe-[7.8px] text-muted-foreground">
            {lead}
          </span>
        );
      }
      const sign = lead.startsWith("+") ? "add" : lead.startsWith("-") ? "del" : "ctx";
      const rest = typeof first === "string" ? [first.slice(1), ...line.slice(1)] : line;

      const no = sign === "add" ? n++ : sign === "del" ? o++ : (o++, n++);
      return (
        <span
          key={k}
          className={cn(
            "flex min-w-max text-foreground",
            sign === "add" && "bg-success/8 dark:bg-success/10",
            sign === "del" && "bg-destructive/6 dark:bg-destructive/10",
          )}
          data-diff={sign}
        >
          <span className="relative flex-none min-w-[calc(2ch+23.4px)] ps-[15.6px] pe-[7.8px] text-right text-muted-foreground tabular-nums select-none">
            {sign !== "ctx" && (
              <span
                className={cn(
                  "absolute left-1 text-[11px]",
                  sign === "add" ? "text-success" : "text-destructive",
                )}
              >
                {sign === "add" ? "+" : "−"}
              </span>
            )}
            {no}
          </span>
          <span className="px-[7.8px]">{rest.length ? inline(rest, true) : "\u200b"}</span>
        </span>
      );
    });
  };

  const editedText = (before: string, after: string, inMirror = false) => {
    const [a, b, c] = changed(before, after);
    return (
      <>
        {a}
        {b && (
          <ins
            className={cn(
              "rounded-[3px] bg-success-soft no-underline [box-decoration-break:clone] [-webkit-box-decoration-break:clone]",
              inMirror
                ? "p-0 m-0 text-transparent shadow-[0_0_0_2px_var(--success-soft)]"
                : "px-0.5 py-px -mx-px text-success",
            )}
          >
            {b}
          </ins>
        )}
        {c}
      </>
    );
  };
  return { text, editedText };
}
