"use client";

import { isSupportedColor as okColor } from "../internal/values";
import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { scrollOverflowWithKeys } from "../lib/scroll-overflow";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Case Model – an open case worked by agents and people, drawn as a CMMN case plan, in a single self-contained file.
 *   · the case is a folder: its name on the tab, its case file on the right – documents and data that come in over time
 *   · stages are quiet light gray, dashed areas side by side; in them, tasks as white cards – an agent (pixel mark), a person
 *     (photo) or a tool (logo) – and milestones as pills
 *   · a task only starts once its entry criterion holds – the small diamond on its edge fills when everything it waits
 *     for is there: a document in the case file, another task, a milestone
 *   · optional (discretionary) tasks are dashed and only run once someone plans them; a person's task waits for approval
 *   · a light runs along the dotted connector when a task finishes, and a soft fill passes through the task it starts
 *   · click (or Enter on) a task or milestone for its card: what it waits for, its state, Approve or Plan task
 */

export type CaseItem = {
  id: string;
  /** "Claim form", "Photos" */
  label: string;
  /** Milliseconds after the case opens that it comes in – leave it out for one that's there from the start */
  at?: number;
};

export type CaseStage = {
  id: string;
  label: string;
};

export type CaseTask = {
  id: string;
  stage: string;
  /** "Assess the damage" */
  label: string;
  /** Who does it – an agent (pixel mark), a person (photo, waits for approval) or a tool (logo) */
  kind: "agent" | "person" | "tool";
  /** "Vision agent", "Mara Lindqvist", "Stripe" */
  by: string;
  /** The agent's id (its pixel mark) – default the task's id */
  agentId?: string;
  /** An agent's color */
  color?: string;
  photo?: string;
  logo?: ReactNode;
  /** Ids of case file items, tasks and milestones it waits for – all of them */
  entry?: string[];
  /** A discretionary task – dashed, runs only once planned */
  optional?: boolean;
  /** How long it takes in the run, in milliseconds – default by kind */
  takes?: number;
};

export type CaseMilestone = {
  id: string;
  stage: string;
  label: string;
  entry?: string[];
};

/** One case – a folder of its own; several sit side by side as tabs */
export type CaseFile = {
  id: string;
  /** "Claim #4821" – on the folder's tab */
  name: string;
  /** "Water damage" – shown when you hover its tab */
  detail?: string;
  /** The case's color – its tab's folder icon in full, the tile in a light tint. Default the palette in order */
  color?: string;
  stages: CaseStage[];
  items?: CaseItem[];
  tasks: CaseTask[];
  milestones?: CaseMilestone[];
  /** Optional tasks planned from the start */
  planned?: string[];
};

export type CasePlanProps = {
  /** Several cases as folder tabs side by side – a click on a tab opens that case. Or give one case with the props below */
  cases?: CaseFile[];
  /** The case open first – default the first */
  defaultCase?: string;
  /** Called with a case's id when its tab is opened */
  onCaseChange?: (caseId: string) => void;
  /** One case: "Claim #4821" – on the folder's tab */
  name?: string;
  /** "Water damage" */
  detail?: string;
  stages?: CaseStage[];
  items?: CaseItem[];
  tasks?: CaseTask[];
  milestones?: CaseMilestone[];
  /** Optional tasks planned from the start */
  planned?: string[];
  /** A person's task approves itself after a moment, as if they'd decided – default true. Off: only Approve does */
  autoApprove?: boolean;
  /** Start the case over once it's closed – default true */
  loop?: boolean;
  /** Called when a person's task is approved, or an optional task planned, from its card */
  onApprove?: (taskId: string) => void;
  onPlan?: (taskId: string) => void;
  className?: string;
};

type Plan = {
  /** When each item, task and milestone is there / done – Infinity when it never gets there */
  done: Map<string, number>;
  /** When a task's entry criterion holds and it starts */
  start: Map<string, number>;
  end: number;
};

type Box = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  stage: number;
  kind: "task" | "milestone";
};

type Wire = {
  id: string;
  from: string;
  to: string;
  d: string;
  port: [number, number];
  side: "left" | "top";
};

type TaskState = "waiting" | "optional" | "active" | "approval" | "done";

/* ---------- Styles ---------- */

const stateBadgeVariants = cva(
  "inline-flex flex-none items-center gap-1 h-5 px-1.5 rounded-[5px] text-[11px] font-medium whitespace-nowrap [&>svg]:size-[11px] forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      state: {
        waiting: "bg-foreground/[0.05] dark:bg-foreground/[0.08] text-muted-foreground",
        active: "bg-info-soft text-info",
        approval: "bg-warning-soft text-warning",
        done: "bg-success-soft text-success",
        optional: "bg-transparent shadow-[inset_0_0_0_1px_var(--border)] text-muted-foreground",
      },
    },
    defaultVariants: {
      state: "waiting",
    },
  },
);

const iconBtnClass =
  "grid place-items-center size-[max(26px,var(--cm-hit))] [@media(pointer:coarse)]:size-[max(36px,var(--cm-hit))] m-0 p-0 border-0 rounded-[7px] bg-transparent text-muted-foreground cursor-pointer transition-[background-color,color] duration-[140ms] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] hover:bg-muted hover:text-foreground forced-colors:border forced-colors:border-[ButtonText]";

const actionBtnClass =
  "inline-flex items-center justify-center gap-1.5 h-7 [@media(pointer:coarse)]:h-9 m-0 px-2.5 border-0 rounded-md bg-muted/60 shadow-[inset_0_0_0_0.5px_var(--border)] text-foreground text-[12px] font-medium cursor-pointer transition-colors duration-[140ms] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] hover:bg-muted [&>svg]:size-[13px] [&>svg]:text-info forced-colors:border forced-colors:border-[ButtonText]";

const popClass =
  "absolute z-6 grid grid-cols-[minmax(0,1fr)] gap-1.5 w-[min(300px,calc(100%-16px))] p-1.5 rounded-[12px] bg-popover shadow-float ring-[0.5px] ring-border [direction:ltr] focus-visible:outline-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] fill-mode-both forced-colors:border forced-colors:border-[CanvasText]";

/* ---------- Marks and icons ---------- */

function Mark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      data-slot="case-model-mark"
      className="grid flex-none [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center] size-4"
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id || "agent").map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] [background:var(--csmc-tint,var(--info))]",
            busy
              ? on
                ? "opacity-100 motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]"
                : "opacity-[0.16]"
              : on
                ? "opacity-100"
                : "opacity-0",
          )}
          style={{
            animationDelay: `${WAVE[i]}ms`,
          }}
        />
      ))}
    </span>
  );
}

function Face({ name, photo }: { name: string; photo?: string }) {
  const [failed, setFailed] = useState(false);
  const letter = Array.from(String(name || "?").trim())[0]?.toUpperCase() || "?";
  return (
    <span className="grid place-items-center size-full overflow-hidden rounded-[inherit] text-[11px] font-semibold text-muted-foreground [&>img]:block [&>img]:size-full [&>img]:object-cover">
      {photo && !failed ? <img src={photo} alt="" onError={() => setFailed(true)} /> : letter}
    </span>
  );
}

