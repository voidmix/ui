"use client";
import { useSchedule } from "../internal/use-schedule";

import { cva } from "class-variance-authority";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { getEventTarget } from "../lib/dom";
import { useCopyFeedback } from "../hooks/use-copy-feedback";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { StreamingCaret } from "../ui/streaming-caret";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/*
 * Response Stream – one assistant answer while it is written, with every state it goes through.
 *   · streaming: words arrive one by one (a half word waits until it is whole), the newest fade in from a light blur,
 *     a thin caret breathes at the end; a quiet Stop (Esc) sits in the footer
 *   · stopped: the text stays as far as it got, cut at a whole word; Continue writes on from exactly there, Dismiss fades it out
 *   · failed: the text so far stays, a calm line says what went wrong, Retry picks up where it failed
 *   · done: the caret goes, the footer shows copy, regenerate, the time it took and the tokens
 *   · steer and queued messages sent meanwhile sit as small chips above the answer; a steer leaves a quiet divider
 *     in the text where the answer changed course
 * The agent is the pixel mark from Collaboration Stream, twinkling while it writes. Icons follow Hugeicons (free).
 */

export type ResponseStatus = "streaming" | "stopped" | "failed" | "done";

export type ResponseSteer = {
  id: string;
  text: string;
  /** steer bends the running answer now; queued waits and becomes the next answer */
  kind: "steer" | "queued";
};

export type ResponseBend = {
  /** Where in `text` the answer changed course – a character offset */
  at: number;
  /** What it was steered with, shown on the divider */
  text?: string;
};

export type ResponseStreamProps = {
  /** The answer so far – keep appending while it streams; a trailing half word waits until it is whole */
  text: string;
  status: ResponseStatus;
  /** What went wrong, in one sentence – shown when status is "failed" */
  error?: string;
  /** Messages sent while it writes – steer and queued chips above the answer */
  steer?: ResponseSteer[];
  /** Places where a steer bent the answer – a quiet divider in the text */
  bends?: ResponseBend[];
  /** Who answers – the pixel mark is drawn from the id, in the color (blue when left out) */
  agent?: {
    id: string;
    name: string;
    color?: string;
  };
  /** Shown in the done footer */
  meta?: {
    tokens?: number;
    ms?: number;
  };
  onStop?: () => void;
  onContinue?: () => void;
  onRetry?: () => void;
  /** Called after the stopped answer has faded out */
  onDismiss?: () => void;
  onRemoveSteer?: (id: string) => void;
  /** Copy in the done footer – the visible text is copied to the clipboard as well */
  onCopy?: (text: string) => void;
  /** Regenerate in the done footer */
  onRegenerate?: () => void;
  /** Esc stops the answer while it streams (unless typing in a field) – on by default */
  escToStop?: boolean;
  className?: string;
};

type Block =
  | {
      kind: "text";
      words: {
        w: string;
        n: number;
      }[];
    }
  | {
      kind: "code";
      code: string;
      lang: string;
      n: number;
    };

