"use client";

import "./release-rollout.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { scheduleMotionFrame, cancelMotionFrame } from "@voidmix/ui/lib/motion-frame";

import { ControlButton } from "@voidmix/ui/ui/control-button";

/*
 * Agent / Releases – a new version of an agent going live step by step, in a single file.
 * On top the rollout: a bar for the runs on the new version, stepping from 5 % to everyone, with when the next step comes
 * and Pause, Roll back and Promote. Then the two versions side by side – success, thumbs down, latency, cost, guardrail
 * catches – with the change and the gate each one has to keep; a gate that fails stops the rollout. Below every release
 * of the agent. A release opens on the right, in the App Shell's work area: what changed (model, prompt, tools), the
 * prompt as a diff, why it was rolled back and how its rollout went.
 * Keyboard: ↑ / ↓ move from release to release, Enter opens one – again on the open release folds it away.
 * Mock data – replace it with your own. Sits in the shared App Shell; icons from the Hugeicons free set, the agent drawn
 * with its pixel mark.
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import ArrowTurnBackwardIcon from "@hugeicons/core-free-icons/ArrowTurnBackwardIcon";
import CpuIcon from "@hugeicons/core-free-icons/CpuIcon";
import DashboardSquare01Icon from "@hugeicons/core-free-icons/DashboardSquare01Icon";
import FileEditIcon from "@hugeicons/core-free-icons/FileEditIcon";
import GitBranchIcon from "@hugeicons/core-free-icons/GitBranchIcon";
import PauseIcon from "@hugeicons/core-free-icons/PauseIcon";
import PlayCircleIcon from "@hugeicons/core-free-icons/PlayCircleIcon";
import PlayIcon from "@hugeicons/core-free-icons/PlayIcon";
import Rocket01Icon from "@hugeicons/core-free-icons/Rocket01Icon";
import Shield01Icon from "@hugeicons/core-free-icons/Shield01Icon";
import SlidersHorizontalIcon from "@hugeicons/core-free-icons/SlidersHorizontalIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import Wrench01Icon from "@hugeicons/core-free-icons/Wrench01Icon";
import type { IconSvgElement } from "@hugeicons/react";
import {
  WorkspaceShellScreen,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  useToast,
  useWorkArea,
  type WorkspaceShellScreenProps,
  type ShellNavItem,
} from "./workspace-shell";
import { Button } from "@voidmix/ui/components/button";
import { pixelPattern, WAVE } from "../../../../packages/ui/src/internal/pixel-pattern";

/* ---------- Types ---------- */

export type ArlStatus = "canary" | "paused" | "live" | "rolled-back" | "retired";
export type ArlChange = {
  kind: "model" | "prompt" | "tool" | "setting";
  label: string;
  before?: string;
  after?: string;
};
export type ArlDiffLine = { op: "+" | "-" | " "; text: string };
export type ArlRelease = {
  id: string;
  version: string;
  /** One line on what is new */
  summary: string;
  author: string;
  /** When it was made, epoch ms */
  at: number;
  status: ArlStatus;
  /** For the release rolling out: the share of runs on it, 0–1 */
  share?: number;
  changes?: ArlChange[];
  /** The prompt, as a diff to the version before */
  diff?: ArlDiffLine[];
  /** Its rollout so far – each step and when it was taken, epoch ms */
  steps?: { at: number; label: string }[];
  /** Why it was rolled back */
  reason?: string;
};
export type ArlMetric = {
  id: string;
  label: string;
  /** How the value reads: % (shown in points), s, $ */
  unit: "%" | "s" | "$";
  /** The live version's value and the new one's */
  stable: number;
  canary: number;
  /** Which way is better */
  better: "up" | "down";
  /** The gate the new version has to keep, in the same unit */
  gate?: number;
};
export type ArlAgent = {
  id: string;
  name: string;
  /** Its mark's color, a hex like #0190fe */ color: string;
};

/* ---------- Sample content – replace with your own data ---------- */

