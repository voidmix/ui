"use client";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Voice Session – a live voice call with an agent: who speaks, how fast the agent answers, where the time goes.
 *   · the turn: two lanes, the person above and the agent below, their voices as thin rounded bars that grow in softly
 *     and scroll to the left; between the two the pause is measured, and while the agent thinks a blue shimmer runs
 *     along its lane. Point at a pause: a dark tag splits it up in percent
 *   · above the lanes the words of the turn – what the agent has not said yet stays faint and firms up as it is spoken;
 *     cut off, its text ends at the last whole word with a quiet Interrupted mark
 *   · the latency: voice to voice as one big number that counts while the agent thinks, a badge under or over budget,
 *     a stacked bar of where the time went with the budget marked; the footer keeps the call time, turns and P50
 *   · footer with the call time and turns, Pause and Barge in
 */

export type VoiceStatus = "connecting" | "listening" | "thinking" | "speaking" | "ended";

export type VoiceLatencyPart = {
  /** A step between the person's last word and the agent's first, e.g. "Transcribe" or "Model" */
  label: string;
  ms: number;
  /** Its color in the bar – falls back to the shared palette */
  color?: string;
  /** A 16px icon before it in the legend – common steps (endpoint, transcribe, model, voice, network) get one on their own */
  icon?: ReactNode;
};

export type VoiceTurn = {
  id: string;
  speaker: "person" | "agent";
  /** What was said – for the agent, the whole sentence it is about to speak */
  text: string;
  /** Agent: how many characters of text are spoken so far – the rest stays faint. Leave out once it is all said */
  spoken?: number;
  /** Agent: the person cut in – the text ends at the last spoken word with an Interrupted mark */
  interrupted?: boolean;
  /** Agent: voice to voice – from the person's last word to the agent's first; falls back to the sum of latency */
  responseMs?: number;
  /** Agent: where that time went – the stacked bar, the legend and the tag on the pause */
  latency?: VoiceLatencyPart[];
};

export type VoiceSetting = {
  id: string;
  label: string;
  /** A 16px icon before the label */
  icon?: ReactNode;
  /** A toggle or one of a choice: a check shows on the right, and the menu stays open when it is picked */
  checked?: boolean;
  /** Called when it is picked – an item without checked closes the menu */
  onSelect?: () => void;
};

export type VoiceSettingsSection = {
  title?: string;
  items: VoiceSetting[];
};

export type VoiceSessionProps = {
  /** The agent on the call – its pixel mark is drawn from the id */
  agent: {
    id: string;
    name: string;
    color?: string;
  };
  /** Heading of the card – the agent's name by default */
  title?: string;
  /** What the call is about, after the agent's name, e.g. "Billing support" */
  subtitle?: string;
  /** The person's name on their lane and in the transcript */
  personName?: string;
  /** The person's photo next to their name – their initial in a circle without one */
  personAvatar?: string;
  status: VoiceStatus;
  /** The conversation so far, oldest first */
  turns: VoiceTurn[];
  /** How loud each side is right now, 0 to 1 – update it as often as you like (e.g. from an AnalyserNode) */
  levels?: {
    person?: number;
    agent?: number;
  };
  /** The last seconds before the card mounted, oldest first, one entry per 90ms – the lanes start filled, e.g. when a call is reopened */
  initialLevels?: {
    person?: number;
    agent?: number;
  }[];
  /** When the call started (Date.now()) – the footer counts from here */
  startedAt?: number;
  /** Voice to voice above this is over budget */
  budgetMs?: number;
  /** The lanes stand still and the call time stops */
  paused?: boolean;
  onPauseChange?: (paused: boolean) => void;
  /** Barge in – take over from the agent */
  onBargeIn?: () => void;
  /** What the settings icon in the header opens – the icon shows only with it */
  settings?: VoiceSettingsSection[];
  /** The words of the turn above the lanes */
  showTranscript?: boolean;
  className?: string;
};

/* ---------- The grid ---------- */

type Column = {
  person: number;
  agent: number;
  think: boolean;
  born: number;
};

type Pause = {
  id: string;
  from: number;
  to: number;
};

/** One bar every 90ms: 2px wide with a 2.5px gap */
const STEP = 90;
const SQ = 3;
const BAR = 2;
const PITCH = 4.5;
/** Height of each lane – a bar at full voice fills it */
const LANE = 32;
/** How long a new bar takes to grow to its height */
const GROW = 260;
/** Room between the two lanes for the pause bracket */
const GAP = 20;
const HEIGHT = Math.ceil(LANE * 2 + GAP);
const PAD = 4;

/** The latency parts take the shared palette in turn – neutral, violet, blue, pink, light pink – and follow dark mode */
const PARTS = [
  "color-mix(in srgb, var(--foreground) 24%, transparent)",
  "var(--ui-violet)",
  "var(--info)",
  "var(--ui-pink)",
  "color-mix(in srgb, var(--ui-pink) 55%, var(--card))",
];

