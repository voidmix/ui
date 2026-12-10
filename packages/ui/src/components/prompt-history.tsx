"use client";

import { finiteNumber as num } from "../internal/values";
import { Input as BaseInput } from "@base-ui/react/input";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/*
 * Prompt History – a chat's prompts as a line on a rail, like git for prompts, in a single self-contained file.
 *   · every prompt is a row: a pixel mark of its own in its own colour, what you asked, the files its answer touched and its cost
 *   · the files sit in one tag with their app's logo – a folder, Word, Excel, PDF, Figma… – side by side when there are more
 *   · edit any prompt and a new version branches out right there – the agent answers again from that point,
 *     while the version you left fades back but stays, one click away
 *   · the way to the answer you're on is blue; while the agent writes, its mark twinkles and the prompt shimmers
 *   · point at a prompt and it lifts onto a soft gray fill with a pencil beside it – click to edit it in place
 *   · each new branch is numbered – v2, v3 – and the bar on top counts prompts, versions and cost
 */

export type TurnStatus = "writing" | "done" | "failed" | "stopped";

export type PromptTurn = {
  id: string;
  /** What was asked */
  prompt: string;
  /** The turn this one follows – leave out for the first. A turn whose parent already has a later one starts a new version */
  parent?: string;
  /** "writing" while the agent still answers – defaults to "done" */
  status?: TurnStatus;
  /** The files the answer wrote or changed – a name ending in "/" is a folder. The first one names the tag */
  files?: string[];
  /** What the answer cost */
  cost?: number;
};

export type PromptHistoryProps = {
  turns: PromptTurn[];
  /** The turn you're on – defaults to the last one */
  head?: string;
  /** A prompt was edited – add a new turn with the same parent and the new text. Without it, the rows have no Edit */
  onEdit?: (turn: PromptTurn, prompt: string) => void;
  /** Open a version left behind – move head to its last turn. Without it, those rows have no Open */
  onOpen?: (turn: PromptTurn) => void;
  /** Shows the edit box on a turn with this text, without taking focus – to play an edit back, e.g. in a demo */
  draft?: {
    id: string;
    text: string;
  } | null;
  /** The agent that answers – its pixel mark comes from id */
  agent?: {
    id: string;
    name: string;
  };
  /** What the chat is about – e.g. "Launch email" */
  chat?: string;
  /** A logo of your own for a file – return nothing to keep the built-in one */
  fileIcon?: (name: string) => ReactNode;
  /** Formats a cost – defaults to dollars */
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* ---------- Helpers ---------- */

/** Every row is this tall, and the lanes of the rail this far apart */
const ROW = 30;
const LANE = 14;
/** Room under the last turn inside the list */
const PAD = 10;
/** Where the first lane sits, from the card's start edge */
const RAIL = 22;
/** The dot sits at the row's middle */
const DOT = ROW / 2;

type Placed = {
  turn: PromptTurn;
  row: number;
  lane: number;
  /** The row of its parent – undefined for a first turn */
  from?: number;
  /** The parent's lane */
  fromLane?: number;
  /** The first turn of a new version: its number */
  version?: number;
};

type FileKind =
  | "folder"
  | "word"
  | "excel"
  | "powerpoint"
  | "pdf"
  | "figma"
  | "image"
  | "code"
  | "text";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** $1,234.50 – and <$0.01 for a cost that's there but rounds to nothing */
const dollars = (n: number) =>
  n !== 0 && Math.abs(n) < 0.005 ? `${n < 0 ? "-" : ""}<$0.01` : usd.format(n);

/** A number from the outside: NaN and Infinity count as not given */

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/**
 * Lanes for the rail, like git's graph: a turn continues its parent's lane, unless the parent already has a later
 * one – then it starts a new version on the first lane that's free between the two rows
 */
function layout(turns: PromptTurn[]): Placed[] {
  const rowOf = new Map<string, number>();
  turns.forEach((t, i) => {
    if (!rowOf.has(t.id)) rowOf.set(t.id, i);
  });
  const lastOn: number[] = [];
  const taken = new Set<string>();
  const placed: Placed[] = [];
  // Several first turns: every one after the first is an edit of the first prompt
  let roots = 0;
  let versions = 1;
  const free = (from: number) => {
    let lane = 0;
    while ((lastOn[lane] ?? -1) >= from) lane++;
    return lane;
  };
  turns.forEach((turn, row) => {
    const from = turn.parent !== undefined ? rowOf.get(turn.parent) : undefined;
    // A parent that comes later (or is itself) can't be drawn – that turn starts fresh
    const parent = from !== undefined && from < row ? placed[from] : undefined;
    let lane: number;
    let version: number | undefined;
    if (parent && !taken.has(parent.turn.id) && lastOn[parent.lane] === parent.row) {
      lane = parent.lane;
    } else if (!parent && roots === 0) {
      lane = free(row);
    } else {
      lane = free(parent ? parent.row : 0);
      version = ++versions;
    }
    if (!parent) roots++;
    if (parent) taken.add(parent.turn.id);
    lastOn[lane] = row;
    placed.push({
      turn,
      row,
      lane,
      from: parent?.row,
      fromLane: parent?.lane,
      version,
    });
  });
  return placed;
}

const x = (lane: number) => RAIL + lane * LANE;
const y = (row: number) => row * ROW + DOT;

/** From a parent to its turn: straight down its lane – or, for a new version, out sideways right under the parent */
const path = (p: Placed) => {
  const x0 = x(p.fromLane!);
  const y0 = y(p.from!);
  const x1 = x(p.lane);
  const y1 = y(p.row);
  if (x0 === x1) return `M${x0} ${y0}V${y1}`;
  const bend = y0 + ROW * 0.85;
  return `M${x0} ${y0}C${x0} ${y0 + ROW * 0.5} ${x1} ${bend - ROW * 0.45} ${x1} ${bend}V${y1}`;
};

/* ---------- Agent mark: the default agent icon, as in Collaboration Stream ---------- */

/** Every answer gets its own mark and tint, in turn from the design system's palette */
const TONES = ["blue", "purple", "teal", "orange", "pink", "green"] as const;
type AgentTone = (typeof TONES)[number];

const AGENT_TONE_CLASSES: Record<AgentTone, string> = {
  blue: "bg-info",
  purple: "bg-chart-5",
  teal: "bg-[var(--ui-teal)]",
  orange: "bg-chart-1",
  pink: "bg-[var(--ui-pink)]",
  green: "bg-success",
};

function AgentMark({ id, busy, tone = "blue" }: { id: string; busy?: boolean; tone?: AgentTone }) {
  return (
    <span
      data-slot="prompt-history-agent"
      className="grid size-4 flex-none [grid-template-columns:repeat(3,_3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center]"
      data-busy={busy ? "" : undefined}
      data-tone={tone}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] forced-colors:bg-[CanvasText]",
            AGENT_TONE_CLASSES[tone],
            on ? "opacity-100" : "opacity-0",
            busy &&
              on &&
              "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none",
          )}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
}

