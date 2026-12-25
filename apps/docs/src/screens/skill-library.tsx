"use client";

import { useWindowKeyDown, useAnnouncement } from "./internal/accessibility";
import { agoLong } from "./internal/format";
import "./skill-library.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Switch as UiSwitch } from "@voidmix/ui/components/switch";
import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import AiMagicIcon from "@hugeicons/core-free-icons/AiMagicIcon";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import ArrowLeft01Icon from "@hugeicons/core-free-icons/ArrowLeft01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import Brain02Icon from "@hugeicons/core-free-icons/Brain02Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import ChartBarLineIcon from "@hugeicons/core-free-icons/ChartBarLineIcon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import CodeIcon from "@hugeicons/core-free-icons/CodeIcon";
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon";
import Download04Icon from "@hugeicons/core-free-icons/Download04Icon";
import GitPullRequestIcon from "@hugeicons/core-free-icons/GitPullRequestIcon";
import GlobalSearchIcon from "@hugeicons/core-free-icons/GlobalSearchIcon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import Invoice01Icon from "@hugeicons/core-free-icons/Invoice01Icon";
import LanguageSkillIcon from "@hugeicons/core-free-icons/LanguageSkillIcon";
import Message01Icon from "@hugeicons/core-free-icons/Message01Icon";
import Mic01Icon from "@hugeicons/core-free-icons/Mic01Icon";
import News01Icon from "@hugeicons/core-free-icons/News01Icon";
import Note01Icon from "@hugeicons/core-free-icons/Note01Icon";
import Pdf01Icon from "@hugeicons/core-free-icons/Pdf01Icon";
import Presentation01Icon from "@hugeicons/core-free-icons/Presentation01Icon";
import QuillWrite01Icon from "@hugeicons/core-free-icons/QuillWrite01Icon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Shield01Icon from "@hugeicons/core-free-icons/Shield01Icon";
import Store01Icon from "@hugeicons/core-free-icons/Store01Icon";
import Upload01Icon from "@hugeicons/core-free-icons/Upload01Icon";
import Table01Icon from "@hugeicons/core-free-icons/Table01Icon";
import Task01Icon from "@hugeicons/core-free-icons/Task01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import type { IconSvgElement } from "@hugeicons/react";
import {
  WorkspaceShellScreen,
  EmptyState,
  Icon,
  rove,
  useWorkArea,
  type WorkspaceShellScreenProps,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";
import { WAVE } from "../../../../packages/ui/src/internal/pixel-pattern";
import { isTyping } from "./internal/is-typing";

export type Skill = {
  id: string;
  name: string;

  description: string;

  category: string;
  icon?: IconSvgElement;

  tone?: string;

  source: "builtin" | "yours" | "community";
  author?: string;
  version?: string;
  installed?: boolean;

  enabled?: boolean;

  uses?: number;

  installs?: number;

  triggers?: string[];

  steps?: string[];

  needs?: string[];

  usedIn?: { task: string; at: number }[];

  daily?: number[];
};

const minutesAgo = (m: number) => Date.now() - m * 60_000;
const H = 60;
const D = 24 * 60;

const nav: ShellNavItem[] = [
  { label: "Thread", icon: Message01Icon },
  { label: "Inbox", icon: InboxIcon, count: 5 },
  { label: "Tasks", icon: CheckListIcon },
  { label: "Memory", icon: Brain02Icon },
  { label: "Skills", icon: AiMagicIcon },
];
const groups: ShellGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Schedules", icon: Calendar03Icon },
      { label: "Activity", icon: Task01Icon },
      { label: "Usage", icon: Analytics01Icon },
      { label: "Permissions", icon: Shield01Icon },
      { label: "Settings", icon: Settings01Icon },
    ],
  },
];

