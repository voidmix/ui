"use client";

import "./step-evidence.css";
import { Input as BaseInput } from "@base-ui/react/input";

import { scheduleMotionFrame } from "@voidmix/ui/lib/motion-frame";

import { ControlButton } from "@voidmix/ui/ui/control-button";

/*
 * Agent / Step Inspector – one step of a workflow run, opened up, in a single file.
 * On top the run's steps as quiet tabs – a small amber dot where something needs a fix. Below, the items the step put
 * out as a list of one-line rows, and the picked item on the right, read top to bottom: what came in, what the step did
 * with it – for an agent: what it looked at, how it planned (behind Why) and what it wrote, each with a time bar on one
 * axis for the whole step, as in Trace Waterfall – and
 * what went out. An item that needs a fix says why under its output; ask the agent, take the fix it suggests and only
 * that item runs again – its steps replay, the new output lands in place and Compare shows what changed since the last
 * run. Mock run – replace it with your own data. Sits in the shared App Shell; icons from the Hugeicons free set, the
 * Google Sheets mark drawn inline.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import Globe02Icon from "@hugeicons/core-free-icons/Globe02Icon";
import Note01Icon from "@hugeicons/core-free-icons/Note01Icon";
import TextAlignLeftIcon from "@hugeicons/core-free-icons/TextAlignLeftIcon";
import TextFontIcon from "@hugeicons/core-free-icons/TextFontIcon";
import ArrowLeft01Icon from "@hugeicons/core-free-icons/ArrowLeft01Icon";
import ArrowUp02Icon from "@hugeicons/core-free-icons/ArrowUp02Icon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import CodeIcon from "@hugeicons/core-free-icons/CodeIcon";
import DashboardSquare01Icon from "@hugeicons/core-free-icons/DashboardSquare01Icon";
import Database01Icon from "@hugeicons/core-free-icons/Database01Icon";
import File02Icon from "@hugeicons/core-free-icons/File02Icon";
import GitCompareIcon from "@hugeicons/core-free-icons/GitCompareIcon";
import PencilEdit02Icon from "@hugeicons/core-free-icons/PencilEdit02Icon";
import PlayCircleIcon from "@hugeicons/core-free-icons/PlayCircleIcon";
import PlayIcon from "@hugeicons/core-free-icons/PlayIcon";
import RepeatIcon from "@hugeicons/core-free-icons/RepeatIcon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import ToolsIcon from "@hugeicons/core-free-icons/ToolsIcon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import WorkflowSquare01Icon from "@hugeicons/core-free-icons/WorkflowSquare01Icon";
import type { IconSvgElement } from "@hugeicons/react";
import {
  WorkspaceShellScreen,
  Icon,
  Loading,
  Skeleton,
  Spinner,
  type WorkspaceShellScreenProps,
  type ShellNavItem,
} from "./workspace-shell";
import { pixelPattern, WAVE } from "../../../../packages/ui/src/internal/pixel-pattern";
import { SheetsLogo } from "../../../../packages/ui/src/internal/integration-logos";

/* ---------- Types ---------- */

export type InspMark = "clock" | "sheets" | "agent" | "code";
export type InspState = "idle" | "done" | "warn";
export type InspStep = {
  id: string;
  title: string;
  /** The app or the model, under the title */ sub: string;
  mark: InspMark;
  /** How long it took */ took: string;
};
export type InspField = { key: string; value: string };
export type InspItem = {
  id: string;
  label: string;
  fields: InspField[];
  /** Why this item needs a fix */ warn?: string;
};
export type InspEvent = {
  id: string;
  icon: IconSvgElement | "agent";
  title: string;
  detail?: string;
  took?: string;
  warn?: boolean;
  /** Long text – folded to two lines */ long?: boolean;
};
export type InspAction = { label: string; note: string };

/* ---------- The sample run – replace with your own ---------- */

const nav: ShellNavItem[] = [
  { label: "Overview", icon: DashboardSquare01Icon },
  { label: "Agents", icon: UserMultiple02Icon },
  { label: "Executions", icon: PlayCircleIcon },
  { label: "Workflows", icon: WorkflowSquare01Icon },
  { label: "Tools", icon: ToolsIcon },
];

const WORKFLOW = "Morning field bulletin";
const RUN = "Run TG-044";
const PREV = "TG-043";
const STEPS: InspStep[] = [
  {
    id: "trigger",
    title: "Open morning window",
    sub: "Schedule · 06:30 UTC",
    mark: "clock",
    took: "8ms",
  },
  { id: "read", title: "Read station log", sub: "Google Sheets", mark: "sheets", took: "412ms" },
  {
    id: "write",
    title: "Draft radio notices",
    sub: "Bulletin editor",
    mark: "agent",
    took: "6.4s",
  },
  { id: "check", title: "Check message size", sub: "Code · 3 rules", mark: "code", took: "6ms" },
  {
    id: "save",
    title: "Queue verified notices",
    sub: "Google Sheets",
    mark: "sheets",
    took: "384ms",
  },
];
const AGENT_STEP = "write";

const STATION_LOG = [
  {
    row: "2",
    station: "Outer Buoy",
    brief:
      "06:10 UTC. Outer Buoy is offline. Hold offshore sampling until the next update at 08:00 UTC.",
  },
  {
    row: "3",
    station: "Inland Ramp",
    brief: "06:14 UTC. The inland ramp is open. The west ramp is closed until debris is cleared.",
  },
  {
    row: "4",
    station: "Pier 4",
    brief:
      "06:18 UTC. Paired gauges disagree by 19 cm. Keep field teams off Pier 4 pending a 13:00 UTC inspection. Use Inland Ramp. Include the access route.",
  },
];

const NOTICES: Record<string, string> = {
  "2": "Outer Buoy offline. Hold offshore sampling. Next status update at 08:00 UTC.",
  "3": "Use Inland Ramp for morning sampling. Avoid the west ramp until the harbor crew clears debris.",
};
const LONG =
  "Pier 4 is closed to sampling after a 19 cm difference between gauges. Move the team to Inland Ramp via the east access road and report to the harbor desk. The inspection is at 13:00 UTC. See field log TG-044 for the calibration details.";