/* ---------- Icons ---------- */

const HistoryMark = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M5 2.5v11"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.45"
    />
    <path
      d="M5 8c0 2 1.6 2.6 3.2 2.6H9"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.45"
    />
    <rect x="2.75" y="2.75" width="4.5" height="4.5" rx="1.5" fill="currentColor" />
    <rect x="9" y="8.35" width="4.5" height="4.5" rx="1.5" fill="currentColor" />
  </svg>
);

const EditIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="M7.6 2.3 9.7 4.4M2 10l.5-2.3 5.6-5.6a1 1 0 0 1 1.4 0l.7.7a1 1 0 0 1 0 1.4L4.6 9.8Z"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
  </svg>
);

const OpenIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="M3 2.5v4.2c0 1.2 1 2.1 2.1 2.1H9.5"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <path
      d="M7.6 6.8 9.6 8.8l-2 2"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const SendIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="M6 10V2.4M2.8 5.4 6 2.2l3.2 3.2"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* ---------- Files: one tag per answer, with the logo of the app each file opens in ---------- */

const KINDS: [FileKind, string[]][] = [
  ["word", ["doc", "docx", "pages", "rtf"]],
  ["excel", ["xls", "xlsx", "csv", "numbers"]],
  ["powerpoint", ["ppt", "pptx", "key"]],
  ["pdf", ["pdf"]],
  ["figma", ["fig"]],
  ["image", ["png", "jpg", "jpeg", "gif", "webp", "svg", "heic", "avif"]],
  [
    "code",
    ["js", "jsx", "ts", "tsx", "json", "html", "css", "py", "go", "rs", "rb", "sql", "yml", "yaml"],
  ],
];

const isFolder = (name: string) => /[\\/]$/.test(name.trim());

const kindOf = (name: string): FileKind => {
  if (isFolder(name)) return "folder";
  const ext = /\.([a-z0-9]+)$/i.exec(name.trim())?.[1]?.toLowerCase() ?? "";
  return KINDS.find(([, exts]) => exts.includes(ext))?.[0] ?? "text";
};

/** The name as it's shown – a folder without its slash, a path without its folders */
const fileName = (name: string) =>
  name
    .trim()
    .replace(/[\\/]+$/, "")
    .split(/[\\/]/)
    .pop() || name;

/** The macOS folder: a darker back with its tab, a lighter front with a soft top light and two creases near the foot */
function FolderLogo() {
  const id = "prhc-folder" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg viewBox="0 0 32 26" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3E9FDF" />
          <stop offset="1" stopColor="#2B88D2" />
        </linearGradient>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#74C9F9" />
          <stop offset="1" stopColor="#5BB6EE" />
        </linearGradient>
      </defs>
      <path
        d="M3.2 0h7.6c1.1 0 1.8.3 2.6 1l1.5 1.3c.6.5 1.2.7 2 .7h11.9A3.2 3.2 0 0 1 32 6.2v16.6a3.2 3.2 0 0 1-3.2 3.2H3.2A3.2 3.2 0 0 1 0 22.8V3.2A3.2 3.2 0 0 1 3.2 0Z"
        fill={`url(#${id}b)`}
      />
      <rect y="5" width="32" height="21" rx="3.2" fill={`url(#${id}f)`} />
      <rect x="0.6" y="5.3" width="30.8" height="0.8" rx="0.4" fill="#fff" opacity="0.28" />
      <rect y="21.2" width="32" height="0.7" fill="#fff" opacity="0.22" />
      <rect y="22.8" width="32" height="0.7" fill="#fff" opacity="0.16" />
    </svg>
  );
}

