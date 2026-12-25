"use client";

import { useWindowKeyDown, useAnnouncement } from "./internal/accessibility";
import { ago } from "./internal/format";
import "./memory-workspace.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Brain02Icon from "@hugeicons/core-free-icons/Brain02Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon";
import File02Icon from "@hugeicons/core-free-icons/File02Icon";
import Folder01Icon from "@hugeicons/core-free-icons/Folder01Icon";
import GlobeIcon from "@hugeicons/core-free-icons/GlobeIcon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import User03Icon from "@hugeicons/core-free-icons/User03Icon";
import {
  WorkspaceShellScreen,
  Dropdown,
  EmptyState,
  Icon,
  Loading,
  rove,
  Skeleton,
  useWorkArea,
  type WorkspaceShellScreenProps,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";
import { isTyping } from "./internal/is-typing";

export type MemorySource = {
  kind: "thread" | "decision" | "told" | "file";
  at: number;

  quote?: string;

  question?: string;

  file?: string;
};

export type MemoryUse = { task: string; how: string; at: number };
export type AgentMemory = {
  id: string;

  text: string;

  project?: string;
  source: MemorySource;

  uses?: number;

  usedAt?: number;

  usedIn?: MemoryUse[];

  review?: boolean;
};
export type MemoryTab = "saved" | "review";

const minutesAgo = (m: number) => Date.now() - m * 60_000;
const H = 60;
const D = 24 * 60;

const nav = (inbox: number): ShellNavItem[] => [
  { label: "Thread", icon: Message01Icon },
  { label: "Inbox", icon: InboxIcon, count: inbox || undefined },
  { label: "Tasks", icon: CheckListIcon },
  { label: "Memory", icon: Brain02Icon },
];
const groups: ShellGroup[] = [
  { label: "Workspace", items: [{ label: "Settings", icon: Settings01Icon }] },
];

export const sampleMemories: AgentMemory[] = [
  {
    id: "finance-limit",
    text: "Refund requests above $150 go to Finance before a draft is submitted.",
    project: "Returns",
    source: {
      kind: "file",
      at: minutesAgo(8 * D),
      file: "refund-policy.md",
      quote: "Finance must review amounts above $150.",
    },
    uses: 11,
    usedAt: minutesAgo(6),
    usedIn: [{ task: "Refund batch RB-2417", how: "Held RF-6144 for review", at: minutesAgo(6) }],
  },
  {
    id: "minimum-interval",
    text: "Leave a 20-minute buffer when scheduling an additional truck at a shared dock.",
    project: "Dispatch",
    source: {
      kind: "told",
      at: minutesAgo(14 * D),
      quote: "Give the incoming crew 20 minutes to clear the bay.",
    },
    uses: 8,
    usedAt: minutesAgo(2 * H),
    usedIn: [
      {
        task: "Dock 4 dispatch recovery",
        how: "Checked the open slot at Dock 2",
        at: minutesAgo(2 * H),
      },
    ],
  },
  {
    id: "carrier-handoff",
    text: "A carrier notice needs the loading window, bay number, and gate contact.",
    project: "Dispatch",
    source: {
      kind: "decision",
      at: minutesAgo(4 * D),
      question: "What goes in the carrier notice?",
      quote: "Window, bay, and someone to call from the gate.",
    },
    uses: 5,
    usedAt: minutesAgo(58),
    usedIn: [
      {
        task: "Dock 4 dispatch recovery",
        how: "Added the gate contact to the draft",
        at: minutesAgo(58),
      },
    ],
  },
  {
    id: "order-reference",
    text: "Use the order reference as the first column in any exported reconciliation sheet.",
    source: { kind: "file", at: minutesAgo(22 * D), file: "export-guide.md" },
    uses: 16,
    usedAt: minutesAgo(3 * H),
  },
  {
    id: "handover-order",
    text: "Lead the shift handover with blocked work and leave completed work at the end.",
    source: {
      kind: "thread",
      at: minutesAgo(5 * D),
      quote: "Put blockers first so they're visible on a handheld.",
    },
    uses: 4,
    usedAt: minutesAgo(D),
  },
  {
    id: "bay-observation",
    text: "Dock 4 may be unavailable on Thursday afternoons.",
    project: "Dispatch",
    source: {
      kind: "thread",
      at: minutesAgo(90),
      quote: "Inspection has used that bay two Thursdays in a row.",
    },
    review: true,
  },
  {
    id: "return-photo",
    text: "Damage reports may need one photo of the parcel label.",
    project: "Returns",
    source: {
      kind: "thread",
      at: minutesAgo(75),
      quote: "The carrier asked for a photo of the parcel label this time.",
    },
    review: true,
  },
];

const defaultLabels = {
  memory: "Memory",
  saved: "Saved",
  review: "To review",

  reviewShort: "Review",
  aboutYou: "About you",
  everywhere: "Everywhere",
  remember: "Remember",
  placeholder: "Tell it something to remember…",
  search: "Search memory",
  keep: "Keep",
  dontKeep: "Don't keep",
  forget: "Forget",
  forgotten: "Forgotten",
  kept: "Kept – it uses this from now on",
  dropped: "Not kept",
  remembered: "Remembered",
  undo: "Undo",
  appliesTo: "Applies to",
  learned: "Learned",
  used: "Used",
  cameFrom: "Where it came from",
  usedIn: "Where it was used",
  notUsed: "Not used yet",
  open: "Open",
  reviewNote: "It picked this up on its own and won't use it until you keep it",
  noMemory: "Nothing open",
  noMemoryText: "Pick a memory on the left to see where it came from and where it was used.",
  emptySaved: "Nothing remembered yet",
  emptySavedText: "What you tell it, decide in the Inbox or say in the Thread shows up here.",
  emptyReview: "Nothing to review",
  emptyReviewText: "What it picks up on its own waits here for your OK before it uses it.",
  noMatch: "No memory matches",
  noMatchText: "Try other words – or clear the search.",
  clear: "Clear search",
  writeFirst: "Write what it should remember first",
  empty: "Nothing here",
};
export type MemoryLabels = Partial<typeof defaultLabels>;
const NO_LABELS: MemoryLabels = {};
type Labels = typeof defaultLabels;

const number0 = new Intl.NumberFormat("en");
const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const monthDay = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
const monthDayYear = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

const agoLong = (at: number, now: number) => {
  const m = Math.max(0, Math.round((now - at) / 60_000));
  if (m < 1) return "just now";
  if (m < 60) return rtf.format(-m, "minute");
  const h = Math.round(m / 60);
  if (h < 24) return rtf.format(-h, "hour");
  const d = Math.round(h / 24);
  if (d < 28) return rtf.format(-d, "day");

  return new Date(at).getFullYear() === new Date(now).getFullYear()
    ? monthDay.format(at)
    : monthDayYear.format(at);
};
const sourceIcon = {
  thread: Message01Icon,
  decision: InboxIcon,
  told: User03Icon,
  file: File02Icon,
} as const;

const sourceShort = (s: MemorySource) =>
  s.kind === "thread"
    ? "Thread"
    : s.kind === "decision"
      ? "Decision"
      : s.kind === "told"
        ? "You"
        : (s.file ?? "File");

const sourceLong = (s: MemorySource) =>
  s.kind === "thread"
    ? "From the Thread"
    : s.kind === "decision"
      ? "From a decision"
      : s.kind === "told"
        ? "You told it"
        : `From ${s.file ?? "a file"}`;
const timesOf = (n: number) =>
  n === 1 ? "once" : n === 2 ? "twice" : `${number0.format(n)} times`;

const quietFocus = (el: HTMLElement | null | undefined) => {
  if (!el) return;
  el.setAttribute("data-quiet", "");
  el.addEventListener("blur", () => el.removeAttribute("data-quiet"), { once: true });
  el.focus({ preventScroll: true });
};

const ABOUT = "@about";

const TONES = ["blue", "green", "orange", "teal", "amber", "pink"] as const;
const toneOf = (project: string | undefined, projects: string[]) =>
  project
    ? `var(--am-c-${TONES[Math.max(0, projects.indexOf(project)) % TONES.length]})`
    : "var(--am-c-purple)";
const groupKey = (g: string) => `g:${g}`;
const rowKey = (id: string) => `m:${id}`;

const RECALL_MS = 1600;

const GLIDE_MS = 380;

const UNDO_MS = 5000;

export type MemoryWorkspaceScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  memories?: AgentMemory[];

  projects?: string[];

  defaultTab?: MemoryTab;

  defaultSelected?: string | null;

  inboxCount?: number;

  onSelect?: (id: string) => void;

  onCreate?: (memory: AgentMemory) => void;

  onChange?: (memory: AgentMemory) => void;

  onForget?: (id: string) => void;

  onRestore?: (memory: AgentMemory, index: number) => void;

  onKeep?: (id: string) => void;

  onOpenSource?: (memory: AgentMemory) => void;

  labels?: MemoryLabels;

  loading?: boolean;

  empty?: boolean;
};