const badgeVariants = cva(
  "inline-flex h-5 flex-none items-center gap-1 rounded-[5px] px-1.5 py-0 text-xs leading-4 font-medium whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      tone: {
        neutral: "bg-muted text-muted-foreground",
        blue: "bg-info-soft text-info",
        red: "bg-destructive-soft text-destructive",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

const ACTION_BTN_CLASS =
  "m-0 inline-flex h-7 flex-none cursor-pointer items-center gap-1.5 rounded-sm border border-border/70 bg-card ps-2 pe-2.5 font-[inherit] text-[13px] font-medium whitespace-nowrap text-foreground shadow-xs transition-[box-shadow,border-color,color,transform] duration-150 hover:border-input hover:bg-muted/40 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:min-h-8 forced-colors:border-[ButtonText] forced-colors:focus-visible:outline-[Highlight] dark:bg-secondary [-webkit-tap-highlight-color:transparent]";

const ICON_BTN_CLASS =
  "m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-8 forced-colors:border forced-colors:border-[ButtonText] forced-colors:focus-visible:outline-[Highlight] [-webkit-tap-highlight-color:transparent]";

/* ---------- The agent mark (from Collaboration Stream) ---------- */

function AgentMark({ id, color, busy }: { id: string; color?: string; busy?: boolean }) {
  return (
    <span
      data-slot="response-stream-mark"
      className="grid size-4 flex-none [grid-template-columns:repeat(3,_3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center]"
      data-busy={busy || undefined}
      style={color ? ({ "--rstrc-mark": color } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-[var(--rstrc-mark,var(--info))] transition-opacity duration-[240ms] motion-reduce:transition-none forced-colors:bg-[CanvasText]",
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

/* ---------- Icons: Hugeicons (free) shapes, 16px, drawn inline ---------- */

const Icon = ({ d, size = 16 }: { d: string; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

const I = {
  stop: "M5 9.5c0-2.12 0-3.18.66-3.84C6.32 5 7.38 5 9.5 5h5c2.12 0 3.18 0 3.84.66.66.66.66 1.72.66 3.84v5c0 2.12 0 3.18-.66 3.84-.66.66-1.72.66-3.84.66h-5c-2.12 0-3.18 0-3.84-.66C5 17.68 5 16.62 5 14.5v-5Z",
  play: "M18.89 12.85c-.35 1.34-2.02 2.29-5.36 4.19-3.23 1.83-4.84 2.75-6.14 2.38a3.2 3.2 0 0 1-1.42-.84C5 17.62 5 15.75 5 12s0-5.62.97-6.58a3.2 3.2 0 0 1 1.42-.84c1.3-.37 2.91.55 6.14 2.38 3.34 1.9 5.01 2.85 5.36 4.19.15.55.15 1.15 0 1.7Z",
  retry: "M20 12a8 8 0 1 1-2.34-5.66M20 4v4.5h-4.5",
  close: "M18 6 6 18M6 6l12 12",
  copy: "M9 15c0-2.83 0-4.24.88-5.12C10.76 9 12.17 9 15 9h1c2.83 0 4.24 0 5.12.88.88.88.88 2.3.88 5.12v1c0 2.83 0 4.24-.88 5.12-.88.88-2.3.88-5.12.88h-1c-2.83 0-4.24 0-5.12-.88C9 20.24 9 18.83 9 16v-1ZM17 9c0-2.96-.04-4.49-.9-5.53a3.5 3.5 0 0 0-.47-.47C14.52 2 12.85 2 9.5 2c-3.29 0-5 .03-6.03.97a3.5 3.5 0 0 0-.47.47C2 4.52 2 6.17 2 9.5c0 3.35 0 5.02.91 6.13.14.17.3.33.47.47.98.81 2.62.89 5.62.9",
  check: "M5 14.5s1.5 0 3.5 3.5c0 0 5.56-9.17 10.5-11",
  steer: "M4 20v-5a6 6 0 0 1 6-6h10m0 0-4-4m4 4-4 4",
  clock: "M12 8v4l2 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  alert: "M12 8v5m0 3.5v.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
};

/* ---------- Text: whole words only while it streams, code fences as blocks ---------- */

/** While an answer is still coming, a trailing half word waits; a stopped or failed answer ends at its last whole word */
function wholeWords(text: string, status: ResponseStatus) {
  if (status === "done" || !text || /\s$/.test(text)) return text;
  const trailing = text.match(/\S+$/)?.[0] ?? "";
  if (
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u.test(
      trailing,
    )
  )
    return text;
  const cut = text.length - trailing.length;
  return cut <= 0 ? (status === "streaming" ? "" : text) : text.slice(0, cut);
}

/** Splits text into running text and ``` code blocks; every word gets its number in the whole answer */
function parse(
  text: string,
  first: number,
): {
  blocks: Block[];
  next: number;
} {
  const blocks: Block[] = [];
  let n = first;
  const parts = text.split(/(```[^\n]*\n?[\s\S]*?(?:```|$))/g);
  for (const part of parts) {
    if (!part) continue;
    const fence = /^```([^\n]*)\n?([\s\S]*?)(```)?$/.exec(part);
    if (fence && part.startsWith("```")) {
      blocks.push({
        kind: "code",
        lang: fence[1].trim(),
        code: fence[2].replace(/\n$/, ""),
        n: n++,
      });
      continue;
    }
    // Blank lines around a code block or at the very start would leave empty rows – the gap between blocks does that job
    const trimmed = part.replace(/^\n+/, "").replace(/\n+(?=[ \t]*$)/, "");
    const words = (trimmed.match(/\s*\S+\s*/g) ?? []).map((w) => ({
      w,
      n: n++,
    }));
    if (words.length) {
      blocks.push({
        kind: "text",
        words,
      });
    }
  }
  return { blocks, next: n };
}

/** The newest words animate in; everything older is plain text, so a long answer stays light */
const LIVE_TAIL = 48;

const fmtTime = (ms: number) =>
  ms >= 60000
    ? `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`
    : `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)}s`;

const fmtTokens = (n: number) =>
  `${new Intl.NumberFormat("en-US", {
    notation: n >= 10000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(n)} tokens`;

export function ResponseStream({
  text = "",
  status,
  error,
  steer = [],
  bends = [],
  agent = {
    id: "assistant",
    name: "Assistant",
  },
  meta,
  onStop,
  onContinue,
  onRetry,
  onDismiss,
  onRemoveSteer,
  onCopy,
  onRegenerate,
  escToStop = true,
  className,
}: ResponseStreamProps) {
  const schedule = useSchedule();

  const shown = wholeWords(String(text ?? ""), status);
  const streaming = status === "streaming";

  // Segments between the places a steer bent the answer – a quiet divider between them
  // A bend lands on the start of a word – never in the middle of one
  const marks = bends
    .filter((b) => Number.isFinite(b.at) && b.at > 0 && b.at < shown.length)
    .map((b) => {
      let at = Math.round(b.at);
      while (at < shown.length && !/\s/.test(shown[at - 1])) at++;
      return { ...b, at };
    })
    .filter((b, i, all) => b.at < shown.length && all.findIndex((x) => x.at === b.at) === i)
    .sort((a, b) => a.at - b.at);

  const segments: {
    text: string;
    bend?: ResponseBend;
  }[] = [];
  let from = 0;
  for (const b of marks) {
    segments.push({
      text: shown.slice(from, b.at),
      bend: segments.length ? marks[segments.length - 1] : undefined,
    });
    from = b.at;
  }
  segments.push({
    text: shown.slice(from),
    bend: marks.length ? marks[marks.length - 1] : undefined,
  });

  let count = 0;
  const parsed = segments.map((s) => {
    const p = parse(s.text, count);
    count = p.next;
    return { ...s, blocks: p.blocks };
  });
  const total = count;

  // Esc stops a streaming answer – not while someone types in a field
  const stopRef = useRef(onStop);
  stopRef.current = onStop;
  useEffect(() => {
    if (!streaming || !escToStop) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const t = getEventTarget(e) as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      stopRef.current?.();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [streaming, escToStop]);

  // Screen readers hear whole sentences as they finish, never single words, and each status change once
  const [said, setSaid] = useState("");
  const spokenUpTo = useRef(0);
  useEffect(() => {
    if (shown.length < spokenUpTo.current) spokenUpTo.current = 0;
    const rest = shown.slice(spokenUpTo.current);
    // While it streams: up to the last finished sentence; once it rests: everything left
    const ends = status === "streaming" ? [...rest.matchAll(/[.!?…:](?=\s)|[。！？]/g)] : [];
    const end =
      status === "streaming"
        ? ends.length
          ? (ends[ends.length - 1].index ?? -1)
          : -1
        : rest.length - 1;
    if (end < 0) return;
    const sentence = rest.slice(0, end + 1).trim();
    spokenUpTo.current += end + 1;
    if (sentence) setSaid(sentence.length > 400 ? `${sentence.slice(0, 400)}…` : sentence);
  }, [shown, status]);

  const statusLine =
    status === "stopped"
      ? "Answer stopped"
      : status === "failed"
        ? `Answer failed${error ? ` – ${error}` : ""}`
        : status === "done"
          ? "Answer finished"
          : "Writing an answer";

  // Dismiss: the partial answer fades out, then the parent removes it
  const [leaving, setLeaving] = useState(false);
  const dismiss = () => {
    if (leaving) return;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setLeaving(true);
    schedule.delay(() => onDismiss?.(), reduce ? 0 : 260);
  };
  useEffect(() => {
    if (status !== "stopped") setLeaving(false);
  }, [status]);

  const { copied, copy: copyText } = useCopyFeedback(1400);
  const copy = async () => {
    const success = await copyText(shown);
    onCopy?.(shown);
    if (!success) setSaid("Could not copy the answer.");
  };

  // Ten chips would push the answer away – three show, the rest fold behind "+ n more"
  const [allChips, setAllChips] = useState(false);
  const chips = allChips ? steer : steer.slice(0, 3);
  const firstQueued = steer.find((s) => s.kind === "queued")?.id;

  const caret = streaming ? (
    <StreamingCaret className="ms-0.5 inline-block h-[15px] w-0.5 rounded-[1px] bg-info align-[-3px] shadow-[0_0_6px_1px_color-mix(in_srgb,var(--info)_45%,transparent)] forced-colors:bg-[Highlight]" />
  ) : null;

  const lastSeg = parsed.length - 1;
  const renderBlock = (b: Block, last: boolean): ReactNode => {
    if (b.kind === "code") {
      const isNew = b.n >= total - LIVE_TAIL;
      return (
        <pre
          key={`c${b.n}`}
          data-slot="response-stream-code"
          className={cn(
            "relative m-0 overflow-x-auto rounded-md bg-muted/45 px-3 py-2.5 font-mono text-xs leading-[18px] whitespace-pre text-foreground ring-1 ring-inset ring-border/70",
            isNew &&
              "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-4 motion-safe:duration-[220ms] motion-safe:ease-out motion-safe:fill-mode-both motion-reduce:animate-none",
          )}
          data-new={isNew || undefined}
        >
          {b.lang && (
            <span
              data-slot="response-stream-lang"
              className="mb-1 block font-sans text-[11px] leading-4 text-muted-foreground"
            >
              {b.lang}
            </span>
          )}
          <code>{b.code}</code>
          {last && caret}
        </pre>
      );
    }
    const cut = b.words.findIndex((x) => x.n >= total - LIVE_TAIL);
    const old = cut === -1 ? b.words : b.words.slice(0, cut);
    const fresh = cut === -1 ? [] : b.words.slice(cut);
    return (
      <p
        key={`t${b.words[0].n}`}
        data-slot="response-stream-paragraph"
        className="m-0 whitespace-pre-wrap wrap-anywhere text-foreground"
        dir="auto"
      >
        {old.map((x) => x.w).join("")}
        {fresh.map((x) => (
          <span
            key={x.n}
            className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-4 motion-safe:duration-[180ms] motion-safe:ease-out motion-safe:fill-mode-both motion-reduce:animate-none"
          >
            {x.w}
          </span>
        ))}
        {last && caret}
      </p>
    );
  };

  return (
    <article
      data-slot="response-stream"
      className={cn(
        "@container/rstrc box-border flex w-full min-w-0 flex-col font-sans text-[13px] leading-5 font-normal text-foreground antialiased transition-[opacity,filter,transform] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none [&_svg]:block [&_svg]:flex-none",
        leaving && "-translate-y-0.5 opacity-0 blur-[2px]",
        className,
      )}
      data-status={status}
      data-leaving={leaving || undefined}
      aria-label={`${agent.name || "Assistant"} answer`}
      aria-busy={streaming || undefined}
    >
      {steer.length > 0 && (
        <ul
          data-slot="response-stream-chips"
          className="m-0 mb-3 grid list-none gap-1 p-0"
          aria-label="Sent while it writes"
        >
          {chips.map((s) => (
            <li
              key={s.id}
              data-slot="response-stream-chip"
              className="flex h-7 min-w-0 items-center gap-2 rounded-[7px] border border-border/60 bg-card ps-2 pe-1 shadow-xs motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both motion-reduce:animate-none"
              data-kind={s.kind}
            >
              <span className="text-muted-foreground">
                <Icon d={s.kind === "steer" ? I.steer : I.clock} size={14} />
              </span>
              <span
                data-slot="response-stream-badge"
                className={badgeVariants({ tone: s.kind === "steer" ? "blue" : "neutral" })}
                data-tone={s.kind === "steer" ? "blue" : undefined}
              >
                {s.kind === "steer" ? "Steer" : s.id === firstQueued ? "Next" : "Queued"}
              </span>
              <span
                className="min-w-0 flex-1 truncate text-muted-foreground"
                title={s.text}
                dir="auto"
              >
                {s.text}
              </span>
              {onRemoveSteer && (
                <ControlButton
                  type="button"
                  data-slot="response-stream-chip-remove"
                  className="m-0 grid size-[22px] flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-7 forced-colors:border forced-colors:border-[ButtonText] forced-colors:focus-visible:outline-[Highlight] [-webkit-tap-highlight-color:transparent]"
                  aria-label={`Remove “${s.text.slice(0, 60)}”`}
                  onClick={() => onRemoveSteer(s.id)}
                >
                  <Icon d={I.close} size={12} />
                </ControlButton>
              )}
            </li>
          ))}
          {steer.length > 3 && (
            <li>
              <ControlButton
                type="button"
                data-slot="response-stream-more"
                className="m-0 h-6 cursor-pointer rounded-sm border-0 bg-transparent px-2 py-0 font-[inherit] text-xs text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:min-h-8 forced-colors:border forced-colors:border-[ButtonText] forced-colors:focus-visible:outline-[Highlight] [-webkit-tap-highlight-color:transparent]"
                aria-expanded={allChips}
                onClick={() => setAllChips((v) => !v)}
              >
                {allChips ? "Show less" : `+ ${steer.length - 3} more`}
              </ControlButton>
            </li>
          )}
        </ul>
      )}
      <header data-slot="response-stream-head" className="flex h-5 min-w-0 items-center gap-2">
        <AgentMark
          id={agent.id || agent.name || "assistant"}
          color={agent.color}
          busy={streaming}
        />
        <span
          data-slot="response-stream-name"
          className="min-w-0 truncate font-medium text-foreground"
          title={agent.name}
          dir="auto"
        >
          {agent.name || "Assistant"}
        </span>
        <span data-slot="response-stream-state" className="flex-none text-xs text-muted-foreground">
          {status === "streaming" ? "Writing" : ""}
        </span>
      </header>
      <div
        data-slot="response-stream-body"
        className="mt-2 grid min-w-0 gap-2.5 ps-6 @max-[360px]/rstrc:ps-0"
      >
        {total === 0 ? (
          <p
            data-slot="response-stream-empty"
            className="m-0 whitespace-pre-wrap wrap-anywhere text-muted-foreground"
          >
            {streaming ? (
              <span className="motion-safe:bg-[linear-gradient(90deg,var(--muted-foreground)_30%,color-mix(in_srgb,var(--muted-foreground)_40%,transparent)_50%,var(--muted-foreground)_70%)] motion-safe:bg-[length:220%_100%] motion-safe:bg-clip-text motion-safe:text-transparent motion-safe:animate-[shimmer_1.8s_linear_infinite] motion-reduce:animate-none forced-colors:bg-none forced-colors:text-[CanvasText]">
                Thinking
              </span>
            ) : (
              <span>No answer yet</span>
            )}
            {caret}
          </p>
        ) : (
          parsed.map((seg, k) => (
            <Fragment key={k}>
              {k > 0 && (
                <div
                  data-slot="response-stream-bend"
                  className="flex h-4 min-w-0 items-center gap-1.5 text-[11px] leading-4 text-muted-foreground after:h-0 after:flex-[1_0_24px] after:border-t after:border-dashed after:border-border after:content-['']"
                  role="separator"
                  aria-label={`Changed course${seg.bend?.text ? `: ${seg.bend.text}` : ""}`}
                >
                  <Icon d={I.steer} size={12} />
                  <span className="min-w-0 flex-[0_1_auto] truncate" title={seg.bend?.text}>
                    {seg.bend?.text ? `Steered · ${seg.bend.text}` : "Steered"}
                  </span>
                </div>
              )}
              {seg.blocks.map((b, j) =>
                renderBlock(b, k === lastSeg && j === seg.blocks.length - 1),
              )}
            </Fragment>
          ))
        )}
        {status === "failed" && (
          <p
            data-slot="response-stream-fail"
            className="m-0 -mt-0.5 text-xs leading-[18px] wrap-anywhere text-muted-foreground"
            dir="auto"
          >
            {error || "Something went wrong"}
          </p>
        )}
        {status === "stopped" && (
          <div
            data-slot="response-stream-cut"
            className="flex h-4 -mt-0.5 items-center gap-2 text-[11px] leading-4 text-muted-foreground after:h-0 after:flex-1 after:border-t after:border-border/70 after:content-[''] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both motion-reduce:animate-none"
            aria-hidden="true"
          >
            <span>Stopped</span>
          </div>
        )}
      </div>
      <footer
        data-slot="response-stream-foot"
        className="mt-2.5 flex min-h-7 min-w-0 items-center gap-1.5 ps-6 @max-[360px]/rstrc:flex-wrap @max-[360px]/rstrc:ps-0"
      >
        {status === "streaming" && (
          <ControlButton type="button" className={ACTION_BTN_CLASS} onClick={onStop}>
            <Icon d={I.stop} size={14} />
            Stop
            {escToStop && (
              <kbd
                data-slot="response-stream-kbd"
                className="inline-grid h-[18px] place-items-center rounded-[4px] bg-muted/70 px-[5px] py-0 font-sans text-[11px] leading-4 font-normal text-muted-foreground ring-1 ring-inset ring-border/70"
              >
                Esc
              </kbd>
            )}
          </ControlButton>
        )}
        {status === "stopped" && (
          <>
            <ControlButton type="button" className={ACTION_BTN_CLASS} onClick={onContinue}>
              <Icon d={I.play} size={14} />
              Continue
            </ControlButton>
            <ControlButton type="button" className={ACTION_BTN_CLASS} onClick={dismiss}>
              <Icon d={I.close} size={14} />
              Dismiss
            </ControlButton>
          </>
        )}
        {status === "failed" && (
          <>
            <span
              data-slot="response-stream-badge"
              className={badgeVariants({ tone: "red" })}
              data-tone="red"
            >
              <Icon d={I.alert} size={12} />
              Failed
            </span>
            <ControlButton type="button" className={ACTION_BTN_CLASS} onClick={onRetry}>
              <Icon d={I.retry} size={14} />
              Retry
            </ControlButton>
          </>
        )}
        {status === "done" && (
          <>
            <ControlButton
              type="button"
              data-slot="response-stream-copy"
              className={cn(ICON_BTN_CLASS, copied && "text-success hover:text-success")}
              aria-label={copied ? "Copied" : "Copy answer"}
              title={copied ? "Copied" : "Copy"}
              data-done={copied || undefined}
              onClick={copy}
            >
              <Icon d={copied ? I.check : I.copy} />
            </ControlButton>
            {onRegenerate && (
              <ControlButton
                type="button"
                data-slot="response-stream-regenerate"
                className={ICON_BTN_CLASS}
                aria-label="Regenerate answer"
                title="Regenerate"
                onClick={onRegenerate}
              >
                <Icon d={I.retry} />
              </ControlButton>
            )}
            {meta && (meta.ms !== undefined || meta.tokens !== undefined) && (
              <span
                data-slot="response-stream-meta"
                className="ms-1.5 text-xs whitespace-nowrap tabular-nums text-muted-foreground"
              >
                {[
                  meta.ms !== undefined && Number.isFinite(meta.ms)
                    ? fmtTime(Math.max(0, meta.ms))
                    : null,
                  meta.tokens !== undefined && Number.isFinite(meta.tokens)
                    ? fmtTokens(Math.max(0, meta.tokens))
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            )}
          </>
        )}
      </footer>
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
      <span className="sr-only" role="status">
        {statusLine}
      </span>
    </article>
  );
}
