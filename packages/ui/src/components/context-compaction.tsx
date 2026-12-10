"use client";

import { nonNegativeNumber as num } from "../internal/values";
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
 * Context Compaction – an agent's context window filling up and being compacted, in a single self-contained file.
 *   · a bar on top is the window: every entry a slice as wide as its tokens, in the color of its kind – with a dashed
 *     mark where it compacts on its own
 *   · under it the entries in order – the system prompt, tools, what you wrote, what the agent said, tool results, files
 *   · while it compacts, the entries that go shimmer; then they fold into one summary row – the rows slide up into it,
 *     their slices in the bar squeeze together and shrink to the summary's size, and everything after moves along
 *   · the numbers follow – used, left, and how much the summary saved
 */

export type ContextEntryKind =
  | "system"
  | "tools"
  | "user"
  | "assistant"
  | "tool"
  | "file"
  | "summary";

export type ContextEntry = {
  id: string;
  kind: ContextEntryKind;
  /** What it is – "cart.ts", "run_tests · 48 tests", "Fix the cart total" */
  label: string;
  tokens: number;
  /** A summary: the ids of the entries it replaces – when it appears in their place, they fold into it */
  replaces?: string[];
  /** A summary: the tokens of what it replaced – by default worked out when it folds them */
  before?: number;
  /** A summary: how many entries it holds – by default the length of replaces */
  count?: number;
  /** Apps or tools it brings in, e.g. the services behind tool definitions – the first three show as overlapping tiles */
  apps?: ContextApp[];
  /** How many there are in all – the rest shows as +N after the tiles (default: the number of apps) */
  total?: number;
};

export type ContextApp = {
  name: string;
  /** The logo as an SVG path on a 24 grid, e.g. from Simple Icons */
  path?: string;
  /** Or any node – a multi-color logo, an icon; drawn at 12px. Without path or icon the tile shows the first letter */
  icon?: ReactNode;
  /** The logo's color (default the ink color) */
  color?: string;
  /** The tile behind it (default the card color) */
  tile?: string;
};

export type ContextCompactionProps = {
  entries: ContextEntry[];
  /** The window's size in tokens */
  limit: number;
  /** Share of the limit at which it compacts on its own – the dashed mark (0–1, default 0.8) */
  threshold?: number;
  /** Ids of the entries being compacted right now – they shimmer until a summary replaces them */
  compacting?: string[];
  title?: string;
  /** A small tag beside the title, e.g. the model */
  model?: string;
  /** Shows a Compact now button in the last row */
  onCompact?: () => void;
  /** How many rows the list shows before it scrolls (default 7) */
  rows?: number;
  className?: string;
};

/* ---------- Helpers ---------- */

type Ghost = {
  id: string;
  kind: ContextEntryKind;
  label: string;
  tokens: number;
};

type Fold = {
  t0: number;
  from: number;
  ghosts: Ghost[];
};

const KIND: Record<
  ContextEntryKind,
  {
    name: string;
    color: string;
  }
> = {
  system: {
    name: "System prompt",
    color: "color-mix(in srgb, var(--foreground) 32%, transparent)",
  },
  tools: {
    name: "Tool definitions",
    color: "var(--chart-4)",
  },
  user: {
    name: "You",
    color: "var(--ui-pink)",
  },
  assistant: {
    name: "Agent",
    color: "var(--info)",
  },
  tool: {
    name: "Tool result",
    color: "var(--ui-teal)",
  },
  file: {
    name: "File",
    color: "var(--chart-5)",
  },
  summary: {
    name: "Summary",
    color: "var(--success)",
  },
};