const nav: ShellNavItem[] = [
  { label: "Overview", icon: DashboardSquare01Icon },
  { label: "Agents", icon: UserMultiple02Icon },
  { label: "Executions", icon: PlayCircleIcon },
  { label: "Guardrails", icon: Shield01Icon },
  { label: "Releases", icon: Rocket01Icon },
];
const AGENT: ArlAgent = { id: "bulletin", name: "Field bulletin agent", color: "#0190FE" };
const DAY = 86_400_000;
const sampleReleases = (now: number): ArlRelease[] => [
  {
    id: "r15",
    version: "v15",
    summary: "Pair gauges before issuing a public tide bulletin",
    author: "Rina Silva",
    at: now - 3 * 3_600_000,
    status: "canary",
    share: 0.05,
    steps: [{ at: now - 2000, label: "5 %" }],
    changes: [
      { kind: "model", label: "Model", before: "Sonnet 4", after: "Sonnet 4.5" },
      { kind: "prompt", label: "Require the start and end of each sampling window" },
      { kind: "tool", label: "New tool", after: "gauges.readPair" },
    ],
    diff: [
      { op: " ", text: "Prepare the public tide bulletin for Tideglass Observatory." },
      { op: "-", text: "Use the primary gauge for each station." },
      { op: "+", text: "Compare the primary gauge against the spare and show any discrepancy." },
      { op: " ", text: "Use the same local time zone for both window bounds." },
      { op: "+", text: "Ask the duty lead to review discrepancies over 12 cm." },
    ],
  },
  {
    id: "r14",
    version: "v14",
    summary: "Add a second-source check and a clear handoff after missing readings",
    author: "Ellis Brandt",
    at: now - 2 * DAY,
    status: "live",
    changes: [
      { kind: "prompt", label: "State explicitly when a gauge could not be confirmed" },
      {
        kind: "setting",
        label: "Escalate missing readings",
        before: "after 1 minute",
        after: "after 2 incomplete packets",
      },
    ],
    diff: [
      { op: " ", text: "Prepare the public tide bulletin for Tideglass Observatory." },
      { op: "-", text: "If an unavailable gauge has a previous reading, reuse it." },
      {
        op: "+",
        text: "After two incomplete packets, request a fresh observation from the duty lead.",
      },
    ],
    steps: [
      { at: now - 2 * DAY + 600_000, label: "5 %" },
      { at: now - 2 * DAY + 2_400_000, label: "25 %" },
      { at: now - 2 * DAY + 6_000_000, label: "50 %" },
      { at: now - 2 * DAY + 9_600_000, label: "Everyone" },
    ],
  },
  {
    id: "r13",
    version: "v13",
    summary: "Cache station identifiers to reduce lookup latency",
    author: "Rina Silva",
    at: now - 5 * DAY,
    status: "rolled-back",
    changes: [{ kind: "setting", label: "Cache lifetime", before: "0 min", after: "15 min" }],
    steps: [
      { at: now - 5 * DAY + 600_000, label: "5 %" },
      { at: now - 5 * DAY + 2_400_000, label: "25 %" },
      { at: now - 5 * DAY + 3_100_000, label: "Rolled back" },
    ],
    reason:
      "Stale observations rose to 7.2% at 25% traffic, above the 4% limit. The rollout reverted to live.",
  },
  {
    id: "r12",
    version: "v12",
    summary: "Add metric and imperial readings for visitors",
    author: "Noor Marin",
    at: now - 9 * DAY,
    status: "retired",
    changes: [{ kind: "prompt", label: "Show a local unit followed by its equivalent" }],
  },
  {
    id: "r11",
    version: "v11",
    summary: "Read scheduled sampling windows from the station map",
    author: "Ellis Brandt",
    at: now - 14 * DAY,
    status: "retired",
    changes: [{ kind: "tool", label: "New tool", after: "station.accessWindow" }],
  },
  {
    id: "r10",
    version: "v10",
    summary: "First release with tide readings from six permanent gauges",
    author: "Noor Marin",
    at: now - 21 * DAY,
    status: "retired",
  },
];
const sampleMetrics: ArlMetric[] = [
  {
    id: "success",
    label: "Complete bulletins",
    unit: "%",
    stable: 96.2,
    canary: 98.6,
    better: "up",
    gate: 95,
  },
  {
    id: "down",
    label: "Stale observations",
    unit: "%",
    stable: 2.8,
    canary: 1.9,
    better: "down",
    gate: 4,
  },
  {
    id: "latency",
    label: "Latency, p95",
    unit: "s",
    stable: 6.8,
    canary: 4.9,
    better: "down",
    gate: 8,
  },
  {
    id: "cost",
    label: "Cost per run",
    unit: "$",
    stable: 0.042,
    canary: 0.051,
    better: "down",
    gate: 0.06,
  },
  { id: "caught", label: "Escalated windows", unit: "%", stable: 1.9, canary: 1.4, better: "down" },
];

/** The steps a rollout takes, as shares of the runs */
const STAGES = [0.05, 0.25, 0.5, 1];
/** How long the sample stays on each step, in ms – fast, so the whole rollout fits in a short clip */
const BAKE = [7000, 8000, 8000, 6000];
/** Runs per second across both versions in the sample */
const RATE = 40;

const STATUS: Record<ArlStatus, string> = {
  canary: "Rolling out",
  paused: "Paused",
  live: "Live",
  "rolled-back": "Rolled back",
  retired: "Retired",
};
const CHANGE: Record<ArlChange["kind"], IconSvgElement> = {
  model: CpuIcon,
  prompt: FileEditIcon,
  tool: Wrench01Icon,
  setting: SlidersHorizontalIcon,
};

/* ---------- Numbers and time ---------- */

const num = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const pct = (share: number) => `${Math.round(share * 100)} %`;
const KIND: Record<ArlChange["kind"], string> = {
  model: "Model",
  prompt: "Prompt",
  tool: "Tool",
  setting: "Setting",
};
/** "Rolling out · 25 %" – at the last step "· all" */
const badgeText = (r: ArlRelease) =>
  r.status === "canary" || r.status === "paused"
    ? `${STATUS[r.status]} · ${(r.share ?? 0) >= 1 ? "all" : pct(r.share ?? 0)}`
    : STATUS[r.status];
const ago = (ms: number) => {
  if (!Number.isFinite(ms)) return "—";
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 5) return "now";
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86_400) return `${Math.round(s / 3600)}h ago`;
  if (s < 365 * 86_400) return `${Math.round(s / 86_400)}d ago`;
  return `${Math.floor(s / (365 * 86_400))}y ago`;
};
const value = (m: ArlMetric, v: number) =>
  !Number.isFinite(v)
    ? "—"
    : m.unit === "%"
      ? `${v.toFixed(1)} %`
      : m.unit === "s"
        ? `${v.toFixed(1)}s`
        : `$${v.toFixed(3)}`;
