"use client";

import { formatCount as num } from "../internal/values";
import { Input as BaseInput } from "@base-ui/react/input";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/*
 * Agent Finder – agents and their subagents in a macOS Finder window.
 *   · every agent is a blue Mac folder with its own pixel mark stamped on the front; double-click it (or press Enter)
 *     and it opens to show its subagents and the documents its tool calls left – back, forward and the path bar take
 *     you out again
 *   · a tool call is a Mac document with the tool's logo on it; Space or a double-click opens Quick Look with what the
 *     tool was sent and what came back
 *   · icons or a list, switched in the toolbar like Finder: the list has disclosure triangles to open folders in place
 *   · in the icon view icons are dragged anywhere and stay there, like Finder's; a right-click opens a menu for the
 *     agent or the document
 *   · Finder tags show the status – running blue, waiting orange, failed red, done green; the search field filters the
 *     folder you're in
 *   · a running agent's mark twinkles and a thin progress bar runs under its folder, like a folder coming down from iCloud
 *   · the selection shows in a preview on the right – on a phone Get Info opens it as a sheet
 */

export type FinderStatus = "running" | "waiting" | "failed" | "done" | "idle";

export type FinderAgent = {
  id: string;
  name: string;
  status?: FinderStatus;
  /** The model it runs on, and its maker's logo */
  model?: string;
  logo?: ReactNode;
  /** What it was asked to do */
  task?: string;
  tokens?: number;
  /** Dollars */
  cost?: number;
  /** When it last did something – shown as given, "Today, 14:32" or "2 min ago" */
  updated?: string;
  /** How far a running agent is, 0–1 – a thin bar under its folder; without it the bar shimmers */
  progress?: number;
  /** Its subagents – the folder's contents */
  children?: FinderAgent[];
  /** What its tool calls left behind – documents in the folder, after the subfolders */
  files?: FinderFile[];
};

/** A tool call's record, shown as a Mac document with the tool's logo on it */
export type FinderFile = {
  id: string;
  /** With its extension – "search_code.json", "Billing spec.pdf" */
  name: string;
  /** The label at the foot of the page – by default the name's extension, "PDF", "JSON", "LOG" */
  type?: string;
  /** The app or tool behind the call – a logo or a small icon on the page */
  logo?: ReactNode;
  /** The call itself, "github.search_code" */
  tool?: string;
  /** What it asked for or found – shown under the name in the preview */
  detail?: string;
  /** Shown as given, "18 KB" */
  size?: string;
  /** How long the call took, "1.2 s" */
  duration?: string;
  /** When it was called, shown as given */
  updated?: string;
  /** The call failed – a red tag */
  failed?: boolean;
  /** What the tool was sent and what came back – shown in Quick Look (Space or a double-click) */
  request?: string;
  response?: string;
};

/** Where an icon sits in its folder, in pixels from the top left */
export type FinderPoint = {
  x: number;
  y: number;
};

/** What the right-click menu offers */
export type FinderAction =
  | "open"
  | "info"
  | "quick-look"
  | "pause"
  | "start"
  | "restart"
  | "duplicate"
  | "copy-id"
  | "retry"
  | "copy-request"
  | "copy-response"
  | "remove";

export type RunArtifactBrowserProps = {
  agents: FinderAgent[];
  /** The top folder's name */
  title?: string;
  /** A line under the title in the top folder – when the run started, how long it took */
  subtitle?: string;
  /** Icons or a list – by default icons */
  defaultView?: "icons" | "list";
  /** An agent opened with a double-click or Enter */
  onOpen?: (agent: FinderAgent) => void;
  /** A document opened with a double-click or Enter – with the agent whose folder it's in */
  onOpenFile?: (file: FinderFile, agent: FinderAgent) => void;
  /** The selection changed – an agent, or a document and the agent it belongs to */
  onSelect?: (agent: FinderAgent | null, file?: FinderFile) => void;
  /** Something picked in the right-click menu – with the agent, and the document when it was one */
  onAction?: (action: FinderAction, agent: FinderAgent, file?: FinderFile) => void;
  /** Icons moved in a folder – by dragging or ⌥ and the arrows: where every icon in it now sits, and the folder (null at the top) */
  onArrange?: (positions: Record<string, FinderPoint>, folder: FinderAgent | null) => void;
  className?: string;
};

/* ---------- Helpers ---------- */

/** Every agent with its path from the top – to find an agent by id and open it where it sits */
type Flat = {
  a: FinderAgent;
  path: FinderAgent[];
};

/** One thing in a folder – a subagent's folder or a document */
type Entry = {
  id: string;
  name: string;
  agent?: FinderAgent;
  file?: FinderFile;
  owner?: FinderAgent;
};

type MenuItem =
  | {
      id: FinderAction;
      label: string;
      icon: ReactNode;
      keys?: string;
      danger?: boolean;
    }
  | "sep";

type Place = {
  kind: "folder";
  path: string[];
};

const STATUS: Record<FinderStatus, string> = {
  running: "Running",
  waiting: "Waiting",
  failed: "Failed",
  done: "Done",
  idle: "Idle",
};

const money = (n: number) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: n > 0 && n < 1 ? 3 : 2,
    maximumFractionDigits: n > 0 && n < 1 ? 3 : 2,
  }).format(Math.max(0, n));
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const flatten = (list: FinderAgent[], path: FinderAgent[] = []): Flat[] =>
  list.flatMap((a) => [{ a, path }, ...flatten(a.children ?? [], [...path, a])]);

/** A name to show – an empty one becomes "Untitled" instead of a blank label */
const nameOf = (a: FinderAgent) => a.name?.trim() || "Untitled agent";
const fileName = (f: FinderFile) => f.name?.trim() || "Untitled document";