const SHORT =
  "Pier 4 closed until 13:00 UTC inspection. Use Inland Ramp via the east access road. Field log TG-044.";
const PLACEHOLDER = "Station notice pending a confirmed reading.";
const LIMIT = 160;
const FIX: InspAction = {
  label: "Re-run with the closure and route only",
  note: "State the closure, the alternative route, the inspection time, and the field log reference",
};

const fmt = (n: number) => n.toLocaleString("en-US");
const noticeOf = (row: string, fixed: boolean) =>
  row === "4" ? (fixed ? SHORT : LONG) : (NOTICES[row] ?? "");
const charsOf = (row: string, fixed: boolean) => noticeOf(row, fixed).length;
const tooLong = (row: string, fixed: boolean) => charsOf(row, fixed) > LIMIT;
const WARN = `Radio gateway accepts up to ${fmt(LIMIT)} characters`;

const stationItem = (item: (typeof STATION_LOG)[number]): InspItem => ({
  id: item.row,
  label: item.station,
  fields: [{ key: "brief", value: item.brief }],
});
const noticeItem = (item: (typeof STATION_LOG)[number], fixed: boolean): InspItem => ({
  id: item.row,
  label: item.station,
  fields: [
    { key: "notice", value: noticeOf(item.row, fixed) },
    { key: "chars", value: fmt(charsOf(item.row, fixed)) },
  ],
  warn: tooLong(item.row, fixed) ? WARN : undefined,
});
const checkItem = (item: (typeof STATION_LOG)[number], fixed: boolean): InspItem => ({
  id: item.row,
  label: item.station,
  fields: [
    { key: "chars", value: fmt(charsOf(item.row, fixed)) },
    { key: "result", value: tooLong(item.row, fixed) ? "Rejected by gateway" : "Ready" },
  ],
  warn: tooLong(item.row, fixed) ? WARN : undefined,
});
const RUN_ITEM: InspItem = {
  id: "run",
  label: "Morning shift · 06:30 UTC",
  fields: [
    { key: "timestamp", value: "2026-01-12T06:30:00Z" },
    { key: "timezone", value: "UTC" },
  ],
};

function itemsOf(
  step: string,
  fixed: boolean,
): { input: InspItem[]; output: InspItem[]; prev?: InspItem[] } {
  const ready = STATION_LOG.filter((item) => !tooLong(item.row, fixed));
  switch (step) {
    case "trigger":
      return { input: [], output: [RUN_ITEM] };
    case "read":
      return { input: [RUN_ITEM], output: STATION_LOG.map(stationItem) };
    case "write":
      return {
        input: STATION_LOG.map(stationItem),
        output: STATION_LOG.map((item) => noticeItem(item, fixed)),
        prev: STATION_LOG.map((item) => ({
          id: item.row,
          label: item.station,
          fields: [
            { key: "notice", value: PLACEHOLDER },
            { key: "chars", value: fmt(PLACEHOLDER.length) },
          ],
        })),
      };
    case "check":
      return {
        input: STATION_LOG.map((item) => noticeItem(item, fixed)),
        output: STATION_LOG.map((item) => checkItem(item, fixed)),
      };
    default:
      return {
        input: ready.map((item) => checkItem(item, fixed)),
        output: ready.map((item, index) => ({
          id: item.row,
          label: item.station,
          fields: [
            { key: "status", value: "Queued" },
            { key: "date", value: `06:${String(32 + index * 2).padStart(2, "0")} UTC` },
          ],
        })),
      };
  }
}

function traceOf(step: string, row: string, fixed: boolean): InspEvent[] {
  const station = STATION_LOG.find((item) => item.row === row);
  switch (step) {
    case "trigger":
      return [
        {
          id: "fire",
          icon: Clock01Icon,
          title: "Morning window opened",
          detail: "Daily at 06:30 UTC",
          took: "8ms",
        },
      ];
    case "read":
      return [
        {
          id: "rows",
          icon: Database01Icon,
          title: "Read the station log",
          detail: "Station log › Morning shift · A2:D4",
          took: "398ms",
        },
        {
          id: "keep",
          icon: CodeIcon,
          title: "Kept all three verified rows",
          detail: "Outer Buoy, Inland Ramp and Pier 4",
          took: "14ms",
        },
      ];
    case "check": {
      const long = tooLong(row, fixed);
      return [
        {
          id: "len",
          icon: long ? Alert02Icon : Tick02Icon,
          title: long ? "Message exceeds the gateway limit" : "Message fits the gateway",
          detail: `${fmt(charsOf(row, fixed))} of ${fmt(LIMIT)} characters`,
          warn: long,
          took: "2ms",
        },
        {
          id: "station",
          icon: Tick02Icon,
          title: "Station identified",
          detail: station?.station,
          took: "1ms",
        },
        { id: "ph", icon: Tick02Icon, title: "Message has no placeholders", took: "3ms" },
      ];
    }
    case "save":
      return [
        {
          id: "upd",
          icon: Database01Icon,
          title: `Queued row ${row}`,
          detail: "station, radio_notice, status = Queued",
          took: "384ms",
        },
      ];
  }
  if (!station) return [];
  return [
    {
      id: "source",
      icon: Search01Icon,
      title: "Read the station observation",
      detail: station.brief,
      took: "820ms",
    },
    {
      id: "rules",
      icon: File02Icon,
      title: "Read the radio handbook",
      detail: "Put the station and required action first. The gateway stops at 160 characters.",
      took: "310ms",
    },
    {
      id: "plan",
      icon: "agent",
      title: "Selected what the field crew needs",
      long: true,
      detail:
        row === "4" && fixed
          ? "Lead with the closure and inspection time. Keep the alternate route and move the calibration detail into the referenced field log."
          : "Carry over the confirmed status and tell the field crew what to do next.",
      took: "1.6s",
    },
    {
      id: "wrote",
      icon: PencilEdit02Icon,
      title: "Wrote the radio notice",
      warn: tooLong(row, fixed),
      took: row === "4" && !fixed ? "3.9s" : "1.2s",
    },
  ];
}