function ExcelLogo() {
  const id = "prhc-excel" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg viewBox="0 0 486 500" aria-hidden="true">
      <defs>
        <radialGradient
          id={`${id}-0`}
          gradientUnits="userSpaceOnUse"
          cx="-746.659"
          cy="781.440"
          fx="-746.659"
          fy="781.440"
          r="13.89"
          gradientTransform="matrix(-28.325,-29.807,-23.119,21.979,-2596.389,-38900.308)"
        >
          <stop offset="0.06" stopColor="#379539" stopOpacity="1" />
          <stop offset="0.42" stopColor="#297c2d" stopOpacity="1" />
          <stop offset="0.7" stopColor="#15561c" stopOpacity="1" />
        </radialGradient>
        <radialGradient
          id={`${id}-1`}
          gradientUnits="userSpaceOnUse"
          cx="-773.190"
          cy="771.25"
          fx="-773.190"
          fy="771.25"
          r="13.89"
          gradientTransform="matrix(-11.976,-11.581,-8.958,9.268,-2155.120,-15858.879)"
        >
          <stop offset="0" stopColor="#073b10" stopOpacity="0.698" />
          <stop offset="0.99" stopColor="#084a13" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id={`${id}-2`}
          gradientUnits="userSpaceOnUse"
          x1="69.43"
          y1="210.330"
          x2="260.839"
          y2="210.330"
          gradientTransform="matrix(1,0,0,-1,0,502)"
        >
          <stop offset="0" stopColor="#52d17c" stopOpacity="1" />
          <stop offset="0.33" stopColor="#4aa647" stopOpacity="1" />
        </linearGradient>
        <linearGradient
          id={`${id}-3`}
          gradientUnits="userSpaceOnUse"
          x1="194.399"
          y1="335.329"
          x2="194.399"
          y2="161.679"
          gradientTransform="matrix(1,0,0,-1,0,502)"
        >
          <stop offset="0" stopColor="#29852f" stopOpacity="0.301" />
          <stop offset="0.5" stopColor="#4aa647" stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id={`${id}-4`}
          gradientUnits="userSpaceOnUse"
          x1="80.489"
          y1="297.220"
          x2="311.450"
          y2="497.540"
          gradientTransform="matrix(1,0,0,-1,0,502)"
        >
          <stop offset="0" stopColor="#66d052" stopOpacity="1" />
          <stop offset="1" stopColor="#85e972" stopOpacity="1" />
        </linearGradient>
        <radialGradient
          id={`${id}-5`}
          gradientUnits="userSpaceOnUse"
          cx="-824.109"
          cy="810.989"
          fx="-824.109"
          fy="810.989"
          r="13.89"
          gradientTransform="matrix(-9.02,-0.000,-0.000,19.09,-7120.399,-15378.690)"
        >
          <stop offset="0.29" stopColor="#4eb43b" stopOpacity="1" />
          <stop offset="1" stopColor="#72cc61" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id={`${id}-6`}
          gradientUnits="userSpaceOnUse"
          x1="182.110"
          y1="377"
          x2="69.43"
          y2="377"
          gradientTransform="matrix(1,0,0,-1,0,502)"
        >
          <stop offset="0.18" stopColor="#c0e075" stopOpacity="0" />
          <stop offset="1" stopColor="#d1eb95" stopOpacity="1" />
        </linearGradient>
        <radialGradient
          id={`${id}-7`}
          gradientUnits="userSpaceOnUse"
          cx="-769.140"
          cy="808.900"
          fx="-769.140"
          fy="808.900"
          r="13.89"
          gradientTransform="matrix(-16.907,-13.681,13.641,-16.863,-23523.369,3309.709)"
        >
          <stop offset="0.44" stopColor="#79e96d" stopOpacity="1" />
          <stop offset="1" stopColor="#d0eb76" stopOpacity="1" />
        </radialGradient>
        <radialGradient
          id={`${id}-8`}
          gradientUnits="userSpaceOnUse"
          cx="-675.640"
          cy="793.280"
          fx="-675.640"
          fy="793.280"
          r="13.89"
          gradientTransform="matrix(15.991,15.997,45.541,-45.547,-25315.849,47178.179)"
        >
          <stop offset="0" stopColor="#20a85e" stopOpacity="1" />
          <stop offset="0.94" stopColor="#09442a" stopOpacity="1" />
        </radialGradient>
        <radialGradient
          id={`${id}-9`}
          gradientUnits="userSpaceOnUse"
          cx="-657.619"
          cy="853.989"
          fx="-657.619"
          fy="853.989"
          r="13.89"
          gradientTransform="matrix(0.000,11.2,12.9,-0.000,-10902.849,7734.799)"
        >
          <stop offset="0.58" stopColor="#33a662" stopOpacity="0" />
          <stop offset="0.97" stopColor="#98f0b0" stopOpacity="0.301" />
        </radialGradient>
      </defs>
      <path
        fill={`url(#${id}-0)`}
        d="M 69.429 159.718 C 69.429 125.199 97.410 97.218 131.921 97.218 L 486.011 97.218 L 486.011 458.328 C 486.011 481.339 467.359 500 444.351 500 L 152.738 500 C 106.730 500 69.429 462.691 69.429 416.671 Z M 69.429 159.718 "
      />
      <path
        fill={`url(#${id}-1)`}
        d="M 69.429 159.718 C 69.429 125.199 97.410 97.218 131.921 97.218 L 486.011 97.218 L 486.011 458.328 C 486.011 481.339 467.359 500 444.351 500 L 152.738 500 C 106.730 500 69.429 462.691 69.429 416.671 Z M 69.429 159.718 "
      />
      <path
        fill={`url(#${id}-2)`}
        d="M 69.429 229.171 C 69.429 194.648 97.410 166.671 131.921 166.671 L 319.378 166.671 C 296.371 166.671 277.718 185.328 277.718 208.339 L 277.718 291.671 C 277.718 314.679 259.070 333.339 236.058 333.339 L 152.75 333.339 C 106.738 333.339 69.441 370.648 69.441 416.671 L 69.441 229.171 Z M 69.429 229.171 "
      />
      <path
        fill={`url(#${id}-3)`}
        d="M 69.429 229.171 C 69.429 194.648 97.410 166.671 131.921 166.671 L 319.378 166.671 C 296.371 166.671 277.718 185.328 277.718 208.339 L 277.718 291.671 C 277.718 314.679 259.070 333.339 236.058 333.339 L 152.75 333.339 C 106.738 333.339 69.441 370.648 69.441 416.671 L 69.441 229.171 Z M 69.429 229.171 "
      />
      <path
        fill={`url(#${id}-4)`}
        d="M 69.429 83.328 C 69.429 37.308 106.730 0 152.738 0 L 319.371 0 L 319.371 166.671 L 152.738 166.671 C 106.730 166.671 69.429 203.980 69.429 250 Z M 69.429 83.328 "
      />
      <path
        fill={`url(#${id}-5)`}
        d="M 69.429 83.328 C 69.429 37.308 106.730 0 152.738 0 L 319.371 0 L 319.371 166.671 L 152.738 166.671 C 106.730 166.671 69.429 203.980 69.429 250 Z M 69.429 83.328 "
      />
      <path
        fill={`url(#${id}-6)`}
        d="M 69.429 83.328 C 69.429 37.308 106.730 0 152.738 0 L 319.371 0 L 319.371 166.671 L 152.738 166.671 C 106.730 166.671 69.429 203.980 69.429 250 Z M 69.429 83.328 "
      />
      <path
        fill={`url(#${id}-7)`}
        d="M 319.371 0 L 444.339 0 C 467.347 0 486 18.652 486 41.660 L 486 125.011 C 486 148.019 467.347 166.671 444.339 166.671 L 319.371 166.671 C 296.363 166.671 277.710 148.019 277.710 125.011 L 277.710 41.660 C 277.710 18.652 296.363 0 319.371 0 Z M 319.371 0 "
      />
      <path
        fill={`url(#${id}-8)`}
        d="M 45.128 236.109 L 177.039 236.109 C 201.964 236.109 222.171 256.316 222.171 281.238 L 222.171 413.199 C 222.171 438.125 201.964 458.328 177.039 458.328 L 45.128 458.328 C 20.207 458.328 0 438.125 0 413.199 L 0 281.238 C 0 256.316 20.207 236.109 45.128 236.109 Z M 45.128 236.109 "
      />
      <path
        fill={`url(#${id}-9)`}
        d="M 45.128 236.109 L 177.039 236.109 C 201.964 236.109 222.171 256.316 222.171 281.238 L 222.171 413.199 C 222.171 438.125 201.964 458.328 177.039 458.328 L 45.128 458.328 C 20.207 458.328 0 438.125 0 413.199 L 0 281.238 C 0 256.316 20.207 236.109 45.128 236.109 Z M 45.128 236.109 "
      />
      <path
        fill="#ffffff"
        fillOpacity="1"
        d="M 169.480 410.710 L 135.230 410.710 L 113.730 370.238 C 112.960 368.820 112.371 367.699 111.960 366.871 C 111.609 365.988 111.218 364.980 110.808 363.859 L 110.460 363.859 C 109.929 365.281 109.429 366.429 108.960 367.308 C 108.488 368.199 107.929 369.289 107.281 370.589 L 84.980 410.699 L 52.679 410.699 L 91.441 347.121 L 55.339 283.718 L 89.140 283.718 L 108.25 319.851 C 109.019 321.328 109.671 322.628 110.199 323.75 C 110.789 324.808 111.378 326.078 111.968 327.558 L 112.320 327.558 C 113.140 325.851 113.789 324.488 114.269 323.488 C 114.800 322.488 115.511 321.160 116.390 319.511 L 136.210 283.738 L 168.421 283.738 L 131.789 346.171 L 169.488 410.718 Z M 169.480 410.710 "
      />
    </svg>
  );
}

