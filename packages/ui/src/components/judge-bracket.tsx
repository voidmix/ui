"use client";

import { cva } from "class-variance-authority";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type Contender = {
  id: string;
  name: string;
  icon?: ReactNode;
  meta?: string;
  output?: string;
};

export type Verdict = {
  winner: string;
  reason?: string;
  scores?: [number, number];
};

export type JudgeBracketProps = {
  contenders: Contender[];
  verdicts?: Record<string, Verdict>;
  judging?: string;
  judge?: string;
  task?: string;
  onPick?: (winner: Contender) => void;
  title?: string;
  className?: string;
};

const SLOT = 40;
const PAIR = 4;
const MATCH_GAP = 16;
const COL_GAP = 28;
const COL_MIN = 176;
const RADIUS = 6;

const roundName = (r: number, rounds: number) =>
  r === rounds - 1
    ? "Final"
    : r === rounds - 2
      ? "Semifinal"
      : r === rounds - 3
        ? "Quarterfinal"
        : `Round ${r + 1}`;
const fmt = (n: number) => n.toFixed(1);

type Match = {
  key: string;
  round: number;
  index: number;
  a?: Contender;
  b?: Contender;
  verdict?: Verdict;
  winner?: Contender;
  ya: number;
  yb: number;
};

function build(contenders: Contender[], verdicts: Record<string, Verdict>) {
  const byId = new Map(contenders.map((c) => [c.id, c]));
  const rounds = Math.max(1, Math.round(Math.log2(Math.max(2, contenders.length))));
  const all: Match[][] = [];

  const field: (Contender | undefined)[] = Array.from(
    { length: 2 ** rounds },
    (_, i) => contenders[i],
  );
  let centers = field.map(
    (_, s) =>
      Math.floor(s / 2) * (2 * SLOT + PAIR + MATCH_GAP) + (s % 2) * (SLOT + PAIR) + SLOT / 2,
  );
  let entrants = field;
  for (let r = 0; r < rounds; r++) {
    const row: Match[] = [];
    const next: (Contender | undefined)[] = [];
    const nextCenters: number[] = [];
    for (let m = 0; m < entrants.length / 2; m++) {
      const key = `${r}:${m}`;
      const a = entrants[2 * m];
      const b = entrants[2 * m + 1];
      const verdict = a && b ? verdicts[key] : undefined;

      const bye = r === 0 && !a !== !b;
      const winner = bye
        ? (a ?? b)
        : verdict && (verdict.winner === a?.id || verdict.winner === b?.id)
          ? byId.get(verdict.winner)
          : undefined;
      const ya = centers[2 * m];
      const yb = centers[2 * m + 1];
      row.push({ key, round: r, index: m, a, b, verdict, winner, ya, yb });
      next.push(winner);
      nextCenters.push((ya + yb) / 2);
    }
    all.push(row);
    entrants = next;
    centers = nextCenters;
  }
  const final = all[rounds - 1][0];
  const height = 2 ** (rounds - 1) * (2 * SLOT + PAIR) + (2 ** (rounds - 1) - 1) * MATCH_GAP;
  return { rounds: all, champion: final.winner, height };
}

const link = (x1: number, y1: number, x2: number, y2: number) => {
  const mx = (x1 + x2) / 2;
  if (Math.abs(y1 - y2) < 1) return `M${x1} ${y1}H${x2}`;
  const s = Math.sign(y2 - y1);
  const r = Math.min(RADIUS, Math.abs(y2 - y1) / 2, (x2 - x1) / 2);
  return `M${x1} ${y1}H${mx - r}Q${mx} ${y1} ${mx} ${y1 + s * r}V${y2 - s * r}Q${mx} ${y2} ${mx + r} ${y2}H${x2}`;
};

const lineVariants = cva(
  "fill-none [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round] transition-[stroke] duration-300 motion-reduce:transition-none",
  {
    variants: {
      state: {
        open: "stroke-border forced-colors:stroke-[GrayText]",
        won: "stroke-input forced-colors:stroke-[CanvasText]",
        lost: "stroke-border [stroke-dasharray:2_4] forced-colors:stroke-[GrayText]",
      },
    },
  },
);