const NO_MEMORIES: AgentMemory[] = [];

const SKEL_GROUPS = [5, 3, 2];
const SKEL_HEADS = [64, 80, 56];
const SKEL_TEXT = [264, 212, 296, 180, 236, 248, 196, 284, 220, 172];
const SKEL_SOURCE = [56, 72, 48, 64, 56, 72, 60, 48, 68, 52];

export function MemoryWorkspaceScreen({
  workspace = "Harborline",
  memories: memoryList = sampleMemories,
  projects: projectList,
  defaultTab = "saved",
  defaultSelected = "friday",
  inboxCount = 5,
  onSelect,
  onCreate,
  onChange,
  onForget,
  onRestore,
  onKeep,
  onOpenSource,
  labels: labelProp = NO_LABELS,
  loading,
  empty: noData = false,
  onNavigate,
  ...props
}: MemoryWorkspaceScreenProps) {
  const labels = useMemo(() => ({ ...defaultLabels, ...labelProp }), [labelProp]);

  const source = noData && !loading ? NO_MEMORIES : memoryList;
  const [items, setItems] = useState(source);
  const [recalled, setRecalled] = useState<string[]>([]);
  const prevList = useRef(source);

  useEffect(() => {
    const before = new Map(prevList.current.map((m) => [m.id, m.usedAt ?? 0]));
    prevList.current = source;
    const fresh = source
      .filter((m) => before.has(m.id) && (m.usedAt ?? 0) > (before.get(m.id) ?? 0))
      .map((m) => m.id);
    setItems(source);
    if (!fresh.length) return;
    setRecalled((r) => [...new Set([...r, ...fresh])]);

    window.setTimeout(() => setRecalled((r) => r.filter((id) => !fresh.includes(id))), RECALL_MS);
  }, [source]);

  const [tab, setTab] = useState<MemoryTab>(defaultTab);
  const [selected, setSelected] = useState<string | null>(defaultSelected);
  const [folded, setFolded] = useState<string[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState("");
  const [draftProject, setDraftProject] = useState<string | undefined>(undefined);
  const [fresh, setFresh] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [undo, setUndo] = useState<{
    memory: AgentMemory;
    index: number;
    text: string;
    kept?: boolean;
  } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [said, announce] = useAnnouncement();

  const root = useRef<HTMLDivElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLButtonElement>(null);
  const focusNext = useRef<string | null>(null);

  useEffect(() => {
    const kb = (e: globalThis.KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const navKey =
        ["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(k) ||
        ((k === "j" || k === "k") && !isTyping(getActiveElement()));
      if (navKey && !e.metaKey && !e.ctrlKey && !e.altKey)
        root.current?.setAttribute("data-kb", "");
    };
    const pointer = () => root.current?.removeAttribute("data-kb");
    window.addEventListener("keydown", kb, true);
    window.addEventListener("pointerdown", pointer, true);
    return () => {
      window.removeEventListener("keydown", kb, true);
      window.removeEventListener("pointerdown", pointer, true);
    };
  }, []);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    if (recalled.length) setNow(Date.now());
  }, [recalled]);
  useEffect(() => {
    if (!fresh) return;
    const t = window.setTimeout(() => setFresh(null), GLIDE_MS + 80);
    return () => window.clearTimeout(t);
  }, [fresh]);
  useEffect(() => {
    if (!undo) return;
    const t = window.setTimeout(() => setUndo(null), UNDO_MS);
    return () => window.clearTimeout(t);
  }, [undo]);

  const projects = useMemo(() => {
    const seen = [...(projectList ?? [])];
    for (const m of items) if (m.project && !seen.includes(m.project)) seen.push(m.project);
    return seen;
  }, [projectList, items]);
  const q = query.trim().toLowerCase();
  const inTab = items.filter(
    (m) =>
      (tab === "review" ? m.review : !m.review) &&
      (!q || m.text.toLowerCase().includes(q) || (m.project ?? "").toLowerCase().includes(q)),
  );
  const grouped = [ABOUT, ...projects]
    .map((g) => ({
      key: g,
      name: g === ABOUT ? labels.aboutYou : g,
      items: inTab.filter((m) => (m.project ?? ABOUT) === g),
    }))
    .filter((g) => g.items.length > 0);
  const order = grouped.flatMap((g) => [
    groupKey(g.key),
    ...(folded.includes(g.key) ? [] : g.items.map((m) => rowKey(m.id))),
  ]);
  const current =
    cursor && order.includes(cursor)
      ? cursor
      : selected && order.includes(rowKey(selected))
        ? rowKey(selected)
        : (order[0] ?? null);
  const memory = items.find((m) => m.id === selected) ?? null;
  const savedCount = items.filter((m) => !m.review).length;
  const reviewCount = items.length - savedCount;

  const focusKey = (key: string) => {
    setCursor(key);

    const el = treeRef.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
    if (el) el.focus({ preventScroll: false });
    else focusNext.current = key;
  };
  useEffect(() => {
    const key = focusNext.current;
    if (!key) return;
    focusNext.current = null;
    treeRef.current
      ?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)
      ?.focus({ preventScroll: false });
  });

  const update = (m: AgentMemory) => {
    setItems((l) => l.map((x) => (x.id === m.id ? m : x)));
    onChange?.(m);
  };

  const remove = (id: string, how: "forget" | "drop") => {
    const index = items.findIndex((m) => m.id === id);
    const m = items[index];
    if (!m || leaving) return;

    const at = order.indexOf(rowKey(id));
    const next =
      order.slice(at + 1).find((k) => k.startsWith("m:")) ??
      order
        .slice(0, at)
        .reverse()
        .find((k) => k.startsWith("m:"));
    const hadFocus = !!treeRef.current?.contains(getActiveElement());
    setLeaving(id);
    window.setTimeout(
      () => {
        setLeaving(null);
        setItems((l) => l.filter((x) => x.id !== id));
        if (selected === id) setSelected(next ? next.slice(2) : null);
        if (next && hadFocus) focusKey(next);
        else setCursor(next ?? null);

        onForget?.(id);
      },
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : GLIDE_MS - 80,
    );
    const text = how === "forget" ? labels.forgotten : labels.dropped;
    setUndo({ memory: m, index, text });
    announce(`${text}: ${m.text}`);
  };
  const restore = () => {
    if (!undo) return;
    const { memory: m, index } = undo;
    setItems((l) =>
      l.some((x) => x.id === m.id) ? l : [...l.slice(0, index), m, ...l.slice(index)],
    );
    setFresh(m.id);
    setUndo(null);
    setSelected(m.id);
    setTab(m.review ? "review" : "saved");
    announce(`Back: ${m.text}`);
    onRestore?.(m, index);
  };
  const keep = (id: string) => {
    const m = items.find((x) => x.id === id);
    if (!m) return;
    setItems((l) => l.map((x) => (x.id === id ? { ...x, review: false } : x)));
    announce(labels.kept);

    const at = order.indexOf(rowKey(id));
    const next =
      order.slice(at + 1).find((k) => k.startsWith("m:")) ??
      order
        .slice(0, at)
        .reverse()
        .find((k) => k.startsWith("m:"));
    if (tab === "review") {
      setSelected(next ? next.slice(2) : id);
      if (next) setCursor(next);
    }
    setUndo({ memory: m, index: items.indexOf(m), text: labels.kept, kept: true });
    onKeep?.(id);
  };

  const unkeep = () => {
    if (!undo) return;
    const m = { ...(items.find((x) => x.id === undo.memory.id) ?? undo.memory), review: true };
    setItems((l) => l.map((x) => (x.id === m.id ? m : x)));
    setUndo(null);
    announce(`Back to review: ${m.text}`);
    onChange?.(m);
  };

  const ws = useWorkArea({
    tabs: [
      {
        id: "memory",
        title: (!loading && memory?.text) || labels.memory,
        icon: Brain02Icon,
        content: loading ? (
          <Loading className={"ui-am-panel flex flex-col gap-5 [padding:2px_4px_16px]"}>
            <span className={"ui-am-skel-lines grid"}>
              <span
                className={"ui-am-skel-line flex items-center min-w-0 h-5"}
                style={{ height: 22 }}
              >
                <Skeleton width="92%" height={12} />
              </span>
              <span
                className={"ui-am-skel-line flex items-center min-w-0 h-5"}
                style={{ height: 22 }}
              >
                <Skeleton width="48%" height={12} />
              </span>
            </span>
            <div className={"ui-am-props grid gap-0.5 m-0"}>
              {[96, 168, 104].map((w, i) => (
                <div key={i}>
                  <Skeleton width={48} height={8} />
                  <Skeleton width={w} height={10} />
                </div>
              ))}
            </div>
            <div className={"ui-am-section flex flex-col gap-2"}>
              <span
                className={"ui-am-skel-line flex items-center min-w-0 h-5"}
                style={{ height: 16 }}
              >
                <Skeleton width={72} height={8} />
              </span>
              <div className={"ui-am-quote grid gap-1.5"}>
                <span
                  className={"ui-am-skel-line flex items-center min-w-0 h-5"}
                  style={{ height: 16 }}
                >
                  <Skeleton width="76%" height={8} />
                </span>
                <span className={"ui-am-skel-line flex items-center min-w-0 h-5"}>
                  <Skeleton width="64%" height={10} />
                </span>
                <span
                  className={"ui-am-skel-line flex items-center min-w-0 h-5"}
                  style={{ height: 28 }}
                >
                  <Skeleton width={120} height={8} />
                </span>
              </div>
            </div>
            <div className={"ui-am-section flex flex-col gap-2"}>
              <span
                className={"ui-am-skel-line flex items-center min-w-0 h-5"}
                style={{ height: 16 }}
              >
                <Skeleton width={56} height={8} />
              </span>
              <ul className={"ui-am-uses grid list-none"}>
                {[
                  [128, 196],
                  [104, 168],
                ].map(([a, b], i) => (
                  <li key={i}>
                    <Skeleton width={14} height={14} radius={4} />
                    <span className={"ui-am-uses__text grid min-w-0"}>
                      <span className={"ui-am-skel-line flex items-center min-w-0 h-5"}>
                        <Skeleton width={a} height={10} />
                      </span>
                      <span
                        className={"ui-am-skel-line flex items-center min-w-0 h-5"}
                        style={{ height: 16 }}
                      >
                        <Skeleton width={b} height={8} />
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Loading>
        ) : memory ? (
          <MemoryPanel
            key={memory.id}
            memory={memory}
            projects={projects}
            now={now}
            labels={labels}
            onChange={update}
            onForget={() => remove(memory.id, memory.review ? "drop" : "forget")}
            onKeep={() => keep(memory.id)}
            onOpenSource={() =>
              onOpenSource
                ? onOpenSource(memory)
                : onNavigate?.(memory.source.kind === "decision" ? "Agent Inbox" : "Thread")
            }
          />
        ) : (
          <div
            className={"ui-am-panel flex flex-col gap-5 [padding:2px_4px_16px] ui-am-panel--empty"}
          >
            <EmptyState bare title={labels.noMemory} text={labels.noMemoryText} />
          </div>
        ),
      },
    ],
    defaultTabs: ["memory"],
    newTab: false,
  });

  const move = (step: number) => {
    if (!order.length) return;
    const at = current ? order.indexOf(current) : -1;
    const next = order[Math.min(order.length - 1, Math.max(0, at + step))];
    if (next) focusKey(next);
  };
  const openMemory = (id: string) => {
    setSelected(id);
    setCursor(rowKey(id));
    ws.show("memory");
    onSelect?.(id);
  };
  const setFold = (g: string, fold: boolean) => {
    setFolded((f) => (fold ? (f.includes(g) ? f : [...f, g]) : f.filter((p) => p !== g)));
    if (
      fold &&
      current?.startsWith("m:") &&
      (items.find((m) => rowKey(m.id) === current)?.project ?? ABOUT) === g
    )
      focusKey(groupKey(g));
  };
  const switchTab = (t: MemoryTab) => {
    setTab(t);
    setCursor(null);
  };

  const startNew = () => {
    if (tab !== "saved") switchTab("saved");
    if (draftProject === undefined && memory?.project) setDraftProject(memory.project);
    setComposing(true);
    window.requestAnimationFrame(() => inputRef.current?.focus());
  };
  const closeNew = (refocus = true) => {
    setComposing(false);
    setDraft("");
    if (refocus) window.requestAnimationFrame(() => quietFocus(newRef.current));
  };
  const create = () => {
    const text = draft.trim();
    if (!text) {
      announce(labels.writeFirst);
      inputRef.current?.focus();
      return;
    }
    const m: AgentMemory = {
      id: `mem-${Date.now().toString(36)}`,
      text,
      project: draftProject || undefined,
      source: { kind: "told", at: Date.now(), quote: text },
      uses: 0,
    };

    setItems((l) => {
      const at = l.findIndex((x) => (x.project ?? ABOUT) === (m.project ?? ABOUT));
      return at < 0 ? [...l, m] : [...l.slice(0, at), m, ...l.slice(at)];
    });
    setFolded((f) => f.filter((p) => p !== (m.project ?? ABOUT)));
    setQuery("");
    setFresh(m.id);
    setSelected(m.id);
    setCursor(rowKey(m.id));
    setDraft("");
    if (inputRef.current) inputRef.current.focus();
    onCreate?.(m);
    announce(`${labels.remembered}: ${text}`);
  };

  const onKey = (e: globalThis.KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const t = getActiveElement();
    if (t && t !== document.body && !root.current?.contains(t)) return;
    if (isTyping(t)) return;
    if ((t as HTMLElement | null)?.closest(".ui-as-popover")) return;

    if (loading && ["j", "k", "J", "K", "ArrowDown", "ArrowUp"].includes(e.key)) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const inTree = !!treeRef.current?.contains(t);
    if (k === "Escape" && composing) {
      e.preventDefault();
      return closeNew();
    }
    if (k === "n") {
      e.preventDefault();
      return startNew();
    }
    if (k === "/") {
      e.preventDefault();
      return searchRef.current?.focus();
    }
    if (
      k === "j" ||
      k === "k" ||
      ((k === "ArrowDown" || k === "ArrowUp") && (!t || t === document.body))
    ) {
      e.preventDefault();
      if (!inTree && current) return focusKey(current);
      return move(k === "j" || k === "ArrowDown" ? 1 : -1);
    }
  };
  useWindowKeyDown(onKey);

  const onTreeKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = (e.target as HTMLElement).closest<HTMLElement>("[data-key]")?.dataset.key;
    if (!key) return;
    const isGroup = key.startsWith("g:");
    const id = key.slice(2);
    const go = (fn: () => void) => {
      e.preventDefault();
      fn();
    };
    switch (e.key) {
      case "ArrowDown":
        return go(() => move(1));
      case "ArrowUp":
        return go(() => move(-1));
      case "Home":
        return go(() => order[0] && focusKey(order[0]));
      case "End":
        return go(() => order.length && focusKey(order[order.length - 1]));
      case "ArrowRight":
        if (!isGroup) return;
        return go(() => (folded.includes(id) ? setFold(id, false) : move(1)));
      case "ArrowLeft":
        if (isGroup) return go(() => setFold(id, true));
        return go(() => focusKey(groupKey(items.find((m) => m.id === id)?.project ?? ABOUT)));
      case "Enter":
      case " ":
        return go(() => (isGroup ? setFold(id, !folded.includes(id)) : openMemory(id)));
      case "Delete":
      case "Backspace":
        if (isGroup) return;
        return go(() => remove(id, tab === "review" ? "drop" : "forget"));
    }
  };

  const acts = useRef({
    open: openMemory,
    keep,
    drop: (id: string) => remove(id, "drop"),
    focus: (id: string) => setCursor(rowKey(id)),
  });
  acts.current = {
    open: openMemory,
    keep,
    drop: (id: string) => remove(id, "drop"),
    focus: (id: string) => setCursor(rowKey(id)),
  };
  const rowActs = useMemo<RowActs>(
    () => ({
      open: (id) => acts.current.open(id),
      keep: (id) => acts.current.keep(id),
      drop: (id) => acts.current.drop(id),
      focus: (id) => acts.current.focus(id),
    }),
    [],
  );

  const tabs = ["saved", "review"] as const;
  const empty = inTab.length === 0;

  return (
    <WorkspaceShellScreen
      active="Memory"
      nav={nav(inboxCount)}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Pro · Personal"
      sideCards={false}
      workArea={ws}
      panelTitle={labels.memory}
      panelWidth={{ default: 380, min: 300, max: 520 }}
      onNavigate={onNavigate}
      {...props}
    >
      <div ref={root} className={"ui-am relative flex flex-col h-full min-h-0 overflow-hidden"}>
        <header className={"ui-am-head flex flex-none items-center gap-3"}>
          <h1
            className={
              "ui-am-title flex flex-none items-baseline gap-2 m-0 text-[13px] font-medium leading-5"
            }
          >
            {labels.memory}
            {!loading && (
              <span
                className={
                  "ui-am-num tabular-nums ui-am-title__count text-[13px] font-normal [color:var(--ui-shell-faint)]"
                }
                aria-label={`${number0.format(savedCount)} ${labels.saved}`.toLowerCase()}
              >
                {number0.format(savedCount)}
              </span>
            )}
          </h1>
          <div
            className={"ui-am-seg flex flex-none gap-0.5"}
            role="tablist"
            aria-label="Show"
            onKeyDown={(e) => rove(e, tabs, tab, switchTab)}
          >
            {tabs.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                id={`ui-am-tab-${t}`}
                aria-selected={tab === t}
                aria-controls="ui-am-list"
                tabIndex={tab === t ? 0 : -1}
                onClick={() => switchTab(t)}
              >
                {t === "saved" ? (
                  labels.saved
                ) : (
                  <>
                    <span className="ui-am-seg__long">{labels.review}</span>
                    <span className={"ui-am-seg__short hidden"}>{labels.reviewShort}</span>
                  </>
                )}
                {t === "review" && !loading && reviewCount > 0 && (
                  <span
                    key={reviewCount}
                    className={
                      "ui-am-badge min-w-[18px] [padding:0_5px] [border-radius:calc(var(--ui-radius-sm,_5px)_-_1px)] [background:var(--am-wait-bg)] text-[11px] font-medium leading-[18px] [color:var(--am-wait-fg)] text-center [animation:ui-am-pop_320ms_var(--am-out)_both] ui-am-num tabular-nums"
                    }
                  >
                    <span aria-hidden="true">{number0.format(reviewCount)}</span>
                    <span
                      className={
                        "ui-am-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                      }
                    >
                      , {number0.format(reviewCount)} waiting
                    </span>
                  </span>
                )}
              </button>
            ))}
          </div>
          <label
            className={"ui-am-search flex items-center gap-1.5 min-w-0 h-7 ml-auto cursor-text"}
          >
            <Icon icon={Search01Icon} size={14} />
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder={labels.search}
              aria-label={labels.search}
              aria-keyshortcuts="/"
              aria-controls="ui-am-list"
              dir="auto"
              onChange={(e) => {
                setQuery(e.target.value);
                setCursor(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  if (query) setQuery("");
                  else e.currentTarget.blur();
                } else if (e.key === "ArrowDown" && !loading && order.length) {
                  e.preventDefault();
                  focusKey(order.find((k) => k.startsWith("m:")) ?? order[0]);
                }
              }}
            />
          </label>
          <button
            ref={newRef}
            type="button"
            className={
              "ui-am-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap cursor-pointer select-none [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease,_color_140ms_ease] ui-am-head__new relative"
            }
            aria-label={labels.remember}
            aria-keyshortcuts="N"
            aria-expanded={composing}
            onClick={() => (composing ? inputRef.current?.focus() : startNew())}
          >
            <Icon icon={Add01Icon} size={14} />
            <span>{labels.remember}</span>
          </button>
        </header>

        {composing && (
          <RememberRow
            inputRef={inputRef}
            value={draft}
            project={draftProject}
            projects={projects}
            labels={labels}
            onChange={setDraft}
            onProject={(p) => {
              setDraftProject(p);
              window.setTimeout(() => inputRef.current?.focus(), 0);
            }}
            onCreate={create}
            onClose={() => closeNew()}
          />
        )}

        <div className={"ui-am-scroll flex min-h-0 overflow-y-auto"}>
          {loading ? (
            <Loading className={"ui-am-tree outline-none"}>
              {SKEL_GROUPS.map((rows, gi) => (
                <div key={gi} className={"ui-am-group flex flex-col gap-0.5"}>
                  <div
                    className={
                      "ui-am-ghead flex items-center gap-2 h-[34px] mb-1 cursor-pointer select-none"
                    }
                    data-skel=""
                  >
                    <span className={"ui-am-ghead__icon grid flex-none place-items-center"}>
                      <Skeleton width={14} height={14} radius={4} />
                    </span>
                    <Skeleton width={SKEL_HEADS[gi]} height={8} />
                    <span
                      className={"ui-am-ghead__chev grid flex-none place-items-center w-5 ml-auto"}
                    />
                  </div>
                  {Array.from({ length: rows }, (_, ri) => {
                    const n = SKEL_GROUPS.slice(0, gi).reduce((a, b) => a + b, 0) + ri;
                    return (
                      <div
                        key={ri}
                        className={
                          "ui-am-row relative flex items-center gap-3 cursor-pointer text-[13px] leading-5 isolate"
                        }
                        data-skel=""
                      >
                        <span
                          className={
                            "ui-am-glyph grid flex-none place-items-center w-4 [color:var(--ui-shell-muted)]"
                          }
                        >
                          <Skeleton width={14} height={14} radius={4} />
                        </span>
                        <span className={"ui-am-skel-text flex flex-1 items-center min-w-0 h-5"}>
                          <Skeleton width={SKEL_TEXT[n % SKEL_TEXT.length]} height={10} />
                        </span>
                        <span
                          className={
                            "ui-am-row__source flex-none w-[92px] overflow-hidden text-[12px] [color:var(--ui-shell-faint)] whitespace-nowrap text-ellipsis text-right ui-am-skel-cell flex items-center justify-end h-5"
                          }
                        >
                          <Skeleton width={SKEL_SOURCE[n % SKEL_SOURCE.length]} height={8} />
                        </span>
                        <span
                          className={
                            "ui-am-row__uses flex-none w-[46px] whitespace-nowrap overflow-hidden text-[12px] [color:var(--ui-shell-faint)] text-right ui-am-skel-cell flex items-center justify-end h-5"
                          }
                        >
                          <Skeleton width={18} height={8} />
                        </span>
                        <span
                          className={
                            "ui-am-row__time flex-none w-7 text-[12px] [color:var(--ui-shell-muted)] text-right ui-am-skel-cell flex items-center justify-end h-5"
                          }
                        >
                          <Skeleton width={20} height={8} />
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </Loading>
          ) : empty ? (
            <div
              id="ui-am-list"
              className={"ui-am-center grid flex-1 place-items-center"}
              role="tabpanel"
              aria-labelledby={`ui-am-tab-${tab}`}
            >
              <EmptyState
                bare
                icon={q ? Search01Icon : tab === "saved" ? Brain02Icon : CheckListIcon}
                title={
                  q ? labels.noMatch : tab === "saved" ? labels.emptySaved : labels.emptyReview
                }
                text={
                  q
                    ? labels.noMatchText
                    : tab === "saved"
                      ? labels.emptySavedText
                      : labels.emptyReviewText
                }
                action={
                  q ? (
                    <button
                      type="button"
                      className={
                        "ui-am-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap cursor-pointer select-none [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease,_color_140ms_ease]"
                      }
                      onClick={() => setQuery("")}
                    >
                      {labels.clear}
                    </button>
                  ) : tab === "saved" ? (
                    <button
                      type="button"
                      className={
                        "ui-am-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap cursor-pointer select-none [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease,_color_140ms_ease]"
                      }
                      onClick={startNew}
                    >
                      <Icon icon={Add01Icon} size={14} />
                      <span>{labels.remember}</span>
                    </button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div
              ref={treeRef}
              id="ui-am-list"
              className={"ui-am-tree outline-none"}
              role="tree"
              aria-labelledby={`ui-am-tab-${tab}`}
              onKeyDown={onTreeKey}
            >
              {grouped.map((g, gi) => {
                const open = !folded.includes(g.key);
                return (
                  <div key={g.key} className={"ui-am-group flex flex-col gap-0.5"} role="none">
                    <GroupHead
                      name={g.name}
                      about={g.key === ABOUT}
                      tone={toneOf(g.key === ABOUT ? undefined : g.key, projects)}
                      gkey={g.key}
                      count={g.items.length}
                      open={open}
                      tabStop={current === groupKey(g.key)}
                      pos={gi + 1}
                      size={grouped.length}
                      onToggle={() => {
                        setCursor(groupKey(g.key));
                        setFold(g.key, open);
                      }}
                      onFocus={() => setCursor(groupKey(g.key))}
                    />
                    {open &&
                      g.items.map((m, i) => (
                        <MemoryRow
                          key={m.id}
                          memory={m}
                          now={now}
                          labels={labels}
                          selected={m.id === selected}
                          tabStop={current === rowKey(m.id)}
                          recalled={recalled.includes(m.id)}
                          fresh={m.id === fresh}
                          leaving={m.id === leaving}
                          pos={i + 1}
                          size={g.items.length}
                          acts={rowActs}
                        />
                      ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {undo && (
          <UndoBar
            key={undo.memory.id + undo.text}
            text={undo.text}
            labels={labels}
            onUndo={undo.kept ? unkeep : restore}
          />
        )}

        <p
          className={
            "ui-am-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
          }
          role="status"
          aria-live="polite"
        >
          {said}
        </p>
      </div>
    </WorkspaceShellScreen>
  );
}

function GroupHead({
  name,
  about,
  tone,
  gkey,
  count,
  open,
  tabStop,
  pos,
  size,
  onToggle,
  onFocus,
}: {
  name: string;
  about: boolean;
  tone: string;
  gkey: string;
  count: number;
  open: boolean;
  tabStop: boolean;
  pos: number;
  size: number;
  onToggle: () => void;
  onFocus: () => void;
}) {
  return (
    <div
      role="treeitem"
      className={"ui-am-ghead flex items-center gap-2 h-[34px] mb-1 cursor-pointer select-none"}
      data-key={groupKey(gkey)}
      aria-level={1}
      aria-expanded={open}
      aria-posinset={pos}
      aria-setsize={size}
      aria-label={`${name}, ${count === 1 ? "1 memory" : `${number0.format(count)} memories`}`}
      tabIndex={tabStop ? 0 : -1}
      style={{ ["--am-tone" as string]: tone }}
      onClick={onToggle}
      onFocus={onFocus}
    >
      <span className={"ui-am-ghead__icon grid flex-none place-items-center"} aria-hidden="true">
        <Icon icon={about ? User03Icon : Folder01Icon} size={14} />
      </span>
      <span
        className={
          "ui-am-ghead__name min-w-0 overflow-hidden text-[12.5px] font-medium leading-5 whitespace-nowrap text-ellipsis"
        }
        dir="auto"
        title={name}
      >
        {name}
      </span>
      <span
        className={
          "ui-am-num tabular-nums ui-am-ghead__count flex-none min-w-5 ml-0.5 [padding:0_5px] [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] [background:var(--ui-shell-card)] [box-shadow:0_0_0_0.5px_var(--ui-shell-line)] text-[11.5px] leading-[18px] text-center [color:var(--ui-shell-muted)]"
        }
        aria-hidden="true"
      >
        {number0.format(count)}
      </span>
      <span
        className={"ui-am-ghead__chev grid flex-none place-items-center w-5 ml-auto"}
        aria-hidden="true"
      >
        <Icon icon={ArrowDown01Icon} size={14} />
      </span>
    </div>
  );
}

type RowActs = {
  open: (id: string) => void;
  keep: (id: string) => void;
  drop: (id: string) => void;
  focus: (id: string) => void;
};

const MemoryRow = memo(function MemoryRow({
  memory: m,
  now,
  labels,
  selected,
  tabStop,
  recalled,
  fresh,
  leaving,
  pos,
  size,
  acts,
}: {
  memory: AgentMemory;
  now: number;
  labels: Labels;
  selected: boolean;
  tabStop: boolean;
  recalled: boolean;
  fresh: boolean;
  leaving: boolean;
  pos: number;
  size: number;

  acts: RowActs;
}) {
  const uses = m.uses ?? 0;
  const said = [
    m.text,
    m.review ? labels.review : "",
    sourceLong(m.source),
    m.review
      ? ""
      : uses
        ? `used ${timesOf(uses)}${m.usedAt ? `, last ${agoLong(m.usedAt, now)}` : ""}`
        : labels.notUsed.toLowerCase(),
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <div
      role="treeitem"
      className={
        "ui-am-row relative flex items-center gap-3 cursor-pointer text-[13px] leading-5 isolate"
      }
      data-key={rowKey(m.id)}
      data-recalled={recalled || undefined}
      data-fresh={fresh || undefined}
      data-leaving={leaving || undefined}
      data-review={m.review || undefined}
      aria-level={2}
      aria-posinset={pos}
      aria-setsize={size}
      aria-selected={selected}
      aria-label={said}
      tabIndex={tabStop ? 0 : -1}
      onClick={() => acts.open(m.id)}
      onFocus={() => acts.focus(m.id)}
    >
      <span
        className={
          "ui-am-glyph grid flex-none place-items-center w-4 [color:var(--ui-shell-muted)]"
        }
        aria-hidden="true"
      >
        <Icon icon={m.review ? SparklesIcon : sourceIcon[m.source.kind]} size={14} />
      </span>
      <span
        className={
          "ui-am-row__text flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-left"
        }
        dir="auto"
        title={m.text}
      >
        {m.text}
      </span>
      {m.review ? (
        <span className={"ui-am-row__acts flex flex-none gap-1 mr-[-6px]"} aria-hidden="true">
          <span
            className={
              "ui-am-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap cursor-pointer select-none [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease,_color_140ms_ease] ui-am-btn--quiet ui-am-btn--sm"
            }
            onClick={(e) => {
              e.stopPropagation();
              acts.drop(m.id);
            }}
          >
            {labels.dontKeep}
          </span>
          <span
            className={
              "ui-am-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap cursor-pointer select-none [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease,_color_140ms_ease] ui-am-btn--sm"
            }
            onClick={(e) => {
              e.stopPropagation();
              acts.keep(m.id);
            }}
          >
            {labels.keep}
          </span>
        </span>
      ) : (
        <>
          <span
            className={
              "ui-am-row__source flex-none w-[92px] overflow-hidden text-[12px] [color:var(--ui-shell-faint)] whitespace-nowrap text-ellipsis text-right"
            }
            aria-hidden="true"
            dir="auto"
            title={sourceShort(m.source)}
          >
            {sourceShort(m.source)}
          </span>
          <span
            className={
              "ui-am-num tabular-nums ui-am-row__uses flex-none w-[46px] whitespace-nowrap overflow-hidden text-[12px] [color:var(--ui-shell-faint)] text-right"
            }
            aria-hidden="true"
          >
            {uses > 0 && (
              <span key={uses}>{uses < 1000 ? number0.format(uses) : compact.format(uses)}×</span>
            )}
          </span>
          <span
            className={
              "ui-am-num tabular-nums ui-am-row__time flex-none w-7 text-[12px] [color:var(--ui-shell-muted)] text-right"
            }
            aria-hidden="true"
          >
            {m.usedAt ? ago(m.usedAt, now) : ""}
          </span>
        </>
      )}
    </div>
  );
});

const grow = (el: HTMLTextAreaElement, max = 168) => {
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, max)}px`;
};

function ScopePicker({
  project,
  projects,
  labels,
  compact,
  onPick,
}: {
  project?: string;
  projects: string[];
  labels: Labels;
  compact?: boolean;
  onPick: (p: string | undefined) => void;
}) {
  const name = project ?? labels.everywhere;
  return (
    <Dropdown
      align="end"
      title={labels.appliesTo}
      className={"ui-am-scope flex-none min-w-0"}
      trigger={({ open, toggle }) => (
        <button
          type="button"
          className={`ui-am-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap cursor-pointer select-none [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease,_color_140ms_ease] ui-am-btn--quiet${compact ? "" : " ui-am-scope__btn"}`}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`${labels.appliesTo}: ${name}`}
          onClick={toggle}
        >
          <span
            className={"ui-am-scope__icon grid flex-none place-items-center"}
            style={{ color: project ? toneOf(project, projects) : undefined }}
          >
            <Icon icon={project ? Folder01Icon : GlobeIcon} size={14} />
          </span>
          <span className={"ui-am-scope__name min-w-0 overflow-hidden text-ellipsis"}>{name}</span>
          <Icon icon={ArrowDown01Icon} size={12} />
        </button>
      )}
      items={[
        {
          label: labels.everywhere,
          icon: GlobeIcon,
          checked: !project,
          onSelect: () => onPick(undefined),
        },
        ...projects.map((p, i) => ({
          label: p,
          icon: Folder01Icon,
          checked: p === project,
          divider: i === 0,
          onSelect: () => onPick(p),
        })),
      ]}
    />
  );
}

function RememberRow({
  inputRef,
  value,
  project,
  projects,
  labels,
  onChange,
  onProject,
  onCreate,
  onClose,
}: {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  project?: string;
  projects: string[];
  labels: Labels;
  onChange: (text: string) => void;
  onProject: (project: string | undefined) => void;
  onCreate: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className={"ui-am-new relative z-4 flex flex-none items-start gap-2 min-h-12"}
      role="group"
      aria-label={labels.remember}
    >
      <span
        className={
          "ui-am-glyph grid flex-none place-items-center w-4 [color:var(--ui-shell-muted)] ui-am-new__glyph mt-1.5"
        }
        aria-hidden="true"
      >
        <Icon icon={User03Icon} size={14} />
      </span>
      <textarea
        ref={inputRef}
        className={
          "ui-am-new__input flex-1 min-w-0 min-h-8 max-h-[168px] overflow-y-auto border-0 bg-transparent outline-none"
        }
        rows={1}
        value={value}
        placeholder={labels.placeholder}
        aria-label={labels.placeholder}
        aria-describedby="ui-am-new-hint"
        dir="auto"
        onChange={(e) => {
          onChange(e.target.value);
          grow(e.currentTarget);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            onCreate();
            e.currentTarget.style.height = "";
          } else if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          }
        }}
      />
      <span
        id="ui-am-new-hint"
        className={
          "ui-am-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
        }
      >
        Enter remembers it, Shift+Enter starts a new line
      </span>
      <ScopePicker
        project={project}
        projects={projects}
        labels={labels}
        compact
        onPick={onProject}
      />
      <button
        type="button"
        className={
          "ui-am-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap cursor-pointer select-none [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease,_color_140ms_ease] ui-am-btn--dark"
        }
        aria-disabled={!value.trim() || undefined}
        onClick={onCreate}
      >
        {labels.remember}
      </button>
    </div>
  );
}

function MemoryPanel({
  memory: m,
  projects,
  now,
  labels,
  onChange,
  onForget,
  onKeep,
  onOpenSource,
}: {
  memory: AgentMemory;
  projects: string[];
  now: number;
  labels: Labels;
  onChange: (m: AgentMemory) => void;
  onForget: () => void;
  onKeep: () => void;
  onOpenSource: () => void;
}) {
  const [text, setText] = useState(m.text);
  useEffect(() => setText(m.text), [m.text]);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (field.current) grow(field.current, 400);
  }, [text]);

  useEffect(() => {
    const el = field.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let w = 0;
    const ro = new ResizeObserver(([e]) => {
      if (Math.abs(e.contentRect.width - w) < 1) return;
      w = e.contentRect.width;
      grow(el, 400);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const commit = () => {
    const t = text.trim();
    if (!t) return setText(m.text);
    if (t !== m.text) onChange({ ...m, text: t });
  };
  const uses = m.uses ?? 0;
  const usedIn = (m.usedIn ?? []).slice(0, 4);
  const s = m.source;
  return (
    <div
      className={"ui-am-panel flex flex-col gap-5 [padding:2px_4px_16px]"}
      aria-label={`Memory: ${m.text}`}
    >
      {m.review && (
        <p className={"ui-am-note flex items-start gap-2 m-0 text-[12px] leading-4"}>
          <Icon icon={SparklesIcon} size={14} />
          <span>{labels.reviewNote}</span>
        </p>
      )}

      <textarea
        ref={field}
        className={"ui-am-panel__text block min-h-10 bg-transparent outline-none overflow-hidden"}
        rows={1}
        value={text}
        aria-label="What it remembers"
        dir="auto"
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            e.preventDefault();
            setText(m.text);
            window.requestAnimationFrame(() => field.current?.blur());
          }
        }}
      />

      <dl className={"ui-am-props grid gap-0.5 m-0"}>
        <div>
          <dt>{labels.appliesTo}</dt>
          <dd>
            <ScopePicker
              project={m.project}
              projects={projects}
              labels={labels}
              onPick={(p) => onChange({ ...m, project: p })}
            />
          </dd>
        </div>
        <div>
          <dt>{labels.learned}</dt>
          <dd>
            <Icon icon={sourceIcon[s.kind]} size={14} />
            <span dir="auto" title={sourceLong(s)}>
              {sourceLong(s)}
            </span>
            <span className={"ui-am-faint [color:var(--ui-shell-faint)]"}>
              · {agoLong(s.at, now)}
            </span>
          </dd>
        </div>
        {!m.review && (
          <div>
            <dt>{labels.used}</dt>
            <dd>
              <span>{uses ? timesOf(uses) : labels.notUsed}</span>
              {uses > 0 && m.usedAt && (
                <span className={"ui-am-faint [color:var(--ui-shell-faint)]"}>
                  · last {agoLong(m.usedAt, now)}
                </span>
              )}
            </dd>
          </div>
        )}
      </dl>

      {(s.quote || s.question || s.file) && (
        <section className={"ui-am-section flex flex-col gap-2"} aria-label={labels.cameFrom}>
          <h3 className={"ui-am-label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            {labels.cameFrom}
          </h3>
          <figure className={"ui-am-quote grid gap-1.5"}>
            {s.question && (
              <p className={"ui-am-quote__q m-0 text-[12px] leading-4"} dir="auto">
                {s.question}
              </p>
            )}
            {s.quote && (
              <blockquote
                className={"ui-am-quote__text m-0 pl-2.5 text-[13px] leading-5 wrap-anywhere"}
                dir="auto"
              >
                {s.quote}
              </blockquote>
            )}
            <figcaption
              className={"ui-am-quote__foot flex items-center gap-1.5 min-w-0 min-h-7 text-[12px]"}
            >
              <Icon icon={sourceIcon[s.kind]} size={13} />
              <span dir="auto">
                {s.kind === "file"
                  ? (s.file ?? "File")
                  : s.kind === "decision"
                    ? "You, in the Inbox"
                    : s.kind === "told"
                      ? "You, to the agent"
                      : "You, in the Thread"}
              </span>
              <span className={"ui-am-faint [color:var(--ui-shell-faint)]"}>
                · {agoLong(s.at, now)}
              </span>
              {s.kind !== "told" && (
                <button
                  type="button"
                  className={
                    "ui-am-link inline-flex flex-none items-center gap-1 h-6 ml-auto mr-[-4px] text-[12px]"
                  }
                  onClick={onOpenSource}
                >
                  <span>{labels.open}</span>
                  <Icon icon={ArrowRight01Icon} size={12} />
                </button>
              )}
            </figcaption>
          </figure>
        </section>
      )}

      {!m.review && (
        <section className={"ui-am-section flex flex-col gap-2"} aria-label={labels.usedIn}>
          <h3 className={"ui-am-label flex gap-1.5 m-0 text-[12px] font-medium leading-4"}>
            {labels.usedIn}{" "}
            {usedIn.length > 0 && (
              <span className={"ui-am-num tabular-nums ui-am-faint [color:var(--ui-shell-faint)]"}>
                {usedIn.length}
              </span>
            )}
          </h3>
          {usedIn.length ? (
            <ul className={"ui-am-uses grid list-none"}>
              {usedIn.map((u) => (
                <li key={u.task + u.at}>
                  <span
                    className={"ui-am-uses__mark grid flex-none place-items-center w-4"}
                    aria-hidden="true"
                  >
                    <Icon icon={CheckListIcon} size={13} />
                  </span>
                  <span className={"ui-am-uses__text grid min-w-0"}>
                    <span
                      className={
                        "ui-am-uses__task overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis"
                      }
                      dir="auto"
                      title={u.task}
                    >
                      {u.task}
                    </span>
                    <span
                      className={
                        "ui-am-uses__how overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis"
                      }
                      dir="auto"
                      title={u.how}
                    >
                      {u.how} · {agoLong(u.at, now)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p
              className={
                "ui-am-faint [color:var(--ui-shell-faint)] ui-am-panel__none m-0 text-[13px]"
              }
            >
              {labels.notUsed}
            </p>
          )}
        </section>
      )}

      <div className={"ui-am-panel__acts flex items-center justify-end gap-1.5"}>
        {m.review ? (
          <>
            <button
              type="button"
              className={
                "ui-am-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap cursor-pointer select-none [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease,_color_140ms_ease] ui-am-btn--quiet"
              }
              onClick={onForget}
            >
              {labels.dontKeep}
            </button>
            <button
              type="button"
              className={
                "ui-am-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap cursor-pointer select-none [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease,_color_140ms_ease] ui-am-btn--dark"
              }
              onClick={onKeep}
            >
              <Icon icon={Tick02Icon} size={14} />
              <span>{labels.keep}</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            className={
              "ui-am-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap cursor-pointer select-none [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease,_opacity_140ms_ease,_color_140ms_ease] ui-am-btn--quiet ui-am-btn--danger"
            }
            aria-keyshortcuts="Delete"
            onClick={onForget}
          >
            <Icon icon={Delete02Icon} size={14} />
            <span>{labels.forget}</span>
          </button>
        )}
      </div>
    </div>
  );
}

function UndoBar({ text, labels, onUndo }: { text: string; labels: Labels; onUndo: () => void }) {
  return (
    <div
      className={
        "ui-am-undo absolute bottom-4 left-[50%] z-5 flex items-center gap-2 h-9 text-[13px]"
      }
      role="group"
      aria-label={text}
    >
      <Icon icon={Tick02Icon} size={14} />
      <span className={"ui-am-undo__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"}>
        {text}
      </span>
      <button
        type="button"
        className={"ui-am-undo__btn flex-none h-7 font-medium text-inherit"}
        onClick={onUndo}
      >
        {labels.undo}
      </button>
    </div>
  );
}