function WordLogo() {
  const id = "prhc-word" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg viewBox="0 0 35 36" aria-hidden="true">
      <defs>
        <radialGradient
          id={`${id}-0`}
          cx="-619.29"
          cy="488.84"
          fx="-619.29"
          fy="488.84"
          r="1"
          gradientTransform="translate(29495.74 9885.89) scale(47.57 -20.15)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset=".18" stopColor="#1657f4" />
          <stop offset=".57" stopColor="#0036c4" />
        </radialGradient>
        <linearGradient
          id={`${id}-1`}
          x1="5"
          y1="97"
          x2="27.97"
          y2="97"
          gradientTransform="translate(0 116) scale(1 -1)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#66c0ff" />
          <stop offset=".26" stopColor="#0094f0" />
        </linearGradient>
        <radialGradient
          id={`${id}-2`}
          cx="-637.72"
          cy="517.98"
          fx="-637.72"
          fy="517.98"
          r="1"
          gradientTransform="translate(-40017.96 -12225.34) rotate(133.55) scale(29.36 -72.32)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset=".14" stopColor="#d471ff" />
          <stop offset=".83" stopColor="#509df5" stopOpacity="0" />
        </radialGradient>
        <radialGradient
          id={`${id}-3`}
          cx="-611.76"
          cy="514.18"
          fx="-611.76"
          fy="514.18"
          r="1"
          gradientTransform="translate(-52234.57 11411.47) rotate(90) scale(18.62 -101.65)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset=".28" stopColor="#4f006f" stopOpacity="0" />
          <stop offset="1" stopColor="#4f006f" />
        </radialGradient>
        <linearGradient
          id={`${id}-4`}
          x1="5"
          y1="107.22"
          x2="35"
          y2="106.72"
          gradientTransform="translate(0 116) scale(1 -1)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#9deaff" />
          <stop offset=".2" stopColor="#3bd5ff" />
        </linearGradient>
        <radialGradient
          id={`${id}-5`}
          cx="-650.27"
          cy="515.34"
          fx="-650.27"
          fy="515.34"
          r="1"
          gradientTransform="translate(-26921.47 -31089.42) rotate(166.85) scale(29.49 -70.64)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset=".06" stopColor="#e4a7fe" />
          <stop offset=".54" stopColor="#e4a7fe" stopOpacity="0" />
        </radialGradient>
        <radialGradient
          id={`${id}-6`}
          cx="-600.8"
          cy="515.58"
          fx="-600.8"
          fy="515.58"
          r="1"
          gradientTransform="translate(1363.5 17878.99) rotate(45) scale(22.63 -22.63)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset=".08" stopColor="#367af2" />
          <stop offset=".87" stopColor="#001a8f" />
        </radialGradient>
        <radialGradient
          id={`${id}-7`}
          cx="-598.04"
          cy="557.24"
          fx="-598.04"
          fy="557.24"
          r="1"
          gradientTransform="translate(-7105.12 6724.6) rotate(90) scale(11.2 -12.77)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset=".59" stopColor="#2763e5" stopOpacity="0" />
          <stop offset=".97" stopColor="#58aafe" />
        </radialGradient>
      </defs>
      <path
        d="M5,27.09l14-17.09,16,11.11v11.39c0,1.93-1.57,3.5-3.5,3.5H11c-3.31,0-6-2.69-6-6v-2.91Z"
        fill={`url(#${id}-0)`}
      />
      <path
        d="M5,15.04c0-2.49,2.01-4.5,4.5-4.5h20.39l5.11-2.54v12.5c0,1.93-1.57,3.5-3.5,3.5H11c-3.31,0-6,2.69-6,6v-14.96Z"
        fill={`url(#${id}-1)`}
      />
      <path
        d="M5,15.04c0-2.49,2.01-4.5,4.5-4.5h20.39l5.11-2.54v12.5c0,1.93-1.57,3.5-3.5,3.5H11c-3.31,0-6,2.69-6,6v-14.96Z"
        fill={`url(#${id}-2)`}
        fillOpacity=".6"
      />
      <path
        d="M5,15.04c0-2.49,2.01-4.5,4.5-4.5h20.39l5.11-2.54v12.5c0,1.93-1.57,3.5-3.5,3.5H11c-3.31,0-6,2.69-6,6v-14.96Z"
        fill={`url(#${id}-3)`}
        fillOpacity=".1"
      />
      <path
        d="M5,6C5,2.69,7.69,0,11,0h20.5c1.93,0,3.5,1.57,3.5,3.5v5c0,1.93-1.57,3.5-3.5,3.5H11c-3.31,0-6,2.69-6,6V6Z"
        fill={`url(#${id}-4)`}
      />
      <path
        d="M5,6C5,2.69,7.69,0,11,0h20.5c1.93,0,3.5,1.57,3.5,3.5v5c0,1.93-1.57,3.5-3.5,3.5H11c-3.31,0-6,2.69-6,6V6Z"
        fill={`url(#${id}-5)`}
        fillOpacity=".8"
      />
      <rect y="17" width="16" height="16" rx="3.25" fill={`url(#${id}-6)`} />
      <rect y="17" width="16" height="16" rx="3.25" fill={`url(#${id}-7)`} fillOpacity=".65" />
      <path
        d="M13.49,20.43l-1.97,9.14h-2.35s-1.16-5.48-1.16-5.48l-1.22,5.49h-2.38l-1.89-9.14h1.94l1.17,6.03,1.16-6.03h2.38l1.21,6.03,1.14-6.03h1.97Z"
        fill="#fff"
      />
    </svg>
  );
}