export const sampleSkills: Skill[] = [
  {
    id: "voice",
    name: "Brand voice",
    description: "Writes in Fieldwork's tone – short, warm, no jargon",
    category: "Writing",
    icon: QuillWrite01Icon,
    tone: "pink",
    source: "yours",
    version: "1.4",
    installed: true,
    enabled: true,
    uses: 46,
    triggers: ["Write this in our voice", "Draft an email to a client", "Make this sound like us"],
    steps: [
      "Reads the brand guide in Drive",
      "Rewrites in short sentences, active voice",
      "Swaps jargon for plain words",
      "Checks British spelling",
    ],
    needs: ["Read files in Google Drive"],
    usedIn: [
      { task: "Weekly update", at: minutesAgo(40) },
      { task: "Onboarding emails", at: minutesAgo(3 * H) },
    ],
  },
  {
    id: "weekly",
    name: "Weekly report",
    description: "Turns a week of work into a one-page update",
    category: "Writing",
    icon: News01Icon,
    tone: "orange",
    source: "builtin",
    installed: true,
    enabled: true,
    uses: 4,
    triggers: ["What happened this week?", "Draft the weekly update"],
    steps: [
      "Collects merged work and closed tasks",
      "Groups it by project",
      "Puts what needs an answer first",
    ],
    needs: ["Read GitHub", "Read Slack channels"],
    usedIn: [{ task: "Weekly update", at: minutesAgo(2 * D) }],
  },
  {
    id: "notes",
    name: "Meeting notes",
    description: "Notes and next steps from a call recording",
    category: "Writing",
    icon: Mic01Icon,
    tone: "teal",
    source: "builtin",
    installed: true,
    enabled: false,
    uses: 0,
    triggers: ["Summarise the call", "What did we agree?"],
    steps: [
      "Transcribes the recording",
      "Pulls out decisions and owners",
      "Posts the notes in the project channel",
    ],
    needs: ["Read Calendar", "Post in project channels"],
  },
  {
    id: "research",
    name: "Deep research",
    description: "Reads widely, checks sources, writes a cited brief",
    category: "Research",
    icon: GlobalSearchIcon,
    tone: "blue",
    source: "builtin",
    installed: true,
    enabled: true,
    uses: 12,
    triggers: ["Find out everything about …", "Compare these companies"],
    steps: [
      "Plans the questions",
      "Searches and reads 20–60 sources",
      "Checks every claim against two",
      "Writes a brief with citations",
    ],
    needs: ["Browse the web"],
    usedIn: [{ task: "Competitor scan", at: minutesAgo(D + 2 * H) }],
  },
  {
    id: "scan",
    name: "Competitor watch",
    description: "Spots price, product and campaign changes on rivals' sites",
    category: "Research",
    icon: Search01Icon,
    tone: "purple",
    source: "community",
    author: "lena",
    version: "2.1",
    installs: 2840,
    installed: true,
    enabled: true,
    uses: 6,
    triggers: ["What changed at our competitors?", "Check rivals' prices"],
    steps: [
      "Opens each rival's pricing and product pages",
      "Compares them with last week",
      "Lists what changed, newest first",
    ],
    needs: ["Browse the web"],
    usedIn: [{ task: "Competitor scan", at: minutesAgo(D + 2 * H) }],
  },
  {
    id: "review",
    name: "Code review",
    description: "Reviews a pull request for bugs, tests and naming",
    category: "Engineering",
    icon: GitPullRequestIcon,
    tone: "green",
    source: "builtin",
    installed: true,
    enabled: true,
    uses: 23,
    triggers: ["Review this PR", "Is this safe to merge?"],
    steps: [
      "Reads the diff and the files around it",
      "Runs the tests",
      "Comments on bugs first, style last",
    ],
    needs: ["Read code", "Open pull requests"],
    usedIn: [
      { task: "Billing webhooks", at: minutesAgo(95) },
      { task: "API migration", at: minutesAgo(2 * D) },
    ],
  },
  {
    id: "release",
    name: "Release notes",
    description: "Writes release notes people outside engineering can read",
    category: "Engineering",
    icon: CodeIcon,
    tone: "amber",
    source: "yours",
    version: "0.9",
    installed: true,
    enabled: true,
    uses: 2,
    triggers: ["Write the release notes", "What's new in this version?"],
    steps: [
      "Reads merged pull requests since the last tag",
      "Leaves out the internal ones",
      "Writes it for customers, in our voice",
    ],
    needs: ["Read code"],
    usedIn: [{ task: "API migration", at: minutesAgo(4 * D) }],
  },
  {
    id: "sheets",
    name: "Spreadsheet analysis",
    description: "Cleans a sheet, finds the trend and says it in a sentence",
    category: "Data",
    icon: Table01Icon,
    tone: "green",
    source: "builtin",
    installed: true,
    enabled: true,
    uses: 9,
    triggers: ["What does this sheet say?", "Clean up this export"],
    steps: [
      "Fixes headers, dates and duplicates",
      "Looks for the trend and the outliers",
      "Answers in one sentence, then the table",
    ],
    needs: ["Read files in Google Drive"],
    usedIn: [{ task: "Client dashboard", at: minutesAgo(5 * H) }],
  },
  {
    id: "charts",
    name: "Chart maker",
    description: "Picks the right chart for the numbers and draws it",
    category: "Data",
    icon: ChartBarLineIcon,
    tone: "blue",
    source: "community",
    author: "mika",
    version: "1.2",
    installs: 5120,
    installed: true,
    enabled: true,
    uses: 14,
    triggers: ["Make a chart of this", "Show it as a graph"],
    steps: [
      "Reads the numbers and what they compare",
      "Picks bar, line or table",
      "Draws it in the brand colors",
    ],
    usedIn: [{ task: "Client dashboard", at: minutesAgo(5 * H + 10) }],
  },

  {
    id: "pdf",
    name: "PDF forms",
    description: "Reads and fills in PDF forms from your documents",
    category: "Documents",
    icon: Pdf01Icon,
    tone: "orange",
    source: "community",
    author: "sam",
    installs: 8410,
    triggers: ["Fill in this form", "What does this PDF ask for?"],
    steps: [
      "Finds the fields in the PDF",
      "Fills them from your documents",
      "Asks you about anything it can't find",
    ],
    needs: ["Read files in Google Drive"],
  },
  {
    id: "translate",
    name: "Translate & localize",
    description: "Translates and adapts copy for each market",
    category: "Writing",
    icon: LanguageSkillIcon,
    tone: "teal",
    source: "builtin",
    installs: 12900,
    triggers: ["Translate this to German", "Localize the pricing page"],
    steps: [
      "Translates the meaning, not the words",
      "Adapts currency, dates and examples",
      "Keeps your brand voice",
    ],
  },
  {
    id: "deck",
    name: "Slide deck",
    description: "Turns a brief into a short, clean deck",
    category: "Documents",
    icon: Presentation01Icon,
    tone: "purple",
    source: "builtin",
    installs: 10300,
    triggers: ["Make slides for this", "Turn this into a deck"],
    steps: ["Outlines the story in 5–8 slides", "One idea per slide", "Charts from your data"],
    needs: ["Create documents"],
  },
  {
    id: "invoices",
    name: "Invoice extraction",
    description: "Pulls amounts, dates and vendors out of invoices",
    category: "Data",
    icon: Invoice01Icon,
    tone: "amber",
    source: "community",
    author: "jo",
    installs: 3360,
    triggers: ["Read these invoices", "What did we pay in October?"],
    steps: [
      "Reads each invoice, scanned or not",
      "Pulls vendor, amount, date and tax",
      "Adds them to a sheet",
    ],
    needs: ["Read email", "Read files in Google Drive"],
  },
  {
    id: "interviews",
    name: "Interview synthesis",
    description: "Finds the patterns across customer interviews",
    category: "Research",
    icon: UserMultiple02Icon,
    tone: "pink",
    source: "community",
    author: "nora",
    installs: 1980,
    triggers: ["What did customers say?", "Find the themes in these calls"],
    steps: [
      "Reads every transcript",
      "Groups quotes by theme",
      "Ranks themes by how often they come up",
    ],
  },
  {
    id: "minutes",
    name: "Notes to tasks",
    description: "Turns any notes into tasks with owners and dates",
    category: "Writing",
    icon: Note01Icon,
    tone: "blue",
    source: "builtin",
    installs: 7600,
    triggers: ["Make tasks from these notes"],
    steps: [
      "Finds the actions in the notes",
      "Guesses owner and date, and asks when unsure",
      "Adds them to Tasks",
    ],
  },
];

const defaultLabels = {
  skills: "Skills",
  installed: "Installed",
  discover: "Discover",
  search: "Search skills",
  newSkill: "New skill",
  install: "Install",
  installing: "Installing",
  done: "Installed",
  remove: "Remove",
  on: "On",
  off: "Off",
  turnOn: "Turn on",
  turnOff: "Turn off",
  builtin: "Built-in",
  yours: "Yours",
  community: "Community",
  thisWeek: "this week",
  runsWhen: "Steps in when you say",
  steps: "What it does",
  needs: "What it needs",
  usedIn: "Ran lately",
  notUsed: "Not used yet",
  permissions: "Permissions",
  noSkill: "Nothing open",
  noSkillText: "Pick a skill to see what it does and when it steps in.",
  noMatch: "No skill matches",
  noMatchText: "Try other words or another category.",
  emptyInstalled: "No skills yet",
  emptyInstalledText: "Describe what your agent should do, write it yourself or upload a SKILL.md.",
  emptyDiscover: "You have them all",
  emptyDiscoverText: "Every skill there is is already installed.",
  clear: "Clear search",
  all: "All",
  runs: "Runs",
  twoWeeksAgo: "2 weeks ago",
  today: "Today",
  categories: "Categories",
  discoverText: "Skills others use – add one and your agent can do it right away",
};
export type SkillLabels = Partial<typeof defaultLabels>;
type Labels = typeof defaultLabels;
const NO_LABELS: SkillLabels = {};

const TONES: Record<string, string> = {
  purple: "var(--agk-c-purple)",
  orange: "var(--agk-c-orange)",
  teal: "var(--agk-c-teal)",
  blue: "var(--agk-c-blue)",
  amber: "var(--agk-c-amber)",
  pink: "var(--agk-c-pink)",
  green: "var(--agk-c-green)",
};
const toneOf = (t?: string) => (t ? (TONES[t] ?? t) : TONES.blue);
const number0 = new Intl.NumberFormat("en");
const compact = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const sourceText = (s: Skill, l: Labels) =>
  s.source === "builtin"
    ? l.builtin
    : s.source === "yours"
      ? l.yours
      : s.author
        ? `@${s.author}`
        : l.community;

const INSTALL_MS = 1400;

