"use client";

import { PageChevron as Chevron } from "../internal/inline-icons";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/*
 * Rerank List – what a search found for a question, and what a reranker kept for the prompt, in a single self-contained file.
 *   · the chunks come in by similarity, the way the vector search found them
 *   · the reranker reads them one by one and gives each a relevance score
 *   · then they move to their new places, and a line cuts off the top few – those go into the prompt
 * Point at a chunk (or focus it) to hold it. The next question comes in on its own.
 */

export type RerankChunk = {
  id: string;
  /** Where it's from – "API keys › Rotation" */
  title: string;
  /** A line of its text */
  snippet?: string;
  /** Its source – "Docs" – with a logo */
  source?: {
    name: string;
    logo?: ReactNode;
  };
  /** The vector search's score, 0–1 – sets the order it comes in */
  similarity: number;
  /** The reranker's score, 0–1 – sets the order it ends in */
  relevance: number;
};

export type RerankQuery = {
  id: string;
  /** The question the chunks were searched for */
  query: string;
  chunks: RerankChunk[];
  /** How many go into the prompt – default the list's topK */
  topK?: number;
};

export type RerankListProps = {
  queries: RerankQuery[];
  /** The reranker – its name and a line under it */
  model: {
    id: string;
    name: string;
    subtitle?: string;
  };
  /** How many chunks go into the prompt – default 3 */
  topK?: number;
  /** Ranks by itself and moves on to the next question – on by default; reduced motion shows the result */
  autoPlay?: boolean;
  className?: string;
};

/* ---------- Helpers ---------- */

const ROW = 44; // a chunk's row
const PITCH = ROW + 2;
const CUT = 30; // the room the cut line takes
const START = 900; // before the first score
const STEP = 300; // between two scores
const SETTLE = 420; // after the last score, before they move
const HOLD = 3600; // once they're in their places
const SWAP_MS = 460;

const score = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const fmt = (v: number) => score(v).toFixed(2);

const ICON_BTN_CLASS =
  "grid size-6 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 font-[inherit] text-muted-foreground transition-[background-color,color] duration-[140ms] hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-8 forced-colors:border forced-colors:border-[ButtonText] forced-colors:focus-visible:outline-[Highlight]";

function Mark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      data-slot="rerank-list-mark"
      className="grid size-4 [grid-template-columns:repeat(3,_3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center]"
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-info forced-colors:bg-[CanvasText]",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
            busy &&
              "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none",
          )}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
}

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 16px */
const ic = {
  width: 12,
  height: 12,
  viewBox: "0 0 24 24",
  "aria-hidden": true,
} as const;

const Pause = () => (
  <svg {...ic} fill="currentColor">
    <rect x="6" y="5" width="4" height="14" rx="1.2" />
    <rect x="14" y="5" width="4" height="14" rx="1.2" />
  </svg>
);

const Play = () => (
  <svg {...ic} fill="currentColor">
    <path d="M8 5.6v12.8c0 .8.9 1.3 1.6.9l10-6.4c.6-.4.6-1.3 0-1.7l-10-6.4C8.9 4.3 8 4.8 8 5.6Z" />
  </svg>
);

const Search = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </svg>
);

const DocIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M6.5 3.5h7l4 4v12a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1Z" />
    <path d="M13.5 3.5v4h4M9 12.5h6M9 16h4" />
  </svg>
);

const Arrow = ({ up }: { up: boolean }) => (
  <svg width="8" height="8" viewBox="0 0 8 8" fill="currentColor" aria-hidden="true">
    <path d={up ? "M4 1.5 7 6H1Z" : "M4 6.5 1 2h6Z"} />
  </svg>
);