/* Folder, document, flag, check, clock, play, pause, restart – Hugeicons Free (MIT, © Hugeicons, hugeicons.com) */
const Icon = ({ d, size = 13, w = 1.8 }: { d: ReactNode; size?: number; w?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={w}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    {d}
  </svg>
);

const FolderIcon = () => (
  <Icon
    size={16}
    w={1.6}
    d={
      <path d="M3.5 7.5c0-1.4 1.1-2.5 2.5-2.5h3.6c.6 0 1.2.3 1.6.7l1.1 1.3c.4.5 1 .7 1.6.7H18c1.4 0 2.5 1.1 2.5 2.5V17c0 1.4-1.1 2.5-2.5 2.5H6c-1.4 0-2.5-1.1-2.5-2.5V7.5Z" />
    }
  />
);

const DocIcon = () => (
  <Icon
    d={
      <>
        <path d="M6 3.5h7.5L18.5 8.5V19a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5Z" />
        <path d="M13 3.5V9h5.5M8 13h8M8 16.5h5" />
      </>
    }
  />
);

const FlagIcon = () => (
  <Icon
    d={
      <>
        <path d="M5 21V4" />
        <path d="M5 4.5h11.5l-2.5 4 2.5 4H5" />
      </>
    }
  />
);

const CheckIcon = () => <Icon w={2.2} d={<path d="M5.5 12.5l4 4 9-9.5" />} />;

const ClockIcon = () => (
  <Icon
    d={
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    }
  />
);

const StageIcon = () => (
  <Icon d={<rect x="3.5" y="5.5" width="17" height="13" rx="3" strokeDasharray="3 2.6" />} />
);

const Pause = () => (
  <Icon
    d={
      <>
        <path d="M8.5 6v12M15.5 6v12" />
      </>
    }
  />
);

const Play = () => <Icon d={<path d="M8 5.5v13l10.5-6.5L8 5.5Z" />} />;

const Restart = () => (
  <Icon
    d={
      <>
        <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" />
        <path d="M4.5 4.5V9H9" />
      </>
    }
  />
);

const ToolIcon = () => (
  <Icon
    size={16}
    w={1.6}
    d={
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M8.5 12h7M12 8.5v7" />
      </>
    }
  />
);

/** A thin progress ring – how many of the things it waits for are there */
function Ring({ done, of }: { done: number; of: number }) {
  const r = 5.25;
  const c = 2 * Math.PI * r;
  const part = of ? Math.min(1, done / of) : 0;
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" className="block flex-none" aria-hidden="true">
      <circle cx="7" cy="7" r={r} fill="none" strokeWidth="1.5" className="stroke-border" />
      <circle
        cx="7"
        cy="7"
        r={r}
        fill="none"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray={`${c * part} ${c}`}
        transform="rotate(-90 7 7)"
        className="stroke-info [transition:stroke-dasharray_400ms_cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
      />
    </svg>
  );
}

/* ---------- Geometry and timing ---------- */

const G = {
  stageW: 240,
  gap: 60,
  pad: 16,
  tab: 48,
  head: 46,
  card: [208, 84] as const,
  slot: 112,
  pill: 34,
  pillSlot: 56,
};
const R = 10; // the corners of the connectors
const LAYERS = 4; // the light: a few dashes, each shorter, for a soft tail
const LIGHT = 750; // a light's run along a connector – a task starts as it arrives
const TICK = 100;
const TONES = [
  "var(--info)",
  "var(--chart-5)",
  "var(--ui-pink)",
  "var(--chart-1)",
  "var(--ui-teal)",
  "var(--success)",
];
const TAKES = {
  agent: 2200,
  tool: 1300,
  person: 2800,
} as const;

const fin = (n: unknown, d = 0) => (typeof n === "number" && Number.isFinite(n) ? n : d);

/** A light running once along a connector – a few dashes, each a little shorter, for a soft tail */
function Light({ d }: { d: string }) {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    const g = ref.current;
    if (!g || reduced()) return;
    const paths = [...g.querySelectorAll("path")];
    const len = paths[0]?.getTotalLength?.() ?? 0;
    if (!len) return;
    const L = Math.min(64, len * 0.7);
    const runs = paths.map((el, k) => {
      const l = (L * (k + 1)) / LAYERS;
      el.style.strokeDasharray = `${l} ${len + L * 2}`;
      return el.animate([{ strokeDashoffset: l }, { strokeDashoffset: -(len + L) + l }], {
        duration: LIGHT + 250,
        easing: "cubic-bezier(0.45, 0, 0.25, 1)",
        fill: "forwards",
      });
    });
    return () => runs.forEach((r) => r.cancel());
  }, [d]);
  return (
    <g
      ref={ref}
      className="[filter:drop-shadow(0_0_3px_color-mix(in_srgb,var(--info)_60%,transparent))] [&>path]:fill-none [&>path]:stroke-info [&>path]:[stroke-width:2] [&>path]:[stroke-opacity:0.3] [&>path]:[stroke-linecap:butt] motion-reduce:hidden"
    >
      {Array.from({ length: LAYERS }, (_, k) => (
        <path
          key={k}
          d={d}
          style={{
            strokeDasharray: `0 ${1e6}`,
          }}
        />
      ))}
    </g>
  );
}

/** The task that starts: a soft fill runs once through it – in where its connector comes in, out the far side */
function Wave({ run, dir }: { run: number; dir: "x" | "y" }) {
  const floodRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = floodRef.current;
    if (!run || !el || reduced()) return;
    const fx = dir === "x" ? 1 : 0;
    const fy = dir === "y" ? 1 : 0;
    const pass = el.animate(
      [
        { opacity: 0, transform: `translate(${fx * -110}%, ${fy * -110}%)` },
        { opacity: 1, offset: 0.18 },
        { opacity: 1, offset: 0.78 },
        { opacity: 0, transform: `translate(${fx * 110}%, ${fy * 110}%)` },
      ],
      {
        duration: 1150,
        easing: "cubic-bezier(0.35, 0.05, 0.45, 0.95)",
        fill: "both",
      },
    );
    return () => pass.cancel();
  }, [run, dir]);

  return (
    <span
      data-slot="case-model-wave"
      className="absolute inset-0 z-0 overflow-hidden rounded-[inherit] pointer-events-none motion-reduce:hidden"
      data-dir={dir}
      data-run={run ? "" : undefined}
      aria-hidden="true"
    >
      <span
        ref={floodRef}
        className={cn(
          "absolute opacity-0 before:content-[''] before:absolute before:inset-0 before:[background:color-mix(in_srgb,var(--info)_5%,transparent)]",
          dir === "y"
            ? "-inset-y-[20%] inset-x-0 -translate-y-[110%] before:[mask-image:linear-gradient(180deg,transparent,#000_22%,#000_78%,transparent)]"
            : "inset-y-0 -inset-x-[20%] -translate-x-[110%] before:[mask-image:linear-gradient(90deg,transparent,#000_22%,#000_78%,transparent)]",
        )}
      >
        <i className="absolute -top-[40%] -left-[30%] size-[120%] rounded-[46%_54%_52%_48%/50%_46%_54%_50%] [background:radial-gradient(closest-side,color-mix(in_srgb,var(--info)_14%,transparent),transparent)] blur-[8px]" />
        <i className="absolute top-[10%] left-[30%] size-[95%] rounded-[46%_54%_52%_48%/50%_46%_54%_50%] [background:radial-gradient(closest-side,color-mix(in_srgb,var(--chart-2)_12%,transparent),transparent)] blur-[8px]" />
        <i className="absolute top-[35%] -left-[10%] size-[80%] rounded-[46%_54%_52%_48%/50%_46%_54%_50%] [background:radial-gradient(closest-side,color-mix(in_srgb,var(--info)_10%,transparent),transparent)] blur-[8px]" />
      </span>
    </span>
  );
}

/** The whole run, worked out from the clock's zero: when every item arrives, every task starts and ends */
function schedule(
  items: CaseItem[],
  tasks: CaseTask[],
  miles: CaseMilestone[],
  planned: Map<string, number>,
  approved: Map<string, number>,
  auto: boolean,
): Plan {
  const done = new Map<string, number>();
  const start = new Map<string, number>();
  items.forEach((i) => done.set(i.id, Math.max(0, fin(i.at))));
  const optional = new Set(tasks.filter((t) => t.optional).map((t) => t.id));
  const known = new Set([
    ...items.map((i) => i.id),
    ...tasks.map((t) => t.id),
    ...miles.map((m) => m.id),
  ]);
  // Entries that count: known ids, and no optional task that isn't planned – CMMN ignores discretionary items not planned
  const needs = (entry?: string[]) =>
    (Array.isArray(entry) ? entry : []).filter(
      (e) => known.has(e) && (!optional.has(e) || planned.has(e)),
    );
  for (let pass = 0; pass < 64; pass++) {
    let changed = false;
    for (const t of tasks) {
      if (done.has(t.id)) continue;
      if (t.optional && !planned.has(t.id)) continue;
      const req = needs(t.entry).filter((e) => e !== t.id);
      if (!req.every((e) => done.has(e))) continue;
      const ready = req.length
        ? Math.max(...req.map((e) => done.get(e)!)) +
          (req.some((e) => items.every((i) => i.id !== e)) ? LIGHT : 250)
        : 250;
      const s = Math.max(ready, t.optional ? planned.get(t.id)! : 0);
      const takes = Math.max(300, fin(t.takes, TAKES[t.kind] ?? TAKES.agent));
      const e =
        t.kind === "person"
          ? approved.has(t.id)
            ? Math.max(s + 300, approved.get(t.id)!)
            : auto
              ? s + takes
              : Infinity
          : s + takes;
      start.set(t.id, s);
      done.set(t.id, e);
      changed = true;
    }
    for (const m of miles) {
      if (done.has(m.id)) continue;
      const req = needs(m.entry).filter((e) => e !== m.id);
      if (!req.every((e) => done.has(e))) continue;
      done.set(m.id, req.length ? Math.max(...req.map((e) => done.get(e)!)) + LIGHT : 250);
      changed = true;
    }
    if (!changed) break;
  }
  const required = [
    ...tasks.filter((t) => !t.optional || planned.has(t.id)).map((t) => t.id),
    ...miles.map((m) => m.id),
  ];
  const end = required.length
    ? Math.max(
        ...required.map((id) => done.get(id) ?? Infinity),
        ...items.map((i) => done.get(i.id)!),
      )
    : 0;
  return { done, start, end };
}

