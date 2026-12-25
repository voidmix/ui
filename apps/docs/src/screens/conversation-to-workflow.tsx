"use client";

/*
 * AI Chat / Workflow Builder – a narrow chat on the left, the automation it builds on the right, in a single file.
 * Ask for an automation and the assistant builds it in front of you: on a quiet dot grid the steps drop in one by one,
 * in framed groups (Ingest, Generate, Schedule), joined by lines that carry the item counts once data runs through.
 * It tests the workflow with sample rows first – each step lights up as it runs – and when a step catches a problem the
 * assistant explains it in the chat, fixes the steps involved and tests again. Under the canvas, docked like a run panel,
 * the logs: every step of the last run with its time, and the selected step's input or output as a table. Anything that
 * would touch real data waits for your OK, right in the chat. Click a step for its data; drag to pan, scroll or pinch to
 * zoom, the toolbar fits it. Mock run – replace it with your own events. Sits in the shared App Shell; icons from the
 * Hugeicons free set, the Google Sheets mark drawn inline.
 */

import { gridStep } from "./internal/canvas";
import "./conversation-to-workflow.css";
import { scheduleMotionFrame } from "@voidmix/ui/lib/motion-frame";

import { ControlButton } from "@voidmix/ui/ui/control-button";

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import CodeIcon from "@hugeicons/core-free-icons/CodeIcon";
import Navigation03Icon from "@hugeicons/core-free-icons/Navigation03Icon";
import FitToScreenIcon from "@hugeicons/core-free-icons/FitToScreenIcon";
import MinusSignIcon from "@hugeicons/core-free-icons/MinusSignIcon";
import PencilEdit02Icon from "@hugeicons/core-free-icons/PencilEdit02Icon";
import PlayIcon from "@hugeicons/core-free-icons/PlayIcon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import WorkflowSquare01Icon from "@hugeicons/core-free-icons/WorkflowSquare01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import LinkSquare02Icon from "@hugeicons/core-free-icons/LinkSquare02Icon";
import type { IconSvgElement } from "@hugeicons/react";
import { ChatComposer } from "@voidmix/ui/components/chat-composer";
import {
  WorkspaceShellScreen,
  Icon,
  Loading,
  Skeleton,
  Spinner,
  type WorkspaceShellScreenProps,
  type ShellChat,
} from "./workspace-shell";
import { recentChats } from "./internal/recent-chats";

import {
  GROUPS,
  STEPS,
  ORDER,
  PLACE,
  NARROW,
  LANES,
  EDGES,
  PARENT,
  SAMPLE_PROMPT,
  TITLE,
  DUR,
  TOOK,
  edgeCount,
  outputOf,
  inputOf,
  SHIFT_REQUESTS,
  MISSING_DETAILS,
  SHIFT_NOTICES,
  PLACEHOLDER,
  LIVE,
} from "./internal/workflow-example";
import { pixelPattern, WAVE } from "../../../../packages/ui/src/internal/pixel-pattern";
import { SlackLogo, SheetsLogo } from "../../../../packages/ui/src/internal/integration-logos";

/* ---------- Types ---------- */

export type WfStepState = "hidden" | "idle" | "running" | "done" | "warn" | "skipped";
export type WfMark = "sheets" | "agent" | "clock" | "code" | "slack" | "gmail";
/** One step of the workflow – where it sits and what it is */
export type WfStep = {
  id: string;
  group: string;
  title: string;
  /** The app or model, under the title */ sub: string;
  /** What it does, in a line */ task: string;
  mark: WfMark;
};
export type WfGroup = {
  id: string;
  label: string;
  /** The tag's colour */ tone: "blue" | "pink" | "violet" | "green" | "amber";
};
/** A table of items – what a step got or gave */
export type WfTable = { cols: string[]; rows: string[][] };
/** Something that waits for your OK, with the ways out */
export type WfBlock = {
  id: string;
  title: string;
  text: string;
  actions: { id: string; label: string; icon?: IconSvgElement; primary?: boolean }[];
};
export type WfMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  block?: WfBlock;
  resolved?: string;
  file?: { name: string; meta: string };
  suggestions?: string[];
};
export type WfRun = { mode: "sample" | "live"; status: "running" | "success" | "stopped" };

/* ---------- Marks ---------- */

/** The agent icon, as in Collaboration Stream – it twinkles while the agent writes */
function AgentMark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      className={"ui-caw-agent-mark grid flex-none gap-[1.5px] w-4 h-4"}
      data-busy={busy || undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}

const GmailLogo = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M2 6.5v11.8C2 19.2 2.8 20 3.7 20H7v-8.5z" />
    <path fill="#34A853" d="M17 20h3.3c.9 0 1.7-.8 1.7-1.7V6.5l-5 5z" />
    <path
      fill="#EA4335"
      d="M2 6.5 12 14l10-7.5V5.6C22 4 20.1 3 18.8 4L12 9 5.2 4C3.9 3 2 4 2 5.6z"
    />
    <path fill="#FBBC04" d="M17 11.5 22 7.7V5.6c0-1.6-1.9-2.6-3.2-1.6L17 5.3z" />
  </svg>
);
/** A step's mark on its white tile: the app's logo, the agent's pixels, or a line icon */
function StepMark({ step, busy }: { step: WfStep; busy?: boolean }) {
  return (
    <span
      className={"ui-caw-tile grid flex-none place-items-center w-[22px] h-[22px] rounded-[6px]"}
    >
      {step.mark === "sheets" ? (
        <SheetsLogo />
      ) : step.mark === "slack" ? (
        <SlackLogo />
      ) : step.mark === "gmail" ? (
        <GmailLogo />
      ) : step.mark === "agent" ? (
        <AgentMark id={step.id} busy={busy} />
      ) : (
        <Icon icon={step.mark === "clock" ? Clock01Icon : CodeIcon} size={13} />
      )}
    </span>
  );
}

/* ---------- The light along a line toward a running step: Agent Run's light ---------- */