/** Content that changes with the question: the old blurs out and lifts away while the new blurs in from below */
function Swap({
  id,
  children,
  className,
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  const [old, setOld] = useState<{
    id: string;
    node: ReactNode;
  } | null>(null);
  const last = useRef({
    id,
    node: children,
  });

  useEffect(() => {
    if (last.current.id === id) return;
    setOld(last.current);
    const t = window.setTimeout(() => setOld(null), SWAP_MS);
    return () => window.clearTimeout(t);
  }, [id]);

  useEffect(() => {
    last.current = {
      id,
      node: children,
    };
  });

  return (
    <div
      data-slot="rerank-list-swap"
      className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)]", className)}
    >
      {old && old.id !== id && (
        <div
          key={`old-${old.id}`}
          data-slot="rerank-list-swap-layer"
          className="col-start-1 row-start-1 min-w-0 pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-top-2 motion-safe:blur-out-6 motion-safe:duration-[260ms] motion-safe:ease-out motion-safe:fill-mode-both motion-reduce:animate-none"
          data-leave=""
          aria-hidden="true"
          inert
        >
          {old.node}
        </div>
      )}
      <div
        key={id}
        data-slot="rerank-list-swap-layer"
        className={cn(
          "col-start-1 row-start-1 min-w-0",
          old &&
            "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:blur-in-6 motion-safe:duration-[460ms] motion-safe:delay-[120ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none",
        )}
        data-enter={old ? "" : undefined}
      >
        {children}
      </div>
    </div>
  );
}

/* ---------- The component ---------- */