const suggestionsOf = (row: string, fixed: boolean) =>
  row === "4" && !fixed
    ? ["Why did the gateway reject it?", "Where did the inspection time come from?"]
    : ["What does the crew need to do?", "Which station notes did you use?"];

function answerOf(
  row: string,
  question: string,
  fixed: boolean,
): { text: string; action?: InspAction } {
  const normalized = question.toLowerCase();
  if (row === "4" && !fixed && /long|short|limit|char|why|reject/.test(normalized)) {
    return {
      text: `The Pier 4 notice is **${fmt(LONG.length)} characters**. The radio gateway accepts **${fmt(LIMIT)}**. I can keep the closure, route and inspection time, and link the rest to field log TG-044.`,
      action: FIX,
    };
  }
  if (/where|source|from|notes/.test(normalized)) {
    return {
      text: "The field team logged the observation in the **Morning shift** tab of the station log. That tab is the source for the notice.",
    };
  }
  return { text: `The notice tells the crew what to do now: **${noticeOf(row, fixed)}**` };
}

/* ---------- Marks ---------- */

/** The agent icon, as in Collaboration Stream – it twinkles while the agent writes */
function AgentMark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      className={"ui-asi-agent-mark grid flex-none gap-[1.5px] w-4 h-4"}
      data-busy={busy || undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}

/** A step's mark on its white tile: the app's logo, the agent's pixels or a line icon */
function StepMark({ step, busy }: { step: InspStep; busy?: boolean }) {
  return (
    <span className={"ui-asi-tile grid flex-none place-items-center w-4 h-4"}>
      {step.mark === "sheets" ? (
        <SheetsLogo />
      ) : step.mark === "agent" ? (
        <AgentMark id={step.id} busy={busy} />
      ) : (
        <Icon icon={step.mark === "clock" ? Clock01Icon : CodeIcon} size={13} />
      )}
    </span>
  );
}

/* ---------- Text: **bold** ---------- */

function Rich({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/(\*\*[^*]+\*\*)/)
        .map((p, i) => (p.startsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : p))}
    </>
  );
}

/* ---------- Splitters: drag a line (or use the arrow keys) to give a pane more or less room, as the sidebar's edge ---------- */

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** A vertical line between two panes – `sign` -1 for a pane that grows to the left. A double click goes back to the default. */
function Splitter({
  label,
  value,
  sign = 1,
  limits,
  onChange,
  onDrag,
  className,
}: {
  label: string;
  value: number;
  sign?: 1 | -1;
  limits: () => [number, number];
  onChange: (v: number | null) => void;
  onDrag: (on: boolean) => void;
  className: string;
}) {
  const start = useRef<{ p: number; v: number; lo: number; hi: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [lo, hi] = dragging && start.current ? [start.current.lo, start.current.hi] : limits();
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const [l, h] = limits();
    start.current = { p: e.clientX, v: value, lo: l, hi: h };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
    setDragging(true);
    onDrag(true);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (s) onChange(clamp(Math.round(s.v + (e.clientX - s.p) * sign), s.lo, s.hi));
  };
  const up = () => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    onDrag(false);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 48 : 16;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      onChange(clamp(value + (e.key === "ArrowRight" ? step : -step) * sign, lo, hi));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      onChange(e.key === "Home" ? lo : hi);
    }
  };
  return (
    <div
      className={`ui-asi-split absolute top-0 bottom-0 z-8 w-3 [cursor:col-resize] [touch-action:none] ${className}`}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={Math.round(lo)}
      aria-valuemax={Math.round(hi)}
      aria-keyshortcuts="ArrowLeft ArrowRight Home End"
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

/** The list's bounds: 220–400px – the detail keeps 380 */
const LIST = { def: 280, min: 220, max: 400 };
const DETAIL = 380;
const BEAT = 520;
/** A list row's height – long lists (over WINDOW_FROM rows) render only the rows in view */
const ROW = 64;
const WINDOW_FROM = 80;

/** A line under an item in the list – what came out, in a few words */
function summaryOf(step: string, it: InspItem) {
  const v = (k: string) => it.fields.find((f) => f.key === k)?.value ?? "";
  switch (step) {
    case "trigger":
      return "06:30 UTC · Morning shift";
    case "read":
      return v("brief");
    case "write":
      return `${v("chars")} characters`;
    case "check":
      return v("result");
    default:
      return `${v("status")} · ${v("date")}`;
  }
}

/** What the list holds in each step – the items named, not just counted */
const LIST_TITLE: Record<string, string> = {
  trigger: "Run started",
  read: "Station observations",
  write: "Radio notices drafted",
  check: "Gateway checks",
  save: "Notices queued",
};

/** A field's icon, before its name */
const FIELD_ICON: Record<string, IconSvgElement> = {
  brief: Note01Icon,
  notice: TextAlignLeftIcon,
  chars: TextFontIcon,
  status: CheckmarkCircle02Icon,
  result: CheckmarkCircle02Icon,
  date: Calendar03Icon,
  timestamp: Clock01Icon,
  timezone: Globe02Icon,
};

/** "820ms" or "1.6s" in milliseconds */
const msOf = (took?: string) =>
  !took ? 0 : took.endsWith("ms") ? parseFloat(took) : parseFloat(took) * 1000;
/** Where each step's bar starts and how long it is, as shares of the whole step – one after another, on one axis */
function timeline(events: InspEvent[]) {
  const total = events.reduce((n, e) => n + msOf(e.took), 0) || 1;
  let at = 0;
  return events.map((e) => {
    const d = msOf(e.took);
    if (!d) return null;
    const t = { s: at / total, d: d / total };
    at += d;
    return t;
  });
}

/* ---------- Screen ---------- */

export type StepEvidenceScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  /** The workspace in the sidebar */
  workspace?: string;
  /** The step open when the screen starts */
  defaultStep?: string;
  /** Called when a step or one of its items runs again – `note` is what the agent should do differently */
  onRerun?: (step: string, item: string | null, note?: string) => void;
  /** Called when a question is asked about an item */
  onAsk?: (step: string, item: string, question: string) => void;
  /** Gray lines in the list and the detail */
  loading?: boolean;
  /** The run hasn't happened yet – Run step plays it */
  empty?: boolean;
};

