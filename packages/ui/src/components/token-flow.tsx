"use client";

import { nonNegativeNumber as num } from "../internal/values";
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
import { getEventTarget } from "../lib/dom";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Token Flow – where an agent's tokens and cost go, as a Sankey diagram, in a single self-contained file.
 *   · three columns of cards: the sources (system prompt, you, the agent's own turns, tool results with the logos of
 *     the apps behind them, files, memory), the models with their logos, and the outcomes (answer delivered, retried,
 *     cancelled) – every card with its tokens and $
 *   · every band is as wide as its tokens – or its cost, with the switch on top – shading from the color it comes
 *     from to the color it goes to; a soft wave of fill sweeps across all of them, left to right – faster while the
 *     run streams, and the bands grow live
 *   · point at or focus a card and its path through the whole diagram comes forward – downstream and
 *     upstream in proportion – the rest fades, and a quiet tag shows tokens, cost and share; a click or Enter opens a
 *     card with the details – a model's price per 1K and what each source and outcome took
 *   · the head: the total, the cost and how it compares with the last run
 * Bands only run between neighbouring columns and leave and land on the cards' own edges, so they never pass
 */

export type TokenSourceKind = "system" | "user" | "agent" | "tool" | "file" | "memory";
export type TokenOutcomeTone = "delivered" | "retried" | "wasted";
export type TokenFlowUnit = "tokens" | "cost";

/** An app behind a source, e.g. the services the tool results came from */
export type TokenApp = {
  name: string;
  /** The logo as an SVG path on a 24 grid, e.g. from Simple Icons */
  path?: string;
  /** Or any node – a multi-color logo, an icon; drawn at 11px. Without path or icon the tile shows the first letter */
  icon?: ReactNode;
  /** The logo's color (default the ink color) */
  color?: string;
  /** The tile behind it (default the card color) */
  tile?: string;
};

export type TokenSource = {
  id: string;
  /** "System prompt", "Tool results" */
  label: string;
  /** Picks its icon and its color from the palette – by default they take the palette in order */
  kind?: TokenSourceKind;
  /** Any CSS color instead */
  color?: string;
  /** For you: a photo – without it, a person's pixel mark */
  avatar?: string;
  /** Apps it brings in – up to three show as overlapping logo tiles, the rest as +N */
  apps?: TokenApp[];
  /** How many apps in all (default the number given) */
  total?: number;
  /** For files: the extension printed on the page, e.g. "ts" */
  file?: string;
};

export type TokenModel = {
  id: string;
  /** "Claude Sonnet 5.5" */
  label: string;
  /** The model's logo – any node, drawn at 14px on a small white tile. Without it the tile shows the first letter */
  logo?: ReactNode;
  /** Blended price in $ per million tokens – a band's cost when it doesn't bring its own, and $ / 1K in its card */
  price?: number;
  /** The color its bands shade into – default a quiet gray */
  color?: string;
};

export type TokenOutcome = {
  id: string;
  /** "Answer delivered", "Retried", "Cancelled" */
  label: string;
  tone?: TokenOutcomeTone;
  color?: string;
};

/** A band: from a source to a model, or from a model to an outcome */
export type TokenLink = {
  from: string;
  to: string;
  tokens: number;
  /** In $ – by default tokens × the model's price */
  cost?: number;
};

export type TokenFlowProps = {
  sources: TokenSource[];
  models: TokenModel[];
  outcomes: TokenOutcome[];
  links: TokenLink[];
  /** The last run's totals – the head shows how this one compares (once it's done) */
  previous?: {
    tokens?: number;
    cost?: number;
  };
  /** Tokens or $ – controlled; leave it out and the switch keeps its own */
  unit?: TokenFlowUnit;
  defaultUnit?: TokenFlowUnit;
  onUnitChange?: (unit: TokenFlowUnit) => void;
  /** The run is still going – more light runs along the bands and the pixel mark twinkles */
  streaming?: boolean;
  title?: string;
  /** The diagram's height in px – it grows when a column has more cards than fit (default 400) */
  height?: number;
  className?: string;
};

/* ---------- Helpers ---------- */

type Node = {
  key: string;
  id: string;
  col: 0 | 1 | 2;
  i: number;
  label: string;
  color: string;
  price: number;
  src?: TokenSource;
  model?: TokenModel;
  kind?: TokenSourceKind;
  tone?: TokenOutcomeTone;
};

type Flow = {
  key: string;
  a: Node;
  b: Node;
  tokens: number;
  cost: number;
};

type Active = {
  type: "node" | "flow";
  key: string;
} | null;

const KINDS: TokenSourceKind[] = ["system", "user", "agent", "tool", "file", "memory"];
const TONES: TokenOutcomeTone[] = ["delivered", "retried", "wasted"];

const KIND_COLOR: Record<TokenSourceKind, string> = {
  system: "var(--chart-5)",
  user: "var(--ui-pink)",
  agent: "var(--info)",
  tool: "var(--ui-teal)",
  file: "var(--chart-4)",
  memory: "var(--ui-cyan)",
};

const KIND_NAME: Record<TokenSourceKind, string> = {
  system: "System prompt",
  user: "You",
  agent: "Agent",
  tool: "Tool results",
  file: "Files",
  memory: "Memory",
};

const TONE_COLOR: Record<TokenOutcomeTone, string> = {
  delivered: "var(--success)",
  retried: "var(--chart-1)",
  wasted: "var(--destructive)",
};

const MODEL_DEFAULT_COLOR = "color-mix(in srgb, var(--foreground) 34%, transparent)";

const deltaVariants = cva(
  "self-center h-5 px-1.5 py-0 rounded-[5px] text-[12px] font-medium leading-5 whitespace-nowrap tabular-nums motion-safe:animate-[fade-in_240ms_ease_both] motion-reduce:animate-none forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      tone: {
        good: "bg-success-soft text-success",
        up: "bg-destructive-soft text-destructive",
        flat: "bg-muted text-muted-foreground",
      },
    },
    defaultVariants: {
      tone: "good",
    },
  },
);

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** 840 · 8.4K · 96.0K · 148K · 1.2M */
const fmtTokens = (n: number) => {
  const v = Math.max(0, Math.round(n));
  if (v < 1000) return String(v);
  // The .0 stays – a rolling number keeps its width instead of jumping between 95.9K and 96K
  if (v < 99_950) return `${(v / 1000).toFixed(1)}K`;
  if (v < 999_500) return `${Math.round(v / 1000)}K`;
  if (v < 999_950_000) return `${(v / 1_000_000).toFixed(1)}M`;
  return `${(v / 1e9).toFixed(1)}B`;
};

/** The total in the head: whole thousands – 335K, 1.2M */
const fmtTotal = (n: number) => {
  const v = Math.max(0, Math.round(n));
  return v >= 1000 && v < 1_000_000 ? `${Math.round(v / 1000)}K` : fmtTokens(v);
};