const LIGHT = 44;
const LAYERS = 8;
function FlowLight({ d }: { d: string }) {
  const refs = useRef<(SVGPathElement | null)[]>([]);
  useEffect(() => {
    const layer = refs.current.filter(Boolean) as SVGPathElement[];
    if (!layer.length || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const len = layer[0].getTotalLength();
    const ms = Math.max(700, Math.min(1400, len * 6));
    const anims = layer.map((el, k) => {
      const l = (LIGHT * (LAYERS - k)) / LAYERS;
      el.style.strokeDasharray = `${l} ${len + LIGHT * 2}`;
      const at = (c: number) => -(c - l / 2);
      return el.animate(
        [
          { strokeDashoffset: at(-LIGHT / 2), opacity: 1 },
          { strokeDashoffset: at(len + LIGHT / 2), opacity: 0, offset: 0.72 },
          { strokeDashoffset: at(len + LIGHT / 2), opacity: 0 },
        ],
        {
          duration: ms / 0.72,
          iterations: Infinity,
          easing: "cubic-bezier(0.45, 0, 0.3, 1)",
          fill: "both",
        },
      );
    });
    return () => anims.forEach((a) => a.cancel());
  }, [d]);
  return (
    <g className="ui-caw-light">
      {Array.from({ length: LAYERS }, (_, k) => (
        <path
          key={k}
          ref={(el) => {
            refs.current[k] = el;
          }}
          d={d}
        />
      ))}
    </g>
  );
}

/* ---------- Layout: columns left to right, a branch drops to a second row – stacked on narrow screens ---------- */

/** Agent Tree's card: 224 wide, fixed tall – 10 · head 22 · 6 · task 16 · 6 · meta 20 · 8 */
const NODE_W = 224;
const NODE_H = 88;
/** The group's name above its first card */
const HEAD = 26;
/** Room between two steps – enough for the count over the line – and a little more between groups */
const GAP = 72;
const GROUP_GAP = 96;
/** Between the rows of a branch */
const ROW_GAP = 40;
/** Narrow: the lane on the left a branch runs down */
const LANE = 30;
type Pt = [number, number];
type Edge = {
  id: string;
  from: string;
  to: string;
  branch?: string;
  d: string;
  mid: Pt | null;
  ends: Pt[];
};

const layoutOf = (narrow: boolean) => {
  const pos = new Map<string, { x: number; y: number }>();
  const labels: { id: string; label: string; x: number; y: number; w: number }[] = [];
  const groupOf = (id: string) => STEPS.find((s) => s.id === id)!.group;
  if (narrow) {
    // One below the other in run order; a group's name over its first card
    let y = 0;
    let last = "";
    for (const s of NARROW.map((id) => STEPS.find((x) => x.id === id)!)) {
      if (s.group !== last) {
        if (last) y += 16;
        labels.push({
          id: s.group,
          label: GROUPS.find((g) => g.id === s.group)!.label,
          x: LANE,
          y,
          w: NODE_W,
        });
        y += HEAD;
        last = s.group;
      }
      pos.set(s.id, { x: LANE, y });
      y += NODE_H + GAP - 16;
    }
  } else {
    const cols = Math.max(...Object.values(PLACE).map((p) => p.col)) + 1;
    const colX: number[] = [];
    for (let c = 0; c < cols; c++) {
      const g = groupOf(
        Object.keys(PLACE).find((id) => PLACE[id].col === c && PLACE[id].row === 0)!,
      );
      const prev = c
        ? groupOf(Object.keys(PLACE).find((id) => PLACE[id].col === c - 1 && PLACE[id].row === 0)!)
        : g;
      colX.push(c ? colX[c - 1] + NODE_W + (g === prev ? GAP : GROUP_GAP) : 0);
    }
    const rowY = (r: number) => HEAD + r * (NODE_H + ROW_GAP + HEAD);
    for (const s of STEPS) pos.set(s.id, { x: colX[PLACE[s.id].col], y: rowY(PLACE[s.id].row) });
    for (const g of GROUPS) {
      const first = STEPS.filter((s) => s.group === g.id)
        .map((s) => pos.get(s.id)!)
        .sort((a, b) => a.y - b.y || a.x - b.x)[0];
      if (first)
        labels.push({ id: g.id, label: g.label, x: first.x, y: first.y - HEAD, w: NODE_W });
    }
  }
  const r = 8;
  const edges: Edge[] = EDGES.map((e) => {
    const a = pos.get(e.from)!;
    const b = pos.get(e.to)!;
    if (narrow) {
      const x = a.x + NODE_W / 2;
      const next = NARROW.indexOf(e.to) === NARROW.indexOf(e.from) + 1;
      if (next)
        return {
          ...e,
          d: `M${x} ${a.y + NODE_H}V${b.y}`,
          mid: [x, (a.y + NODE_H + b.y) / 2],
          ends: [
            [x, a.y + NODE_H],
            [x, b.y],
          ],
        };
      // A branch further down: out of the card's left side, down the lane, back in from the left
      const y1 = a.y + NODE_H / 2;
      const y2 = b.y + NODE_H / 2;
      const l = LANE - 12 - (LANES[e.id] ?? 0) * 9;
      return {
        ...e,
        d: `M${a.x} ${y1}H${l + r}Q${l} ${y1} ${l} ${y1 + r}V${y2 - r}Q${l} ${y2} ${l + r} ${y2}H${b.x}`,
        mid: null,
        ends: [
          [a.x, y1],
          [b.x, y2],
        ],
      };
    }
    const x1 = a.x + NODE_W;
    const y1 = a.y + NODE_H / 2;
    const y2 = b.y + NODE_H / 2;
    if (Math.abs(y1 - y2) < 1)
      return {
        ...e,
        d: `M${x1} ${y1}H${b.x}`,
        mid: [(x1 + b.x) / 2, y1],
        ends: [
          [x1, y1],
          [b.x, y2],
        ],
      };
    // A branch to another row: across, a rounded turn down, a rounded turn back in
    const xm = x1 + 22;
    const s = Math.sign(y2 - y1);
    return {
      ...e,
      d: `M${x1} ${y1}H${xm - r}Q${xm} ${y1} ${xm} ${y1 + s * r}V${y2 - s * r}Q${xm} ${y2} ${xm + r} ${y2}H${b.x}`,
      mid: [(xm + b.x) / 2 + 4, y2],
      ends: [
        [x1, y1],
        [b.x, y2],
      ],
    };
  });
  const w = Math.max(...[...pos.values()].map((p) => p.x + NODE_W));
  const h = Math.max(...[...pos.values()].map((p) => p.y + NODE_H));
  return { pos, frames: labels, edges, w, h };
};

/* ---------- Text: **bold**, `code` and numbered lines ---------- */

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4)
      return <b key={i}>{part.slice(2, -2)}</b>;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2)
      return <code key={i}>{part.slice(1, -1)}</code>;
    // Half-written markers while the words arrive stay out of sight
    return part.replace(/\*\*|`/g, "");
  });
}
function Rich({ text, caret }: { text: string; caret?: boolean }) {
  const lines = text.split("\n");
  const out: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = () => {
    if (list.length) out.push(<ol key={`l${out.length}`}>{list}</ol>);
    list = [];
  };
  lines.forEach((line, i) => {
    const last = i === lines.length - 1;
    const tail =
      last && caret ? (
        <span
          className={"ui-caw-caret inline-block w-1.5 h-[13px] ml-0.5 rounded-[1px]"}
          aria-hidden="true"
        />
      ) : null;
    const item = line.match(/^\d+\.\s+(.*)$/);
    if (item) {
      list.push(
        <li key={i} dir="auto">
          {inline(item[1])}
          {tail}
        </li>,
      );
      return;
    }
    flush();
    out.push(
      <p key={i} dir="auto">
        {inline(line)}
        {tail}
      </p>,
    );
  });
  flush();
  return <>{out}</>;
}

/* ---------- Screen ---------- */

export type ConversationToWorkflowScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  /** The workspace in the sidebar */
  workspace?: string;
  /** The prompt the screen opens with – the sample build plays it (leave empty to start without a workflow) */
  prompt?: string;
  /** Called when a prompt is sent – build your workflow here */
  onPrompt?: (prompt: string) => void;
  /** Called when a test run starts – "sample" uses made-up rows, "live" touches real data */
  onRun?: (mode: WfRun["mode"]) => void;
  /** Called when a question in the chat is answered */
  onResolve?: (block: string, action: string) => void;
  /** Called when Publish is pressed */
  onPublish?: () => void;
  /** The chats in the sidebar */
  chats?: ShellChat[];
  /** Gray lines in the chat, gray steps on the canvas */
  loading?: boolean;
  /** No workflow yet – the assistant offers a first prompt */
  empty?: boolean;
};

/* ---------- The sheet the workflow reads and writes – opens over the canvas from the chat or the logs ---------- */

type SheetRow = {
  n: string;
  date: string;
  platform: string;
  topic: string;
  content: string;
  status: string;
  /** Changed by the live run */ changed?: boolean;
};
const SHEET_COLS: { key: keyof Omit<SheetRow, "n" | "changed">; label: string }[] = [
  { key: "date", label: "Queued at" },
  { key: "platform", label: "Team" },
  { key: "topic", label: "Topic" },
  { key: "content", label: "Details or notice" },
  { key: "status", label: "Status" },
];
/** The roster shows open requests, then the notices queued by the demo. */
const sheetRows = (written: boolean): SheetRow[] => [
  ...SHIFT_REQUESTS.map((i, k) => ({
    n: i.row,
    date: written ? "2026-09-17 08:45" : "",
    platform: "Volunteers",
    topic: i.topic,
    content: written ? SHIFT_NOTICES[k] : i.brief,
    status: written ? "Queued" : "Open",
    changed: written,
  })),
  {
    n: "4",
    date: "2026-09-10 08:45",
    platform: "Volunteers",
    topic: "Previous welcome desk",
    content:
      "Welcome desk · Saturday 09:30–12:00 · Studio entrance. Check in visitors and distribute the route maps.",
    status: "Sent",
  },
  {
    n: "5",
    date: "",
    platform: "Coordinators",
    topic: "Inventory planning",
    content: "Count the workshop supplies and set aside kits for both shifts.",
    status: "Draft",
  },
  {
    n: MISSING_DETAILS.row,
    date: "",
    platform: "Volunteers",
    topic: MISSING_DETAILS.topic,
    content: "",
    status: "Open",
  },
];

function SheetPanel({ written, onClose }: { written: boolean; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => close.current?.focus(), []);
  const rows = sheetRows(written);
  return (
    <div
      className={
        "ui-caw-sheet absolute z-20 top-2 right-2 bottom-2 flex flex-col min-w-0 overflow-hidden"
      }
      role="dialog"
      aria-label="Staffing roster"
      onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), onClose())}
    >
      <header className={"ui-caw-sheet__head flex flex-none items-center gap-2.5 h-[52px]"}>
        <span
          className={
            "ui-caw-tile grid flex-none place-items-center w-[22px] h-[22px] rounded-[6px]"
          }
        >
          <SheetsLogo />
        </span>
        <span className={"ui-caw-sheet__title grid flex-1 min-w-0"}>
          <b>Staffing roster</b>
          <small>
            {written
              ? "Google Sheets · 2 rows updated just now"
              : "Google Sheets · read by Weekend shift notices"}
          </small>
        </span>
        <span className={"ui-caw-sheet__actions flex flex-none gap-0.5"}>
          <ControlButton
            type="button"
            className={"ui-caw-icon relative grid place-items-center w-7 h-7"}
            aria-label={copied ? "Link copied" : "Copy link"}
            data-tip={copied ? "Copied" : "Copy link"}
            onClick={() => (setCopied(true), window.setTimeout(() => setCopied(false), 1400))}
          >
            <Icon icon={copied ? Tick02Icon : Copy01Icon} size={15} />
          </ControlButton>
          <ControlButton
            type="button"
            className={"ui-caw-icon relative grid place-items-center w-7 h-7"}
            aria-label="Open in Google Sheets"
            data-tip="Open in Sheets"
          >
            <Icon icon={LinkSquare02Icon} size={15} />
          </ControlButton>
          <ControlButton
            ref={close}
            type="button"
            className={"ui-caw-icon relative grid place-items-center w-7 h-7"}
            aria-label="Close"
            data-tip="Close"
            onClick={onClose}
          >
            <Icon icon={Cancel01Icon} size={15} />
          </ControlButton>
        </span>
      </header>
      <div className={"ui-caw-sheet__body flex-1 min-h-0 overflow-auto"}>
        <table className={"ui-caw-sheet__table min-w-full text-[13px] leading-[18px]"}>
          <thead>
            <tr>
              <th scope="col" aria-label="Row" />
              {SHEET_COLS.map((c) => (
                <th key={c.key} scope="col" data-col={c.key}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.n} data-changed={r.changed || undefined}>
                <th scope="row" className={"ui-caw-num tabular-nums"}>
                  {r.n}
                </th>
                {SHEET_COLS.map((c) => {
                  const v = r[c.key];
                  const changed = r.changed && c.key !== "platform" && c.key !== "topic";
                  return (
                    <td key={c.key} data-col={c.key} data-changed={changed || undefined}>
                      {c.key === "status" ? (
                        <span
                          className={
                            "ui-caw-chip inline-flex flex-none items-center gap-1 h-5 px-1.5 py-0 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--ui-shell-chip)] text-[11px] font-medium leading-4 whitespace-nowrap [color:var(--ui-shell-muted)]"
                          }
                          data-status={
                            v === "Queued" || v === "Sent"
                              ? "done"
                              : v === "Open"
                                ? "live"
                                : undefined
                          }
                        >
                          {v}
                        </span>
                      ) : v ? (
                        <span className={"ui-caw-sheet__cell"} title={v} dir="auto">
                          {v}
                        </span>
                      ) : (
                        <span className={"ui-caw-sheet__empty"}>–</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <footer
        className={
          "ui-caw-sheet__foot flex flex-none items-center gap-2 min-h-10 px-3.5 py-2.5 leading-4 text-[12px]"
        }
      >
        {written ? (
          <>
            <i aria-hidden="true" />
            Changed by Weekend shift notices – Thu 17 Sep, 08:45
          </>
        ) : (
          "Open requests are read every Thursday at 08:30"
        )}
      </footer>
    </div>
  );
}

/* ---------- Splitters: drag a line (or use the arrow keys) to give a pane more or less room, as the sidebar's edge ---------- */

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/**
 * A line between two panes. `axis` "x" moves a vertical line left and right, "y" a horizontal one up and down;
 * `sign` -1 when the pane it sizes grows the other way (the logs grow upward). `limits` is read when a drag starts,
 * so the bounds follow the room there is. A double click goes back to the default.
 */
function Splitter({
  axis,
  label,
  value,
  sign = 1,
  limits,
  onChange,
  onDrag,
  className,
}: {
  axis: "x" | "y";
  label: string;
  value: number;
  sign?: 1 | -1;
  limits: () => [number, number];
  onChange: (v: number | null) => void;
  onDrag: (on: boolean) => void;
  className: string;
}) {
  const start = useRef<{ p: number; v: number; scale: number; lo: number; hi: number } | null>(
    null,
  );
  const [dragging, setDragging] = useState(false);
  const [lo, hi] = dragging && start.current ? [start.current.lo, start.current.hi] : limits();
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const scale =
      axis === "x" ? r.height / (el.offsetHeight || 1) : r.width / (el.offsetWidth || 1);
    const [l, h] = limits();
    start.current = {
      p: axis === "x" ? e.clientX : e.clientY,
      v: value,
      scale: scale || 1,
      lo: l,
      hi: h,
    };
    el.setPointerCapture(e.pointerId);
    e.preventDefault();
    setDragging(true);
    onDrag(true);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    const d = ((axis === "x" ? e.clientX : e.clientY) - s.p) / s.scale;
    onChange(clamp(Math.round(s.v + d * sign), s.lo, s.hi));
  };
  const up = () => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    onDrag(false);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 48 : 16;
    const fwd = axis === "x" ? "ArrowRight" : "ArrowDown";
    const back = axis === "x" ? "ArrowLeft" : "ArrowUp";
    if (e.key === fwd || e.key === back) {
      e.preventDefault();
      onChange(clamp(value + (e.key === fwd ? step : -step) * sign, lo, hi));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      onChange(e.key === "Home" ? lo : hi);
    }
  };
  return (
    <div
      className={`ui-caw-split absolute z-8 [touch-action:none] ${className}`}
      data-axis={axis}
      role="separator"
      aria-orientation={axis === "x" ? "vertical" : "horizontal"}
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={Math.round(lo)}
      aria-valuemax={Math.round(hi)}
      aria-keyshortcuts={
        axis === "x" ? "ArrowLeft ArrowRight Home End" : "ArrowUp ArrowDown Home End"
      }
      tabIndex={0}
      data-dragging={dragging || undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onDoubleClick={() => onChange(null)}
      onKeyDown={key}
    />
  );
}

/** The panes' bounds: chat 300–560 (the canvas keeps 360), logs 120 up to the canvas keeping 180, steps list 180–360 */
const CHAT = { min: 300, max: 560, keep: 360 };
const LOGS = { min: 120, keep: 180 };
const LIST = { min: 180, max: 360, keep: 280 };

type View = { x: number; y: number; k: number };
const STEP_STATUS: Record<WfStepState, string> = {
  hidden: "",
  idle: "Ready",
  running: "Running",
  done: "Done",
  warn: "Needs fix",
  skipped: "Skipped",
};
type Beat = { at: number; run: () => void };
const fresh = (): Record<string, WfStepState> =>
  Object.fromEntries(ORDER.map((id) => [id, "hidden"]));

export function ConversationToWorkflowScreen({
  workspace = "Northwind",
  prompt,
  onPrompt,
  onRun,
  onResolve,
  onPublish,
  chats,
  loading = false,
  empty = false,
  ...props
}: ConversationToWorkflowScreenProps) {
  const [states, setStates] = useState<Record<string, WfStepState>>(fresh);
  const statesRef = useRef(states);
  statesRef.current = states;
  /** What left each step in the last run – the label on its outgoing line */
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [run, setRun] = useState<WfRun | null>(null);
  const [fixed, setFixed] = useState(false);
  /** The fix as the last run saw it – the logs show that run's data */
  const [ranFixed, setRanFixed] = useState(false);
  const [messages, setMessages] = useState<WfMessage[]>([]);
  const [writing, setWriting] = useState<{ id: string; shown: number } | null>(null);
  const [sel, setSel] = useState<string>("trigger");
  const [io, setIo] = useState<"input" | "output">("output");
  const [logsOpen, setLogsOpen] = useState(true);
  const [published, setPublished] = useState(false);
  /** The sheet open over the canvas, and whether the live run wrote to it */
  const [sheet, setSheet] = useState(false);
  const [written, setWritten] = useState(false);
  const sheetFrom = useRef<HTMLElement | null>(null);
  const openSheet = (e: { currentTarget: HTMLElement }) => {
    sheetFrom.current = e.currentTarget;
    setSheet(true);
  };
  const closeSheet = () => {
    setSheet(false);
    sheetFrom.current?.focus();
  };
  const [flash, setFlash] = useState<string[]>([]);
  const [focused, setFocused] = useState<string | null>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const [glide, setGlide] = useState(false);
  const [pane, setPane] = useState<"chat" | "run">("chat");
  const [narrow, setNarrow] = useState(false);
  /** Sizes dragged by hand – null keeps the default (and its breakpoints) */
  const [chatW, setChatW] = useState<number | null>(null);
  const [logsH, setLogsH] = useState<number | null>(null);
  const [listW, setListW] = useState<number | null>(null);
  const [resizing, setResizing] = useState<"x" | "y" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const work = useRef<HTMLElement>(null);
  const logs = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const runId = useRef(0);
  const drag = useRef<{ x: number; y: number; v: View; moved: boolean } | null>(null);

  const { pos, frames, edges, w: mapW, h: mapH } = useMemo(() => layoutOf(narrow), [narrow]);
  const byId = useMemo(() => new Map(STEPS.map((s) => [s.id, s])), []);
  const built = ORDER.some((id) => states[id] !== "hidden");
  const running = run?.status === "running";
  const waiting = messages.find((m) => m.block && !m.resolved);

  /* ----- The script: beats on timers; a question pauses it until it's answered ----- */
  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  const play = (beats: Beat[]) => {
    const my = runId.current;
    for (const b of beats)
      timers.current.push(
        window.setTimeout(() => {
          if (my === runId.current) b.run();
        }, b.at),
      );
  };
  const say = (text: string, extra: Partial<WfMessage> = {}) => {
    const id = `a${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
    setMessages((m) => [...m, { id, role: "assistant", text, ...extra }]);
    setWriting({ id, shown: 0 });
  };
  /*
   * The camera: cards at a readable size – never bigger than the chat's text (zoom at most 1), about three cards in view
   * (more on big screens, a little less on small ones), the whole workflow when it fits. When a card appears or starts
   * running the canvas glides to it, so it and its neighbours are in focus. A zoom of your own is kept – then it only pans.
   */
  const viewRef = useRef(view);
  viewRef.current = view;
  const posRef = useRef(pos);
  posRef.current = pos;
  const mapRef = useRef({ w: mapW, h: mapH });
  mapRef.current = { w: mapW, h: mapH };
  const focusId = useRef("trigger");
  const manualZoom = useRef(false);
  /** Follow the run (the canvas glides to each new or running card) or move freely – dragging the canvas lets go of it */
  const [follow, setFollow] = useState(true);
  const followRef = useRef(follow);
  followRef.current = follow;
  const PAD = { l: 24, r: 24, t: 56, b: 64 };
  const readableK = (w: number, h: number) => {
    const { w: mw, h: mh } = mapRef.current;
    if (mh > mw) return Math.min(1, (w - 48) / mw);
    const all = Math.min((w - PAD.l - PAD.r) / mw, (h - PAD.t - PAD.b) / mh);
    const three = (w - PAD.l - PAD.r) / (3 * NODE_W + 2 * GAP);
    return Math.min(1, Math.max(all, three, 0.8));
  };
  /** Where the view goes so a point sits in the middle – but never past the workflow's ends; a workflow that fits is centred */
  const axis = (size: number, a: number, b: number, map: number, center: number) => {
    const room = size - a - b;
    if (map <= room) return a + (room - map) / 2;
    return Math.min(a, Math.max(a + room - map, a + room / 2 - center));
  };
  const focus = (id = focusId.current, animate = true, overview = false) => {
    focusId.current = id;
    const el = stage.current;
    const p = posRef.current.get(id);
    if (!el || !p || !el.clientWidth) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const { w: mw, h: mh } = mapRef.current;
    const k = overview
      ? Math.min(1, (w - PAD.l - PAD.r) / mw, mh > mw ? 1 : (h - PAD.t - PAD.b) / mh)
      : manualZoom.current
        ? viewRef.current.k
        : readableK(w, h);
    const next = {
      k,
      x: axis(w, PAD.l, PAD.r, mw * k, (p.x + NODE_W / 2) * k),
      y: axis(h, PAD.t, PAD.b, mh * k, (p.y + NODE_H / 2) * k),
    };
    const v = viewRef.current;
    if (Math.abs(next.x - v.x) < 1 && Math.abs(next.y - v.y) < 1 && Math.abs(next.k - v.k) < 0.001)
      return;
    setGlide(animate);
    setView(next);
    if (animate) window.setTimeout(() => setGlide(false), 620);
  };
  const setState = (id: string, s: WfStepState) => {
    setStates((m) => ({ ...m, [id]: s }));
    // A new card, or one that starts running: bring it into focus
    if (s === "running" || s === "warn" || (s === "idle" && statesRef.current[id] === "hidden")) {
      if (followRef.current) focus(id);
      else focusId.current = id;
    }
  };
  const blink = (ids: string[]) => {
    setFlash(ids);
    window.setTimeout(() => setFlash((f) => (f === ids ? [] : f)), 1600);
  };

  /** Run through the workflow and route the notices through validation. */
  const runBeats = (t0: number, mode: WfRun["mode"], isFixed: boolean, notifyHost = false) => {
    const counted = edgeCount(isFixed);
    const branch = isFixed ? "save" : "review";
    const beats: Beat[] = [
      {
        at: t0,
        run: () => {
          if (notifyHost) onRun?.(mode);
          setRun({ mode, status: "running" });
          setRanFixed(isFixed);
          setCounts({});
          setStates(Object.fromEntries(ORDER.map((id) => [id, "idle"])));
          setSel("trigger");
          setLogsOpen(true);
        },
      },
    ];
    let t = t0 + 250;
    for (const id of ["trigger", "read", "write", "check", branch]) {
      // Requests without details follow the separate branch.
      if (id === "write") {
        beats.push({ at: t, run: () => setState("ask", "running") });
        beats.push({ at: t + DUR.ask, run: () => setState("ask", "done") });
      }
      beats.push({ at: t, run: () => setState(id, "running") });
      t += DUR[id];
      beats.push({
        at: t,
        run: () => {
          setState(id, id === "check" && !isFixed ? "warn" : "done");
          const out = EDGES.filter((e) => e.from === id && counted[e.id]);
          if (out.length)
            setCounts((c) => ({
              ...c,
              ...Object.fromEntries(out.map((e) => [e.id, counted[e.id]])),
            }));
          // The other branch gets nothing
          if (id === "check") setState(isFixed ? "review" : "save", "skipped");
          setSel(id);
        },
      });
      t += 120;
    }
    beats.push({ at: t, run: () => setRun({ mode, status: isFixed ? "success" : "stopped" }) });
    return { beats, end: t, ok: isFixed };
  };

  const build = (text: string, notifyHost = true) => {
    clear();
    // A new workflow: back to the readable zoom, starting at the first card
    manualZoom.current = false;
    focusId.current = "trigger";
    setFollow(true);
    followRef.current = true;
    runId.current += 1;
    setStates(fresh());
    setCounts({});
    setRun(null);
    setFixed(false);
    setRanFixed(false);
    setPublished(false);
    setWritten(false);
    setSheet(false);
    setSel("trigger");
    setMessages([{ id: `u${Date.now()}`, role: "user", text }]);
    if (notifyHost) onPrompt?.(text);
    const beats: Beat[] = [
      {
        at: 400,
        run: () =>
          say(
            "**Ingest** reads open shifts from the roster each Thursday. Missing details go to **Follow-up**. **Draft** prepares notices and validates the required fields. **Queue** updates the roster; **Review** sends any exceptions to the coordinator.",
          ),
      },
    ];
    ORDER.forEach((id, i) => beats.push({ at: 1500 + i * 480, run: () => setState(id, "idle") }));
    beats.push({
      at: 1500 + ORDER.length * 480 + 300,
      run: () =>
        say(
          "The seven steps are in place. I’ll test with **sample rows** before updating the sample roster.",
        ),
    });
    const first = runBeats(1500 + ORDER.length * 480 + 1500, "sample", false);
    beats.push(...first.beats);
    // Explain the field mismatch and retry after fixing it.
    const t = first.end + 500;
    beats.push({
      at: t,
      run: () =>
        say(
          "Both notices went to **Review**. The draft was reading an old `description` field, so role, time, and location came through empty. I mapped it to **Details** and set **Queue** to update by row number. Testing again.",
        ),
    });
    beats.push({
      at: t + 2600,
      run: () => {
        setFixed(true);
        blink(["write", "save"]);
      },
    });
    const second = runBeats(t + 3600, "sample", true);
    beats.push(...second.beats);
    beats.push({
      at: second.end + 500,
      run: () =>
        say(
          "Both notices now pass the field check. The photography shift remains open because its coordinator still needs to supply a time and location.",
          { block: LIVE },
        ),
    });
    play(beats);
  };

  const live = () => {
    clear();
    runId.current += 1;
    const r = runBeats(200, "live", true, true);
    play([
      ...r.beats,
      { at: r.end, run: () => setWritten(true) },
      {
        at: r.end + 500,
        run: () =>
          say(
            "Two notices are queued in the sample roster. The help desk is on Saturday at 10:00 and the kit return is on Sunday at 15:00.",
            {
              file: { name: "Staffing roster", meta: "2 rows updated" },
              suggestions: [
                "Add a backup for the help desk",
                "Notify the coordinator about missing details",
              ],
            },
          ),
      },
    ]);
  };

  /** An answer in the chat – it shows on the question it answers */
  const resolve = (m: WfMessage, action: string) => {
    if (!m.block) return;
    const label = m.block.actions.find((a) => a.id === action)?.label ?? action;
    onResolve?.(m.block.id, action);
    setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, resolved: label } : x)));
    if (action === "live") live();
    else
      play([
        {
          at: 300,
          run: () =>
            say(
              "Okay – nothing was written. Publish it whenever you're ready, or run the live test from here.",
              { suggestions: ["Run the live test", "Add a backup for the help desk"] },
            ),
        },
      ]);
  };
  const suggest = (s: string) => {
    if (s === "Run the live test") {
      setMessages((m) => [...m, { id: `u${Date.now()}`, role: "user", text: s }]);
      live();
    } else build(s);
  };
  /** Test workflow on the canvas: a quiet run on sample rows – only the canvas and the logs move */
  const test = () => {
    if (!built || running) return;
    clear();
    runId.current += 1;
    play(runBeats(0, "sample", fixed, true).beats);
  };

  useEffect(() => {
    if (!loading && !empty && prompt) build(prompt, false);
    else {
      clear();
      runId.current += 1;
      setStates(fresh());
      setRun(null);
      setCounts({});
      setMessages(
        !loading
          ? [
              {
                id: "e0",
                role: "assistant",
                text: "Describe a repeatable task. You can inspect each step and test it with sample data before applying its changes.",
                suggestions: [SAMPLE_PROMPT, "Ask the coordinator when a shift has no location"],
              },
            ]
          : [],
      );
    }
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, empty, prompt]);

  /* ----- The thread: words arrive a few at a time, the view follows ----- */
  useEffect(() => {
    const el = thread.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, writing]);
  useEffect(() => {
    if (!writing) return;
    const m = messages.find((x) => x.id === writing.id);
    if (!m || writing.shown >= m.text.split(" ").length) return setWriting(null);
    const t = window.setTimeout(
      () => setWriting((w) => (w ? { ...w, shown: w.shown + 3 } : w)),
      55,
    );
    return () => window.clearTimeout(t);
  }, [writing, messages]);

  /* ----- The canvas: fit, pan, zoom ----- */
  /** Fit to view: the whole workflow at once – a zoom of your own from then on */
  const fit = (animate = true) => {
    manualZoom.current = true;
    focus(focusId.current, animate, true);
  };
  /** The toggle: on again, back to the readable zoom and to the card the run is at */
  const toggleFollow = () => {
    const on = !followRef.current;
    setFollow(on);
    followRef.current = on;
    if (on) {
      manualZoom.current = false;
      focus(focusId.current);
    }
  };
  const fitted = useRef(false);
  useLayoutEffect(() => {
    if (fitted.current || loading || !stage.current?.clientWidth) return;
    fitted.current = true;
    focus(focusId.current, false);
  });
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let wasNarrow: boolean | null = null;
    const ro = new ResizeObserver(() => {
      const n = el.clientWidth < 560;
      setNarrow(n);
      // Moving freely: the view stays where you left it, unless the layout itself changes
      if (followRef.current || n !== wasNarrow) focus(focusId.current, false);
      wasNarrow = n;
    });
    ro.observe(el);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        const px = e.clientX - r.left;
        const py = e.clientY - r.top;
        manualZoom.current = true;
        setView((v) => {
          const k = Math.max(0.35, Math.min(2, v.k * Math.exp(-e.deltaY * 0.01)));
          return { k, x: px - (px - v.x) * (k / v.k), y: py - (py - v.y) * (k / v.k) };
        });
      } else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      ro.disconnect();
      el.removeEventListener("wheel", wheel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, mapW, mapH]);
  useEffect(() => {
    if (pane === "run") scheduleMotionFrame(() => focus(focusId.current, false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pane, logsOpen]);
  const zoom = (f: number) => {
    const el = stage.current;
    if (!el) return;
    const cx = el.clientWidth / 2;
    const cy = el.clientHeight / 2;
    manualZoom.current = true;
    setGlide(true);
    setView((v) => {
      const k = Math.max(0.35, Math.min(2, v.k * f));
      return { k, x: cx - (cx - v.x) * (k / v.k), y: cy - (cy - v.y) * (k / v.k) };
    });
    window.setTimeout(() => setGlide(false), 320);
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, .ui-caw-node, .ui-caw-tb")) return;
    // No text selection anywhere while the canvas is dragged
    e.preventDefault();
    drag.current = { x: e.clientX, y: e.clientY, v: view, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
    if (!d.moved && followRef.current) setFollow(false);
    d.moved = true;
    setView({ ...d.v, x: d.v.x + e.clientX - d.x, y: d.v.y + e.clientY - d.y });
  };
  const onUp = () => {
    drag.current = null;
  };

  /* ----- Steps: one Tab stop, arrows along the flow, Enter shows its data ----- */
  const visible = ORDER.filter((id) => states[id] !== "hidden");
  const tabId = focused && visible.includes(focused) ? focused : visible[0];
  const pick = (id: string) => {
    setSel(id);
    setLogsOpen(true);
  };
  /** Arrow keys go to the nearest card in that direction, as it's drawn – along the flow and down into a branch; Home and End to the first and last */
  const onNodeKey = (e: KeyboardEvent<HTMLElement>, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      return pick(id);
    }
    let next: string | undefined;
    // In drawing order: left to right, top to bottom
    const drawn = [...visible].sort(
      (a, b) => pos.get(a)!.x - pos.get(b)!.x || pos.get(a)!.y - pos.get(b)!.y,
    );
    if (e.key === "Home") next = drawn[0];
    else if (e.key === "End") next = drawn[drawn.length - 1];
    else {
      const dir = (
        { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] } as Record<
          string,
          [number, number]
        >
      )[e.key];
      if (!dir) return;
      const a = pos.get(id)!;
      let best = Infinity;
      for (const o of visible) {
        if (o === id) continue;
        const b = pos.get(o)!;
        const along = (b.x - a.x) * dir[0] + (b.y - a.y) * dir[1];
        if (along <= 0) continue;
        const across = Math.abs((b.x - a.x) * dir[1]) + Math.abs((b.y - a.y) * dir[0]);
        const score = along + across * 2;
        if (score < best) ((best = score), (next = o));
      }
    }
    if (!next) return;
    e.preventDefault();
    setFocused(next);
    stage.current?.querySelector<HTMLElement>(`[data-step="${next}"]`)?.focus();
  };
  /** A card reached by keyboard that sits out of sight: the canvas glides to it */
  const onNodeFocus = (e: { currentTarget: HTMLElement }, id: string) => {
    setFocused(id);
    const el = stage.current;
    if (!el || !e.currentTarget.matches(":focus-visible")) return;
    const r = e.currentTarget.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    if (
      r.left < b.left + 8 ||
      r.right > b.right - 8 ||
      r.top < b.top + 48 ||
      r.bottom > b.bottom - 56
    )
      focus(id);
  };

  /* ----- The logs: the selected step's input or output in the last run ----- */
  const ranStates = ORDER.filter(
    (id) => states[id] !== "hidden" && states[id] !== "idle" && states[id] !== "skipped",
  );
  const selStep = byId.get(sel)!;
  const selState = states[sel];
  const prev = PARENT[sel];
  const table =
    !run ||
    selState === "idle" ||
    selState === "hidden" ||
    selState === "running" ||
    selState === "skipped"
      ? null
      : io === "output"
        ? outputOf(sel, ranFixed)
        : prev
          ? inputOf(sel, prev, ranFixed)
          : null;
  const total = run?.status === "success" ? "3.0s" : run?.status === "stopped" ? "2.9s" : "";

  const busy = !!writing || running;
  const last = messages[messages.length - 1];
  // The picked step stays in sight in the logs list, also while a run moves along
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const btn = list.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    const box = list.current;
    if (!btn || !box) return;
    const narrowList = box.scrollWidth > box.clientWidth + 1;
    if (narrowList) box.scrollTo({ left: btn.offsetLeft - 6, behavior: "smooth" });
    else if (
      btn.offsetTop < box.scrollTop ||
      btn.offsetTop + btn.offsetHeight > box.scrollTop + box.clientHeight
    )
      box.scrollTo({
        top:
          btn.offsetTop < box.scrollTop
            ? btn.offsetTop - 8
            : btn.offsetTop + btn.offsetHeight - box.clientHeight + 8,
        behavior: "smooth",
      });
  }, [sel, run]);

  return (
    <WorkspaceShellScreen
      active={TITLE}
      chats={chats ?? [{ id: "c-wf", title: TITLE, folder: "Q3 Campaign" }, ...recentChats]}
      sideCards={false}
      defaultCollapsed
      workspace={workspace}
      {...props}
    >
      <div
        ref={root}
        className={"ui-caw relative grid h-full min-h-0 overflow-hidden"}
        data-pane={pane}
        data-resizing={resizing || undefined}
        style={
          {
            ...(chatW !== null && { "--caw-chat-w": `${chatW}px` }),
            ...(logsH !== null && { "--caw-logs-h": `${logsH}px` }),
            ...(listW !== null && { "--caw-list-w": `${listW}px` }),
          } as CSSProperties
        }
      >
        <Splitter
          axis="x"
          className="ui-caw-split--chat"
          label="Resize the chat"
          value={
            chatW ?? root.current?.querySelector<HTMLElement>(".ui-caw-chat")?.offsetWidth ?? 380
          }
          limits={() => [
            CHAT.min,
            Math.max(CHAT.min, Math.min(CHAT.max, (root.current?.offsetWidth ?? 1200) - CHAT.keep)),
          ]}
          onChange={setChatW}
          onDrag={(on) => setResizing(on ? "x" : null)}
        />
        <h1 className={"ui-caw-sr absolute w-px h-px m-[-1px] overflow-hidden whitespace-nowrap"}>
          {TITLE}
        </h1>
        <div className={"ui-caw-switch hidden"} role="tablist" aria-label="View">
          {(["chat", "run"] as const).map((p) => (
            <ControlButton
              key={p}
              type="button"
              role="tab"
              aria-selected={pane === p}
              onClick={() => setPane(p)}
            >
              {p === "chat" ? "Chat" : "Workflow"}
              {p === "chat" && waiting && pane === "run" && (
                <i className="ui-caw-switch__dot" aria-label="Needs you" />
              )}
            </ControlButton>
          ))}
        </div>

        {/* ---------- Chat ---------- */}
        <section
          className={
            "ui-caw-chat flex flex-col min-w-0 min-h-0 [box-shadow:inset_-0.5px_0_0_var(--ui-shell-line-strong)]"
          }
          aria-label="Chat"
        >
          <header className={"ui-caw-chat__head flex flex-none items-center gap-2 h-12"}>
            <span className={"ui-caw-mark grid flex-none place-items-center w-6 h-6 rounded-[7px]"}>
              <AgentMark id="assistant" busy={busy} />
            </span>
            <b>Assistant</b>
            <span className={"ui-caw-chat__actions flex gap-0.5"}>
              <ControlButton
                type="button"
                className={"ui-caw-icon relative grid place-items-center w-7 h-7"}
                aria-label="History"
                data-tip="History"
              >
                <Icon icon={Clock01Icon} size={15} />
              </ControlButton>
              <ControlButton
                type="button"
                className={"ui-caw-icon relative grid place-items-center w-7 h-7"}
                aria-label="New chat"
                data-tip="New chat"
                onClick={() => build(prompt || SAMPLE_PROMPT)}
              >
                <Icon icon={PencilEdit02Icon} size={15} />
              </ControlButton>
            </span>
          </header>
          <div
            ref={thread}
            className={"ui-caw-thread min-h-0 overflow-y-auto flex gap-4"}
            aria-live="polite"
            aria-busy={busy || loading || undefined}
          >
            {loading ? (
              <Loading label="Loading the chat" className={"ui-caw-skel grid gap-2.5"}>
                <Skeleton width={220} height={30} radius={12} />
                {[290, 250, 270, 160].map((w, i) => (
                  <Skeleton key={i} width={w} height={9} />
                ))}
              </Loading>
            ) : (
              messages.map((m) => {
                if (m.role === "user")
                  return (
                    <div
                      key={m.id}
                      className={
                        "ui-caw-msg grid gap-2.5 text-[13px] leading-5 [color:var(--ui-shell-ink)] [animation:ui-caw-rise_260ms_var(--ui-shell-ease)_both] ui-caw-msg--user"
                      }
                      dir="auto"
                    >
                      {m.text}
                    </div>
                  );
                const isWriting = writing?.id === m.id;
                const text = isWriting
                  ? m.text.split(" ").slice(0, writing!.shown).join(" ")
                  : m.text;
                return (
                  <div
                    key={m.id}
                    className={
                      "ui-caw-msg grid gap-2.5 text-[13px] leading-5 [color:var(--ui-shell-ink)] [animation:ui-caw-rise_260ms_var(--ui-shell-ease)_both]"
                    }
                  >
                    <div className={"ui-caw-rich grid gap-2 min-w-0 wrap-anywhere"}>
                      <Rich text={text} caret={isWriting} />
                    </div>
                    {m.block && !isWriting && (
                      <div
                        className={"ui-caw-block grid gap-1"}
                        data-done={m.resolved ? "" : undefined}
                      >
                        {m.resolved ? (
                          <span
                            className={
                              "ui-caw-block__done inline-flex items-center gap-1.5 text-[12px]"
                            }
                          >
                            <Icon icon={Tick02Icon} size={13} />
                            {m.resolved}
                          </span>
                        ) : (
                          <>
                            <b>{m.block.title}</b>
                            <span>{m.block.text}</span>
                            <span
                              className={"ui-caw-actions flex flex-wrap gap-1.5 mt-0.5"}
                              role="group"
                              aria-label={m.block.title}
                            >
                              {m.block.actions.map((a) => (
                                <ControlButton
                                  key={a.id}
                                  type="button"
                                  className={
                                    "ui-caw-btn inline-flex items-center gap-1.5 h-7 px-2.5 py-0 text-[13px] font-medium whitespace-nowrap"
                                  }
                                  data-primary={a.primary || undefined}
                                  onClick={() => resolve(m, a.id)}
                                >
                                  {a.icon && <Icon icon={a.icon} size={14} />}
                                  {a.label}
                                </ControlButton>
                              ))}
                            </span>
                          </>
                        )}
                      </div>
                    )}
                    {m.file && !isWriting && (
                      <ControlButton
                        type="button"
                        className={
                          "ui-caw-file grid gap-x-2.5 items-center min-w-[240px] text-left"
                        }
                        aria-haspopup="dialog"
                        aria-expanded={sheet}
                        onClick={openSheet}
                      >
                        <span>
                          <SheetsLogo />
                        </span>
                        <b>{m.file.name}</b>
                        <small>{m.file.meta}</small>
                      </ControlButton>
                    )}
                    {m.suggestions && !isWriting && m === last && (
                      <ul className={"ui-caw-next grid p-0 list-none"}>
                        {m.suggestions.map((s) => (
                          <li key={s}>
                            <ControlButton type="button" onClick={() => suggest(s)}>
                              <Icon icon={ArrowRight01Icon} size={14} />
                              {s}
                            </ControlButton>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })
            )}
          </div>
          <div className={"ui-caw-composer flex-none"}>
            <ChatComposer
              placeholder="Ask anything or use / for commands…"
              tray={false}
              onSend={(t) => t.trim() && build(t.trim())}
            />
          </div>
        </section>

        {/* ---------- The workflow ---------- */}
        <section
          ref={work}
          className={"ui-caw-work relative grid min-w-0 min-h-0"}
          aria-label="Workflow"
          data-logs={logsOpen ? "open" : "closed"}
        >
          {logsOpen && !loading && (
            <Splitter
              axis="y"
              sign={-1}
              className="ui-caw-split--logs"
              label="Resize the logs"
              value={logsH ?? logs.current?.offsetHeight ?? 252}
              limits={() => [
                LOGS.min,
                Math.max(LOGS.min, (work.current?.offsetHeight ?? 600) - LOGS.keep),
              ]}
              onChange={setLogsH}
              onDrag={(on) => setResizing(on ? "y" : null)}
            />
          )}
          <div
            ref={stage}
            className={"ui-caw-stage relative min-h-0 overflow-hidden select-none cursor-grab"}
            data-glide={glide || undefined}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            style={
              {
                backgroundPosition: `${view.x}px ${view.y}px`,
                backgroundSize: `${gridStep(view.k)}px ${gridStep(view.k)}px`,
              } as CSSProperties
            }
          >
            <header
              className={
                "ui-caw-bar absolute top-2.5 left-2.5 right-2.5 z-6 flex items-center gap-2 pointer-events-none"
              }
              hidden={loading}
            >
              <span
                className={"ui-caw-path inline-flex items-center gap-1.5 min-w-0 h-7 text-[13px]"}
              >
                <Icon icon={WorkflowSquare01Icon} size={14} />
                <span>Personal</span>
                <i aria-hidden="true">/</i>
                <b dir="auto" title={built ? TITLE : undefined}>
                  {built ? TITLE : "New workflow"}
                </b>
              </span>
              <span className={"ui-caw-bar__gap flex-1"} />
              {waiting && (
                <span
                  className={
                    "ui-caw-chip inline-flex flex-none items-center gap-1 h-5 px-1.5 py-0 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--ui-shell-chip)] text-[11px] font-medium leading-4 whitespace-nowrap [color:var(--ui-shell-muted)] ui-caw-chip--bar"
                  }
                  data-status="warn"
                >
                  <Icon icon={Alert02Icon} size={12} />
                  Needs you
                </span>
              )}
              <ControlButton
                type="button"
                className={
                  "ui-caw-publish inline-flex flex-none items-center gap-1.5 h-7 px-2.5 py-0 text-[13px] font-medium"
                }
                data-done={published || undefined}
                disabled={!built}
                onClick={() => (setPublished(true), onPublish?.())}
              >
                {published && <Icon icon={Tick02Icon} size={14} />}
                {published ? "Published" : "Publish"}
              </ControlButton>
            </header>

            {!loading && !built && (
              /* No steps yet: a workflow of three loading cards, joined like the real ones – it fills in as the assistant builds */
              <div
                className={
                  "ui-caw-ghost absolute flex items-center justify-center pointer-events-none"
                }
              >
                <span
                  className={
                    "ui-caw-sr absolute w-px h-px m-[-1px] overflow-hidden whitespace-nowrap"
                  }
                >
                  No steps yet
                </span>
                {[0, 1, 2].map((i) => (
                  <Fragment key={i}>
                    {i > 0 && (
                      <span
                        className={"ui-caw-ghost__link relative flex-none w-12 h-[1.5px]"}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={
                        "ui-caw-node absolute z-3 grid [grid-template-rows:22px_16px_20px] gap-1.5 w-[224px] h-[88px] [padding:10px_10px_8px] [border-radius:calc(var(--ui-radius-lg,_10px)_-_2px)] [background:var(--ui-surface,_var(--ui-shell-card))] [box-shadow:var(--ui-shadow-card,_var(--caw-shadow))] cursor-pointer [animation:ui-caw-pop_360ms_var(--ui-shell-ease)_both] [transition:box-shadow_200ms_ease,_opacity_240ms_ease] ui-caw-ghost__card"
                      }
                      data-skel=""
                      aria-hidden="true"
                    >
                      <span className={"ui-caw-node__top flex items-center gap-2 min-w-0"}>
                        <Skeleton width={22} height={22} radius={6} />
                        <span className={"ui-caw-node__who grid flex-1 min-w-0"}>
                          <Skeleton width={[96, 110, 84][i]} height={8} />
                          <Skeleton width={[56, 64, 48][i]} height={6} />
                        </span>
                      </span>
                      <Skeleton width={[140, 124, 150][i]} height={7} />
                      <Skeleton width={64} height={7} />
                    </span>
                  </Fragment>
                ))}
              </div>
            )}

            <div
              className={"ui-caw-world absolute top-0 left-0 w-0 h-0"}
              style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}
            >
              {frames.map((f) => {
                const shown =
                  loading || STEPS.some((s) => s.group === f.id && states[s.id] !== "hidden");
                return shown ? (
                  <span
                    key={f.id}
                    className={"ui-caw-group absolute flex items-center h-5"}
                    style={{ left: f.x, top: f.y, width: f.w }}
                  >
                    {loading ? (
                      <Skeleton width={56} height={8} />
                    ) : (
                      <span
                        className="ui-caw-tag"
                        data-tone={GROUPS.find((g) => g.id === f.id)?.tone}
                        dir="auto"
                        title={f.label}
                      >
                        {f.label}
                      </span>
                    )}
                  </span>
                ) : null;
              })}
              <svg
                className={
                  "ui-caw-lines absolute top-0 left-0 w-px h-px overflow-visible pointer-events-none"
                }
                aria-hidden="true"
              >
                {edges.map((e) => {
                  if (!loading && states[e.to] === "hidden") return null;
                  const st = loading
                    ? "idle"
                    : counts[e.id]
                      ? "done"
                      : states[e.to] === "skipped"
                        ? "skipped"
                        : "idle";
                  return (
                    <g key={e.id} data-state={st}>
                      {/* Drawn in along its length (pathLength 1); a skipped branch dashed in real units */}
                      <path
                        className={"ui-caw-line fill-none"}
                        d={e.d}
                        pathLength={st === "skipped" ? undefined : 1}
                      />
                      {!loading && states[e.to] === "running" && <FlowLight d={e.d} />}
                    </g>
                  );
                })}
              </svg>
              {!loading &&
                edges.map((e) =>
                  e.mid && states[e.to] !== "hidden" && (counts[e.id] || e.branch) ? (
                    <span
                      key={e.id}
                      className={
                        "ui-caw-count absolute z-2 text-[11px] leading-[14px] whitespace-nowrap tabular-nums"
                      }
                      data-branch={!counts[e.id] || undefined}
                      style={{ left: e.mid[0], top: e.mid[1] }}
                    >
                      {counts[e.id] ?? e.branch}
                    </span>
                  ) : null,
                )}
              <div role="list" aria-label="Steps of the workflow">
                {STEPS.map((s) => {
                  const p = pos.get(s.id)!;
                  if (loading)
                    return (
                      <div
                        key={s.id}
                        className={
                          "ui-caw-node absolute z-3 grid [grid-template-rows:22px_16px_20px] gap-1.5 w-[224px] h-[88px] [padding:10px_10px_8px] [border-radius:calc(var(--ui-radius-lg,_10px)_-_2px)] [background:var(--ui-surface,_var(--ui-shell-card))] [box-shadow:var(--ui-shadow-card,_var(--caw-shadow))] cursor-pointer [animation:ui-caw-pop_360ms_var(--ui-shell-ease)_both] [transition:box-shadow_200ms_ease,_opacity_240ms_ease]"
                        }
                        data-skel=""
                        style={{ left: p.x, top: p.y }}
                      >
                        <span className={"ui-caw-node__top flex items-center gap-2 min-w-0"}>
                          <Skeleton width={22} height={22} radius={6} />
                          <span className={"ui-caw-node__who grid flex-1 min-w-0"}>
                            <Skeleton width={100} height={8} />
                            <Skeleton width={60} height={6} />
                          </span>
                        </span>
                        <Skeleton width={150} height={7} />
                        <Skeleton width={70} height={7} />
                      </div>
                    );
                  const st = states[s.id];
                  if (st === "hidden") return null;
                  return (
                    <div
                      key={s.id}
                      role="listitem"
                      tabIndex={tabId === s.id ? 0 : -1}
                      className={
                        "ui-caw-node absolute z-3 grid [grid-template-rows:22px_16px_20px] gap-1.5 w-[224px] h-[88px] [padding:10px_10px_8px] [border-radius:calc(var(--ui-radius-lg,_10px)_-_2px)] [background:var(--ui-surface,_var(--ui-shell-card))] [box-shadow:var(--ui-shadow-card,_var(--caw-shadow))] cursor-pointer [animation:ui-caw-pop_360ms_var(--ui-shell-ease)_both] [transition:box-shadow_200ms_ease,_opacity_240ms_ease]"
                      }
                      data-step={s.id}
                      data-state={st}
                      data-selected={run && sel === s.id ? "" : undefined}
                      data-flash={flash.includes(s.id) || undefined}
                      style={{ left: p.x, top: p.y }}
                      aria-label={`${s.title}, ${st === "running" ? "running" : st === "done" ? `done in ${TOOK[s.id]}` : st === "warn" ? "notices failed the check" : st === "skipped" ? "skipped" : "not run yet"}`}
                      aria-keyshortcuts="Enter ArrowLeft ArrowRight ArrowUp ArrowDown Home End"
                      onClick={() => pick(s.id)}
                      onFocus={(e) => onNodeFocus(e, s.id)}
                      onKeyDown={(e) => onNodeKey(e, s.id)}
                    >
                      <span className={"ui-caw-node__top flex items-center gap-2 min-w-0"}>
                        <StepMark step={s} busy={st === "running"} />
                        <span className={"ui-caw-node__who grid flex-1 min-w-0"}>
                          <b dir="auto" title={s.title}>
                            {s.title}
                          </b>
                          {s.sub && (
                            <small dir="auto" title={s.sub}>
                              {s.sub}
                            </small>
                          )}
                        </span>
                        {st !== "idle" && st !== "skipped" && (
                          <span
                            className={
                              "ui-caw-status inline-flex flex-none self-start items-center gap-1 h-[18px] text-[11px] font-medium leading-4 whitespace-nowrap"
                            }
                            data-status={st}
                            data-icon=""
                            title={STEP_STATUS[st]}
                            aria-hidden="true"
                          >
                            {st === "running" ? (
                              <Spinner className={"ui-caw-spin w-[11px] h-[11px]"} />
                            ) : st === "done" ? (
                              <Icon icon={Tick02Icon} size={11} stroke={2.4} />
                            ) : (
                              <Icon icon={Alert02Icon} size={11} />
                            )}
                          </span>
                        )}
                      </span>
                      <p
                        className={
                          "ui-caw-node__task m-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                        }
                        dir="auto"
                        data-live={st === "running" || undefined}
                        title={s.task}
                      >
                        {s.task}
                      </p>
                      <p
                        className={
                          "ui-caw-node__meta flex items-center m-0 overflow-hidden text-[11px] font-medium leading-5 whitespace-nowrap text-ellipsis tabular-nums"
                        }
                      >
                        {st === "done" ? (
                          <>
                            {((n) => `${n} ${n === 1 ? "item" : "items"}`)(
                              outputOf(s.id, ranFixed)?.rows.length ?? 0,
                            )}
                            <span> · {TOOK[s.id]}</span>
                          </>
                        ) : st === "warn" ? (
                          <span>2 failed · {TOOK[s.id]}</span>
                        ) : st === "skipped" ? (
                          <span>Skipped – no items on this branch</span>
                        ) : st === "running" ? (
                          <span>Running…</span>
                        ) : (
                          <span>Not run yet</span>
                        )}
                      </p>
                    </div>
                  );
                })}
              </div>
              {/* The dots where a line leaves and reaches a card – on top of the card's edge, as in Agent Tree */}
              <svg
                className={
                  "ui-caw-lines absolute top-0 left-0 w-px h-px overflow-visible pointer-events-none ui-caw-ports z-4"
                }
                aria-hidden="true"
              >
                {edges.flatMap((e) =>
                  !loading && states[e.to] === "hidden"
                    ? []
                    : e.ends.map(([x, y], i) => (
                        <circle
                          key={`${e.id}${i}`}
                          className={"ui-caw-port"}
                          cx={x}
                          cy={y}
                          r={3.5}
                          data-state={!loading && counts[e.id] ? "done" : "idle"}
                        />
                      )),
                )}
              </svg>
            </div>

            <div
              className={
                "ui-caw-tb absolute left-3 bottom-3 z-5 flex items-center gap-0 p-0.5 [border-radius:var(--ui-radius,_7px)] [background:var(--ui-shell-card)] [box-shadow:var(--caw-shadow)] cursor-auto"
              }
              role="toolbar"
              aria-label="Canvas"
            >
              <ControlButton
                type="button"
                aria-label="Zoom out"
                data-tip="Zoom out"
                onClick={() => zoom(1 / 1.2)}
              >
                <Icon icon={MinusSignIcon} size={14} />
              </ControlButton>
              <ControlButton
                type="button"
                aria-label="Zoom in"
                data-tip="Zoom in"
                onClick={() => zoom(1.2)}
              >
                <Icon icon={PlusSignIcon} size={14} />
              </ControlButton>
              <span aria-hidden="true" />
              <ControlButton
                type="button"
                aria-label="Fit to view"
                data-tip="Fit to view"
                onClick={() => fit()}
              >
                <Icon icon={FitToScreenIcon} size={14} />
              </ControlButton>
              <span aria-hidden="true" />
              <ControlButton
                type="button"
                className="ui-caw-follow"
                aria-label="Follow the run"
                aria-pressed={follow}
                data-tip={follow ? "Following the run – click to move freely" : "Follow the run"}
                onClick={toggleFollow}
              >
                <Icon icon={Navigation03Icon} size={14} />
              </ControlButton>
            </div>
            <ControlButton
              type="button"
              className={
                "ui-caw-test absolute left-[50%] bottom-3 z-5 inline-flex items-center gap-1.5 h-7 text-[13px] font-medium whitespace-nowrap"
              }
              disabled={!built || running || loading}
              onClick={test}
            >
              {running ? (
                <Spinner className={"ui-caw-spin w-[11px] h-[11px]"} />
              ) : (
                <Icon icon={PlayIcon} size={13} />
              )}
              {running ? "Running…" : "Test workflow"}
            </ControlButton>
          </div>

          {/* ---------- Logs: every step of the last run, the selected one's data ---------- */}
          <div
            ref={logs}
            className={"ui-caw-logs relative grid min-h-0 overflow-hidden"}
            aria-label="Logs"
            role="region"
          >
            {logsOpen && !loading && (
              <Splitter
                axis="x"
                className="ui-caw-split--list"
                label="Resize the steps list"
                value={
                  listW ??
                  logs.current?.querySelector<HTMLElement>(".ui-caw-logs__list")?.offsetWidth ??
                  232
                }
                limits={() => [
                  LIST.min,
                  Math.max(
                    LIST.min,
                    Math.min(LIST.max, (logs.current?.offsetWidth ?? 800) - LIST.keep),
                  ),
                ]}
                onChange={setListW}
                onDrag={(on) => setResizing(on ? "x" : null)}
              />
            )}
            <aside
              className={
                "ui-caw-logs__list flex flex-col min-h-0 [box-shadow:inset_-0.5px_0_0_var(--ui-shell-line)]"
              }
            >
              <header className="ui-caw-logs__head">
                <ControlButton
                  type="button"
                  className={
                    "ui-caw-logs__toggle inline-flex flex-1 items-center gap-1.5 h-7 px-1.5 py-0 text-[13px] font-medium"
                  }
                  aria-expanded={logsOpen}
                  onClick={() => setLogsOpen((o) => !o)}
                >
                  <Icon icon={ArrowDown01Icon} size={14} />
                  Logs
                </ControlButton>
                {run && (
                  <span
                    className={
                      "ui-caw-chip inline-flex flex-none items-center gap-1 h-5 px-1.5 py-0 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--ui-shell-chip)] text-[11px] font-medium leading-4 whitespace-nowrap [color:var(--ui-shell-muted)]"
                    }
                    data-status={run.mode === "live" ? "live" : undefined}
                  >
                    {run.mode === "live" ? "Live" : "Sample data"}
                  </span>
                )}
              </header>
              {loading ? (
                <Loading label="Loading the logs" className={"ui-caw-logs__skel grid gap-3 p-3.5"}>
                  {[120, 90, 140].map((w, i) => (
                    <Skeleton key={i} width={w} height={8} />
                  ))}
                </Loading>
              ) : run ? (
                <>
                  <p
                    className={
                      "ui-caw-logs__status flex flex-none items-center gap-1.5 m-0 text-[12px]"
                    }
                    data-status={run.status}
                  >
                    {run.status === "running" ? (
                      <Spinner className={"ui-caw-spin w-[11px] h-[11px]"} />
                    ) : run.status === "success" ? (
                      <Icon icon={Tick02Icon} size={12} stroke={2.4} />
                    ) : (
                      <Icon icon={Alert02Icon} size={12} />
                    )}
                    {run.status === "running"
                      ? "Running…"
                      : run.status === "success"
                        ? `Success in ${total}`
                        : `2 notices flagged for review · ${total}`}
                  </p>
                  <ul
                    ref={list}
                    className={
                      "ui-caw-logs__steps relative flex-1 min-h-0 overflow-y-auto m-0 list-none"
                    }
                  >
                    {GROUPS.map((g) => {
                      const items = ORDER.filter(
                        (id) => byId.get(id)!.group === g.id && ranStates.includes(id),
                      );
                      if (!items.length) return null;
                      return (
                        <Fragment key={g.id}>
                          <li className={"ui-caw-logs__group flex"} aria-hidden="true">
                            <span
                              className="ui-caw-tag"
                              data-tone={g.tone}
                              dir="auto"
                              title={g.label}
                            >
                              {g.label}
                            </span>
                          </li>
                          {items.map((id) => {
                            const s = byId.get(id)!;
                            return (
                              <li key={id}>
                                <ControlButton
                                  type="button"
                                  aria-pressed={sel === id}
                                  onClick={() => setSel(id)}
                                  data-state={states[id]}
                                >
                                  <StepMark step={s} busy={states[id] === "running"} />
                                  <span dir="auto" title={s.title}>
                                    {s.title}
                                  </span>
                                  <small className={"ui-caw-num tabular-nums"}>
                                    {states[id] === "running" ? (
                                      <Spinner className={"ui-caw-spin w-[11px] h-[11px]"} />
                                    ) : states[id] === "warn" ? (
                                      <Icon icon={Alert02Icon} size={12} />
                                    ) : (
                                      TOOK[id]
                                    )}
                                  </small>
                                </ControlButton>
                              </li>
                            );
                          })}
                        </Fragment>
                      );
                    })}
                  </ul>
                </>
              ) : (
                <p className={"ui-caw-logs__none m-0 px-3.5 py-3 text-[12px] leading-[18px]"}>
                  No runs yet. Test workflow runs it with sample rows.
                </p>
              )}
            </aside>
            <div className={"ui-caw-data flex flex-col min-w-0 min-h-0"}>
              <header className="ui-caw-data__head">
                <b dir="auto" title={run && !loading ? selStep.title : undefined}>
                  {run && !loading ? selStep.title : "Output"}
                </b>
                {run && !loading && selStep.mark === "sheets" && (
                  <ControlButton
                    type="button"
                    className={
                      "ui-caw-sheetlink inline-flex flex-none items-center gap-1.5 h-6 text-[12px] font-medium"
                    }
                    aria-haspopup="dialog"
                    aria-expanded={sheet}
                    onClick={openSheet}
                  >
                    <SheetsLogo />
                    Staffing roster
                  </ControlButton>
                )}
                <span
                  className={"ui-caw-seg flex flex-none gap-0.5 ml-auto"}
                  role="tablist"
                  aria-label="Data"
                >
                  {(["input", "output"] as const).map((k) => (
                    <ControlButton
                      key={k}
                      type="button"
                      role="tab"
                      aria-selected={io === k}
                      onClick={() => setIo(k)}
                    >
                      {k === "input" ? "Input" : "Output"}
                    </ControlButton>
                  ))}
                </span>
                <span
                  className={
                    "ui-caw-num tabular-nums ui-caw-data__count flex-none min-w-12 text-[12px] text-right [color:var(--ui-shell-muted)]"
                  }
                >
                  {table
                    ? `${table.rows.length} ${table.rows.length === 1 ? "item" : "items"}`
                    : ""}
                </span>
              </header>
              <div
                className={"ui-caw-data__body flex-1 min-h-0 overflow-auto"}
                tabIndex={0}
                role="region"
                aria-label={run && !loading ? `${selStep.title} – ${io}` : "Step data"}
              >
                {loading ? (
                  <Loading
                    label="Loading the data"
                    className={"ui-caw-logs__skel grid gap-3 p-3.5"}
                  >
                    {[260, 220, 240].map((w, i) => (
                      <Skeleton key={i} width={w} height={8} />
                    ))}
                  </Loading>
                ) : table ? (
                  <table className={"ui-caw-table min-w-full text-[12px] leading-[18px]"}>
                    <thead>
                      <tr>
                        {table.cols.map((c) => (
                          <th key={c} scope="col" data-col={c}>
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {table.rows.map((r, i) => (
                        <tr key={i}>
                          {r.map((v, j) => {
                            const col = table.cols[j];
                            const chip = col === "result" || col === "status";
                            return (
                              <td key={j} data-col={col} title={v} dir="auto">
                                {chip ? (
                                  <span
                                    className={
                                      "ui-caw-chip inline-flex flex-none items-center gap-1 h-5 px-1.5 py-0 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--ui-shell-chip)] text-[11px] font-medium leading-4 whitespace-nowrap [color:var(--ui-shell-muted)]"
                                    }
                                    data-status={
                                      v === "Placeholder"
                                        ? "warn"
                                        : v === "Ready" || v === "Scheduled"
                                          ? "done"
                                          : undefined
                                    }
                                  >
                                    {v}
                                  </span>
                                ) : v === PLACEHOLDER ? (
                                  <span className={"ui-caw-placeholder italic"}>{v}</span>
                                ) : (
                                  v
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className={"ui-caw-logs__none m-0 px-3.5 py-3 text-[12px] leading-[18px]"}>
                    {!run
                      ? "Run the workflow to see what each step gets and gives."
                      : selState === "running"
                        ? "Running…"
                        : io === "input" && !prev
                          ? "The trigger has no input – it starts the run."
                          : "This step didn't run."}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
        {sheet && <SheetPanel written={written} onClose={closeSheet} />}
      </div>
    </WorkspaceShellScreen>
  );
}

/* ---------- Styles ---------- */
