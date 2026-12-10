"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getActiveElement } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type DecisionKind = "decision" | "pick" | "approval";

export type DecisionBlock = {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  tone?: "ink" | "mid" | "soft";
};
export type DecisionOption = {
  id: string;
  title: string;
  summary?: string;
  recommended?: boolean;
  preview?: ReactNode;
  blocks?: DecisionBlock[];
};
export type Decision = {
  id: string;
  question: string;
  task?: string;
  kind?: DecisionKind;
  options?: DecisionOption[];
  facts?: { label: string; value: string }[];
};

export type DecisionAnswer = { option?: string; text?: string } | "approve" | "decline";

export type DecisionCardLabels = {
  needsYou: string;
  later: string;
  show: string;
  recommended: string;
  approve: string;
  decline: string;
  own: string;
  send: string;
  answered: string;
  previous: string;
  next: string;
  allDone: string;
  waiting: (n: number) => string;
  of: (i: number, n: number) => string;
};

export type DecisionCardProps = {
  decisions: Decision[];
  onDecide?: (id: string, answer: DecisionAnswer) => void;
  onLater?: (id: string) => void;
  defaultFolded?: boolean;
  reveal?: number;
  labels?: Partial<DecisionCardLabels>;
  className?: string;
};

const LABELS: DecisionCardLabels = {
  needsYou: "Needs you",
  later: "Later",
  show: "Show",
  recommended: "Recommended",
  approve: "Approve",
  decline: "Decline",
  own: "Something else…",
  send: "Send",
  answered: "Answered",
  previous: "Previous decision",
  next: "Next decision",
  allDone: "Nothing else waits",
  waiting: (n) =>
    n === 1 ? "1 decision waiting" : `${n.toLocaleString("en-US")} decisions waiting`,
  of: (i, n) => `${i} of ${n}`,
};

type Row = {
  id: string;
  title: string;
  summary?: string;
  recommended?: boolean;
  preview?: ReactNode;
  blocks?: DecisionBlock[];
  answer: DecisionAnswer;
};

const rowsOf = (d: Decision, L: DecisionCardLabels): Row[] =>
  d.kind === "approval"
    ? [
        { id: "approve", title: L.approve, answer: "approve" },
        { id: "decline", title: L.decline, answer: "decline" },
      ]
    : (d.options ?? []).slice(0, 5).map((o) => ({ ...o, answer: { option: o.id } }));

const labelOf = (d: Decision, a: DecisionAnswer, L: DecisionCardLabels) =>
  a === "approve"
    ? L.approve
    : a === "decline"
      ? L.decline
      : a.option
        ? (d.options?.find((o) => o.id === a.option)?.title ?? a.option)
        : (a.text ?? "");

const ArrowLeft = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="[&:dir(rtl)]:-scale-x-100"
  >
    <path
      d="M15 6C15 6 9 10.42 9 12C9 13.58 15 18 15 18"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
  </svg>
);

const ArrowRight = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="[&:dir(rtl)]:-scale-x-100"
  >
    <path
      d="M9 6C9 6 15 10.42 15 12C15 13.58 9 18 9 18"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
  </svg>
);

const ArrowUp = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 5.5V19"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.2"
    />
    <path
      d="M18 11C18 11 13.58 5 12 5C10.42 5 6 11 6 11"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.2"
    />
  </svg>
);

const WIRE_TONE_CLASS = {
  ink: "fill-foreground/45",
  mid: "fill-foreground/18",
  soft: "fill-foreground/8",
} as const;

const Blocks = ({ blocks }: { blocks: DecisionBlock[] }) => (
  <svg
    viewBox="0 0 120 80"
    preserveAspectRatio="xMidYMid meet"
    aria-hidden="true"
    className="block size-full flex-none"
  >
    <rect x="0.5" y="0.5" width="119" height="79" rx="6" className="fill-card" />
    {blocks.map((b, i) => (
      <rect
        key={i}
        data-tone={b.tone ?? "soft"}
        x={b.x}
        y={b.y}
        width={b.w}
        height={b.h}
        rx={b.r ?? 2}
        className={WIRE_TONE_CLASS[b.tone ?? "soft"]}
      />
    ))}
  </svg>
);