export type SkillLibraryScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  skills?: Skill[];

  defaultSelected?: string | null;

  onInstall?: (id: string) => void | Promise<unknown>;
  onRemove?: (id: string) => void;

  onToggle?: (id: string, enabled: boolean) => void;

  onCreate?: (skill: Skill) => void;
  onSelect?: (id: string) => void;
  labels?: SkillLabels;
};

export function SkillLibraryScreen({
  workspace = "Fieldwork",
  skills: list = sampleSkills,
  defaultSelected = "voice",
  onInstall,
  onRemove,
  onToggle,
  onCreate,
  onSelect,
  labels: labelProp = NO_LABELS,
  onNavigate,
  ...props
}: SkillLibraryScreenProps) {
  const labels = useMemo(() => ({ ...defaultLabels, ...labelProp }), [labelProp]);
  const [items, setItems] = useState(list);
  useEffect(() => setItems(list), [list]);
  const [cat, setCat] = useState("all");
  const [creating, setCreating] = useState(false);
  const newBtn = useRef<HTMLButtonElement>(null);
  const discoverRef = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(defaultSelected);
  const [installing, setInstalling] = useState<string[]>([]);
  const [fresh, setFresh] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const [said, announce] = useAnnouncement();
  const root = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!fresh) return;
    const t = window.setTimeout(() => setFresh(null), 1200);
    return () => window.clearTimeout(t);
  }, [fresh]);

  const q = query.trim().toLowerCase();
  const matches = (s: Skill) =>
    !q || `${s.name} ${s.description} ${s.category} ${s.author ?? ""}`.toLowerCase().includes(q);
  const cats = ["all", ...new Set(items.map((s) => s.category))];
  const visible = (s: Skill) => matches(s) && (cat === "all" || s.category === cat);

  const mine = items.filter((s) => s.installed && !installing.includes(s.id) && visible(s));
  const more = items.filter((s) => (!s.installed || installing.includes(s.id)) && visible(s));
  const skill = items.find((s) => s.id === selected) ?? null;

  const toggle = (id: string, enabled: boolean) => {
    const s = items.find((x) => x.id === id);
    if (!s) return;
    setItems((l) => l.map((x) => (x.id === id ? { ...x, enabled } : x)));
    announce(`${s.name}: ${enabled ? labels.on : labels.off}`);
    onToggle?.(id, enabled);
  };
  const install = async (id: string) => {
    const s = items.find((x) => x.id === id);
    if (!s || s.installed || installing.includes(id)) return;
    setInstalling((l) => [...l, id]);
    announce(`${labels.installing} ${s.name}`);
    const wait = new Promise((r) => window.setTimeout(r, INSTALL_MS));
    await Promise.all([wait, Promise.resolve(onInstall?.(id))]);

    setItems((l) =>
      l.map((x) => (x.id === id ? { ...x, installed: true, enabled: true, uses: 0 } : x)),
    );
    announce(`${s.name}: ${labels.done}`);
    window.setTimeout(() => {
      setInstalling((l) => l.filter((x) => x !== id));
      setFresh(id);
    }, 800);
  };
  const remove = (id: string) => {
    const s = items.find((x) => x.id === id);
    if (!s) return;
    setItems((l) => l.map((x) => (x.id === id ? { ...x, installed: false, enabled: false } : x)));
    announce(`${s.name}: removed`);
    onRemove?.(id);
  };

  const ws = useWorkArea({
    tabs: [
      {
        id: "skill",
        title: skill ? skill.name : labels.skills,
        icon: skill?.icon ?? AiMagicIcon,
        content: skill ? (
          <SkillPanel
            key={skill.id}
            skill={skill}
            installing={installing.includes(skill.id) && !skill.installed}
            now={now}
            labels={labels}
            onToggle={(on) => toggle(skill.id, on)}
            onInstall={() => install(skill.id)}
            onRemove={() => remove(skill.id)}
            onPermissions={() => onNavigate?.("Permissions")}
          />
        ) : (
          <div
            className={
              "ui-agk-panel flex flex-col gap-7 [padding:8px_8px_24px] ui-agk-panel--empty"
            }
          >
            <EmptyState bare title={labels.noSkill} text={labels.noSkillText} />
          </div>
        ),
      },
    ],
    defaultTabs: ["skill"],
    newTab: false,
  });
  const create = (skill: Skill) => {
    setItems((l) => [...l.filter((x) => x.id !== skill.id), skill]);
    setCreating(false);
    setCat("all");
    setQuery("");
    setFresh(skill.id);
    setSelected(skill.id);
    ws.show("skill");
    announce(`${skill.name}: ${labels.done}`);
    onCreate?.(skill);
  };
  const browse = () => {
    setCreating(false);
    setCat("all");
    setQuery("");
    window.setTimeout(() => {
      const sec = discoverRef.current;
      sec?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
      sec?.querySelector<HTMLElement>("[data-skill]")?.focus({ preventScroll: true });
    }, 30);
  };
  const open = (id: string) => {
    setSelected(id);
    ws.show("skill");
    onSelect?.(id);
  };

  const targets = () => [...(listRef.current?.querySelectorAll<HTMLElement>("[data-skill]") ?? [])];
  const step = (dir: number) => {
    const l = targets();
    if (!l.length) return;
    const i = l.indexOf(getActiveElement() as HTMLElement);
    (i < 0
      ? (l.find((r) => r.dataset.skill === selected) ?? l[0])
      : l[Math.min(l.length - 1, Math.max(0, i + dir))]
    )?.focus();
  };
  const onKey = (e: globalThis.KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const t = getActiveElement();
    if (t && t !== document.body && !root.current?.contains(t)) return;
    if (isTyping(t) || document.querySelector(".ui-agk-modal")) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === "/") {
      e.preventDefault();
      return searchRef.current?.focus();
    }
    if (k === "j" || k === "k") {
      e.preventDefault();
      step(k === "j" ? 1 : -1);
    }
  };
  useWindowKeyDown(onKey);
  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).dataset.skill === undefined) return;
    if (
      e.key === "ArrowDown" ||
      e.key === "ArrowRight" ||
      e.key === "ArrowUp" ||
      e.key === "ArrowLeft"
    ) {
      e.preventDefault();
      step(e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1);
    }
  };

  return (
    <WorkspaceShellScreen
      active="Skills"
      nav={nav}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Pro · Personal"
      sideCards={false}
      workArea={ws}
      panelTitle="Skill"
      panelWidth={{ default: 380, min: 300, max: 520 }}
      onNavigate={onNavigate}
      {...props}
    >
      <div ref={root} className={"ui-agk relative flex flex-col h-full min-h-0 overflow-hidden"}>
        <header className={"ui-agk-head flex flex-none items-center gap-3"}>
          <h1 className={"ui-agk-title flex-none m-0 text-[13px] font-medium leading-5"}>
            {labels.skills}
          </h1>
          <label
            className={
              "ui-agk-search flex items-center gap-1.5 min-w-0 h-7 ml-auto rounded-[6px] cursor-text"
            }
          >
            <Icon icon={Search01Icon} size={14} />
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder={labels.search}
              aria-label={labels.search}
              aria-keyshortcuts="/"
              aria-controls="ui-agk-list"
              dir="auto"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  if (query) setQuery("");
                  else e.currentTarget.blur();
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  targets()[0]?.focus();
                }
              }}
            />
          </label>
          <button
            ref={newBtn}
            type="button"
            className={
              "ui-agk-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 rounded-[6px] [background:var(--ui-shell-card)] [box-shadow:var(--agk-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_color_140ms_ease] ui-agk-head__new"
            }
            aria-label={labels.newSkill}
            aria-haspopup="dialog"
            onClick={() => setCreating(true)}
          >
            <Icon icon={Add01Icon} size={14} />
            <span>{labels.newSkill}</span>
          </button>
        </header>

        <div className={"ui-agk-scroll flex-1 min-h-0 overflow-y-auto"}>
          <div
            ref={listRef}
            id="ui-agk-list"
            className={"ui-agk-body grid gap-7 box-border w-full max-w-[752px]"}
            onKeyDown={onListKey}
          >
            {cats.length > 2 && (
              <div
                className={
                  "ui-agk-chips flex gap-1 [margin:-4px_-16px_-14px] py-1 px-4 overflow-x-auto [scrollbar-width:none]"
                }
                role="tablist"
                aria-label={labels.categories}
                onKeyDown={(e) => rove(e, cats, cat, setCat)}
              >
                {cats.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="tab"
                    aria-selected={cat === c}
                    tabIndex={cat === c ? 0 : -1}
                    onClick={() => setCat(c)}
                  >
                    {c === "all" ? labels.all : c}
                  </button>
                ))}
              </div>
            )}
            {mine.length === 0 && more.length === 0 ? (
              <div className={"ui-agk-center grid min-h-[320px] place-items-center"}>
                <EmptyState
                  bare
                  icon={q ? Search01Icon : AiMagicIcon}
                  title={q ? labels.noMatch : labels.emptyInstalled}
                  text={q ? labels.noMatchText : labels.emptyInstalledText}
                  action={
                    q ? (
                      <button
                        type="button"
                        className={
                          "ui-agk-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 rounded-[6px] [background:var(--ui-shell-card)] [box-shadow:var(--agk-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_color_140ms_ease]"
                        }
                        onClick={() => setQuery("")}
                      >
                        {labels.clear}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={
                          "ui-agk-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 rounded-[6px] [background:var(--ui-shell-card)] [box-shadow:var(--agk-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_color_140ms_ease]"
                        }
                        onClick={() => setCreating(true)}
                      >
                        <Icon icon={Add01Icon} size={14} />
                        <span>{labels.newSkill}</span>
                      </button>
                    )
                  }
                />
              </div>
            ) : (
              <>
                <section
                  className={"ui-agk-sect grid [grid-template-columns:minmax(0,_1fr)]"}
                  aria-label={labels.installed}
                >
                  <h2
                    className={
                      "ui-agk-shead flex items-center gap-2 text-[13px] font-medium leading-5"
                    }
                  >
                    {labels.installed}
                    <span
                      key={mine.length}
                      className={
                        "ui-agk-shead__n inline-block text-[12px] font-normal [color:var(--ui-shell-faint)] [animation:ui-agk-tick_420ms_var(--agk-out)] ui-agk-num tabular-nums"
                      }
                    >
                      {mine.length}
                    </span>
                  </h2>
                  {mine.length ? (
                    <ul className={"ui-agk-tiles grid gap-2.5 m-0 p-0 list-none"}>
                      {mine.map((s) => (
                        <SkillTile
                          key={s.id}
                          skill={s}
                          labels={labels}
                          selected={s.id === selected}
                          fresh={s.id === fresh}
                          onOpen={() => open(s.id)}
                          onToggle={(on) => toggle(s.id, on)}
                        />
                      ))}
                    </ul>
                  ) : (
                    <p className={"ui-agk-note m-0 text-[13px]"}>
                      {q ? labels.noMatch : labels.emptyInstalledText}
                    </p>
                  )}
                </section>
                {more.length > 0 && (
                  <section
                    ref={discoverRef}
                    className={
                      "ui-agk-sect grid [grid-template-columns:minmax(0,_1fr)] ui-agk-sect--discover"
                    }
                    aria-label={labels.discover}
                  >
                    <h2
                      className={
                        "ui-agk-shead flex items-center gap-2 text-[13px] font-medium leading-5"
                      }
                    >
                      {labels.discover}
                      <span
                        className={
                          "ui-agk-shead__n inline-block text-[12px] font-normal [color:var(--ui-shell-faint)] [animation:ui-agk-tick_420ms_var(--agk-out)] ui-agk-num tabular-nums"
                        }
                      >
                        {more.filter((s) => !s.installed).length}
                      </span>
                    </h2>
                    <p className={"ui-agk-shead__text text-[12.5px] leading-[18px]"}>
                      {labels.discoverText}
                    </p>
                    <ul className={"ui-agk-tiles grid gap-2.5 m-0 p-0 list-none"}>
                      {more.map((s) => (
                        <SkillCard
                          key={s.id}
                          skill={s}
                          labels={labels}
                          selected={s.id === selected}
                          state={
                            s.installed ? "done" : installing.includes(s.id) ? "installing" : "idle"
                          }
                          onOpen={() => open(s.id)}
                          onInstall={() => install(s.id)}
                        />
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
        {creating &&
          root.current?.closest(".ui-as-app") &&
          createPortal(
            <NewSkillDialog
              categories={cats.filter((c) => c !== "all")}
              taken={items.map((x) => x.id)}
              onCreate={create}
              onBrowse={browse}
              onClose={() => {
                setCreating(false);
                newBtn.current?.focus();
              }}
            />,
            root.current.closest(".ui-as-app") as Element,
          )}
        <p
          className={
            "ui-agk-sr absolute w-px h-px m-[-1px] overflow-hidden [clip-path:inset(50%)] whitespace-nowrap"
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

function SkillMark({ skill, size = 24 }: { skill: Skill; size?: number }) {
  return (
    <span
      className={"ui-agk-mark grid flex-none place-items-center rounded-[7px]"}
      style={{
        ["--agk-tone" as string]: toneOf(skill.tone),
        width: size,
        height: size,
      }}
      aria-hidden="true"
    >
      <Icon icon={skill.icon ?? AiMagicIcon} size={Math.round(size * 0.58)} />
    </span>
  );
}

function dailyOf(s: Skill) {
  if (s.daily?.length) return s.daily.slice(-14);
  const u = s.uses ?? 0;
  let seed = [...s.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  return Array.from({ length: 14 }, (_, i) =>
    u ? Math.max(0, Math.round((u / 7) * (i < 7 ? 0.7 : 1) * (0.35 + rnd() * 1.3))) : 0,
  );
}

function Runs({ skill, labels }: { skill: Skill; labels: Labels }) {
  const values = dailyOf(skill);

  const raw = Math.max(1, ...values) / 2;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * pow).find((x) => x >= raw) ?? raw);
  const top = step * 2;
  const total = values.slice(-7).reduce((a, v) => a + v, 0);
  const off = skill.enabled === false;

  if (!values.some(Boolean)) return null;
  return (
    <section className={"ui-agk-section grid gap-2.5"} aria-label={labels.runs}>
      <h3
        className={
          "ui-agk-label m-0 text-[12px] font-medium leading-4 [color:var(--ui-shell-muted)] ui-agk-runs__head flex items-baseline justify-between gap-2"
        }
      >
        {labels.runs}
        <span
          className={"ui-agk-faint [color:var(--ui-shell-faint)] ui-agk-num tabular-nums"}
        >{`${number0.format(skill.uses || total)}× ${labels.thisWeek}`}</span>
      </h3>
      <div
        className={"ui-agk-chart grid gap-x-2.5 gap-y-1.5 mt-2"}
        style={{ ["--agk-tone" as string]: toneOf(skill.tone) }}
        data-off={off || undefined}
        aria-hidden="true"
      >
        <div
          className={
            "ui-agk-chart__y flex flex-col justify-between h-[84px] [margin:-6px_0] text-[11px] leading-3 [color:var(--ui-shell-faint)] text-right ui-agk-num tabular-nums"
          }
        >
          {[top, step, 0].map((v) => (
            <span key={v}>{number0.format(v)}</span>
          ))}
        </div>
        <div className={"ui-agk-chart__plot relative h-[72px]"}>
          <i />
          <i />
          <i />
          <div className={"ui-agk-runs absolute inset-0 flex items-end justify-between"}>
            {values.map((v, i) => (
              <span
                key={i}
                data-now={i >= values.length - 7 || undefined}
                style={{
                  height: v ? `${Math.max(4, (v / top) * 100)}%` : "2px",
                  animationDelay: `${i * 24}ms`,
                }}
              />
            ))}
          </div>
        </div>
        <span />
        <div className={"ui-agk-runs__axis flex justify-between text-[11px]"}>
          <span>{labels.twoWeeksAgo}</span>
          <span>{labels.today}</span>
        </div>
      </div>
    </section>
  );
}

function SkillTile({
  skill: s,
  labels,
  selected,
  fresh,
  onOpen,
  onToggle,
}: {
  skill: Skill;
  labels: Labels;
  selected: boolean;
  fresh: boolean;
  onOpen: () => void;
  onToggle: (on: boolean) => void;
}) {
  const on = s.enabled !== false;
  const ref = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (fresh)
      ref.current?.scrollIntoView({
        block: "nearest",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
  }, [fresh]);
  return (
    <li
      ref={ref}
      className={"ui-agk-card relative flex min-w-0 rounded-[10px]"}
      data-selected={selected || undefined}
      data-off={!on || undefined}
      data-fresh={fresh || undefined}
    >
      <button
        type="button"
        className={"ui-agk-card__main grid flex-1 gap-1.5 min-w-0 rounded-[10px] text-left"}
        data-skill={s.id}
        aria-current={selected || undefined}
        aria-label={`${s.name}: ${s.description}. ${sourceText(s, labels)}${s.uses ? `, ${s.uses}× ${labels.thisWeek}` : ""}${on ? "" : `, ${labels.off}`}`}
        onClick={onOpen}
      >
        <span className={"ui-agk-card__top flex items-center gap-2 min-w-0 h-6 pr-9"}>
          <SkillMark skill={s} size={20} />
          <span
            className={
              "ui-agk-card__name overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={s.name}
          >
            {s.name}
          </span>
        </span>
        <span className={"ui-agk-card__desc min-h-9 text-[12.5px] leading-[18px]"} dir="auto">
          {s.description}
        </span>
        <span className={"ui-agk-card__foot flex items-center gap-2 min-w-0 mt-1"}>
          <span
            className={
              "ui-agk-chip max-w-full overflow-hidden rounded-[5px] text-[11.5px] leading-[18px] whitespace-nowrap text-ellipsis"
            }
            dir="auto"
          >
            {sourceText(s, labels)}
          </span>
        </span>
      </button>
      <span className={"ui-agk-card__corner absolute top-3 right-3 flex items-center h-6"}>
        <Switch
          on={on}
          label={`${s.name}: ${on ? labels.turnOff : labels.turnOn}`}
          onChange={onToggle}
        />
      </span>
    </li>
  );
}

export function Switch({
  on,
  label,
  onChange,
}: {
  on: boolean;
  label: string;
  onChange: (on: boolean) => void;
}) {
  return (
    <UiSwitch
      size="sm"
      checked={on}
      aria-label={label}
      className="flex-none"
      onChange={(event) => onChange(event.target.checked)}
    />
  );
}

function SkillCard({
  skill: s,
  labels,
  selected,
  state,
  onOpen,
  onInstall,
}: {
  skill: Skill;
  labels: Labels;
  selected: boolean;
  state: "idle" | "installing" | "done";
  onOpen: () => void;
  onInstall: () => void;
}) {
  return (
    <li
      className={"ui-agk-card relative flex min-w-0 rounded-[10px]"}
      data-selected={selected || undefined}
      data-state={state}
    >
      <button
        type="button"
        className={"ui-agk-card__main grid flex-1 gap-1.5 min-w-0 rounded-[10px] text-left"}
        data-skill={s.id}
        aria-label={`${s.name}: ${s.description}. ${sourceText(s, labels)}`}
        onClick={onOpen}
      >
        <span className={"ui-agk-card__top flex items-center gap-2 min-w-0 h-6 pr-9"}>
          <SkillMark skill={s} size={20} />
          <span
            className={
              "ui-agk-card__name overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap text-ellipsis"
            }
            dir="auto"
            title={s.name}
          >
            {s.name}
          </span>
        </span>
        <span className={"ui-agk-card__desc min-h-9 text-[12.5px] leading-[18px]"} dir="auto">
          {s.description}
        </span>
        <span className={"ui-agk-card__foot flex items-center gap-2 min-w-0 mt-1"}>
          <span
            className={
              "ui-agk-chip max-w-full overflow-hidden rounded-[5px] text-[11.5px] leading-[18px] whitespace-nowrap text-ellipsis"
            }
            dir="auto"
          >
            {sourceText(s, labels)}
          </span>
          {s.installs ? (
            <span
              className={
                "ui-agk-card__count ml-auto text-[11.5px] [color:var(--ui-shell-faint)] whitespace-nowrap ui-agk-num tabular-nums"
              }
            >
              {compact.format(s.installs)} use it
            </span>
          ) : null}
        </span>
      </button>
      <span className={"ui-agk-card__corner absolute top-3 right-3 flex items-center h-6"}>
        <InstallButton state={state} labels={labels} name={s.name} onInstall={onInstall} small />
      </span>
    </li>
  );
}

export function InstallButton({
  state,
  labels,
  name,
  onInstall,
  wide,
  small,
}: {
  state: "idle" | "installing" | "done";
  labels: Labels;
  name: string;
  onInstall: () => void;
  wide?: boolean;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      className={
        "ui-agk-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 rounded-[6px] [background:var(--ui-shell-card)] [box-shadow:var(--agk-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_color_140ms_ease] ui-agk-install min-w-24"
      }
      data-state={state}
      data-wide={wide || undefined}
      data-small={small || undefined}
      aria-label={
        state === "idle"
          ? `${labels.install} ${name}`
          : state === "installing"
            ? `${labels.installing} ${name}`
            : `${name}: ${labels.done}`
      }
      aria-disabled={state !== "idle" || undefined}
      title={small && state === "idle" ? `${labels.install} ${name}` : undefined}
      onClick={() => state === "idle" && onInstall()}
    >
      <span
        className={"ui-agk-install__icon grid place-items-center w-3.5 h-3.5"}
        aria-hidden="true"
      >
        {state === "idle" ? (
          <Icon icon={small ? Add01Icon : Download04Icon} size={14} />
        ) : state === "installing" ? (
          <svg viewBox="0 0 16 16" width="14" height="14">
            <circle
              cx="8"
              cy="8"
              r="6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              opacity="0.2"
            />
            <circle
              className={"ui-agk-install__ring"}
              cx="8"
              cy="8"
              r="6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              pathLength="1"
              transform="rotate(-90 8 8)"
            />
          </svg>
        ) : (
          <Icon icon={Tick02Icon} size={14} />
        )}
      </span>
      <span
        key={state}
        className={
          small
            ? "ui-agk-sr absolute w-px h-px m-[-1px] overflow-hidden [clip-path:inset(50%)] whitespace-nowrap"
            : "ui-agk-install__text"
        }
      >
        {state === "idle"
          ? labels.install
          : state === "installing"
            ? labels.installing
            : labels.done}
      </span>
    </button>
  );
}

function AgentMark({ busy }: { busy?: boolean }) {
  const cells = [1, 0, 1, 1, 1, 1, 1, 0, 1];
  return (
    <span
      className={"ui-agk-agent grid flex-none gap-[1.5px] w-4 h-4"}
      data-busy={busy || undefined}
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}

type Draft = {
  name: string;
  description: string;
  instructions: string;
  category: string;
  from?: string;
};
type Step = "choose" | "describe" | "writing" | "write" | "upload";

const IDEAS = [
  "Summarise every sales call into the CRM",
  "Turn bug reports into issues with steps to reproduce",
  "Write LinkedIn posts in our voice",
];
const ICON_FOR: Record<string, IconSvgElement> = {
  Writing: QuillWrite01Icon,
  Research: GlobalSearchIcon,
  Engineering: CodeIcon,
  Data: Table01Icon,
  Documents: Note01Icon,
};
const TONE_FOR: Record<string, string> = {
  Writing: "pink",
  Research: "blue",
  Engineering: "green",
  Data: "teal",
  Documents: "orange",
};
const slug = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "skill";
const titleCase = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function nameFrom(words: string[]) {
  const stop = /^(in|into|for|with|to|from|on|at|by|every|each|and|that|so|our|my|the|a|an)$/i;

  const comma = words.findIndex((x) => /,$/.test(x));
  const what = (comma >= 0 && comma < words.length - 2 ? words.slice(comma + 1) : words).map((x) =>
    x.replace(/[,;:]$/, ""),
  );
  let w = what.length > 2 ? what.slice(1) : what;
  while (w.length > 1 && stop.test(w[0])) w = w.slice(1);
  const cut = w.findIndex((x, i) => i > 0 && stop.test(x));
  const name = (cut > 0 ? w.slice(0, cut) : w.slice(0, 4)).join(" ");
  return titleCase(name || words.slice(0, 4).join(" "));
}

function draftFrom(text: string, categories: string[]): Draft {
  const words = text
    .replace(/[.!?]+$/, "")
    .split(/\s+/)
    .filter(Boolean);
  const guess = /code|bug|pull request|deploy|issue/i.test(text)
    ? "Engineering"
    : /sheet|data|number|chart|crm/i.test(text)
      ? "Data"
      : /research|find|compare/i.test(text)
        ? "Research"
        : "Writing";
  return {
    name: nameFrom(words),
    description: titleCase(text.trim()),
    instructions: [
      "Reads what you share and finds what else it needs",
      `${titleCase(words.join(" "))}`,
      "Checks the result and asks you when something is unclear",
    ].join("\n"),
    category: categories.includes(guess) ? guess : (categories[0] ?? "Writing"),
  };
}

function draftFromFile(file: File, text: string, categories: string[]): Draft {
  const front = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  const field = (k: string) =>
    front &&
    new RegExp(`^${k}:\\s*(.+)$`, "m")
      .exec(front[1])?.[1]
      .trim()
      .replace(/^["']|["']$/g, "");
  const body = front ? text.slice(front[0].length) : text;
  const heading = /^#\s+(.+)$/m.exec(body)?.[1];
  const para = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p && !p.startsWith("#"));
  const base = file.name.replace(/\.(md|zip)$/i, "").replace(/[-_]+/g, " ");
  return {
    name: titleCase(
      field("name")?.replace(/[-_]+/g, " ") ||
        heading ||
        (base.toLowerCase() === "skill" ? "" : base),
    ),
    description: field("description") || para?.replace(/\s+/g, " ").slice(0, 200) || "",
    instructions: body.replace(/^#\s+.+$/m, "").trim(),
    category: categories[0] ?? "Writing",
    from: file.name,
  };
}

export function NewSkillDialog({
  categories,
  taken,
  onCreate,
  onBrowse,
  onClose,
}: {
  categories: string[];
  taken: string[];
  onCreate: (skill: Skill) => void;
  onBrowse: () => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<Step>("choose");
  const [idea, setIdea] = useState("");
  const [draft, setDraft] = useState<Draft>({
    name: "",
    description: "",
    instructions: "",
    category: categories[0] ?? "Writing",
  });
  const [over, setOver] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    box.current?.querySelector<HTMLElement>("[data-first]")?.focus();
  }, [step]);

  const set = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));
  const write = () => {
    if (!idea.trim()) return;
    setStep("writing");
    timer.current = window.setTimeout(() => {
      setDraft(draftFrom(idea, categories));
      setStep("write");
    }, 1600);
  };
  const read = async (file?: File | null) => {
    if (!file) return;
    const text = /\.md$/i.test(file.name) || file.type.startsWith("text") ? await file.text() : "";
    setDraft(draftFromFile(file, text, categories));
    setStep("write");
  };
  const ready = draft.name.trim() && draft.description.trim();
  const submit = () => {
    if (!ready) return;
    let id = slug(draft.name);
    for (let n = 2; taken.includes(id); n++) id = `${slug(draft.name)}-${n}`;
    const steps = draft.instructions
      .split("\n")
      .map((l) => l.replace(/^\s*([-*•]|\d+[.)])\s*/, "").trim())
      .filter((l) => l && !l.startsWith("#"))
      .slice(0, 8);
    onCreate({
      id,
      name: draft.name.trim(),
      description: draft.description.trim(),
      category: draft.category,
      icon: ICON_FOR[draft.category] ?? AiMagicIcon,
      tone: TONE_FOR[draft.category] ?? "pink",
      source: "yours",
      version: "1.0",
      installed: true,
      enabled: true,
      uses: 0,
      steps: steps.length ? steps : undefined,
    });
  };

  const back =
    step === "choose"
      ? null
      : () => setStep(step === "write" && draft.from === undefined && idea ? "describe" : "choose");
  const heads: Record<Step, [string, string]> = {
    choose: ["New skill", "Teach your agent something it can do again and again"],
    describe: ["Describe it", "Say what it should do – your agent writes the skill"],
    writing: ["Describe it", "Your agent is writing the skill"],
    write: [
      draft.from ? "Check the skill" : idea ? "Check the skill" : "Write it yourself",
      draft.from
        ? `From ${draft.from}`
        : idea
          ? "Your agent wrote it – change anything you like"
          : "Name it, say when to use it and what to do",
    ],
    upload: ["Upload a file", "A SKILL.md – or a .zip with its files"],
  };
  const options = [
    {
      key: "describe",
      title: "Describe it",
      text: "Say what it should do – your agent writes it",
      mark: <AgentMark />,
      go: () => setStep("describe"),
    },
    {
      key: "write",
      title: "Write it yourself",
      text: "Name, when to use it and the steps",
      icon: QuillWrite01Icon,
      go: () => (
        setIdea(""),
        setDraft({
          name: "",
          description: "",
          instructions: "",
          category: categories[0] ?? "Writing",
        }),
        setStep("write")
      ),
    },
    {
      key: "upload",
      title: "Upload a file",
      text: "A SKILL.md or a .zip with its files",
      icon: Upload01Icon,
      go: () => (setIdea(""), setStep("upload")),
    },
    {
      key: "browse",
      title: "Browse skills",
      text: "Skills others use, ready to add",
      icon: Store01Icon,
      go: onBrowse,
    },
  ];

  return (
    <div
      className={
        "ui-agk-modal absolute inset-0 z-70 flex items-center justify-center py-6 px-4 [background:rgba(0,_0,_0,_0.16)] [animation:ui-agk-fade_180ms_ease_both]"
      }
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={box}
        className={
          "ui-agk-modal__box flex flex-col w-full max-w-[480px] max-h-full overflow-auto rounded-[16px]"
        }
        role="dialog"
        aria-modal="true"
        aria-labelledby="ui-agk-new-title"
        aria-describedby="ui-agk-new-sub"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            return onClose();
          }
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            if (step === "describe") write();
            else if (step === "write") submit();
          }
          if (e.key !== "Tab") return;
          const list = [
            ...e.currentTarget.querySelectorAll<HTMLElement>(
              "button:not(:disabled), input, textarea, [tabindex]:not([tabindex='-1'])",
            ),
          ].filter((el) => el.offsetParent !== null);
          const first = list[0];
          const last = list[list.length - 1];
          if (e.shiftKey && getActiveElement() === first) (e.preventDefault(), last?.focus());
          else if (!e.shiftKey && getActiveElement() === last) (e.preventDefault(), first?.focus());
        }}
      >
        <header className={"ui-agk-modal__head flex items-center gap-2"}>
          {back ? (
            <button
              type="button"
              className={
                "ui-agk-modal__icon-btn grid flex-none place-items-center w-7 h-7 rounded-[7px]"
              }
              aria-label="Back"
              onClick={back}
              disabled={step === "writing"}
            >
              <Icon icon={ArrowLeft01Icon} size={15} />
            </button>
          ) : null}
          <span className={"ui-agk-modal__heading grid flex-1 min-w-0"}>
            <b id="ui-agk-new-title">{heads[step][0]}</b>
            <small id="ui-agk-new-sub">{heads[step][1]}</small>
          </span>
          <button
            type="button"
            className={
              "ui-agk-modal__icon-btn grid flex-none place-items-center w-7 h-7 rounded-[7px]"
            }
            aria-label="Close"
            onClick={onClose}
          >
            <Icon icon={Cancel01Icon} size={15} />
          </button>
        </header>

        <div key={step} className={"ui-agk-modal__body"}>
          {step === "choose" && (
            <ul
              className={"ui-agk-ways grid gap-1 p-0 list-none"}
              onKeyDown={(e) => {
                if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                e.preventDefault();
                const l = [...e.currentTarget.querySelectorAll<HTMLElement>(".ui-agk-way")];
                const i = l.indexOf(getActiveElement() as HTMLElement);
                l[(i + (e.key === "ArrowDown" ? 1 : l.length - 1)) % l.length]?.focus();
              }}
            >
              {options.map((o, i) => (
                <li key={o.key}>
                  <button
                    type="button"
                    className={
                      "ui-agk-way flex items-center gap-3 w-full [padding:10px_12px_10px_10px] rounded-[10px] text-left [color:var(--ui-shell-faint)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                    }
                    data-first={i === 0 || undefined}
                    onClick={o.go}
                  >
                    <span
                      className={
                        "ui-agk-way__icon grid flex-none place-items-center w-9 h-9 rounded-[9px]"
                      }
                      aria-hidden="true"
                    >
                      {o.mark ?? <Icon icon={o.icon!} size={16} />}
                    </span>
                    <span className={"ui-agk-way__text grid flex-1 min-w-0"}>
                      <b>{o.title}</b>
                      <small>{o.text}</small>
                    </span>
                    <Icon icon={ArrowRight01Icon} size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {step === "describe" && (
            <div className={"ui-agk-form grid gap-4"}>
              <label className={"ui-agk-field grid gap-1.5"}>
                <span>What should your agent be able to do?</span>
                <textarea
                  data-first
                  rows={4}
                  value={idea}
                  placeholder="e.g. Every Friday, collect what shipped and write a short update for the team"
                  dir="auto"
                  onChange={(e) => setIdea(e.target.value)}
                />
              </label>
              <div className={"ui-agk-ideas flex flex-wrap gap-1.5 mt-[-4px]"} aria-label="Ideas">
                {IDEAS.map((t) => (
                  <button key={t} type="button" onClick={() => setIdea(t)}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === "writing" && (
            <div
              className={"ui-agk-writing flex flex-col items-center gap-3 text-[13px]"}
              role="status"
            >
              <AgentMark busy />
              <span>Writing the skill…</span>
            </div>
          )}

          {step === "upload" && (
            <label
              className={
                "ui-agk-drop relative flex flex-col items-center gap-1 rounded-[12px] text-center cursor-pointer"
              }
              data-over={over || undefined}
              onDragOver={(e) => (e.preventDefault(), setOver(true))}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                read(e.dataTransfer.files[0]);
              }}
            >
              <input
                data-first
                type="file"
                accept=".md,.zip,text/markdown,application/zip"
                className={"ui-agk-drop__input absolute w-px h-px opacity-0"}
                onChange={(e) => read(e.target.files?.[0])}
              />
              <span
                className={
                  "ui-agk-drop__icon grid place-items-center w-10 h-10 mb-2 rounded-[10px]"
                }
                aria-hidden="true"
              >
                <Icon icon={Upload01Icon} size={18} />
              </span>
              <b>Drop a SKILL.md here</b>
              <small>or click to choose a file · .md or .zip</small>
            </label>
          )}

          {step === "write" && (
            <div className={"ui-agk-form grid gap-4"}>
              <label className={"ui-agk-field grid gap-1.5"}>
                <span>Name</span>
                <input
                  data-first
                  value={draft.name}
                  placeholder="Weekly status report"
                  maxLength={60}
                  dir="auto"
                  onChange={(e) => set({ name: e.target.value })}
                />
              </label>
              <label className={"ui-agk-field grid gap-1.5"}>
                <span>When to use it</span>
                <textarea
                  rows={2}
                  value={draft.description}
                  placeholder="When I ask for an update on what happened this week"
                  maxLength={200}
                  dir="auto"
                  onChange={(e) => set({ description: e.target.value })}
                />
              </label>
              <label className={"ui-agk-field grid gap-1.5"}>
                <span>
                  Instructions <em>one step per line</em>
                </span>
                <textarea
                  rows={5}
                  value={draft.instructions}
                  placeholder={
                    "Collect merged work and closed tasks\nGroup it by project\nPut what needs an answer first"
                  }
                  dir="auto"
                  onChange={(e) => set({ instructions: e.target.value })}
                />
              </label>
              <div className={"ui-agk-field grid gap-1.5"}>
                <span id="ui-agk-new-cat">Category</span>
                <div
                  className={
                    "ui-agk-chips flex gap-1 [margin:-4px_-16px_-14px] py-1 px-4 overflow-x-auto [scrollbar-width:none] ui-agk-chips--form"
                  }
                  role="radiogroup"
                  aria-labelledby="ui-agk-new-cat"
                >
                  {categories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={draft.category === c}
                      onClick={() => set({ category: c })}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {(step === "describe" || step === "write") && (
          <footer className={"ui-agk-modal__foot flex justify-end gap-2"}>
            <button
              type="button"
              className={"ui-agk-modal__cancel h-8 rounded-[8px] text-[13px]"}
              onClick={onClose}
            >
              Cancel
            </button>
            {step === "describe" ? (
              <button
                type="button"
                className={"ui-agk-modal__go h-8 rounded-[8px] text-[13px] font-medium"}
                disabled={!idea.trim()}
                onClick={write}
              >
                Write the skill
              </button>
            ) : (
              <button
                type="button"
                className={"ui-agk-modal__go h-8 rounded-[8px] text-[13px] font-medium"}
                disabled={!ready}
                onClick={submit}
              >
                Create skill
              </button>
            )}
          </footer>
        )}
      </div>
    </div>
  );
}

function SkillPanel({
  skill: s,
  installing,
  now,
  labels,
  onToggle,
  onInstall,
  onRemove,
  onPermissions,
}: {
  skill: Skill;
  installing: boolean;
  now: number;
  labels: Labels;
  onToggle: (on: boolean) => void;
  onInstall: () => void;
  onRemove: () => void;
  onPermissions: () => void;
}) {
  const on = s.enabled !== false;
  return (
    <div className={"ui-agk-panel flex flex-col gap-7 [padding:8px_8px_24px]"} aria-label={s.name}>
      <div className={"ui-agk-panel__head flex items-center gap-3"}>
        <SkillMark skill={s} size={40} />
        <span className={"ui-agk-panel__titles grid min-w-0"}>
          <h2
            className={
              "ui-agk-panel__title m-0 overflow-hidden text-[15px] font-medium leading-[22px] whitespace-nowrap text-ellipsis"
            }
            dir="auto"
          >
            {s.name}
          </h2>
          <span
            className={
              "ui-agk-panel__sub overflow-hidden text-[12px] leading-4 [color:var(--ui-shell-muted)] whitespace-nowrap text-ellipsis ui-agk-num tabular-nums"
            }
            dir="auto"
          >
            {sourceText(s, labels)}
            {s.version ? ` · v${s.version}` : ""}
            {s.installs ? ` · ${compact.format(s.installs)} use it` : ""}
          </span>
        </span>
      </div>
      <p className={"ui-agk-panel__desc wrap-anywhere text-[13px] leading-5"} dir="auto">
        {s.description}
      </p>

      <div className={"ui-agk-panel__acts flex flex-wrap items-center gap-2 mt-[-12px]"}>
        {s.installed ? (
          <>
            <button
              type="button"
              className={
                "ui-agk-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 rounded-[6px] [background:var(--ui-shell-card)] [box-shadow:var(--agk-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_color_140ms_ease]"
              }
              onClick={() => onToggle(!on)}
            >
              <span
                className={"ui-agk-dot w-[7px] h-[7px] rounded-[50%]"}
                data-on={on || undefined}
                aria-hidden="true"
              />
              <span>{on ? labels.turnOff : labels.turnOn}</span>
            </button>
            {s.source !== "builtin" && (
              <button
                type="button"
                className={
                  "ui-agk-btn inline-flex flex-none items-center justify-center gap-1.5 h-7 py-0 px-2.5 rounded-[6px] [background:var(--ui-shell-card)] [box-shadow:var(--agk-card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_color_140ms_ease] ui-agk-btn--quiet"
                }
                onClick={onRemove}
              >
                <Icon icon={Delete02Icon} size={14} />
                <span>{labels.remove}</span>
              </button>
            )}
          </>
        ) : (
          <InstallButton
            state={installing ? "installing" : "idle"}
            labels={labels}
            name={s.name}
            onInstall={onInstall}
            wide
          />
        )}
      </div>

      {s.installed && <Runs skill={s} labels={labels} />}

      {s.triggers?.length ? (
        <section className={"ui-agk-section grid gap-2.5"} aria-label={labels.runsWhen}>
          <h3
            className={
              "ui-agk-label m-0 text-[12px] font-medium leading-4 [color:var(--ui-shell-muted)]"
            }
          >
            {labels.runsWhen}
          </h3>
          <ul className="ui-agk-triggers">
            {s.triggers.map((t) => (
              <li key={t} dir="auto">
                “{t}”
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {s.steps?.length ? (
        <section className={"ui-agk-section grid gap-2.5"} aria-label={labels.steps}>
          <h3
            className={
              "ui-agk-label m-0 text-[12px] font-medium leading-4 [color:var(--ui-shell-muted)]"
            }
          >
            {labels.steps}
          </h3>
          <ol className="ui-agk-steps">
            {s.steps.map((t, i) => (
              <li key={t}>
                <span
                  className={
                    "ui-agk-steps__n grid flex-none place-items-center w-[18px] h-[18px] mt-px rounded-[50%] [background:var(--ui-shell-card)] [box-shadow:0_0_0_0.5px_var(--agk-line)] text-[11px] font-medium [color:var(--ui-shell-muted)] ui-agk-num tabular-nums"
                  }
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <span dir="auto">{t}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {s.needs?.length ? (
        <section className={"ui-agk-section grid gap-2.5"} aria-label={labels.needs}>
          <h3
            className={
              "ui-agk-label m-0 text-[12px] font-medium leading-4 [color:var(--ui-shell-muted)]"
            }
          >
            {labels.needs}
          </h3>
          <div className={"ui-agk-needs flex flex-wrap items-center gap-1.5"}>
            {s.needs.map((n) => (
              <span
                key={n}
                className={
                  "ui-agk-need inline-flex max-w-full wrap-anywhere items-center gap-[5px] rounded-[8px] text-[12.5px] leading-[18px]"
                }
                dir="auto"
              >
                <Icon icon={Shield01Icon} size={12} />
                {n}
              </span>
            ))}
            <button
              type="button"
              className={
                "ui-agk-link inline-flex items-center gap-0.5 h-6 rounded-[6px] text-[12px]"
              }
              onClick={onPermissions}
            >
              {labels.permissions}
              <Icon icon={ArrowRight01Icon} size={12} />
            </button>
          </div>
        </section>
      ) : null}

      {s.installed && (
        <section className={"ui-agk-section grid gap-2.5"} aria-label={labels.usedIn}>
          <h3
            className={
              "ui-agk-label m-0 text-[12px] font-medium leading-4 [color:var(--ui-shell-muted)]"
            }
          >
            {labels.usedIn}
          </h3>
          {s.usedIn?.length ? (
            <ul className={"ui-agk-used grid gap-2 m-0 p-0 list-none"}>
              {s.usedIn.map((u) => (
                <li key={u.task + u.at}>
                  <span
                    className={
                      "ui-agk-used__task flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                    }
                    dir="auto"
                    title={u.task}
                  >
                    {u.task}
                  </span>
                  <span className={"ui-agk-faint [color:var(--ui-shell-faint)]"}>
                    {agoLong(u.at, now)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={"ui-agk-note m-0 text-[13px]"}>{labels.notUsed}</p>
          )}
        </section>
      )}
    </div>
  );
}