/** The change from the live version: points for shares, percent for the rest */
const delta = (m: ArlMetric, stable: number, canary: number) => {
  // Nothing to compare with – no number, or a relative change from zero
  if (!Number.isFinite(stable) || !Number.isFinite(canary) || (m.unit !== "%" && !stable))
    return { text: "—", tone: "flat" };
  const d = m.unit === "%" ? canary - stable : ((canary - stable) / stable) * 100;
  const size = Math.abs(d) >= 1000 ? compact.format(Math.abs(d)) : Math.abs(d).toFixed(1);
  const text = `${d > 0 ? "+" : d < 0 ? "−" : "±"}${size}${m.unit === "%" ? " pts" : " %"}`;
  const quiet = Math.abs(d) < (m.unit === "%" ? 0.2 : 2);
  const good = m.better === "up" ? d > 0 : d < 0;
  return { text, tone: quiet ? "flat" : good ? "good" : "bad" };
};
const keeps = (m: ArlMetric, v: number) =>
  m.gate === undefined || (m.better === "up" ? v >= m.gate : v <= m.gate);
/** A steady wobble from a seed, -1 … 1 */
const wobble = (seed: number) => Math.sin(seed * 12.9898) * Math.cos(seed * 4.1414);

/* ---------- The agent's mark ---------- */