export function RerankList({
  queries,
  model,
  topK = 3,
  autoPlay = true,
  className,
}: RerankListProps) {
  const n = queries.length;
  const [at, setAt] = useState(0);
  const q = n ? queries[Math.min(at, n - 1)] : undefined;
  const chunks = q?.chunks ?? [];
  const k = Math.max(0, Math.min(chunks.length, Math.round(q?.topK ?? topK)));

  // The two orders: as the search found them, and as the reranker ranks them – ties keep the order they were given in
  const { byVec, byRel } = useMemo(() => {
    const idx = chunks.map((_, i) => i);
    const vec = [...idx].sort(
      (a, b) => score(chunks[b].similarity) - score(chunks[a].similarity) || a - b,
    );
    const rel = [...idx].sort(
      (a, b) => score(chunks[b].relevance) - score(chunks[a].relevance) || a - b,
    );
    const byVec: number[] = [];
    const byRel: number[] = [];
    vec.forEach((c, p) => (byVec[c] = p));
    rel.forEach((c, p) => (byRel[c] = p));
    return { byVec, byRel };
  }, [chunks]);

  // Reduced motion: the result shows at once, and the arrows step through the questions
  const [still, setStill] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const [playing, setPlaying] = useState(autoPlay);
  const [hot, setHot] = useState<string | null>(null);
  // The row that takes Tab – the list is one stop, the arrow keys move by rank
  const [cursor, setCursor] = useState<number | null>(null);
  const items = useRef(new Map<number, HTMLLIElement>());
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setHot(null);
    setCursor(null);
    scroller.current?.scrollTo({ top: 0 });
  }, [q?.id]);

  // How many have their relevance yet (top to bottom, as they came in), and whether they've moved to their places
  const [scored, setScored] = useState(0);
  const [sorted, setSorted] = useState(false);
  const all = still;
  const shownScored = all ? chunks.length : Math.min(scored, chunks.length);
  const isSorted = all || sorted;

  useEffect(() => {
    if (!q || still || !playing) return;
    // A chunk pointed at or focused keeps the question – the next one waits until it's let go
    if (sorted && hot) return;
    const t = window.setTimeout(
      () => {
        if (scored < chunks.length) setScored((s) => s + 1);
        else if (!sorted) setSorted(true);
        else if (n > 1) {
          setScored(0);
          setSorted(false);
          setAt((i) => (i + 1) % n);
        } else {
          // One question: it ranks again from the start
          setScored(0);
          setSorted(false);
        }
      },
      sorted ? HOLD : scored === 0 ? START : scored < chunks.length ? STEP : SETTLE,
    );
    return () => window.clearTimeout(t);
  }, [q, scored, sorted, chunks.length, playing, still, n, hot]);

  const step = (d: 1 | -1) => {
    if (!n) return;
    setAt((i) => (i + d + n) % n);
    // Stepping by hand: the next one shows ranked
    setScored(Number.MAX_SAFE_INTEGER);
    setSorted(true);
  };

  const busy = !still && playing && !isSorted;
  const more = (el: HTMLElement) =>
    el.toggleAttribute("data-more", el.scrollTop + el.clientHeight < el.scrollHeight - 2);
  useEffect(() => {
    if (scroller.current) more(scroller.current);
  });

  const paused = still || !playing;
  const pos = (i: number) => (isSorted ? byRel[i] : byVec[i]);
  const keyOf = (i: number) => `${i}:${chunks[i].id}`;
  const tabbed =
    cursor !== null && cursor < chunks.length ? cursor : chunks.findIndex((_, i) => pos(i) === 0);

  const go = (rank: number) => {
    const r = Math.max(0, Math.min(chunks.length - 1, rank));
    const j = chunks.findIndex((_, i) => pos(i) === r);
    if (j < 0) return;
    setCursor(j);
    items.current.get(j)?.focus();
  };

  const has = (i: number) => byVec[i] < shownScored;
  const kept = chunks
    .map((_, i) => i)
    .filter((i) => byRel[i] < k)
    .sort((a, b) => byRel[a] - byRel[b]);
  const height = chunks.length * PITCH - 2 + (k > 0 && k < chunks.length ? CUT : 0);
  const tag = !chunks.length
    ? "No chunks"
    : isSorted
      ? k
        ? `Top ${k} → prompt`
        : "None → prompt"
      : shownScored > 0
        ? `Reranking ${Math.min(shownScored, chunks.length)}/${chunks.length}`
        : `${chunks.length} found`;

  const list = (
    <ol
      data-slot="rerank-list-rows"
      className="relative m-0 list-none p-0"
      style={{ height }}
      aria-label="Chunks"
    >
      {chunks.map((c, i) => {
        const p = pos(i);
        const scoredNow = has(i);
        const inside = isSorted && byRel[i] < k;
        const isOut = isSorted && !inside;
        const isScoring = !all && playing && !isSorted && byVec[i] === shownScored;
        const isHot = hot === keyOf(i);
        const move = byVec[i] - byRel[i];
        const val = scoredNow ? score(c.relevance) : score(c.similarity);
        const y = p * PITCH + (isSorted && p >= k && k > 0 ? CUT : 0);
        return (
          <li
            key={keyOf(i)}
            ref={(node) => {
              if (node) items.current.set(i, node);
              else items.current.delete(i);
            }}
            data-slot="rerank-list-row"
            className={cn(
              "absolute top-0 right-0 left-0 grid h-11 grid-cols-[18px_24px_minmax(0,1fr)_26px_56px_32px] items-center gap-2.5 rounded-sm px-2.5 py-0 transition-[transform,background-color,box-shadow,opacity] duration-[720ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] focus:outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none @max-[440px]/rklc:grid-cols-[16px_24px_minmax(0,1fr)_32px] @max-[440px]/rklc:gap-2 forced-colors:focus-visible:outline-[Highlight]",
              inside && "bg-card shadow-xs ring-1 ring-border/60",
              isOut && "bg-muted/30",
              isScoring &&
                "bg-card/60 before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--info)_14%,transparent),transparent)] before:bg-[length:40%_100%] before:bg-no-repeat before:content-[''] motion-safe:before:animate-[shimmer-sweep_900ms_linear_infinite] motion-reduce:before:hidden forced-colors:before:hidden",
            )}
            style={{ transform: `translateY(${y}px)` }}
            data-in={inside ? "" : undefined}
            data-out={isOut ? "" : undefined}
            data-scoring={isScoring ? "" : undefined}
            data-hot={isHot ? "" : undefined}
            tabIndex={i === tabbed ? 0 : -1}
            aria-posinset={p + 1}
            aria-setsize={chunks.length}
            aria-label={`${c.title}${c.source?.name ? `, ${c.source.name}` : ""}: ${scoredNow ? `relevance ${fmt(c.relevance)}` : `similarity ${fmt(c.similarity)}`}${isSorted ? `, rank ${p + 1}${inside ? ", in the prompt" : ""}` : ""}`}
            title={c.snippet ? `${c.title}\n${c.snippet}` : c.title}
            onPointerEnter={() => setHot(keyOf(i))}
            onPointerLeave={() => setHot(null)}
            onFocus={() => {
              setCursor(i);
              setHot(keyOf(i));
            }}
            onBlur={() => setHot(null)}
            onKeyDown={(e) => {
              const to = {
                ArrowDown: p + 1,
                ArrowUp: p - 1,
                Home: 0,
                End: chunks.length - 1,
              }[e.key];
              if (to === undefined) return;
              e.preventDefault();
              go(to);
            }}
          >
            <span
              data-slot="rerank-list-rank"
              className={cn(
                "text-right text-[11px]",
                inside ? "font-medium text-foreground" : "text-muted-foreground/60",
              )}
            >
              {p + 1}
            </span>
            <span
              data-slot="rerank-list-logo"
              className="grid size-6 place-items-center rounded-sm border border-border/60 bg-card text-muted-foreground shadow-xs [&>svg]:size-4"
              title={c.source?.name || undefined}
            >
              {c.source?.logo ?? <DocIcon />}
            </span>
            <span data-slot="rerank-list-text" className="grid min-w-0 leading-4">
              <b className="truncate text-xs font-medium text-foreground" dir="auto">
                {c.title}
              </b>
              {c.snippet && (
                <span className="truncate text-[11px] text-muted-foreground" dir="auto">
                  {c.snippet}
                </span>
              )}
            </span>
            <span
              data-slot="rerank-list-move"
              className={cn(
                "text-right text-[10.5px] @max-[440px]/rklc:hidden",
                move > 0 ? "text-foreground/75" : "text-muted-foreground/60",
              )}
              data-up={move > 0 ? "" : undefined}
            >
              {isSorted && move !== 0 && (
                <span
                  key={`${q?.id}-${move}`}
                  className="inline-flex items-center gap-0.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:blur-in-6 motion-safe:duration-[360ms] motion-safe:delay-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none"
                >
                  <Arrow up={move > 0} />
                  {Math.abs(move)}
                </span>
              )}
            </span>
            <span
              data-slot="rerank-list-bar"
              className="relative h-1.5 overflow-hidden rounded-[3px] bg-muted @max-[440px]/rklc:hidden forced-colors:border forced-colors:border-[CanvasText]"
              data-rel={scoredNow ? "" : undefined}
            >
              <i
                className={cn(
                  "absolute inset-y-0 left-0 rounded-[inherit] transition-[width,background-color,box-shadow] duration-[560ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none forced-colors:bg-[Highlight]",
                  scoredNow && !isOut
                    ? "bg-info/15 ring-1 ring-inset ring-info/45 dark:bg-info/25 dark:ring-info/55"
                    : "bg-foreground/[0.06] ring-1 ring-inset ring-foreground/12 dark:bg-foreground/10 dark:ring-foreground/20",
                )}
                style={{ width: `${Math.max(4, val * 100)}%` }}
              />
            </span>
            <span
              data-slot="rerank-list-score"
              className={cn(
                "text-right text-[11px]",
                scoredNow ? "font-medium text-foreground" : "text-muted-foreground",
              )}
              data-rel={scoredNow ? "" : undefined}
            >
              <span
                key={scoredNow ? "r" : "s"}
                className="inline-block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:blur-in-6 motion-safe:duration-[320ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none"
              >
                {fmt(val)}
              </span>
            </span>
          </li>
        );
      })}
      {k > 0 && k < chunks.length && (
        <li
          data-slot="rerank-list-cut"
          className={cn(
            "pointer-events-none absolute top-0 right-2.5 left-2.5 flex h-8 items-center gap-0 transition-opacity duration-[320ms] ease-out motion-reduce:transition-none",
            "before:order-0 before:h-px before:flex-1 before:origin-right before:bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--info)_55%,transparent))] before:transition-transform before:duration-[520ms] before:ease-[cubic-bezier(0.32,0.72,0.24,1)] before:content-[''] motion-reduce:before:transition-none",
            "after:order-4 after:h-px after:flex-1 after:origin-left after:bg-[linear-gradient(90deg,color-mix(in_srgb,var(--info)_55%,transparent),transparent)] after:transition-transform after:duration-[520ms] after:ease-[cubic-bezier(0.32,0.72,0.24,1)] after:content-[''] motion-reduce:after:transition-none",
            isSorted
              ? "opacity-100 delay-[380ms] before:scale-x-100 before:delay-[380ms] after:scale-x-100 after:delay-[380ms]"
              : "opacity-0 before:scale-x-0 after:scale-x-0",
          )}
          style={{ transform: `translateY(${k * PITCH - 2}px)` }}
          data-on={isSorted ? "" : undefined}
          aria-hidden="true"
        >
          <i
            className={cn(
              "order-1 size-[5px] flex-none rounded-[1px] bg-card ring-1 ring-inset ring-info/55 transition-transform duration-[320ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
              isSorted ? "scale-100 delay-[380ms]" : "scale-0",
            )}
          />
          <span className="order-2 px-2 text-[11px] leading-4 font-medium whitespace-nowrap text-info">
            Into the prompt
          </span>
          <i
            className={cn(
              "order-3 size-[5px] flex-none rounded-[1px] bg-card ring-1 ring-inset ring-info/55 transition-transform duration-[320ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
              isSorted ? "scale-100 delay-[380ms]" : "scale-0",
            )}
          />
        </li>
      )}
    </ol>
  );

  return (
    <section
      data-slot="rerank-list"
      className={cn(
        "@container/rklc relative block box-border w-full font-sans text-[13px] leading-5 text-left text-muted-foreground tabular-nums antialiased [direction:ltr] [&_svg]:block [&_svg]:flex-none",
        className,
      )}
      aria-label={`${model.name} – rerank list`}
    >
      <div
        data-slot="rerank-list-card"
        className="relative grid min-w-0 gap-0 rounded-panel border border-border/60 bg-card p-1.5 shadow-card"
        data-hot={hot ? "" : undefined}
      >
        <div
          data-slot="rerank-list-head"
          className="flex min-w-0 items-center gap-2.5 px-1.5 pt-1.5 pb-0.5"
        >
          <span
            data-slot="rerank-list-avatar"
            className="grid size-7 flex-none place-items-center rounded-md border border-border/60 bg-card shadow-xs"
          >
            <Mark id={model.id} busy={busy} />
          </span>
          <span data-slot="rerank-list-who" className="grid min-w-0 flex-1 leading-4">
            <b className="truncate font-medium text-foreground" dir="auto" title={model.name}>
              {model.name}
            </b>
            <span className="truncate text-xs text-muted-foreground">
              {model.subtitle ?? "Reranker"}
            </span>
          </span>
          {q && (
            <span
              data-slot="rerank-list-tag"
              className={cn(
                "flex-none rounded-[5px] px-1.5 py-0 text-[11px] leading-[18px] font-medium whitespace-nowrap transition-[background-color,color] duration-[240ms] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                isSorted && chunks.length
                  ? "bg-info-soft text-info"
                  : "bg-muted text-muted-foreground",
              )}
              data-done={isSorted && chunks.length ? "" : undefined}
            >
              {tag}
            </span>
          )}
          {!still && queries.some((x) => x.chunks.length > 0) && (
            <ControlButton
              type="button"
              data-slot="rerank-list-toggle"
              className={ICON_BTN_CLASS}
              aria-label={playing ? "Pause" : "Play"}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <Pause /> : <Play />}
            </ControlButton>
          )}
        </div>
        {!q ? (
          <p
            data-slot="rerank-list-empty"
            className="m-0 px-0 py-6 text-center text-xs text-muted-foreground"
          >
            No questions yet
          </p>
        ) : (
          <>
            <div
              data-slot="rerank-list-query"
              className="mt-2 flex h-9 min-w-0 items-center gap-2 rounded-md border border-border/60 bg-card px-3 py-0 text-muted-foreground shadow-xs"
            >
              <Search />
              <Swap id={q.id} className="flex-1">
                <p className="m-0 truncate text-[13px] text-foreground" dir="auto" title={q.query}>
                  {q.query}
                </p>
              </Swap>
            </div>
            <div
              data-slot="rerank-list-panel"
              className="mt-2 grid gap-0.5 rounded-md bg-muted/50 p-0.5 ring-1 ring-inset ring-border/70"
            >
              <div
                data-slot="rerank-list-cols"
                className="flex justify-between gap-2 px-2.5 pt-1.5 pb-1 text-[11px] leading-4 text-muted-foreground"
                aria-hidden="true"
              >
                <span>{chunks.length === 1 ? "1 chunk" : `${chunks.length} chunks`}</span>
                <span>
                  <span
                    key={shownScored > 0 ? "rel" : "sim"}
                    className="inline-block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:blur-in-6 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none"
                  >
                    {shownScored > 0 ? "Relevance" : "Similarity"}
                  </span>
                </span>
              </div>
              {chunks.length ? (
                // A long list scrolls inside the panel, with a soft fade where more waits below
                <div
                  ref={scroller}
                  data-slot="rerank-list-scroll"
                  className="max-h-[490px] -m-0.5 overflow-y-auto overscroll-contain rounded-md p-0.5 [scrollbar-width:thin] data-[more]:[mask-image:linear-gradient(#000_calc(100%-32px),transparent)]"
                  onScroll={(e) => more(e.currentTarget)}
                >
                  <Swap id={q.id}>{list}</Swap>
                </div>
              ) : (
                <p
                  data-slot="rerank-list-empty"
                  className="m-0 px-0 py-6 text-center text-xs text-muted-foreground"
                >
                  Nothing found
                </p>
              )}
            </div>
            {n > 1 && (
              // Paused: the arrows slide open under the list instead of popping in
              <div
                data-slot="rerank-list-nav-wrap"
                className={cn(
                  "grid transition-[grid-template-rows,margin-top,opacity] duration-[320ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                  paused ? "mt-1 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0",
                )}
                data-open={paused ? "" : undefined}
                inert={!paused}
              >
                <div className="min-h-0 overflow-hidden">
                  <div
                    data-slot="rerank-list-nav"
                    className="flex items-center justify-center gap-2 pt-1 pb-0.5 text-xs text-muted-foreground"
                  >
                    <ControlButton
                      type="button"
                      className={ICON_BTN_CLASS}
                      aria-label="Previous question"
                      onClick={() => step(-1)}
                    >
                      <Chevron left />
                    </ControlButton>
                    <span>
                      {Math.min(at, n - 1) + 1} / {n}
                    </span>
                    <ControlButton
                      type="button"
                      className={ICON_BTN_CLASS}
                      aria-label="Next question"
                      onClick={() => step(1)}
                    >
                      <Chevron />
                    </ControlButton>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        <p className="sr-only" aria-live="polite">
          {q && isSorted && kept.length
            ? `Into the prompt: ${kept.map((i) => chunks[i].title).join(", ")}`
            : ""}
        </p>
      </div>
    </section>
  );
}

export default RerankList;