const PdfLogo = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24">
    <rect x="2" y="2" width="20" height="20" rx="5" fill="#B30B00" />
    <path
      d="M17.6 14.05c-.62-.63-2.3-.37-2.7-.32-.6-.57-1-1.27-1.15-1.52.21-.62.36-1.24.37-1.9 0-.57-.23-1.19-.87-1.19-.23 0-.45.14-.57.33-.28.48-.17 1.45.27 2.45a15.7 15.7 0 0 1-1.03 2.58c-.95.37-2.95 1.29-3.14 2.3-.06.3.04.6.27.79.23.18.5.25.78.25 1.13 0 2.26-1.55 3.03-2.89.65-.21 1.67-.52 2.69-.7 1.2 1.06 2.25 1.23 2.79 1.23.73 0 1-.32 1.08-.53.15-.37.03-.78-.1-.88Zm-.75.52c-.04.22-.26.37-.6.37-.08 0-.17-.01-.26-.04-.61-.15-1.18-.45-1.67-.85.41-.06 1.34-.15 2.01 0 .26.07.53.23.52.52Zm-4.22-5.13c.04-.07.12-.11.2-.11.21 0 .25.25.25.46-.02.48-.11.95-.27 1.41-.35-.92-.28-1.56-.18-1.76Zm-.04 4.39c.25-.48.6-1.37.73-1.74.28.47.75 1.02 1 1.27 0 .02-.98.21-1.73.47Zm-1.84 1.24c-.72 1.18-1.46 1.93-1.86 1.93a.38.38 0 0 1-.21-.06.32.32 0 0 1-.12-.28c.05-.43.88-1.05 2.19-1.59Z"
      fill="#fff"
    />
  </svg>
);

const PowerPointLogo = () => (
  <svg aria-hidden="true" viewBox="0 0 32 32">
    <path d="M18.93 17.3 16.977 3h-.146A12.9 12.9 0 0 0 3.953 15.854V16Z" fill="#ED6C47" />
    <path d="M17.123 3h-.146v13l6.511 2.6L30 16v-.146A12.9 12.9 0 0 0 17.123 3Z" fill="#FF8F6B" />
    <path
      d="M30 16v.143A12.907 12.907 0 0 1 17.12 29h-.287a12.907 12.907 0 0 1-12.88-12.857V16Z"
      fill="#D35230"
    />
    <rect x="2" y="8" width="16" height="16" rx="1.19" fill="#C43E1C" />
    <path
      d="M10.1 11.6a3.8 3.8 0 0 1 2.5.65 2.3 2.3 0 0 1 .87 1.9 2.5 2.5 0 0 1-.4 1.4 2.6 2.6 0 0 1-1.1.95 3.8 3.8 0 0 1-1.65.34H8.8v2.94H7.25V11.6Zm-1.3 4.07h1.2a1.6 1.6 0 0 0 1.1-.33 1.2 1.2 0 0 0 .37-.96c0-.82-.48-1.23-1.43-1.23H8.8Z"
      fill="#fff"
    />
  </svg>
);

const FigmaLogo = () => (
  <svg viewBox="-9.5 0 57 57" aria-hidden="true">
    <path d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0Z" fill="#1ABCFE" />
    <path d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0Z" fill="#0ACF83" />
    <path d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19Z" fill="#FF7262" />
    <path d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5Z" fill="#F24E1E" />
    <path d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5Z" fill="#A259FF" />
  </svg>
);

const PageIcon = () => (
  <svg
    data-slot="prompt-history-page-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinejoin="round"
    aria-hidden="true"
    className="size-[13px] text-muted-foreground"
  >
    <path d="M14 2.5H7A2.5 2.5 0 0 0 4.5 5v14A2.5 2.5 0 0 0 7 21.5h10a2.5 2.5 0 0 0 2.5-2.5V8Z" />
    <path d="M14 2.5V8h5.5" />
  </svg>
);

const ImageIcon = () => (
  <svg
    data-slot="prompt-history-page-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="size-[13px] text-muted-foreground"
  >
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <path d="m21 15-4.3-4.3a1.5 1.5 0 0 0-2.1 0L5 20.5" />
  </svg>
);

const LOGOS: Record<FileKind, () => ReactNode> = {
  folder: FolderLogo,
  word: WordLogo,
  excel: ExcelLogo,
  powerpoint: PowerPointLogo,
  pdf: PdfLogo,
  figma: FigmaLogo,
  image: ImageIcon,
  code: PageIcon,
  text: PageIcon,
};

/** A long name shortens before its extension, so you still see what kind of file it is */
function FileName({ name }: { name: string }) {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 && name.length - dot <= 6 ? name.slice(dot) : "";
  return (
    <span
      data-slot="prompt-history-file"
      className="flex min-w-0 max-w-[124px] @max-[420px]/prhc:hidden"
      dir="auto"
    >
      <span className="min-w-0 overflow-hidden text-ellipsis">
        {ext ? name.slice(0, dot) : name}
      </span>
      {ext && <span className="flex-none">{ext}</span>}
    </span>
  );
}