const badgeVariants = cva(
  "inline-flex flex-none items-center gap-[5px] h-5 px-1.5 py-0 rounded-sm text-[12px] font-medium leading-4 whitespace-nowrap transition-[background-color,color] duration-200 ease-out motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      tone: {
        neutral: "bg-muted text-muted-foreground",
        blue: "bg-info-soft text-info",
        green: "bg-success-soft text-success",
        red: "bg-destructive-soft text-destructive",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const clamp01 = (n: unknown) => (finite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** A duration: milliseconds up to ten seconds, then seconds – 840 ms, 12.4 s, 125 s */
const ms = (n: number) => {
  const v = Math.max(0, finite(n) ? n : 0);
  if (v >= 100_000) return `${Math.round(v / 1000).toLocaleString("en-US")} s`;
  if (v >= 10_000) return `${(v / 1000).toFixed(1)} s`;
  return `${Math.round(v).toLocaleString("en-US")} ms`;
};

const clock = (t: number) => {
  const s = Math.max(0, Math.floor(t / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
};

const cleanParts = (parts: VoiceLatencyPart[] | undefined) =>
  (Array.isArray(parts) ? parts : [])
    .filter((p) => p && finite(p.ms) && p.ms > 0)
    .slice(0, 8)
    .map((p, i) => ({
      label: String(p.label ?? "").trim() || "Other",
      ms: p.ms,
      color: p.color || PARTS[i % PARTS.length],
      icon: p.icon,
    }));

const responseOf = (t: VoiceTurn | undefined) => {
  if (!t) return undefined;
  if (finite(t.responseMs) && t.responseMs >= 0) return t.responseMs;
  const parts = cleanParts(t.latency);
  return parts.length ? parts.reduce((n, p) => n + p.ms, 0) : undefined;
};

const percentile = (list: number[], p: number) => {
  if (!list.length) return undefined;
  const s = [...list].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))];
};

/** Parts as whole percentages that always add up to 100, largest first */
function shares(parts: VoiceLatencyPart[] | undefined) {
  const list = cleanParts(parts).sort((a, b) => b.ms - a.ms);
  const sum = list.reduce((n, p) => n + p.ms, 0);
  if (!sum) return [];
  const raw = list.map((p) => (p.ms / sum) * 100);
  const whole = raw.map(Math.floor);
  let left = 100 - whole.reduce((n, v) => n + v, 0);
  raw
    .map((v, i) => ({
      i,
      rest: v - Math.floor(v),
    }))
    .sort((a, b) => b.rest - a.rest)
    .forEach(({ i }) => left-- > 0 && whole[i]++);
  return list.map((p, i) => ({
    ...p,
    pct: raw[i],
    text: whole[i] === 0 ? "<1%" : `${whole[i]}%`,
  }));
}

/** Up to `chars`, cut back to the last whole word */
const wholeWords = (text: string, chars: number) => {
  if (chars >= text.length) return text;
  const cut = text.slice(0, Math.max(0, chars));
  const at = cut.search(/\s\S*$/);
  return at < 0 ? (/\s/.test(text[chars] ?? "") ? cut : "") : cut.slice(0, at);
};

/* ---------- The agent mark (from Collaboration Stream) ---------- */

function AgentMark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      data-slot="voice-session-mark"
      className="grid flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] gap-[1.5px] place-content-center w-4 h-4"
      data-busy={busy || undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-[var(--vsn-agent)] transition-opacity duration-[240ms] motion-reduce:transition-none",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
            busy &&
              "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none",
          )}
          style={{
            animationDelay: `${WAVE[i]}ms`,
          }}
        />
      ))}
    </span>
  );
}

/* ---------- Icons: Hugeicons (free) shapes, 16px, drawn inline ---------- */

const Icon = ({ d, className }: { d: string[]; className?: string }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={cn("block flex-none", className)}
  >
    {d.map((p, i) => (
      <path key={i} d={p} />
    ))}
  </svg>
);

const MIC = [
  "M7 6.5a4.5 4.5 0 0 1 9 0v5a4.5 4.5 0 0 1-9 0z",
  "M11.5 19h-.42C7.57 19 4.58 16.46 4 13m7.5 6h.42c3.51 0 6.5-2.54 7.08-6m-7.5 6v3",
];
const PAUSE = [
  "M6 5.5A1.5 1.5 0 0 1 7.5 4h1A1.5 1.5 0 0 1 10 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-1A1.5 1.5 0 0 1 6 18.5z",
  "M14 5.5A1.5 1.5 0 0 1 15.5 4h1A1.5 1.5 0 0 1 18 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5z",
];
const PLAY = [
  "M18.89 12.85c-.35 1.34-2.02 2.29-5.36 4.18-3.23 1.83-4.84 2.75-6.14 2.38a3.2 3.2 0 0 1-1.42-.83C5 17.6 5 15.74 5 12s0-5.6.97-6.58c.4-.4.89-.69 1.42-.83 1.3-.37 2.91.55 6.14 2.38 3.34 1.9 5.01 2.84 5.36 4.18.15.55.15 1.15 0 1.7z",
];
const SLIDERS = [
  "M3 7h3m0 0a2 2 0 1 0 4 0 2 2 0 0 0-4 0m4 0h11",
  "M3 17h11m0 0a2 2 0 1 0 4 0 2 2 0 0 0-4 0m4 0h3",
];
const CLOCK = ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7.5V12l3 2"];
const TURNS = [
  "M8 9h8M8 13h5",
  "M12 20.5c4.7 0 8.5-3.6 8.5-8s-3.8-8-8.5-8-8.5 3.6-8.5 8c0 1.6.5 3.1 1.3 4.3L4 20l3.9-.9a8.9 8.9 0 0 0 4.1 1.4z",
];
const GAUGE = [
  "M3.5 15a8.5 8.5 0 1 1 17 0",
  "M12 15l3.5-4.5",
  "M12 16a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
];

/** Icons for the usual steps between two turns, matched by their label */
const STEP_ICONS: [RegExp, string[]][] = [
  [
    /endpoint|end of|silence|vad|turn/i,
    ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M9.5 9.5h5v5h-5z"],
  ],
  [/transcri|stt|speech to text|asr/i, ["M4 6h16", "M4 12h11", "M4 18h7"]],
  [
    /model|llm|ttft|think|reason/i,
    [
      "M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z",
      "M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3",
    ],
  ],
  [
    /voice|tts|speak|audio/i,
    ["M4 9.5v5h3.5l4.5 4v-13l-4.5 4z", "M15.5 9a4 4 0 0 1 0 6", "M18 6.5a7.5 7.5 0 0 1 0 11"],
  ],
  [
    /network|net|transport|latency|rtt/i,
    [
      "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
      "M3 12h18",
      "M12 3c2.4 2.6 3.6 5.6 3.6 9s-1.2 6.4-3.6 9c-2.4-2.6-3.6-5.6-3.6-9S9.6 5.6 12 3z",
    ],
  ],
];

const stepIcon = (label: string): ReactNode => {
  const hit = STEP_ICONS.find(([re]) => re.test(label));
  return hit ? <Icon d={hit[1]} /> : <i className="w-2 h-2 rounded-[2px] bg-current" />;
};

const LABEL: Record<VoiceStatus, string> = {
  connecting: "Connecting",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
  ended: "Ended",
};

const TONE: Partial<Record<VoiceStatus, "green" | "blue">> = {
  listening: "green",
  thinking: "blue",
  speaking: "blue",
};

/* ---------- A number that eases to its new value instead of jumping ---------- */

function RollMs({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const now = useRef(value);
  now.current = shown;
  useEffect(() => {
    const from = now.current;
    if (from === value || reduced()) return setShown(value);
    const start = performance.now();
    let frame = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 420);
      setShown(from + (value - from) * (1 - (1 - k) ** 3));
      if (k < 1) frame = scheduleMotionFrame(step);
    };
    frame = scheduleMotionFrame(step);
    return () => cancelMotionFrame(frame);
  }, [value]);
  return <>{ms(shown)}</>;
}