type Msg = {
  id: string;
  step: string;
  row: string;
  q: string;
  a: string;
  typed: number;
  action?: InspAction;
  done?: boolean;
};
type Replay = { step: string; rows: string[]; shown: number; fix: boolean };

export function StepEvidenceScreen({
  workspace = "Tideglass Observatory",
  defaultStep = AGENT_STEP,
  onRerun,
  onAsk,
  loading = false,
  empty = false,
  ...props
}: StepEvidenceScreenProps) {
  const [step, setStep] = useState(defaultStep);
  const [row, setRow] = useState("4");
  const [fixed, setFixed] = useState(false);
  const [ran, setRan] = useState(!empty);
  const [replay, setReplay] = useState<Replay | null>(null);
  const [flash, setFlash] = useState<string[]>([]);
  const [compare, setCompare] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState<string[]>([]);
  const [view, setView] = useState<"list" | "detail">("detail");
  const [listW, setListW] = useState<number | null>(null);
  const [resizing, setResizing] = useState(false);
  const [said, setSaid] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const detail = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  /** The list's scroll window – long lists only render the rows in view */
  const [win, setWin] = useState({ top: 0, h: 800 });
  const timers = useRef<number[]>([]);

  useEffect(() => setRan(!empty), [empty]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  const reduced = () =>
    typeof window !== "undefined" &&
    !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const cur = STEPS.find((s) => s.id === step) ?? STEPS[0];
  const agent = cur.id === AGENT_STEP;
  const data = useMemo(() => itemsOf(step, fixed), [step, fixed]);
  /** The list: what went out of the step – each with what came in for it */
  const items = data.output;
  const sel = items.find((i) => i.id === row) ?? items[0];
  const selRow = sel?.id ?? "";
  const input =
    data.input.find((i) => i.id === selRow) ??
    (data.input.length === 1 ? data.input[0] : undefined);
  const prev = compare ? data.prev?.find((p) => p.id === selRow) : undefined;
  const trace = useMemo(() => traceOf(step, selRow, fixed), [step, selRow, fixed]);
  const busy = !!replay && replay.step === step;
  const busyRow = (id: string) => busy && replay!.rows.includes(id);
  const shown = busyRow(selRow) ? replay!.shown : trace.length;
  const stateOf = (id: string): InspState =>
    !ran ? "idle" : (id === "write" || id === "check") && !fixed ? "warn" : "done";
  const chat = msgs.filter((m) => m.step === step && m.row === selRow);
  const taken = chat.find((m) => m.done);

  /** Runs a step again – every item, or one with a note; the picked item's steps replay one by one */
  const rerun = (rows: string[], fix: boolean, note?: string) => {
    if (busy) return;
    onRerun?.(step, rows.length === 1 ? rows[0] : null, note);
    const total = traceOf(step, rows.includes(selRow) ? selRow : rows[0], fix || fixed).length;
    const quick = reduced();
    setReplay({ step, rows, shown: 0, fix });
    setRan(true);
    setSaid(`Running ${rows.length === 1 ? `row ${rows[0]}` : cur.title} again`);
    if (fix) setFixed(true);
    for (let k = 1; k <= total; k++)
      later(quick ? 0 : k * BEAT, () => setReplay((r) => r && { ...r, shown: k }));
    later(quick ? 0 : (total + 1) * BEAT, () => {
      setReplay(null);
      setFlash(rows);
      later(1400, () => setFlash([]));
      setSaid(
        fix
          ? `Pier 4 notice fits the gateway · ${fmt(SHORT.length)} characters`
          : `${cur.title} ran again`,
      );
    });
  };

  /** Asks the agent about the picked item – the answer arrives a few words at a time */
  const ask = (q: string) => {
    const text = q.trim();
    if (!text || !sel) return;
    onAsk?.(step, selRow, text);
    const { text: a, action } = answerOf(selRow, text, fixed);
    const id = `m${Date.now()}`;
    setMsgs((m) => [...m, { id, step, row: selRow, q: text, a, typed: 0, action }]);
    setDraft("");
    const words = a.split(" ").length;
    const quick = reduced();
    for (let k = 1; k <= words; k += 2)
      later(quick ? 0 : 300 + k * 28, () =>
        setMsgs((m) => m.map((x) => (x.id === id ? { ...x, typed: Math.min(words, k + 1) } : x))),
      );
    later(quick ? 0 : 340 + words * 28, () => {
      setMsgs((m) => m.map((x) => (x.id === id ? { ...x, typed: words } : x)));
      setSaid(a.replace(/\*\*/g, ""));
    });
  };
  const take = (m: Msg) => {
    setMsgs((all) => all.map((x) => (x.id === m.id ? { ...x, done: true } : x)));
    rerun([m.row], true, m.action?.note);
  };

  /* A new item or step starts at the top; answers and a replay keep the latest line in view */
  useEffect(() => {
    if (detail.current) detail.current.scrollTop = 0;
  }, [selRow, step]);
  useEffect(() => {
    const t = detail.current;
    if (t && (msgs.length || replay))
      t.scrollTo({ top: t.scrollHeight, behavior: reduced() ? "auto" : "smooth" });
  }, [msgs, shown]);

  /* Keyboard: ← / → along the steps, ↑ / ↓ along the items, Home / End to the ends */
  const onStepsKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = STEPS.findIndex((s) => s.id === step);
    const to =
      e.key === "ArrowRight"
        ? at + 1
        : e.key === "ArrowLeft"
          ? at - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? STEPS.length - 1
              : null;
    if (to === null) return;
    e.preventDefault();
    const next = STEPS[clamp(to, 0, STEPS.length - 1)];
    setStep(next.id);
    scheduleMotionFrame(() =>
      root.current?.querySelector<HTMLElement>(`[data-step="${next.id}"]`)?.focus(),
    );
  };
  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const ul = e.currentTarget;
    const page = Math.max(1, Math.floor(ul.clientHeight / ROW) - 1);
    const at = Math.max(
      0,
      items.findIndex((i) => i.id === selRow),
    );
    const keys: Record<string, number> = {
      ArrowDown: at + 1,
      ArrowUp: at - 1,
      PageDown: at + page,
      PageUp: at - page,
      Home: 0,
      End: items.length - 1,
    };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const k = clamp(keys[e.key], 0, items.length - 1);
    const next = items[k];
    if (!next) return;
    // Bring the row into view first – off-screen rows of a long list aren't rendered yet
    if (k * ROW < ul.scrollTop) ul.scrollTop = k * ROW;
    else if ((k + 1) * ROW > ul.scrollTop + ul.clientHeight)
      ul.scrollTop = (k + 1) * ROW - ul.clientHeight;
    setWin({ top: ul.scrollTop, h: ul.clientHeight });
    setRow(next.id);
    scheduleMotionFrame(() =>
      scheduleMotionFrame(() => ul.querySelector<HTMLElement>(`[data-row="${next.id}"]`)?.focus()),
    );
  };
  /* The open step stays in view where the tabs scroll sideways – without moving the page */
  useEffect(() => {
    const strip = root.current?.querySelector<HTMLElement>(".ui-asi-steps");
    const el = strip?.querySelector<HTMLElement>(`[data-step="${step}"]`);
    if (!strip || !el) return;
    const a = strip.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    if (b.left < a.left + 8 || b.right > a.right - 8)
      strip.scrollTo({
        left: strip.scrollLeft + b.left - a.left - 16,
        behavior: reduced() ? "auto" : "smooth",
      });
  }, [step, loading]);
  useLayoutEffect(() => {
    const ul = list.current;
    if (ul) setWin({ top: ul.scrollTop, h: ul.clientHeight });
  }, [step, loading, ran]);
  const big = items.length > WINDOW_FROM;
  const first = big ? Math.max(0, Math.floor(win.top / ROW) - 8) : 0;
  const last = big ? Math.min(items.length, Math.ceil((win.top + win.h) / ROW) + 8) : items.length;
  const shownItems = items.slice(first, last);
  const selIn = shownItems.some((i) => i.id === selRow);
  const digits = items.reduce((n, i) => Math.max(n, i.id.length), 1);

  /** Where the list and the item take turns (phones), focus follows to the other side */
  const alone = () =>
    root.current?.querySelector<HTMLElement>(".ui-asi-split")?.offsetParent === null;
  const pick = (id: string) => {
    setRow(id);
    setView("detail");
    if (alone())
      scheduleMotionFrame(() => root.current?.querySelector<HTMLElement>(".ui-asi-back")?.focus());
  };
  const back = () => {
    setView("list");
    scheduleMotionFrame(() =>
      root.current?.querySelector<HTMLElement>(".ui-asi-item[tabindex='0']")?.focus(),
    );
  };

  /* ---------- Pieces ---------- */

  const fields = (list: InspField[], was?: InspItem, pending?: boolean) => (
    <dl className={"ui-asi-fields grid gap-2 m-0"}>
      {list.map((f) => {
        const old = was?.fields.find((o) => o.key === f.key)?.value;
        return (
          <div key={f.key}>
            <dt>
              <Icon icon={FIELD_ICON[f.key] ?? Note01Icon} size={14} />
              {f.key}
            </dt>
            <dd dir="auto">
              {pending ? (
                <span className={"ui-asi-wait grid gap-2 px-0 py-1.5"} aria-hidden="true">
                  <i />
                  {f.value.length > 40 && <i />}
                </span>
              ) : old !== undefined && old !== f.value ? (
                <>
                  <del>
                    <span
                      className={
                        "ui-asi-sr absolute w-px h-px m-[-1px] overflow-hidden whitespace-nowrap"
                      }
                    >
                      Before:{" "}
                    </span>
                    {old}
                  </del>
                  <ins>
                    <span
                      className={
                        "ui-asi-sr absolute w-px h-px m-[-1px] overflow-hidden whitespace-nowrap"
                      }
                    >
                      Now:{" "}
                    </span>
                    {f.value}
                  </ins>
                </>
              ) : f.value ? (
                f.value
              ) : (
                <span className={"ui-asi-empty italic"}>Empty</span>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );

  const traceList = (events: InspEvent[], live: boolean, tag: string, label: string) => {
    const at = timeline(events);
    return (
      <ol className={"ui-asi-trace grid m-0 p-0 list-none"} aria-label={label}>
        {events.slice(0, live ? shown + (busyRow(selRow) ? 1 : 0) : events.length).map((ev, i) => {
          const running = live && busyRow(selRow) && i === shown;
          const t = at[i];
          const k = `${step}-${selRow}-${tag}-${ev.id}`;
          const folded = ev.long && !open.includes(k);
          return (
            <li
              key={k}
              className={"ui-asi-ev relative grid gap-3 pb-3"}
              data-warn={(ev.warn && !running) || undefined}
              data-running={running || undefined}
            >
              <span
                className={"ui-asi-ev__dot relative grid place-items-center w-4 h-5"}
                aria-hidden="true"
              >
                {running ? (
                  <Spinner size={10} />
                ) : ev.icon === "agent" ? (
                  <AgentMark id={step} />
                ) : null}
              </span>
              <span className={"ui-asi-ev__main grid gap-0.5 min-w-0"}>
                <span className={"ui-asi-ev__title flex items-center gap-2 min-w-0 min-h-5"}>
                  <b dir="auto">{ev.title}</b>
                  {ev.long && !running && (
                    <ControlButton
                      type="button"
                      className={
                        "ui-asi-more flex-none px-0.5 py-0 rounded-[4px] text-[12px] font-medium"
                      }
                      aria-expanded={!folded}
                      onClick={() =>
                        setOpen((o) => (folded ? [...o, k] : o.filter((x) => x !== k)))
                      }
                    >
                      {folded ? "Why" : "Hide"}
                    </ControlButton>
                  )}
                  {t && (
                    <span
                      className={
                        "ui-asi-ev__track relative flex-none self-center w-[180px] h-2.5 ml-auto"
                      }
                      aria-hidden="true"
                    >
                      <i
                        className={
                          "ui-asi-bar absolute top-0 bottom-0 overflow-hidden rounded-[3px]"
                        }
                        data-kind={
                          ev.warn && !running
                            ? "warn"
                            : ev.icon === "agent" || ev.icon === PencilEdit02Icon
                              ? "llm"
                              : "tool"
                        }
                        data-running={running || undefined}
                        style={{ "--s": t.s, "--d": t.d } as CSSProperties}
                      />
                    </span>
                  )}
                  <small className={"ui-asi-num tabular-nums"}>{running ? "" : ev.took}</small>
                </span>
                {ev.detail && (!ev.long || !folded) && (
                  <span
                    className={"ui-asi-ev__detail text-[12px] leading-[18px] wrap-anywhere"}
                    dir="auto"
                    data-live={running || undefined}
                  >
                    {ev.detail}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    );
  };

  const qa = (list: Msg[]) =>
    list.map((m) => {
      const words = m.a.split(" ");
      const typing = m.typed < words.length;
      return (
        <div key={m.id} className={"ui-asi-qa grid gap-2.5"}>
          <p
            className={"ui-asi-q max-w-[85%] m-0 px-3 py-[7px] text-[13px] leading-5 wrap-anywhere"}
            dir="auto"
          >
            {m.q}
          </p>
          <div className={"ui-asi-a grid gap-2.5 items-start"}>
            <AgentMark id={step} busy={typing} />
            <div>
              <p dir="auto">
                {m.typed === 0 ? (
                  <span className={"ui-asi-dots"}>Thinking</span>
                ) : (
                  <Rich text={words.slice(0, m.typed).join(" ")} />
                )}
                {typing && m.typed > 0 && (
                  <span
                    className={"ui-asi-caret inline-block w-1.5 h-[13px] ml-0.5 rounded-[1px]"}
                    aria-hidden="true"
                  />
                )}
              </p>
              {!typing && m.action && (
                <span className={"ui-asi-actions flex flex-wrap gap-1.5"}>
                  {m.done ? (
                    <span className={"ui-asi-done inline-flex items-center gap-1.5 text-[12px]"}>
                      <Icon icon={Tick02Icon} size={12} stroke={2.4} />
                      {m.action.label}
                    </span>
                  ) : (
                    <ControlButton
                      type="button"
                      className={
                        "ui-asi-btn inline-flex flex-none items-center gap-1.5 h-7 px-2.5 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium whitespace-nowrap [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_filter_140ms_ease]"
                      }
                      data-primary=""
                      disabled={busy}
                      onClick={() => take(m)}
                    >
                      <Icon icon={RepeatIcon} size={13} />
                      {m.action.label}
                    </ControlButton>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>
      );
    });

  const did = agent ? "What the agent did" : "What it did";
  const meta = agent ? "Sonnet 5.5" : "";
  const pending = busyRow(selRow);

  const outputSection = sel && (
    <section className={"ui-asi-sec grid gap-2.5 min-w-0"} aria-label="Output">
      <h3>
        Output
        {data.prev && (
          <ControlButton
            type="button"
            className={
              "ui-asi-link inline-flex items-center gap-[5px] ml-auto px-0.5 py-0 rounded-[4px] text-[12px] font-medium"
            }
            aria-pressed={compare}
            onClick={() => setCompare((c) => !c)}
          >
            <Icon icon={GitCompareIcon} size={12} />
            {compare ? `Comparing with ${PREV}` : `Compare with ${PREV}`}
          </ControlButton>
        )}
      </h3>
      <div className={"ui-asi-card px-3.5 py-3"} data-flash={flash.includes(selRow) || undefined}>
        {fields(sel.fields, prev, pending)}
      </div>
      {sel.warn && !pending && (
        <div className={"ui-asi-fix flex flex-wrap items-center text-[12px] leading-[18px]"}>
          <Icon icon={Alert02Icon} size={14} />
          <span dir="auto">{sel.warn}</span>
          <span className={"ui-asi-actions flex flex-wrap gap-1.5"}>
            {agent && !chat.length && (
              <ControlButton
                type="button"
                className={
                  "ui-asi-btn inline-flex flex-none items-center gap-1.5 h-7 px-2.5 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium whitespace-nowrap [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_filter_140ms_ease]"
                }
                onClick={() => ask(suggestionsOf(selRow, fixed)[0])}
              >
                Ask why
              </ControlButton>
            )}
            <ControlButton
              type="button"
              className={
                "ui-asi-btn inline-flex flex-none items-center gap-1.5 h-7 px-2.5 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium whitespace-nowrap [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_filter_140ms_ease]"
              }
              onClick={() => rerun([selRow], false)}
            >
              Re-run
            </ControlButton>
          </span>
        </div>
      )}
    </section>
  );

  const detailBody = !sel ? (
    <p className={"ui-asi-none m-0 px-4 py-1 text-[12px] leading-[18px]"}>
      Nothing went out of this step.
    </p>
  ) : (
    <>
      <div className={"ui-asi-detail__title flex items-start gap-2 min-w-0"}>
        <ControlButton
          type="button"
          className={"ui-asi-back hidden"}
          aria-label="Back to the items"
          onClick={back}
        >
          <Icon icon={ArrowLeft01Icon} size={16} />
        </ControlButton>
        {sel.id !== "run" && (
          <span
            className={
              "ui-asi-row grid flex-none place-items-center [min-width:max(22px,_calc(var(--asi-digits,_1)_*_1ch_+_10px))] h-[22px] px-[5px] py-0 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--ui-shell-chip)] text-[11px] font-medium [color:var(--ui-shell-muted)] ui-asi-num tabular-nums"
            }
          >
            {sel.id}
          </span>
        )}
        <h2 dir="auto" title={sel.label}>
          {sel.label}
        </h2>
      </div>
      <section className={"ui-asi-sec grid gap-2.5 min-w-0"} aria-label="Input">
        <h3>Input</h3>
        {input ? (
          <div className={"ui-asi-card px-3.5 py-3"}>{fields(input.fields)}</div>
        ) : (
          <p className={"ui-asi-none m-0 px-4 py-1 text-[12px] leading-[18px]"}>
            A trigger starts the run – nothing comes in.
          </p>
        )}
      </section>
      <section className={"ui-asi-sec grid gap-2.5 min-w-0"} aria-label={did}>
        <h3>
          {did}
          <small className={"ui-asi-num tabular-nums"}>{meta}</small>
        </h3>
        {taken ? (
          <>
            {traceList(traceOf(step, selRow, false), false, "before", `${did} first`)}
            {qa(chat.slice(0, chat.indexOf(taken) + 1))}
            <p className={"ui-asi-again flex items-center gap-2 text-[12px]"}>
              Ran again with your note
            </p>
            {traceList(trace, true, "again", `${did} the second time`)}
          </>
        ) : (
          traceList(trace, true, "now", did)
        )}
      </section>
      {outputSection}
      {taken ? qa(chat.slice(chat.indexOf(taken) + 1)) : qa(chat)}
    </>
  );

  const skel = (
    <Loading label="Loading the step">
      <div className={"ui-asi-skel grid gap-7"}>
        <Skeleton width={180} height={10} />
        {[0, 1, 2].map((k) => (
          <span key={k}>
            <Skeleton width={60} height={7} />
            <Skeleton width="90%" height={8} />
            <Skeleton width="70%" height={8} />
          </span>
        ))}
      </div>
    </Loading>
  );

  return (
    <WorkspaceShellScreen
      active="Executions"
      nav={nav}
      groups={[]}
      workspace={workspace}
      workspaceMeta="Pro plan"
      sideCards={false}
      defaultCollapsed
      {...props}
    >
      <div
        ref={root}
        className={"ui-asi grid h-full min-h-0 overflow-hidden"}
        data-view={view}
        data-resizing={resizing || undefined}
        style={(listW !== null ? { "--asi-list-w": `${listW}px` } : {}) as CSSProperties}
      >
        <header className={"ui-asi-head flex items-center gap-2.5 min-w-0 h-[52px]"}>
          {loading ? (
            <Skeleton width={220} height={10} />
          ) : (
            <span className={"ui-asi-head__titles flex items-baseline gap-2.5 min-w-0"}>
              <h1 dir="auto" title={WORKFLOW}>
                {WORKFLOW}
              </h1>
              <small className={"ui-asi-num tabular-nums"}>
                {ran ? `${RUN} · Mon, Dec 7, 09:00` : `${RUN} · not run yet`}
              </small>
            </span>
          )}
          <ControlButton
            type="button"
            className={
              "ui-asi-btn inline-flex flex-none items-center gap-1.5 h-7 px-2.5 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium whitespace-nowrap [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_filter_140ms_ease] ui-asi-head__run ml-auto"
            }
            aria-label={ran ? "Re-run step" : "Run step"}
            disabled={loading || busy}
            onClick={() =>
              rerun(
                items.map((i) => i.id),
                false,
              )
            }
          >
            <Icon icon={ran ? RepeatIcon : PlayIcon} size={13} />
            <span className="ui-asi-head__label">{ran ? "Re-run step" : "Run step"}</span>
          </ControlButton>
        </header>

        {/* The run's steps as quiet tabs – color only where something needs you */}
        <div
          className={
            "ui-asi-steps flex items-center gap-[13px] [padding:0_14px_8px] overflow-x-auto [scrollbar-width:none] [box-shadow:inset_0_-0.5px_0_var(--ui-shell-line)]"
          }
          role="tablist"
          aria-label="Steps of the run"
          onKeyDown={onStepsKey}
        >
          {STEPS.map((s, i) => {
            const st = stateOf(s.id);
            const live = busy && replay?.step === s.id;
            return loading ? (
              <Skeleton key={s.id} width={84} height={10} />
            ) : (
              <ControlButton
                key={s.id}
                type="button"
                role="tab"
                className={
                  "ui-asi-step relative inline-flex flex-none items-center gap-[7px] h-[30px] text-[13px] font-medium whitespace-nowrap"
                }
                data-step={s.id}
                aria-selected={s.id === step}
                aria-controls="ui-asi-main"
                tabIndex={s.id === step ? 0 : -1}
                aria-label={`${i + 1}. ${s.title}, ${st === "idle" ? "not run yet" : st === "warn" ? "needs a fix" : "done"}`}
                onClick={() => setStep(s.id)}
              >
                <StepMark step={s} busy={live} />
                <span dir="auto">{s.title}</span>
                {live ? (
                  <Spinner size={11} className={"ui-asi-step__spin"} />
                ) : (
                  st === "warn" && (
                    <i
                      className={"ui-asi-step__warn w-1.5 h-1.5 rounded-[50%]"}
                      aria-hidden="true"
                    />
                  )
                )}
              </ControlButton>
            );
          })}
        </div>

        <div
          className={
            "ui-asi-main relative grid [grid-template-columns:var(--asi-list)_minmax(0,_1fr)] min-h-0"
          }
          id="ui-asi-main"
          role="tabpanel"
          aria-label={cur.title}
        >
          {/* The items – each one row, the same height; the picked one opens on the right */}
          <aside className={"ui-asi-list flex flex-col min-w-0 min-h-0"} aria-label="Items">
            <p
              className={
                "ui-asi-list__head flex flex-none items-center justify-between gap-2 h-10 m-0 text-[12px] font-medium"
              }
            >
              <span dir="auto">{LIST_TITLE[step] ?? "Items"}</span>
              {!loading && ran && <span className={"ui-asi-num tabular-nums"}>{items.length}</span>}
            </p>
            {loading ? (
              <Loading label="Loading items">
                <div className={"ui-asi-skel grid gap-7 ui-asi-skel--list"}>
                  {[0, 1, 2].map((k) => (
                    <span key={k}>
                      <Skeleton width={140} height={9} />
                      <Skeleton width={90} height={7} />
                    </span>
                  ))}
                </div>
              </Loading>
            ) : !ran ? (
              <p className={"ui-asi-none m-0 px-4 py-1 text-[12px] leading-[18px]"}>
                Nothing yet – the step hasn't run.
              </p>
            ) : (
              <ul
                ref={list}
                className={"ui-asi-items grid flex-1 min-h-0 overflow-y-auto m-0 list-none"}
                role="listbox"
                aria-label={`Items of ${cur.title}`}
                aria-keyshortcuts="ArrowUp ArrowDown PageUp PageDown Home End"
                style={{ "--asi-digits": digits } as CSSProperties}
                onKeyDown={onListKey}
                onScroll={(e) =>
                  big && setWin({ top: e.currentTarget.scrollTop, h: e.currentTarget.clientHeight })
                }
              >
                {first > 0 && <li role="none" aria-hidden="true" style={{ height: first * ROW }} />}
                {shownItems.map((it, n) => {
                  const on = it.id === selRow;
                  const wait = busyRow(it.id);
                  return (
                    <li
                      key={it.id}
                      role="option"
                      aria-selected={on}
                      aria-setsize={items.length}
                      aria-posinset={first + n + 1}
                      tabIndex={on || (!selIn && n === 0) ? 0 : -1}
                      data-row={it.id}
                      data-flash={flash.includes(it.id) || undefined}
                      className={
                        "ui-asi-item relative box-border flex items-center gap-3 h-16 [padding:0_24px_0_22px] [border-bottom:0.5px_solid_var(--ui-shell-line)] [background-clip:padding-box] cursor-pointer [transition:background-color_140ms_ease]"
                      }
                      onClick={() => pick(it.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          pick(it.id);
                        }
                      }}
                    >
                      {it.id !== "run" && (
                        <span
                          className={
                            "ui-asi-row grid flex-none place-items-center [min-width:max(22px,_calc(var(--asi-digits,_1)_*_1ch_+_10px))] h-[22px] px-[5px] py-0 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--ui-shell-chip)] text-[11px] font-medium [color:var(--ui-shell-muted)] ui-asi-num tabular-nums"
                          }
                        >
                          {it.id}
                        </span>
                      )}
                      <span className={"ui-asi-item__text grid flex-1 gap-0.5 min-w-0"}>
                        <b dir="auto" title={it.label}>
                          {it.label}
                        </b>
                        <small dir="auto" className={"ui-asi-num tabular-nums"}>
                          {wait ? "Running…" : summaryOf(step, it)}
                        </small>
                      </span>
                      {wait ? (
                        <Spinner size={12} className={"ui-asi-item__spin flex-none"} />
                      ) : (
                        it.warn && (
                          <span
                            className={
                              "ui-asi-item__warn grid flex-none place-items-center w-[22px] h-[22px]"
                            }
                            title={it.warn}
                          >
                            <Icon icon={Alert02Icon} size={12} />
                            <span
                              className={
                                "ui-asi-sr absolute w-px h-px m-[-1px] overflow-hidden whitespace-nowrap"
                              }
                            >
                              Needs a fix
                            </span>
                          </span>
                        )
                      )}
                    </li>
                  );
                })}
                {last < items.length && (
                  <li
                    role="none"
                    aria-hidden="true"
                    style={{ height: (items.length - last) * ROW }}
                  />
                )}
              </ul>
            )}
          </aside>
          <Splitter
            className="ui-asi-split--list"
            label="Resize the items"
            value={
              listW ??
              root.current?.querySelector<HTMLElement>(".ui-asi-list")?.offsetWidth ??
              LIST.def
            }
            limits={() => [
              LIST.min,
              Math.max(
                LIST.min,
                Math.min(
                  LIST.max,
                  (root.current?.querySelector<HTMLElement>(".ui-asi-main")?.offsetWidth ?? 1000) -
                    DETAIL,
                ),
              ),
            ]}
            onChange={setListW}
            onDrag={setResizing}
          />

          <div className={"ui-asi-detail flex flex-col min-w-0 min-h-0"}>
            <div className={"ui-asi-detail__scroll flex-1 min-h-0 overflow-y-auto"} ref={detail}>
              <div className={"ui-asi-detail__inner grid gap-6 max-w-[680px] mx-auto my-0"}>
                {loading ? (
                  skel
                ) : !ran ? (
                  <div className={"ui-asi-start grid gap-1.5 px-6 py-20 text-center"}>
                    <StepMark step={cur} />
                    <b>{cur.title} hasn't run yet</b>
                    <span>
                      Run it to see what comes in, what it does with each item and what goes out.
                    </span>
                    <ControlButton
                      type="button"
                      className={
                        "ui-asi-btn inline-flex flex-none items-center gap-1.5 h-7 px-2.5 py-0 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium whitespace-nowrap [color:var(--ui-shell-ink)] [transition:box-shadow_140ms_ease,_filter_140ms_ease]"
                      }
                      data-primary=""
                      onClick={() =>
                        rerun(
                          items.map((i) => i.id),
                          false,
                        )
                      }
                    >
                      <Icon icon={PlayIcon} size={13} />
                      Run step
                    </ControlButton>
                  </div>
                ) : (
                  detailBody
                )}
              </div>
            </div>
            {agent && ran && !loading && sel && (
              <form
                className={"ui-asi-ask flex-none w-full max-w-[680px] mx-auto my-0"}
                onSubmit={(e) => {
                  e.preventDefault();
                  ask(draft);
                }}
              >
                <span className={"ui-asi-ask__field flex items-center gap-1.5 h-10"}>
                  <BaseInput
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Ask the agent about row ${selRow}…`}
                    aria-label={`Ask the agent about row ${selRow}`}
                    dir="auto"
                  />
                  <ControlButton
                    type="submit"
                    className={
                      "ui-asi-send grid flex-none place-items-center w-7 h-7 rounded-[50%]"
                    }
                    aria-label="Ask"
                    disabled={!draft.trim()}
                  >
                    <Icon icon={ArrowUp02Icon} size={14} stroke={2.2} />
                  </ControlButton>
                </span>
              </form>
            )}
          </div>
        </div>
        <p
          className={"ui-asi-sr absolute w-px h-px m-[-1px] overflow-hidden whitespace-nowrap"}
          aria-live="polite"
        >
          {said}
        </p>
      </div>
    </WorkspaceShellScreen>
  );
}

/* ---------- Styles ---------- */