/** The files of an answer in one tag: up to three logos stacked, the first file's name and how many more */
function FileTag({
  files,
  icon,
  writing,
}: {
  files: string[];
  icon?: (name: string) => ReactNode;
  writing: boolean;
}) {
  const shown = files.slice(0, 3);
  const more = files.length - 1;
  return (
    <span
      data-slot="prompt-history-files"
      className={cn(
        "relative inline-flex h-[22px] min-w-0 flex-[0_1_auto] items-center gap-[5px] overflow-hidden rounded-sm bg-muted/80 ps-[3px] pe-[7px] font-medium [font-variant-numeric:normal] text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-4 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none @max-[420px]/prhc:pe-[5px] forced-colors:border forced-colors:border-[CanvasText]",
        writing &&
          "after:pointer-events-none after:absolute after:inset-0 after:bg-[linear-gradient(90deg,transparent_30%,color-mix(in_srgb,var(--card)_70%,transparent)_50%,transparent_70%)] after:bg-[length:250%_100%] after:content-[''] motion-safe:after:animate-[shimmer_1.1s_linear_infinite] motion-reduce:after:hidden forced-colors:after:hidden",
      )}
      data-writing={writing ? "" : undefined}
      title={files.map(fileName).join("\n")}
    >
      <span className="flex flex-none items-center gap-0.5">
        {shown.map((f, i) => {
          const Logo = LOGOS[kindOf(f)];
          return (
            <span
              key={i}
              className="relative grid size-3.5 place-items-center [&>svg:not([data-slot=prompt-history-page-icon])]:size-3.5"
            >
              {icon?.(f) ?? <Logo />}
            </span>
          );
        })}
      </span>
      <FileName name={fileName(files[0])} />
      {more > 0 && <span className="flex-none text-muted-foreground">+{more}</span>}
    </span>
  );
}

/* ---------- Component ---------- */