function AgentMark({ id, color }: { id: string; color?: string }) {
  return (
    <span
      className={"ui-arl-mark grid flex-none gap-[1.5px] w-4 h-4"}
      style={color ? ({ "--m": color } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}

/* ---------- Screen ---------- */

export type ReleaseRolloutScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;
  /** The page's title in the bar */
  title?: string;
  agent?: ArlAgent;
  /** Every release of the agent, newest first – the one rolling out has status canary or paused and its share */
  releases?: ArlRelease[];
  /** The live version and the new one side by side */
  metrics?: ArlMetric[];
  /** Runs on each version since the rollout started */
  runs?: { stable: number; canary: number };
  /** The steps of a rollout, as shares – defaults to 5, 25, 50 and 100 % */
  stages?: number[];
  /** When the next step comes, epoch ms */
  nextStepAt?: number;
  /** Where now stands, epoch ms – defaults to the clock */
  now?: number;
  /** The release open on the right when the screen starts */
  defaultOpen?: string | null;
  onPromote?: (release: ArlRelease, share: number) => void;
  onPause?: (release: ArlRelease, paused: boolean) => void;
  onRollback?: (release: ArlRelease) => void;
  onNewRelease?: () => void;
  loading?: boolean;
  /** No releases yet */
  empty?: boolean;
};

export function ReleaseRolloutScreen({
  workspace = "Tideglass Observatory",
  title = "Releases",
  agent = AGENT,
  releases: givenReleases,
  metrics: givenMetrics,
  runs: givenRuns,
  stages = STAGES,
  nextStepAt,
  now: givenNow,
  defaultOpen = "r15",
  onPromote,
  onPause,
  onRollback,
  onNewRelease,
  loading = false,
  empty = false,
  ...props
}: ReleaseRolloutScreenProps) {
  const sample = !givenReleases;
  const [opened] = useState(() => givenNow ?? Date.now());
  const [toast, showToast] = useToast();
  const [releases, setReleases] = useState<ArlRelease[]>(
    () => givenReleases ?? sampleReleases(opened),
  );
  useEffect(() => {
    if (givenReleases) setReleases(givenReleases);
  }, [givenReleases]);

  /* The clock – the sample's rollout moves on every frame */
  const [clock, setClock] = useState(opened);
  useEffect(() => {
    if (givenNow !== undefined || loading || empty) return;
    if (!sample) {
      const id = window.setInterval(() => setClock(Date.now()), 1000);
      return () => window.clearInterval(id);
    }
    let last = performance.now();
    let id = 0;
    const tick = (p: number) => {
      setClock((c) => c + (p - last));
      last = p;
      id = scheduleMotionFrame(tick);
    };
    id = scheduleMotionFrame(tick);
    return () => cancelMotionFrame(id);
  }, [sample, givenNow, loading, empty]);
  const nowMs = givenNow ?? clock;

  const current = releases.find((r) => r.status === "canary" || r.status === "paused");
  const lastLive = releases.find((r) => r.status === "live");
  const share = current?.share ?? 0;
  const stageOf = (s: number) =>
    Math.max(
      0,
      stages.findIndex((x) => x >= s - 1e-6),
    );

  /* The sample's rollout: each step bakes for a few seconds, then the next one starts – until everyone is on it */
  const stepStart = useRef(opened - 2000);
  const pausedFor = useRef(0);
  const [runs, setRuns] = useState({ stable: 1_840, canary: 96 });
  const carry = useRef({ at: opened, stable: 0, canary: 0 });
  useEffect(() => {
    if (!sample) return;
    // Runs come in on both versions, in the split of the moment
    const dt = (nowMs - carry.current.at) / 1000;
    carry.current.at = nowMs;
    if (dt > 0 && dt < 2) {
      // Once it is live everyone is on it; rolled back, no one
      const s = current ? share : releases.find((r) => r.id === "r15")?.status === "live" ? 1 : 0;
      carry.current.canary += dt * RATE * s;
      carry.current.stable += dt * RATE * (1 - s);
      const c = Math.floor(carry.current.canary);
      const st = Math.floor(carry.current.stable);
      if (c || st) {
        carry.current.canary -= c;
        carry.current.stable -= st;
        setRuns((r) => ({ stable: r.stable + st, canary: r.canary + c }));
      }
    }
    if (!current || current.status !== "canary") return;
    const i = stageOf(share);
    if (nowMs - stepStart.current < (BAKE[i] ?? 8000)) return;
    stepStart.current = nowMs;
    if (i < stages.length - 1) advance(current, stages[i + 1], false);
    else finish(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sample, nowMs]);
  const runsNow = givenRuns ?? runs;

  /* The numbers wobble around their mark – the fewer runs on the new version, the more */
  const metrics = (givenMetrics ?? sampleMetrics).map((m, i) => {
    if (!sample) return m;
    const tick = Math.floor(nowMs / 700);
    const spread = 6 / Math.sqrt(runsNow.canary + 20);
    const scale = m.unit === "$" ? m.canary * 0.2 : m.unit === "s" ? 1.2 : 1;
    return {
      ...m,
      canary: Math.max(0, m.canary + wobble(tick + i * 7.3) * spread * scale),
      stable: Math.max(0, m.stable + wobble(tick * 0.6 + i * 3.1) * 0.05 * scale),
    };
  });
  const failing = current ? metrics.filter((m) => !keeps(m, m.canary)) : [];

  /* Actions */
  function stamp(r: ArlRelease, label: string): ArlRelease["steps"] {
    return [...(r.steps ?? []), { at: nowMs, label }];
  }
  function advance(r: ArlRelease, to: number, byHand: boolean) {
    if (byHand) onPromote?.(r, to);
    stepStart.current = nowMs;
    setReleases((rs) =>
      rs.map((x) =>
        x.id === r.id
          ? { ...x, share: to, status: "canary", steps: stamp(x, to >= 1 ? "Everyone" : pct(to)) }
          : x,
      ),
    );
    if (byHand)
      showToast(
        to >= 1 ? `${r.version} goes to everyone` : `${r.version} takes ${pct(to)} of the runs`,
      );
  }
  function finish(r: ArlRelease) {
    setReleases((rs) =>
      rs.map((x) =>
        x.id === r.id
          ? { ...x, share: 1, status: "live" }
          : x.status === "live"
            ? { ...x, status: "retired" }
            : x,
      ),
    );
    showToast(`${r.version} is live for everyone`);
  }
  function promote() {
    if (!current) return;
    const i = stageOf(share);
    if (i >= stages.length - 1) {
      onPromote?.(current, 1);
      finish(current);
    } else advance(current, stages[i + 1], true);
  }
  function pause() {
    if (!current) return;
    const paused = current.status === "canary";
    onPause?.(current, paused);
    if (paused) pausedFor.current = nowMs - stepStart.current;
    else stepStart.current = nowMs - pausedFor.current;
    setReleases((rs) =>
      rs.map((x) => (x.id === current.id ? { ...x, status: paused ? "paused" : "canary" } : x)),
    );
    showToast(
      paused
        ? `Paused at ${pct(share)} – nothing moves until you go on`
        : `${current.version} rolls on`,
    );
  }
  function rollback() {
    if (!current) return;
    onRollback?.(current);
    setReleases((rs) =>
      rs.map((x) =>
        x.id === current.id
          ? {
              ...x,
              status: "rolled-back",
              share: 0,
              steps: stamp(x, "Rolled back"),
              reason: x.reason ?? `Rolled back by hand at ${pct(share)}`,
            }
          : x,
      ),
    );
    showToast(`Rolled back – ${lastLive?.version ?? "the live version"} serves everyone`);
  }

  /* The panel */
  const list = empty ? [] : releases;
  const [selected, setSelected] = useState<string | null>(defaultOpen);
  const sel = loading ? undefined : list.find((r) => r.id === selected);
  const ws = useWorkArea({
    tabs: [
      {
        id: "release",
        title: loading ? "Loading" : sel ? `Release ${sel.version}` : "Release",
        icon: GitBranchIcon,
        content: loading ? (
          <PanelSkeleton />
        ) : sel ? (
          <ReleasePanel key={sel.id} release={sel} stages={stages} nowMs={nowMs} />
        ) : (
          <div
            className={
              "ui-arl-panel flex flex-col gap-6 [padding:8px_8px_28px] ui-arl-panel--empty"
            }
          >
            <EmptyState
              bare
              icon={GitBranchIcon}
              title="Nothing open"
              text="Pick a release to see what changed and how it rolled out."
            />
          </div>
        ),
      },
    ],
    defaultTabs: ["release"],
    newTab: false,
  });
  const rootRef = useRef<HTMLDivElement>(null);
  function openRelease(id: string) {
    const shown = rootRef.current?.closest<HTMLElement>(".ui-as-app")?.dataset.panel === "open";
    if (shown && sel?.id === id) {
      const row = getActiveElement() as HTMLElement | null;
      ws.close("release");
      setSelected(null);
      if (row?.matches("[data-row]"))
        window.setTimeout(() => row.isConnected && row.focus({ preventScroll: true }), 50);
      return;
    }
    setSelected(id);
    ws.show("release");
  }
  const newRelease = () => {
    onNewRelease?.();
    showToast("New release – change the prompt, model or tools, then roll it out");
  };

  /* ↑ / ↓ from release to release */
  const [cursor, setCursor] = useState<number | null>(null);
  const tabRow = Math.min(
    list.length - 1,
    cursor ??
      Math.max(
        0,
        list.findIndex((r) => r.id === sel?.id),
      ),
  );
  const onListKey = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const l = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-row]")];
    const i = l.indexOf(getActiveElement() as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    const next =
      e.key === "Home" ? 0 : e.key === "End" ? l.length - 1 : i + (e.key === "ArrowDown" ? 1 : -1);
    l[Math.max(0, Math.min(l.length - 1, next))]?.focus();
  };

  /* The rollout card's state */
  const stage = stageOf(share);
  const bakeLeft =
    nextStepAt !== undefined
      ? Math.max(0, nextStepAt - nowMs)
      : current?.status === "canary" && sample
        ? Math.max(0, (BAKE[stage] ?? 0) - (nowMs - stepStart.current))
        : undefined;
  const recent = releases.find((r) => r.id === "r15") ?? releases[0];
  const shown = current ?? (sample ? recent : releases[0]);
  const phase: "rolling" | "paused" | "live" | "rolled-back" | "none" = current
    ? current.status === "paused"
      ? "paused"
      : "rolling"
    : shown?.status === "live"
      ? "live"
      : shown?.status === "rolled-back"
        ? "rolled-back"
        : "none";
  const before =
    lastLive && lastLive.id !== shown?.id
      ? lastLive
      : releases.find((r) => r !== shown && (r.status === "retired" || r.status === "live"));
  const barShare = phase === "live" ? 1 : phase === "rolled-back" ? 0 : share;

  return (
    <WorkspaceShellScreen
      active="Releases"
      nav={nav}
      groups={[]}
      workspace={workspace}
      workspaceMeta="Pro plan"
      sideCards={false}
      workArea={ws}
      panelTitle="Release"
      panelWidth={{ default: 380, min: 300, max: 560 }}
      {...props}
    >
      <div className={"ui-arl relative flex flex-col h-full min-h-0"} ref={rootRef}>
        <header
          className={
            "ui-arl-head relative z-3 flex flex-none items-center justify-between gap-3 min-w-0"
          }
        >
          <h1
            className={
              "ui-arl-head__title min-w-0 m-0 overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={title}
          >
            {title}
          </h1>
          <span className={"ui-arl-head__acts flex flex-none items-center gap-2"}>
            <Button
              size="md"
              variant="secondary"
              icon={<Icon icon={Add01Icon} size={14} />}
              onClick={newRelease}
              disabled={loading}
            >
              New release
            </Button>
          </span>
        </header>

        <div className={"ui-arl__scroll flex-1 min-h-0 overflow-auto"}>
          <div className={"ui-arl__in grid gap-7 box-border w-full max-w-[920px] mx-auto my-0"}>
            {loading ? (
              <Loading
                label="Loading the rollout"
                className={"ui-arl-roll grid gap-3.5 rounded-[14px]"}
              >
                <Skeleton width={220} height={10} />
                <Skeleton height={10} radius={5} />
                <Skeleton width={160} height={8} />
              </Loading>
            ) : !list.length ? (
              <div className={"ui-arl-none px-0 py-10"}>
                <EmptyState
                  bare
                  icon={Rocket01Icon}
                  title="No releases yet"
                  text="Each change to an agent – its prompt, model or tools – rolls out here step by step, next to the version it replaces."
                  action={
                    <Button
                      size="md"
                      variant="secondary"
                      icon={<Icon icon={Add01Icon} size={14} />}
                      onClick={newRelease}
                    >
                      New release
                    </Button>
                  }
                />
              </div>
            ) : (
              shown && (
                /* The rollout – the bar grows with every step */
                <section
                  className={"ui-arl-roll grid gap-3.5 rounded-[14px]"}
                  aria-label="Rollout"
                  data-phase={phase}
                >
                  <div
                    className={
                      "ui-arl-roll__top flex flex-wrap items-center justify-between gap-3 min-w-0"
                    }
                  >
                    <span className={"ui-arl-roll__who flex items-center gap-2.5 min-w-0"}>
                      <span
                        className={
                          "ui-arl-tile grid flex-none place-items-center w-7 h-7 rounded-[8px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_0.5px_var(--arl-edge),_0_1px_1.5px_rgba(0,_0,_0,_0.06)] [color:var(--ui-shell-muted)]"
                        }
                      >
                        <AgentMark id={agent.id} color={agent.color} />
                      </span>
                      <span className={"ui-arl-roll__titles grid gap-px min-w-0"}>
                        <span
                          className={
                            "ui-arl-roll__title overflow-hidden text-[14px] font-medium leading-5 whitespace-nowrap text-ellipsis"
                          }
                        >
                          {phase === "rolling"
                            ? `${shown.version} is rolling out`
                            : phase === "paused"
                              ? `${shown.version} is paused at ${pct(share)}`
                              : phase === "live"
                                ? `${shown.version} is live for everyone`
                                : phase === "rolled-back"
                                  ? `${shown.version} was rolled back`
                                  : shown.version}
                        </span>
                        <span
                          className={
                            "ui-arl-roll__sub overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                          }
                          dir="auto"
                        >
                          {agent.name}
                        </span>
                      </span>
                    </span>
                    {(phase === "rolling" || phase === "paused") && current && (
                      <span className={"ui-arl-roll__acts flex items-center gap-1.5"}>
                        <Button
                          size="md"
                          variant="ghost"
                          className="ui-arl-pause"
                          aria-label={phase === "paused" ? "Resume" : "Pause"}
                          icon={<Icon icon={phase === "paused" ? PlayIcon : PauseIcon} size={14} />}
                          onClick={pause}
                        >
                          {phase === "paused" ? "Resume" : "Pause"}
                        </Button>
                        <Button
                          size="md"
                          variant="secondary"
                          icon={<Icon icon={ArrowTurnBackwardIcon} size={14} />}
                          onClick={rollback}
                        >
                          Roll back
                        </Button>
                        <Button
                          size="md"
                          variant="primary"
                          icon={<Icon icon={Rocket01Icon} size={14} />}
                          onClick={promote}
                        >
                          {stage >= stages.length - 1
                            ? "Finish"
                            : `Promote to ${pct(stages[stage + 1])}`}
                        </Button>
                      </span>
                    )}
                  </div>

                  <div
                    className={"ui-arl-bar relative pb-5"}
                    role="img"
                    aria-label={`${pct(barShare)} of the runs on ${shown.version}`}
                  >
                    <span
                      className={
                        "ui-arl-bar__track relative block h-3 overflow-hidden rounded-[6px]"
                      }
                    >
                      <span
                        className={"ui-arl-bar__fill absolute overflow-hidden"}
                        style={{ width: `${barShare * 100}%` }}
                      />
                    </span>
                    {stages.map((s, i) => (
                      <span
                        key={s}
                        className={
                          "ui-arl-bar__stop absolute bottom-0 text-[11px] leading-[14px] whitespace-nowrap tabular-nums"
                        }
                        data-state={
                          barShare >= s - 1e-6 && barShare > 0
                            ? "done"
                            : current && i === stage + 1
                              ? "next"
                              : undefined
                        }
                        style={{ left: `${s * 100}%` }}
                      >
                        {s >= 1 ? "All" : pct(s)}
                      </span>
                    ))}
                  </div>

                  <p
                    className={
                      "ui-arl-roll__foot flex flex-wrap items-center justify-between m-0 text-[12.5px] leading-[18px]"
                    }
                  >
                    {phase === "rolling" && bakeLeft !== undefined && (
                      <span
                        className={
                          "ui-arl-roll__next inline-flex items-center gap-[5px] tabular-nums whitespace-nowrap"
                        }
                      >
                        {failing.length
                          ? `${failing[0].label} is past its gate`
                          : `${stage >= stages.length - 1 ? "Done" : `Next: ${pct(stages[stage + 1])}`} in ${Math.ceil(bakeLeft / 1000)}s`}
                      </span>
                    )}
                    {phase === "paused" && (
                      <span
                        className={
                          "ui-arl-roll__next inline-flex items-center gap-[5px] tabular-nums whitespace-nowrap"
                        }
                      >
                        Waiting on you
                      </span>
                    )}
                    {phase === "live" && (
                      <span
                        className={
                          "ui-arl-roll__next inline-flex items-center gap-[5px] tabular-nums whitespace-nowrap ui-arl-roll__next--ok"
                        }
                      >
                        <Icon icon={Tick02Icon} size={13} />
                        Every gate held
                      </span>
                    )}
                  </p>
                </section>
              )
            )}

            {/* The two versions side by side */}
            {!loading && list.length > 0 && shown && (
              <section className={"ui-arl-cmp grid"} aria-label="Compared with the live version">
                <div className="ui-arl-cmp__row ui-arl-cmp__row--head">
                  <span>Metric</span>
                  <span
                    className={
                      "ui-arl-r text-right [justify-self:end] ui-arl-cmp__ver max-w-full overflow-hidden whitespace-nowrap text-ellipsis"
                    }
                    title={before?.version ?? "Live"}
                  >
                    {before?.version ?? "Live"}
                  </span>
                  <span
                    className={
                      "ui-arl-r text-right [justify-self:end] ui-arl-cmp__ver max-w-full overflow-hidden whitespace-nowrap text-ellipsis"
                    }
                    title={shown.version}
                  >
                    {shown.version}
                  </span>
                  <span className={"ui-arl-r text-right [justify-self:end]"}>Change</span>
                  <span className={"ui-arl-r text-right [justify-self:end] ui-arl-c-gate"}>
                    Gate
                  </span>
                </div>
                <div className="ui-arl-cmp__row">
                  <span
                    className={"ui-arl-cmp__label overflow-hidden whitespace-nowrap text-ellipsis"}
                  >
                    Runs
                  </span>
                  <span
                    className={"ui-arl-r text-right [justify-self:end] ui-arl-num tabular-nums"}
                  >
                    {num.format(runsNow.stable)}
                  </span>
                  <span
                    className={
                      "ui-arl-r text-right [justify-self:end] ui-arl-num tabular-nums ui-arl-strong [color:var(--ui-shell-ink)] font-medium"
                    }
                  >
                    {num.format(runsNow.canary)}
                  </span>
                  <span />
                  <span className="ui-arl-c-gate" />
                </div>
                {metrics.map((m) => {
                  const d = delta(m, m.stable, m.canary);
                  const ok = keeps(m, m.canary);
                  return (
                    <div key={m.id} className="ui-arl-cmp__row">
                      <span
                        className={
                          "ui-arl-cmp__label overflow-hidden whitespace-nowrap text-ellipsis"
                        }
                      >
                        {m.label}
                      </span>
                      <span
                        className={"ui-arl-r text-right [justify-self:end] ui-arl-num tabular-nums"}
                      >
                        {value(m, m.stable)}
                      </span>
                      <span
                        className={
                          "ui-arl-r text-right [justify-self:end] ui-arl-num tabular-nums ui-arl-strong [color:var(--ui-shell-ink)] font-medium"
                        }
                      >
                        {value(m, m.canary)}
                      </span>
                      <span className={"ui-arl-r text-right [justify-self:end]"}>
                        <span
                          className={
                            "ui-arl-delta inline-flex items-center h-5 px-[7px] py-0 rounded-[6px] [background:var(--ui-shell-chip)] text-[11.5px] font-medium [color:var(--ui-shell-muted)] whitespace-nowrap [transition:background-color_300ms_ease,_color_300ms_ease] ui-arl-num tabular-nums"
                          }
                          data-tone={d.tone}
                        >
                          {d.text}
                        </span>
                      </span>
                      <span
                        className={
                          "ui-arl-r text-right [justify-self:end] ui-arl-c-gate ui-arl-gate text-[12px] whitespace-nowrap"
                        }
                        data-ok={ok || undefined}
                      >
                        {m.gate !== undefined
                          ? `${m.better === "up" ? "≥" : "≤"} ${value(m, m.gate)}`
                          : "—"}
                      </span>
                    </div>
                  );
                })}
              </section>
            )}

            {/* Every release of the agent */}
            <section className={"ui-arl-list grid gap-1.5"} aria-label="Releases">
              {loading ? (
                <Loading label="Loading the releases" className={"ui-arl-rows grid"}>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className={"ui-arl-row relative h-12 rounded-[10px]"} data-skel="">
                      <span
                        className={
                          "ui-arl-row__main grid items-center gap-x-3.5 w-full h-full px-2.5 py-0 text-left"
                        }
                      >
                        <span className={"ui-arl-row__label flex items-center gap-2.5 min-w-0"}>
                          <Skeleton width={30} height={20} radius={6} />
                          <Skeleton width={[220, 260, 180, 240, 200][i]} height={10} />
                        </span>
                        <span className="ui-arl-c-author">
                          <Skeleton width={70} height={9} />
                        </span>
                        <span>
                          <Skeleton width={64} height={18} radius={6} />
                        </span>
                        <span className={"ui-arl-r text-right [justify-self:end]"}>
                          <Skeleton width={40} height={9} />
                        </span>
                      </span>
                    </div>
                  ))}
                </Loading>
              ) : list.length ? (
                <>
                  <h2 className={"ui-arl-label m-0 text-[12px] font-medium leading-4"}>
                    All releases
                  </h2>
                  <ul className={"ui-arl-rows grid"} onKeyDown={onListKey}>
                    {list.map((r, i) => (
                      <li
                        key={`${r.id}:${i}`}
                        className={"ui-arl-row relative h-12 rounded-[10px]"}
                        data-open={sel?.id === r.id || undefined}
                        onFocus={() => setCursor(i)}
                      >
                        <ControlButton
                          type="button"
                          className={
                            "ui-arl-row__main grid items-center gap-x-3.5 w-full h-full px-2.5 py-0 text-left"
                          }
                          data-row=""
                          tabIndex={i === tabRow ? 0 : -1}
                          aria-expanded={sel?.id === r.id}
                          aria-label={`${r.version} – ${r.summary || "No summary"}. ${badgeText(r)}${r.author ? `, by ${r.author}` : ""}, ${ago(nowMs - r.at)}`}
                          onClick={() => openRelease(r.id)}
                        >
                          <span className={"ui-arl-row__label flex items-center gap-2.5 min-w-0"}>
                            <span
                              className={
                                "ui-arl-ver inline-block flex-none box-border max-w-[120px] overflow-hidden leading-5 text-center whitespace-nowrap text-ellipsis min-w-8 h-5 px-1.5 py-0 rounded-[6px] [box-shadow:inset_0_0_0_1px_var(--ui-shell-line-strong,_var(--ui-shell-line))] [font-family:var(--ui-mono,_ui-monospace,_SFMono-Regular,_Menlo,_monospace)] text-[11.5px] font-medium [color:var(--ui-shell-ink)] ui-arl-num tabular-nums"
                              }
                              title={r.version}
                            >
                              {r.version}
                            </span>
                            <span
                              className={
                                "ui-arl-row__summary overflow-hidden text-[13px] leading-[18px] whitespace-nowrap text-ellipsis"
                              }
                              dir="auto"
                              title={r.summary}
                              data-none={!r.summary || undefined}
                            >
                              {r.summary || "No summary"}
                            </span>
                          </span>
                          <span
                            className={
                              "ui-arl-c-author ui-arl-row__author overflow-hidden text-[12.5px] [color:var(--ui-shell-muted)] whitespace-nowrap text-ellipsis"
                            }
                            dir="auto"
                            title={r.author}
                          >
                            {r.author}
                          </span>
                          <span>
                            <span
                              className={
                                "ui-arl-badge inline-flex items-center h-5 px-[7px] py-0 rounded-[6px] text-[11.5px] font-medium whitespace-nowrap tabular-nums"
                              }
                              data-status={r.status}
                            >
                              {badgeText(r)}
                            </span>
                          </span>
                          <span
                            className={
                              "ui-arl-r text-right [justify-self:end] ui-arl-row__ago text-[12px] [color:var(--ui-shell-muted)] whitespace-nowrap ui-arl-num tabular-nums"
                            }
                          >
                            {ago(nowMs - r.at)}
                          </span>
                        </ControlButton>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </section>
          </div>
        </div>
        <span
          className={"ui-arl-sr absolute w-px h-px overflow-hidden whitespace-nowrap"}
          role="status"
        >
          {failing.length ? `${failing[0].label} is past its gate` : ""}
        </span>
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}

/* ---------- The panel: one release ---------- */

function ReleasePanel({
  release: r,
  stages,
  nowMs,
}: {
  release: ArlRelease;
  stages: number[];
  nowMs: number;
}) {
  const rolling = r.status === "canary" || r.status === "paused";
  // Still ahead while it rolls out – drawn hollow after the steps it took
  const ahead = rolling ? stages.filter((s) => s > (r.share ?? 0) + 1e-6) : [];
  const steps = r.steps ?? [];
  const adds = r.diff?.filter((l) => l.op === "+").length ?? 0;
  const dels = r.diff?.filter((l) => l.op === "-").length ?? 0;
  return (
    <div
      className={"ui-arl-panel flex flex-col gap-6 [padding:8px_8px_28px]"}
      aria-label={`${r.version} – ${r.summary || "No summary"}`}
    >
      <div className={"ui-arl-panel__head grid gap-2.5 min-w-0"}>
        <h2
          className={"ui-arl-panel__name m-0 text-[14px] font-medium leading-5 wrap-anywhere"}
          dir="auto"
          data-none={!r.summary || undefined}
        >
          {r.summary || "No summary"}
        </h2>
        <p
          className={
            "ui-arl-panel__meta flex flex-wrap items-center min-w-0 m-0 text-[12.5px] leading-5"
          }
        >
          <span
            className={
              "ui-arl-badge inline-flex items-center h-5 px-[7px] py-0 rounded-[6px] text-[11.5px] font-medium whitespace-nowrap tabular-nums"
            }
            data-status={r.status}
          >
            {badgeText(r)}
          </span>
          {r.author && (
            <span dir="auto" className={"ui-arl-panel__by min-w-0 wrap-anywhere"}>
              {r.author}
            </span>
          )}
          {/* The dot stays with the time, so it never ends a line */}
          {Number.isFinite(r.at) && (
            <span className={"ui-arl-panel__when whitespace-nowrap"}>
              {r.author && <span aria-hidden="true">· </span>}
              <span className={"ui-arl-num tabular-nums"}>{ago(nowMs - r.at)}</span>
            </span>
          )}
        </p>
        {r.reason && (
          <p
            className={
              "ui-arl-reason m-0 px-3 py-2.5 rounded-[10px] text-[13px] leading-[19px] wrap-anywhere"
            }
            dir="auto"
          >
            {r.reason}
          </p>
        )}
      </div>

      {(steps.length > 0 || ahead.length > 0) && (
        <section className={"ui-arl-panel__section grid gap-2.5"} aria-label="Rollout">
          <h3 className={"ui-arl-label m-0 text-[12px] font-medium leading-4"}>Rollout</h3>
          <ol className={"ui-arl-steps grid rounded-[12px]"}>
            {steps.map((st, i) => (
              <li key={i} data-back={st.label === "Rolled back" || undefined}>
                <i aria-hidden="true" />
                <span>{st.label}</span>
                <small className={"ui-arl-num tabular-nums"}>{ago(nowMs - st.at)}</small>
              </li>
            ))}
            {ahead.map((s, i) => (
              <li key={`a${s}`} data-ahead="">
                <i aria-hidden="true" />
                <span>{s >= 1 ? "Everyone" : pct(s)}</span>
                <small>{i === 0 ? (r.status === "paused" ? "Paused" : "Next") : ""}</small>
              </li>
            ))}
          </ol>
        </section>
      )}

      {!!r.changes?.length && (
        <section className={"ui-arl-panel__section grid gap-2.5"} aria-label="What changed">
          <h3 className={"ui-arl-label m-0 text-[12px] font-medium leading-4"}>
            What changed{" "}
            <span className={"ui-arl-label__count font-normal tabular-nums"}>
              {r.changes.length}
            </span>
          </h3>
          <ul className={"ui-arl-changes grid gap-2.5 p-3 rounded-[12px]"}>
            {r.changes.map((c, i) => {
              const values = !!(c.before || c.after);
              return (
                <li key={i}>
                  <span
                    className={
                      "ui-arl-tile grid flex-none place-items-center w-7 h-7 rounded-[8px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_0.5px_var(--arl-edge),_0_1px_1.5px_rgba(0,_0,_0,_0.06)] [color:var(--ui-shell-muted)] ui-arl-tile--sm"
                    }
                  >
                    <Icon icon={CHANGE[c.kind]} size={12} />
                  </span>
                  <span
                    className={
                      "ui-arl-changes__text grid gap-0 min-w-0 text-[13px] leading-[19px] wrap-anywhere"
                    }
                  >
                    <small dir="auto">{values ? c.label : KIND[c.kind]}</small>
                    <span dir="auto">
                      {values ? (
                        <>
                          {c.before && <s>{c.before}</s>}
                          {c.before && c.after && <span aria-label="to"> → </span>}
                          {c.after && (c.kind === "tool" ? <code>{c.after}</code> : c.after)}
                        </>
                      ) : (
                        c.label
                      )}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!!r.diff?.length && (
        <section className={"ui-arl-panel__section grid gap-2.5"} aria-label="Prompt">
          <h3 className={"ui-arl-label m-0 text-[12px] font-medium leading-4"}>
            Prompt
            <span
              className={
                "ui-arl-label__diff inline-flex gap-1.5 ml-auto font-medium ui-arl-num tabular-nums"
              }
            >
              {adds > 0 && <span data-op="add">+{adds}</span>}
              {dels > 0 && <span data-op="del">−{dels}</span>}
            </span>
          </h3>
          <ol className={"ui-arl-diff grid gap-px p-1.5 rounded-[12px] text-[13px] leading-[19px]"}>
            {r.diff.map((l, i) => (
              <li key={i} data-op={l.op === "+" ? "add" : l.op === "-" ? "del" : undefined}>
                <span
                  className={"ui-arl-diff__op font-medium text-center select-none"}
                  aria-hidden="true"
                >
                  {l.op === "+" ? "+" : l.op === "-" ? "−" : ""}
                </span>
                <span className="ui-arl-diff__text" dir="auto">
                  {l.op !== " " && (
                    <span
                      className={"ui-arl-sr absolute w-px h-px overflow-hidden whitespace-nowrap"}
                    >
                      {l.op === "+" ? "Added: " : "Removed: "}
                    </span>
                  )}
                  {l.text}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function PanelSkeleton() {
  return (
    <Loading
      label="Loading the release"
      className={"ui-arl-panel flex flex-col gap-6 [padding:8px_8px_28px]"}
    >
      <div className={"ui-arl-panel__head grid gap-2.5 min-w-0"}>
        <Skeleton width={200} height={10} />
        <Skeleton width={150} height={16} radius={6} />
      </div>
      <div className={"ui-arl-panel__section grid gap-2.5"}>
        <Skeleton width={150} height={9} />
        <Skeleton width={120} height={9} />
        <Skeleton width={170} height={9} />
      </div>
    </Loading>
  );
}

/* ---------- Styles ---------- */