const matchButtonClass =
  "group/match z-[1] rounded-[11px] border-0 bg-transparent p-0 text-start cursor-pointer [-webkit-tap-highlight-color:transparent] transition-opacity duration-200 disabled:cursor-default focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[dim]:opacity-45 motion-reduce:transition-none";

const BracketMark = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M2 3.5h3.5v9H2M5.5 8h3.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.45"
    />
    <rect x="9.5" y="5.6" width="5" height="4.8" rx="1.4" fill="currentColor" />
  </svg>
);

const Check = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M5 14.5C5 14.5 6.5 14.5 8.5 18C8.5 18 14.06 8.83 19 7"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="3"
    />
  </svg>
);

const Spinner = () => (
  <svg
    className="block flex-none motion-safe:animate-[spin_900ms_linear_infinite]"
    width="10"
    height="10"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
    <path
      d="M12 3.5A8.5 8.5 0 0 1 20.5 12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="3"
    />
  </svg>
);

const Cup = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" fill="currentColor" />
    <path
      d="M7 6H4.5v1.5A3.5 3.5 0 0 0 8 11M17 6h2.5v1.5A3.5 3.5 0 0 1 16 11M12 14v4M8.5 20h7"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

export function JudgeBracket({
  contenders,
  verdicts = {},
  judging,
  judge,
  task,
  onPick,
  title = "Judge",
  className,
}: JudgeBracketProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { rounds, champion, height } = build(contenders, verdicts);
  const R = rounds.length;
  const cols = R;
  const colW = width ? Math.floor((width - (cols - 1) * COL_GAP) / cols) : 0;
  const narrow = width > 0 && colW < COL_MIN;
  const colX = (r: number) => r * (colW + COL_GAP);
  const matches = rounds.flat();
  const done = matches.filter((m) => m.winner).length;
  const live = matches.find((m) => m.key === judging && m.a && m.b && !m.winner);
  const current = rounds.findIndex((row) => row.some((m) => !m.winner));

  const [picked, setPicked] = useState<string | null>(null);
  const shown =
    matches.find((m) => m.key === picked) ??
    live ??
    (champion ? rounds[R - 1][0] : (matches.filter((m) => m.winner).pop() ?? matches[0]));

  const focusMatch = (key: string) =>
    boxRef.current?.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus();
  const onKey = (e: KeyboardEvent<HTMLElement>, m: Match) => {
    let to: string | undefined;
    if (e.key === "ArrowDown") to = rounds[m.round][m.index + 1]?.key;
    else if (e.key === "ArrowUp") to = rounds[m.round][m.index - 1]?.key;
    else if (e.key === "ArrowRight") to = rounds[m.round + 1]?.[Math.floor(m.index / 2)]?.key;
    else if (e.key === "ArrowLeft") to = rounds[m.round - 1]?.[m.index * 2]?.key;
    else if (e.key === "Escape" && picked) {
      e.preventDefault();
      setPicked(null);
      return;
    }
    if (!to) return;
    e.preventDefault();
    focusMatch(to);
  };
  const toggle = (m: Match) => setPicked(picked === m.key ? null : m.key);

  const panelRef = useRef<HTMLDivElement>(null);
  const [panelH, setPanelH] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    setPanelH(el.offsetHeight);
    const ro = new ResizeObserver(() => setPanelH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown?.key]);

  const label = (m: Match) => {
    const name = `${roundName(m.round, R)}${rounds[m.round].length > 1 ? ` ${m.index + 1}` : ""}`;
    if (m.round === 0 && !m.a !== !m.b)
      return `${name}: ${(m.a ?? m.b)!.name} moves on without an opponent`;
    return `${name}: ${m.a?.name ?? "to be decided"} against ${m.b?.name ?? "to be decided"}${
      m.winner ? `, ${m.winner.name} won` : m === live ? ", being judged" : ""
    }`;
  };

  const slot = (m: Match, side: "a" | "b") => {
    const c = m[side];
    const won = !!c && m.winner?.id === c.id;
    const lost = !!c && !!m.winner && !won;
    const score = m.verdict?.scores?.[side === "a" ? 0 : 1];
    const champ = won && m.round === R - 1;
    const isLive = m === live;
    const isPressed = shown === m;

    return (
      <span
        data-slot="judge-bracket-slot"
        className={cn(
          "relative flex items-center rounded-lg bg-card shadow-card transition-[box-shadow,background-color] duration-300 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
          narrow ? "h-9" : "h-10",
          !c &&
            "border border-dashed border-input/70 bg-foreground/[0.015] shadow-none forced-colors:border-[GrayText]",
          lost && "bg-transparent shadow-[0_0_0_0.5px_var(--border)]",
          c &&
            !champ &&
            "[@media(hover:hover)]:group-hover/match:shadow-[0_0_0_0.5px_var(--input),0_2px_6px_-2px_rgb(0_0_0/0.12)] dark:[@media(hover:hover)]:group-hover/match:shadow-[0_0_0_0.5px_var(--input),0_2px_6px_-2px_rgb(0_0_0/0.5)]",
          c &&
            isPressed &&
            !champ &&
            "shadow-[0_0_0_0.5px_var(--input),0_2px_6px_-2px_rgb(0_0_0/0.12)] dark:shadow-[0_0_0_0.5px_var(--input),0_2px_6px_-2px_rgb(0_0_0/0.5)]",
          champ &&
            "shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--info)_35%,transparent),0_2px_8px_-3px_color-mix(in_srgb,var(--info)_28%,transparent)] dark:shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--info)_45%,transparent),0_2px_8px_-3px_rgba(0,0,0,0.5)]",
        )}
        data-side={side}
        data-won={won ? "" : undefined}
        data-lost={lost ? "" : undefined}
        data-champ={champ ? "" : undefined}
        data-empty={c ? undefined : ""}
        style={
          champ
            ? ({
                "--jbc-rounds": R,
                transitionDelay: `${Math.max(0, R * 320 - 320)}ms`,
              } as CSSProperties)
            : undefined
        }
      >
        {c ? (
          <span
            data-slot="judge-bracket-slot-in"
            className={cn(
              "flex w-full min-w-0 items-center",
              narrow ? "gap-1.5 px-2" : "gap-[7px] ps-2.5 pe-[9px]",
              m.round > 0 &&
                (narrow
                  ? "motion-safe:animate-[fade-in_420ms_cubic-bezier(0.32,0.72,0.24,1)_both]"
                  : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-7 motion-safe:[&:dir(rtl)]:slide-in-from-right-7 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"),
            )}
            key={c.id}
            data-arrive={m.round > 0 ? "" : undefined}
          >
            {c.icon && (
              <span
                data-slot="judge-bracket-tile"
                className={cn(
                  "grid size-[18px] flex-none place-items-center rounded-[5px] bg-card shadow-xs transition-[filter,opacity] duration-300 motion-reduce:transition-none [&_svg]:block [&_svg]:size-[11px] [&_svg]:flex-none",
                  lost && "opacity-60 grayscale",
                  narrow && champ && "hidden",
                )}
              >
                {c.icon}
              </span>
            )}
            <span
              data-slot="judge-bracket-name"
              className={cn(
                "flex-1 min-w-0 truncate leading-[18px] font-medium transition-colors duration-300 motion-reduce:transition-none",
                narrow ? "text-xs" : "text-[12.5px]",
                lost ? "text-muted-foreground" : "text-foreground",
                isLive &&
                  "motion-safe:bg-[linear-gradient(90deg,var(--foreground)_0_40%,color-mix(in_srgb,var(--foreground)_28%,transparent)_50%,var(--foreground)_60%_100%)] motion-safe:bg-[length:250%_100%] motion-safe:bg-clip-text motion-safe:text-transparent motion-safe:animate-[shimmer_900ms_linear_infinite]",
              )}
              dir="auto"
              title={c.name}
            >
              {c.name}
            </span>
            {champ && (
              <span
                data-slot="judge-bracket-cup"
                className="grid size-[18px] flex-none place-items-center rounded-[5px] bg-info-soft text-info motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                style={{ animationDelay: `${Math.max(0, R * 320 - 200)}ms` }}
                aria-label="Winner"
              >
                <Cup />
              </span>
            )}
            {score !== undefined && !narrow ? (
              <span
                data-slot="judge-bracket-score"
                className={cn(
                  "flex-none text-[11.5px] leading-4 tabular-nums",
                  won ? "font-medium text-foreground" : "text-muted-foreground",
                )}
              >
                {fmt(score)}
              </span>
            ) : won && !champ && !narrow ? (
              <span
                data-slot="judge-bracket-won"
                className="grid size-3.5 flex-none place-items-center rounded-full bg-muted text-muted-foreground"
              >
                <Check />
              </span>
            ) : null}
          </span>
        ) : m.round === 0 && m.winner ? (
          <span className="px-2.5 text-[11.5px] leading-4 text-muted-foreground">No opponent</span>
        ) : null}
      </span>
    );
  };

  return (
    <div
      data-slot="judge-bracket"
      className={cn(
        "relative box-border w-full font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased",
        className,
      )}
      data-narrow={narrow ? "" : undefined}
      data-picking={picked ? "" : undefined}
    >
      <header
        data-slot="judge-bracket-header"
        className="flex min-w-0 flex-wrap items-center gap-2 px-0.5 pb-3"
      >
        <span
          data-slot="judge-bracket-mark"
          className="grid w-4 flex-none place-items-center text-muted-foreground [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none"
        >
          <BracketMark />
        </span>
        <span className="flex-none font-medium whitespace-nowrap text-foreground">{title}</span>
        {task && (
          <span
            className="min-w-0 flex-[0_1_auto] truncate text-muted-foreground"
            dir="auto"
            title={task}
          >
            {task}
          </span>
        )}
        <span
          data-slot="judge-bracket-live"
          className="ms-auto inline-flex h-[18px] flex-none items-center gap-1 rounded-[4px] bg-info-soft ps-1 pe-1.5 text-[11px] leading-4 font-medium whitespace-nowrap text-info opacity-0 transition-opacity duration-200 data-[on]:opacity-100 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
          data-on={live ? "" : undefined}
          aria-hidden={live ? undefined : true}
        >
          <Spinner />
          Judging
        </span>
        <span
          data-slot="judge-bracket-summary"
          className="ms-auto max-w-full truncate text-end text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums"
          aria-live="polite"
        >
          {champion
            ? `${champion.name} wins`
            : current >= 0
              ? `${roundName(current, R)} · ${done}/${matches.length}`
              : `${done}/${matches.length}`}
        </span>
      </header>

      <div
        ref={boxRef}
        data-slot="judge-bracket-bracket"
        className={cn("relative", narrow ? "mt-0 grid gap-3.5" : "mt-[22px]")}
        role="group"
        aria-label={`${contenders.length} attempts${judge ? `, judged by ${judge}` : ""}`}
        style={narrow ? undefined : { height }}
      >
        {!narrow && width > 0 && (
          <>
            <div data-slot="judge-bracket-rounds" aria-hidden="true">
              {rounds
                .map((_, r) => roundName(r, R))
                .map((n, i) => (
                  <span
                    key={n + i}
                    className="absolute -top-[22px] truncate text-[10px] leading-[14px] font-medium tracking-[0.5px] uppercase text-muted-foreground transition-colors duration-300 data-[on]:text-muted-foreground motion-reduce:transition-none"
                    style={{ left: colX(i), width: colW }}
                    data-on={i === current ? "" : undefined}
                  >
                    {n}
                  </span>
                ))}
            </div>

            <svg
              data-slot="judge-bracket-lines"
              className="pointer-events-none absolute top-0 left-0 block flex-none overflow-visible"
              width={width}
              height={height}
              aria-hidden="true"
            >
              {matches
                .filter((m) => m.round < R - 1)
                .map((m) => {
                  const x1 = colX(m.round) + colW;
                  const x2 = colX(m.round + 1);
                  const y2 = (m.ya + m.yb) / 2;
                  return (["a", "b"] as const).map((side) => {
                    const c = m[side];
                    const st = !m.winner ? "open" : m.winner.id === c?.id ? "won" : "lost";
                    return (
                      <path
                        key={`${m.key}${side}`}
                        className={lineVariants({ state: st })}
                        data-state={st}
                        d={link(x1, side === "a" ? m.ya : m.yb, x2, y2)}
                      />
                    );
                  });
                })}
              {champion &&
                matches
                  .filter((m) => m.winner?.id === champion.id && m.round < R - 1)
                  .map((m) => {
                    const side = m.a?.id === champion.id ? "a" : "b";
                    return (
                      <path
                        key={`${m.key}:path`}
                        data-slot="judge-bracket-path"
                        className="fill-none stroke-info [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round] [stroke-dasharray:1] [stroke-dashoffset:0] motion-safe:animate-[stroke-draw_420ms_cubic-bezier(0.32,0.72,0.24,1)_both] forced-colors:stroke-[Highlight]"
                        d={link(
                          colX(m.round) + colW,
                          side === "a" ? m.ya : m.yb,
                          colX(m.round + 1),
                          (m.ya + m.yb) / 2,
                        )}
                        pathLength={1}
                        style={{ animationDelay: `${m.round * 320}ms` }}
                      />
                    );
                  })}
            </svg>

            {matches.map((m) => (
              <button
                key={m.key}
                type="button"
                data-slot="judge-bracket-match"
                className={cn(matchButtonClass, "absolute flex flex-col justify-between")}
                data-key={m.key}
                data-live={m === live ? "" : undefined}
                data-dim={picked && picked !== m.key ? "" : undefined}
                aria-pressed={shown === m}
                aria-label={!m.a && !m.b ? label(m) : undefined}
                aria-description={m.a || m.b ? label(m) : undefined}
                disabled={!m.a && !m.b}
                style={
                  {
                    left: colX(m.round),
                    top: m.ya - SLOT / 2,
                    width: colW,
                    height: m.yb - m.ya + SLOT,
                  } as CSSProperties
                }
                onClick={() => toggle(m)}
                onKeyDown={(e) => onKey(e, m)}
              >
                {slot(m, "a")}
                {slot(m, "b")}
              </button>
            ))}
          </>
        )}

        {narrow &&
          rounds.map((row, r) => (
            <div
              key={r}
              data-slot="judge-bracket-list"
              className="grid gap-1.5"
              data-on={r === current ? "" : undefined}
            >
              <span className="text-[10px] leading-[14px] font-medium tracking-[0.5px] uppercase text-muted-foreground">
                {roundName(r, R)}
              </span>
              {row.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  data-slot="judge-bracket-match"
                  className={cn(
                    matchButtonClass,
                    "relative grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-1.5",
                  )}
                  data-key={m.key}
                  data-live={m === live ? "" : undefined}
                  data-dim={picked && picked !== m.key ? "" : undefined}
                  aria-pressed={shown === m}
                  aria-label={!m.a && !m.b ? label(m) : undefined}
                  aria-description={m.a || m.b ? label(m) : undefined}
                  disabled={!m.a && !m.b}
                  onClick={() => toggle(m)}
                  onKeyDown={(e) => {
                    const flat = matches.indexOf(m);
                    const to =
                      e.key === "ArrowDown"
                        ? matches[flat + 1]
                        : e.key === "ArrowUp"
                          ? matches[flat - 1]
                          : undefined;
                    if (e.key === "Escape" && picked) {
                      e.preventDefault();
                      setPicked(null);
                    } else if (to) {
                      e.preventDefault();
                      focusMatch(to.key);
                    }
                  }}
                >
                  {slot(m, "a")}
                  {slot(m, "b")}
                </button>
              ))}
            </div>
          ))}
      </div>

      {shown && (
        <section
          data-slot="judge-bracket-panel"
          className="mt-[18px] overflow-hidden rounded-xl border border-border/70 bg-card shadow-card transition-[height] duration-[280ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none forced-colors:border-[CanvasText]"
          aria-label="Match"
          aria-live="polite"
          style={{ height: panelH }}
        >
          <div
            data-slot="judge-bracket-panel-in"
            className="grid gap-2.5 px-3.5 py-3 motion-safe:animate-[fade-in_220ms_ease_both]"
            ref={panelRef}
            key={shown.key}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex-none font-medium text-foreground">
                {roundName(shown.round, R)}
                {rounds[shown.round].length > 1 ? ` ${shown.index + 1}` : ""}
              </span>
              <span className="ms-auto min-w-0 truncate text-xs leading-4 text-muted-foreground">
                {shown === live
                  ? `${judge ?? "The judge"} is comparing…`
                  : shown.winner
                    ? judge
                      ? `Judged by ${judge}`
                      : "Judged"
                    : "Not judged yet"}
              </span>
            </div>
            <div
              data-slot="judge-bracket-versus"
              className={cn(
                "grid gap-2",
                narrow ? "grid-cols-1" : "grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
              )}
            >
              {(["a", "b"] as const).map((side) => {
                const c = shown[side];
                const won = !!c && shown.winner?.id === c.id;
                const lost = !!c && !!shown.winner && !won;
                const score = shown.verdict?.scores?.[side === "a" ? 0 : 1];
                return (
                  <div
                    key={side}
                    data-slot="judge-bracket-answer"
                    className="grid min-w-0 content-start gap-1 rounded-[9px] bg-muted/50 px-2.5 pt-[9px] pb-2.5 shadow-[inset_0_0_0_0.5px_var(--border)] transition-opacity duration-300 data-[lost]:opacity-60 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                    data-won={won ? "" : undefined}
                    data-lost={lost ? "" : undefined}
                  >
                    <div className="flex min-w-0 items-center gap-[7px]">
                      {c?.icon && (
                        <span className="grid size-[18px] flex-none place-items-center rounded-[5px] bg-card shadow-xs [&_svg]:block [&_svg]:size-[11px] [&_svg]:flex-none">
                          {c.icon}
                        </span>
                      )}
                      <span
                        className="flex-1 min-w-0 truncate text-[12.5px] leading-[18px] font-medium text-foreground"
                        dir="auto"
                      >
                        {c?.name ?? "To be decided"}
                      </span>
                      {won && (
                        <span
                          data-slot="judge-bracket-badge"
                          className="inline-flex h-4 flex-none items-center rounded-[4px] bg-info-soft px-[5px] text-[10.5px] leading-4 font-medium whitespace-nowrap text-info motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                        >
                          Winner
                        </span>
                      )}
                      {score !== undefined && (
                        <span
                          className={cn(
                            "flex-none text-[11.5px] leading-4 tabular-nums",
                            won ? "font-medium text-foreground" : "text-muted-foreground",
                          )}
                        >
                          {fmt(score)}
                        </span>
                      )}
                    </div>
                    {c?.meta && (
                      <span className="text-[11px] leading-4 text-muted-foreground tabular-nums">
                        {c.meta}
                      </span>
                    )}
                    <p
                      data-slot="judge-bracket-output"
                      className="m-0 max-h-[72px] overflow-auto overscroll-contain rounded-[4px] text-xs leading-[18px] whitespace-pre-line text-muted-foreground wrap-anywhere outline-none [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      dir="auto"
                      tabIndex={c?.output ? 0 : undefined}
                      aria-label={c?.output ? `Answer of ${c.name}` : undefined}
                    >
                      {c?.output ??
                        (c
                          ? "No output given."
                          : contenders.length
                            ? "Waits for the round before."
                            : "No attempts yet.")}
                    </p>
                  </div>
                );
              })}
            </div>
            {shown.verdict?.reason && (
              <p
                className="m-0 text-[12.5px] leading-[18px] text-muted-foreground wrap-anywhere"
                dir="auto"
              >
                {shown.verdict.reason}
              </p>
            )}
            {onPick && champion && shown === rounds[R - 1][0] && (
              <div className="flex justify-end">
                <button
                  type="button"
                  data-slot="judge-bracket-pick-button"
                  className="inline-flex h-6 cursor-pointer items-center rounded-sm border-0 bg-primary px-[9px] text-xs font-medium whitespace-nowrap text-primary-foreground [-webkit-tap-highlight-color:transparent] transition-[opacity,transform] duration-[160ms] hover:opacity-88 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:px-3 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]"
                  onClick={() => onPick(champion)}
                >
                  Use {champion.name}
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