/** 840 · 8.4K · 48.2K · 148K · 1.2M */
const fmt = (n: number) => {
  const v = Math.max(0, Math.round(n));
  if (v < 1000) return String(v);
  if (v < 100_000) return `${(v / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  if (v < 1_000_000) return `${Math.round(v / 1000)}K`;
  return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
};

const AGENT = pixelPattern("agent");
const PERSON = [1, 1, 1, 1, 1, 1, 1, 1, 1];

/** A pixel mark – the agent's, twinkling while it works; a person's is the full mark */
function Mark({ cells, busy, color }: { cells: number[]; busy?: boolean; color?: string }) {
  return (
    <span
      data-slot="compaction-mark"
      className="grid flex-none [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center] size-4"
      data-busy={busy ? "" : undefined}
      style={color ? ({ "--cpxc-c": color } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] [background:var(--cpxc-c,var(--info))]",
            on ? "opacity-100" : "opacity-0",
            busy && on && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{
            animationDelay: `${WAVE[i]}ms`,
          }}
        />
      ))}
    </span>
  );
}

/* ---------- Icons ---------- */

/** Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com) – rounded 1.5px strokes on a 24 grid */
const GLYPHS = {
  settings: (
    <>
      <path d="M15.5 12C15.5 13.933 13.933 15.5 12 15.5C10.067 15.5 8.5 13.933 8.5 12C8.5 10.067 10.067 8.5 12 8.5C13.933 8.5 15.5 10.067 15.5 12Z" />
      <path d="M21.011 14.0965C21.5329 13.9558 21.7939 13.8854 21.8969 13.7508C22 13.6163 22 13.3998 22 12.9669V11.0332C22 10.6003 22 10.3838 21.8969 10.2493C21.7938 10.1147 21.5329 10.0443 21.011 9.90358C19.0606 9.37759 17.8399 7.33851 18.3433 5.40087C18.4817 4.86799 18.5509 4.60156 18.4848 4.44529C18.4187 4.28902 18.2291 4.18134 17.8497 3.96596L16.125 2.98673C15.7528 2.77539 15.5667 2.66972 15.3997 2.69222C15.2326 2.71472 15.0442 2.90273 14.6672 3.27873C13.208 4.73448 10.7936 4.73442 9.33434 3.27864C8.95743 2.90263 8.76898 2.71463 8.60193 2.69212C8.43489 2.66962 8.24877 2.77529 7.87653 2.98663L6.15184 3.96587C5.77253 4.18123 5.58287 4.28891 5.51678 4.44515C5.45068 4.6014 5.51987 4.86787 5.65825 5.4008C6.16137 7.3385 4.93972 9.37763 2.98902 9.9036C2.46712 10.0443 2.20617 10.1147 2.10308 10.2492C2 10.3838 2 10.6003 2 11.0332V12.9669C2 13.3998 2 13.6163 2.10308 13.7508C2.20615 13.8854 2.46711 13.9558 2.98902 14.0965C4.9394 14.6225 6.16008 16.6616 5.65672 18.5992C5.51829 19.1321 5.44907 19.3985 5.51516 19.5548C5.58126 19.7111 5.77092 19.8188 6.15025 20.0341L7.87495 21.0134C8.24721 21.2247 8.43334 21.3304 8.6004 21.3079C8.76746 21.2854 8.95588 21.0973 9.33271 20.7213C10.7927 19.2644 13.2088 19.2643 14.6689 20.7212C15.0457 21.0973 15.2341 21.2853 15.4012 21.3078C15.5682 21.3303 15.7544 21.2246 16.1266 21.0133L17.8513 20.034C18.2307 19.8187 18.4204 19.711 18.4864 19.5547C18.5525 19.3984 18.4833 19.132 18.3448 18.5991C17.8412 16.6616 19.0609 14.6226 21.011 14.0965Z" />
    </>
  ),
  wrench: (
    <>
      <path d="M20.3584 13.3567C19.1689 14.546 16.9308 14.4998 13.4992 14.4998C11.2914 14.4998 9.50138 12.7071 9.50024 10.4993C9.50024 7.07001 9.454 4.83065 10.6435 3.64138C11.8329 2.45212 12.3583 2.50027 17.6274 2.50027C18.1366 2.49809 18.3929 3.11389 18.0329 3.47394L15.3199 6.18714C14.6313 6.87582 14.6294 7.99233 15.3181 8.68092C16.0068 9.36952 17.1234 9.36959 17.8122 8.68109L20.5259 5.96855C20.886 5.60859 21.5019 5.86483 21.4997 6.37395C21.4997 11.6422 21.5479 12.1675 20.3584 13.3567Z" />
      <path d="M13.5 14.5L7.32842 20.6716C6.22386 21.7761 4.433 21.7761 3.32843 20.6716C2.22386 19.567 2.22386 17.7761 3.32843 16.6716L9.5 10.5" />
      <path d="M5.50896 18.5H5.5" />
    </>
  ),
  terminal: (
    <>
      <path d="M7.5 7.5L8.72654 8.55719C9.24218 9.00163 9.5 9.22386 9.5 9.5C9.5 9.77614 9.24218 9.99836 8.72654 10.4428L7.5 11.5" />
      <path d="M11.5 12.5H15.5" />
      <path d="M12 21C15.7497 21 17.6246 21 18.9389 20.0451C19.3634 19.7367 19.7367 19.3634 20.0451 18.9389C21 17.6246 21 15.7497 21 12C21 8.25027 21 6.3754 20.0451 5.06107C19.7367 4.6366 19.3634 4.26331 18.9389 3.95491C17.6246 3 15.7497 3 12 3C8.25027 3 6.3754 3 5.06107 3.95491C4.6366 4.26331 4.26331 4.6366 3.95491 5.06107C3 6.3754 3 8.25027 3 12C3 15.7497 3 17.6246 3.95491 18.9389C4.26331 19.3634 4.6366 19.7367 5.06107 20.0451C6.3754 21 8.25027 21 12 21Z" />
    </>
  ),
  search: (
    <>
      <path d="M17 17L21 21" />
      <path d="M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z" />
    </>
  ),
  test: (
    <>
      <path d="M8 2H16" />
      <path d="M16.2187 13.0044L15.9921 13.6151C15.5219 14.65 14.1115 15.7439 11.7609 14.3182C10.2471 13.4001 8.93663 12.6631 7.9997 13.16L7.21891 13.5412" />
      <path d="M14.5323 2V8.56602C14.5323 9.27829 14.5323 9.63442 14.6304 9.97222C14.7285 10.31 14.9197 10.612 15.3021 11.216L17.2861 14.35C19.4275 17.7326 20.4982 19.4238 19.7751 20.7119C19.0519 22 17.0317 22 12.9914 22H11.0086C6.96825 22 4.94807 22 4.22495 20.7119C3.50182 19.4238 4.57251 17.7326 6.71389 14.35L8.69792 11.216C9.08029 10.612 9.27148 10.31 9.36961 9.97222C9.46773 9.63442 9.46773 9.27829 9.46773 8.56602V2" />
      <path d="M15.125 19H15M15.25 19C15.25 19.1381 15.1381 19.25 15 19.25C14.8619 19.25 14.75 19.1381 14.75 19C14.75 18.8619 14.8619 18.75 15 18.75C15.1381 18.75 15.25 18.8619 15.25 19Z" />
      <path d="M10.125 17H10M10.25 17C10.25 17.1381 10.1381 17.25 10 17.25C9.86193 17.25 9.75 17.1381 9.75 17C9.75 16.8619 9.86193 16.75 10 16.75C10.1381 16.75 10.25 16.8619 10.25 17Z" />
    </>
  ),
  edit: (
    <>
      <path d="M16.4249 4.60509L17.4149 3.6151C18.2351 2.79497 19.5648 2.79497 20.3849 3.6151C21.205 4.43524 21.205 5.76493 20.3849 6.58507L19.3949 7.57506M16.4249 4.60509L9.76558 11.2644C9.25807 11.772 8.89804 12.4078 8.72397 13.1041L8 16L10.8959 15.276C11.5922 15.102 12.228 14.7419 12.7356 14.2344L19.3949 7.57506M16.4249 4.60509L19.3949 7.57506" />
      <path d="M18.9999 13.5C18.9999 16.7875 18.9999 18.4312 18.092 19.5376C17.9258 19.7401 17.7401 19.9258 17.5375 20.092C16.4312 21 14.7874 21 11.4999 21H11C7.22876 21 5.34316 21 4.17159 19.8284C3.00003 18.6569 3 16.7712 3 13V12.5C3 9.21252 3 7.56879 3.90794 6.46244C4.07417 6.2599 4.2599 6.07417 4.46244 5.90794C5.56879 5 7.21252 5 10.5 5" />
    </>
  ),
  layers: (
    <>
      <path d="M8.64298 3.14559L6.93816 3.93362C4.31272 5.14719 3 5.75397 3 6.75C3 7.74603 4.31272 8.35281 6.93817 9.56638L8.64298 10.3544C10.2952 11.1181 11.1214 11.5 12 11.5C12.8786 11.5 13.7048 11.1181 15.357 10.3544L17.0618 9.56638C19.6873 8.35281 21 7.74603 21 6.75C21 5.75397 19.6873 5.14719 17.0618 3.93362L15.357 3.14559C13.7048 2.38186 12.8786 2 12 2C11.1214 2 10.2952 2.38186 8.64298 3.14559Z" />
      <path d="M20.788 11.0972C20.9293 11.2959 21 11.5031 21 11.7309C21 12.7127 19.6873 13.3109 17.0618 14.5072L15.357 15.284C13.7048 16.0368 12.8786 16.4133 12 16.4133C11.1214 16.4133 10.2952 16.0368 8.64298 15.284L6.93817 14.5072C4.31272 13.3109 3 12.7127 3 11.7309C3 11.5031 3.07067 11.2959 3.212 11.0972" />
      <path d="M20.3767 16.2661C20.7922 16.5971 21 16.927 21 17.3176C21 18.2995 19.6873 18.8976 17.0618 20.0939L15.357 20.8707C13.7048 21.6236 12.8786 22 12 22C11.1214 22 10.2952 21.6236 8.64298 20.8707L6.93817 20.0939C4.31272 18.8976 3 18.2995 3 17.3176C3 16.927 3.20778 16.5971 3.62334 16.2661" />
    </>
  ),
};

const Glyph = ({ name }: { name: keyof typeof GLYPHS }) => (
  <svg
    className="block size-4"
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

/** Which glyph a tool result gets – from the tool's name */
const toolGlyph = (label: string): keyof typeof GLYPHS => {
  const l = label.toLowerCase();
  if (/search|grep|find|lookup/.test(l)) return "search";
  if (/test|spec|check/.test(l)) return "test";
  if (/edit|write|patch|apply|replace/.test(l)) return "edit";
  return "terminal";
};

/** A file's type – its extension, shown on the page like a Mac document icon, in a color per family */
const EXT_COLORS: Record<string, string> = {
  ts: "var(--info)",
  tsx: "var(--info)",
  js: "var(--warning)",
  jsx: "var(--warning)",
  mjs: "var(--warning)",
  json: "var(--muted-foreground)",
  md: "var(--muted-foreground)",
  txt: "var(--muted-foreground)",
  yml: "var(--muted-foreground)",
  yaml: "var(--muted-foreground)",
  css: "var(--ui-violet)",
  scss: "var(--ui-violet)",
  html: "var(--chart-1)",
  py: "var(--ui-teal)",
  go: "var(--ui-cyan)",
  rs: "var(--chart-1)",
  sql: "var(--ui-pink)",
  pdf: "var(--destructive)",
  csv: "var(--success)",
  xlsx: "var(--success)",
};

const extOf = (name: string) => {
  const m = /\.([a-z0-9]{1,5})$/i.exec(name.trim());
  return m ? m[1].toLowerCase() : "";
};

/** A Mac-style document: a white page with a folded corner and its extension printed on it */
const DocIcon = ({ name }: { name: string }) => {
  const ext = extOf(name);
  const text = (ext || "doc").slice(0, 4).toUpperCase();
  return (
    <svg
      className="block w-4 h-5 overflow-visible [filter:drop-shadow(0_0.5px_0.5px_rgba(0,0,0,0.1))]"
      viewBox="0 0 16 20"
      aria-hidden="true"
    >
      <path
        className="fill-card dark:fill-muted stroke-border [stroke-width:0.75]"
        d="M3 1.25h6.6l4.15 4.15V17.5a1.25 1.25 0 0 1-1.25 1.25H3A1.25 1.25 0 0 1 1.75 17.5v-15A1.25 1.25 0 0 1 3 1.25Z"
      />
      <path
        className="fill-muted dark:fill-secondary stroke-border [stroke-width:0.75] [stroke-linejoin:round]"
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
const AppTile = ({ app, inCard }: { app: ContextApp; inCard?: boolean }) => (
  <span
    data-slot="compaction-app"
    className={cn(
      "grid flex-none place-items-center size-[18px] rounded-[5px] bg-card text-foreground [&_svg]:size-[11px]",
      inCard
        ? "ml-0 shadow-[inset_0_0_0_0.5px_var(--border)]"
        : "-ms-1 first:ms-0 shadow-[0_0_0_1.5px_var(--card),inset_0_0_0_0.5px_var(--border)]",
    )}
    style={app.tile ? { background: app.tile } : undefined}
  >
    {app.icon ? (
      <span
        className="grid place-items-center size-3 text-muted-foreground [&_svg]:block [&_svg]:size-full"
        aria-hidden="true"
      >
        {app.icon}
      </span>
    ) : app.path ? (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={app.path} fill={app.color ?? "currentColor"} />
      </svg>
    ) : (
      <span
        className="text-[9.5px] font-semibold leading-none text-muted-foreground"
        aria-hidden="true"
        style={app.color ? { color: app.color } : undefined}
      >
        {(app.name.trim()[0] ?? "?").toUpperCase()}
      </span>
    )}
  </span>
);

const appsOf = (e: ContextEntry) =>
  Array.isArray(e.apps)
    ? e.apps.filter((a) => a && typeof a.name === "string" && a.name.trim())
    : [];

/** Up to three app tiles, overlapping, and +N for the rest */
const Apps = ({ apps, total }: { apps: ContextApp[]; total?: number }) => {
  const list = apps.slice(0, 3);
  const more = Math.max(0, Math.round(num(total) || apps.length) - list.length);
  return (
    <span className="inline-flex flex-none items-center -ms-[5px]" aria-hidden="true">
      {list.map((a) => (
        <AppTile key={a.name} app={a} />
      ))}
      {more > 0 && (
        <span className="flex-none h-[18px] ms-1 text-[12px] font-medium leading-[18px] tabular-nums text-muted-foreground">
          +{more > 999 ? "999" : more}
        </span>
      )}
    </span>
  );
};

/** How long the fold takes */
const FOLD = 950;
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3));
const ROW = 32;

/* ---------- Component ---------- */

export function ContextCompaction({
  entries: list,
  limit: limitIn,
  threshold: thresholdIn = 0.8,
  compacting = [],
  title = "Context",
  model,
  onCompact,
  rows = 7,
  className,
}: ContextCompactionProps) {
  const label = useId();
  const limit = Math.max(1, num(limitIn));
  const threshold = Math.min(1, Math.max(0, num(thresholdIn) || 0.8));

  // Entries: an id each, once, a known kind
  const entries = (Array.isArray(list) ? list : []).filter(
    (e, i, all) =>
      e &&
      typeof e.id === "string" &&
      e.id &&
      e.kind in KIND &&
      all.findIndex((x) => x?.id === e.id) === i,
  );
  const going = new Set(Array.isArray(compacting) ? compacting : []);

  /* ----- Folding: a summary that appears in place of entries we drew before folds them into itself ----- */
  const prev = useRef(new Map<string, Ghost>());
  const seen = useRef(new Set<string>());
  const folds = useRef(new Map<string, Fold>());
  const saved = useRef(
    new Map<
      string,
      {
        before: number;
        count: number;
        ghosts: Ghost[];
      }
    >(),
  );
  const first = useRef(true);
  for (const e of entries) {
    if (e.kind !== "summary" || seen.current.has(e.id)) continue;
    seen.current.add(e.id);
    const ghosts = (e.replaces ?? [])
      .map((id) => prev.current.get(id))
      .filter((g): g is Ghost => !!g);
    const before = ghosts.reduce((n, g) => n + g.tokens, 0);
    if (ghosts.length) saved.current.set(e.id, { before, count: ghosts.length, ghosts });
    if (ghosts.length && !first.current && !reduced())
      folds.current.set(e.id, { t0: performance.now(), from: before, ghosts });
  }

  const [, setFrame] = useState(0);
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    first.current = false;
    prev.current = new Map(
      entries.map((e) => [e.id, { id: e.id, kind: e.kind, label: e.label, tokens: num(e.tokens) }]),
    );
  });

  // While something folds, draw every frame – how far it is comes from the clock, so it is right however often it renders
  const folding = folds.current.size > 0;
  useEffect(() => {
    if (!folding) return;
    let raf = 0;
    const tick = () => {
      const t = performance.now();
      for (const [id, f] of folds.current) {
        if (t - f.t0 >= FOLD) {
          folds.current.delete(id);
          const s = saved.current.get(id);
          const e = entries.find((x) => x.id === id);
          if (s && e)
            setAnnounce(
              `Compacted ${s.count} ${s.count === 1 ? "entry" : "entries"}, ${fmt(s.before)} to ${fmt(num(e.tokens))} tokens`,
            );
        }
      }
      setFrame((n) => n + 1);
      if (folds.current.size) raf = scheduleMotionFrame(tick);
    };
    raf = scheduleMotionFrame(tick);
    return () => cancelMotionFrame(raf);
  });

  const now = performance.now();
  const progress = (id: string) => {
    const f = folds.current.get(id);
    return f ? ease((now - f.t0) / FOLD) : 1;
  };
  /** What an entry weighs right now – a folding summary shrinks from what it replaced to its own size */
  const shown = (e: ContextEntry) => {
    const f = folds.current.get(e.id);
    return f ? f.from + (num(e.tokens) - f.from) * progress(e.id) : num(e.tokens);
  };

  const used = entries.reduce((n, e) => n + shown(e), 0);
  const share = used / limit;
  const over = share >= threshold;
  const busy = entries.some((e) => going.has(e.id));
  const goingCount = entries.filter((e) => going.has(e.id)).length;

  /* ----- Pointing at a row or a slice lights up the other ----- */
  const [hover, setHover] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [keyed, setKeyed] = useState<string | null>(null);
  const active = hover ?? keyed;
  // A click keeps a row's card open – for touch, and to read it at rest; a click outside or Esc closes it
  const [opened, setOpened] = useState<string | null>(null);
  const rootRef = useRef<HTMLElement>(null);
  const els = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    if (!opened) return;
    const close = (ev: PointerEvent) => {
      if (!els.current.get(opened)?.contains(getEventTarget(ev) as Node)) setOpened(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [opened]);

  const current =
    focusId && entries.some((e) => e.id === focusId)
      ? focusId
      : (entries[entries.length - 1]?.id ?? null);

  const hasCard = (e?: ContextEntry) =>
    !!e && (appsOf(e).length > 0 || (e.kind === "summary" && !folds.current.has(e.id)));

  const onKey = (e: KeyboardEvent<HTMLElement>, i: number) => {
    const go = (j: number) => {
      const next = entries[Math.max(0, Math.min(entries.length - 1, j))];
      if (!next) return;
      setFocusId(next.id);
      els.current.get(next.id)?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(entries.length - 1);
    else if (e.key === "Escape" && (keyed || opened)) {
      setKeyed(null);
      setOpened(null);
    } else if ((e.key === "Enter" || e.key === " ") && hasCard(entries[i]))
      setOpened((o) => (o === entries[i].id ? null : entries[i].id));
    else return;
    e.preventDefault();
  };

  /* ----- The list follows the newest entry, unless you scrolled up to read ----- */
  const listRef = useRef<HTMLUListElement>(null);
  const pinned = useRef(true);
  const lastId = entries[entries.length - 1]?.id;

  const cardId =
    opened ?? (active && hasCard(entries.find((x) => x.id === active)) ? active : null);
  const cardEntry = cardId ? entries.find((x) => x.id === cardId) : undefined;
  const card = cardEntry ? cardId : null;

  useLayoutEffect(() => {
    const el = listRef.current;
    // While a row's card is open the list holds still – new entries still arrive below, it just doesn't follow them
    if (el && pinned.current && !cardId)
      el.scrollTo({
        top: el.scrollHeight,
        behavior: first.current || reduced() ? "auto" : "smooth",
      });
  }, [lastId]);

  // When it starts compacting, the list goes to the top – so the fold happens where you can see it
  useEffect(() => {
    const el = listRef.current;
    if (!busy || !el || cardId) return;
    pinned.current = true;
    el.scrollTo({
      top: 0,
      behavior: reduced() ? "auto" : "smooth",
    });
  }, [busy]);

  const kindOf = (e: ContextEntry) => KIND[e.kind];

  // What leads a row: you the full pixel mark, the agent its own, a file its document, everything else a glyph
  const lead = (kind: ContextEntryKind, text = "") =>
    kind === "user" ? (
      <span className="grid flex-none place-items-center w-4 h-5" data-person="">
        <Mark cells={PERSON} color="var(--foreground)" />
      </span>
    ) : kind === "assistant" ? (
      <span className="grid flex-none place-items-center w-4 h-5">
        <Mark cells={AGENT} />
      </span>
    ) : kind === "file" ? (
      <span className="grid flex-none place-items-center w-4 h-5 [color:var(--cpxc-c)]">
        <DocIcon name={text} />
      </span>
    ) : (
      <span className="grid flex-none place-items-center w-4 h-5 [color:var(--cpxc-c)]">
        <Glyph
          name={
            kind === "system"
              ? "settings"
              : kind === "tools"
                ? "wrench"
                : kind === "summary"
                  ? "layers"
                  : toolGlyph(text)
          }
        />
      </span>
    );

  const cardRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = cardRef.current;
    const row = card ? els.current.get(card) : null;
    const root = rootRef.current;
    if (!el || !row || !root) return;
    const r = row.getBoundingClientRect();
    const o = root.getBoundingClientRect();
    el.style.top = `${r.bottom - o.top + 2}px`;
  });

  const visibleRows = Math.max(1, Math.round(num(rows)) || 7);

  return (
    <section
      ref={rootRef}
      data-slot="context-compaction"
      className={cn(
        "@container relative box-border grid w-full min-w-0 pt-3.5 px-4 pb-1.5 rounded-lg bg-card shadow-card ring-[0.5px] ring-border/70 font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      aria-labelledby={label}
    >
      <header data-slot="compaction-bar" className="flex items-center gap-2 min-w-0 min-h-5 mb-3">
        <span
          data-slot="compaction-title"
          className="flex-[0_1_auto] min-w-0 overflow-hidden font-medium text-foreground whitespace-nowrap text-ellipsis"
          id={label}
          dir="auto"
        >
          {title || "Context"}
        </span>
        {model && (
          <span
            data-slot="compaction-model"
            className="flex-[0_1_auto] min-w-0 max-w-[40%] overflow-hidden h-5 px-1.5 rounded-sm bg-muted text-muted-foreground text-[12px] font-medium leading-5 whitespace-nowrap text-ellipsis"
            dir="auto"
          >
            {model}
          </span>
        )}
        <span className="flex flex-none items-center gap-2 ms-auto">
          {busy ? (
            <span
              data-slot="compaction-badge"
              className="inline-flex items-center gap-[5px] h-5 pr-[7px] pl-[5px] rounded-sm bg-info-soft text-info text-[12px] font-medium leading-5 whitespace-nowrap motion-safe:animate-[fade-in_240ms_ease_both] forced-colors:border forced-colors:border-[CanvasText]"
              data-tone="busy"
              key="busy"
            >
              <Mark cells={AGENT} busy color="var(--info)" />
              Compacting {goingCount}
            </span>
          ) : over ? (
            <span
              data-slot="compaction-badge"
              className="inline-flex items-center gap-[5px] h-5 px-[7px] rounded-sm bg-warning-soft text-warning text-[12px] font-medium leading-5 whitespace-nowrap motion-safe:animate-[fade-in_240ms_ease_both] forced-colors:border forced-colors:border-[CanvasText]"
              data-tone="warn"
              key="warn"
            >
              Near the limit
            </span>
          ) : null}
          <span
            data-slot="compaction-pct"
            className={cn(
              "min-w-[34px] text-[12px] font-medium leading-4 text-end tabular-nums transition-colors duration-200 motion-reduce:transition-none",
              over ? "text-warning" : "text-foreground",
            )}
            data-over={over ? "" : undefined}
          >
            {Math.min(999, Math.round(share * 100))}%
          </span>
        </span>
      </header>

      <div
        data-slot="compaction-meter"
        className="relative py-1"
        role="meter"
        aria-label="Context used"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.round(Math.min(used, limit))}
        aria-valuetext={`${fmt(used)} of ${fmt(limit)} tokens`}
      >
        <div
          data-slot="compaction-track"
          className="flex gap-px h-2 overflow-hidden rounded-[3px] bg-foreground/[0.04] dark:bg-foreground/[0.06] forced-colors:border forced-colors:border-[CanvasText]"
          onMouseLeave={() => setHover(null)}
        >
          {entries.map((e) => {
            const isGoing = going.has(e.id);
            const isFold = folds.current.has(e.id);
            const isDim = !!active && active !== e.id;
            const isOn = active === e.id;
            return (
              <span
                key={e.id}
                data-slot="compaction-slice"
                className={cn(
                  "relative flex-none min-w-0 overflow-hidden [background:var(--cpxc-c)] transition-[opacity,filter] duration-200 motion-reduce:transition-none",
                  !isFold &&
                    "motion-safe:animate-[clip-reveal_700ms_cubic-bezier(0.32,0.72,0.24,1)_both]",
                  isOn && "saturate-[1.15] brightness-95",
                  isDim && "opacity-35",
                  isGoing &&
                    "after:content-[''] after:absolute after:inset-0 after:[background:linear-gradient(100deg,transparent_20%,rgba(255,255,255,0.7)_50%,transparent_80%)_-100%_0/60%_100%_no-repeat] dark:after:[background-image:linear-gradient(100deg,transparent_20%,rgba(255,255,255,0.14)_50%,transparent_80%)] after:motion-safe:animate-[shimmer-sweep_1.3s_ease-in-out_infinite] motion-reduce:after:hidden",
                )}
                data-going={isGoing ? "" : undefined}
                data-fold={isFold ? "" : undefined}
                data-dim={isDim ? "" : undefined}
                data-on={isOn ? "" : undefined}
                onMouseEnter={() => setHover(e.id)}
                style={
                  {
                    "--cpxc-c": kindOf(e).color,
                    width: `${Math.min(100, (shown(e) / limit) * 100)}%`,
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
        <span
          data-slot="compaction-threshold"
          className="absolute top-0 bottom-0 w-0 -ml-[0.5px] border-l border-dashed border-warning opacity-80 pointer-events-none"
          style={{ left: `${threshold * 100}%` }}
          aria-hidden="true"
        />
      </div>

      <div
        data-slot="compaction-meta"
        className="flex justify-between gap-3 min-w-0 mt-1 mb-2.5 text-[12px] leading-4 tabular-nums whitespace-nowrap text-muted-foreground"
      >
        <span>
          <b className="font-medium text-foreground">{fmt(used)}</b> of {fmt(limit)}
        </span>
        <span className="min-w-0 overflow-hidden text-ellipsis">
          {used >= limit
            ? "Full"
            : `${fmt(limit - used)} left · compacts at ${fmt(limit * threshold)}`}
        </span>
      </div>

      <ul
        ref={listRef}
        data-slot="compaction-list"
        className="relative overflow-y-auto -mx-2 m-0 p-0 list-none overscroll-contain [scrollbar-width:thin]"
        style={{ height: visibleRows * ROW }}
        aria-label="Entries in the context"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (busy || folding) return;
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < ROW;
        }}
        onMouseLeave={() => setHover(null)}
      >
        {entries.length === 0 && (
          <li className="grid place-items-center h-full text-[13px] text-muted-foreground">
            Nothing in the context yet
          </li>
        )}
        {entries.map((e, i) => {
          const fold = folds.current.get(e.id);
          const p = progress(e.id);
          const s =
            e.kind === "summary"
              ? {
                  before: num(e.before) || saved.current.get(e.id)?.before || 0,
                  count: num(e.count) || saved.current.get(e.id)?.count || e.replaces?.length || 0,
                }
              : null;
          const text = (e.label ?? "").trim() || kindOf(e).name;
          const isGoing = going.has(e.id);
          const isOn = active === e.id;
          const clickable = hasCard(e);
          return (
            <li
              key={e.id}
              data-slot="compaction-row"
              ref={(el) => {
                if (el) els.current.set(e.id, el);
                else els.current.delete(e.id);
              }}
              className={cn(
                "relative block rounded-sm outline-none transition-colors duration-[160ms] motion-reduce:transition-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                clickable ? "cursor-pointer" : "cursor-default",
                isOn && "bg-muted/70",
                !fold &&
                  "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[320ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] fill-mode-both",
                isGoing &&
                  "after:content-[''] after:absolute after:inset-0 after:rounded-[inherit] after:pointer-events-none after:[background:linear-gradient(100deg,transparent_25%,color-mix(in_srgb,var(--info)_10%,transparent)_50%,transparent_75%)_-100%_0/60%_100%_no-repeat] after:motion-safe:animate-[shimmer-sweep_1.3s_ease-in-out_infinite] motion-reduce:after:hidden",
              )}
              data-kind={e.kind}
              data-going={isGoing ? "" : undefined}
              data-on={isOn ? "" : undefined}
              data-fold={fold ? "" : undefined}
              tabIndex={e.id === current ? 0 : -1}
              aria-label={`${kindOf(e).name}, ${text}, ${fmt(num(e.tokens))} tokens${s && s.before ? `, was ${fmt(s.before)}` : ""}${isGoing ? ", being compacted" : ""}`}
              style={{ "--cpxc-c": kindOf(e).color } as CSSProperties}
              onMouseEnter={() => setHover(e.id)}
              onFocus={(ev) => {
                setFocusId(e.id);
                if (ev.currentTarget.matches(":focus-visible")) setKeyed(e.id);
              }}
              onBlur={() => setKeyed(null)}
              onKeyDown={(ev) => onKey(ev, i)}
              onClick={() => clickable && setOpened((o) => (o === e.id ? null : e.id))}
              data-card={clickable ? "" : undefined}
              aria-expanded={clickable ? cardId === e.id : undefined}
            >
              <span
                className={cn(
                  "isolate flex items-center gap-2 h-8 px-2 min-w-0",
                  fold && "relative z-1 rounded-[inherit] bg-card",
                )}
              >
                {lead(e.kind, text)}
                <span
                  className={cn(
                    "flex-[0_1_auto] min-w-[min(64px,30%)] overflow-hidden whitespace-nowrap text-ellipsis transition-colors duration-200 motion-reduce:transition-none",
                    isGoing
                      ? "text-muted-foreground"
                      : e.kind === "system" || e.kind === "tools"
                        ? "text-muted-foreground"
                        : "text-foreground",
                    e.kind === "summary" && "font-medium",
                  )}
                  dir="auto"
                  title={clickable ? undefined : text}
                >
                  {text}
                </span>
                {appsOf(e).length > 0 && <Apps apps={appsOf(e)} total={e.total} />}
                {s && s.before > 0 && (
                  <span className="flex-none text-[12px] leading-4 tabular-nums whitespace-nowrap text-muted-foreground @max-[420px]:hidden">
                    {s.count} {s.count === 1 ? "entry" : "entries"} ·{" "}
                    <s className="decoration-muted-foreground/50">{fmt(s.before)}</s>
                  </span>
                )}
                <span className="flex-none min-w-10 ms-auto text-[12px] leading-4 text-end tabular-nums text-muted-foreground">
                  {fmt(e.kind === "summary" ? shown(e) : num(e.tokens))}
                </span>
              </span>

              {fold && (
                <span
                  className="relative z-0 block"
                  style={{ height: fold.ghosts.length * ROW * (1 - p) }}
                  aria-hidden="true"
                >
                  {fold.ghosts.map((g, gi) => (
                    <span
                      key={g.id}
                      className="relative flex items-center gap-2 h-8 px-2 min-w-0 will-change-[transform,opacity]"
                      style={
                        {
                          "--cpxc-c": KIND[g.kind].color,
                          opacity: Math.max(0, 1 - p * 1.3),
                          transform: `translateY(${-(gi + 1) * ROW * p}px)`,
                        } as CSSProperties
                      }
                    >
                      {lead(g.kind, g.label)}
                      <span
                        className="flex-[0_1_auto] min-w-[min(64px,30%)] overflow-hidden whitespace-nowrap text-ellipsis text-muted-foreground"
                        dir="auto"
                      >
                        {g.label || KIND[g.kind].name}
                      </span>
                      <span className="flex-none min-w-10 ms-auto text-[12px] leading-4 text-end tabular-nums text-muted-foreground">
                        {fmt(g.tokens)}
                      </span>
                    </span>
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {onCompact && (
        <footer
          data-slot="compaction-foot"
          className="flex items-center gap-3 min-w-0 mt-1.5 pt-2 pb-1 border-t border-border/70 @max-[420px]:justify-end"
        >
          <span
            data-slot="compaction-legend"
            className="flex flex-1 flex-wrap gap-x-3 gap-y-1 min-w-0 text-[12px] leading-4 text-muted-foreground @max-[420px]:hidden"
            aria-hidden="true"
          >
            {(["user", "assistant", "tool", "file", "summary"] as const).map((k) => (
              <span
                key={k}
                className="inline-flex items-center gap-0.5 whitespace-nowrap"
                style={{ "--cpxc-c": KIND[k].color } as CSSProperties}
              >
                <span className="flex-none size-2 mx-[3px] rounded-[2px] [background:var(--cpxc-c)]" />
                {k === "assistant"
                  ? "Agent"
                  : k === "tool"
                    ? "Tools"
                    : k === "file"
                      ? "Files"
                      : KIND[k].name}
              </span>
            ))}
          </span>
          <ControlButton
            type="button"
            data-slot="compaction-btn"
            className="flex-none h-7 [@media(pointer:coarse)]:h-9 px-2.5 border-0 rounded-sm bg-card shadow-xs ring-[0.5px] ring-border text-foreground text-[13px] font-medium cursor-pointer transition-[background-color,opacity] duration-[160ms] motion-reduce:transition-none hover:bg-muted disabled:opacity-45 disabled:cursor-default forced-colors:border forced-colors:border-[ButtonText]"
            onClick={onCompact}
            disabled={busy}
          >
            Compact now
          </ControlButton>
        </footer>
      )}

      {card && cardEntry && (
        <div
          ref={cardRef}
          data-slot="compaction-card"
          className="absolute top-0 left-2 z-5 grid gap-1.5 w-[min(300px,calc(100%-16px))] pt-2.5 px-3 pb-[11px] rounded-lg bg-popover shadow-float ring-[0.5px] ring-border pointer-events-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:duration-[160ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
          role="tooltip"
          key={card}
          style={{ "--cpxc-c": kindOf(cardEntry).color } as CSSProperties}
        >
          {cardEntry.kind === "summary"
            ? (() => {
                const sv = saved.current.get(cardEntry.id);
                const before = num(cardEntry.before) || sv?.before || 0;
                const count = num(cardEntry.count) || sv?.count || cardEntry.replaces?.length || 0;
                const items = sv?.ghosts ?? [];
                return (
                  <>
                    <span className="flex items-baseline gap-2 min-w-0">
                      <span
                        className="flex-1 min-w-0 overflow-hidden text-[13px] font-medium leading-5 text-foreground whitespace-nowrap text-ellipsis"
                        dir="auto"
                      >
                        {count
                          ? `${count} ${count === 1 ? "entry" : "entries"} in one summary`
                          : "Summary"}
                      </span>
                      {before > 0 && (
                        <span className="flex-none text-[12px] leading-4 tabular-nums text-muted-foreground">
                          {fmt(before)} → {fmt(num(cardEntry.tokens))}
                        </span>
                      )}
                    </span>
                    {items.length > 0 && (
                      <ul className="grid gap-0.5 m-0 p-0 list-none">
                        {items.slice(0, 8).map((g) => (
                          <li
                            key={g.id}
                            className="flex items-center gap-[7px] min-w-0 h-[22px] text-[12px] leading-4 text-muted-foreground"
                            style={{ "--cpxc-c": KIND[g.kind].color } as CSSProperties}
                          >
                            {lead(g.kind, g.label)}
                            <span
                              className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                              dir="auto"
                            >
                              {g.label || KIND[g.kind].name}
                            </span>
                            <span className="flex-none tabular-nums text-muted-foreground">
                              {fmt(g.tokens)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {items.length > 8 && (
                      <span className="text-[12px] leading-4 text-muted-foreground">
                        and {items.length - 8} more
                      </span>
                    )}
                  </>
                );
              })()
            : (() => {
                const apps = appsOf(cardEntry);
                const all = Math.max(apps.length, Math.round(num(cardEntry.total)) || 0);
                return (
                  <>
                    <span className="flex items-baseline gap-2 min-w-0">
                      <span
                        className="flex-1 min-w-0 overflow-hidden text-[13px] font-medium leading-5 text-foreground whitespace-nowrap text-ellipsis"
                        dir="auto"
                      >
                        {(cardEntry.label ?? "").trim() || kindOf(cardEntry).name}
                      </span>
                      <span className="flex-none text-[12px] leading-4 tabular-nums text-muted-foreground">
                        {fmt(num(cardEntry.tokens))} tokens
                      </span>
                    </span>
                    <ul className="grid grid-cols-2 gap-x-2.5 gap-y-1.5 m-0 p-0 list-none">
                      {apps.slice(0, 24).map((a) => (
                        <li
                          key={a.name}
                          className="flex items-center gap-[7px] min-w-0 h-[22px] text-[12px] leading-4 text-muted-foreground"
                        >
                          <AppTile app={a} inCard />
                          <span
                            className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                            dir="auto"
                          >
                            {a.name}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {all > Math.min(apps.length, 24) && (
                      <span className="text-[12px] leading-4 text-muted-foreground">
                        and {all - Math.min(apps.length, 24)} more
                      </span>
                    )}
                  </>
                );
              })()}
        </div>
      )}

      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </section>
  );
}