/** $0 · <$0.01 · $0.42 · $12.40 · $184 · $1.2K */
const fmtCost = (n: number) => {
  const v = Math.max(0, n);
  if (v === 0) return "$0";
  if (v < 0.01) return "<$0.01";
  if (v < 100) return `$${v.toFixed(2)}`;
  if (v < 10_000) return `$${Math.round(v).toLocaleString("en-US")}`;
  if (v < 1e6) return `$${(v / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return `$${(v / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
};

/** $ per 1K tokens – $0.006, $0.0006 */
const fmtPer1K = (perMillion: number) => {
  const v = perMillion / 1000;
  if (v <= 0) return "–";
  if (v < 0.0001) return "<$0.0001";
  return `$${v.toFixed(v < 0.01 ? 4 : 3)}`;
};

/** On the cards: always two decimals – $0.00, $0.04, $1.23 – so a rolling cost never switches format or width */
const fmtCostCard = (n: number) => {
  const v = Math.max(0, n);
  return v < 99.995 ? `$${v.toFixed(2)}` : fmtCost(v);
};

const fmtShare = (s: number) =>
  !Number.isFinite(s) || s <= 0 ? "0%" : s < 0.01 ? "<1%" : `${Math.round(s * 100)}%`;

const uniq = <
  T extends {
    id: string;
  },
>(
  list: T[] | undefined,
) =>
  (Array.isArray(list) ? list : []).filter(
    (x, i, all) =>
      !!x && typeof x.id === "string" && x.id !== "" && all.findIndex((y) => y?.id === x.id) === i,
  );

const AGENT = pixelPattern("agent");
const PERSON = [1, 1, 1, 1, 1, 1, 1, 1, 1];

const Mark = ({
  cells = AGENT,
  busy,
  color,
}: {
  cells?: number[];
  busy?: boolean;
  color?: string;
}) => (
  <span
    data-slot="token-flow-mark"
    className="grid flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] gap-[1.5px] place-content-center w-4 h-4"
    data-busy={busy ? "" : undefined}
    style={color ? ({ "--mark-c": color } as CSSProperties) : undefined}
    aria-hidden="true"
  >
    {cells.map((on, i) => (
      <i
        key={i}
        data-on={on ? "" : undefined}
        className={cn(
          "rounded-[0.75px] bg-[var(--mark-c,var(--info))]",
          on ? "opacity-100" : "opacity-0",
          busy &&
            on &&
            "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none",
        )}
        style={{
          animationDelay: `${WAVE[i]}ms`,
        }}
      />
    ))}
  </span>
);

/* ---------- Icons ---------- */

/** Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com) – rounded 1.5px strokes on a 24 grid */
const GLYPHS = {
  brain: (
    <>
      <path d="M16.998 7.12652C17.3182 7.04393 17.654 7 18 7C20.2091 7 22 8.79086 22 11C22 13.2091 20.2091 15 18 15C17.6451 15 17.3009 14.9538 16.9733 14.867M16.998 7.12652C16.9993 7.08451 17 7.04233 17 7C17 4.79086 15.2091 3 13 3C11.0824 3 9.47994 4.34939 9.09041 6.15043M16.998 7.12652C16.9769 7.80763 16.7854 8.44584 16.4649 9M16.9733 14.867C16.9909 14.7472 17 14.6247 17 14.5C17 13.2905 16.1411 12.2816 15 12.05M16.9733 14.867C16.7957 16.0737 15.756 17 14.5 17H14C11.7909 17 10 18.7909 10 21M9.09041 6.15043C8.74377 6.05243 8.37801 6 8 6C5.79086 6 4 7.79086 4 10C4 10.3886 4.05542 10.7643 4.15878 11.1195M9.09041 6.15043C10.1015 6.43625 10.9498 7.10965 11.4649 8M4.15878 11.1195C2.9114 11.4832 2 12.6352 2 14C2 15.6569 3.34315 17 5 17C6.30622 17 7.41746 16.1652 7.82929 15M4.15878 11.1195C4.24921 11.4303 4.37632 11.7255 4.53513 12" />
      <path d="M11.8361 11.7435C11.3257 12.2353 10.453 12.3202 9.70713 11.9008C8.9612 11.4814 8.58031 10.6917 8.73535 10" />
    </>
  ),
  settings: (
    <>
      <path d="M15.5 12C15.5 13.933 13.933 15.5 12 15.5C10.067 15.5 8.5 13.933 8.5 12C8.5 10.067 10.067 8.5 12 8.5C13.933 8.5 15.5 10.067 15.5 12Z" />
      <path d="M21.011 14.0965C21.5329 13.9558 21.7939 13.8854 21.8969 13.7508C22 13.6163 22 13.3998 22 12.9669V11.0332C22 10.6003 22 10.3838 21.8969 10.2493C21.7938 10.1147 21.5329 10.0443 21.011 9.90358C19.0606 9.37759 17.8399 7.33851 18.3433 5.40087C18.4817 4.86799 18.5509 4.60156 18.4848 4.44529C18.4187 4.28902 18.2291 4.18134 17.8497 3.96596L16.125 2.98673C15.7528 2.77539 15.5667 2.66972 15.3997 2.69222C15.2326 2.71472 15.0442 2.90273 14.6672 3.27873C13.208 4.73448 10.7936 4.73442 9.33434 3.27864C8.95743 2.90263 8.76898 2.71463 8.60193 2.69212C8.43489 2.66962 8.24877 2.77529 7.87653 2.98663L6.15184 3.96587C5.77253 4.18123 5.58287 4.28891 5.51678 4.44515C5.45068 4.6014 5.51987 4.86787 5.65825 5.4008C6.16137 7.3385 4.93972 9.37763 2.98902 9.9036C2.46712 10.0443 2.20617 10.1147 2.10308 10.2492C2 10.3838 2 10.6003 2 11.0332V12.9669C2 13.3998 2 13.6163 2.10308 13.7508C2.20615 13.8854 2.46711 13.9558 2.98902 14.0965C4.9394 14.6225 6.16008 16.6616 5.65672 18.5992C5.51829 19.1321 5.44907 19.3985 5.51516 19.5548C5.58126 19.7111 5.77092 19.8188 6.15025 20.0341L7.87495 21.0134C8.24721 21.2247 8.43334 21.3304 8.6004 21.3079C8.76746 21.2854 8.95588 21.0973 9.33271 20.7213C10.7927 19.2644 13.2088 19.2643 14.6689 20.7212C15.0457 21.0973 15.2341 21.2853 15.4012 21.3078C15.5682 21.3303 15.7544 21.2246 16.1266 21.0133L17.8513 20.034C18.2307 19.8187 18.4204 19.711 18.4864 19.5547C18.5525 19.3984 18.4833 19.132 18.3448 18.5991C17.8412 16.6616 19.0609 14.6226 21.011 14.0965Z" />
    </>
  ),
  done: (
    <>
      <path d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z" />
      <path d="M8 12.5L10.5 15L16 9" />
    </>
  ),
  retry: (
    <>
      <path d="M16.3884 3L17.3913 3.97574C17.8393 4.41165 18.0633 4.62961 17.9844 4.81481C17.9056 5 17.5888 5 16.9552 5H9.19422C5.22096 5 2 8.13401 2 12C2 13.4872 2.47668 14.8662 3.2895 16" />
      <path d="M7.61156 21L6.60875 20.0243C6.16074 19.5883 5.93673 19.3704 6.01557 19.1852C6.09441 19 6.4112 19 7.04478 19H14.8058C18.779 19 22 15.866 22 12C22 10.5128 21.5233 9.13383 20.7105 8" />
    </>
  ),
  cancel: (
    <>
      <path d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z" />
      <path d="M14.9994 15L9 9M9.00064 15L15 9" />
    </>
  ),
  wrench: (
    <>
      <path d="M20.3584 13.3567C19.1689 14.546 16.9308 14.4998 13.4992 14.4998C11.2914 14.4998 9.50138 12.7071 9.50024 10.4993C9.50024 7.07001 9.454 4.83065 10.6435 3.64138C11.8329 2.45212 12.3583 2.50027 17.6274 2.50027C18.1366 2.49809 18.3929 3.11389 18.0329 3.47394L15.3199 6.18714C14.6313 6.87582 14.6294 7.99233 15.3181 8.68092C16.0068 9.36952 17.1234 9.36959 17.8122 8.68109L20.5259 5.96855C20.886 5.60859 21.5019 5.86483 21.4997 6.37395C21.4997 11.6422 21.5479 12.1675 20.3584 13.3567Z" />
      <path d="M13.5 14.5L7.32842 20.6716C6.22386 21.7761 4.433 21.7761 3.32843 20.6716C2.22386 19.567 2.22386 17.7761 3.32843 16.6716L9.5 10.5" />
      <path d="M5.50896 18.5H5.5" />
    </>
  ),
};

const Glyph = ({ name }: { name: keyof typeof GLYPHS }) => (
  <svg
    className="block w-4 h-4"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {GLYPHS[name]}
  </svg>
);

/** A file's type – its extension on a Mac-style page, in a color per family */
const EXT_COLORS: Record<string, string> = {
  ts: "var(--info)",
  tsx: "var(--info)",
  js: "var(--warning)",
  jsx: "var(--warning)",
  json: "var(--muted-foreground)",
  md: "var(--muted-foreground)",
  txt: "var(--muted-foreground)",
  css: "var(--ui-violet)",
  py: "var(--ui-teal)",
  pdf: "var(--destructive)",
  csv: "var(--success)",
  sql: "var(--ui-pink)",
};

const DocIcon = ({ ext: extIn }: { ext: string }) => {
  const ext = extIn.replace(/^\./, "").toLowerCase().slice(0, 4);
  const text = (ext || "doc").toUpperCase();
  return (
    <svg
      className="block w-4 h-5 overflow-visible [filter:drop-shadow(0_0.5px_0.5px_rgba(0,0,0,0.1))]"
      viewBox="0 0 16 20"
      aria-hidden="true"
    >
      <path
        className="fill-card dark:fill-muted stroke-foreground/20 [stroke-width:0.75]"
        d="M3 1.25h6.6l4.15 4.15V17.5a1.25 1.25 0 0 1-1.25 1.25H3A1.25 1.25 0 0 1 1.75 17.5v-15A1.25 1.25 0 0 1 3 1.25Z"
      />
      <path
        className="fill-muted dark:fill-secondary stroke-foreground/20 [stroke-width:0.75] [stroke-linejoin:round]"
        d="M9.6 1.25v3.2a.95.95 0 0 0 .95.95h3.2"
      />
      <text
        className="[font-family:inherit] font-bold [letter-spacing:0.02em]"
        x="7.75"
        y="15.6"
        textAnchor="middle"
        fontSize={text.length > 3 ? 3.6 : 4.4}
        style={{
          fill: EXT_COLORS[ext] ?? "var(--muted-foreground)",
        }}
      >
        {text}
      </text>
    </svg>
  );
};

/** One app's tile: its logo, or its first letter */
const AppTile = ({ app }: { app: TokenApp }) => (
  <span
    data-slot="token-flow-app"
    className="grid flex-none place-items-center w-4 h-4 -ml-1 first:ml-0 rounded-[4.5px] bg-white text-black shadow-[0_0_0_1.5px_var(--card),inset_0_0_0_0.5px_rgb(0_0_0/0.1)] [&>svg]:w-2.5 [&>svg]:h-2.5"
    style={app.tile ? { background: app.tile } : undefined}
  >
    {app.icon ? (
      <span
        className="grid place-items-center w-2.5 h-2.5 text-black/60 [&>svg]:block [&>svg]:w-full [&>svg]:h-full"
        aria-hidden="true"
      >
        {app.icon}
      </span>
    ) : app.path ? (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={app.path} fill={app.color ?? "currentColor"} />
      </svg>
    ) : (
      <span className="text-[8.5px] font-semibold leading-none text-black/60" aria-hidden="true">
        {(app.name.trim()[0] ?? "?").toUpperCase()}
      </span>
    )}
  </span>
);

const appsOf = (s?: TokenSource) =>
  s && Array.isArray(s.apps)
    ? s.apps.filter((a) => a && typeof a.name === "string" && a.name.trim())
    : [];

/** Up to three app tiles, overlapping, and +N for the rest */
const Apps = ({ source }: { source: TokenSource }) => {
  const apps = appsOf(source);
  const list = apps.slice(0, 3);
  const more = Math.max(0, Math.round(num(source.total) || apps.length) - list.length);
  if (!list.length) return null;
  return (
    <span className="inline-flex flex-none items-center" aria-hidden="true">
      {list.map((a, i) => (
        <AppTile key={`${a.name}${i}`} app={a} />
      ))}
      {more > 0 && (
        <span className="ml-[3px] text-[11px] font-medium text-muted-foreground">
          +{more > 99 ? "99" : more}
        </span>
      )}
    </span>
  );
};

/* ---------- Layout ---------- */

/** A source's or an outcome's card, the rail its bands leave from, the gap between them, a model's card */
const CARD = 164;
const MID = 188;
/** Room above and below the bands on a card's edge */
const PORT_PAD = 12;
/** Narrower than this and the diagram scrolls sideways inside its card */
const MIN_W = 680;
/** Below this width: compact – sources and outcomes show their icon and number, a tap or Enter shows the rest */
const COMPACT_AT = 600;
const CARD_C = 64;
const MID_C = 128;
const MIN_W_C = 264;
const PAD = 6;
/** How far a band reaches in under its cards */
const TUCK = 10;
/** At full scale, all the flow together is this share of the diagram's height */
const FLOW_ROOM = 0.5;
/** Room above the cards' smallest sizes, so the biggest ones can grow */
const GROW = 72;
const GAP = 8;
/** Card heights – every card has room for its bar from the start; a column with more cards than SLIM_AT shows them
 *  on one line each, without a bar */
const SIDE_H = 64;
/** A source's or an outcome's card grows up to this with its share */
const SIDE_MAX = 96;
const SLIM_H = 28;
const SLIM_AT = 7;
const MID_H = 72;
const SIDE_H_C = 48;
const MID_H_C = 52;
/** A model's card grows up to this with its share */
const MID_MAX = 132;
/** How fast the bands follow new numbers – a time constant, so it is the same at any frame rate */
const TAU = 1000;
/** The switch between tokens and $ eases faster */
const TAU_MIX = 260;
/** The numbers follow more calmly than the bands – they roll smoothly, never in jumps */
const TAU_NUM = 900;

/** A band from (x0, y0) to (x1, y1), w high – a smooth S */
const bandPath = (x0: number, y0: number, x1: number, y1: number, w: number) => {
  const c = (x1 - x0) * 0.5;
  return `M${x0} ${y0}C${x0 + c} ${y0} ${x1 - c} ${y1} ${x1} ${y1}L${x1} ${y1 + w}C${x1 - c} ${y1 + w} ${x0 + c} ${y0 + w} ${x0} ${y0 + w}Z`;
};

/* ---------- Component ---------- */

export function TokenFlow({
  sources,
  models,
  outcomes,
  links,
  previous,
  unit: unitIn,
  defaultUnit = "tokens",
  onUnitChange,
  streaming = false,
  title = "Token flow",
  height = 400,
  className,
}: TokenFlowProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [ownUnit, setOwnUnit] = useState<TokenFlowUnit>(defaultUnit === "cost" ? "cost" : "tokens");
  const unit: TokenFlowUnit = unitIn === "cost" || unitIn === "tokens" ? unitIn : ownUnit;
  const setUnit = (u: TokenFlowUnit) => {
    if (unitIn === undefined) setOwnUnit(u);
    onUnitChange?.(u);
  };

  /* ----- The data: an id each, once; bands only between neighbouring columns, the same pair merged ----- */
  const src: Node[] = uniq(sources).map((s, i) => {
    const kind = s.kind && s.kind in KIND_COLOR ? s.kind : KINDS[i % KINDS.length];
    return {
      key: `s:${s.id}`,
      id: s.id,
      col: 0,
      i,
      label: str(s.label).trim() || KIND_NAME[kind],
      color: str(s.color) || KIND_COLOR[kind],
      price: 0,
      src: s,
      kind,
    };
  });
  const mod: Node[] = uniq(models).map((m, i) => ({
    key: `m:${m.id}`,
    id: m.id,
    col: 1,
    i,
    label: str(m.label).trim() || m.id,
    color: str(m.color) || MODEL_DEFAULT_COLOR,
    price: num(m.price),
    model: m,
  }));
  const out: Node[] = uniq(outcomes).map((o, i) => {
    const tone = o.tone && o.tone in TONE_COLOR ? o.tone : TONES[i % TONES.length];
    return {
      key: `o:${o.id}`,
      id: o.id,
      col: 2,
      i,
      label: str(o.label).trim() || o.id,
      color: str(o.color) || TONE_COLOR[tone],
      price: 0,
      tone,
    };
  });

  const bySrc = new Map(src.map((n) => [n.id, n]));
  const byMod = new Map(mod.map((n) => [n.id, n]));
  const byOut = new Map(out.map((n) => [n.id, n]));
  const merged = new Map<string, Flow>();
  for (const l of Array.isArray(links) ? links : []) {
    if (!l) continue;
    const f = str(l.from);
    const t = str(l.to);
    const pair =
      bySrc.has(f) && byMod.has(t)
        ? [bySrc.get(f)!, byMod.get(t)!]
        : byMod.has(f) && byOut.has(t)
          ? [byMod.get(f)!, byOut.get(t)!]
          : null;
    if (!pair) continue;
    const [a, b] = pair;
    const tokens = num(l.tokens);
    const model = a.col === 1 ? a : b;
    const cost =
      typeof l.cost === "number" && Number.isFinite(l.cost)
        ? Math.max(0, l.cost)
        : (tokens * model.price) / 1e6;
    const key = `${a.key}>${b.key}`;
    const prev = merged.get(key);
    merged.set(
      key,
      prev
        ? {
            ...prev,
            tokens: prev.tokens + tokens,
            cost: prev.cost + cost,
          }
        : {
            key,
            a,
            b,
            tokens,
            cost,
          },
    );
  }
  const flows = [...merged.values()];

  /* ----- Growing: the shown numbers follow the real ones smoothly – tokens, cost and the switch between them ----- */
  type Tween = {
    tok: Map<string, number>;
    usd: Map<string, number>;
    ntok: Map<string, number>;
    nusd: Map<string, number>;
    mix: number;
    rtok: number;
    rusd: number;
    t: number;
  };
  const tw = useRef<Tween | null>(null);
  // The scale: while the run streams, the last run's total – so everything grows into its room from small; once it's
  // done, its own total. It eases from one to the other
  const flowTotal = (list: Flow[], pick: (f: Flow) => number) => {
    let a = 0;
    let b = 0;
    for (const f of list) {
      if (f.a.col === 0) a += pick(f);
      else b += pick(f);
    }
    return Math.max(a, b);
  };
  const refOf = (list: Flow[], live: boolean) => ({
    tok: Math.max(
      flowTotal(list, (f) => f.tokens),
      live ? num(previous?.tokens) : 0,
    ),
    usd: Math.max(
      flowTotal(list, (f) => f.cost),
      live ? num(previous?.cost) : 0,
    ),
  });
  const ref = refOf(flows, streaming);
  if (!tw.current) {
    tw.current = {
      tok: new Map(),
      usd: new Map(),
      ntok: new Map(),
      nusd: new Map(),
      mix: unit === "cost" ? 1 : 0,
      rtok: ref.tok,
      rusd: ref.usd,
      t: 0,
    };
  }
  const still = reduced();
  if (still) {
    for (const f of flows) {
      tw.current.tok.set(f.key, f.tokens);
      tw.current.usd.set(f.key, f.cost);
      tw.current.ntok.set(f.key, f.tokens);
      tw.current.nusd.set(f.key, f.cost);
    }
    tw.current.mix = unit === "cost" ? 1 : 0;
    tw.current.rtok = ref.tok;
    tw.current.rusd = ref.usd;
  }
  const targets = useRef({
    flows,
    unit,
    ref,
  });
  targets.current = {
    flows,
    unit,
    ref,
  };
  const [, setFrame] = useState(0);
  const raf = useRef(0);
  const tolOf = (list: Flow[], pick: (f: Flow) => number) =>
    Math.max(1e-6, list.reduce((n, f) => n + pick(f), 0) * 0.0002);
  const settled = () => {
    const s = tw.current!;
    const { flows: fl, unit: u } = targets.current;
    const tt = tolOf(fl, (f) => f.tokens);
    const tu = tolOf(fl, (f) => f.cost);
    const near = (m: Map<string, number>, f: Flow, to: number, tol: number) =>
      Math.abs((m.get(f.key) ?? 0) - to) <= tol;
    const rf = targets.current.ref;
    return (
      s.mix === (u === "cost" ? 1 : 0) &&
      Math.abs(s.rtok - rf.tok) <= tt &&
      Math.abs(s.rusd - rf.usd) <= tu &&
      fl.every(
        (f) =>
          near(s.tok, f, f.tokens, tt) &&
          near(s.usd, f, f.cost, tu) &&
          near(s.ntok, f, f.tokens, tt) &&
          near(s.nusd, f, f.cost, tu),
      )
    );
  };
  useEffect(() => {
    if (raf.current || settled()) return;
    tw.current!.t = performance.now();
    const step = (now: number) => {
      const s = tw.current!;
      const dt = Math.min(64, Math.max(0, now - s.t));
      s.t = now;
      const a = 1 - Math.exp(-dt / TAU);
      const am = 1 - Math.exp(-dt / TAU_MIX);
      const an = 1 - Math.exp(-dt / TAU_NUM);
      const { flows: fl, unit: u } = targets.current;
      const tt = tolOf(fl, (f) => f.tokens);
      const tu = tolOf(fl, (f) => f.cost);
      const go = (
        map: Map<string, number>,
        key: string,
        to: number,
        tol: number,
        k = a,
        up = false,
      ) => {
        const v = map.get(key) ?? 0;
        // The numbers only roll up – when a run starts over they jump back, instead of counting down
        map.set(key, Math.abs(to - v) <= tol || (up && to < v) ? to : v + (to - v) * k);
      };
      const rf = targets.current.ref;
      s.rtok = Math.abs(rf.tok - s.rtok) <= tt ? rf.tok : s.rtok + (rf.tok - s.rtok) * a;
      s.rusd = Math.abs(rf.usd - s.rusd) <= tu ? rf.usd : s.rusd + (rf.usd - s.rusd) * a;
      for (const f of fl) {
        go(s.tok, f.key, f.tokens, tt);
        go(s.usd, f.key, f.cost, tu);
        go(s.ntok, f.key, f.tokens, tt, an, true);
        go(s.nusd, f.key, f.cost, tu, an, true);
      }
      const m = u === "cost" ? 1 : 0;
      s.mix = Math.abs(m - s.mix) < 0.004 ? m : s.mix + (m - s.mix) * am;
      setFrame((n) => n + 1);
      raf.current = settled() ? 0 : scheduleMotionFrame(step);
    };
    raf.current = scheduleMotionFrame(step);
  });
  useEffect(
    () => () => {
      cancelMotionFrame(raf.current);
      raf.current = 0;
    },
    [],
  );

  const tokOf = (f: Flow) => tw.current!.tok.get(f.key) ?? 0;
  const usdOf = (f: Flow) => tw.current!.usd.get(f.key) ?? 0;

  /** The grand total – what the sources add up to, or the models' outputs if that's larger */
  const totalOf = (pick: (f: Flow) => number) => {
    let a = 0;
    let b = 0;
    for (const f of flows) {
      if (f.a.col === 0) a += pick(f);
      else b += pick(f);
    }
    return Math.max(a, b);
  };
  const tokTotal = totalOf(tokOf);
  const usdTotal = totalOf(usdOf);
  // The numbers on show: the calmer tween, every frame
  const numTok = (f: Flow) => tw.current!.ntok.get(f.key) ?? 0;
  const numUsd = (f: Flow) => tw.current!.nusd.get(f.key) ?? 0;
  const tokShown = totalOf(numTok);
  const usdShown = totalOf(numUsd);
  const mix = tw.current.mix;

  /** A band's size, as a share of the whole – blended between tokens and $ while the switch moves */
  const rt = Math.max(tokTotal, tw.current.rtok);
  const ru = Math.max(usdTotal, tw.current.rusd);
  const size = (f: Flow) =>
    (rt > 0 ? tokOf(f) / rt : 0) * (1 - mix) + (ru > 0 ? usdOf(f) / ru : 0) * mix;

  /* ----- Measuring: as wide as the card, never narrower than MIN_W (then it scrolls) ----- */
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    // The content box – the scroller's padding is room for the focus rings, not for the diagram
    const measure = () => {
      const cs = getComputedStyle(el);
      setWidth(el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const compact = !!width && width < COMPACT_AT;
  const W = Math.max(compact ? MIN_W_C : MIN_W, width || 760);
  const cardW = compact ? CARD_C : CARD;
  const midW = compact ? MID_C : MID;
  const cols: Node[][] = [src, mod, out];
  const slim = cols.map((c, ci) => ci !== 1 && c.length > SLIM_AT);
  const cardH = (ci: number) =>
    compact ? (ci === 1 ? MID_H_C : SIDE_H_C) : ci === 1 ? MID_H : slim[ci] ? SLIM_H : SIDE_H;
  let H = Math.max(
    num(height) || 400,
    ...cols.map((c, ci) => c.length * cardH(ci) + Math.max(0, c.length - 1) * GAP + PAD * 2 + GROW),
  );
  const inner = H - PAD * 2;
  // Cards: sources on the left, models in the middle, outcomes on the right – the bands run in between
  const xM = Math.round((W - midW) / 2);
  const X = [0, xM, W - cardW];
  const CW = [cardW, midW, cardW];

  // Every node as large as the larger of what comes in and what goes out
  const ins = new Map<string, Flow[]>();
  const outs = new Map<string, Flow[]>();
  for (const f of flows) {
    outs.set(f.a.key, [...(outs.get(f.a.key) ?? []), f]);
    ins.set(f.b.key, [...(ins.get(f.b.key) ?? []), f]);
  }
  const sum = (list: Flow[] | undefined, pick: (f: Flow) => number) =>
    (list ?? []).reduce((n, f) => n + pick(f), 0);
  const value = (n: Node) => Math.max(sum(ins.get(n.key), size), sum(outs.get(n.key), size));

  // The scale: as large as it can be while every node's bands fit on its card's edge – a card grows a little with
  // its share, never past its cap – and every column still fits the height
  const capOf = (ci: number) =>
    compact
      ? ci === 1
        ? MID_H_C + 40
        : SIDE_H_C + 32
      : ci === 1
        ? MID_MAX
        : slim[ci]
          ? SLIM_H
          : SIDE_MAX;
  const heightsAt = (kk: number, p: number[] = [1, 1, 1]) =>
    cols.map((c, ci) =>
      c.map((n) => Math.max(cardH(ci), Math.min(capOf(ci), value(n) * p[ci] * kk + PORT_PAD))),
    );
  // The scale is worked out for the run at full size – today's split, grown to the whole – so while it streams the
  // cards only grow into their room, they never shrink to make space for another
  const proj = cols.map((c) => {
    const filled = c.reduce((n, x) => n + value(x), 0);
    return filled > 0 ? 1 / filled : 1;
  });
  const fits = (kk: number) =>
    heightsAt(kk, proj).every(
      (hs) => hs.reduce((a, b) => a + b, 0) + GAP * Math.max(0, hs.length - 1) <= inner + 0.01,
    );
  let k = inner * FLOW_ROOM;
  for (const n of [...src, ...mod, ...out]) {
    if (value(n) > 0) k = Math.min(k, (capOf(n.col) - PORT_PAD) / (value(n) * proj[n.col]));
  }
  if (k > 0 && !fits(k)) {
    let lo = 0;
    let hi = k;
    for (let it = 0; it < 24; it++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    k = lo;
  }
  const heights = heightsAt(k);
  const rect = new Map<
    string,
    {
      x: number;
      y: number;
      w: number;
      h: number;
    }
  >();
  cols.forEach((c, ci) => {
    const hs = heights[ci];
    const total = hs.reduce((a, b) => a + b, 0) + GAP * Math.max(0, c.length - 1);
    let y = PAD + Math.max(0, inner - total) / 2;
    c.forEach((n, i) => {
      rect.set(n.key, {
        x: X[ci],
        y,
        w: CW[ci],
        h: hs[i],
      });
      y += hs[i] + GAP;
    });
  });

  // The diagram as tall as its tallest column will be at full size – no empty room, and no jump while it grows
  if (rect.size) {
    const need = Math.max(
      ...heightsAt(k, proj).map(
        (hs) => hs.reduce((x, y) => x + y, 0) + GAP * Math.max(0, hs.length - 1),
      ),
    );
    const spare = Math.max(0, inner - need);
    for (const r of rect.values()) r.y -= spare / 2;
    H = Math.ceil(H - spare);
  }

  // Where each band leaves and arrives – centred on the card's edge, stacked in the order of the cards on the other
  // side, so they cross as little as possible
  const cyOf = (n: Node) => {
    const r = rect.get(n.key)!;
    return r.y + r.h / 2;
  };
  const at = new Map<
    string,
    {
      y0: number;
      y1: number;
      w: number;
    }
  >();
  for (const f of flows) {
    at.set(f.key, {
      y0: 0,
      y1: 0,
      w: size(f) * k,
    });
  }
  for (const n of [...src, ...mod, ...out]) {
    const r = rect.get(n.key)!;
    const o = [...(outs.get(n.key) ?? [])].sort((p, q) => cyOf(p.b) - cyOf(q.b));
    let y = r.y + Math.max(0, r.h - sum(o, size) * k) / 2;
    for (const f of o) {
      at.get(f.key)!.y0 = y;
      y += size(f) * k;
    }
    const i = [...(ins.get(n.key) ?? [])].sort((p, q) => cyOf(p.a) - cyOf(q.a));
    y = r.y + Math.max(0, r.h - sum(i, size) * k) / 2;
    for (const f of i) {
      at.get(f.key)!.y1 = y;
      y += size(f) * k;
    }
  }
  const ends = (f: Flow) => {
    const ra = rect.get(f.a.key)!;
    const rb = rect.get(f.b.key)!;
    // Tucked under the cards a few px, so a band seems to come out from behind its card
    return {
      x0: ra.x + ra.w - TUCK,
      x1: rb.x + TUCK,
    };
  };
  const cardY = new Map<string, number>([...src, ...mod, ...out].map((n) => [n.key, cyOf(n)]));

  /* ----- Pointing: a node or a band brings its path forward through the whole diagram, in proportion ----- */
  const [hover, setHover] = useState<Active>(null);
  const [keyed, setKeyed] = useState<Active>(null);
  const [pinned, setPinned] = useState<Active>(null);
  const active = hover ?? keyed ?? pinned;
  const rootRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!pinned) return;
    const close = (ev: PointerEvent) => {
      if (!rootRef.current?.contains(getEventTarget(ev) as globalThis.Node)) setPinned(null);
    };
    const esc = (ev: globalThis.KeyboardEvent) => {
      if (ev.key === "Escape") setPinned(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [pinned]);

  /** How much of each band is on the lit path, 0–1 */
  const lit = new Map<string, number>();
  const share = (part: number, whole: number) => (whole > 0 ? Math.min(1, part / whole) : 0);
  const all = [...src, ...mod, ...out];
  const nodeOf = (key: string) => all.find((n) => n.key === key);
  if (active?.type === "node") {
    const n = nodeOf(active.key);
    if (n?.col === 1) {
      for (const f of [...(ins.get(n.key) ?? []), ...(outs.get(n.key) ?? [])]) lit.set(f.key, 1);
    }
    if (n?.col === 0) {
      for (const f of outs.get(n.key) ?? []) {
        lit.set(f.key, 1);
        const part = share(size(f), sum(ins.get(f.b.key), size));
        for (const g of outs.get(f.b.key) ?? []) {
          lit.set(g.key, Math.min(1, (lit.get(g.key) ?? 0) + part));
        }
      }
    }
    if (n?.col === 2) {
      for (const f of ins.get(n.key) ?? []) {
        lit.set(f.key, 1);
        const part = share(size(f), sum(outs.get(f.a.key), size));
        for (const g of ins.get(f.a.key) ?? []) {
          lit.set(g.key, Math.min(1, (lit.get(g.key) ?? 0) + part));
        }
      }
    }
  } else if (active?.type === "flow") {
    const f = flows.find((x) => x.key === active.key);
    if (f) {
      lit.set(f.key, 1);
      if (f.a.col === 0) {
        const part = share(size(f), sum(ins.get(f.b.key), size));
        for (const g of outs.get(f.b.key) ?? []) lit.set(g.key, part);
      } else {
        const part = share(size(f), sum(outs.get(f.a.key), size));
        for (const g of ins.get(f.a.key) ?? []) lit.set(g.key, part);
      }
    }
  }
  const nodeLit = (n: Node) =>
    !active ||
    (active.type === "node" && active.key === n.key) ||
    [...(ins.get(n.key) ?? []), ...(outs.get(n.key) ?? [])].some((f) => (lit.get(f.key) ?? 0) > 0);

  /* ----- The wave: a soft fill sweeps across every band at once, left to right – faster while the run streams ----- */
  const wave = !still && flows.length > 0;
  const WAVE_W = Math.round(W * 0.42);
  const waveDur = streaming ? 3.8 : 7;

  /* ----- Keyboard: Tab or the arrows through the cards, Enter opens one, Esc closes it ----- */
  const els = useRef(new Map<string, HTMLButtonElement>());
  const centerOf = (n: Node) => cardY.get(n.key) ?? 0;
  const move = (n: Node, dc: number, dr: number) => {
    let next: Node | undefined;
    if (dr) next = cols[n.col][Math.max(0, Math.min(cols[n.col].length - 1, n.i + dr))];
    else {
      const c = cols[Math.max(0, Math.min(2, n.col + dc))];
      const y = centerOf(n);
      next = [...c].sort((p, q) => Math.abs(centerOf(p) - y) - Math.abs(centerOf(q) - y))[0];
    }
    if (next) els.current.get(next.key)?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, n: Node) => {
    if (e.key === "ArrowDown") move(n, 0, 1);
    else if (e.key === "ArrowUp") move(n, 0, -1);
    else if (e.key === "ArrowRight") move(n, 1, 0);
    else if (e.key === "ArrowLeft") move(n, -1, 0);
    else if (e.key === "Home") els.current.get(all[0].key)?.focus();
    else if (e.key === "End") els.current.get(all[all.length - 1].key)?.focus();
    else if (e.key === "Enter" || e.key === " ") {
      setPinned((p) =>
        p?.type === "node" && p.key === n.key
          ? null
          : {
              type: "node",
              key: n.key,
            },
      );
    } else return;
    e.preventDefault();
  };
  const onRootKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Escape" || !(pinned || keyed || hover)) return;
    setPinned(null);
    setKeyed(null);
    setHover(null);
    e.stopPropagation();
  };

  /* ----- What a node or a band holds – the real numbers, and the rolling ones on the cards ----- */
  const realTotal = {
    tokens: totalOf((f) => f.tokens),
    cost: totalOf((f) => f.cost),
  };
  const realOf = (n: Node) => {
    const pick = (p: (f: Flow) => number) =>
      Math.max(sum(ins.get(n.key), p), sum(outs.get(n.key), p));
    return {
      tokens: pick((f) => f.tokens),
      cost: pick((f) => f.cost),
    };
  };
  const rolling = (n: Node) => {
    const pick = (p: (f: Flow) => number) =>
      Math.max(sum(ins.get(n.key), p), sum(outs.get(n.key), p));
    return {
      tokens: pick(numTok),
      cost: pick(numUsd),
    };
  };
  const describe = (n: Node) => {
    const r = realOf(n);
    const to = (n.col === 2 ? (ins.get(n.key) ?? []) : (outs.get(n.key) ?? [])).filter(
      (f) => f.tokens > 0 || f.cost > 0,
    );
    const list = to
      .map((f) => `${(n.col === 2 ? f.a : f.b).label} ${fmtTokens(f.tokens)}`)
      .join(", ");
    return `${n.label}, ${fmtTokens(r.tokens)} ${Math.round(r.tokens) === 1 ? "token" : "tokens"}, ${fmtCost(r.cost)}, ${fmtShare(share(r.tokens, realTotal.tokens))} of all${n.col === 1 && n.price ? `, ${fmtPer1K(n.price)} per 1K tokens` : ""}${list ? ` – ${n.col === 2 ? "from" : "to"} ${list}` : ""}`;
  };

  /* ----- Icons: a person's photo, the agent's pixel mark, a file's page, app logos, glyphs ----- */
  // A photo that doesn't load falls back to the person's pixel mark
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  const lead = (n: Node, inList = false) => {
    if (n.col === 1) {
      return (
        <span
          data-slot="token-flow-logo"
          className={cn(
            "grid flex-none place-items-center bg-white text-black shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.1),0_1px_1px_rgb(0_0_0/0.04)] [&>svg]:block",
            inList
              ? "w-[18px] h-[18px] rounded-[5px] [&>svg]:w-[11px] [&>svg]:h-[11px]"
              : "w-6 h-6 rounded-[6px] [&>svg]:w-3.5 [&>svg]:h-3.5",
          )}
          aria-hidden="true"
        >
          {n.model?.logo ?? (
            <span className="text-[10px] font-medium leading-none text-black/60">
              {(n.label.trim()[0] ?? "?").toUpperCase()}
            </span>
          )}
        </span>
      );
    }
    if (n.col === 2) {
      return (
        <span
          data-slot="token-flow-icon"
          className="grid flex-none place-items-center w-[18px] h-5"
          style={{ color: n.color }}
          aria-hidden="true"
        >
          <Glyph name={n.tone === "retried" ? "retry" : n.tone === "wasted" ? "cancel" : "done"} />
        </span>
      );
    }
    const s = n.src!;
    const avatar = str(s.avatar);
    return (
      <span
        data-slot="token-flow-icon"
        className="grid flex-none place-items-center w-[18px] h-5"
        style={{ color: n.color }}
        aria-hidden="true"
      >
        {n.kind === "user" ? (
          avatar && !broken.has(avatar) ? (
            <img
              className="block w-[18px] h-[18px] rounded-full object-cover shadow-[0_0_0_0.5px_rgb(0_0_0/0.12)]"
              src={avatar}
              alt=""
              onError={() => setBroken((b) => new Set(b).add(avatar))}
            />
          ) : (
            <Mark cells={PERSON} color="var(--foreground)" />
          )
        ) : n.kind === "agent" ? (
          <Mark color={n.color} busy={streaming && !still} />
        ) : n.kind === "file" ? (
          <DocIcon ext={str(s.file) || (/\.([a-z0-9]{1,4})$/i.exec(n.label)?.[1] ?? "")} />
        ) : (
          <Glyph name={n.kind === "memory" ? "brain" : n.kind === "tool" ? "wrench" : "settings"} />
        )}
      </span>
    );
  };

  const amount = (v: { tokens: number; cost: number }) =>
    unit === "cost" ? fmtCostCard(v.cost) : fmtTokens(v.tokens);
  const other = (v: { tokens: number; cost: number }) =>
    unit === "cost" ? `${fmtTokens(v.tokens)} tokens` : fmtCostCard(v.cost);

  // The quiet tag: beside a card, or in the middle of a band
  let tag: {
    x: number;
    y: number;
    side: "left" | "right";
    title: string;
    tokens: number;
    cost: number;
  } | null = null;
  if (active && !pinned) {
    if (active.type === "node") {
      const n = nodeOf(active.key);
      const r = n && rect.get(n.key);
      if (n && r && n.col === 1) {
        const v = realOf(n);
        const right = xM + midW + 230 < W;
        tag = {
          x: right ? r.x + r.w + 10 : r.x - 10,
          y: r.y + r.h / 2,
          side: right ? "right" : "left",
          title: n.label,
          tokens: v.tokens,
          cost: v.cost,
        };
      }
    } else {
      const f = flows.find((x) => x.key === active.key);
      const p = f && at.get(f.key);
      if (f && p) {
        const { x0, x1 } = ends(f);
        const x = (x0 + x1) / 2;
        const y = (p.y0 + p.y1) / 2 + p.w / 2;
        tag = {
          x: x > W * 0.6 ? x - 14 : x + 14,
          y,
          side: x > W * 0.6 ? "left" : "right",
          title: `${f.a.label} → ${f.b.label}`,
          tokens: f.tokens,
          cost: f.cost,
        };
      }
    }
  }

  // The detail card: what was clicked or opened with Enter
  const opened = pinned?.type === "node" ? nodeOf(pinned.key) : undefined;
  const DETAIL_W = Math.min(256, W - 16);
  const detail = (() => {
    if (!opened) return null;
    const v = rolling(opened);
    const r = rect.get(opened.key)!;
    const cy = r.y + r.h / 2;
    const x = compact
      ? Math.round((W - DETAIL_W) / 2)
      : opened.col === 0
        ? cardW + 12
        : opened.col === 2
          ? W - cardW - 12 - DETAIL_W
          : xM + midW + 12 + DETAIL_W < W
            ? xM + midW + 12
            : xM - 12 - DETAIL_W;
    const lists: {
      title: string;
      rows: {
        n: Node;
        tokens: number;
        cost: number;
      }[];
    }[] = [];
    if (opened.col !== 0) {
      lists.push({
        title: "From",
        rows: (ins.get(opened.key) ?? []).map((f) => ({
          n: f.a,
          tokens: numTok(f),
          cost: numUsd(f),
        })),
      });
    }
    if (opened.col !== 2) {
      lists.push({
        title: "To",
        rows: (outs.get(opened.key) ?? []).map((f) => ({
          n: f.b,
          tokens: numTok(f),
          cost: numUsd(f),
        })),
      });
    }
    for (const l of lists) {
      l.rows.sort((p, q) => (unit === "cost" ? q.cost - p.cost : q.tokens - p.tokens));
    }
    const rowsShown = lists.reduce(
      (n, l) => n + Math.min(3, l.rows.length) + (l.rows.length > 3 ? 1 : 0),
      0,
    );
    const est = 104 + (opened.col === 1 ? 44 : 0) + lists.length * 26 + rowsShown * 26;
    const top = Math.max(4, Math.min(H - Math.min(est, H - 8) - 4, cy - 56));
    return {
      n: opened,
      v,
      x,
      top,
      lists,
      min: 4,
    };
  })();

  const detailRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = detailRef.current;
    if (!el || !detail) return;
    const h = el.offsetHeight;
    el.style.top = `${Math.max(detail.min, Math.min(detail.top, H - 4 - h))}px`;
  });

  // The head: the total in the unit shown, the other one beside it, and against the last run once it's done
  const prevTotal = previous ? (unit === "cost" ? num(previous.cost) : num(previous.tokens)) : 0;
  const nowTotal = unit === "cost" ? realTotal.cost : realTotal.tokens;
  const delta = !streaming && prevTotal > 0 ? (nowTotal - prevTotal) / prevTotal : null;
  const empty = all.length === 0;

  return (
    <section
      ref={rootRef}
      data-slot="token-flow"
      className={cn(
        "@container relative box-border grid w-full min-w-0 rounded-lg px-4 pt-3.5 pb-3 font-sans text-[13px] font-normal leading-5 text-left text-muted-foreground antialiased [direction:ltr]",
        className,
      )}
      aria-labelledby={`${uid}-t`}
      onKeyDown={onRootKey}
    >
      <header data-slot="token-flow-head" className="grid gap-1.5 mb-3">
        <div className="flex items-center gap-2 min-h-7 min-w-0">
          <Mark busy={streaming && !still} />
          <span
            data-slot="token-flow-title"
            className="flex-[0_1_auto] min-w-0 truncate font-medium text-foreground"
            id={`${uid}-t`}
            dir="auto"
          >
            {title || "Token flow"}
          </span>
          <span
            data-slot="token-flow-switch"
            className="flex flex-none gap-0.5 ml-auto"
            role="radiogroup"
            aria-label="Show"
          >
            {(["tokens", "cost"] as const).map((u) => (
              <ControlButton
                key={u}
                type="button"
                role="radio"
                aria-checked={unit === u}
                tabIndex={unit === u ? 0 : -1}
                className="h-6 min-w-7 px-2 py-0 border-0 rounded-sm bg-transparent text-[12px] font-medium leading-6 text-muted-foreground cursor-pointer transition-[background-color,color] duration-150 ease-out hover:text-foreground aria-checked:bg-foreground/6 dark:aria-checked:bg-foreground/10 aria-checked:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 motion-reduce:transition-none [@media(pointer:coarse)]:min-h-7 forced-colors:aria-checked:border forced-colors:aria-checked:border-[Highlight]"
                data-unit={u}
                aria-label={u === "tokens" ? "Tokens" : "Cost in dollars"}
                onClick={() => setUnit(u)}
                onKeyDown={(e) => {
                  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
                  e.preventDefault();
                  const next = u === "tokens" ? "cost" : "tokens";
                  setUnit(next);
                  (
                    e.currentTarget.parentElement?.querySelector(
                      `[data-unit="${next}"]`,
                    ) as HTMLElement | null
                  )?.focus();
                }}
              >
                {u === "tokens" ? "Tokens" : "$"}
              </ControlButton>
            ))}
          </span>
        </div>
        <div
          data-slot="token-flow-summary"
          className="flex flex-wrap items-baseline gap-x-2 gap-y-1 min-w-0"
        >
          <b className="text-[22px] font-medium leading-[30px] tracking-[-0.02em] text-foreground tabular-nums">
            {unit === "cost" ? fmtCost(usdShown) : fmtTotal(tokShown)}
          </b>
          <span className="-ml-1 text-[12px] text-muted-foreground">
            {unit === "cost" ? "spent" : Math.round(tokShown) === 1 ? "token" : "tokens"}
          </span>
          <span className="text-[12px] text-muted-foreground tabular-nums @max-[420px]:hidden before:content-[''] before:inline-block before:w-px before:h-3 before:mr-2 before:bg-foreground/20 before:align-[-1px]">
            {unit === "cost" ? `${fmtTotal(tokShown)} tokens` : fmtCost(usdShown)}
          </span>
          {streaming && prevTotal > 0 && (
            <span className={deltaVariants({ tone: "flat" })} data-flat="">
              Last run {unit === "cost" ? fmtCost(prevTotal) : fmtTokens(prevTotal)}
            </span>
          )}
          {delta !== null && Number.isFinite(delta) && (
            <span
              className={deltaVariants({
                tone: Math.abs(delta) <= 0.005 ? "flat" : delta > 0.005 ? "up" : "good",
              })}
              data-up={delta > 0.005 ? "" : undefined}
              data-flat={Math.abs(delta) <= 0.005 ? "" : undefined}
            >
              {Math.abs(delta) <= 0.005
                ? "Same as last run"
                : `${delta > 0 ? "+" : "−"}${Math.min(999, Math.round(Math.abs(delta) * 100))}% vs last run`}
            </span>
          )}
        </div>
      </header>
      <div
        ref={wrapRef}
        data-slot="token-flow-scroll"
        className="min-w-0 -mx-4 -mb-10 px-4 pb-10 overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:thin]"
      >
        {empty ? (
          <div
            data-slot="token-flow-empty"
            className="grid place-items-center text-[13px] text-muted-foreground"
            style={{
              height: Math.max(120, num(height) || 400),
            }}
          >
            No tokens yet
          </div>
        ) : (
          <div
            data-slot="token-flow-chart"
            className="relative"
            role="group"
            aria-label={`${title || "Token flow"}: sources, models and outcomes`}
            style={{
              width: W,
              height: H,
            }}
            onPointerLeave={() => setHover(null)}
          >
            <svg
              data-slot="token-flow-svg"
              className="absolute inset-0 block overflow-visible"
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              aria-hidden="true"
              data-active={active ? "" : undefined}
            >
              <defs>
                {flows.map((f, i) => {
                  const { x0, x1 } = ends(f);
                  // A model without a color of its own is a quiet hub: the band keeps its color and softens toward it
                  const hub = (n: Node) => n.col === 1 && !str(n.model?.color);
                  const c0 = hub(f.a) ? f.b.color : f.a.color;
                  const c1 = hub(f.b) ? f.a.color : f.b.color;
                  return (
                    <linearGradient
                      key={f.key}
                      id={`${uid}-g-${i}`}
                      gradientUnits="userSpaceOnUse"
                      x1={x0}
                      y1={0}
                      x2={x1}
                      y2={0}
                    >
                      <stop
                        offset="0"
                        style={{
                          stopColor: c0,
                          stopOpacity: hub(f.a) ? 0.6 : 1,
                        }}
                      />
                      <stop
                        offset="1"
                        style={{
                          stopColor: c1,
                          stopOpacity: hub(f.b) ? 0.6 : 1,
                        }}
                      />
                    </linearGradient>
                  );
                })}
                {/* Two soft fronts half a sweep apart, so one wave is always on its way */}
                {wave && (
                  <>
                    <linearGradient id={`${uid}-front`} x1={0} y1={0} x2={1} y2={0}>
                      <stop offset="0" stopColor="#fff" stopOpacity="0" />
                      <stop offset="0.55" stopColor="#fff" stopOpacity="1" />
                      <stop offset="1" stopColor="#fff" stopOpacity="0" />
                    </linearGradient>
                    <mask
                      id={`${uid}-wave`}
                      maskUnits="userSpaceOnUse"
                      x={0}
                      y={0}
                      width={W}
                      height={H}
                      key={`${streaming}`}
                    >
                      {[0, 0.5].map((d) => (
                        <rect
                          key={d}
                          x={-WAVE_W}
                          y={0}
                          width={WAVE_W}
                          height={H}
                          fill={`url(#${uid}-front)`}
                        >
                          <animate
                            attributeName="x"
                            from={-WAVE_W}
                            to={W}
                            dur={`${waveDur}s`}
                            begin={`${-d * waveDur}s`}
                            repeatCount="indefinite"
                          />
                        </rect>
                      ))}
                    </mask>
                  </>
                )}
              </defs>
              <g data-slot="token-flow-bands">
                {flows.map((f, i) => {
                  const p = at.get(f.key)!;
                  const { x0, x1 } = ends(f);
                  const part = lit.get(f.key) ?? 0;
                  const g = `url(#${uid}-g-${i})`;
                  // A band that shows up draws itself in from where it leaves to where it lands
                  if (p.w < 0.05) return null;
                  const dimmed = Boolean(active && part < 1);
                  const fullyLit = Boolean(active && part >= 1);
                  return (
                    <g
                      key={f.key}
                      data-slot="token-flow-lane"
                      className="motion-safe:animate-[clip-reveal_1100ms_cubic-bezier(0.32,0.72,0.24,1)_both] motion-reduce:animate-none"
                    >
                      <path
                        data-slot="token-flow-band"
                        className={cn(
                          "[stroke-width:0.75px] [stroke-opacity:0.6] dark:[stroke-opacity:0.62] pointer-events-none transition-[opacity,fill-opacity] duration-[220ms] ease-out motion-reduce:transition-none",
                          fullyLit
                            ? "[fill-opacity:0.4] dark:[fill-opacity:0.44]"
                            : "[fill-opacity:0.24] dark:[fill-opacity:0.26]",
                          dimmed && "opacity-[0.22]",
                        )}
                        d={bandPath(x0, p.y0, x1, p.y1, p.w)}
                        fill={g}
                        stroke={g}
                        data-dim={dimmed ? "" : undefined}
                      />
                      {active && part > 0 && part < 1 && (
                        <path
                          data-slot="token-flow-band-lit"
                          className="[fill-opacity:0.4] dark:[fill-opacity:0.44] [stroke-opacity:0.6] dark:[stroke-opacity:0.62] [stroke-width:0.5px] pointer-events-none motion-safe:animate-[fade-in_160ms_ease_both] motion-reduce:animate-none"
                          d={bandPath(x0, p.y0, x1, p.y1, p.w * part)}
                          fill={g}
                          stroke={g}
                        />
                      )}
                      {wave && (
                        <path
                          data-slot="token-flow-wave"
                          className={cn(
                            "[fill-opacity:0.42] dark:[fill-opacity:0.4] pointer-events-none transition-opacity duration-[220ms] ease-out motion-reduce:transition-none",
                            active && part === 0 && "opacity-[0.15]",
                          )}
                          d={bandPath(x0, p.y0, x1, p.y1, p.w)}
                          fill={g}
                          mask={`url(#${uid}-wave)`}
                          data-dim={active && part === 0 ? "" : undefined}
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>
            {all.map((n) => {
              const r = rect.get(n.key)!;
              const v = rolling(n);
              const slimCard = slim[n.col];
              const isModel = n.col === 1;
              const isDim = !nodeLit(n);
              const isOn = active?.key === n.key;
              const box: CSSProperties = {
                left: r.x,
                top: r.y,
                width: r.w,
                height: r.h,
              };
              // A tall model card shows its price per 1K and where its tokens went, so it is never an empty box
              const sideFull = !isModel && !slimCard;
              const split = isModel ? (outs.get(n.key) ?? []).filter((f) => size(f) > 0) : [];
              const splitTotal = split.reduce((t, f) => t + size(f), 0);
              const shareOf = share(
                unit === "cost" ? v.cost : v.tokens,
                unit === "cost" ? usdShown : tokShown,
              );
              return (
                <ControlButton
                  key={n.key}
                  ref={(el) => {
                    if (el) els.current.set(n.key, el);
                    else els.current.delete(n.key);
                  }}
                  data-slot="token-flow-card"
                  type="button"
                  className={cn(
                    "absolute grid items-center m-0 border-0 bg-card dark:bg-[color-mix(in_srgb,var(--card)_92%,white)] shadow-xs text-inherit text-left cursor-pointer transition-[opacity,box-shadow] duration-200 ease-out hover:shadow-card focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                    isModel ? "rounded-lg px-3 py-0" : "rounded-md px-2.5 py-0",
                    compact && !isModel && "px-1",
                    compact && isModel && "px-2.5",
                    isOn && "shadow-card",
                  )}
                  data-col={n.col}
                  data-slim={slimCard ? "" : undefined}
                  data-dim={isDim ? "" : undefined}
                  data-on={isOn ? "" : undefined}
                  data-open={opened?.key === n.key ? "" : undefined}
                  style={box}
                  aria-description={describe(n)}
                  title={n.label}
                  data-compact={compact ? "" : undefined}
                  aria-expanded={opened?.key === n.key}
                  onPointerEnter={() =>
                    setHover({
                      type: "node",
                      key: n.key,
                    })
                  }
                  onPointerLeave={() => setHover(null)}
                  onFocus={(e) =>
                    setKeyed(
                      e.currentTarget.matches(":focus-visible")
                        ? {
                            type: "node",
                            key: n.key,
                          }
                        : null,
                    )
                  }
                  onBlur={() => setKeyed(null)}
                  onClick={() =>
                    setPinned((p) =>
                      p?.key === n.key
                        ? null
                        : {
                            type: "node",
                            key: n.key,
                          },
                    )
                  }
                  onKeyDown={(e) => onKey(e, n)}
                >
                  <span
                    className={cn(
                      "flex items-center gap-2 min-w-0 transition-opacity duration-[220ms] ease-out motion-reduce:transition-none",
                      compact && !isModel && "flex-col justify-center gap-0.5",
                      isDim && "opacity-40",
                    )}
                  >
                    {lead(n)}
                    {compact && !isModel ? (
                      <span className="flex items-center justify-center gap-1.5 min-w-0 text-[11px] leading-4 text-muted-foreground whitespace-nowrap tabular-nums">
                        {amount(v)}
                      </span>
                    ) : compact ? (
                      <span className="grid flex-1 min-w-0">
                        <span
                          className={cn(
                            "min-w-0 truncate text-[12px] leading-[18px] text-foreground",
                            isModel && "font-medium",
                          )}
                          dir="auto"
                        >
                          {n.label}
                        </span>
                        <span className="flex items-center justify-between gap-1.5 min-w-0 text-[11px] leading-4 text-muted-foreground whitespace-nowrap tabular-nums [&>span:first-child]:min-w-0 [&>span:first-child]:truncate">
                          <span>{amount(v)}</span>
                        </span>
                      </span>
                    ) : slimCard ? (
                      <>
                        <span
                          className="flex-1 min-w-0 truncate text-[12px] leading-[18px] text-foreground"
                          dir="auto"
                        >
                          {n.label}
                        </span>
                        <span className="flex flex-none items-center justify-between gap-1.5 min-w-0 text-[11px] leading-4 text-muted-foreground whitespace-nowrap tabular-nums">
                          {amount(v)}
                        </span>
                      </>
                    ) : (
                      <span className="grid flex-1 min-w-0">
                        <span
                          className={cn(
                            "min-w-0 truncate text-[13px] leading-[18px] text-foreground",
                            isModel && "font-medium",
                          )}
                          dir="auto"
                        >
                          {n.label}
                        </span>
                        <span className="flex items-center justify-between gap-1.5 min-w-0 text-[11px] leading-4 text-muted-foreground whitespace-nowrap tabular-nums [&>span:first-child]:min-w-0 [&>span:first-child]:truncate">
                          <span>
                            {amount(v)}
                            {!(n.col === 0 && appsOf(n.src).length) && (
                              <>
                                <i
                                  className="inline-block w-px h-2.5 mx-1.5 align-[-1px] bg-foreground/20"
                                  aria-hidden="true"
                                />
                                {other(v)}
                              </>
                            )}
                          </span>
                          {n.col === 0 && n.src && <Apps source={n.src} />}
                        </span>
                        {sideFull && (
                          <span className="flex items-center gap-2 min-w-0 mt-[5px]">
                            <span
                              className="flex-1 min-w-0 h-1 overflow-hidden rounded-[2px] bg-foreground/6 dark:bg-foreground/10"
                              aria-hidden="true"
                            >
                              <i
                                className="block h-full rounded-[inherit] transition-[width] duration-500 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
                                style={{
                                  width: `${shareOf * 100}%`,
                                  background: `color-mix(in srgb, ${n.color} 75%, transparent)`,
                                }}
                              />
                            </span>
                            <span className="flex-none text-[11px] leading-4 text-muted-foreground tabular-nums">
                              {fmtShare(shareOf)} of all
                            </span>
                          </span>
                        )}
                        {isModel && (
                          <span className="flex items-center gap-2 min-w-0 mt-[5px]">
                            <span
                              className="flex flex-1 gap-[1.5px] min-w-0 h-1 overflow-hidden rounded-[2px] bg-foreground/6 dark:bg-foreground/10"
                              aria-hidden="true"
                            >
                              {split.map((f) => (
                                <i
                                  key={f.key}
                                  className="min-w-[2px] opacity-80 transition-[flex-grow] duration-500 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
                                  style={{
                                    flexGrow: size(f) / (splitTotal || 1),
                                    background: f.b.color,
                                  }}
                                />
                              ))}
                            </span>
                            <span className="flex-none text-[11px] leading-4 text-muted-foreground tabular-nums">
                              {fmtPer1K(n.price || (v.tokens > 0 ? (v.cost / v.tokens) * 1e6 : 0))}{" "}
                              / 1K
                            </span>
                          </span>
                        )}
                      </span>
                    )}
                  </span>
                </ControlButton>
              );
            })}
            {tag && (
              <div
                data-slot="token-flow-tag"
                className={cn(
                  "absolute z-3 grid max-w-[260px] px-2.5 pt-1.5 pb-[7px] rounded-md bg-popover shadow-card pointer-events-none whitespace-nowrap motion-safe:animate-[fade-in_140ms_ease_both] motion-reduce:animate-none forced-colors:border forced-colors:border-[CanvasText]",
                  tag.side === "left" ? "-translate-x-full -translate-y-1/2" : "-translate-y-1/2",
                )}
                data-side={tag.side}
                style={{
                  left: tag.x,
                  top: Math.max(30, Math.min(H - 30, tag.y)),
                }}
                aria-hidden="true"
              >
                <span
                  className="truncate text-[12px] font-medium leading-4 text-foreground"
                  dir="auto"
                >
                  {tag.title}
                </span>
                <span className="text-[12px] leading-4 text-muted-foreground tabular-nums [&_b]:font-medium [&_b]:text-foreground/80">
                  <b>{fmtTokens(tag.tokens)}</b> tokens · <b>{fmtCost(tag.cost)}</b> ·{" "}
                  {fmtShare(share(tag.tokens, realTotal.tokens))}
                </span>
              </div>
            )}
            {detail && (
              <div
                ref={detailRef}
                data-slot="token-flow-detail"
                className="absolute z-4 grid gap-2.5 overflow-y-auto rounded-[12px] px-3 pt-3 pb-2.5 bg-popover shadow-float [scrollbar-width:thin] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none forced-colors:border forced-colors:border-[CanvasText]"
                role="dialog"
                aria-label={`${detail.n.label} details`}
                style={{
                  left: detail.x,
                  top: detail.top,
                  width: DETAIL_W,
                  maxHeight: H - 8,
                }}
                key={detail.n.key}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {lead(detail.n)}
                  <span
                    className="min-w-0 truncate text-[13px] font-medium leading-5 text-foreground"
                    dir="auto"
                  >
                    {detail.n.label}
                  </span>
                </div>
                <dl className="grid [grid-template-columns:repeat(auto-fit,minmax(50px,1fr))] gap-2 m-0 py-2 border-y border-border/70 [&_dt]:text-[10px] [&_dt]:font-medium [&_dt]:leading-4 [&_dt]:tracking-[0.5px] [&_dt]:uppercase [&_dt]:text-muted-foreground [&_dt]:whitespace-nowrap [&_dd]:m-0 [&_dd]:text-[13px] [&_dd]:font-medium [&_dd]:leading-5 [&_dd]:text-foreground [&_dd]:tabular-nums [&_dd]:whitespace-nowrap">
                  <div>
                    <dt>Tokens</dt>
                    <dd>{fmtTokens(detail.v.tokens)}</dd>
                  </div>
                  <div>
                    <dt>Cost</dt>
                    <dd>{fmtCost(detail.v.cost)}</dd>
                  </div>
                  <div>
                    <dt>Share</dt>
                    <dd>
                      {fmtShare(
                        share(
                          unit === "cost" ? detail.v.cost : detail.v.tokens,
                          unit === "cost" ? usdShown : tokShown,
                        ),
                      )}
                    </dd>
                  </div>
                  {detail.n.col === 1 && (
                    <div>
                      <dt>$ / 1K</dt>
                      <dd>
                        {fmtPer1K(
                          detail.n.price ||
                            (detail.v.tokens > 0 ? (detail.v.cost / detail.v.tokens) * 1e6 : 0),
                        )}
                      </dd>
                    </div>
                  )}
                </dl>
                {detail.lists.map((l) => {
                  const whole = l.rows.reduce(
                    (n, x) => n + (unit === "cost" ? x.cost : x.tokens),
                    0,
                  );
                  return (
                    <div key={l.title} className="grid gap-0.5">
                      <span className="text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
                        {l.title}
                      </span>
                      <ul className="grid gap-0.5 m-0 p-0 list-none">
                        {l.rows.slice(0, 3).map((x) => {
                          const val = unit === "cost" ? x.cost : x.tokens;
                          return (
                            <li
                              key={x.n.key}
                              className="flex items-center gap-2 min-w-0 h-6 text-[12px] leading-4"
                            >
                              {lead(x.n, true)}
                              <span className="flex-1 min-w-0 truncate text-foreground" dir="auto">
                                {x.n.label}
                              </span>
                              <span
                                className="flex-none w-11 h-1 overflow-hidden rounded-[2px] bg-foreground/6 dark:bg-foreground/10"
                                aria-hidden="true"
                              >
                                <i
                                  className="block h-full rounded-[inherit] transition-[width] duration-[400ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
                                  style={{
                                    width: `${Math.max(2, share(val, whole) * 100)}%`,
                                    background: `color-mix(in srgb, ${x.n.color} 70%, transparent)`,
                                  }}
                                />
                              </span>
                              <span className="flex-none min-w-[42px] text-right text-muted-foreground tabular-nums">
                                {unit === "cost" ? fmtCost(x.cost) : fmtTokens(x.tokens)}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                      {l.rows.length > 3 && (
                        <span className="text-[12px] leading-4 text-muted-foreground">
                          and {l.rows.length - 3} more
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
