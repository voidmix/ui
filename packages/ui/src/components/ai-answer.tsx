"use client";

import { memo, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { readReducedMotion as reducedMotion } from "../internal/reduced-motion";

export type AnswerSource = {
  title: string;
  name: string;
  href?: string;
  icon?: ReactNode;
  snippet?: string;
};

export type AIAnswerProps = {
  question?: string;
  sources: AnswerSource[];
  answer: string;
  streaming?: boolean;
  animate?: boolean;
  speed?: number;
  followUps?: string[];
  onFollowUp?: (question: string) => void;
  onRegenerate?: () => void;
  onStop?: () => void;
  onFeedback?: (value: "up" | "down", reason?: string) => void;
  feedbackReasons?: string[];
  onCopy?: (text: string) => void;
  className?: string;
};

type Token =
  | { i: number; kind: "word"; text: string; bold?: boolean }
  | { i: number; kind: "cite"; ids: number[] };
type Block = { kind: "p"; tokens: Token[] } | { kind: "ul"; items: Token[][] };
type Phase = "reading" | "writing" | "done" | "stopped";

function parse(text: string, sourceCount: number) {
  let i = 0;
  const line = (s: string) => {
    const tokens: Token[] = [];
    for (const part of s.split(/(\*\*[^*]+\*\*|\[\d+(?:\s*,\s*\d+)*\])/)) {
      if (!part) continue;
      const cite = part.match(/^\[([\d,\s]+)\]$/);
      if (cite) {
        const ids = cite[1]
          .split(",")
          .map((n) => Number(n) - 1)
          .filter((n) => n >= 0 && n < sourceCount);
        if (!ids.length) continue;
        const last = tokens[tokens.length - 1];
        if (last?.kind === "cite") last.ids = [...new Set([...last.ids, ...ids])];
        else tokens.push({ i: i++, kind: "cite", ids });
        continue;
      }
      const bold = part.startsWith("**");
      for (const word of (bold ? part.slice(2, -2) : part).match(/\S+\s*|\s+/g) ?? []) {
        const last = tokens[tokens.length - 1];
        if (!word.trim()) {
          if (last?.kind === "word") last.text += word;
          continue;
        }
        tokens.push({ i: i++, kind: "word", text: word, bold });
      }
    }
    return tokens;
  };
  const blocks: Block[] = [];
  for (const chunk of text.split(/\n\s*\n/)) {
    const lines = chunk.split("\n").filter((l) => l.trim());
    if (!lines.length) continue;
    if (lines.every((l) => /^\s*[-*]\s/.test(l))) {
      blocks.push({ kind: "ul", items: lines.map((l) => line(l.replace(/^\s*[-*]\s/, ""))) });
    } else {
      blocks.push({ kind: "p", tokens: line(lines.join(" ")) });
    }
  }
  return { blocks, total: i };
}

function plain(text: string, sources: AnswerSource[]) {
  const body = text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\s*\[(\d+(?:\s*,\s*\d+)*)\]/g, (_, ids: string) => ` [${ids.replace(/\s/g, "")}]`)
    .trim();
  if (!sources.length) return body;
  return `${body}\n\nSources:\n${sources.map((s, i) => `[${i + 1}] ${s.title}${s.href ? ` – ${s.href}` : ""}`).join("\n")}`;
}