/* ---------- Component ---------- */

export function CasePlan({
  cases,
  defaultCase,
  onCaseChange,
  name,
  detail,
  stages: oneStages,
  items: oneItems,
  tasks: oneTasks,
  milestones: oneMiles,
  planned: onePlanned,
  autoApprove = true,
  loop = true,
  onApprove,
  onPlan,
  className,
}: CasePlanProps) {
  const uniq = <T extends { id: string }>(list: T[] | undefined, seen = new Set<string>()) =>
    (Array.isArray(list) ? list : []).filter(
      (x) => x && typeof x.id === "string" && x.id && !seen.has(x.id) && !!seen.add(x.id),
    );

  // The cases – several as tabs, or the one given by the props
  const files: CaseFile[] = uniq(cases).length
    ? uniq(cases)
    : [
        {
          id: "case",
          name: name ?? "",
          detail,
          stages: oneStages ?? [],
          items: oneItems,
          tasks: oneTasks ?? [],
          milestones: oneMiles,
          planned: onePlanned,
        },
      ];
  const [activeId, setActiveId] = useState(() =>
    defaultCase && files.some((f) => f.id === defaultCase) ? defaultCase : files[0].id,
  );
  const cur = files.find((f) => f.id === activeId) ?? files[0];
  const rawItems = cur.items ?? [];
  const rawTasks = cur.tasks;
  const rawMiles = cur.milestones ?? [];
  const rawPlanned = cur.planned;

  // One id space for everything that can be waited for
  const ids = new Set<string>();
  const stages = uniq(cur.stages);
  const stageIx = new Map(stages.map((s, i) => [s.id, i]));
  const items = uniq(rawItems, ids);
  const tasks = uniq(rawTasks, ids).filter((t) => stageIx.has(t.stage));
  const miles = uniq(rawMiles, ids).filter((m) => stageIx.has(m.stage));
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const mileById = new Map(miles.map((m) => [m.id, m]));
  const itemById = new Map(items.map((i) => [i.id, i]));
  const labelOf = (id: string) =>
    taskById.get(id)?.label?.trim() ||
    mileById.get(id)?.label?.trim() ||
    itemById.get(id)?.label?.trim() ||
    "Untitled";

  // ---- The clock, and the run worked out from it ----
  const [clock, setClock] = useState(0);
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [planned, setPlanned] = useState<Map<string, number>>(
    () => new Map((rawPlanned ?? []).map((id) => [id, 0])),
  );
  const [approved, setApproved] = useState<Map<string, number>>(() => new Map());
  const plan = useMemo(
    () => schedule(items, tasks, miles, planned, approved, autoApprove),
    [
      JSON.stringify([items, tasks.map(({ logo: _logo, ...t }) => t), miles]),
      planned,
      approved,
      autoApprove,
    ],
  );
  const at = (id: string) => plan.done.get(id) ?? Infinity;
  const startOf = (id: string) => plan.start.get(id) ?? Infinity;

  // ---- The info card (one at a time); the run holds while it's open ----
  const [open, setOpen] = useState<string | null>(null);
  const held = !!open;
  useEffect(() => {
    if (!playing || held) return;
    const t = window.setInterval(() => setClock((c) => c + TICK), TICK);
    return () => window.clearInterval(t);
  }, [playing, held]);

  // Closed: a moment to see it, then the case opens again
  const closed = Number.isFinite(plan.end) && clock >= plan.end;
  useEffect(() => {
    if (!closed || !loop || !playing || held) return;
    const t = window.setTimeout(() => restart(), 2600);
    return () => window.clearTimeout(t);
  }, [closed, loop, playing, held]);

  // Another case: its own run from the start
  const firstCase = useRef(true);
  useEffect(() => {
    if (firstCase.current) {
      firstCase.current = false;
      return;
    }
    restart();
  }, [cur.id]);

  function restart() {
    setClock(0);
    setRound((r) => r + 1);
    setApproved(new Map());
    setPlanned(new Map((rawPlanned ?? []).map((id) => [id, 0])));
    setOpen(null);
  }

  const known = (e: string) => taskById.has(e) || mileById.has(e) || itemById.has(e);
  const counts = (e: string) => known(e) && (!taskById.get(e)?.optional || planned.has(e));
  const needsOf = (entry?: string[], self?: string) => [
    ...new Set((Array.isArray(entry) ? entry : []).filter((e) => e !== self && counts(e))),
  ];
  const stateOf = (t: CaseTask): TaskState => {
    if (clock >= at(t.id)) return "done";
    if (clock >= startOf(t.id)) return t.kind === "person" ? "approval" : "active";
    return t.optional && !planned.has(t.id) ? "optional" : "waiting";
  };
  const met = (e: string) => clock >= at(e) + (itemById.has(e) ? 0 : LIGHT * 0.9);

  // ---- Layout: stages side by side, tasks stacked in each, milestones under them ----
  const [CW, CH] = G.card;
  const boxes: Box[] = [];
  const stageBoxes = stages.map((s, si) => {
    const x = G.pad + si * (G.stageW + G.gap);
    let y = G.tab + G.pad + G.head;
    tasks
      .filter((t) => t.stage === s.id)
      .forEach((t) => {
        boxes.push({
          id: t.id,
          x: x + (G.stageW - CW) / 2,
          y,
          w: CW,
          h: CH,
          stage: si,
          kind: "task",
        });
        y += G.slot;
      });
    miles
      .filter((m) => m.stage === s.id)
      .forEach((m) => {
        boxes.push({
          id: m.id,
          x: x + (G.stageW - CW) / 2,
          y,
          w: CW,
          h: G.pill,
          stage: si,
          kind: "milestone",
        });
        y += G.pillSlot;
      });
    return {
      ...s,
      x,
      y: G.tab + G.pad,
      h: y - (G.tab + G.pad),
    };
  });
  const boxOf = new Map(boxes.map((b) => [b.id, b]));

  // Every case is drawn as wide and as tall as the biggest one, so switching never makes the folder jump
  const sizeOf = (f: CaseFile) => {
    const st = uniq(f.stages);
    const stIds = new Set(st.map((x) => x.id));
    const tall = st.map(
      (x) =>
        G.head +
        (Array.isArray(f.tasks) ? f.tasks : []).filter(
          (t) => t && t.stage === x.id && stIds.has(t.stage),
        ).length *
          G.slot +
        (Array.isArray(f.milestones) ? f.milestones : []).filter((m) => m && m.stage === x.id)
          .length *
          G.pillSlot,
    );
    return { n: st.length, h: Math.max(0, ...tall) };
  };
  const sizes = files.map(sizeOf);
  const most = Math.max(1, stages.length, ...sizes.map((x) => x.n));
  const W = G.pad * 2 + most * G.stageW + (most - 1) * G.gap;
  const tallest = Math.max(G.head + 40, ...stageBoxes.map((s) => s.h), ...sizes.map((x) => x.h));
  const H = G.tab + G.pad + tallest + G.pad;

  // ---- Connectors: from what it waits for to its diamond – on the top edge from just above, else the left ----
  const wires: Wire[] = [];
  boxes.forEach((b) => {
    const entry = b.kind === "task" ? taskById.get(b.id)?.entry : mileById.get(b.id)?.entry;
    needsOf(entry, b.id).forEach((e) => {
      const s = boxOf.get(e);
      if (!s) return;
      if (s.stage === b.stage && s.y < b.y) {
        const x = b.x + b.w / 2;
        wires.push({
          id: `${e}>${b.id}`,
          from: e,
          to: b.id,
          d: `M${x} ${s.y + s.h}V${b.y - 6}`,
          port: [x, s.y + s.h],
          side: "top",
        });
        return;
      }
      const x1 = s.stage <= b.stage ? s.x + s.w : s.x;
      const y1 = s.y + s.h / 2;
      const x2 = b.x - 6;
      const y2 = b.y + b.h / 2;
      let d: string;
      if (s.stage < b.stage) {
        const mx = x1 + (x2 - x1) / 2 + (G.stageW - CW) / 4;
        const r = Math.max(0, Math.min(R, Math.abs(y2 - y1) / 2));
        const dir = y2 >= y1 ? 1 : -1;
        d =
          Math.abs(y2 - y1) < 1
            ? `M${x1} ${y1}H${x2}`
            : `M${x1} ${y1}H${mx - r}Q${mx} ${y1} ${mx} ${y1 + dir * r}V${y2 - dir * r}Q${mx} ${y2} ${mx + r} ${y2}H${x2}`;
      } else {
        // Same stage from below, or a later stage: round the left side
        const gx = Math.min(x1, b.x) - (G.stageW - CW) / 2 + 4;
        d = `M${x1} ${y1}H${gx}V${y2}H${x2}`;
      }
      wires.push({
        id: `${e}>${b.id}`,
        from: e,
        to: b.id,
        d,
        port: [x1, y1],
        side: "left",
      });
    });
  });

  const sides = (id: string) => ({
    top: wires.some((w) => w.to === id && w.side === "top"),
    left: wires.some((w) => w.to === id && w.side === "left") || !wires.some((w) => w.to === id),
  });
  const sideMet = (id: string, side: "top" | "left", entry?: string[]) => {
    const all = needsOf(entry, id);
    const mine = all.filter((e) => {
      const w = wires.find((x) => x.to === id && x.from === e);
      return w ? w.side === side : side === "left";
    });
    return mine.length ? mine.every(met) : side === "left" && !all.length;
  };

  // ---- The zoom to fit – never larger, never below 62%, then it scrolls sideways with a fade ----
  const frame = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const controlSize = Math.ceil(24 / zoom);
  useLayoutEffect(() => {
    const f = frame.current;
    if (!f) return;
    const fit = () => setZoom(Math.max(0.62, Math.min(1, (f.clientWidth - 2) / W)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(f);
    return () => ro.disconnect();
  }, [W]);

  const [more, setMore] = useState<{ l: boolean; r: boolean }>({ l: false, r: false });
  useEffect(() => {
    const f = frame.current;
    if (!f) return;
    const check = () => {
      const max = f.scrollWidth - f.clientWidth;
      const x = Math.abs(f.scrollLeft);
      const rtl = getComputedStyle(f).direction === "rtl";
      const fromStart = max > 2 && x > 2;
      const toEnd = max > 2 && x < max - 2;
      const l = rtl ? toEnd : fromStart;
      const r = rtl ? fromStart : toEnd;
      setMore((m) => (m.l === l && m.r === r ? m : { l, r }));
    };
    check();
    f.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(f);
    return () => {
      f.removeEventListener("scroll", check);
      ro.disconnect();
    };
  }, [zoom, W]);

  // ---- Opening another case: the old one stays as a still picture that fades out while the new one fades in ----
  const openCase = (id: string) => {
    if (id === cur.id) return;
    const now = stage.current?.querySelector<HTMLElement>(
      ':scope > [data-slot="case-model-case"][data-phase="enter"]',
    );
    if (now && stage.current && !reduced()) {
      const ghost = now.cloneNode(true) as HTMLElement;
      ghost.setAttribute("data-phase", "leave");
      ghost.setAttribute("aria-hidden", "true");
      ghost.setAttribute("inert", "");
      ghost.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
      stage.current.appendChild(ghost);
      window.setTimeout(() => ghost.remove(), 460);
    }
    setActiveId(id);
    onCaseChange?.(id);
  };

  // ---- The tabs: arrow keys between them ----
  const tabsRef = useRef<HTMLDivElement>(null);
  const onTabsKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (files.length < 2 || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const i = files.findIndex((f) => f.id === cur.id);
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step = (e.key === "ArrowRight") !== rtl ? 1 : -1;
    const n =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? files.length - 1
          : (i + step + files.length) % files.length;
    openCase(files[n].id);
    tabsRef.current?.querySelector<HTMLElement>(`[data-tab="${CSS.escape(files[n].id)}"]`)?.focus();
  };

  // ---- The info card: centered below the task, above when it'd be cut off; focus in by keyboard, back on Esc ----
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const popId = "csmc-pop-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [popAt, setPopAt] = useState({ top: 0, left: 0 });
  const trigger = useRef<HTMLElement | null>(null);
  const focusPop = useRef(false);
  const toggle = (id: string, e: ReactMouseEvent<HTMLElement>) => {
    trigger.current = e.currentTarget;
    focusPop.current = e.detail === 0;
    setOpen((o) => (o === id ? null : id));
  };

  useLayoutEffect(() => {
    if (!open) return;
    const host = root.current;
    const el = stage.current?.querySelector<HTMLElement>(`[data-box="${CSS.escape(open)}"]`);
    if (!host || !el) return;
    const h = host.getBoundingClientRect();
    const k = host.offsetWidth ? h.width / host.offsetWidth : 1;
    const r = el.getBoundingClientRect();
    // The card is zoomed like the diagram, so its text matches the cards'
    const width = Math.min(300 * zoom, host.offsetWidth - 16);
    const popH = (popRef.current?.getBoundingClientRect().height ?? 0) / k;
    const below = (r.bottom - h.top) / k + 8;
    const above = (r.top - h.top) / k - 8 - popH;
    let minY = -Infinity;
    let maxY = Infinity;
    for (
      let p = host.parentElement;
      p && p !== document.body && p !== document.documentElement;
      p = p.parentElement
    ) {
      if (getComputedStyle(p).overflowY === "visible") continue;
      const c = p.getBoundingClientRect();
      minY = (c.top - h.top) / k + 6;
      maxY = (c.bottom - h.top) / k - 6;
      break;
    }
    const top =
      !popH || below + popH <= maxY
        ? below
        : above >= minY
          ? above
          : maxY - below >= (r.top - h.top) / k - minY
            ? Math.max(minY, maxY - popH)
            : Math.max(minY, above);
    const cx = (r.left + r.width / 2 - h.left) / k;
    setPopAt({
      top: top / zoom,
      left: Math.max(8, Math.min(host.offsetWidth - width - 8, cx - width / 2)) / zoom,
    });
  }, [open, zoom]);

  useEffect(() => {
    if (!open) return;
    if (focusPop.current) {
      focusPop.current = false;
      popRef.current?.focus();
    }
    const down = (e: PointerEvent) => {
      const el = getEventTarget(e) as Element | null;
      if (el?.closest?.('[data-slot="case-model-hit"], [data-slot="case-model-pop"]')) return;
      setOpen(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      const t = trigger.current;
      if (t && (root.current?.contains(getActiveElement()) || getActiveElement() === document.body))
        t.focus();
    };
    const scrolled = () => setOpen(null);
    const f = frame.current;
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    f?.addEventListener("scroll", scrolled, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
      f?.removeEventListener("scroll", scrolled);
    };
  }, [open]);

  // ---- What the live region says: the newest change ----
  const events = [
    ...tasks.flatMap((t) => [
      {
        t: startOf(t.id),
        text: t.kind === "person" ? `${t.label} waits for ${t.by}` : `${t.label} started`,
      },
      {
        t: at(t.id),
        text: `${t.label} done`,
      },
    ]),
    ...miles.map((m) => ({
      t: at(m.id),
      text: `Milestone reached: ${m.label}`,
    })),
    ...items
      .filter((i) => fin(i.at) > 0)
      .map((i) => ({
        t: at(i.id),
        text: `${i.label} came in`,
      })),
  ].filter((e) => Number.isFinite(e.t) && e.t <= clock);
  const latest = events.sort((a, b) => b.t - a.t)[0]?.text ?? "";
  const card = open ? (taskById.get(open) ?? null) : null;
  const mileCard = open ? (mileById.get(open) ?? null) : null;

  const STATE_TEXT: Record<TaskState, string> = {
    waiting: "Waiting",
    optional: "Optional",
    active: "Working",
    approval: "Needs approval",
    done: "Done",
  };
  const secs = (ms: number) =>
    Number.isFinite(ms) ? `${Math.max(1, Math.round(ms / 1000))}s` : "—";

  const tile = (t: CaseTask, busy?: boolean, inPop?: boolean) => (
    <span
      className={cn(
        "grid flex-none place-items-center size-7 overflow-hidden rounded-md bg-card shadow-xs ring-[0.5px] ring-border/70 text-muted-foreground",
        inPop ? "[&>svg]:size-3.5" : "[&>svg]:size-4",
      )}
      data-kind={t.kind}
      style={
        t.kind === "agent" && okColor(t.color)
          ? ({ "--csmc-tint": t.color } as CSSProperties)
          : undefined
      }
    >
      {t.kind === "person" ? (
        <Face name={t.by} photo={t.photo} />
      ) : t.kind === "agent" ? (
        <Mark id={t.agentId || t.id} busy={busy} />
      ) : (
        (t.logo ?? <ToolIcon />)
      )}
    </span>
  );

  const multiTabs = files.length > 1;
  const moreAttr = more.l && more.r ? "both" : more.l ? "start" : more.r ? "end" : undefined;

  return (
    <section
      ref={root}
      data-slot="case-model"
      className={cn(
        "relative box-border block w-full font-sans text-[13px] leading-5 text-start text-muted-foreground tabular-nums antialiased [&_svg]:block [&_svg]:flex-none",
        className,
      )}
      aria-label={`Case: ${name?.trim() || "Untitled"}`}
    >
      <div
        ref={frame}
        data-slot="case-model-frame"
        tabIndex={0}
        role="region"
        aria-label="Case workflow"
        onKeyDown={scrollOverflowWithKeys}
        className={cn(
          "[direction:ltr] overflow-x-auto overscroll-x-contain [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          moreAttr === "end" &&
            "[mask-image:linear-gradient(90deg,#000_calc(100%-40px),transparent)]",
          moreAttr === "start" && "[mask-image:linear-gradient(90deg,transparent,#000_40px)]",
          moreAttr === "both" &&
            "[mask-image:linear-gradient(90deg,transparent,#000_40px,#000_calc(100%-40px),transparent)]",
        )}
        data-more={moreAttr}
      >
        {stages.length ? (
          <div
            ref={stage}
            data-slot="case-model-stage"
            className="relative mx-auto my-0"
            style={{ width: W, height: H, zoom }}
          >
            <div
              data-slot="case-model-plan"
              className="absolute left-0 right-0 rounded-[0_18px_18px_18px] bg-card shadow-[inset_0_0_0_1px_var(--border)] forced-colors:border forced-colors:border-[CanvasText]"
              data-first={files[0].id === cur.id ? "" : undefined}
              style={{ top: G.tab, height: H - G.tab }}
            />

            <div
              data-slot="case-model-top"
              className="absolute top-0 left-0 right-0 z-3 flex items-start justify-between gap-3"
              style={{ height: G.tab }}
            >
              <div
                ref={tabsRef}
                data-slot="case-model-tabs"
                className="relative flex [flex:0_1_auto] min-w-0 h-full [clip-path:inset(-48px_-48px_-3px_0)]"
                role={multiTabs ? "tablist" : undefined}
                aria-label={multiTabs ? "Cases" : undefined}
                onKeyDown={onTabsKey}
              >
                {files.map((f, i) => {
                  const activeIx = files.findIndex((x) => x.id === cur.id);
                  const on = f.id === cur.id;
                  const tone = okColor(f.color) ? f.color! : TONES[i % TONES.length];
                  const depth = Math.abs(i - activeIx);
                  const behind = i < activeIx ? -1 : 1;
                  const hasBehind = !on && files[i + behind] !== undefined;
                  const isFirst = i === 0;
                  const isLast = i === files.length - 1;

                  const curveBase =
                    "after:content-[''] after:absolute after:bottom-0 after:right-[-14px] after:w-[16px] after:pointer-events-none after:[background:radial-gradient(circle_at_100%_0,transparent_13.75px,var(--csmc-ring)_14.25px,var(--csmc-ring)_14.75px,var(--csmc-fill)_15.25px)]";
                  const curveLeft = !isFirst
                    ? "before:content-[''] before:absolute before:bottom-0 before:left-[-14px] before:w-[16px] before:pointer-events-none before:[background:radial-gradient(circle_at_0_0,transparent_13.75px,var(--csmc-ring)_14.25px,var(--csmc-ring)_14.75px,var(--csmc-fill)_15.25px)]"
                    : "";
                  const tabLayer = on ? files.length + 2 : files.length - depth;

                  const shape = (
                    <>
                      {on ? (
                        <span
                          className={cn(
                            "absolute inset-0 top-4 -bottom-[2px] rounded-[inherit] origin-bottom pointer-events-none [--csmc-fill:var(--card)] [--csmc-ring:transparent] bg-[var(--csmc-fill)] [filter:drop-shadow(0_0_4px_rgba(0,0,0,0.06))] dark:[filter:drop-shadow(0_0_4px_rgba(0,0,0,0.35))]",
                            curveBase,
                            curveLeft,
                            "after:h-4",
                            !isFirst && "before:h-4",
                          )}
                          data-on=""
                          data-shadow=""
                          style={{
                            zIndex: files.length + 1,
                            clipPath: `inset(-24px ${isLast ? -14 : -32}px 3px ${isFirst ? 0 : -32}px)`,
                          }}
                          aria-hidden="true"
                        />
                      ) : null}
                      <span
                        className={cn(
                          "absolute inset-0 rounded-[inherit] origin-bottom pointer-events-none transition-[background-color,transform] duration-[380ms] ease-[cubic-bezier(0.45,0,0.2,1)] motion-reduce:transition-none group-focus-visible/tab:outline-2 group-focus-visible/tab:-outline-offset-2 group-focus-visible/tab:outline-ring",
                          curveBase,
                          curveLeft,
                          on
                            ? "-bottom-[2px] [--csmc-fill:var(--card)] [--csmc-ring:var(--border)] bg-[var(--csmc-fill)] shadow-[inset_1px_1px_0_0_var(--border),inset_-1px_0_0_0_var(--border)] after:h-4 before:h-4"
                            : "[--csmc-fill:color-mix(in_srgb,var(--foreground)_calc(2%+var(--csmc-depth,1)*2%),var(--card))] dark:[--csmc-fill:color-mix(in_srgb,#000_calc(6%+var(--csmc-depth,1)*7%),var(--card))] [--csmc-ring:color-mix(in_srgb,var(--csmc-fill),var(--border)_75%)] bg-[var(--csmc-fill)] shadow-[inset_1px_1px_0_0_color-mix(in_srgb,var(--border)_70%,transparent),inset_-1px_0_0_0_color-mix(in_srgb,var(--border)_70%,transparent)] [filter:drop-shadow(var(--csmc-sx,0px)_0_4px_rgba(0,0,0,0.05))] dark:[filter:drop-shadow(var(--csmc-sx,0px)_0_4px_rgba(0,0,0,0.3))] after:h-3.5 before:h-3.5",
                        )}
                        data-on={on ? "" : undefined}
                        style={{
                          zIndex: tabLayer,
                          clipPath: on
                            ? undefined
                            : `inset(0 ${hasBehind && behind > 0 ? -32 : -14}px 0 ${hasBehind && behind < 0 ? -32 : -14}px)`,
                        }}
                        aria-hidden="true"
                      />
                    </>
                  );

                  const contentOpacity = on
                    ? "opacity-100"
                    : "text-muted-foreground group-hover/tab:text-foreground";

                  const inner = (
                    <>
                      {shape}
                      <span
                        className={cn(
                          "relative grid flex-none place-items-center size-7 overflow-hidden rounded-md [background:color-mix(in_srgb,var(--csmc-tone)_14%,transparent)] [color:var(--csmc-tone)] [&>svg]:size-4 transition-opacity duration-[380ms] ease-[cubic-bezier(0.45,0,0.2,1)] motion-reduce:transition-none",
                          contentOpacity,
                        )}
                        style={{ zIndex: tabLayer }}
                      >
                        <FolderIcon />
                      </span>
                      <b
                        className={cn(
                          "relative min-w-0 overflow-hidden font-medium text-foreground whitespace-nowrap text-ellipsis transition-opacity duration-[380ms] ease-[cubic-bezier(0.45,0,0.2,1)] motion-reduce:transition-none",
                          contentOpacity,
                        )}
                        style={{ zIndex: tabLayer }}
                        dir="auto"
                      >
                        {f.name?.trim() || "Untitled case"}
                      </b>
                    </>
                  );

                  const tabStyle = {
                    "--csmc-tone": tone,
                    "--csmc-depth": depth,
                    "--csmc-sx": hasBehind ? `${behind * 3}px` : "0px",
                  } as CSSProperties;

                  const tabClass = cn(
                    "group/tab relative flex items-center gap-[9px] min-w-0 h-full pr-[18px] pl-2.5 rounded-t-[14px] text-start border-0 bg-transparent [font:inherit] text-inherit m-0 [-webkit-tap-highlight-color:transparent]",
                    multiTabs
                      ? "shrink min-w-[104px] max-w-[200px] cursor-pointer focus-visible:outline-none"
                      : "flex-[0_1_auto] max-w-full",
                    !isFirst && "-ms-2.5 ps-[22px]",
                  );

                  return multiTabs ? (
                    <ControlButton
                      key={f.id}
                      type="button"
                      role="tab"
                      data-slot="case-model-tab"
                      data-tab={f.id}
                      className={tabClass}
                      data-on={on ? "" : undefined}
                      style={tabStyle}
                      aria-selected={on}
                      tabIndex={on ? 0 : -1}
                      title={[f.name?.trim(), f.detail?.trim()].filter(Boolean).join(" · ")}
                      onClick={() => {
                        if (on) return;
                        openCase(f.id);
                      }}
                    >
                      {inner}
                    </ControlButton>
                  ) : (
                    <div
                      key={f.id}
                      data-slot="case-model-tab"
                      data-tab={f.id}
                      className={tabClass}
                      data-on=""
                      style={tabStyle}
                      title={[f.name?.trim(), f.detail?.trim()].filter(Boolean).join(" · ")}
                    >
                      {inner}
                    </div>
                  );
                })}
              </div>

              <div
                data-slot="case-model-file"
                className="flex flex-1 items-center justify-end gap-1.5 min-w-0 h-10"
                role="group"
                aria-label="Case file"
                style={
                  {
                    minWidth: items.length * 33 + 2 * Math.max(26, controlSize) + 6,
                    "--cm-hit": `${controlSize}px`,
                  } as CSSProperties
                }
              >
                {items.map((i) => {
                  const inn = clock >= at(i.id);
                  return (
                    <span
                      key={`${i.id}-${round}`}
                      className={cn(
                        "inline-flex flex-[0_1_auto] items-center gap-[5px] min-w-[27px] max-w-[168px] h-6 pr-2 pl-1.5 rounded-[7px] text-[12px] transition-[background-color,color,box-shadow] duration-300 motion-reduce:transition-none [&>span]:min-w-0 [&>span]:truncate [&>svg]:size-[13px]",
                        inn
                          ? "bg-card text-foreground shadow-xs ring-[0.5px] ring-border/70 [&>svg]:text-info motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:blur-in-3 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)]"
                          : "text-muted-foreground outline-1 outline-dashed outline-border -outline-offset-1",
                      )}
                      data-in={inn ? "" : undefined}
                      title={`${i.label?.trim() || "Untitled"} – ${inn ? "in the case file" : "not in yet"}`}
                    >
                      {inn ? <DocIcon /> : <ClockIcon />}
                      <span dir="auto">{i.label?.trim() || "Untitled"}</span>
                    </span>
                  );
                })}
                <span className="inline-flex flex-none gap-0.5 ms-1">
                  <ControlButton
                    type="button"
                    className={iconBtnClass}
                    aria-label={playing ? "Pause" : "Play"}
                    onClick={() => setPlaying((p) => !p)}
                  >
                    {playing ? <Pause /> : <Play />}
                  </ControlButton>
                  <ControlButton
                    type="button"
                    className={iconBtnClass}
                    aria-label="Restart"
                    onClick={restart}
                  >
                    <Restart />
                  </ControlButton>
                </span>
              </div>
            </div>

            <div
              key={cur.id}
              data-slot="case-model-case"
              data-phase="enter"
              className="absolute inset-0 data-[phase=enter]:motion-safe:animate-in data-[phase=enter]:motion-safe:fade-in-0 data-[phase=enter]:motion-safe:blur-in-4 data-[phase=enter]:motion-safe:slide-in-from-bottom-1 data-[phase=enter]:motion-safe:duration-[560ms] data-[phase=enter]:motion-safe:ease-[cubic-bezier(0.45,0,0.2,1)] data-[phase=enter]:fill-mode-both data-[phase=leave]:pointer-events-none data-[phase=leave]:motion-safe:animate-out data-[phase=leave]:motion-safe:fade-out-0 data-[phase=leave]:motion-safe:blur-out-4 data-[phase=leave]:motion-safe:slide-out-to-top-1 data-[phase=leave]:motion-safe:duration-[420ms] data-[phase=leave]:motion-safe:ease-[cubic-bezier(0.45,0,0.2,1)] data-[phase=leave]:fill-mode-both"
            >
              {stageBoxes.map((s) => (
                <div
                  key={s.id}
                  data-slot="case-model-stage-area"
                  className="absolute rounded-[16px] bg-foreground/[0.025] dark:bg-foreground/[0.025] outline-1 outline-dashed outline-border -outline-offset-1"
                  style={{
                    left: s.x,
                    top: s.y,
                    width: G.stageW,
                    height: tallest,
                  }}
                >
                  <span
                    className="absolute top-3 start-3 max-w-[calc(100%-24px)] overflow-hidden px-1.5 rounded-[5px] bg-card shadow-[0_0_0_0.5px_var(--border)] text-[11px] font-medium leading-[18px] text-muted-foreground whitespace-nowrap text-ellipsis"
                    dir="auto"
                    title={s.label?.trim() || undefined}
                  >
                    {s.label?.trim() || "Stage"}
                  </span>
                </div>
              ))}

              <svg
                data-slot="case-model-wires"
                className="absolute top-0 left-0 z-1 overflow-visible pointer-events-none"
                width={W}
                height={H}
                viewBox={`0 0 ${W} ${H}`}
                aria-hidden="true"
              >
                {wires.map((w) => (
                  <path
                    key={w.id}
                    d={w.d}
                    className="fill-none stroke-muted-foreground/45 data-on:[stroke:color-mix(in_srgb,var(--info)_60%,transparent)] [stroke-width:1.25] [stroke-dasharray:1.5_3.5] [stroke-linecap:round] opacity-70 data-on:opacity-100 [transition:stroke_300ms_ease,opacity_300ms_ease] motion-reduce:transition-none"
                    data-on={clock >= at(w.from) ? "" : undefined}
                  />
                ))}
                {wires
                  .filter((w) => clock >= at(w.from) && clock < at(w.from) + LIGHT + 400)
                  .map((w) => (
                    <Light key={`${w.id}-${round}`} d={w.d} />
                  ))}
                {wires.map((w) => (
                  <circle
                    key={`p-${w.id}`}
                    cx={w.port[0]}
                    cy={w.port[1]}
                    r={3}
                    className="fill-card stroke-muted-foreground/45 data-on:stroke-info [stroke-width:1.5] [transition:stroke_300ms_ease] motion-reduce:transition-none"
                    data-on={clock >= at(w.from) ? "" : undefined}
                  />
                ))}
              </svg>

              {boxes.map((b) => {
                const t = taskById.get(b.id);
                const m = mileById.get(b.id);
                const entry = t?.entry ?? m?.entry;
                const s = sides(b.id);
                const diamonds = (["top", "left"] as const)
                  .filter((side) => s[side])
                  .map((side) => {
                    const isMet =
                      sideMet(b.id, side, entry) && !(t?.optional && !planned.has(t.id));
                    return (
                      <i
                        key={side}
                        data-slot="case-model-sentry"
                        className={cn(
                          "absolute z-3 size-2.5 rounded-[2px] -translate-x-1/2 -translate-y-1/2 rotate-45 transition-[background-color,box-shadow] duration-[260ms] motion-reduce:transition-none",
                          side === "left" ? "top-1/2 left-0" : "top-0 left-1/2",
                          isMet
                            ? "bg-info shadow-[inset_0_0_0_1.5px_var(--info),0_0_0_3px_color-mix(in_srgb,var(--info)_16%,transparent)] motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)]"
                            : "bg-card shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--muted-foreground)_45%,transparent)]",
                        )}
                        data-side={side}
                        data-met={isMet ? "" : undefined}
                        aria-hidden="true"
                      />
                    );
                  });

                if (m) {
                  const reached = clock >= at(m.id);
                  return (
                    <div
                      key={b.id}
                      data-slot="case-model-milestone"
                      data-box={b.id}
                      className="absolute z-2 flex items-center gap-2 pr-3.5 pl-2 rounded-full bg-card shadow-card ring-[0.5px] ring-border/70 transition-shadow duration-200 motion-reduce:transition-none has-[>[data-slot=case-model-hit]:hover]:shadow-md data-open:shadow-md data-open:z-5 forced-colors:border forced-colors:border-[CanvasText]"
                      data-reached={reached ? "" : undefined}
                      data-open={open === b.id ? "" : undefined}
                      style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
                    >
                      <ControlButton
                        type="button"
                        data-slot="case-model-hit"
                        className="absolute inset-0 z-4 m-0 p-0 border-0 rounded-[inherit] bg-transparent cursor-pointer [-webkit-tap-highlight-color:transparent]"
                        aria-label={`Milestone ${m.label?.trim() || "Untitled"}, ${reached ? "reached" : "not reached yet"}`}
                        aria-expanded={open === b.id}
                        aria-controls={open === b.id ? popId : undefined}
                        onClick={(e) => toggle(b.id, e)}
                      />
                      {diamonds}
                      <span
                        className={cn(
                          "relative grid flex-none place-items-center size-5 rounded-full transition-[background-color,color] duration-300 motion-reduce:transition-none [&>svg]:size-3",
                          reached
                            ? "bg-success-soft text-success motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)]"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {reached ? <CheckIcon /> : <FlagIcon />}
                      </span>
                      <span
                        className={cn(
                          "relative min-w-0 overflow-hidden text-[12px] font-medium whitespace-nowrap text-ellipsis",
                          reached ? "text-foreground" : "text-muted-foreground",
                        )}
                        dir="auto"
                      >
                        {m.label?.trim() || "Untitled"}
                      </span>
                    </div>
                  );
                }

                const task = t!;
                const st = stateOf(task);
                const req = needsOf(task.entry, task.id);
                const have = req.filter(met).length;
                const started = startOf(task.id);
                const busy = st === "active" && task.kind === "agent" && !held;
                const waveRun = clock >= started && clock < started + 1300 ? round * 1000 + 1 : 0;

                return (
                  <div
                    key={b.id}
                    data-slot="case-model-task"
                    data-box={b.id}
                    className={cn(
                      "absolute z-2 grid grid-rows-[auto_1fr] gap-1.5 p-1.5 rounded-[12px] transition-[box-shadow,opacity] duration-200 motion-reduce:transition-none data-open:z-5 forced-colors:border forced-colors:border-[CanvasText]",
                      task.optional
                        ? "bg-card/80 outline-1 outline-dashed outline-foreground/22 -outline-offset-1 has-[>[data-slot=case-model-hit]:hover]:bg-card data-open:bg-card"
                        : "bg-card shadow-card ring-[0.5px] ring-border/70 has-[>[data-slot=case-model-hit]:hover]:shadow-md data-open:shadow-md",
                    )}
                    data-state={st}
                    data-optional={task.optional ? "" : undefined}
                    data-open={open === b.id ? "" : undefined}
                    style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
                  >
                    <Wave
                      run={waveRun}
                      dir={
                        s.top && !wires.some((w) => w.to === b.id && w.side === "left") ? "y" : "x"
                      }
                    />
                    <ControlButton
                      type="button"
                      data-slot="case-model-hit"
                      className="absolute inset-0 z-4 m-0 p-0 border-0 rounded-[inherit] bg-transparent cursor-pointer [-webkit-tap-highlight-color:transparent]"
                      title={`${task.label?.trim() || "Untitled"} · ${task.by?.trim() || ""}`}
                      aria-label={`${task.label?.trim() || "Untitled"}, ${task.by?.trim() || "unassigned"}, ${STATE_TEXT[st]}${task.optional ? ", optional" : ""}`}
                      aria-expanded={open === b.id}
                      aria-controls={open === b.id ? popId : undefined}
                      onClick={(e) => toggle(b.id, e)}
                    />
                    {diamonds}
                    <div
                      className={cn(
                        "relative flex items-center gap-2.5 min-w-0 pt-1 px-1.5",
                        st === "optional" && "opacity-60",
                      )}
                    >
                      {tile(task, busy)}
                      <span className="grid flex-1 min-w-0 leading-4">
                        <b
                          className={cn(
                            "min-w-0 overflow-hidden font-medium whitespace-nowrap text-ellipsis",
                            st === "active"
                              ? "bg-[linear-gradient(90deg,var(--foreground)_40%,color-mix(in_srgb,var(--muted-foreground)_45%,transparent)_50%,var(--foreground)_60%)] bg-[position:0_0] bg-[length:300%_100%] bg-clip-text text-transparent motion-safe:animate-[shimmer_1.8s_linear_infinite] motion-reduce:bg-none motion-reduce:text-foreground"
                              : "text-foreground",
                          )}
                          dir="auto"
                        >
                          {task.label?.trim() || "Untitled"}
                        </b>
                        <span
                          className="min-w-0 overflow-hidden text-[12px] text-muted-foreground whitespace-nowrap text-ellipsis"
                          dir="auto"
                        >
                          {task.by?.trim() || "Unassigned"}
                        </span>
                      </span>
                    </div>
                    <div className="relative flex items-center justify-between gap-2 min-w-0 pr-1.5 pl-1 rounded-md bg-foreground/[0.03] dark:bg-foreground/[0.04] shadow-[inset_0_0_0_0.5px_var(--border)]">
                      <span className={stateBadgeVariants({ state: st })} data-state={st}>
                        {st === "done" ? <CheckIcon /> : null}
                        {STATE_TEXT[st]}
                      </span>
                      {st === "done" ? (
                        <span className="inline-flex flex-none items-center gap-[5px] text-[11px] font-medium text-muted-foreground">
                          {secs(at(task.id) - started)}
                        </span>
                      ) : st === "optional" ? (
                        <span className="inline-flex flex-none items-center gap-[5px] text-[11px] font-medium text-muted-foreground">
                          Not planned
                        </span>
                      ) : st === "waiting" ? (
                        req.length ? (
                          <span
                            className="inline-flex flex-none items-center gap-[5px] text-[11px] font-medium text-muted-foreground"
                            title={`${have} of ${req.length} ready`}
                          >
                            <Ring done={have} of={req.length} />
                            {have}/{req.length}
                          </span>
                        ) : null
                      ) : (
                        <span className="inline-flex flex-none items-center gap-[5px] text-[11px] font-medium text-muted-foreground">
                          {secs(clock - started)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="m-0 py-10 text-center text-muted-foreground">No stages yet</p>
        )}
      </div>

      {card ? (
        <div
          ref={popRef}
          id={popId}
          data-slot="case-model-pop"
          className={popClass}
          tabIndex={-1}
          role="dialog"
          aria-label={card.label?.trim() || "Untitled"}
          style={{ top: popAt.top, left: popAt.left, zoom }}
        >
          <div className="flex items-start gap-2.5 min-w-0 pt-1 px-1.5 pb-1.5">
            {tile(card, false, true)}
            <span className="grid flex-1 min-w-0 leading-4">
              <b
                className="min-w-0 font-medium text-foreground whitespace-normal wrap-anywhere"
                dir="auto"
              >
                {card.label?.trim() || "Untitled"}
              </b>
              <span
                className="min-w-0 text-[12px] text-muted-foreground whitespace-normal wrap-anywhere"
                dir="auto"
              >
                {card.by?.trim() || "Unassigned"}
              </span>
            </span>
            <span
              className={stateBadgeVariants({ state: stateOf(card) })}
              data-state={stateOf(card)}
            >
              {STATE_TEXT[stateOf(card)]}
            </span>
          </div>
          <dl className="grid m-0 px-2 py-[3px] rounded-md bg-muted/50 shadow-[inset_0_0_0_0.5px_var(--border)] text-[11px] leading-5">
            <div className="flex gap-4 min-w-0 py-[1px]">
              <dt className="flex flex-none items-center gap-1.5 text-muted-foreground">
                <span className="grid flex-none place-items-center size-3.5 text-muted-foreground [&>svg]:size-[13px]">
                  <StageIcon />
                </span>
                Stage
              </dt>
              <dd
                className="flex-1 min-w-0 m-0 text-foreground text-right wrap-anywhere"
                dir="auto"
              >
                {stages.find((s) => s.id === card.stage)?.label?.trim() || "Stage"}
              </dd>
            </div>
            <div className="flex gap-4 min-w-0 py-[1px]">
              <dt className="flex flex-none items-center gap-1.5 text-muted-foreground">
                <span className="grid flex-none place-items-center size-3.5 text-muted-foreground [&>svg]:size-[13px]">
                  <ClockIcon />
                </span>
                {stateOf(card) === "done" ? "Took" : "Started"}
              </dt>
              <dd className="flex-1 min-w-0 m-0 text-foreground text-right wrap-anywhere">
                {stateOf(card) === "done"
                  ? secs(at(card.id) - startOf(card.id))
                  : clock >= startOf(card.id)
                    ? `${secs(clock - startOf(card.id))} ago`
                    : "Not yet"}
              </dd>
            </div>
          </dl>
          <p className="m-0 pt-0.5 px-1.5 text-[11px] leading-4 text-muted-foreground">
            {card.optional ? "Optional – starts once planned, when" : "Starts when"}
          </p>
          {needsOf(card.entry, card.id).length ? (
            <ul className="grid grid-cols-[minmax(0,1fr)] m-0 p-0 pb-0.5 list-none">
              {needsOf(card.entry, card.id).map((e) => {
                const isMet = met(e);
                return (
                  <li
                    key={e}
                    data-met={isMet ? "" : undefined}
                    className="flex items-center gap-[7px] min-w-0 h-[26px] px-1.5 text-[11.5px] leading-4"
                  >
                    <span
                      className={cn(
                        "grid flex-none place-items-center size-[18px] rounded-[5px] [&>svg]:size-[11px]",
                        isMet
                          ? "bg-success-soft text-success"
                          : "bg-foreground/5 text-muted-foreground",
                      )}
                    >
                      {isMet ? (
                        <CheckIcon />
                      ) : itemById.has(e) ? (
                        <DocIcon />
                      ) : mileById.has(e) ? (
                        <FlagIcon />
                      ) : (
                        <ClockIcon />
                      )}
                    </span>
                    <span
                      className="flex-1 min-w-0 overflow-hidden text-muted-foreground whitespace-nowrap text-ellipsis"
                      dir="auto"
                    >
                      {labelOf(e)}
                    </span>
                    <span className="flex-none whitespace-nowrap text-muted-foreground/80">
                      {itemById.has(e)
                        ? isMet
                          ? "In the file"
                          : "Not in yet"
                        : mileById.has(e)
                          ? isMet
                            ? "Reached"
                            : "Milestone"
                          : isMet
                            ? "Done"
                            : "Task"}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="m-0 pt-0.5 px-1.5 pb-1 text-[12px] text-muted-foreground">
              Right away – it waits for nothing
            </p>
          )}
          {stateOf(card) === "approval" ? (
            <ControlButton
              type="button"
              className={actionBtnClass}
              onClick={() => {
                setApproved((a) => new Map(a).set(card.id, clock));
                onApprove?.(card.id);
                popRef.current?.focus();
              }}
            >
              <CheckIcon />
              Approve
            </ControlButton>
          ) : stateOf(card) === "optional" ? (
            <ControlButton
              type="button"
              className={actionBtnClass}
              onClick={() => {
                setPlanned((p) => new Map(p).set(card.id, clock));
                onPlan?.(card.id);
                popRef.current?.focus();
              }}
            >
              <FlagIcon />
              Plan task
            </ControlButton>
          ) : null}
        </div>
      ) : null}

      {mileCard ? (
        <div
          ref={popRef}
          id={popId}
          data-slot="case-model-pop"
          className={popClass}
          tabIndex={-1}
          role="dialog"
          aria-label={mileCard.label?.trim() || "Untitled"}
          style={{ top: popAt.top, left: popAt.left, zoom }}
        >
          <div className="flex items-start gap-2.5 min-w-0 pt-1 px-1.5 pb-1.5">
            <span className="grid flex-none place-items-center size-7 overflow-hidden rounded-md bg-card shadow-xs ring-[0.5px] ring-border/70 text-muted-foreground [&>svg]:size-3.5">
              {clock >= at(mileCard.id) ? <CheckIcon /> : <FlagIcon />}
            </span>
            <span className="grid flex-1 min-w-0 leading-4">
              <b
                className="min-w-0 font-medium text-foreground whitespace-normal wrap-anywhere"
                dir="auto"
              >
                {mileCard.label?.trim() || "Untitled"}
              </b>
              <span className="min-w-0 text-[12px] text-muted-foreground">Milestone</span>
            </span>
            <span
              className={stateBadgeVariants({
                state: clock >= at(mileCard.id) ? "done" : "waiting",
              })}
              data-state={clock >= at(mileCard.id) ? "done" : "waiting"}
            >
              {clock >= at(mileCard.id) ? "Reached" : "Not yet"}
            </span>
          </div>
          <p className="m-0 pt-0.5 px-1.5 text-[11px] leading-4 text-muted-foreground">
            Reached when
          </p>
          {needsOf(mileCard.entry, mileCard.id).length ? (
            <ul className="grid grid-cols-[minmax(0,1fr)] m-0 p-0 pb-0.5 list-none">
              {needsOf(mileCard.entry, mileCard.id).map((e) => {
                const isMet = met(e);
                return (
                  <li
                    key={e}
                    data-met={isMet ? "" : undefined}
                    className="flex items-center gap-[7px] min-w-0 h-[26px] px-1.5 text-[11.5px] leading-4"
                  >
                    <span
                      className={cn(
                        "grid flex-none place-items-center size-[18px] rounded-[5px] [&>svg]:size-[11px]",
                        isMet
                          ? "bg-success-soft text-success"
                          : "bg-foreground/5 text-muted-foreground",
                      )}
                    >
                      {isMet ? <CheckIcon /> : <ClockIcon />}
                    </span>
                    <span
                      className="flex-1 min-w-0 overflow-hidden text-muted-foreground whitespace-nowrap text-ellipsis"
                      dir="auto"
                    >
                      {labelOf(e)}
                    </span>
                    <span className="flex-none whitespace-nowrap text-muted-foreground/80">
                      {isMet ? "Done" : "Not yet"}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="m-0 pt-0.5 px-1.5 pb-1 text-[12px] text-muted-foreground">Right away</p>
          )}
        </div>
      ) : null}

      <span className="sr-only" aria-live="polite">
        {latest}
      </span>
    </section>
  );
}

export default CasePlan;