/* ---------- The settings menu: opens under the icon, arrow keys move, Esc closes ---------- */

const CHECK = ["M5 12.5l4.5 4.5L19 7.5"];

function SettingsMenu({ sections }: { sections: VoiceSettingsSection[] }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const items = () =>
    Array.from(panel.current?.querySelectorAll<HTMLButtonElement>("[data-item]") ?? []);
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };

  // A click anywhere else closes it
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(getEventTarget(e) as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  // Opening moves focus to the first item
  useEffect(() => {
    if (open) items()[0]?.focus();
  }, [open]);

  const onKey = (e: KeyboardEvent) => {
    const list = items();
    const at = list.indexOf(getActiveElement() as HTMLButtonElement);
    const go = (n: number) => list[(n + list.length) % list.length]?.focus();
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(list.length - 1);
    else if (e.key === "Escape") close();
    else if (e.key === "Tab") return setOpen(false);
    else return;
    e.preventDefault();
  };

  return (
    <span data-slot="voice-session-settings" className="relative flex-none ml-auto" ref={wrap}>
      <ControlButton
        ref={trigger}
        type="button"
        className={cn(
          "grid flex-none place-items-center w-7 h-7 rounded-[6px] border-0 bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color] duration-150 hover:bg-foreground/6 dark:hover:bg-foreground/8 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 motion-reduce:transition-none [@media(pointer:coarse)]:w-8 [@media(pointer:coarse)]:h-8",
          open && "bg-foreground/6 dark:bg-foreground/8 text-foreground",
        )}
        aria-label="Call settings"
        aria-haspopup="menu"
        aria-expanded={open}
        data-on={open || undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <Icon d={SLIDERS} />
      </ControlButton>
      <div
        ref={panel}
        data-slot="voice-session-menu"
        className={cn(
          "absolute top-[calc(100%+6px)] right-0 z-5 flex-col gap-1 w-[220px] p-1 rounded-lg bg-popover shadow-float origin-top-right motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both motion-reduce:animate-none forced-colors:border forced-colors:border-[CanvasText]",
          open ? "flex" : "hidden",
        )}
        role="menu"
        aria-label="Call settings"
        hidden={!open}
        onKeyDown={onKey}
      >
        {sections
          .filter((sec) => sec.items?.length)
          .map((sec, si) => (
            <div
              key={si}
              className="flex flex-col [&+&]:pt-1 [&+&]:border-t [&+&]:border-border/70"
              role="group"
              aria-label={sec.title}
            >
              {sec.title && (
                <div
                  className="pt-1.5 px-2 pb-0.5 text-[12px] leading-4 text-muted-foreground"
                  aria-hidden="true"
                >
                  {sec.title}
                </div>
              )}
              {sec.items.map((item) => {
                const toggle = item.checked !== undefined;
                return (
                  <ControlButton
                    key={item.id}
                    type="button"
                    data-item=""
                    className="flex items-center gap-2.5 w-full h-8 px-2 py-0 rounded-[6px] border-0 bg-transparent text-start text-foreground cursor-pointer transition-colors duration-120 hover:bg-foreground/6 dark:hover:bg-foreground/8 focus:outline-none focus-visible:bg-foreground/6 dark:focus-visible:bg-foreground/8 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 motion-reduce:transition-none [@media(pointer:coarse)]:h-9"
                    role={toggle ? "menuitemcheckbox" : "menuitem"}
                    aria-checked={toggle ? !!item.checked : undefined}
                    tabIndex={-1}
                    onClick={() => {
                      item.onSelect?.();
                      if (!toggle) close();
                    }}
                  >
                    <span
                      className="grid flex-none place-items-center w-4 h-4 text-muted-foreground"
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="flex-1 min-w-0 truncate text-[13px] leading-5" dir="auto">
                      {item.label}
                    </span>
                    {toggle && (
                      <span
                        className={cn(
                          "grid flex-none place-items-center w-4 h-4 text-foreground transition-[opacity,transform] duration-[140ms,220ms] ease-[ease,cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                          item.checked ? "opacity-100 scale-100" : "opacity-0 scale-[0.6]",
                        )}
                        data-on={item.checked || undefined}
                        aria-hidden="true"
                      >
                        <Icon d={CHECK} />
                      </span>
                    )}
                  </ControlButton>
                );
              })}
            </div>
          ))}
      </div>
    </span>
  );
}

/* ---------- The component ---------- */

export function VoiceSession({
  agent,
  title,
  subtitle,
  personName = "You",
  personAvatar,
  status,
  turns = [],
  levels,
  initialLevels,
  startedAt,
  budgetMs = 800,
  paused = false,
  onPauseChange,
  onBargeIn,
  settings,
  showTranscript = true,
  className,
}: VoiceSessionProps) {
  const rootRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  /* The card eases to its new height when its content grows or shrinks, instead of jumping */
  const [height, setHeight] = useState<number | null>(null);
  const [resizing, setResizing] = useState(false);
  useEffect(() => {
    const body = bodyRef.current;
    if (!body || typeof ResizeObserver === "undefined") return;
    let done = 0;
    const ro = new ResizeObserver(() => {
      const next = Math.ceil(body.offsetHeight);
      setHeight((was) => {
        if (was !== null && was !== next && !reduced()) {
          setResizing(true);
          window.clearTimeout(done);
          done = window.setTimeout(() => setResizing(false), 360);
        }
        return next;
      });
    });
    ro.observe(body);
    return () => {
      ro.disconnect();
      window.clearTimeout(done);
    };
  }, []);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const liveRef = useRef<HTMLElement>(null);
  const liveUnitRef = useRef<HTMLSpanElement>(null);

  // Everything the drawing loop reads lives in refs, so a new level never re-renders the card
  const levelsRef = useRef(levels);
  levelsRef.current = levels;
  const statusRef = useRef(status);
  statusRef.current = status;
  const initialRef = useRef(initialLevels);
  const budgetRef = useRef(budgetMs);
  budgetRef.current = budgetMs;

  /* The lanes' own clock – it stops while paused or ended and goes on from there */
  const t0 = useRef(0);
  const stoppedAt = useRef<number | null>(null);
  const still = paused || status === "ended";
  useLayoutEffect(() => {
    const at = performance.now();
    if (!t0.current) t0.current = at;
    if (still && stoppedAt.current === null) stoppedAt.current = at;
    if (!still && stoppedAt.current !== null) {
      t0.current += at - stoppedAt.current;
      stoppedAt.current = null;
    }
  }, [still]);
  const now = () => (stoppedAt.current ?? performance.now()) - t0.current;
  const colAt = () => Math.floor(now() / STEP);
  const cols = useRef<Column[]>([]);
  const first = useRef(0);
  const head = useRef(0);

  /* Pauses between turns: where they start and end on the lanes, keyed by the agent turn that followed */
  const [pauses, setPauses] = useState<Pause[]>([]);
  /** The latency part pointed at – the others fade */
  const [hot, setHot] = useState<number | null>(null);
  const [thinkFrom, setThinkFrom] = useState<number | null>(null);
  const prev = useRef<VoiceStatus | null>(null);
  const agentTurns = turns.filter((t) => t.speaker === "agent");
  const lastAgent = agentTurns[agentTurns.length - 1];
  useLayoutEffect(() => {
    if (!t0.current) t0.current = performance.now();
    const was = prev.current;
    prev.current = status;
    if (status === "thinking" && was !== "thinking") setThinkFrom(colAt());
    if (
      status === "speaking" &&
      was !== "speaking" &&
      lastAgent &&
      !pauses.some((p) => p.id === lastAgent.id)
    ) {
      const to = colAt();
      const took = responseOf(lastAgent);
      const from =
        was === "thinking" && thinkFrom !== null
          ? thinkFrom
          : took !== undefined
            ? to - Math.round(took / STEP)
            : null;
      if (from !== null && to > from) {
        setPauses((list) => [
          ...list.slice(-12),
          {
            id: lastAgent.id,
            from,
            to,
          },
        ]);
      }
    }
    if (status !== "thinking") setThinkFrom(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  /* The call time – it stops while paused */
  const [, tick] = useState(0);
  useEffect(() => {
    if (!startedAt || still) return;
    const t = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, [startedAt, still]);
  const stopClock = useRef<number | null>(null);
  const pausedFor = useRef(0);
  const lastStart = useRef(startedAt);
  if (lastStart.current !== startedAt) {
    lastStart.current = startedAt;
    pausedFor.current = 0;
    stopClock.current = null;
  }
  if (still && stopClock.current === null) stopClock.current = Date.now();
  if (!still && stopClock.current !== null) {
    pausedFor.current += Date.now() - stopClock.current;
    stopClock.current = null;
  }
  const elapsed = startedAt
    ? (stopClock.current ?? Date.now()) - startedAt - pausedFor.current
    : null;

  /* The drawing loop: a new column every 90ms, the lanes glide between them */
  const pauseEls = useRef(new Map<string, HTMLElement>());
  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    let colors = {
      person: "#000",
      agent: "#0060e2",
      dot: "rgba(0,0,0,.09)",
    };
    let colorsAt = -1;
    const calm = reduced();
    const draw = () => {
      const t = now();
      const target = Math.floor(t / STEP);
      if (!cols.current.length) {
        head.current = target - 1;
        // The recent past, if given, sits just left of now
        const past = (Array.isArray(initialRef.current) ? initialRef.current : []).slice(-400);
        cols.current = past.map((l) => ({
          person: clamp01(l?.person),
          agent: clamp01(l?.agent),
          think: false,
          born: -Infinity,
        }));
      }
      // After a stall (a hidden tab, a busy page) the missed columns stay quiet instead of repeating the last sample
      if (target - head.current > 6) {
        while (head.current < target - 1) {
          head.current++;
          cols.current.push({
            person: 0,
            agent: 0,
            think: false,
            born: -Infinity,
          });
        }
      }
      while (head.current < target) {
        head.current++;
        const l = levelsRef.current;
        const s = statusRef.current;
        // Each new bar leans a little on the one before, so the wave flows instead of jumping
        const last = cols.current[cols.current.length - 1];
        const soft = (raw: number, before: number | undefined) =>
          before === undefined ? raw : before * 0.3 + raw * 0.7;
        const person = s === "ended" ? 0 : clamp01(l?.person);
        const agentLevel = s === "ended" ? 0 : clamp01(l?.agent);
        cols.current.push({
          person: soft(person, last?.person),
          agent: soft(agentLevel, last?.agent),
          think: s === "thinking",
          born: t,
        });
      }
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const fit = Math.ceil(w / PITCH) + 4;
      if (cols.current.length > fit + 40) cols.current.splice(0, cols.current.length - fit);
      first.current = head.current - cols.current.length + 1;
      if (colorsAt < 0 || t - colorsAt > 600 || t < colorsAt) {
        const cs = getComputedStyle(root);
        const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
        colors = {
          person: v("--vsn-person", colors.person),
          agent: v("--vsn-agent", colors.agent),
          dot: v("--vsn-dot", colors.dot),
        };
        colorsAt = t;
      }
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const frac = calm || stoppedAt.current !== null ? 0 : (t % STEP) / STEP;
      const xOf = (col: number) => w - PAD - SQ - (head.current - col + frac) * PITCH;
      const lanes = [Math.round(LANE / 2 - SQ / 2), Math.round(LANE + GAP + LANE / 2 - SQ / 2)];
      for (let i = cols.current.length - 1; i >= 0; i--) {
        const col = first.current + i;
        const x = xOf(col);
        if (x < -SQ) break;
        const c = cols.current[i];
        // Newer bars grow from the line to their height – eased, so the wave rolls in instead of popping
        const grow = calm ? 1 : 1 - (1 - Math.min(1, Math.max(0, (t - c.born) / GROW))) ** 3;
        const side = (level: number, y: number, color: string, think: boolean) => {
          const mid = y + SQ / 2;
          const bx = x + (SQ - BAR) / 2;
          // The lane's line: a quiet dot – a blue shimmer on the agent's while it thinks
          if (think) {
            ctx.globalAlpha = calm ? 0.6 : 0.2 + 0.65 * Math.max(0, Math.sin(t / 160 - col * 0.55));
            ctx.fillStyle = colors.agent;
            ctx.fillRect(bx, mid - 1, BAR, 2);
            return;
          }
          const half = level * grow * (LANE / 2 - 1);
          if (half < 1.2) {
            ctx.globalAlpha = 1;
            ctx.fillStyle = colors.dot;
            ctx.fillRect(bx, mid - 1, BAR, 2);
            return;
          }
          ctx.globalAlpha = (0.45 + 0.55 * level) * (0.4 + 0.6 * grow);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.roundRect(bx, mid - half, BAR, half * 2, BAR / 2);
          ctx.fill();
        };
        side(c.person, lanes[0], colors.person, false);
        side(c.agent, lanes[1], colors.agent, c.think);
      }
      ctx.globalAlpha = 1;

      // The pause brackets ride along with the lanes
      pauseEls.current.forEach((el) => {
        const from = xOf(Number(el.dataset.from));
        const to = el.dataset.to === "now" ? xOf(head.current + frac) : xOf(Number(el.dataset.to));
        const left = from + SQ;
        const width = Math.max(0, to - left);
        el.style.transform = `translateX(${left.toFixed(1)}px)`;
        el.style.width = `${width.toFixed(1)}px`;
        // The label sits in the middle of the part of the pause that is in view – a long pause that began off to the
        // left keeps its label visible – and slides left when it would run past now
        const seen = Math.max(left, 0);
        const middle = (seen + left + width) / 2;
        const label = el.firstElementChild as HTMLElement | null;
        if (label) {
          const half = label.offsetWidth / 2;
          const at = Math.min(middle, w - PAD + 2 - half);
          label.style.translate = `${(at - (left + width / 2)).toFixed(1)}px 0`;
        }
        const fade = Math.min(1, Math.max(0, (middle - 10) / (w * 0.2)));
        el.style.opacity = String(fade);
        el.style.visibility = fade === 0 ? "hidden" : "";
      });
      // While the agent thinks, the big number and the bar count along
      const think = pauseEls.current.get("__think");
      if (think) {
        const took = (head.current + frac - Number(think.dataset.from)) * STEP;
        const text = think.querySelector("b");
        if (text) text.textContent = ms(took);
        if (liveRef.current) liveRef.current.textContent = ms(took).split(" ")[0];
        if (liveUnitRef.current) liveUnitRef.current.textContent = ms(took).split(" ")[1];
      }
      if (stoppedAt.current === null) frame = scheduleMotionFrame(draw);
    };
    frame = scheduleMotionFrame(draw);
    return () => cancelMotionFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  // Forget pauses that have scrolled off the lanes
  useEffect(() => {
    const t = window.setInterval(() => {
      const gone = (p: Pause) => p.to < first.current - 20;
      setPauses((list) => (list.some(gone) ? list.filter((p) => !gone(p)) : list));
    }, 2000);
    return () => window.clearInterval(t);
  }, []);
  const register = (id: string) => (el: HTMLElement | null) => {
    if (el) pauseEls.current.set(id, el);
    else pauseEls.current.delete(id);
  };

  /* The turn: the person's last words and the agent's answer to them */
  const turnNo = turns.filter((t) => t.speaker === "person").length;
  const lastPerson = [...turns].reverse().find((t) => t.speaker === "person");
  const answer =
    lastAgent && lastPerson && turns.indexOf(lastAgent) > turns.indexOf(lastPerson)
      ? lastAgent
      : undefined;
  // Until the agent answers, its previous answer stays above the person's words – so a cut-off answer is still in view
  const before = lastPerson
    ? [...turns.slice(0, turns.indexOf(lastPerson))].reverse().find((t) => t.speaker === "agent")
    : undefined;
  const lines = (
    lastPerson ? (answer ? [lastPerson, answer] : [before, lastPerson]) : [lastAgent]
  ).filter(Boolean) as VoiceTurn[];

  /* The latency of this turn – or the last one while the person speaks */
  const thinking = status === "thinking";
  // While the agent thinks, the bar keeps the last answer's parts – they grow or shrink once the new numbers are in
  const shownTurn = lastAgent;
  const took = responseOf(shownTurn);
  const parts = cleanParts(shownTurn?.latency);
  const scale = Math.max(budgetMs * 1.25, took ?? 0, 1);
  const delta = took !== undefined ? took - budgetMs : undefined;
  const history = agentTurns.map(responseOf).filter(finite);
  const p50 = percentile(history, 50);
  const busy = status === "thinking" || status === "speaking";
  const badgeTone = paused ? undefined : TONE[status];
  const budgetAt = Math.min(100, (budgetMs / scale) * 100);

  /** A face before a name: the person's photo, the agent's pixel mark */
  const agentName = String(agent?.name ?? "").trim() || "Agent";
  const personLabel = String(personName ?? "").trim() || "You";
  const face = (speaker: "person" | "agent") =>
    speaker === "agent" ? (
      <AgentMark id={agent.id || agent.name || "agent"} />
    ) : personAvatar ? (
      <img
        className="grid flex-none place-items-center w-4 h-4 rounded-full object-cover bg-muted text-[9px] font-medium leading-none text-muted-foreground shadow-[0_0_0_0.5px_var(--border)]"
        src={personAvatar}
        alt=""
      />
    ) : (
      <span
        className="grid flex-none place-items-center w-4 h-4 rounded-full bg-muted text-[9px] font-medium leading-none text-muted-foreground shadow-[0_0_0_0.5px_var(--border)]"
        data-initial=""
      >
        {personLabel[0].toUpperCase()}
      </span>
    );

  // Screen readers hear each turn once it is over, never word by word
  const [announced, setAnnounced] = useState("");
  const doneTurn = turns.length > 1 ? turns[turns.length - 2] : undefined;
  useEffect(() => {
    if (!doneTurn) return;
    const text =
      doneTurn.speaker === "agent" && finite(doneTurn.spoken)
        ? wholeWords(doneTurn.text, doneTurn.spoken)
        : doneTurn.text;
    setAnnounced(
      `${doneTurn.speaker === "agent" ? agentName : personLabel}: ${text}${doneTurn.interrupted ? " (interrupted)" : ""}`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneTurn?.id, doneTurn?.interrupted]);

  return (
    <section
      ref={rootRef}
      data-slot="voice-session"
      className={cn(
        "@container box-border flex flex-col w-full min-w-0 rounded-lg bg-card shadow-card font-sans text-[13px] font-normal leading-5 text-foreground antialiased tabular-nums transition-[height] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
        "[--vsn-person:color-mix(in_srgb,var(--foreground)_82%,transparent)] [--vsn-agent:var(--info)] [--vsn-dot:color-mix(in_srgb,var(--foreground)_10%,transparent)]",
        resizing && "overflow-clip",
        className,
      )}
      data-status={status}
      data-paused={paused || undefined}
      data-resizing={resizing || undefined}
      style={
        {
          ...(agent.color ? { "--vsn-agent": agent.color } : null),
          ...(height !== null ? { height } : null),
        } as CSSProperties
      }
      aria-label={`Voice call with ${agentName}`}
    >
      <div className="flex flex-none flex-col min-w-0" ref={bodyRef}>
        <header
          data-slot="voice-session-head"
          className="flex items-center gap-2 h-7 min-w-0 mt-4 mr-3.5 mb-0 ml-5 @max-[380px]:mt-3 @max-[380px]:mr-2 @max-[380px]:ml-3.5"
        >
          <AgentMark id={agent.id || agent.name || "agent"} busy={busy && !paused} />
          <h3
            className="flex-[0_1_auto] min-w-0 m-0 truncate text-[13px] font-medium leading-5 text-foreground whitespace-nowrap"
            dir="auto"
          >
            {String(title ?? "").trim() || agentName}
          </h3>
          {subtitle && (
            <span
              className="flex-[0_2_auto] min-w-0 truncate text-muted-foreground whitespace-nowrap @max-[380px]:hidden"
              dir="auto"
            >
              {subtitle}
            </span>
          )}
          {settings && settings.some((sec) => sec.items?.length) && (
            <SettingsMenu sections={settings} />
          )}
        </header>
        <div
          data-slot="voice-session-turn-panel"
          className="min-w-0 pt-[18px] px-5 pb-[30px] @max-[380px]:pt-3.5 @max-[380px]:px-3.5 @max-[380px]:pb-[18px]"
        >
          <div className="flex items-center gap-2 h-5">
            <b className="flex-none font-medium text-foreground">
              {turnNo ? `Turn ${turnNo}` : "Waiting"}
            </b>
            <span
              className={badgeVariants({ tone: badgeTone ?? "neutral" })}
              data-tone={badgeTone}
              role="status"
            >
              {paused ? "Paused" : (LABEL[status] ?? status)}
            </span>
          </div>
          {showTranscript && (
            <div data-slot="voice-session-words" className="grid content-start gap-1 min-h-16 mt-3">
              {lines.length === 0 && (
                <p className="m-0 text-muted-foreground">
                  {status === "connecting"
                    ? "Connecting the call…"
                    : "Waiting for someone to speak"}
                </p>
              )}
              {lines.map((t) => {
                const isAgent = t.speaker === "agent";
                const spoken = isAgent && finite(t.spoken) ? Math.max(0, t.spoken) : t.text.length;
                // While the agent speaks, only a few words ahead of its voice show, so the word being said stays in view
                const ahead = t.text.slice(spoken).match(/^(\s*\S+){0,6}/)?.[0] ?? "";
                const text =
                  isAgent && t.interrupted
                    ? wholeWords(t.text, spoken)
                    : isAgent && spoken < t.text.length
                      ? t.text.slice(0, spoken) + ahead
                      : t.text;
                const words = text.match(/\S+\s*/g) ?? [];
                let at = 0;
                return (
                  <p
                    key={t.id}
                    className="grid grid-cols-[72px_minmax(0,1fr)] @max-[380px]:grid-cols-1 m-0"
                    data-speaker={t.speaker}
                  >
                    <span
                      className="flex items-center gap-1.5 self-start min-w-0 h-5 pr-1.5 text-[12px] leading-5 text-muted-foreground whitespace-nowrap @max-[380px]:text-[11px] @max-[380px]:leading-4 [&>span]:min-w-0 [&>span]:truncate"
                      dir="auto"
                    >
                      {face(t.speaker)}
                      <span>{isAgent ? agentName : personLabel}</span>
                    </span>
                    <span
                      className="flex flex-col justify-end min-w-0 max-h-10 overflow-hidden text-foreground break-anywhere"
                      dir="auto"
                    >
                      <span className="block">
                        {words.map((w, k) => {
                          const start = at;
                          at += w.length;
                          const said = !isAgent || t.interrupted || start < spoken;
                          return (
                            <span
                              key={k}
                              className={cn(
                                "transition-colors duration-[220ms] motion-reduce:transition-none",
                                said ? "text-inherit" : "text-foreground/28",
                              )}
                              data-said={said || undefined}
                            >
                              {w}
                            </span>
                          );
                        })}
                        {isAgent && t.interrupted && (
                          <span className="inline-flex items-center h-[18px] ml-1 px-1.5 py-0 rounded-[5px] bg-muted text-[11px] font-medium leading-4 text-muted-foreground align-[1px] whitespace-nowrap">
                            Interrupted
                          </span>
                        )}
                      </span>
                    </span>
                  </p>
                );
              })}
            </div>
          )}
          <div
            data-slot="voice-session-lanes"
            className="relative grid grid-cols-[72px_minmax(0,1fr)] @max-[380px]:grid-cols-[22px_minmax(0,1fr)] mt-4"
          >
            <span
              className="absolute left-0 flex items-center gap-1.5 max-w-[66px] text-[12px] leading-4 text-muted-foreground whitespace-nowrap"
              style={{ top: LANE / 2 - 8 }}
              dir="auto"
            >
              {face("person")}
              <span className="min-w-0 truncate @max-[380px]:hidden">{personLabel}</span>
            </span>
            <span
              className="absolute left-0 flex items-center gap-1.5 max-w-[66px] text-[12px] leading-4 text-muted-foreground whitespace-nowrap"
              style={{ top: LANE + GAP + LANE / 2 - 8 }}
              dir="auto"
            >
              {face("agent")}
              <span className="min-w-0 truncate @max-[380px]:hidden">{agentName}</span>
            </span>
            <div
              data-slot="voice-session-track"
              className="relative col-start-2 min-w-0"
              style={{ height: HEIGHT }}
            >
              <canvas
                ref={canvasRef}
                className="absolute inset-0 w-full h-full [mask:linear-gradient(to_right,transparent,#000_18%)] [-webkit-mask:linear-gradient(to_right,transparent,#000_18%)]"
                aria-hidden="true"
              />
              {pauses.map((p) => {
                const turn = turns.find((t) => t.id === p.id);
                const pauseMs = responseOf(turn) ?? (p.to - p.from) * STEP;
                const split = shares(turn?.latency);
                const slow = pauseMs > budgetMs;
                const name = `Answered in ${ms(pauseMs)}${slow ? `, ${ms(pauseMs - budgetMs)} over budget` : ""}${split.length ? ` – ${split.map((s) => `${s.label} ${s.text}`).join(", ")}` : ""}`;
                return (
                  <span
                    key={p.id}
                    ref={register(p.id)}
                    className="absolute left-0 z-1 grid place-items-center h-5 will-change-[transform,width]"
                    data-from={p.from}
                    data-to={p.to}
                    data-slow={slow || undefined}
                    style={{ top: LANE }}
                  >
                    <ControlButton
                      type="button"
                      className={cn(
                        "group/pause absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 inline-flex items-center h-[18px] px-[5px] py-0 rounded-[5px] border-0 text-[11px] leading-4 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2",
                        slow
                          ? "bg-destructive-soft text-destructive"
                          : "bg-transparent text-muted-foreground",
                      )}
                      aria-label={name}
                    >
                      <b className="font-medium">{ms(pauseMs)}</b>
                      <span
                        data-slot="voice-session-tag"
                        className="absolute bottom-[calc(100%+8px)] left-1/2 z-3 block w-[184px] pt-[7px] px-2.5 pb-2 rounded-md bg-foreground text-background text-[11px] leading-4 text-left pointer-events-none opacity-0 -translate-x-1/2 translate-y-[3px] transition-[opacity,transform] duration-[140ms,180ms] ease-[ease,cubic-bezier(0.22,1,0.36,1)] group-hover/pause:opacity-100 group-hover/pause:translate-y-0 group-focus-visible/pause:opacity-100 group-focus-visible/pause:translate-y-0 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                        aria-hidden="true"
                      >
                        <span className="flex items-baseline gap-1.5">
                          <b className="font-medium">{ms(pauseMs)}</b>
                          <span className="opacity-66">
                            {slow ? `${ms(pauseMs - budgetMs)} over` : "voice to voice"}
                          </span>
                        </span>
                        {split.length > 0 && (
                          <span className="grid gap-[3px] mt-1.5 pt-1.5 border-t border-background/15">
                            {split.map((s, i) => (
                              <span
                                key={`${s.label}-${i}`}
                                className="grid grid-cols-[6px_minmax(0,1fr)_auto] items-center gap-2"
                              >
                                <i
                                  className="w-1.5 h-1.5 rounded-[1.5px]"
                                  style={{ background: s.color }}
                                />
                                <span className="truncate opacity-[0.72]" dir="auto">
                                  {s.label}
                                </span>
                                <span className="font-medium text-right">{s.text}</span>
                              </span>
                            ))}
                          </span>
                        )}
                      </span>
                    </ControlButton>
                  </span>
                );
              })}
              {thinking && thinkFrom !== null && (
                <span
                  ref={register("__think")}
                  className="absolute left-0 z-1 grid place-items-center h-5 will-change-[transform,width]"
                  data-live=""
                  data-from={thinkFrom}
                  data-to="now"
                  style={{ top: LANE }}
                  aria-hidden="true"
                >
                  <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 inline-flex items-center h-[18px] px-[5px] py-0 rounded-[5px] text-[11px] leading-4 text-info whitespace-nowrap">
                    <b className="font-medium">0 ms</b>
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>
        <div
          data-slot="voice-session-latency-panel"
          className="min-w-0 pt-7 px-5 pb-[30px] border-t border-border/70 @max-[380px]:pt-[18px] @max-[380px]:px-3.5 @max-[380px]:pb-[18px]"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="flex items-baseline gap-1">
              <b
                ref={liveRef}
                className="text-[20px] font-medium leading-7 tracking-[-0.01em] text-foreground"
              >
                {thinking ? "0" : took !== undefined ? ms(took).split(" ")[0] : "—"}
              </b>
              {(thinking || took !== undefined) && (
                <span ref={liveUnitRef} className="text-[12px] leading-4 text-muted-foreground">
                  {thinking ? "ms" : ms(took ?? 0).split(" ")[1]}
                </span>
              )}
              <span className="ml-1.5 text-[12px] leading-4 text-muted-foreground @max-[380px]:hidden">
                voice to voice
              </span>
            </span>
            {thinking ? (
              <span key="measuring" className={cn(badgeVariants({ tone: "neutral" }), "mt-1")}>
                Measuring
              </span>
            ) : delta !== undefined ? (
              <span
                key="delta"
                className={cn(badgeVariants({ tone: delta > 0 ? "red" : "green" }), "mt-1")}
                data-tone={delta > 0 ? "red" : "green"}
              >
                {ms(Math.abs(delta))} {delta > 0 ? "over" : "under"}
              </span>
            ) : null}
          </div>
          <div
            data-slot="voice-session-bar"
            className="relative flex gap-0.5 h-1.5 mt-3.5 rounded-[3px] bg-muted/60"
            data-waiting={thinking || undefined}
            role="img"
            aria-label={
              took !== undefined
                ? `${ms(took)} of a ${ms(budgetMs)} budget${parts.length ? ": " + parts.map((p) => `${p.label} ${ms(p.ms)}`).join(", ") : ""}`
                : "No answer yet"
            }
          >
            {parts.length ? (
              parts.map((p, i) => (
                // Each part's share of the track, less its share of the 2px gaps, so the bar never runs past its end
                <span
                  key={`${p.label}-${i}`}
                  className={cn(
                    "flex-none h-full rounded-[2px] first:rounded-l-[3px] bg-foreground/25 transition-[width,opacity] duration-[600ms,200ms] ease-[cubic-bezier(0.22,1,0.36,1),ease] motion-reduce:transition-none",
                    thinking && "opacity-45",
                    hot !== null && hot !== i && "opacity-[0.28]",
                  )}
                  data-dim={(hot !== null && hot !== i) || undefined}
                  onPointerEnter={() => setHot(i)}
                  onPointerLeave={() => setHot(null)}
                  style={{
                    width: `calc(${(p.ms / scale) * 100}% - ${(2 * (parts.length - 1)) / parts.length}px)`,
                    background: p.color,
                  }}
                />
              ))
            ) : took !== undefined ? (
              <span
                className={cn(
                  "flex-none h-full rounded-[2px] first:rounded-l-[3px] bg-foreground/25 transition-[width,opacity] duration-[600ms,200ms] ease-[cubic-bezier(0.22,1,0.36,1),ease] motion-reduce:transition-none",
                  thinking && "opacity-45",
                )}
                style={{ width: `${(took / scale) * 100}%` }}
              />
            ) : null}
            <i
              className="absolute -top-[3px] -bottom-[3px] w-0 border-l border-foreground/30 transition-[left] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{ left: `${budgetAt}%` }}
            />
          </div>
          {parts.length > 0 ? (
            <dl
              data-slot="voice-session-legend"
              className={cn(
                "grid grid-cols-3 @max-[380px]:grid-cols-2 gap-x-5 gap-y-2.5 @max-[380px]:gap-x-4 mt-4 mb-0 transition-opacity duration-200 motion-reduce:transition-none",
                thinking && "opacity-45",
              )}
              data-waiting={thinking || undefined}
            >
              {parts.map((p, i) => (
                <div
                  key={`${p.label}-${i}`}
                  className={cn(
                    "flex items-center gap-2 min-w-0 -mx-1.5 -my-1 px-1.5 py-1 rounded-[6px] outline-none cursor-default transition-[opacity,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 motion-reduce:transition-none",
                    hot === i && "bg-muted/60",
                    hot !== null && hot !== i && "opacity-[0.28]",
                  )}
                  data-dim={(hot !== null && hot !== i) || undefined}
                  data-hot={hot === i || undefined}
                  tabIndex={0}
                  aria-label={`${p.label}: ${ms(p.ms)}${took ? `, ${Math.round((p.ms / took) * 100)}% of the wait` : ""}`}
                  onPointerEnter={() => setHot(i)}
                  onPointerLeave={() => setHot(null)}
                  onFocus={() => setHot(i)}
                  onBlur={() => setHot(null)}
                >
                  <dt
                    className="flex flex-1 items-center gap-2 min-w-0 text-[12px] leading-4 text-muted-foreground"
                    dir="auto"
                  >
                    <span
                      className="grid flex-none place-items-center w-4 h-4"
                      style={{ color: p.color }}
                      aria-hidden="true"
                    >
                      {p.icon ?? stepIcon(p.label)}
                    </span>
                    <span className="truncate">{p.label}</span>
                  </dt>
                  <dd className="flex-none m-0 text-[12px] font-medium leading-4 text-foreground">
                    <RollMs value={p.ms} />
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p
              className="h-[42px] mt-4 mb-0 text-[12px] leading-4 text-muted-foreground"
              aria-hidden="true"
            />
          )}
        </div>
        <p className="sr-only m-0" aria-live="polite">
          {announced}
        </p>
        <footer
          data-slot="voice-session-foot"
          className="flex items-center gap-2 min-h-16 pr-3.5 pl-5 border-t border-border/70 @max-[380px]:flex-wrap @max-[380px]:gap-y-2.5 @max-[380px]:min-h-[52px] @max-[380px]:py-3 @max-[380px]:pr-2.5 @max-[380px]:pl-3.5"
        >
          <span className="flex items-center gap-1.5 min-w-0 overflow-hidden @max-[380px]:flex-[1_0_100%] @max-[380px]:gap-1">
            {status === "ended" && (
              <span className="inline-flex flex-none items-center gap-[5px] h-[22px] pr-[7px] pl-1.5 @max-[380px]:px-1.5 rounded-[6px] bg-muted/70 text-[12px] leading-4 text-muted-foreground whitespace-nowrap">
                Call ended
              </span>
            )}
            {elapsed !== null && (
              <span
                className="inline-flex flex-none items-center gap-[5px] h-[22px] pr-[7px] pl-1.5 @max-[380px]:px-1.5 rounded-[6px] bg-muted/70 text-[12px] leading-4 text-muted-foreground whitespace-nowrap [&>svg]:w-3.5 [&>svg]:h-3.5 [&>svg]:text-muted-foreground @max-[380px]:[&>svg]:hidden"
                title="Call time"
              >
                <Icon d={CLOCK} />
                {clock(elapsed)}
              </span>
            )}
            <span className="inline-flex flex-none items-center gap-[5px] h-[22px] pr-[7px] pl-1.5 @max-[380px]:px-1.5 rounded-[6px] bg-muted/70 text-[12px] leading-4 text-muted-foreground whitespace-nowrap [&>svg]:w-3.5 [&>svg]:h-3.5 [&>svg]:text-muted-foreground @max-[380px]:[&>svg]:hidden">
              <Icon d={TURNS} />
              {turnNo} {turnNo === 1 ? "turn" : "turns"}
            </span>
            {p50 !== undefined && (
              <span
                className="inline-flex flex-none items-center gap-[5px] h-[22px] pr-[7px] pl-1.5 @max-[380px]:px-1.5 rounded-[6px] bg-muted/70 text-[12px] leading-4 text-muted-foreground whitespace-nowrap [&>svg]:w-3.5 [&>svg]:h-3.5 [&>svg]:text-muted-foreground @max-[380px]:[&>svg]:hidden"
                title="Median voice to voice"
              >
                <Icon d={GAUGE} />
                P50 {ms(p50)}
              </span>
            )}
          </span>
          {status !== "ended" && (
            <span className="flex flex-none items-center gap-1.5 ml-auto">
              <ControlButton
                type="button"
                className="inline-flex flex-none items-center gap-1.5 h-7 pr-2.5 pl-2 @max-[380px]:px-2 rounded-[6px] border-0 bg-card dark:bg-secondary shadow-xs text-[13px] font-medium text-foreground whitespace-nowrap cursor-pointer transition-[box-shadow,color,opacity,transform] duration-150 hover:enabled:shadow-card active:enabled:scale-[0.98] disabled:cursor-default disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 motion-reduce:transition-none [@media(pointer:coarse)]:h-8 [&>svg]:text-muted-foreground forced-colors:border forced-colors:border-[CanvasText]"
                aria-pressed={paused}
                onClick={() => onPauseChange?.(!paused)}
              >
                <Icon d={paused ? PLAY : PAUSE} />
                {paused ? "Resume" : "Pause"}
              </ControlButton>
              <ControlButton
                type="button"
                className="inline-flex flex-none items-center gap-1.5 h-7 pr-2.5 pl-2 @max-[380px]:px-2 rounded-[6px] border-0 bg-primary shadow-none text-[13px] font-medium text-primary-foreground whitespace-nowrap cursor-pointer transition-[box-shadow,color,opacity,transform] duration-150 hover:enabled:opacity-92 active:enabled:scale-[0.98] disabled:cursor-default disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 motion-reduce:transition-none [@media(pointer:coarse)]:h-8 [&>svg]:text-current [&>svg]:opacity-80 forced-colors:border forced-colors:border-[CanvasText]"
                onClick={onBargeIn}
                disabled={status === "connecting"}
              >
                <Icon d={MIC} />
                Barge in
              </ControlButton>
            </span>
          )}
        </footer>
      </div>
    </section>
  );
}