export function PromptHistory({
  turns: given,
  head: givenHead,
  onEdit,
  onOpen,
  draft: played = null,
  agent = {
    id: "assistant",
    name: "Assistant",
  },
  chat,
  fileIcon,
  formatCost = dollars,
  title = "Prompt history",
  className,
}: PromptHistoryProps) {
  const label = useId();
  const listRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [stop, setStop] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  // A cost that isn't a number, or is below zero, isn't shown
  const turns = given.map((t) => ({
    ...t,
    prompt: typeof t.prompt === "string" ? t.prompt : "",
    cost: (num(t.cost) ?? -1) >= 0 ? num(t.cost) : undefined,
    files: t.files?.filter((f) => typeof f === "string" && f.trim()),
  }));
  const placed = layout(turns);
  const byId = new Map(placed.map((p) => [p.turn.id, p]));
  const head = (givenHead !== undefined && byId.get(givenHead)) || placed[placed.length - 1];

  // The way to the turn you're on – everything off it is a version you left
  const live = new Set<number>();
  for (let p: Placed | undefined = head; p; p = p.from !== undefined ? placed[p.from] : undefined) {
    live.add(p.row);
  }
  const lanes = Math.max(1, ...placed.map((p) => p.lane + 1));
  const versions = 1 + placed.filter((p) => p.version).length;
  const hasCost = turns.some((t) => t.cost !== undefined);
  const spent = turns.reduce((n, t) => n + (t.cost ?? 0), 0);

  // One tab stop for the list: the row that had focus last, else the turn you're on
  const current = stop !== null && byId.has(stop) ? stop : head?.turn.id;

  // A turn that's gone while it was being edited closes the box
  const editRow = editing !== null ? byId.get(editing) : undefined;
  useEffect(() => {
    if (editing !== null && !editRow) setEditing(null);
  }, [editing, editRow]);

  // How tall the list may get before it scrolls – until then it only grows
  const [max, setMax] = useState(Infinity);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list) setMax(parseFloat(getComputedStyle(list).maxHeight) || Infinity);
  }, [placed.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const full = placed.length * ROW + PAD;
  const scrolls = full > max;

  // Keep the turn you're on in view once the list scrolls – inside the list, without scrolling the page
  useEffect(() => {
    const list = listRef.current;
    if (!list || !head || !scrolls) return;
    const view = Math.min(full, max);
    const top = head.row * ROW;
    if (top < list.scrollTop) {
      list.scrollTo({
        top,
        behavior: "smooth",
      });
    } else if (top + ROW > list.scrollTop + view - PAD) {
      list.scrollTo({
        top: top + ROW - view + PAD,
        behavior: "smooth",
      });
    }
  }, [head?.turn.id, placed.length, scrolls]); // eslint-disable-line react-hooks/exhaustive-deps

  // The prompt is the row's one button – focus moves between them
  const rowEl = (id: string) =>
    listRef.current?.querySelector<HTMLElement>(
      `[data-slot="prompt-history-row"][data-id="${CSS.escape(id)}"] [data-slot="prompt-history-pill"]`,
    );

  const move = (e: KeyboardEvent<HTMLOListElement>) => {
    if (editing !== null) return;
    const at = placed.findIndex((p) => p.turn.id === current);
    const to =
      e.key === "ArrowDown"
        ? at + 1
        : e.key === "ArrowUp"
          ? at - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? placed.length - 1
              : -1;
    if (to < 0 || to >= placed.length || (e.key !== "Home" && e.key !== "End" && at < 0)) return;
    e.preventDefault();
    setStop(placed[to].turn.id);
    rowEl(placed[to].turn.id)?.focus();
  };

  const startEdit = (p: Placed) => {
    if (!onEdit) return;
    setDraft(p.turn.prompt);
    setEditing(p.turn.id);
  };

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!editing || !input) return;
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  }, [editing]);

  const close = (refocus: boolean) => {
    const id = editing;
    setEditing(null);
    if (refocus && id) {
      scheduleMotionFrame(() =>
        rowEl(id)?.focus({
          preventScroll: true,
        }),
      );
    }
  };

  // After sending, focus follows the new version once it's in turns – until then it waits on the prompt you edited
  const follow = useRef<Set<string> | null>(null);
  const send = (p: Placed) => {
    const text = draft.trim();
    close(true);
    if (text && text !== p.turn.prompt.trim() && onEdit) {
      follow.current = new Set(placed.map((q) => q.turn.id));
      onEdit(p.turn, text);
    }
  };

  useEffect(() => {
    const known = follow.current;
    if (!known) return;
    const fresh = placed.find((q) => !known.has(q.turn.id));
    if (!fresh) return;
    follow.current = null;
    setStop(fresh.turn.id);
    scheduleMotionFrame(() =>
      rowEl(fresh.turn.id)?.focus({
        preventScroll: true,
      }),
    );
  }, [placed.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // The main action of a row: Edit on the way you're on, Open on a version you left
  const act = (p: Placed, isLive: boolean) => {
    if (isLive) startEdit(p);
    else onOpen?.(p.turn);
  };

  return (
    <div
      data-slot="prompt-history"
      className={cn(
        "@container/prhc relative box-border w-full rounded-panel border border-border/60 bg-card font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground shadow-card antialiased [&_svg]:block [&_svg]:flex-none",
        className,
      )}
      style={
        {
          "--prhc-gutter": `${RAIL + (lanes - 1) * LANE + 16}px`,
        } as CSSProperties
      }
    >
      <header
        data-slot="prompt-history-head"
        className="flex min-w-0 items-center gap-2 pt-3 pb-1.5 ps-3.5 pe-4"
      >
        <span
          data-slot="prompt-history-mark"
          className="grid w-4 flex-none place-items-center text-muted-foreground/75"
        >
          <HistoryMark />
        </span>
        <span
          data-slot="prompt-history-title"
          className="min-w-0 flex-none truncate font-medium text-foreground"
          id={label}
          dir="auto"
          title={title}
        >
          {title}
        </span>
        {chat && (
          <span
            data-slot="prompt-history-chat"
            className="min-w-0 flex-[1_1_0] truncate text-muted-foreground @max-[420px]/prhc:hidden"
            dir="auto"
            title={chat}
          >
            {chat}
          </span>
        )}
        <span
          data-slot="prompt-history-summary"
          className="ms-auto min-w-0 flex-[0_1_auto] truncate text-xs leading-4 whitespace-nowrap tabular-nums text-muted-foreground"
          aria-live="polite"
        >
          {plural(placed.length, "prompt")}
          {versions > 1 && (
            <span data-slot="prompt-history-versions" className="@max-[420px]/prhc:hidden">
              {" "}
              · {plural(versions, "version")}
            </span>
          )}
          {hasCost && <> · {formatCost(spent)}</>}
        </span>
      </header>
      {placed.length === 0 ? (
        <p
          data-slot="prompt-history-empty"
          className="m-0 px-4 py-7 text-center text-muted-foreground"
        >
          No prompts yet
        </p>
      ) : (
        <ol
          ref={listRef}
          data-slot="prompt-history-list"
          className="relative isolate m-0 max-h-[440px] list-none overflow-hidden pb-2.5 overscroll-contain [scrollbar-width:thin] transition-[height] duration-[240ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] focus:outline-none data-[scrolls]:overflow-y-auto motion-reduce:transition-none"
          style={{ height: full }}
          data-scrolls={scrolls ? "" : undefined}
          aria-labelledby={label}
          onKeyDown={move}
        >
          <svg
            data-slot="prompt-history-rail"
            className="pointer-events-none absolute top-0 start-0 overflow-visible [&:dir(rtl)]:-scale-x-100"
            width={RAIL + lanes * LANE}
            height={placed.length * ROW}
            aria-hidden="true"
          >
            {placed.map((p) => {
              if (p.from === undefined) return null;
              const isLiveLine = live.has(p.row);
              const isFork = p.lane !== p.fromLane;
              return (
                <path
                  key={`${p.turn.id}:line`}
                  data-slot="prompt-history-line"
                  className={cn(
                    "fill-none [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:1] [stroke-dashoffset:0] transition-[stroke] duration-[240ms] ease-out motion-reduce:animate-none motion-reduce:transition-none forced-colors:stroke-[CanvasText]",
                    isLiveLine ? "stroke-info/55 dark:stroke-info/75" : "stroke-border",
                    isFork
                      ? "motion-safe:animate-[stroke-from-one_460ms_cubic-bezier(0.32,0.72,0.24,1)_both]"
                      : "motion-safe:animate-[stroke-from-one_260ms_cubic-bezier(0.32,0.72,0.24,1)_both]",
                  )}
                  d={path(p)}
                  pathLength={1}
                  data-live={isLiveLine ? "" : undefined}
                  data-fork={isFork ? "" : undefined}
                />
              );
            })}
            {placed.map((p) => {
              const isLiveDot = live.has(p.row);
              const isHeadDot = p === head;
              return (
                <circle
                  key={`${p.turn.id}:dot`}
                  data-slot="prompt-history-dot"
                  className={cn(
                    "[stroke-width:1.5] [transform-box:fill-box] origin-center transition-[fill,stroke,r] duration-[240ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-40 motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none motion-reduce:transition-none forced-colors:stroke-[CanvasText]",
                    isHeadDot
                      ? "fill-info stroke-card forced-colors:fill-[Highlight]"
                      : isLiveDot
                        ? "fill-info/60 stroke-card dark:fill-info/75 forced-colors:fill-[Highlight]"
                        : "fill-card stroke-border",
                  )}
                  cx={x(p.lane)}
                  cy={y(p.row)}
                  r={isHeadDot ? 4.5 : 3.5}
                  data-live={isLiveDot ? "" : undefined}
                  data-head={isHeadDot ? "" : undefined}
                />
              );
            })}
          </svg>
          {placed.map((p) => {
            const status = p.turn.status ?? "done";
            const isHead = p === head;
            const isLive = live.has(p.row);
            const can = isLive ? !!onEdit : !!onOpen;
            // Your own edit, or one being played back
            const isPlayed = editing === null && played?.id === p.turn.id;
            const isEditing = editing === p.turn.id || isPlayed;
            return (
              <li
                key={p.turn.id}
                data-slot="prompt-history-row"
                data-id={p.turn.id}
                className={cn(
                  "relative flex h-[30px] items-center gap-2 pe-3.5 ps-[var(--prhc-gutter)] text-foreground transition-[padding] duration-[260ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none motion-reduce:transition-none [&>*]:transition-opacity [&>*]:duration-[240ms] motion-reduce:[&>*]:transition-none",
                  !isLive &&
                    "bg-muted/35 has-[[data-slot=prompt-history-pill]:is(:hover,:focus-visible)]:[&>*]:opacity-85",
                )}
                data-live={isLive ? "" : undefined}
                data-head={isHead ? "" : undefined}
                data-status={status}
                data-editing={isEditing ? "" : undefined}
                aria-current={isHead ? "step" : undefined}
              >
                <AgentMark
                  id={`${agent.id}#${p.turn.id}`}
                  tone={TONES[p.row % TONES.length]}
                  busy={status === "writing"}
                />
                {isEditing ? (
                  <form
                    data-slot="prompt-history-edit"
                    className="flex h-[26px] min-w-0 flex-1 items-center gap-1 -ms-1.5 -me-1 rounded-[7px] bg-muted ps-1.5 pe-[3px] ring-1 ring-inset ring-transparent transition-[box-shadow,background-color] duration-150 focus-within:ring-border motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-4 motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                    onSubmit={(e) => {
                      e.preventDefault();
                      send(p);
                    }}
                  >
                    <BaseInput
                      ref={inputRef}
                      data-slot="prompt-history-input"
                      className="m-0 h-full min-w-0 flex-1 border-0 bg-transparent p-0 font-[inherit] font-medium text-foreground outline-none"
                      value={isPlayed ? played!.text : draft}
                      readOnly={isPlayed}
                      tabIndex={isPlayed ? -1 : undefined}
                      dir="auto"
                      aria-label="Edit the prompt"
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          close(true);
                        }
                      }}
                      onBlur={(e) => {
                        // Leaving the box for anything but its own Send button lets the edit go
                        if (!e.currentTarget.form?.contains(e.relatedTarget as Node)) close(false);
                      }}
                    />
                    <ControlButton
                      type="submit"
                      data-slot="prompt-history-send"
                      className="m-0 grid size-5 flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-primary p-0 text-primary-foreground transition-[opacity,transform] duration-150 hover:opacity-90 active:enabled:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-20 motion-reduce:transition-none [@media(pointer:coarse)]:size-7 forced-colors:border forced-colors:border-[ButtonText]"
                      aria-label="Send as a new version"
                      disabled={
                        isPlayed
                          ? !played!.text.trim()
                          : !draft.trim() || draft.trim() === p.turn.prompt.trim()
                      }
                    >
                      <SendIcon />
                    </ControlButton>
                  </form>
                ) : (
                  // The prompt itself is the button: pointing at it lifts it onto a gray fill with a pencil beside it
                  <ControlButton
                    type="button"
                    data-slot="prompt-history-pill"
                    className={cn(
                      "group/pill inline-flex h-[26px] min-w-0 flex-[0_1_auto] items-center gap-1.5 -ms-1.5 -me-1 rounded-[7px] border-0 bg-transparent px-1.5 py-0 font-[inherit] text-start text-inherit transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none @max-[420px]/prhc:min-w-[min(7em,40%)] [@media(pointer:coarse)]:min-h-8 forced-colors:focus-visible:outline-[Highlight]",
                      can
                        ? "cursor-pointer hover:bg-muted focus-visible:bg-muted"
                        : "cursor-default",
                    )}
                    tabIndex={current === p.turn.id ? 0 : -1}
                    aria-disabled={can ? undefined : true}
                    aria-label={`${p.turn.prompt.trim() || "Empty prompt"}${p.version ? `, version ${p.version}` : ""}${status === "writing" ? `, ${agent.name} is answering` : status === "failed" ? ", failed" : status === "stopped" ? ", stopped" : ""}${p.turn.files?.length ? `, ${p.turn.files.length === 1 ? "1 file" : `${p.turn.files.length} files`}: ${p.turn.files.map(fileName).join(", ")}` : ""}${isLive ? "" : ", a version you left"}${can ? (isLive ? " – edit" : " – open") : ""}`}
                    title={p.turn.prompt}
                    onFocus={() => setStop(p.turn.id)}
                    onClick={() => can && act(p, isLive)}
                  >
                    <span
                      data-slot="prompt-history-prompt"
                      className={cn(
                        "min-w-0 truncate font-medium",
                        status === "stopped" ? "text-muted-foreground" : "text-foreground",
                        status === "writing" &&
                          "motion-safe:bg-[linear-gradient(90deg,var(--foreground)_0_40%,color-mix(in_srgb,var(--muted-foreground)_45%,transparent)_50%,var(--foreground)_60%_100%)] motion-safe:bg-[length:250%_100%] motion-safe:bg-clip-text motion-safe:text-transparent motion-safe:animate-[shimmer_900ms_linear_infinite] motion-reduce:animate-none forced-colors:bg-none forced-colors:text-[CanvasText]",
                      )}
                      dir="auto"
                      data-writing={status === "writing" ? "" : undefined}
                    >
                      {p.turn.prompt.trim() || (
                        <span className="font-normal italic text-muted-foreground">
                          Empty prompt
                        </span>
                      )}
                    </span>
                    {can && (
                      <span
                        data-slot="prompt-history-pen"
                        className="grid w-3 flex-none place-items-center text-muted-foreground opacity-0 -translate-x-0.5 [&:dir(rtl)]:translate-x-0.5 transition-[opacity,transform] duration-150 group-hover/pill:translate-x-0 group-hover/pill:opacity-100 group-focus-visible/pill:translate-x-0 group-focus-visible/pill:opacity-100 [@media(hover:none)]:translate-x-0 [@media(hover:none)]:opacity-100 motion-reduce:transition-none"
                      >
                        {isLive ? <EditIcon /> : <OpenIcon />}
                      </span>
                    )}
                  </ControlButton>
                )}
                {!isEditing && status === "failed" && (
                  <span
                    data-slot="prompt-history-badge"
                    className="h-[18px] flex-none rounded-[5px] bg-destructive-soft px-1.5 text-[11px] leading-[18px] font-medium whitespace-nowrap text-destructive forced-colors:border forced-colors:border-[CanvasText]"
                  >
                    Failed
                  </span>
                )}
                {!isEditing && (
                  <span
                    data-slot="prompt-history-meta"
                    className="ms-auto flex flex-none items-center gap-2.5 ps-1 text-xs leading-4 whitespace-nowrap tabular-nums text-muted-foreground [&>[data-slot=prompt-history-version]+*]:-ms-1"
                    aria-hidden="true"
                  >
                    {status === "stopped" && (
                      <span data-slot="prompt-history-stopped" className="text-muted-foreground">
                        Stopped
                      </span>
                    )}
                    {p.version && (
                      <span
                        data-slot="prompt-history-version"
                        className="h-[18px] flex-none rounded-[5px] bg-muted px-1.5 text-[11px] leading-[18px] font-medium whitespace-nowrap text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-4 motion-safe:duration-300 motion-safe:delay-150 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none forced-colors:border forced-colors:border-[CanvasText]"
                        title={`Version ${p.version}`}
                      >
                        v{p.version}
                      </span>
                    )}
                    {!!p.turn.files?.length && (
                      <FileTag
                        files={p.turn.files}
                        icon={fileIcon}
                        writing={status === "writing"}
                      />
                    )}
                    {p.turn.cost !== undefined && (
                      <span
                        data-slot="prompt-history-cost"
                        className="min-w-9 text-end text-muted-foreground @max-[420px]/prhc:hidden"
                      >
                        {formatCost(p.turn.cost)}
                      </span>
                    )}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export default PromptHistory;