/** Big counts shortened for the list's narrow column – 2.4B, 12.3M; the preview shows them in full */
const short = (n: number) =>
  Math.abs(n) >= 1e6
    ? new Intl.NumberFormat("en", {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(Math.max(0, n))
    : num(n);

/** A folder's contents: its subagents first, then its documents, like Finder sorting folders on top */
const entriesOf = (a: FinderAgent): Entry[] => [
  ...(a.children ?? []).map((c) => ({
    id: c.id,
    name: nameOf(c),
    agent: c,
  })),
  ...(a.files ?? []).map((f) => ({
    id: `${a.id}/${f.id}`,
    name: fileName(f),
    file: f,
    owner: a,
  })),
];

const sizeOf = (a: FinderAgent) => (a.children?.length ?? 0) + (a.files?.length ?? 0);
const contents = (a: FinderAgent) =>
  [
    a.children?.length || !a.files?.length
      ? count(a.children?.length ?? 0, "subagent", "subagents")
      : "",
    a.files?.length ? count(a.files.length, "document", "documents") : "",
  ]
    .filter(Boolean)
    .join(", ");

const matches = (e: Entry, q: string) =>
  e.agent
    ? [e.agent.name, e.agent.model, e.agent.task].some((t) => t?.toLowerCase().includes(q))
    : [e.file!.name, e.file!.tool, e.file!.detail].some((t) => t?.toLowerCase().includes(q));

/** Failed tool calls anywhere inside an agent's folder – counted in its preview */
const failedIn = (a: FinderAgent): number =>
  (a.files?.filter((f) => f.failed).length ?? 0) +
  (a.children ?? []).reduce((n, c) => n + failedIn(c), 0);

/** What a folder holds all the way down – for the preview when nothing is selected */
const totals = (list: FinderAgent[]) => {
  const t = {
    agents: 0,
    calls: 0,
    failed: 0,
    tokens: 0,
    cost: 0,
  };
  const walk = (l: FinderAgent[]) =>
    l.forEach((a) => {
      t.agents++;
      t.calls += a.files?.length ?? 0;
      t.failed += a.files?.filter((f) => f.failed).length ?? 0;
      if (a.tokens !== undefined && Number.isFinite(a.tokens)) t.tokens += Math.max(0, a.tokens);
      if (a.cost !== undefined && Number.isFinite(a.cost)) t.cost += Math.max(0, a.cost);
      walk(a.children ?? []);
    });
  walk(list);
  return t;
};

/** A document's label and kind, from its type or its name's extension */
const KIND: Record<string, string> = {
  PDF: "PDF document",
  JSON: "JSON file",
  LOG: "Log file",
  MD: "Markdown document",
  CSV: "CSV file",
  TXT: "Plain text",
  HTML: "HTML document",
  PNG: "PNG image",
  DIFF: "Diff",
  YAML: "YAML file",
};
const ext = (f: FinderFile) =>
  (f.type ?? /\.([^.\s]+)$/.exec(f.name)?.[1] ?? "").toUpperCase().slice(0, 5);
const kindOf = (f: FinderFile) => {
  const t = ext(f);
  return KIND[t] ?? (t ? `${t} file` : "Document");
};

const same = (a: Place, b: Place) => a.path.join("/") === b.path.join("/");

const LIST_GRID =
  "grid items-center min-w-0 grid-cols-[minmax(170px,2.4fr)_minmax(86px,0.9fr)_minmax(130px,1.4fr)_minmax(80px,0.8fr)] @max-[520px]:grid-cols-[minmax(140px,2.4fr)_minmax(80px,0.9fr)_minmax(72px,0.8fr)] @max-[340px]:grid-cols-[minmax(0,1fr)_minmax(70px,auto)]";

const INFO_ROW =
  "flex items-center justify-between gap-2.5 min-h-[26px] min-w-0 [box-shadow:inset_0_-0.5px_0_var(--border)] text-[12px]";
const INFO_DT = "flex-none text-muted-foreground";
const INFO_DD =
  "inline-flex flex-[0_1_auto] items-center justify-end gap-[5px] min-w-0 m-0 text-end [overflow-wrap:anywhere] text-foreground tabular-nums";

const TOOL_BTN =
  "grid place-items-center w-7 h-7 [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:h-9 p-0 border-0 rounded-sm bg-transparent text-muted-foreground cursor-default hover:not-disabled:bg-muted hover:not-disabled:text-foreground disabled:text-muted-foreground/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [-webkit-tap-highlight-color:transparent]";

/* ---------- The folder: macOS's blue folder with the agent's mark stamped on the front ---------- */

function Folder({ id, size, busy }: { id: string; size: number; busy?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const cells = pixelPattern(id);
  const small = size < 32;
  return (
    <span
      data-slot="agent-finder-folder"
      className={cn(
        "relative inline-grid flex-none",
        !small && "[filter:drop-shadow(0_1px_1px_rgba(0,0,0,0.12))]",
      )}
      style={{
        width: size,
        height: size,
      }}
      data-small={small ? "" : undefined}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" width={size} height={size} className="block flex-none">
        <defs>
          <linearGradient
            id={`${uid}-f`}
            x1="0"
            y1="18"
            x2="0"
            y2="56"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="var(--af-folder-top)" />
            <stop offset="1" stopColor="var(--af-folder-bottom)" />
          </linearGradient>
        </defs>
        <path
          d="M6 13.5C6 11.6 7.6 10 9.5 10h14.2c1 0 1.9.4 2.6 1.1l2.6 2.7c.7.7 1.6 1.1 2.6 1.1H54.5c1.9 0 3.5 1.6 3.5 3.5V50c0 1.9-1.6 3.5-3.5 3.5h-45C7.6 53.5 6 51.9 6 50V13.5Z"
          fill="var(--af-folder-back)"
        />
        <path
          d="M5 21.8c0-1.9 1.6-3.5 3.5-3.5h47c1.9 0 3.5 1.6 3.5 3.5v28.7c0 1.9-1.6 3.5-3.5 3.5h-47C6.6 54 5 52.4 5 50.5V21.8Z"
          fill={`url(#${uid}-f)`}
        />
        <path d="M8.5 18.8h47" stroke="var(--af-folder-edge)" strokeWidth="1" opacity="0.7" />
        {small ? null : (
          <g data-busy={busy ? "" : undefined}>
            {cells.map((on, i) =>
              on ? (
                <g
                  key={i}
                  className={cn(
                    "transition-opacity duration-[240ms] ease-in-out motion-reduce:transition-none",
                    busy && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
                  )}
                  style={{
                    animationDelay: `${WAVE[i]}ms`,
                  }}
                >
                  <rect
                    x={24.5 + (i % 3) * 5.5}
                    y={27.5 + Math.floor(i / 3) * 5.5 + 0.6}
                    width="4"
                    height="4"
                    rx="1"
                    fill="var(--af-stamp-light)"
                  />
                  <rect
                    x={24.5 + (i % 3) * 5.5}
                    y={27.5 + Math.floor(i / 3) * 5.5}
                    width="4"
                    height="4"
                    rx="1"
                    fill="var(--af-stamp)"
                  />
                </g>
              ) : null,
            )}
          </g>
        )}
      </svg>
    </span>
  );
}

/* ---------- A document: macOS's document icon, redrawn from the system's own at 512px ---------- */

function Doc({ file, size }: { file: FinderFile; size: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const small = size < 32;
  const t = ext(file);
  return (
    <span
      data-slot="agent-finder-doc"
      className="relative inline-grid flex-none"
      style={
        {
          width: size,
          height: size,
          "--af-s": size,
        } as CSSProperties
      }
      data-small={small ? "" : undefined}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" width={size} height={size} className="block flex-none">
        <defs>
          <linearGradient
            id={`${uid}-p`}
            x1="0"
            y1="4.6"
            x2="0"
            y2="59.4"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="var(--af-page-top)" />
            <stop offset="0.35" stopColor="var(--af-page)" />
          </linearGradient>
          <linearGradient
            id={`${uid}-c`}
            x1="40"
            y1="9"
            x2="47"
            y2="17"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.6" stopColor="#f6f6f6" />
            <stop offset="1" stopColor="#e4e4e4" />
          </linearGradient>
          <filter id={`${uid}-s`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy={small ? 0.8 : 0.5}
              stdDeviation={small ? 0.8 : 0.55}
              floodColor="#000000"
              floodOpacity="0.28"
            />
          </filter>
          <filter id={`${uid}-f`} x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow
              dx="-0.5"
              dy="0.7"
              stdDeviation="0.9"
              floodColor="#000000"
              floodOpacity="0.2"
            />
          </filter>
        </defs>
        <path
          d="M13.4 4.6H37.1c.5 0 1 .2 1.3.5L51.9 18.6c.4.4.6.9.6 1.4V57.5a1.9 1.9 0 0 1-1.9 1.9H13.4a1.9 1.9 0 0 1-1.9-1.9V6.5a1.9 1.9 0 0 1 1.9-1.9Z"
          fill={`url(#${uid}-p)`}
          filter={`url(#${uid}-s)`}
        />
        <path
          d="M37.9 4.9 52.2 19.2H43.3c-2.7 0-4.8-2.1-4.8-4.8Z"
          fill={`url(#${uid}-c)`}
          filter={`url(#${uid}-f)`}
        />
      </svg>
      {!small && file.logo ? (
        <span className="absolute top-[49%] left-1/2 grid place-items-center -translate-x-1/2 -translate-y-1/2 w-[calc(var(--af-s)*0.28px)] h-[calc(var(--af-s)*0.28px)] text-[#1d1d1f] [&>svg]:w-full [&>svg]:h-full [&>img]:w-full [&>img]:h-full">
          {file.logo}
        </span>
      ) : null}
      {!small && t ? (
        <b className="absolute left-1/2 bottom-[calc(var(--af-s)*0.132px)] -translate-x-1/2 font-normal text-[calc(var(--af-s)*0.112px)] leading-[0.75] tracking-normal whitespace-nowrap text-(--af-page-ink)">
          {t}
        </b>
      ) : null}
    </span>
  );
}

/* A running agent's progress: a thin bar, like a folder coming down from iCloud – without a number it shimmers */
function Progress({
  value,
  inverted,
  className,
}: {
  value?: number;
  inverted?: boolean;
  className?: string;
}) {
  const known = value !== undefined && Number.isFinite(value);
  return (
    <span
      data-slot="agent-finder-progress"
      className={cn(
        "relative block w-[52px] h-1 overflow-hidden rounded-[2px]",
        inverted ? "bg-info-foreground/35" : "bg-foreground/10 dark:bg-foreground/15",
        className,
      )}
      role="progressbar"
      aria-label="Progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={known ? Math.round(Math.max(0, Math.min(1, value!)) * 100) : undefined}
      data-spin={known ? undefined : ""}
    >
      <i
        className={cn(
          "absolute inset-y-0 left-0 rounded-[inherit]",
          known
            ? cn(
                inverted ? "bg-info-foreground" : "bg-info",
                "transition-[width] duration-[600ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
              )
            : cn(
                "w-full [background:linear-gradient(90deg,transparent_0%,var(--af-prog)_20%,var(--af-prog)_80%,transparent_100%)_0_0/45%_100%_no-repeat] motion-safe:animate-[shimmer-sweep_1.4s_ease-in-out_infinite]",
                inverted ? "[--af-prog:var(--info-foreground)]" : "[--af-prog:var(--info)]",
              ),
        )}
        style={
          known
            ? {
                width: `${Math.max(4, Math.min(100, value! * 100))}%`,
              }
            : undefined
        }
      />
    </span>
  );
}

const TAG_COLOR: Record<Exclude<FinderStatus, "idle">, string> = {
  running: "bg-info",
  waiting: "bg-warning",
  failed: "bg-destructive",
  done: "bg-success",
};

const Tag = ({
  status,
  selected,
  className,
}: {
  status?: FinderStatus;
  selected?: boolean;
  className?: string;
}) =>
  status && status !== "idle" ? (
    <i
      data-slot="agent-finder-tag"
      className={cn(
        "inline-block flex-none w-1.5 h-1.5 rounded-full",
        TAG_COLOR[status],
        selected && "shadow-[0_0_0_1px_var(--info-foreground)]",
        className,
      )}
      data-status={status}
      aria-hidden="true"
    />
  ) : null;

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 16px */
const ChevronLeft = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none [&:dir(rtl)]:scale-x-[-1]"
    aria-hidden="true"
  >
    <path
      d="M15 6l-6 6 6 6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ChevronRight = ({ className }: { className?: string }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className={cn("block flex-none [&:dir(rtl)]:scale-x-[-1]", className)}
    aria-hidden="true"
  >
    <path
      d="M9 6l6 6-6 6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const GridIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.8" />
    <rect
      x="13.5"
      y="4"
      width="6.5"
      height="6.5"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <rect
      x="4"
      y="13.5"
      width="6.5"
      height="6.5"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <rect
      x="13.5"
      y="13.5"
      width="6.5"
      height="6.5"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.8"
    />
  </svg>
);

const ListIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <path
      d="M9 6h11M9 12h11M9 18h11"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="4.5" cy="6" r="1.2" fill="currentColor" />
    <circle cx="4.5" cy="12" r="1.2" fill="currentColor" />
    <circle cx="4.5" cy="18" r="1.2" fill="currentColor" />
  </svg>
);

const SearchIcon = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
    <path d="M16 16l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const CloseIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const Disclosure = ({ open }: { open: boolean }) => (
  <svg
    className="block flex-none transition-transform duration-150 ease-[cubic-bezier(0.32,0.72,0.24,1)] [&:dir(rtl)]:rotate-180 data-[open]:rotate-90 [&:dir(rtl)]:data-[open]:rotate-90 motion-reduce:transition-none"
    data-open={open ? "" : undefined}
    width="10"
    height="10"
    viewBox="0 0 10 10"
    aria-hidden="true"
  >
    <path
      d="M3.5 2l3 3-3 3"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* Menu icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 16px */
const MenuSvg = ({ children }: { children: ReactNode }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const FolderOpenIcon = () => (
  <MenuSvg>
    <path d="M3.5 18V6.5a2 2 0 0 1 2-2h3.4l2 2h6.6a2 2 0 0 1 2 2V10" />
    <path d="M3.5 18l2.4-6.2a2 2 0 0 1 1.9-1.3h12.4a1.2 1.2 0 0 1 1.1 1.6l-2.1 5.6a2 2 0 0 1-1.9 1.3H5.4A1.9 1.9 0 0 1 3.5 18Z" />
  </MenuSvg>
);

const InfoIcon = () => (
  <MenuSvg>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5M12 8h.01" />
  </MenuSvg>
);

const EyeIcon = () => (
  <MenuSvg>
    <path d="M2.8 12.6a1.6 1.6 0 0 1 0-1.2C4.3 7.9 7.9 5.5 12 5.5s7.7 2.4 9.2 5.9a1.6 1.6 0 0 1 0 1.2c-1.5 3.5-5.1 5.9-9.2 5.9s-7.7-2.4-9.2-5.9Z" />
    <circle cx="12" cy="12" r="3" />
  </MenuSvg>
);

const PauseIcon = () => (
  <MenuSvg>
    <rect x="6" y="5" width="4" height="14" rx="1.2" />
    <rect x="14" y="5" width="4" height="14" rx="1.2" />
  </MenuSvg>
);

const PlayIcon = () => (
  <MenuSvg>
    <path d="M7.5 5.6v12.8a1 1 0 0 0 1.5.9l10.2-6.4a1 1 0 0 0 0-1.8L9 4.7a1 1 0 0 0-1.5.9Z" />
  </MenuSvg>
);

const RetryIcon = () => (
  <MenuSvg>
    <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
    <path d="M19.5 4.5v4h-4" />
  </MenuSvg>
);

const DuplicateIcon = () => (
  <MenuSvg>
    <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
    <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
  </MenuSvg>
);

const CopyIcon = () => (
  <MenuSvg>
    <rect x="8" y="3.5" width="12" height="13" rx="2.5" />
    <path d="M16 16.5v1.5a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 4 18V9.5A2.5 2.5 0 0 1 6.5 7H8" />
  </MenuSvg>
);

const LinkIcon = () => (
  <MenuSvg>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </MenuSvg>
);

const TrashIcon = () => (
  <MenuSvg>
    <path d="M4.5 6.5h15M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5" />
    <path d="M6.5 6.5l.8 12.1a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12.1" />
  </MenuSvg>
);

/* ---------- The window ---------- */

export function RunArtifactBrowser({
  agents,
  title = "Agents",
  subtitle,
  defaultView = "icons",
  onOpen,
  onOpenFile,
  onSelect,
  onAction,
  onArrange,
  className,
}: RunArtifactBrowserProps) {
  const root = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const wide = w === 0 || w >= 800;
  const all = useMemo(() => flatten(agents), [agents]);
  const byId = useMemo(() => new Map(all.map((f) => [f.a.id, f])), [all]);

  // Where you are – a folder (its path of ids) – with Finder's back and forward
  const [history, setHistory] = useState<{
    list: Place[];
    at: number;
  }>({
    list: [{ kind: "folder", path: [] }],
    at: 0,
  });
  const place = history.list[history.at];
  const go = useCallback((p: Place) => {
    setHistory((h) =>
      same(h.list[h.at], p)
        ? h
        : {
            list: [...h.list.slice(0, h.at + 1), p],
            at: h.at + 1,
          },
    );
    setQuery("");
  }, []);
  const back = () =>
    setHistory((h) => ({
      ...h,
      at: Math.max(0, h.at - 1),
    }));
  const forward = () =>
    setHistory((h) => ({
      ...h,
      at: Math.min(h.list.length - 1, h.at + 1),
    }));

  // The folder's path, ids that no longer exist dropped
  const path = place.path.map((id) => byId.get(id)?.a).filter((a): a is FinderAgent => !!a);
  const here = path[path.length - 1];
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"icons" | "list">(defaultView);
  const orderKey = place.path.join("/");
  const items = useMemo(() => {
    const list: Entry[] = here
      ? entriesOf(here)
      : agents.map((a) => ({
          id: a.id,
          name: nameOf(a),
          agent: a,
        }));
    const q = query.trim().toLowerCase();
    return q ? list.filter((e) => matches(e, q)) : list;
  }, [here, agents, query]);

  // ----- Icon view: every icon sits where it was put, like Finder's – what was never moved fills the next free place -----
  const grid = useRef<HTMLDivElement>(null);
  const [gw, setGw] = useState(0);
  const [spots, setSpots] = useState<Record<string, Record<string, FinderPoint>>>({});
  const layout = useMemo(() => {
    const narrow = gw > 0 && gw < 400;
    const cw = narrow ? 92 : 104;
    const ch = narrow ? 112 : 118;
    const px = narrow ? 8 : 16;
    const py = narrow ? 14 : 18;
    const rowH = ch + 6;
    const width = gw || 600;
    const cols = Math.max(1, Math.floor((width - 2 * px) / (cw + 4)));
    const step = (width - 2 * px) / cols;
    const clamp = (p: FinderPoint) => ({
      x: Math.round(Math.max(0, Math.min(width - cw, p.x))),
      y: Math.round(Math.max(0, p.y)),
    });
    const slot = (n: number) => ({
      x: Math.round(px + (n % cols) * step + (step - cw) / 2),
      y: py + Math.floor(n / cols) * rowH,
    });
    const saved = spots[orderKey] ?? {};
    const at = new Map<string, FinderPoint>();
    const taken: FinderPoint[] = [];
    items.forEach((e) => {
      const p = saved[e.id];
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y))
        taken.push(at.set(e.id, clamp(p)).get(e.id)!);
    });
    const free = (p: FinderPoint) =>
      taken.every((t) => Math.abs(t.x - p.x) > cw * 0.6 || Math.abs(t.y - p.y) > ch * 0.6);
    let k = 0;
    items.forEach((e) => {
      if (at.has(e.id)) return;
      while (!free(slot(k))) k++;
      taken.push(at.set(e.id, slot(k++)).get(e.id)!);
    });
    let height = 0;
    at.forEach((p) => (height = Math.max(height, p.y + ch)));
    // Reading order – rows from the top, left to right in each – for Tab, Home, End and screen readers
    const sorted = [...items].sort((a, b) => {
      const p = at.get(a.id)!;
      const q = at.get(b.id)!;
      return Math.round(p.y / rowH) - Math.round(q.y / rowH) || p.x - q.x;
    });
    return {
      at,
      cw,
      ch,
      rowH,
      step,
      height: height + py,
      sorted,
      clamp,
    };
  }, [items, spots, orderKey, gw]);

  useLayoutEffect(() => {
    const el = grid.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setGw(el.clientWidth));
    ro.observe(el);
    setGw(el.clientWidth);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderKey, view]);

  const heading = here ? nameOf(here) : title.trim() || "Agents";
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const select = (e: Entry | null) => {
    setSelected(e?.id ?? null);
    if (e?.file) onSelect?.(e.owner ?? null, e.file);
    else onSelect?.(e?.agent ?? null);
  };

  // Leaving a folder clears the selection – the place you came from is selected again when you go back
  const placeKey = place.path.join("/");
  const lastPlace = useRef(placeKey);
  useEffect(() => {
    if (lastPlace.current === placeKey) return;
    const prevPath = lastPlace.current.split("/").filter(Boolean);
    lastPlace.current = placeKey;
    // Going up: the folder you came out of is selected
    const came = prevPath.length > place.path.length ? prevPath[place.path.length] : null;
    setSelected(came);
    setExpanded(new Set());
    // With the keyboard in the window, it moves into the folder too – onto the one you came out of, or the first item
    if (root.current?.contains(getActiveElement()) || getActiveElement() === document.body)
      scheduleMotionFrame(() => {
        const g = grid.current;
        const el =
          (came && g?.querySelector<HTMLElement>(`[data-item="${CSS.escape(came)}"]`)) ||
          g?.querySelector<HTMLElement>("[data-item]") ||
          g;
        el?.focus({
          preventScroll: true,
        });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeKey]);

  // Quick Look: a document's request and response, over the window – Space or a double-click, Esc or Space again closes
  const [look, setLook] = useState<Entry | null>(null);
  const lookRef = useRef<HTMLDivElement>(null);
  const showLook = (e: Entry) => {
    setLook(e);
    scheduleMotionFrame(() =>
      lookRef.current?.querySelector<HTMLElement>('[data-slot="agent-finder-look-close"]')?.focus(),
    );
  };
  const closeLook = () => {
    const id = look?.id;
    setLook(null);
    if (id) focusItem(id);
  };
  useEffect(() => setLook(null), [placeKey]);

  const open = (e: Entry) => {
    if (e.file) {
      showLook(e);
      if (e.owner) onOpenFile?.(e.file, e.owner);
      return;
    }
    const a = e.agent!;
    onOpen?.(a);
    const f = byId.get(a.id);
    if (!f) return;
    go({
      kind: "folder",
      path: [...f.path.map((p) => p.id), a.id],
    });
  };
  const up = () => {
    if (place.path.length)
      go({
        kind: "folder",
        path: place.path.slice(0, -1),
      });
  };

  // The rows the list shows – folders opened in place show their contents under them, indented
  const rows = useMemo(() => {
    const out: { e: Entry; depth: number }[] = [];
    const walk = (list: Entry[], depth: number) =>
      list.forEach((e) => {
        out.push({ e, depth });
        if (e.agent && expanded.has(e.id) && sizeOf(e.agent) && !query)
          walk(entriesOf(e.agent), depth + 1);
      });
    walk(items, 0);
    return out;
  }, [items, expanded, query]);
  const order = view === "list" ? rows.map((r) => r.e) : layout.sorted;

  // ----- The right-click menu: right-click, a long press on touch, Shift F10 or the menu key -----
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    e: Entry;
  } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuAt = useRef(0);
  const openMenu = (x: number, y: number, e: Entry) => {
    select(e);
    setMenu({ x, y, e });
  };
  const closeMenu = (backToItem = true) => {
    const id = menu?.e.id;
    setMenu(null);
    if (backToItem && id) focusItem(id);
  };

  const menuItems = (e: Entry): MenuItem[] => {
    const list: MenuItem[] = e.file
      ? [
          { id: "quick-look", label: "Quick Look", icon: <EyeIcon />, keys: "Space" },
          { id: "info", label: "Get Info", icon: <InfoIcon />, keys: "⌘I" },
          "sep",
          ...(e.file.failed
            ? [{ id: "retry", label: "Retry call", icon: <RetryIcon /> } as const]
            : []),
          ...(e.file.request
            ? [{ id: "copy-request", label: "Copy request", icon: <CopyIcon /> } as const]
            : []),
          ...(e.file.response
            ? [
                {
                  id: "copy-response",
                  label: e.file.failed ? "Copy error" : "Copy response",
                  icon: <CopyIcon />,
                } as const,
              ]
            : []),
          "sep",
          { id: "remove", label: "Delete", icon: <TrashIcon />, danger: true },
        ]
      : [
          { id: "open", label: "Open", icon: <FolderOpenIcon />, keys: "⌘O" },
          { id: "info", label: "Get Info", icon: <InfoIcon />, keys: "⌘I" },
          "sep",
          ...(e.agent!.status === "running"
            ? ([
                { id: "pause", label: "Pause agent", icon: <PauseIcon /> },
                { id: "restart", label: "Restart", icon: <RetryIcon /> },
              ] as const)
            : ([
                {
                  id: "start",
                  label:
                    e.agent!.status === "done"
                      ? "Run again"
                      : e.agent!.status === "failed"
                        ? "Retry"
                        : "Start agent",
                  icon:
                    e.agent!.status === "done" || e.agent!.status === "failed" ? (
                      <RetryIcon />
                    ) : (
                      <PlayIcon />
                    ),
                },
              ] as const)),
          { id: "duplicate", label: "Duplicate", icon: <DuplicateIcon />, keys: "⌘D" },
          { id: "copy-id", label: "Copy agent ID", icon: <LinkIcon /> },
          "sep",
          { id: "remove", label: "Stop and remove", icon: <TrashIcon />, danger: true },
        ];
    // No line at the top, the bottom or twice in a row
    return list.filter(
      (m, k) => m !== "sep" || (k > 0 && k < list.length - 1 && list[k - 1] !== "sep"),
    );
  };

  const act = (id: FinderAction, e: Entry) => {
    setMenu(null);
    if (id === "open") open(e);
    else if (id === "quick-look") showLook(e);
    else {
      if (id === "info") {
        select(e);
        if (!wide) setSheet(true);
      }
      const text =
        id === "copy-id"
          ? e.agent?.id
          : id === "copy-request"
            ? e.file?.request
            : id === "copy-response"
              ? e.file?.response
              : undefined;
      if (text) navigator.clipboard?.writeText(text).catch(() => {});
      if (id !== "info" || wide) focusItem(e.id);
    }
    const owner = e.agent ?? e.owner;
    if (owner) onAction?.(id, owner, e.file);
  };

  // The menu sits at the pointer, inside the window's edges – it opens upwards when there's no room below
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!menu || !el) return;
    if ("showPopover" in el && !el.matches(":popover-open")) el.showPopover();
    const pad = 8;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    const upOpen = menu.y + el.offsetHeight > vh - pad;
    el.style.left = `${Math.max(pad, Math.min(menu.x, vw - el.offsetWidth - pad))}px`;
    el.style.top = `${upOpen ? Math.max(pad, menu.y - el.offsetHeight) : menu.y}px`;
    el.dataset.up = upOpen ? "true" : "false";
    el.querySelector<HTMLElement>("[role=menuitem]")?.focus({
      preventScroll: true,
    });
    const away = (ev: Event) => !el.contains(getEventTarget(ev) as Node) && setMenu(null);
    const gone = (ev: Event) => !el.contains(ev.target as Node) && setMenu(null);
    document.addEventListener("pointerdown", away, true);
    window.addEventListener("scroll", gone, true);
    window.addEventListener("resize", gone);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      window.removeEventListener("scroll", gone, true);
      window.removeEventListener("resize", gone);
    };
  }, [menu]);
  useEffect(() => setMenu(null), [placeKey, view]);

  // A long press on a touch screen opens the menu; Android's own contextmenu that follows is swallowed
  const press = useRef<{ t: number; x: number; y: number } | null>(null);
  const endPress = () => {
    if (press.current) window.clearTimeout(press.current.t);
    press.current = null;
  };
  const itemEvents = (x: Entry) => ({
    onContextMenu: (ev: ReactMouseEvent<HTMLElement>) => {
      ev.preventDefault();
      if (Date.now() - menuAt.current < 800) return; // the one Android sends after our long press
      openMenu(ev.clientX, ev.clientY, x);
    },
    onPointerDown: (ev: ReactPointerEvent<HTMLElement>) => {
      if (ev.pointerType === "touch") {
        endPress();
        const { clientX: px, clientY: py } = ev;
        press.current = {
          x: px,
          y: py,
          t: window.setTimeout(
            () => (endPress(), (menuAt.current = Date.now()), openMenu(px, py, x)),
            500,
          ),
        };
      } else if (view === "icons") startDrag(ev, x);
    },
    onPointerMove: (ev: ReactPointerEvent<HTMLElement>) => {
      const p = press.current;
      if (p && Math.hypot(ev.clientX - p.x, ev.clientY - p.y) > 8) endPress();
    },
    onPointerUp: endPress,
    onPointerCancel: endPress,
  });

  // ----- Dragging an icon anywhere in the folder: it follows the pointer and stays where it's let go; the others stay put -----
  const [dragging, setDragging] = useState<string | null>(null);
  // Only an icon moved with ⌥ and an arrow glides; everything else (a drop, the window resizing) is placed at once
  const [glide, setGlide] = useState<string | null>(null);
  const glideT = useRef(0);
  const drag = useRef<{
    id: string;
    el: HTMLElement;
    sx: number;
    sy: number;
    st: number;
    x0: number;
    y0: number;
    x: number;
    y: number;
    on: boolean;
  } | null>(null);

  // Put an icon somewhere: from then on every icon in the folder keeps its place
  const putAt = (id: string, p: FinderPoint) => {
    const allSpots: Record<string, FinderPoint> = Object.fromEntries(layout.at);
    allSpots[id] = layout.clamp(p);
    setSpots((s) => ({
      ...s,
      [orderKey]: allSpots,
    }));
    onArrange?.(allSpots, here ?? null);
  };

  const startDrag = (ev: ReactPointerEvent<HTMLElement>, x: Entry) => {
    const g = grid.current;
    const p = layout.at.get(x.id);
    if (ev.button !== 0 || !g || !p) return;
    drag.current = {
      id: x.id,
      el: ev.currentTarget,
      sx: ev.clientX,
      sy: ev.clientY,
      st: g.scrollTop,
      x0: p.x,
      y0: p.y,
      x: p.x,
      y: p.y,
      on: false,
    };
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || !grid.current) return;
      if (!d.on) {
        if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
        d.on = true;
        setDragging(d.id);
        setMenu(null);
      }
      e.preventDefault();
      const gr = grid.current.getBoundingClientRect();
      // Near the top or bottom edge the folder scrolls along
      if (e.clientY > gr.bottom - 28) grid.current.scrollTop += 10;
      else if (e.clientY < gr.top + 28) grid.current.scrollTop -= 10;
      // Whole pixels, the same the drop keeps – so the icon lands exactly where it's held
      d.x = Math.round(
        Math.max(0, Math.min(grid.current.clientWidth - d.el.offsetWidth, d.x0 + e.clientX - d.sx)),
      );
      d.y = Math.round(Math.max(0, d.y0 + e.clientY - d.sy + grid.current.scrollTop - d.st));
      d.el.style.transform = `translate(${d.x}px, ${d.y}px)`;
    };
    const onPointerUp = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      const d = drag.current;
      drag.current = null;
      if (!d?.on) return;
      putAt(d.id, { x: d.x, y: d.y });
      setDragging(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  // The nearest icon in a direction – for the arrow keys, now that icons sit anywhere
  const near = (id: string, key: string) => {
    const p = layout.at.get(id);
    if (!p) return undefined;
    let best: Entry | undefined;
    let score = Infinity;
    items.forEach((e) => {
      const q = layout.at.get(e.id);
      if (e.id === id || !q) return;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const [main, cross] =
        key === "ArrowRight"
          ? [dx, dy]
          : key === "ArrowLeft"
            ? [-dx, dy]
            : key === "ArrowDown"
              ? [dy, dx]
              : [-dy, dx];
      if (main < 8) return;
      const sc = main + Math.abs(cross) * 2;
      if (sc < score) ((score = sc), (best = e));
    });
    return best;
  };

  // On a narrow screen there's no room for the preview – Get Info shows it as a sheet over the window
  const [sheet, setSheet] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (wide || !selected) setSheet(false);
  }, [wide, selected]);
  useEffect(() => {
    if (sheet)
      scheduleMotionFrame(() =>
        sheetRef.current
          ?.querySelector<HTMLElement>('[data-slot="agent-finder-look-close"]')
          ?.focus(),
      );
  }, [sheet]);
  const closeSheet = () => {
    setSheet(false);
    if (selected) focusItem(selected);
  };

  // Keyboard: arrows move the selection, Enter opens, ⌘↑ or Backspace goes up, ⌘[ ⌘] back and forward, → ← open and close in the list
  const focusItem = (id: string) =>
    scheduleMotionFrame(() => {
      if (menuRef.current?.contains(getActiveElement())) return;
      grid.current?.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`)?.focus();
    });

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    // Nothing selected (after Esc) but an item has focus – that one is the one the keys act on
    const focused = (e.target as Element).closest<HTMLElement>("[data-item]")?.dataset.item;
    let i = order.findIndex((x) => x.id === selected);
    if (i < 0 && focused) i = order.findIndex((x) => x.id === focused);
    const cur = order[i];
    const move = (to: number) => {
      const x = order[Math.max(0, Math.min(order.length - 1, to))];
      if (!x) return;
      e.preventDefault();
      select(x);
      focusItem(x.id);
    };
    if ((e.metaKey || e.ctrlKey) && e.key === "ArrowUp") return (e.preventDefault(), up());
    if ((e.metaKey || e.ctrlKey) && (e.key === "ArrowDown" || e.key === "o") && cur)
      return (e.preventDefault(), open(cur));
    if ((e.metaKey || e.ctrlKey) && e.key === "[") return (e.preventDefault(), back());
    if ((e.metaKey || e.ctrlKey) && e.key === "]") return (e.preventDefault(), forward());
    if (e.key === "Enter" && cur) return (e.preventDefault(), open(cur));
    if (e.key === " " && cur?.file) return (e.preventDefault(), showLook(cur));
    if ((e.metaKey || e.ctrlKey) && e.key === "i" && cur)
      return (e.preventDefault(), act("info", cur));
    if ((e.key === "F10" && e.shiftKey) || e.key === "ContextMenu") {
      if (!cur) return;
      e.preventDefault();
      const r = grid.current
        ?.querySelector<HTMLElement>(`[data-item="${CSS.escape(cur.id)}"]`)
        ?.getBoundingClientRect();
      if (r) openMenu(r.left + Math.min(24, r.width / 2), r.top + Math.min(r.height, 60), cur);
      return;
    }
    // ⌥ and the arrows move the selected icon by one place
    if (
      e.altKey &&
      view === "icons" &&
      cur &&
      ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
    ) {
      e.preventDefault();
      const p = layout.at.get(cur.id)!;
      const { step, rowH } = layout;
      setGlide(cur.id);
      window.clearTimeout(glideT.current);
      glideT.current = window.setTimeout(() => setGlide(null), 320);
      putAt(
        cur.id,
        {
          ArrowLeft: { x: p.x - step, y: p.y },
          ArrowRight: { x: p.x + step, y: p.y },
          ArrowUp: { x: p.x, y: p.y - rowH },
          ArrowDown: { x: p.x, y: p.y + rowH },
        }[e.key as "ArrowLeft"],
      );
      return focusItem(cur.id);
    }
    if (e.key === "Backspace") return (e.preventDefault(), up());
    if (e.key === "Escape") return select(null);
    if (e.key === "Home") return move(0);
    if (e.key === "End") return move(order.length - 1);
    if (i < 0 && ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(e.key))
      return move(0);
    if (
      view === "icons" &&
      cur &&
      ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
    ) {
      e.preventDefault();
      const t = near(cur.id, e.key);
      if (t) (select(t), focusItem(t.id));
      return;
    }
    if (view === "list" && cur?.agent && e.key === "ArrowRight" && sizeOf(cur.agent))
      return (e.preventDefault(), setExpanded((s) => new Set(s).add(cur.id)));
    if (view === "list" && cur && e.key === "ArrowLeft" && expanded.has(cur.id))
      return (
        e.preventDefault(),
        setExpanded((s) => {
          const n = new Set(s);
          n.delete(cur.id);
          return n;
        })
      );
    if (e.key === "ArrowDown") return move(i + 1);
    if (e.key === "ArrowUp") return move(i - 1);
  };

  const selEntry = selected ? order.find((x) => x.id === selected) : undefined;
  const sel = selEntry?.agent;
  const selFile = selEntry?.file;
  const crumbs: { label: string; place: Place; a?: FinderAgent }[] = [
    { label: title, place: { kind: "folder", path: [] } },
    ...path.map((a, k) => ({
      label: nameOf(a),
      place: { kind: "folder", path: place.path.slice(0, k + 1) } as Place,
      a,
    })),
  ];
  const running = items.filter((x) => x.agent?.status === "running").length;
  const sum = useMemo(() => totals(here ? [here] : agents), [here, agents]);

  // What the preview shows: the selected agent or document, or the folder you're in
  const preview = (
    <>
      {sel ? (
        <>
          <span
            data-slot="agent-finder-preview-art"
            className="grid justify-items-center content-center h-[108px] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-[280ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
          >
            <Folder id={sel.id} size={88} busy={sel.status === "running"} />
            {sel.status === "running" ? (
              <Progress value={sel.progress} className="w-[72px] mt-1.5" />
            ) : null}
          </span>
          <p
            className="m-0 mt-1.5 max-w-full line-clamp-2 [overflow-wrap:anywhere] text-[15px] font-semibold leading-5 text-center text-foreground"
            dir="auto"
          >
            {nameOf(sel)}
          </p>
          <p className="m-0 text-[12px] text-muted-foreground">
            Agent{sizeOf(sel) ? ` · ${contents(sel)}` : ""}
          </p>
          {sel.task ? (
            <p
              className="m-0 mt-2 line-clamp-3 [overflow-wrap:anywhere] text-[12px] text-center text-muted-foreground"
              dir="auto"
            >
              {sel.task}
            </p>
          ) : null}
          <p className="m-0 self-stretch mt-3.5 pb-1.5 [box-shadow:inset_0_-0.5px_0_var(--border)] text-[12px] font-semibold text-foreground">
            Information
          </p>
          <dl className="self-stretch grid grid-cols-[minmax(0,1fr)] gap-0 m-0">
            <div className={INFO_ROW}>
              <dt className={INFO_DT}>Status</dt>
              <dd className={INFO_DD}>
                <Tag status={sel.status} />
                {sel.status ? STATUS[sel.status] : "–"}
              </dd>
            </div>
            {sel.model ? (
              <div className={INFO_ROW}>
                <dt className={INFO_DT}>Model</dt>
                <dd className={INFO_DD}>
                  {sel.logo ? (
                    <span className="grid flex-none place-items-center w-3.5 h-3.5 [&>svg]:w-3 [&>svg]:h-3 [&>img]:w-3 [&>img]:h-3">
                      {sel.logo}
                    </span>
                  ) : null}
                  <span className="min-w-0 truncate" dir="auto">
                    {sel.model}
                  </span>
                </dd>
              </div>
            ) : null}
            {failedIn(sel) ? (
              <div className={INFO_ROW}>
                <dt className={INFO_DT}>Failed calls</dt>
                <dd className={cn(INFO_DD, "text-destructive")} data-bad="">
                  <Tag status="failed" />
                  {failedIn(sel)}
                </dd>
              </div>
            ) : null}
            {sel.tokens !== undefined && Number.isFinite(sel.tokens) ? (
              <div className={INFO_ROW}>
                <dt className={INFO_DT}>Tokens</dt>
                <dd className={INFO_DD}>{num(sel.tokens)}</dd>
              </div>
            ) : null}
            {sel.cost !== undefined && Number.isFinite(sel.cost) ? (
              <div className={INFO_ROW}>
                <dt className={INFO_DT}>Cost</dt>
                <dd className={INFO_DD}>{money(sel.cost)}</dd>
              </div>
            ) : null}
            {sel.updated ? (
              <div className={INFO_ROW}>
                <dt className={INFO_DT}>Last active</dt>
                <dd className={INFO_DD}>{sel.updated}</dd>
              </div>
            ) : null}
          </dl>
        </>
      ) : selFile ? (
        <>
          <span
            data-slot="agent-finder-preview-art"
            className="grid justify-items-center content-center h-[108px] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-[280ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
          >
            <Doc file={selFile} size={88} />
          </span>
          <p
            className="m-0 mt-1.5 max-w-full line-clamp-2 [overflow-wrap:anywhere] text-[15px] font-semibold leading-5 text-center text-foreground"
            dir="auto"
          >
            {fileName(selFile)}
          </p>
          <p className="m-0 text-[12px] text-muted-foreground">
            {kindOf(selFile)}
            {selFile.size ? ` · ${selFile.size}` : ""}
          </p>
          {selFile.detail ? (
            <p
              className="m-0 mt-2 line-clamp-3 [overflow-wrap:anywhere] text-[12px] text-center text-muted-foreground"
              dir="auto"
            >
              {selFile.detail}
            </p>
          ) : null}
          <p className="m-0 self-stretch mt-3.5 pb-1.5 [box-shadow:inset_0_-0.5px_0_var(--border)] text-[12px] font-semibold text-foreground">
            Tool call
          </p>
          <dl className="self-stretch grid grid-cols-[minmax(0,1fr)] gap-0 m-0">
            {selFile.tool ? (
              <div className={INFO_ROW}>
                <dt className={INFO_DT}>Tool</dt>
                <dd className={INFO_DD}>
                  {selFile.logo ? (
                    <span className="grid flex-none place-items-center w-3.5 h-3.5 [&>svg]:w-3 [&>svg]:h-3 [&>img]:w-3 [&>img]:h-3">
                      {selFile.logo}
                    </span>
                  ) : null}
                  <span className="min-w-0 truncate" dir="auto">
                    {selFile.tool}
                  </span>
                </dd>
              </div>
            ) : null}
            <div className={INFO_ROW}>
              <dt className={INFO_DT}>Result</dt>
              <dd className={INFO_DD}>
                <Tag status={selFile.failed ? "failed" : "done"} />
                {selFile.failed ? "Failed" : "Succeeded"}
              </dd>
            </div>
            {selFile.duration ? (
              <div className={INFO_ROW}>
                <dt className={INFO_DT}>Duration</dt>
                <dd className={INFO_DD}>{selFile.duration}</dd>
              </div>
            ) : null}
            {selEntry?.owner ? (
              <div className={INFO_ROW}>
                <dt className={INFO_DT}>Called by</dt>
                <dd className={INFO_DD}>
                  <Folder id={selEntry.owner.id} size={14} />
                  <span className="min-w-0 truncate" dir="auto">
                    {nameOf(selEntry.owner)}
                  </span>
                </dd>
              </div>
            ) : null}
            {selFile.updated ? (
              <div className={INFO_ROW}>
                <dt className={INFO_DT}>Called</dt>
                <dd className={INFO_DD}>{selFile.updated}</dd>
              </div>
            ) : null}
          </dl>
        </>
      ) : (
        <>
          <span
            data-slot="agent-finder-preview-art"
            className="grid justify-items-center content-center h-[108px] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-[280ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
          >
            <Folder id={here?.id ?? title} size={88} busy={here?.status === "running"} />
          </span>
          <p
            className="m-0 mt-1.5 max-w-full line-clamp-2 [overflow-wrap:anywhere] text-[15px] font-semibold leading-5 text-center text-foreground"
            dir="auto"
          >
            {heading}
          </p>
          <p className="m-0 text-[12px] text-muted-foreground">
            {here ? contents(here) : count(items.length, "agent", "agents")}
            {running ? `, ${running} running` : ""}
          </p>
          {!here && subtitle ? (
            <p
              className="m-0 mt-2 line-clamp-3 [overflow-wrap:anywhere] text-[12px] text-center text-muted-foreground"
              dir="auto"
            >
              {subtitle}
            </p>
          ) : null}
          <p className="m-0 self-stretch mt-3.5 pb-1.5 [box-shadow:inset_0_-0.5px_0_var(--border)] text-[12px] font-semibold text-foreground">
            {here ? "This folder" : "This run"}
          </p>
          <dl className="self-stretch grid grid-cols-[minmax(0,1fr)] gap-0 m-0">
            <div className={INFO_ROW}>
              <dt className={INFO_DT}>Agents</dt>
              <dd className={INFO_DD}>{num(sum.agents)}</dd>
            </div>
            <div className={INFO_ROW}>
              <dt className={INFO_DT}>Tool calls</dt>
              <dd className={INFO_DD}>{num(sum.calls)}</dd>
            </div>
            {sum.failed ? (
              <div className={INFO_ROW}>
                <dt className={INFO_DT}>Failed calls</dt>
                <dd className={cn(INFO_DD, "text-destructive")} data-bad="">
                  <Tag status="failed" />
                  {num(sum.failed)}
                </dd>
              </div>
            ) : null}
            <div className={INFO_ROW}>
              <dt className={INFO_DT}>Tokens</dt>
              <dd className={INFO_DD}>{num(sum.tokens)}</dd>
            </div>
            <div className={INFO_ROW}>
              <dt className={INFO_DT}>Cost</dt>
              <dd className={INFO_DD}>{money(sum.cost)}</dd>
            </div>
          </dl>
        </>
      )}
    </>
  );

  return (
    <div
      ref={root}
      data-slot="agent-finder"
      className={cn(
        "box-border w-full font-sans text-[13px] leading-4 text-start text-foreground antialiased",
        "[--af-folder-back:#3d9be9] dark:[--af-folder-back:#2f8fdd]",
        "[--af-folder-top:#7ccbfa] dark:[--af-folder-top:#6cc1f6]",
        "[--af-folder-bottom:#4fb2f2] dark:[--af-folder-bottom:#42a6ea]",
        "[--af-folder-edge:#b6e3fd] dark:[--af-folder-edge:#9ad6fb]",
        "[--af-stamp:#2f88d2] dark:[--af-stamp:#2479c0]",
        "[--af-stamp-light:rgba(255,255,255,0.45)] dark:[--af-stamp-light:rgba(255,255,255,0.35)]",
        "[--af-page-top:#ececec] [--af-page:#f5f5f5] [--af-page-ink:#b6b6b6]",
        className,
      )}
      role="region"
      aria-label={`${title} – Finder`}
    >
      <div
        data-slot="agent-finder-window"
        className="relative flex overflow-hidden h-[440px] rounded-[12px] bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)] forced-colors:border forced-colors:border-[CanvasText]"
      >
        <div data-slot="agent-finder-main" className="flex flex-1 flex-col min-w-0">
          <div
            data-slot="agent-finder-bar"
            className="flex flex-none items-center gap-2.5 min-h-[52px] py-1.5 pe-3 ps-2.5 bg-card [box-shadow:inset_0_-0.5px_0_var(--border)]"
          >
            <span data-slot="agent-finder-nav" className="inline-flex flex-none gap-0.5">
              <ControlButton
                type="button"
                className={TOOL_BTN}
                aria-label="Back"
                disabled={history.at === 0}
                onClick={back}
              >
                <ChevronLeft />
              </ControlButton>
              <ControlButton
                type="button"
                className={TOOL_BTN}
                aria-label="Forward"
                disabled={history.at >= history.list.length - 1}
                onClick={forward}
              >
                <ChevronRight />
              </ControlButton>
            </span>
            <span data-slot="agent-finder-heading" className="grid flex-1 min-w-0">
              <b
                data-slot="agent-finder-title"
                className="min-w-0 wrap-anywhere text-[15px] font-semibold leading-[19px] text-foreground"
                dir="auto"
              >
                {heading}
              </b>
              {here ? (
                <span className="min-w-0 wrap-anywhere text-[11px] leading-[14px] tabular-nums text-muted-foreground">
                  {contents(here)}
                </span>
              ) : subtitle ? (
                <span
                  className="min-w-0 wrap-anywhere text-[11px] leading-[14px] tabular-nums text-muted-foreground"
                  dir="auto"
                >
                  {subtitle}
                </span>
              ) : null}
            </span>
            <span
              data-slot="agent-finder-views"
              className="inline-flex flex-none gap-0.5 p-0.5 rounded-[7px] bg-foreground/[0.045] dark:bg-foreground/[0.07]"
              role="radiogroup"
              aria-label="View"
            >
              {(["icons", "list"] as const).map((v) => (
                <ControlButton
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={view === v}
                  aria-label={v === "icons" ? "Icons" : "List"}
                  className="grid place-items-center w-[30px] h-6 [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:h-8 p-0 border-0 rounded-[5px] bg-transparent text-muted-foreground cursor-default aria-checked:bg-card aria-checked:text-foreground aria-checked:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [-webkit-tap-highlight-color:transparent] forced-colors:aria-checked:border forced-colors:aria-checked:border-[Highlight]"
                  tabIndex={view === v ? 0 : -1}
                  onClick={() => setView(v)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                      e.preventDefault();
                      const next = view === "icons" ? "list" : "icons";
                      setView(next);
                      e.currentTarget.parentElement
                        ?.querySelector<HTMLElement>(
                          `[aria-label="${next === "icons" ? "Icons" : "List"}"]`,
                        )
                        ?.focus({
                          preventScroll: true,
                        });
                    }
                  }}
                >
                  {v === "icons" ? <GridIcon /> : <ListIcon />}
                </ControlButton>
              ))}
            </span>
            {wide ? (
              <label
                data-slot="agent-finder-search"
                className="flex flex-[0_1_170px] items-center gap-1.5 min-w-[110px] h-7 px-[9px] rounded-[7px] bg-foreground/[0.045] dark:bg-foreground/[0.07] text-muted-foreground [box-shadow:inset_0_0_0_0.5px_transparent] transition-[box-shadow,background-color] duration-150 focus-within:bg-card focus-within:[box-shadow:inset_0_0_0_1px_var(--input)] motion-reduce:transition-none"
              >
                <SearchIcon />
                <BaseInput
                  type="search"
                  placeholder="Search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label={`Search in ${heading}`}
                  className="flex-1 min-w-0 h-full p-0 border-0 outline-none bg-transparent text-[inherit] leading-[inherit] text-foreground placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none"
                />
              </label>
            ) : null}
          </div>
          <div data-slot="agent-finder-body" className="flex flex-1 min-h-0">
            <div
              ref={grid}
              key={`${placeKey}|${view}`}
              data-slot="agent-finder-content"
              className={cn(
                "@container relative flex-1 min-w-0 overflow-auto outline-none overscroll-contain motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
                view === "icons" ? "block p-0 overflow-x-hidden" : "block pb-2",
                dragging && "cursor-grabbing [&_*]:cursor-grabbing",
              )}
              data-view={view}
              data-dragging={dragging ? "" : undefined}
              role={view === "list" ? "treegrid" : "listbox"}
              aria-label={heading}
              onKeyDown={onKey}
              onClick={(e) => e.target === e.currentTarget && select(null)}
            >
              {view === "list" ? (
                <div
                  data-slot="agent-finder-head"
                  className={cn(
                    LIST_GRID,
                    "sticky top-0 z-1 h-[26px] px-2.5 bg-card [box-shadow:inset_0_-0.5px_0_var(--border)] text-[11px] font-medium text-muted-foreground",
                  )}
                  role="row"
                >
                  <span role="columnheader" className="ps-7 pe-3.5 truncate">
                    Name
                  </span>
                  <span
                    role="columnheader"
                    className="px-3.5 truncate border-s-[0.5px] border-border/60"
                  >
                    Status
                  </span>
                  <span
                    role="columnheader"
                    data-col="model"
                    className="px-3.5 truncate border-s-[0.5px] border-border/60 @max-[520px]:hidden"
                  >
                    Model
                  </span>
                  <span
                    role="columnheader"
                    data-col="num"
                    className="px-3.5 truncate text-end border-s-[0.5px] border-border/60 @max-[340px]:hidden"
                  >
                    Tokens
                  </span>
                </div>
              ) : null}
              {view === "icons" ? (
                <div
                  className="w-px pointer-events-none"
                  style={{ height: layout.height }}
                  aria-hidden="true"
                />
              ) : null}
              {view === "icons"
                ? // The icons stay in the DOM in a fixed order – moving a node would replay its pop-in; their reading order comes from where they sit
                  items.map((x, i) => {
                    const on = selected === x.id;
                    const isDragged = dragging === x.id;
                    const isGliding = glide === x.id;
                    const a = x.agent;
                    const f = x.file;
                    return (
                      <div
                        key={x.id}
                        role="option"
                        aria-selected={on}
                        aria-posinset={layout.sorted.indexOf(x) + 1}
                        aria-setsize={items.length}
                        aria-label={
                          a
                            ? `${nameOf(a)}${a.status ? `, ${STATUS[a.status]}` : ""}, ${contents(a)}${failedIn(a) ? `, ${count(failedIn(a), "failed tool call", "failed tool calls")}` : ""}`
                            : `${fileName(f!)}, ${kindOf(f!)}${f!.failed ? ", failed" : ""}`
                        }
                        tabIndex={on || (!selected && layout.sorted[0] === x) ? 0 : -1}
                        data-slot="agent-finder-icon"
                        data-item={x.id}
                        className={cn(
                          "group/icon absolute top-0 left-0 grid justify-items-center gap-1 pt-1 px-0.5 pb-1.5 rounded-md outline-none cursor-default select-none [-webkit-touch-callout:none] motion-safe:animate-[fade-in_260ms_ease_backwards]",
                          isDragged &&
                            "z-3 [&>*]:[filter:drop-shadow(0_8px_14px_rgba(0,0,0,0.16))]",
                          isGliding &&
                            "transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                        )}
                        data-on={on ? "" : undefined}
                        data-drag={isDragged ? "" : undefined}
                        data-glide={isGliding ? "" : undefined}
                        {...itemEvents(x)}
                        style={
                          {
                            animationDelay: `${i * 24}ms`,
                            width: layout.cw,
                            transform: `translate(${layout.at.get(x.id)!.x}px, ${layout.at.get(x.id)!.y}px)`,
                          } as CSSProperties
                        }
                        onClick={() => select(x)}
                        onDoubleClick={() => open(x)}
                        onFocus={() => !on && select(x)}
                      >
                        <span
                          className={cn(
                            "relative grid place-items-center w-[76px] h-[76px] rounded-md group-focus-visible/icon:outline-2 group-focus-visible/icon:outline-offset-2 group-focus-visible/icon:outline-ring",
                            on && !isDragged && "bg-foreground/[0.07] dark:bg-foreground/10",
                          )}
                        >
                          {a ? (
                            <Folder id={a.id} size={64} busy={a.status === "running"} />
                          ) : (
                            <Doc file={f!} size={64} />
                          )}
                          {a?.status === "running" ? (
                            <Progress
                              value={a.progress}
                              className="absolute bottom-[3px] left-1/2 -translate-x-1/2"
                            />
                          ) : null}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center max-w-full min-w-0 px-[5px] py-px rounded-[4px] text-[12px] leading-[15px]",
                            on &&
                              "bg-info text-info-foreground forced-colors:border forced-colors:border-[Highlight]",
                          )}
                        >
                          <span
                            className="line-clamp-2 min-w-0 px-[1.5px] text-center [overflow-wrap:anywhere]"
                            dir="auto"
                          >
                            {a ? (
                              <Tag status={a.status} selected={on} className="me-1 align-[1px]" />
                            ) : f!.failed ? (
                              <Tag status="failed" selected={on} className="me-1 align-[1px]" />
                            ) : null}
                            {x.name}
                          </span>
                        </span>
                      </div>
                    );
                  })
                : rows.map(({ e: x, depth }, i) => {
                    const on = selected === x.id;
                    const a = x.agent;
                    const f = x.file;
                    const n = a ? sizeOf(a) : 0;
                    const isOpen = expanded.has(x.id);
                    return (
                      <div
                        key={x.id}
                        role="row"
                        aria-selected={on}
                        aria-level={depth + 1}
                        aria-expanded={n ? isOpen : undefined}
                        aria-label={
                          a
                            ? `${nameOf(a)}${a.status ? `, ${STATUS[a.status]}` : ""}${a.model ? `, ${a.model}` : ""}, ${contents(a)}`
                            : `${f!.name}, ${kindOf(f!)}${f!.tool ? `, ${f!.tool}` : ""}${f!.failed ? ", failed" : ""}`
                        }
                        tabIndex={on || (!selected && i === 0) ? 0 : -1}
                        data-slot="agent-finder-row"
                        data-item={x.id}
                        className={cn(
                          LIST_GRID,
                          "h-6 [@media(pointer:coarse)]:h-9 mx-2.5 rounded-[5px] outline-none cursor-default select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                          on
                            ? "bg-info text-info-foreground forced-colors:border forced-colors:border-[Highlight]"
                            : i % 2
                              ? "bg-muted/50"
                              : undefined,
                        )}
                        data-on={on ? "" : undefined}
                        {...itemEvents(x)}
                        data-odd={i % 2 ? "" : undefined}
                        onClick={() => select(x)}
                        onDoubleClick={() => open(x)}
                        onFocus={() => !on && select(x)}
                      >
                        <span
                          className={cn(
                            "flex items-center gap-1.5 min-w-0 px-3.5 overflow-hidden whitespace-nowrap",
                            on ? "text-inherit" : "text-foreground",
                          )}
                          role="gridcell"
                          style={{
                            paddingInlineStart: 6 + depth * 16,
                          }}
                        >
                          {n ? (
                            <span
                              className={cn(
                                "grid flex-none place-items-center w-3.5 h-3.5",
                                on ? "text-inherit" : "text-muted-foreground",
                              )}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setExpanded((s) => {
                                  const next = new Set(s);
                                  if (next.has(x.id)) next.delete(x.id);
                                  else next.add(x.id);
                                  return next;
                                });
                              }}
                            >
                              <Disclosure open={isOpen} />
                            </span>
                          ) : (
                            <span className="grid flex-none place-items-center w-3.5 h-3.5" />
                          )}
                          {a ? <Folder id={a.id} size={16} /> : <Doc file={f!} size={16} />}
                          <span className="min-w-0 truncate" dir="auto">
                            {x.name}
                          </span>
                          {a ? <Tag status={a.status} selected={on} /> : null}
                        </span>
                        <span
                          className={cn(
                            "flex items-center gap-1.5 min-w-0 px-3.5 overflow-hidden whitespace-nowrap",
                            on ? "text-inherit" : "text-muted-foreground",
                          )}
                          role="gridcell"
                        >
                          {a ? (
                            a.status === "running" ? (
                              <Progress
                                value={a.progress}
                                inverted={on}
                                className="w-full max-w-16"
                              />
                            ) : a.status ? (
                              STATUS[a.status]
                            ) : (
                              "–"
                            )
                          ) : f!.failed ? (
                            <>
                              <Tag status="failed" selected={on} />
                              Failed
                            </>
                          ) : (
                            <span className="min-w-0 truncate">{kindOf(f!)}</span>
                          )}
                        </span>
                        <span
                          className={cn(
                            "flex items-center gap-1.5 min-w-0 px-3.5 overflow-hidden whitespace-nowrap @max-[520px]:hidden",
                            on ? "text-inherit" : "text-muted-foreground",
                          )}
                          role="gridcell"
                          data-col="model"
                        >
                          {(a ? a.logo : f!.logo) ? (
                            <span className="grid flex-none place-items-center w-3.5 h-3.5 [&>svg]:w-3 [&>svg]:h-3 [&>img]:w-3 [&>img]:h-3">
                              {a ? a.logo : f!.logo}
                            </span>
                          ) : null}
                          <span className="min-w-0 truncate" dir="auto">
                            {(a ? a.model : f!.tool) ?? "–"}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "flex items-center justify-end gap-1.5 min-w-0 px-3.5 overflow-hidden whitespace-nowrap tabular-nums @max-[340px]:hidden",
                            on ? "text-inherit" : "text-muted-foreground",
                          )}
                          role="gridcell"
                          data-col="num"
                          title={
                            a
                              ? a.tokens !== undefined && Number.isFinite(a.tokens)
                                ? `${num(a.tokens)} tokens`
                                : undefined
                              : f!.size
                          }
                        >
                          <span className="min-w-0 truncate">
                            {a
                              ? a.tokens !== undefined && Number.isFinite(a.tokens)
                                ? short(a.tokens)
                                : "–"
                              : (f!.size ?? "–")}
                          </span>
                        </span>
                      </div>
                    );
                  })}
              {!items.length ? (
                <p
                  data-slot="agent-finder-empty"
                  className="m-0 absolute inset-x-0 top-[40%] text-center text-muted-foreground"
                >
                  {query
                    ? `Nothing matching “${query}”`
                    : path.length
                      ? "This folder is empty"
                      : "No agents"}
                </p>
              ) : null}
            </div>
            {wide ? (
              <aside
                data-slot="agent-finder-preview"
                className="flex flex-none flex-col items-center gap-0.5 w-[220px] pt-[22px] px-4 pb-3.5 overflow-x-hidden overflow-y-auto [box-shadow:inset_0.5px_0_0_var(--border)] [&>*]:flex-none [&>*]:max-w-full"
                aria-label="Preview"
              >
                {preview}
              </aside>
            ) : null}
          </div>
          <div
            data-slot="agent-finder-pathbar"
            className="flex flex-none items-center gap-2.5 h-[26px] px-3 [box-shadow:inset_0_0.5px_0_var(--border)] text-[11px] text-muted-foreground"
          >
            <span className="flex flex-1 items-center min-w-0 overflow-hidden">
              {crumbs.map((c, k) => (
                <span
                  key={k}
                  className="inline-flex flex-[0_1_auto] items-center min-w-0 text-muted-foreground"
                >
                  {k ? <ChevronRight className="w-[11px] h-[11px] mx-0.5" /> : null}
                  <ControlButton
                    type="button"
                    className="inline-flex items-center gap-1 min-w-0 h-5 px-1 border-0 rounded-[4px] bg-transparent text-muted-foreground cursor-default hover:bg-muted aria-[current]:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [-webkit-tap-highlight-color:transparent]"
                    onClick={() => go(c.place)}
                    aria-current={k === crumbs.length - 1 ? "location" : undefined}
                  >
                    <Folder id={c.a?.id ?? title} size={14} />
                    <span className="min-w-0 truncate" dir="auto">
                      {c.label}
                    </span>
                  </ControlButton>
                </span>
              ))}
            </span>
            <span className="flex-none whitespace-nowrap text-muted-foreground" aria-live="polite">
              {count(items.length, "item", "items")}
              {running ? `, ${running} running` : ""}
            </span>
          </div>
        </div>
        {sheet && !wide && (sel || selFile) ? (
          <div
            data-slot="agent-finder-sheet-wrap"
            className="absolute inset-0 z-5 grid items-end justify-items-center p-2.5 bg-foreground/12 dark:bg-black/35 motion-safe:animate-[fade-in_180ms_ease_both]"
            data-sheet=""
            onMouseDown={(e) => e.target === e.currentTarget && closeSheet()}
          >
            <div
              ref={sheetRef}
              data-slot="agent-finder-sheet"
              className="flex flex-col w-full max-h-[calc(100%-20px)] overflow-hidden rounded-panel border border-border/70 bg-popover shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-4 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText]"
              role="dialog"
              aria-modal="true"
              aria-label={`Info: ${(sel ?? selFile)!.name}`}
              onKeyDown={(e) => {
                if (e.key === "Escape") return (e.preventDefault(), closeSheet());
                if (e.key === "Tab") {
                  const els = [
                    ...(sheetRef.current?.querySelectorAll<HTMLElement>("button, [tabindex='0']") ??
                      []),
                  ];
                  const k = els.indexOf(getActiveElement() as HTMLElement);
                  e.preventDefault();
                  els[(k + (e.shiftKey ? -1 : 1) + els.length) % els.length]?.focus();
                }
              }}
            >
              <div className="flex flex-none items-center gap-2 h-[46px] pe-2 ps-3.5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
                <span className="grid flex-1 min-w-0">
                  <b className="min-w-0 truncate text-[13px] font-semibold leading-4 text-foreground">
                    Info
                  </b>
                </span>
                <ControlButton
                  type="button"
                  data-slot="agent-finder-look-close"
                  className={TOOL_BTN}
                  aria-label="Close info"
                  onClick={closeSheet}
                >
                  <CloseIcon />
                </ControlButton>
              </div>
              <div
                data-slot="agent-finder-sheet-body"
                className="flex flex-1 flex-col items-center gap-0.5 w-auto min-h-0 pt-1 px-4 pb-3.5 overflow-x-hidden overflow-y-auto outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&>*]:flex-none [&>*]:max-w-full"
                tabIndex={0}
                aria-label="Info"
              >
                {preview}
              </div>
            </div>
          </div>
        ) : null}
        {look?.file ? (
          <div
            data-slot="agent-finder-look-wrap"
            className="absolute inset-0 z-5 grid place-items-center p-5 bg-foreground/12 dark:bg-black/35 motion-safe:animate-[fade-in_180ms_ease_both]"
            onMouseDown={(e) => e.target === e.currentTarget && closeLook()}
          >
            <div
              ref={lookRef}
              data-slot="agent-finder-look"
              className="flex flex-col w-[min(480px,100%)] max-h-full overflow-hidden rounded-panel border border-border/70 bg-popover shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText]"
              role="dialog"
              aria-modal="true"
              aria-label={`Quick Look: ${fileName(look.file)}`}
              onKeyDown={(e) => {
                if (
                  e.key === "Escape" ||
                  (e.key === " " && !(e.target as HTMLElement).closest("pre"))
                )
                  return (e.preventDefault(), closeLook());
                if (e.key === "Tab") {
                  const els = [
                    ...(lookRef.current?.querySelectorAll<HTMLElement>("button, [tabindex='0']") ??
                      []),
                  ];
                  const k = els.indexOf(getActiveElement() as HTMLElement);
                  e.preventDefault();
                  els[(k + (e.shiftKey ? -1 : 1) + els.length) % els.length]?.focus();
                }
              }}
            >
              <div className="flex flex-none items-center gap-2 h-[46px] pe-2 ps-3.5 [box-shadow:inset_0_-0.5px_0_var(--border)]">
                <Doc file={look.file} size={18} />
                <span className="grid flex-1 min-w-0">
                  <b
                    className="min-w-0 truncate text-[13px] font-semibold leading-4 text-foreground"
                    dir="auto"
                  >
                    {fileName(look.file)}
                  </b>
                  <span className="min-w-0 truncate text-[11px] leading-[14px] text-muted-foreground">
                    {kindOf(look.file)}
                    {look.file.size ? ` · ${look.file.size}` : ""}
                  </span>
                </span>
                <ControlButton
                  type="button"
                  data-slot="agent-finder-look-close"
                  className={TOOL_BTN}
                  aria-label="Close Quick Look"
                  onClick={closeLook}
                >
                  <CloseIcon />
                </ControlButton>
              </div>
              <div
                data-slot="agent-finder-look-body"
                className="flex-1 grid gap-3.5 content-start min-h-0 p-3.5 overflow-auto outline-none overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                tabIndex={0}
                aria-label="Tool call"
              >
                {look.file.request || look.file.response ? (
                  <>
                    {look.file.request ? (
                      <section>
                        <p className="m-0 mb-1.5 text-[11px] font-semibold text-muted-foreground">
                          Request
                        </p>
                        <pre
                          className="m-0 px-3 py-2.5 rounded-md bg-muted text-foreground font-mono text-[11.5px] leading-[17px] whitespace-pre-wrap [overflow-wrap:anywhere] [tab-size:2]"
                          dir="auto"
                        >
                          {look.file.request}
                        </pre>
                      </section>
                    ) : null}
                    {look.file.response ? (
                      <section data-bad={look.file.failed ? "" : undefined}>
                        <p className="m-0 mb-1.5 text-[11px] font-semibold text-muted-foreground">
                          {look.file.failed ? "Error" : "Response"}
                        </p>
                        <pre
                          className={cn(
                            "m-0 px-3 py-2.5 rounded-md font-mono text-[11.5px] leading-[17px] whitespace-pre-wrap [overflow-wrap:anywhere] [tab-size:2]",
                            look.file.failed
                              ? "bg-destructive-soft text-destructive"
                              : "bg-muted text-foreground",
                          )}
                          dir="auto"
                        >
                          {look.file.response}
                        </pre>
                      </section>
                    ) : null}
                  </>
                ) : (
                  <div className="grid justify-items-center gap-2.5 py-[18px] text-center text-muted-foreground">
                    <Doc file={look.file} size={96} />
                    {look.file.detail ? (
                      <p className="m-0" dir="auto">
                        {look.file.detail}
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
              <div
                data-slot="agent-finder-look-foot"
                className="flex flex-none items-center gap-2 min-h-9 px-3.5 [box-shadow:inset_0_0.5px_0_var(--border)] text-[12px] text-muted-foreground"
              >
                {look.file.logo ? (
                  <span className="grid flex-none place-items-center w-3.5 h-3.5 [&>svg]:w-3 [&>svg]:h-3 [&>img]:w-3 [&>img]:h-3">
                    {look.file.logo}
                  </span>
                ) : null}
                <span className="min-w-0 truncate" dir="auto">
                  {look.file.tool ?? kindOf(look.file)}
                </span>
                {look.file.duration ? (
                  <span className="flex-none tabular-nums text-muted-foreground">
                    {look.file.duration}
                  </span>
                ) : null}
                <span
                  className={cn(
                    "inline-flex flex-none items-center gap-[5px] ms-auto",
                    look.file.failed ? "text-destructive" : "text-muted-foreground",
                  )}
                  data-bad={look.file.failed ? "" : undefined}
                >
                  <Tag status={look.file.failed ? "failed" : "done"} />
                  {look.file.failed ? "Failed" : "Succeeded"}
                </span>
              </div>
            </div>
          </div>
        ) : null}
      </div>
      {menu ? (
        <div
          ref={menuRef}
          popover="manual"
          role="menu"
          data-slot="agent-finder-menu"
          aria-label={menu.e.name}
          className="fixed inset-auto z-[1000] grid gap-px box-border min-w-[196px] max-w-[min(280px,calc(100vw-16px))] m-0 p-1 overflow-visible border border-border/70 rounded-panel bg-popover shadow-float font-sans text-[13px] leading-[18px] text-start text-foreground antialiased origin-top-left data-[up=true]:origin-bottom-left [&::backdrop]:hidden motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText]"
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(ev) => {
            const els = [
              ...(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []),
            ];
            const k = els.indexOf(getActiveElement() as HTMLElement);
            const to = (n: number) => (
              ev.preventDefault(),
              els[(n + els.length) % els.length]?.focus()
            );
            if (ev.key === "ArrowDown") return to(k + 1);
            if (ev.key === "ArrowUp") return to(k < 0 ? els.length - 1 : k - 1);
            if (ev.key === "Home") return to(0);
            if (ev.key === "End") return to(els.length - 1);
            if (ev.key === "Escape" || ev.key === "Tab") return (ev.preventDefault(), closeMenu());
            // A letter jumps to the next item starting with it
            if (ev.key.length === 1 && /\S/.test(ev.key) && !ev.metaKey && !ev.ctrlKey) {
              const l = ev.key.toLowerCase();
              const j = [...els.slice(k + 1), ...els.slice(0, k + 1)].find((n) =>
                n.textContent?.trim().toLowerCase().startsWith(l),
              );
              if (j) (ev.preventDefault(), j.focus());
            }
          }}
        >
          {menuItems(menu.e).map((m, k) =>
            m === "sep" ? (
              <hr key={k} className="h-0 mx-1.5 my-1 border-0 border-t-[0.5px] border-border" />
            ) : (
              <ControlButton
                key={m.id}
                type="button"
                role="menuitem"
                tabIndex={-1}
                data-slot="agent-finder-menu-item"
                className={cn(
                  "group/mi flex items-center gap-[9px] box-border w-full min-h-[30px] [@media(pointer:coarse)]:min-h-10 m-0 px-2.5 py-0 border-0 rounded-md bg-transparent text-start whitespace-nowrap cursor-default transition-colors duration-120 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] focus:outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                  m.danger
                    ? "text-destructive focus:bg-destructive-soft focus:text-destructive"
                    : "text-muted-foreground focus:bg-muted focus:text-foreground",
                )}
                data-danger={m.danger ? "" : undefined}
                onPointerEnter={(e) =>
                  e.currentTarget.focus({
                    preventScroll: true,
                  })
                }
                onClick={() => act(m.id, menu.e)}
              >
                <span
                  className={cn(
                    "grid flex-none place-items-center w-4 h-4",
                    m.danger ? "text-inherit" : "text-muted-foreground group-focus/mi:text-inherit",
                  )}
                >
                  {m.icon}
                </span>
                <span className="flex-1 min-w-0 truncate">{m.label}</span>
                {m.keys ? (
                  <kbd className="flex-none ms-3 font-sans text-[12px] text-muted-foreground">
                    {m.keys}
                  </kbd>
                ) : null}
              </ControlButton>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}

export default RunArtifactBrowser;