const Glyph = ({ d, solid, className }: { d: string; solid?: boolean; className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    className={cn(
      "block size-4 flex-none",
      solid
        ? "fill-current stroke-none"
        : "fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1]",
      className,
    )}
    data-solid={solid || undefined}
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

const icons = {
  copy: "M5.5 2A1.5 1.5 0 0 0 4 3.5V4h5A3 3 0 0 1 12 7v5h.5a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 12.5 2h-7ZM3.5 5A1.5 1.5 0 0 0 2 6.5v6A1.5 1.5 0 0 0 3.5 14H9a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 9 5H3.5Z",
  check:
    "M1.5 8a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0Zm8.9-1.2a.5.5 0 0 0-.8-.6L7.44 9.23 6.35 8.15a.5.5 0 1 0-.7.7l1.5 1.5a.5.5 0 0 0 .76-.06l2.5-3.5Z",
  redo: "M13 8a5 5 0 1 1-1.46-3.54M13 2.5v2.5h-2.5",
  thumb:
    "M4.5 7v6.5H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h1.5Zm1 6.5h5.95a1.5 1.5 0 0 0 1.47-1.2l.86-4.3A1.5 1.5 0 0 0 12.31 6.2H9.5l.42-2.08A1.4 1.4 0 0 0 7.3 3.1L5.5 6.8v6.7Z",
  chevron:
    "M10.85 7.65a.5.5 0 0 1 0 .7L7.2 12a.5.5 0 0 1-.7-.7L9.79 8 6.5 4.7a.5.5 0 1 1 .7-.7l3.65 3.65Z",
};

function AssistantMark({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className="block size-4 flex-none overflow-visible fill-info"
      aria-hidden="true"
    >
      <path
        className={cn(
          "[transform-box:fill-box] origin-center",
          active && "motion-safe:animate-[pulse-soft_1.4s_ease-in-out_infinite]",
        )}
        d="M6.5 2.2c.2 0 .36.14.4.33.53 2.6 1.4 3.48 4 4.02a.4.4 0 0 1 0 .79c-2.6.53-3.47 1.4-4 4a.4.4 0 0 1-.8 0c-.53-2.6-1.4-3.47-4-4a.4.4 0 0 1 0-.79c2.6-.54 3.47-1.42 4-4.02a.4.4 0 0 1 .4-.33Z"
      />
      <path
        className={cn(
          "[transform-box:fill-box] origin-center",
          active && "motion-safe:animate-[blink_1.4s_ease-in-out_infinite]",
        )}
        d="M12 9.6c.12 0 .22.08.25.2.28 1.3.72 1.75 2.03 2.03a.25.25 0 0 1 0 .49c-1.31.28-1.75.72-2.03 2.03a.25.25 0 0 1-.5 0c-.28-1.31-.72-1.75-2.03-2.03a.25.25 0 0 1 0-.49c1.31-.28 1.75-.73 2.03-2.03a.25.25 0 0 1 .25-.2Z"
      />
    </svg>
  );
}

const READ_MS = 700;
const CARD_MS = 90;
const STAGGER = 12;
const count = new Intl.NumberFormat("en");

const took = (s: number) => {
  if (s < 60) return `${s}s`;
  const t = Math.round(s);
  if (t < 3600) return `${Math.floor(t / 60)}m ${String(t % 60).padStart(2, "0")}s`;
  return `${Math.floor(t / 3600)}h ${String(Math.floor((t % 3600) / 60)).padStart(2, "0")}m`;
};

const ACTION_BTN_CLS =
  "grid size-7 cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color,box-shadow] duration-150 hover:bg-muted/50 hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-border/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-9 forced-colors:border forced-colors:border-[ButtonText]";

export function AIAnswer({
  question,
  sources,
  answer,
  streaming = false,
  animate = true,
  speed = 38,
  followUps = [],
  onFollowUp,
  onRegenerate,
  onStop,
  onFeedback,
  feedbackReasons = ["Not accurate", "Wrong source", "Too long", "Out of date"],
  onCopy,
  className,
}: AIAnswerProps) {
  const { blocks, total } = useMemo(() => parse(answer, sources.length), [answer, sources.length]);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<Phase>("reading");
  const [shown, setShown] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [vote, setVote] = useState<"up" | "down" | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pop, setPop] = useState<{
    ids: number[];
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const [hoverSource, setHoverSource] = useState<number | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const started = useRef(0);
  const prevAnswer = useRef(answer);
  const closeTimer = useRef(0);
  const popId = useId();

  const finished = phase === "done" || phase === "stopped";
  const instant = !animate || reducedMotion();
  const rate = Number.isFinite(speed) && speed > 0 ? speed : 38;

  useEffect(() => {
    if (!answer.startsWith(prevAnswer.current)) setRun((r) => r + 1);
    prevAnswer.current = answer;
  }, [answer]);

  useEffect(() => {
    started.current = performance.now();
    progress.current = 0;
    setShown(0);
    setVote(null);
    setReason(null);
    setCopied(false);
    setPop(null);
    if (instant) {
      progress.current = Infinity;
      setPhase("writing");
      return;
    }
    setPhase("reading");
    const t = window.setTimeout(
      () => setPhase("writing"),
      sources.length ? READ_MS + Math.min(sources.length, STAGGER) * CARD_MS : 0,
    );
    return () => clearTimeout(t);
  }, [run]);

  useEffect(() => {
    if (phase !== "writing") return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      progress.current = Math.min(total, progress.current + ((now - last) / 1000) * rate);
      last = now;
      setShown(Math.floor(progress.current));
      if (progress.current >= total && !streaming) {
        setSeconds(Math.max(0.1, Math.round((performance.now() - started.current) / 100) / 10));
        setPhase("done");
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase, total, streaming, rate]);

  useLayoutEffect(() => {
    const card = cardRef.current;
    const inner = innerRef.current;
    if (!card || !inner) return;
    const set = () => (card.style.height = `${inner.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  const openPop = (ids: number[], el: HTMLElement) => {
    clearTimeout(closeTimer.current);
    const root = rootRef.current;
    if (!root) return;
    const box = root.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const width = Math.min(300, box.width - 16);
    const left = Math.max(
      8,
      Math.min(box.width - width - 8, r.left - box.left + r.width / 2 - width / 2),
    );
    setPop({ ids, left, top: r.bottom - box.top + 6, width });
  };
  const closePop = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setPop(null), 140);
  };

  const lit = new Set(pop ? pop.ids : hoverSource !== null ? [hoverSource] : []);

  const copy = () => {
    const text = plain(answer, sources);
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    onCopy?.(text);
  };
  const stop = () => {
    setSeconds(Math.max(0.1, Math.round((performance.now() - started.current) / 100) / 10));
    setPhase("stopped");
    onStop?.();
  };
  const regenerate = () => {
    setRun((r) => r + 1);
    onRegenerate?.();
  };
  const voteFor = (value: "up" | "down") => {
    const next = vote === value ? null : value;
    setVote(next);
    setReason(null);
    if (next === "up") onFeedback?.("up");
  };

  const status = copied
    ? "Copied"
    : vote === "up" || reason
      ? "Thanks for the feedback"
      : vote === "down"
        ? "What went wrong?"
        : phase === "stopped"
          ? "Stopped"
          : `Answered in ${took(seconds)}`;

  const label =
    phase === "reading"
      ? `Reading ${count.format(sources.length)} ${sources.length === 1 ? "source" : "sources"}`
      : phase === "writing"
        ? "Writing"
        : "Answer";

  const latest = useRef({ openPop, closePop, setPop, pop });
  latest.current = { openPop, closePop, setPop, pop };
  const chip = useMemo<ChipHandlers>(
    () => ({
      open: (ids, el) => latest.current.openPop(ids, el),
      close: () => latest.current.closePop(),
      toggle: (ids, el) =>
        latest.current.pop?.ids === ids
          ? latest.current.setPop(null)
          : latest.current.openPop(ids, el),
      dismiss: () => latest.current.setPop(null),
    }),
    [],
  );
  const litKey = [...lit].sort((a, b) => a - b).join(",");
  const reasonsOpen = vote === "down" && !reason;

  return (
    <div
      ref={rootRef}
      data-slot="ai-answer"
      className={cn(
        "@container relative box-border grid w-full max-w-[640px] grid-cols-[minmax(0,1fr)] font-sans text-[13px] leading-5 font-normal text-foreground antialiased",
        className,
      )}
      data-phase={phase}
      onMouseLeave={() => setHoverSource(null)}
    >
      <div
        data-slot="ai-answer-card"
        className="overflow-hidden rounded-lg border border-border/70 bg-card shadow-xs forced-colors:border-[CanvasText]"
      >
        <div
          ref={cardRef}
          data-slot="ai-answer-body"
          className="overflow-hidden transition-[height] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        >
          <div
            ref={innerRef}
            data-slot="ai-answer-inner"
            className="flow-root px-5 pt-5 pb-4 @max-[480px]:px-4 @max-[480px]:pt-4 @max-[480px]:pb-3.5"
          >
            {question && (
              <h3
                data-slot="ai-answer-question"
                className="m-0 mb-3.5 text-start text-[15px] leading-6 font-medium text-foreground [overflow-wrap:anywhere]"
                dir="auto"
              >
                {question}
              </h3>
            )}

            {sources.length > 0 && (
              <div
                data-slot="ai-answer-sources"
                className="-mx-5 flex gap-2 overflow-x-auto px-5 pt-0.5 pb-1 [scroll-padding:0_20px] no-scrollbar [mask-image:linear-gradient(90deg,transparent,transparent_6px,#000_20px,#000_calc(100%-120px),transparent_calc(100%-20px))] [&:dir(rtl)]:[mask-image:linear-gradient(270deg,transparent,transparent_6px,#000_20px,#000_calc(100%-120px),transparent_calc(100%-20px))] @max-[480px]:-mx-4 @max-[480px]:px-4 @max-[480px]:[scroll-padding:0_16px]"
                key={`s${run}`}
                aria-label="Sources"
                role="list"
              >
                {sources.map((s, i) => {
                  const isLit = lit.has(i);
                  const inner = (
                    <>
                      <span className="flex min-w-0 items-center gap-1.5 text-xs leading-4 text-muted-foreground">
                        {s.icon && (
                          <span
                            className="grid size-3.5 flex-none overflow-hidden rounded-[4px] ring-1 ring-border/70 [&[hidden]]:hidden [&>*]:size-full [&>*]:object-contain"
                            onErrorCapture={hideBroken}
                          >
                            {s.icon}
                          </span>
                        )}
                        <span className="min-w-0 flex-1 truncate" title={s.name}>
                          {s.name}
                        </span>
                        <span className="flex-none text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground/65 tabular-nums">
                          {i + 1}
                        </span>
                      </span>
                      <span
                        className="line-clamp-2 text-[13px] leading-5 font-medium text-foreground [overflow-wrap:anywhere]"
                        dir="auto"
                        title={s.title}
                      >
                        {s.title}
                      </span>
                    </>
                  );
                  const props = {
                    "data-slot": "ai-answer-source",
                    className: cn(
                      "flex w-[168px] flex-col gap-1 rounded-md border border-border/70 bg-card px-2.5 pt-2 pb-[9px] text-inherit no-underline shadow-xs transition-[background-color,box-shadow,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[460ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both motion-reduce:transition-none @max-[480px]:w-[150px] forced-colors:border-[CanvasText]",
                      s.href && "hover:bg-muted/40",
                      isLit && "border-foreground/20 bg-muted/45",
                    ),
                    "data-lit": isLit || undefined,
                    style: {
                      animationDelay: instant ? "0ms" : `${120 + Math.min(i, STAGGER) * CARD_MS}ms`,
                    },
                    onMouseEnter: () => setHoverSource(i),
                    onMouseLeave: () => setHoverSource(null),
                  };
                  return (
                    <div key={i} role="listitem" className="flex flex-none">
                      {s.href ? (
                        <a {...props} href={s.href} target="_blank" rel="noreferrer">
                          {inner}
                        </a>
                      ) : (
                        <div {...props}>{inner}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div
              data-slot="ai-answer-label"
              className="mt-4 mb-1.5 flex items-center gap-1.5 text-xs leading-4 text-muted-foreground"
            >
              <AssistantMark active={!finished} />
              <span
                key={label}
                className={cn(
                  "relative text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
                  !finished &&
                    "after:pointer-events-none after:absolute after:inset-0 after:whitespace-nowrap after:text-transparent after:bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.82)_50%,transparent_62%)] dark:after:bg-[linear-gradient(90deg,transparent_38%,#ffffff_50%,transparent_62%)] after:bg-[length:300%_100%] after:bg-[position:100%_0] after:bg-no-repeat after:bg-clip-text after:content-[attr(data-text)] motion-safe:after:animate-[shimmer_1.6s_linear_infinite]",
                )}
                data-text={label}
              >
                {label}
              </span>
            </div>

            <div
              data-slot="ai-answer-content"
              className="text-[13px] leading-5 text-foreground [overflow-wrap:anywhere] [&_li]:mb-1 [&_li]:ps-0.5 [&_li]:marker:text-muted-foreground/55 [&_p]:m-0 [&_p]:mb-2 [&_ul]:m-0 [&_ul]:mb-2 [&_ul]:ps-[18px] [&>:last-child]:mb-0"
              aria-busy={!finished}
            >
              {phase === "writing" && shown === 0 && (
                <p>
                  <span
                    className="ms-1 inline-block size-1.5 rounded-[1.5px] bg-info align-[0.1em] motion-safe:animate-[pulse-soft_1s_ease-in-out_infinite]"
                    aria-hidden="true"
                  />
                </p>
              )}
              {phase === "stopped" && shown === 0 && (
                <p className="text-muted-foreground">Stopped before answering.</p>
              )}
              {blocks.map((b, bi) => {
                const [first, end] = span(b);
                if (first >= shown) return null;
                return (
                  <AnswerBlock
                    key={`${run}-${bi}`}
                    block={b}
                    shown={Math.min(shown, end)}
                    caret={phase === "writing" && shown <= end}
                    lit={litKey}
                    popIds={pop?.ids ?? null}
                    popId={popId}
                    sources={sources}
                    chip={chip}
                  />
                );
              })}
            </div>

            {phase === "done" && followUps.length > 0 && (
              <div data-slot="ai-answer-followups" className="mt-4 grid grid-cols-[minmax(0,1fr)]">
                <span className="pb-1 text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground uppercase motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both">
                  Related
                </span>
                {followUps.map((q, i) => (
                  <button
                    key={i}
                    type="button"
                    data-slot="ai-answer-followup"
                    className="group/follow flex min-h-8 cursor-pointer items-center justify-between gap-3 border-0 border-t border-border/70 bg-transparent px-0 py-1.5 text-start text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both [@media(hover:none)_and_(pointer:coarse)]:min-h-11"
                    style={{ animationDelay: `${instant ? 0 : 80 + i * 60}ms` }}
                    onClick={() => onFollowUp?.(q)}
                  >
                    <span dir="auto" className="min-w-0 [overflow-wrap:anywhere]">
                      {q}
                    </span>
                    <Glyph
                      d={icons.chevron}
                      solid
                      className="text-muted-foreground/55 transition-[transform,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/follow:translate-x-0.5 group-hover/follow:text-foreground [&:dir(rtl)]:-scale-x-100 [&:dir(rtl)]:group-hover/follow:-translate-x-0.5 motion-reduce:transition-none"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div
          data-slot="ai-answer-foot"
          className="flex h-11 items-center justify-between gap-3 border-t border-border/70 ps-2 pe-3 [@media(hover:none)_and_(pointer:coarse)]:h-[52px]"
        >
          {finished ? (
            <div data-slot="ai-answer-actions" className="flex flex-none gap-0.5" key="actions">
              <button
                type="button"
                className={cn(ACTION_BTN_CLS, copied && "text-success hover:text-success")}
                aria-label={copied ? "Copied" : "Copy answer"}
                onClick={copy}
              >
                <Glyph
                  d={copied ? icons.check : icons.copy}
                  solid
                  className={
                    copied
                      ? "text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
                      : undefined
                  }
                />
              </button>
              <button
                type="button"
                className={cn(ACTION_BTN_CLS, "group/redo delay-[40ms]")}
                aria-label="Regenerate"
                onClick={regenerate}
              >
                <Glyph
                  d={icons.redo}
                  className="group-active/redo:rotate-120 group-active/redo:transition-transform group-active/redo:duration-300 group-active/redo:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:group-active/redo:transition-none"
                />
              </button>
              <button
                type="button"
                className={cn(ACTION_BTN_CLS, "delay-[80ms]")}
                aria-label="Good answer"
                aria-pressed={vote === "up"}
                onClick={() => voteFor("up")}
              >
                <Glyph d={icons.thumb} solid />
              </button>
              <button
                type="button"
                className={cn(ACTION_BTN_CLS, "delay-[120ms]")}
                aria-label="Bad answer"
                aria-pressed={vote === "down"}
                onClick={() => voteFor("down")}
              >
                <Glyph d={icons.thumb} solid className="-scale-y-100" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-slot="ai-answer-stop"
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm border border-border/80 bg-card ps-2 pe-2.5 text-[13px] font-medium text-foreground shadow-xs transition-colors duration-150 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-[34px] forced-colors:border-[ButtonText]"
              key="stop"
              onClick={stop}
            >
              <span className="mx-0.5 size-2 rounded-[2px] bg-foreground" aria-hidden="true" />
              Stop
            </button>
          )}
          {finished && (
            <span
              data-slot="ai-answer-status"
              className="min-w-0 truncate text-xs leading-4 whitespace-nowrap text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
              key={status}
              aria-live="polite"
              title={status}
            >
              {status.startsWith("Answered in ") ? (
                <>
                  <span className="@max-[330px]:hidden">Answered in </span>
                  {status.slice("Answered in ".length)}
                </>
              ) : (
                status
              )}
            </span>
          )}
        </div>

        <div
          data-slot="ai-answer-reasons"
          className={cn(
            "grid grid-cols-[minmax(0,1fr)] transition-[grid-template-rows,opacity] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            reasonsOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
          )}
          data-open={reasonsOpen}
        >
          <div
            className={cn(
              "-mt-1 flex min-h-0 flex-wrap gap-2 overflow-hidden px-3 pt-1",
              reasonsOpen && "pb-3",
            )}
          >
            {feedbackReasons.map((r, i) => (
              <button
                key={i}
                dir="auto"
                type="button"
                tabIndex={reasonsOpen ? 0 : -1}
                className="min-h-7 max-w-full cursor-pointer rounded-sm border-0 bg-transparent px-2.5 py-1 text-start text-[13px] font-medium text-muted-foreground [overflow-wrap:anywhere] ring-1 ring-inset ring-border/70 transition-[color,background-color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:min-h-[34px] [@media(hover:none)_and_(pointer:coarse)]:px-3 forced-colors:border forced-colors:border-[ButtonText]"
                onClick={() => {
                  setReason(r);
                  onFeedback?.("down", r);
                }}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {pop && (
        <div
          id={popId}
          role="tooltip"
          data-slot="ai-answer-popover"
          className="absolute z-20 grid gap-0.5 rounded-lg border border-border/70 bg-popover p-1 shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[200ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText]"
          style={{ left: pop.left, top: pop.top, width: pop.width }}
          onMouseEnter={() => clearTimeout(closeTimer.current)}
          onMouseLeave={closePop}
        >
          {pop.ids.map((id) => {
            const s = sources[id];
            return (
              <a
                key={id}
                data-slot="ai-answer-popover-item"
                className={cn(
                  "grid gap-0.5 rounded-sm px-2.5 pt-2 pb-[9px] text-inherit no-underline transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none",
                  s.href && "hover:bg-muted/50",
                )}
                href={s.href}
                target="_blank"
                rel="noreferrer"
                tabIndex={-1}
              >
                <span className="flex min-w-0 items-center gap-1.5 text-xs leading-4 text-muted-foreground">
                  {s.icon && (
                    <span
                      className="grid size-3.5 flex-none overflow-hidden rounded-[4px] ring-1 ring-border/70 [&[hidden]]:hidden [&>*]:size-full [&>*]:object-contain"
                      onErrorCapture={hideBroken}
                    >
                      {s.icon}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate">
                    {s.href ? s.href.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] : s.name}
                  </span>
                  <span className="flex-none text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground/65 tabular-nums">
                    {id + 1}
                  </span>
                </span>
                <span
                  className="text-[13px] leading-5 font-medium text-foreground [overflow-wrap:anywhere]"
                  dir="auto"
                >
                  {s.title}
                </span>
                {s.snippet && pop.ids.length === 1 && (
                  <span
                    className="line-clamp-3 text-xs leading-4 text-muted-foreground [overflow-wrap:anywhere]"
                    dir="auto"
                  >
                    {s.snippet}
                  </span>
                )}
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

type ChipHandlers = {
  open: (ids: number[], el: HTMLElement) => void;
  close: () => void;
  toggle: (ids: number[], el: HTMLElement) => void;
  dismiss: () => void;
};

const span = (b: Block): [number, number] => {
  const tokens = b.kind === "p" ? b.tokens : b.items.flat();
  return tokens.length ? [tokens[0].i, tokens[tokens.length - 1].i + 1] : [Infinity, Infinity];
};

const AnswerBlock = memo(function AnswerBlock({
  block,
  shown,
  caret,
  lit,
  popIds,
  popId,
  sources,
  chip,
}: {
  block: Block;
  shown: number;
  caret: boolean;
  lit: string;
  popIds: number[] | null;
  popId: string;
  sources: AnswerSource[];
  chip: ChipHandlers;
}) {
  const litSet = new Set(lit ? lit.split(",").map(Number) : []);
  const tokens = (list: Token[]) =>
    list.map((t) => {
      if (t.i >= shown) return null;
      const mark =
        caret && t.i === shown - 1 ? (
          <span
            className="ms-1 inline-block size-1.5 rounded-[1.5px] bg-info align-[0.1em] motion-safe:animate-[pulse-soft_1s_ease-in-out_infinite]"
            aria-hidden="true"
          />
        ) : null;
      if (t.kind === "word") {
        return (
          <span
            key={t.i}
            className={cn(
              "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-3 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
              t.bold && "font-medium text-foreground",
            )}
            data-bold={t.bold || undefined}
          >
            {t.text}
            {mark}
          </span>
        );
      }
      const first = sources[t.ids[0]];
      const names = t.ids.map((id) => sources[id].title).join(", ");
      const isLit = t.ids.some((id) => litSet.has(id));
      return (
        <span
          key={t.i}
          className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-3 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
        >
          <button
            type="button"
            data-slot="ai-answer-cite"
            className={cn(
              "relative me-px ms-[3px] inline-flex h-[18px] max-w-full cursor-pointer items-center gap-[3px] rounded-[5px] border-0 bg-muted px-1.5 align-[0.1em] text-[11px] leading-none font-medium text-muted-foreground ring-1 ring-inset ring-border/70 transition-[background-color,color] duration-150 hover:bg-muted-foreground/15 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:after:absolute [@media(hover:none)_and_(pointer:coarse)]:after:-inset-x-1 [@media(hover:none)_and_(pointer:coarse)]:after:-inset-y-2.5 [@media(hover:none)_and_(pointer:coarse)]:after:content-[''] forced-colors:border forced-colors:border-[ButtonText]",
              isLit && "bg-muted-foreground/15 text-foreground",
            )}
            title={names}
            data-lit={isLit || undefined}
            aria-description={`Source: ${names}`}
            aria-describedby={popIds === t.ids ? popId : undefined}
            onMouseEnter={(e) => chip.open(t.ids, e.currentTarget)}
            onMouseLeave={chip.close}
            onFocus={(e) => chip.open(t.ids, e.currentTarget)}
            onBlur={chip.close}
            onClick={(e) => chip.toggle(t.ids, e.currentTarget)}
            onKeyDown={(e) => e.key === "Escape" && chip.dismiss()}
          >
            <span className="min-w-0 truncate">{first.name}</span>
            {t.ids.length > 1 && (
              <span className="flex-none text-muted-foreground">+{t.ids.length - 1}</span>
            )}
          </button>
          {mark}
        </span>
      );
    });
  return block.kind === "p" ? (
    <p dir="auto">{tokens(block.tokens)}</p>
  ) : (
    <ul>
      {block.items.map((item, ii) =>
        item[0] && item[0].i < shown ? (
          <li key={ii} dir="auto">
            {tokens(item)}
          </li>
        ) : null,
      )}
    </ul>
  );
});

const hideBroken = (e: { currentTarget: HTMLElement }) => (e.currentTarget.hidden = true);