const LINK_BTN_CLASS =
  "inline-flex h-6 cursor-pointer items-center rounded-sm border-0 bg-transparent px-2 text-xs font-medium whitespace-nowrap text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:relative [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-1 [@media(pointer:coarse)]:after:content-[''] [-webkit-tap-highlight-color:transparent]";

const PAGE_BTN_CLASS =
  "grid size-[22px] cursor-pointer place-items-center rounded-sm border-0 bg-transparent text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:relative [@media(pointer:coarse)]:size-8 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-1 [@media(pointer:coarse)]:after:content-[''] [-webkit-tap-highlight-color:transparent]";

const BADGE_CLASS =
  "flex-none rounded-sm bg-warning-soft px-1.5 text-[11px] leading-[18px] font-medium whitespace-nowrap text-warning forced-colors:border forced-colors:border-[CanvasText]";

export function DecisionCard({
  decisions,
  onDecide,
  onLater,
  defaultFolded = false,
  reveal,
  labels,
  className,
}: DecisionCardProps) {
  const L: DecisionCardLabels = { ...LABELS, ...labels };
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    setGone((g) => {
      if (!g.size) return g;
      const ids = new Set(decisions.map((d) => d.id));
      const next = new Set([...g].filter((id) => ids.has(id)));
      return next.size === g.size ? g : next;
    });
  }, [decisions]);
  const open = decisions.filter((d) => !gone.has(d.id));
  const [curId, setCurId] = useState<string | null>(null);
  const [folded, setFolded] = useState(defaultFolded);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [pulse, setPulse] = useState(false);
  const [say, setSay] = useState("");
  const index = Math.max(
    0,
    open.findIndex((d) => d.id === curId),
  );
  const current = open[index] ?? null;
  const last = useRef(current);
  if (current) last.current = current;
  const shown = current ?? last.current;
  const mode = !current ? "none" : folded ? "min" : "full";
  const root = useRef<HTMLDivElement>(null);
  const want = useRef<"row" | "show" | "prev" | "next" | null>(null);
  const focusIn = useRef(false);
  focusIn.current = typeof document !== "undefined" && !!root.current?.contains(getActiveElement());

  const prevMode = useRef(mode);
  const [clipping, setClipping] = useState(false);
  useEffect(() => {
    const wasNone = prevMode.current === "none";
    prevMode.current = mode;
    if (!wasNone || mode === "none") return;
    setClipping(true);
    const t = window.setTimeout(() => setClipping(false), 420);
    return () => window.clearTimeout(t);
  }, [mode]);

  const announce = (text: string) => setSay((s) => (s === text ? `${text}\u00a0` : text));

  useLayoutEffect(() => {
    const lost =
      focusIn.current &&
      mode !== "none" &&
      (!getActiveElement() || getActiveElement() === document.body);
    const w = want.current ?? (lost ? (mode === "min" ? "show" : "row") : null);
    want.current = null;
    if (!w) return;
    const box = root.current;
    const el =
      (w === "show" && box?.querySelector<HTMLElement>('[data-slot="decision-card-show"]')) ||
      ((w === "prev" || w === "next") &&
        box?.querySelector<HTMLElement>(`[data-slot="decision-card-page"][data-step="${w}"]`)) ||
      box?.querySelector<HTMLElement>(
        '[role="option"][tabindex="0"], [data-slot="decision-card-input"]',
      );
    el?.focus({ preventScroll: true });
  });

  const firstReveal = useRef(reveal);
  useEffect(() => {
    if (reveal === firstReveal.current) return;
    firstReveal.current = reveal;
    setFolded(false);
    want.current = "row";
    setPulse(true);
    const t = window.setTimeout(() => setPulse(false), 700);
    return () => window.clearTimeout(t);
  }, [reveal]);

  const answer = (d: Decision, a: DecisionAnswer) => {
    const leftCount = open.length - 1;
    const next = open[index + 1] ?? open[index - 1] ?? null;
    setGone((g) => new Set(g).add(d.id));
    setCurId(next?.id ?? null);
    setDrafts(({ [d.id]: _, ...rest }) => rest);
    announce(`${L.answered}: ${labelOf(d, a, L)}. ${leftCount ? L.waiting(leftCount) : L.allDone}`);
    onDecide?.(d.id, a);
  };
  const later = () => {
    if (!current) return;
    setFolded(true);
    want.current = "show";
    announce(`${L.later} – ${L.waiting(open.length)}`);
    onLater?.(current.id);
  };
  const show = () => {
    setFolded(false);
    want.current = "row";
  };
  const page = (step: number) => {
    if (open.length < 2) return;
    if (root.current?.contains(getActiveElement())) want.current = step < 0 ? "prev" : "next";
    setCurId(open[(index + step + open.length) % open.length].id);
  };

  return (
    <div
      ref={root}
      data-slot="decision-card"
      data-mode={mode}
      className={cn(
        "@container/dcc relative box-border w-full min-w-0 font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased [&_dd]:m-0 [&_dl]:m-0 [&_p]:m-0 [&_svg]:block [&_svg]:flex-none",
        className,
      )}
    >
      <span className="sr-only" role="status" aria-live="polite">
        {say}
      </span>
      <div
        data-slot="decision-card-wrap"
        inert={mode === "none"}
        className={cn(
          "grid [transition:grid-template-rows_420ms_cubic-bezier(0.23,1,0.32,1),opacity_260ms_ease] motion-reduce:transition-none",
          mode === "none" ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
        )}
      >
        <div
          className={cn(
            "-m-2 min-h-0 min-w-0 p-2",
            mode === "none" || clipping ? "overflow-hidden" : "overflow-visible",
          )}
        >
          {mode === "min" ? (
            <div
              data-slot="decision-card-box"
              className="flex min-w-0 flex-col gap-0.5 rounded-panel border border-border/70 bg-card p-1.5 shadow-float transition-colors duration-400 motion-reduce:transition-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out motion-safe:fill-mode-both"
            >
              <div className="flex h-7 min-w-0 items-center gap-2 ps-1.5 pe-0.5 [@media(pointer:coarse)]:h-10">
                <span className={BADGE_CLASS}>{L.needsYou}</span>
                <span className="min-w-0 flex-1 truncate text-xs tabular-nums text-muted-foreground">
                  {L.waiting(open.length)}
                </span>
                <span className="ms-auto flex flex-none items-center gap-1">
                  <button
                    type="button"
                    data-slot="decision-card-show"
                    onClick={show}
                    className={LINK_BTN_CLASS}
                  >
                    {L.show}
                  </button>
                </span>
              </div>
            </div>
          ) : shown ? (
            <Card
              key={shown.id}
              d={shown}
              L={L}
              count={open.length}
              index={index}
              pulse={pulse}
              draft={drafts[shown.id] ?? ""}
              onDraft={(text) => setDrafts((x) => ({ ...x, [shown.id]: text }))}
              onAnswer={(a) => answer(shown, a)}
              onLater={later}
              onPage={page}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Card({
  d,
  L,
  count,
  index,
  pulse,
  draft,
  onDraft,
  onAnswer,
  onLater,
  onPage,
}: {
  d: Decision;
  L: DecisionCardLabels;
  count: number;
  index: number;
  pulse: boolean;
  draft: string;
  onDraft: (text: string) => void;
  onAnswer: (a: DecisionAnswer) => void;
  onLater: () => void;
  onPage: (step: number) => void;
}) {
  const qid = `dcc-q-${useId().replace(/:/g, "")}`;
  const rows = rowsOf(d, L);
  const tiles = d.kind === "pick";
  const [at, setAt] = useState(() =>
    Math.max(
      0,
      rows.findIndex((r) => r.recommended),
    ),
  );
  const [listFocused, setListFocused] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const own = useRef<HTMLInputElement>(null);

  const focusRow = (i: number) => {
    setAt(i);
    box.current?.querySelector<HTMLElement>(`[data-row="${i}"]`)?.focus();
  };
  const sendOwn = () => {
    const text = draft.trim();
    if (!text) return own.current?.focus();
    onAnswer({ text });
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.nativeEvent.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      return onLater();
    }
    if ((e.target as HTMLElement).getAttribute("role") !== "option") return;
    const n = Number(e.key);
    if (n >= 1 && n <= rows.length) {
      e.preventDefault();
      return onAnswer(rows[n - 1].answer);
    }
    if (n === rows.length + 1 || (e.key === "ArrowDown" && at === rows.length - 1)) {
      e.preventDefault();
      return own.current?.focus();
    }
    const next = tiles ? ["ArrowRight", "ArrowDown"] : ["ArrowDown"];
    const prev = tiles ? ["ArrowLeft", "ArrowUp"] : ["ArrowUp"];
    if (next.includes(e.key)) (e.preventDefault(), focusRow(Math.min(rows.length - 1, at + 1)));
    else if (prev.includes(e.key)) (e.preventDefault(), focusRow(Math.max(0, at - 1)));
    else if (e.key === "Home") (e.preventDefault(), focusRow(0));
    else if (e.key === "End") (e.preventDefault(), focusRow(rows.length - 1));
    else if (e.key === "Enter" || e.key === " ") (e.preventDefault(), onAnswer(rows[at].answer));
  };

  return (
    <div
      ref={box}
      data-slot="decision-card-box"
      role="group"
      aria-labelledby={qid}
      data-pulse={pulse || undefined}
      onKeyDown={onKey}
      className={cn(
        "flex min-w-0 flex-col gap-0.5 rounded-panel border border-border/70 bg-card p-1.5 shadow-float transition-colors duration-400 motion-reduce:transition-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[260ms] motion-safe:ease-out motion-safe:fill-mode-both",
        pulse && "bg-muted",
      )}
    >
      <div className="flex h-7 min-w-0 items-center gap-2 ps-1.5 pe-0.5 [@media(pointer:coarse)]:h-10">
        <span className={BADGE_CLASS}>{L.needsYou}</span>
        <span dir="auto" className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          {d.task}
        </span>
        <span className="ms-auto flex flex-none items-center gap-1">
          {count > 1 && (
            <span className="inline-flex items-center gap-0.5 text-xs whitespace-nowrap text-muted-foreground @max-[560px]/dcc:gap-0">
              <button
                type="button"
                data-slot="decision-card-page"
                data-step="prev"
                aria-label={L.previous}
                onClick={() => onPage(-1)}
                className={PAGE_BTN_CLASS}
              >
                <ArrowLeft />
              </button>
              <span
                style={{ minWidth: `${L.of(count, count).length}ch` }}
                className="text-center tabular-nums"
              >
                {L.of(index + 1, count)}
              </span>
              <button
                type="button"
                data-slot="decision-card-page"
                data-step="next"
                aria-label={L.next}
                onClick={() => onPage(1)}
                className={PAGE_BTN_CLASS}
              >
                <ArrowRight />
              </button>
            </span>
          )}
          <button
            type="button"
            data-slot="decision-card-later"
            aria-keyshortcuts="Escape"
            onClick={onLater}
            className={LINK_BTN_CLASS}
          >
            {L.later}
          </button>
        </span>
      </div>

      <div data-slot="decision-card-body" className="flex min-w-0 flex-col gap-1">
        <p
          id={qid}
          dir="auto"
          className="px-1.5 pt-1 pb-0.5 text-sm leading-5 font-medium wrap-anywhere text-foreground"
        >
          {d.question}
        </p>

        {d.facts && d.facts.length > 0 && (
          <dl className="grid grid-cols-[minmax(56px,max-content)_minmax(0,1fr)] gap-x-3 gap-y-0.5 px-1.5 pt-0.5 pb-1 @max-[560px]/dcc:grid-cols-[56px_minmax(0,1fr)]">
            {d.facts.slice(0, 3).map((f, i) => (
              <div key={i} className="col-span-full grid grid-cols-subgrid text-[13px] leading-5">
                <dt title={f.label} className="max-w-[112px] truncate text-muted-foreground">
                  {f.label}
                </dt>
                <dd dir="auto" className="line-clamp-2 min-w-0 break-words text-foreground">
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        <div
          data-slot="decision-card-options"
          role="listbox"
          aria-labelledby={qid}
          aria-orientation={tiles ? "horizontal" : "vertical"}
          data-many={tiles && rows.length > 3 ? "" : undefined}
          style={tiles ? ({ "--dcc-cols": Math.max(3, rows.length) } as CSSProperties) : undefined}
          onFocus={() => setListFocused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setListFocused(false);
          }}
          className={
            tiles
              ? "grid grid-cols-[repeat(var(--dcc-cols,3),minmax(0,1fr))] gap-1 data-[many]:@max-[560px]/dcc:grid-cols-3 @max-[420px]/dcc:grid-cols-1 data-[many]:@max-[420px]/dcc:grid-cols-1 @max-[420px]/dcc:gap-0"
              : "grid grid-cols-[minmax(0,1fr)]"
          }
        >
          {rows.map((r, i) => {
            const active = listFocused && i === at;
            return (
              <button
                key={r.id}
                type="button"
                role="option"
                data-slot="decision-card-option"
                data-row={i}
                aria-selected={i === at}
                aria-keyshortcuts={String(i + 1)}
                tabIndex={i === at ? 0 : -1}
                onFocus={() => setAt(i)}
                onClick={() => onAnswer(r.answer)}
                className={cn(
                  "group/opt min-w-0 cursor-pointer border-0 bg-transparent text-start text-foreground transition-colors duration-[120ms] hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
                  tiles
                    ? "relative flex flex-col gap-1.5 rounded-lg p-1 @max-[420px]/dcc:min-h-11 @max-[420px]/dcc:flex-row @max-[420px]/dcc:items-center @max-[420px]/dcc:gap-2.5 @max-[420px]/dcc:rounded-md @max-[420px]/dcc:px-1.5 @max-[420px]/dcc:py-1"
                    : "flex min-h-9 w-full items-center rounded-md py-1 ps-1.5 pe-2 [@media(pointer:coarse)]:min-h-11",
                  active && "bg-muted",
                )}
              >
                {tiles && (
                  <span
                    aria-hidden="true"
                    className="relative grid aspect-[3/2] place-items-center overflow-hidden rounded-[7px] bg-muted/55 p-1.5 ring-1 ring-inset ring-border/70 [&>*]:size-full @max-[420px]/dcc:order-1 @max-[420px]/dcc:w-[54px] @max-[420px]/dcc:flex-none @max-[420px]/dcc:rounded-sm @max-[420px]/dcc:p-[3px]"
                  >
                    {r.preview ?? (r.blocks ? <Blocks blocks={r.blocks} /> : null)}
                  </span>
                )}
                {tiles && r.recommended && (
                  <span className="absolute top-2.5 end-2.5 flex-none rounded-sm border border-border/70 bg-card px-1.5 text-[11px] leading-[18px] font-medium whitespace-nowrap text-muted-foreground shadow-xs @max-[420px]/dcc:hidden">
                    {L.recommended}
                  </span>
                )}
                <span
                  className={cn(
                    "flex min-w-0 flex-1",
                    tiles
                      ? "items-start gap-2 px-0.5 pb-0.5 @max-[420px]/dcc:items-center @max-[420px]/dcc:gap-2.5 @max-[420px]/dcc:p-0"
                      : "items-center gap-2.5",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid flex-none place-items-center rounded-sm leading-4 font-medium tabular-nums text-muted-foreground transition-[background-color,box-shadow] duration-[120ms] motion-reduce:transition-none",
                      tiles
                        ? "size-5 text-[11px] @max-[420px]/dcc:size-[22px] @max-[420px]/dcc:text-xs"
                        : "size-[22px] text-xs",
                      active
                        ? "bg-card shadow-xs ring-1 ring-inset ring-border/70"
                        : "bg-muted group-hover/opt:bg-card group-hover/opt:shadow-xs group-hover/opt:ring-1 group-hover/opt:ring-inset group-hover/opt:ring-border/70",
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span
                      dir="auto"
                      className="line-clamp-2 break-words text-[13px] leading-5 font-medium"
                    >
                      {r.title}
                    </span>
                    {!tiles && r.summary && (
                      <span dir="auto" className="truncate text-xs leading-4 text-muted-foreground">
                        {r.summary}
                      </span>
                    )}
                  </span>
                  {r.recommended && (
                    <span
                      className={cn(
                        "flex-none rounded-sm px-1.5 text-[11px] leading-[18px] font-medium whitespace-nowrap text-muted-foreground transition-[background-color,box-shadow] duration-[120ms] motion-reduce:transition-none",
                        tiles && "hidden @max-[420px]/dcc:block",
                        active
                          ? "bg-card shadow-xs ring-1 ring-inset ring-border/70"
                          : "bg-muted group-hover/opt:bg-card group-hover/opt:shadow-xs group-hover/opt:ring-1 group-hover/opt:ring-inset group-hover/opt:ring-border/70",
                      )}
                    >
                      {L.recommended}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <div
          data-slot="decision-card-own"
          onClick={(e) => e.target === e.currentTarget && own.current?.focus()}
          className="flex min-h-9 min-w-0 cursor-text items-center gap-2.5 rounded-md px-1.5 py-1 transition-[background-color,box-shadow] duration-[120ms] hover:bg-muted/55 focus-within:bg-muted/55 focus-within:ring-1 focus-within:ring-inset focus-within:ring-border motion-reduce:transition-none [@media(pointer:coarse)]:min-h-11"
        >
          <span
            aria-hidden="true"
            className="grid size-[22px] flex-none place-items-center rounded-sm bg-muted text-xs leading-4 font-medium tabular-nums text-muted-foreground"
          >
            {rows.length + 1}
          </span>
          <input
            ref={own}
            data-slot="decision-card-input"
            value={draft}
            placeholder={L.own}
            aria-label={`${L.own.replace(/…$/, "")}: ${d.question}`}
            aria-keyshortcuts={String(rows.length + 1)}
            dir="auto"
            onChange={(e) => onDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Enter") (e.preventDefault(), sendOwn());
              else if (e.key === "ArrowUp" && !draft)
                (e.preventDefault(), focusRow(rows.length - 1));
            }}
            className="m-0 h-7 min-w-0 flex-1 border-0 bg-transparent p-0 font-sans text-[13px] text-foreground outline-none placeholder:text-muted-foreground/65"
          />
          <button
            type="button"
            data-slot="decision-card-send"
            aria-label={L.send}
            title={L.send}
            aria-disabled={!draft.trim() || undefined}
            data-shown={draft.trim() ? "" : undefined}
            tabIndex={draft.trim() ? 0 : -1}
            onClick={sendOwn}
            className="pointer-events-none grid size-6 flex-none scale-80 cursor-pointer place-items-center rounded-full border-0 bg-primary text-primary-foreground opacity-0 [transition:opacity_140ms_ease,transform_180ms_cubic-bezier(0.23,1,0.32,1)] data-[shown]:pointer-events-auto data-[shown]:scale-100 data-[shown]:opacity-100 data-[shown]:active:scale-[0.92] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:relative [@media(pointer:coarse)]:size-8 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-1 [@media(pointer:coarse)]:after:content-[''] [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[ButtonText]"
          >
            <ArrowUp />
          </button>
        </div>
      </div>
    </div>
  );
}
