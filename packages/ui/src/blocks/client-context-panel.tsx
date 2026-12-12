"use client";
import { useSchedule } from "../internal/use-schedule";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type ContextPerson = { name: string; avatar?: string };
export type ContextFile = { name: string; type: "pdf" | "xlsx" | "csv" | "doc" };
export type ContextEntry =
  | { id: string; kind: "note"; author: ContextPerson; when: string; text: string }
  | { id: string; kind: "report"; author: ContextPerson; when: string; report: string }
  | {
      id: string;
      kind: "files";
      author: ContextPerson;
      when: string;
      files: ContextFile[];
      text?: string;
    }
  | { id: string; kind: "integration"; when: string; app: string; connected: boolean };
export type ContextKpi = {
  label: string;
  value: string;
  previous: string;
  delta: number;
  points: number[];
  color: string;
};
export type ContextReport = { name: string; when: string; summary: string };
export type ContextClient = {
  id: string;
  name: string;

  meta: string;

  mark: { letter: string; bg: string; fg: string };
  kpis: ContextKpi[];
  reports: ContextReport[];
  context: ContextEntry[];
};

export type ClientContextPanelProps = {
  clients?: ContextClient[];

  me?: ContextPerson;

  onAddContext?: (clientId: string, text: string, files: ContextFile[]) => void;

  onCreateClient?: (name: string) => void;
  className?: string;
};

type Kind = ContextEntry["kind"];
type Tab = "context" | "reports" | "financials" | "settings";

const people = {
  lena: { name: "Lena Hart", avatar: "/avatars/lena.jpg" },
  jonas: { name: "Jonas Weber", avatar: "/avatars/jonas.jpg" },
  mara: { name: "Mara Novak", avatar: "/avatars/mara.jpg" },
  theo: { name: "Theo Brandt", avatar: "/avatars/theo.jpg" },
};

const defaultClients: ContextClient[] = [
  {
    id: "northwind",
    name: "Northwind Logistics",
    meta: "Northwind Logistics GmbH · EUR · Fiscal year ends Dec 31",
    mark: { letter: "N", bg: "#0190fe", fg: "#ffffff" },
    kpis: [
      {
        label: "MRR",
        value: "€48.2k",
        previous: "€44.9k",
        delta: 7.4,
        points: [31, 33, 32, 35, 36, 35, 38, 40, 41, 44],
        color: "#4fb0fe",
      },
      {
        label: "Cash",
        value: "€612k",
        previous: "€648k",
        delta: -5.6,
        points: [44, 43, 43, 41, 40, 41, 38, 37, 36, 35],
        color: "#14b3f0",
      },
      {
        label: "Gross margin",
        value: "64.1%",
        previous: "62.8%",
        delta: 1.3,
        points: [30, 31, 30, 32, 31, 33, 32, 33, 34, 34],
        color: "#a651f0",
      },
      {
        label: "Net burn",
        value: "€36.0k",
        previous: "€41.5k",
        delta: -13.3,
        points: [42, 41, 43, 40, 39, 38, 39, 36, 35, 33],
        color: "#ee3e9e",
      },
    ],
    reports: [
      {
        name: "Monthly P&L",
        when: "1d ago",
        summary:
          "Revenue up 7% on the new Hamburg routes; freight costs flat, so margin improved by 1.3 points.",
      },
      {
        name: "Cash runway",
        when: "6d ago",
        summary:
          "17 months at the current burn. The Q1 fleet lease pushes it to 15 if signed in January.",
      },
      {
        name: "Board pack Q3",
        when: "2w ago",
        summary:
          "Highlights, KPIs and the three decisions for the board: pricing, fleet lease and the Nordics pilot.",
      },
    ],
    context: [
      {
        id: "n1",
        kind: "note",
        author: people.lena,
        when: "today",
        text: "CFO wants every figure in the @Monthly P&L in EUR, also for the Danish entity – no converted totals.",
      },
      { id: "n2", kind: "report", author: people.jonas, when: "1d ago", report: "Monthly P&L" },
      {
        id: "n3",
        kind: "files",
        author: people.jonas,
        when: "2d ago",
        files: [
          { name: "budget-2027.pdf", type: "pdf" },
          { name: "fleet-costs-Q3.xlsx", type: "xlsx" },
        ],
      },
      {
        id: "n4",
        kind: "note",
        author: people.lena,
        when: "4d ago",
        text: "Renewal talks start in November. They'll ask for a lower rate if the Nordics pilot slips – keep the @Cash runway current.",
      },
      { id: "n5", kind: "integration", when: "1w ago", app: "Stripe", connected: true },
    ],
  },
  {
    id: "lumen",
    name: "Lumen Labs",
    meta: "Lumen Labs, Inc. · GBP · Fiscal year ends Mar 31",
    mark: { letter: "L", bg: "#f28a2e", fg: "#ffffff" },
    kpis: [
      {
        label: "ARR",
        value: "£1.84m",
        previous: "£1.62m",
        delta: 13.6,
        points: [20, 22, 23, 25, 27, 28, 30, 33, 35, 38],
        color: "#4fb0fe",
      },
      {
        label: "Cash",
        value: "£980k",
        previous: "£1.06m",
        delta: -7.5,
        points: [46, 45, 43, 42, 41, 40, 38, 37, 36, 35],
        color: "#14b3f0",
      },
      {
        label: "Gross margin",
        value: "78.0%",
        previous: "77.2%",
        delta: 0.8,
        points: [36, 36, 37, 36, 37, 37, 38, 37, 38, 38],
        color: "#a651f0",
      },
      {
        label: "Runway",
        value: "17 mo",
        previous: "18 mo",
        delta: -5.6,
        points: [40, 39, 39, 38, 37, 37, 36, 35, 35, 34],
        color: "#ee3e9e",
      },
    ],
    reports: [
      {
        name: "Runway forecast",
        when: "today",
        summary: "Hiring four engineers in Q1 shortens the runway from 19 to 17 months.",
      },
    ],
    context: [
      { id: "l1", kind: "report", author: people.mara, when: "today", report: "Runway forecast" },
      {
        id: "l2",
        kind: "note",
        author: people.mara,
        when: "2d ago",
        text: "Hiring plan adds four engineers in Q1 – reflect it in the @Runway forecast before the board meeting.",
      },
      {
        id: "l3",
        kind: "files",
        author: people.theo,
        when: "4d ago",
        files: [{ name: "hiring-plan.doc", type: "doc" }],
      },
    ],
  },
  {
    id: "halcyon",
    name: "Halcyon Health",
    meta: "Halcyon Health Ltd · USD · Fiscal year ends Jun 30",
    mark: { letter: "H", bg: "#0b8576", fg: "#ffffff" },
    kpis: [
      {
        label: "Revenue",
        value: "$212k",
        previous: "$198k",
        delta: 7.1,
        points: [30, 29, 31, 33, 32, 34, 35, 34, 36, 37],
        color: "#4fb0fe",
      },
      {
        label: "Cash",
        value: "$1.21m",
        previous: "$1.19m",
        delta: 1.7,
        points: [38, 38, 39, 38, 39, 40, 39, 40, 41, 41],
        color: "#14b3f0",
      },
      {
        label: "Gross margin",
        value: "58.3%",
        previous: "59.0%",
        delta: -0.7,
        points: [36, 35, 36, 35, 35, 34, 35, 34, 34, 33],
        color: "#a651f0",
      },
      {
        label: "Net profit",
        value: "$18.4k",
        previous: "$12.0k",
        delta: 53.3,
        points: [20, 21, 19, 22, 24, 23, 26, 27, 29, 31],
        color: "#ee3e9e",
      },
    ],
    reports: [
      {
        name: "Clinic margins",
        when: "3d ago",
        summary: "Two of nine clinics run below 40% margin; both opened this year.",
      },
    ],
    context: [
      {
        id: "h1",
        kind: "note",
        author: people.theo,
        when: "yesterday",
        text: "New clinics need 12 months before they count in the @Clinic margins comparison.",
      },
      { id: "h2", kind: "integration", when: "2w ago", app: "Stripe", connected: true },
    ],
  },
];

const noClient: ContextClient = {
  id: "",
  name: "",
  meta: "",
  mark: { letter: "", bg: "transparent", fg: "inherit" },
  kpis: [],
  reports: [],
  context: [],
};

const kindLabels: Record<"all" | Kind, string> = {
  all: "All",
  note: "Notes",
  files: "Files",
  report: "Reports",
  integration: "Integrations",
};

const tabs: { id: Tab; label: string }[] = [
  { id: "context", label: "Context" },
  { id: "reports", label: "Reports" },
  { id: "financials", label: "Financials" },
  { id: "settings", label: "Settings" },
];

const attachable: ContextFile[] = [
  { name: "board-deck-Q3.pdf", type: "pdf" },
  { name: "pipeline-export.csv", type: "csv" },
  { name: "headcount.xlsx", type: "xlsx" },
];

const palette = ["#a651f0", "#c21f78", "#0a85b8", "#8f6c00"];

const initial = (name: string) => (Array.from(name.trim())[0] ?? "").toUpperCase();
const formatCount = (n: number) => new Intl.NumberFormat().format(n);

const deltaFormat = new Intl.NumberFormat("en", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const CHIP_BTN_CLASS =
  "m-0 inline-flex h-7 max-w-full cursor-pointer items-center justify-center gap-1.5 rounded-sm border-0 bg-card px-2.5 font-inherit text-[13px] font-medium leading-5 whitespace-nowrap text-foreground shadow-xs ring-1 ring-border/70 transition-[background-color,box-shadow,transform] duration-150 hover:enabled:bg-muted active:enabled:scale-[0.97] disabled:cursor-default disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&:has(>svg:first-child),&:has(>[data-slot=spin]:first-child)]:ps-2 [&:has(>svg:last-child:not(:first-child))]:pe-2 [&>svg]:text-muted-foreground [&>svg:last-child:not(:first-child)]:size-3 data-[active]:bg-info-soft data-[active]:text-info data-[active]:shadow-none data-[active]:ring-0 data-[active]:[&>svg]:text-current motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:h-9 forced-colors:border forced-colors:border-[CanvasText]";

const PRIMARY_BTN_CLASS =
  "m-0 h-7 flex-none cursor-pointer rounded-sm border-0 bg-primary px-2.5 font-inherit text-[13px] font-medium leading-5 whitespace-nowrap text-primary-foreground transition-[background-color,opacity,transform] duration-150 hover:enabled:opacity-90 active:enabled:scale-[0.97] disabled:cursor-default disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:h-9 forced-colors:border forced-colors:border-[Highlight]";

const MENU_POPOVER_CLASS =
  "absolute end-0 top-[calc(100%+6px)] z-5 min-w-[220px] max-w-[min(320px,calc(100cqw-24px))] rounded-lg bg-popover p-1 shadow-float ring-1 ring-border origin-top-right [&:dir(rtl)]:origin-top-left motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]";

const MENU_ITEM_CLASS =
  "m-0 flex h-[30px] w-full cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent px-2 font-inherit text-[13px] whitespace-nowrap text-start text-popover-foreground transition-colors duration-120 hover:bg-muted aria-[selected=true]:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&>svg]:text-muted-foreground motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:h-10";

const REF_CLASS =
  "inline font-medium text-foreground underline decoration-muted-foreground/40 decoration-1 underline-offset-[3px] transition-[text-decoration-color] duration-150 motion-reduce:transition-none";

const ROOT_CLASS =
  "@container box-border w-full max-w-[900px] font-sans text-[13px] font-normal leading-5 text-start text-foreground antialiased";

const CARD_CLASS =
  "rounded-[12px] bg-card p-3 shadow-card ring-1 ring-border/70 @[681px]:p-4 forced-colors:border forced-colors:border-[CanvasText]";

export function ClientContextPanel({
  clients: initialClients = defaultClients,
  me = { name: "Sofia Lind", avatar: "/avatars/sofia.jpg" },
  onAddContext,
  onCreateClient,
  className,
}: ClientContextPanelProps) {
  const schedule = useSchedule();

  const uid = "ui-cxc" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [clients, setClients] = useState(initialClients);
  const [clientId, setClientId] = useState(initialClients[0]?.id);
  const [timeline, setTimeline] = useState<Record<string, ContextEntry[]>>(() =>
    Object.fromEntries(initialClients.map((c) => [c.id, c.context])),
  );
  const [reportTimes, setReportTimes] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<Tab>("context");
  const [metric, setMetric] = useState<string | null>(null);
  const [openReport, setOpenReport] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | Kind>("all");
  const [draft, setDraft] = useState("");
  const [caret, setCaret] = useState(0);
  const [files, setFiles] = useState<ContextFile[]>([]);
  const [menu, setMenu] = useState<"client" | "filter" | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [synced, setSynced] = useState<Record<string, "3m ago" | "syncing" | "just now">>({});
  const [settings, setSettings] = useState<Record<string, Record<string, boolean>>>({});
  const [fresh, setFresh] = useState<string | null>(null);
  const [mentionAt, setMentionAt] = useState<number | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const clientBtn = useRef<HTMLButtonElement>(null);
  const filterBtn = useRef<HTMLButtonElement>(null);
  const menuBox = useRef<HTMLDivElement>(null);
  const [mentionIdx, setMentionIdx] = useState(0);

  const client: ContextClient = clients.find((c) => c.id === clientId) ?? clients[0] ?? noClient;
  const entries = timeline[client.id] ?? [];
  const reportNames = client.reports.map((r) => r.name);
  const shown = entries.filter((e) => (filter === "all" || e.kind === filter) && matches(e, query));
  const sync = synced[client.id] ?? "3m ago";
  const setting = (key: string, fallback: boolean) => settings[client.id]?.[key] ?? fallback;
  const stripe = entries.find((e) => e.kind === "integration" && e.app === "Stripe") as
    | Extract<ContextEntry, { kind: "integration" }>
    | undefined;
  const stripeOn = stripe?.connected ?? false;

  const mentionQuery = mentionAt !== null ? draft.slice(mentionAt + 1, caret) : null;
  const suggestions =
    mentionQuery !== null && !/\n/.test(mentionQuery)
      ? reportNames.filter((n) => n.toLowerCase().includes(mentionQuery.toLowerCase())).slice(0, 4)
      : [];
  const mentionActive = Math.min(mentionIdx, Math.max(0, suggestions.length - 1));

  useEffect(() => {
    if (!menu) return;
    const close = () => {
      setMenu(null);
      setCreating(false);
    };
    const away = (e: PointerEvent) => {
      if (!(getEventTarget(e) as Element).closest?.("[data-cxc-menu]")) close();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      (menu === "client" ? clientBtn : filterBtn).current?.focus();
    };

    const box = menuBox.current;
    (
      box?.querySelector<HTMLElement>('[aria-selected="true"]') ??
      box?.querySelector<HTMLElement>("[data-item]")
    )?.focus();
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [menu]);

  const onMenuKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).tagName === "INPUT") return;
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("[data-item]"));
    const at = items.indexOf(getActiveElement() as HTMLButtonElement);
    const last = items.length - 1;
    const to =
      e.key === "ArrowDown"
        ? at < last
          ? at + 1
          : 0
        : e.key === "ArrowUp"
          ? at > 0
            ? at - 1
            : last
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : -1;
    if (to >= 0) {
      e.preventDefault();
      items[to]?.focus();
    } else if (e.key === "Tab") {
      setMenu(null);
      setCreating(false);
    }
  };

  const openOnArrow =
    (which: "client" | "filter") => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      setMenu(which);
      setCreating(false);
    };

  const push = (entry: ContextEntry) => {
    setTimeline((t) => ({ ...t, [client.id]: [entry, ...(t[client.id] ?? [])] }));
    setFresh(entry.id);
  };

  const pickClient = (id: string) => {
    if (menu === "client") clientBtn.current?.focus();
    setClientId(id);
    setMenu(null);
    setCreating(false);
    setQuery("");
    setFilter("all");
    setMetric(null);
    setOpenReport(null);
  };

  const createClient = () => {
    const name = newName.trim();
    if (!name) return;
    const id = `client-${Date.now()}`;
    const created: ContextClient = {
      id,
      name,
      meta: "New client · connect their books under Settings",
      mark: { letter: initial(name), bg: palette[clients.length % palette.length], fg: "#ffffff" },
      kpis: client.kpis.map((k) => ({
        ...k,
        value: "–",
        previous: "–",
        delta: 0,
        points: k.points.map(() => 1),
      })),
      reports: [],
      context: [],
    };
    setClients((c) => [...c, created]);
    setTimeline((t) => ({ ...t, [id]: [] }));
    onCreateClient?.(name);
    setNewName("");
    pickClient(id);
    setTab("context");
  };

  const refresh = () => {
    if (sync === "syncing") return;
    const id = client.id;
    setSynced((s) => ({ ...s, [id]: "syncing" }));
    schedule.delay(() => setSynced((s) => ({ ...s, [id]: "just now" })), 900);
  };

  const add = () => {
    const text = draft.trim();
    if (!text && !files.length) return;
    const id = `new-${Date.now()}`;
    push(
      files.length
        ? { id, kind: "files", author: me, when: "just now", files, text: text || undefined }
        : { id, kind: "note", author: me, when: "just now", text },
    );
    onAddContext?.(client.id, text, files);
    setDraft("");
    setFiles([]);
    setFilter("all");
    setQuery("");
    setMentionAt(null);
  };

  const remove = (id: string, byKeyboard: boolean) => {
    setTimeline((t) => ({ ...t, [client.id]: (t[client.id] ?? []).filter((e) => e.id !== id) }));

    if (byKeyboard) schedule.frame(() => textarea.current?.focus());
  };

  const attach = () => {
    const next = attachable.find((f) => !files.some((x) => x.name === f.name));
    if (next) setFiles((f) => [...f, next]);
  };

  const onDraft = (value: string, at: number) => {
    setDraft(value);
    setCaret(at);
    setMentionIdx(0);

    const before = value.slice(0, at);
    const sign = before.lastIndexOf("@");
    setMentionAt(
      sign >= 0 &&
        (sign === 0 || /\s/.test(before[sign - 1])) &&
        !/\n|\s\s/.test(before.slice(sign))
        ? sign
        : null,
    );
  };

  const insertMention = (name: string) => {
    if (mentionAt === null) return;
    const next = `${draft.slice(0, mentionAt)}@${name} ${draft.slice(caret)}`;
    const at = mentionAt + name.length + 2;
    setDraft(next);
    setCaret(at);
    setMentionAt(null);
    schedule.frame(() => {
      textarea.current?.focus();
      textarea.current?.setSelectionRange(at, at);
    });
  };

  const showReport = (name: string) => {
    setTab("reports");
    setOpenReport(name);
  };

  const mentionInContext = (name: string) => {
    setTab("context");
    setDraft((d) => `${d}${d && !d.endsWith(" ") ? " " : ""}@${name} `);
    schedule.frame(() => textarea.current?.focus());
  };

  const regenerate = (name: string) => {
    if (regenerating) return;
    setRegenerating(name);
    schedule.delay(() => {
      setRegenerating(null);
      setReportTimes((t) => ({ ...t, [`${client.id}:${name}`]: "just now" }));
      push({ id: `rep-${Date.now()}`, kind: "report", author: me, when: "just now", report: name });
    }, 1100);
  };

  const toggleStripe = () =>
    push({
      id: `int-${Date.now()}`,
      kind: "integration",
      when: "just now",
      app: "Stripe",
      connected: !stripeOn,
    });

  const openMetric = (label: string) => {
    setMetric(label);
    setTab("financials");
  };

  const tabIndex = tabs.findIndex((t) => t.id === tab);
  const hasPickedMetric = tab === "financials" && client.kpis.some((k) => k.label === metric);

  if (!clients.length) {
    return (
      <section data-slot="client-context" className={cn(ROOT_CLASS, className)}>
        <div data-slot="client-context-card" className={cn(CARD_CLASS, "p-0 @[681px]:p-0")}>
          <p className="m-0 px-5 py-10 text-center text-muted-foreground">No clients yet.</p>
        </div>
      </section>
    );
  }

  return (
    <section data-slot="client-context" className={cn(ROOT_CLASS, className)}>
      <header
        data-slot="client-context-head"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pb-5 @[681px]:flex-nowrap"
      >
        <div
          className="flex min-w-0 items-center gap-3 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[420ms] motion-safe:ease-[var(--ui-ease)]"
          key={client.id}
        >
          <Mark client={client} size={36} />
          <div className="grid min-w-0">
            <h2
              className="m-0 overflow-hidden text-[20px] font-medium leading-7 tracking-[-0.2px] whitespace-nowrap text-ellipsis text-foreground @[681px]:text-[24px] @[681px]:leading-8 @[681px]:tracking-[-0.24px]"
              title={client.name}
            >
              {client.name}
            </h2>
            {client.meta && (
              <p
                className="m-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground"
                title={client.meta}
              >
                {client.meta}
              </p>
            )}
          </div>
        </div>
        <div className="flex w-full min-w-0 flex-none items-center gap-2 @[681px]:w-auto">
          <button
            type="button"
            className={cn(CHIP_BTN_CLASS, "gap-2 text-muted-foreground")}
            onClick={refresh}
            aria-label="Sync now"
          >
            <span
              className={cn(
                "size-1.5 flex-none rounded-full",
                sync === "syncing"
                  ? "bg-muted-foreground motion-safe:animate-[pulse-soft_1.8s_ease-in-out_infinite]"
                  : "bg-muted-foreground/45",
              )}
              data-state={sync}
              aria-hidden="true"
            />
            <span className="tabular-nums">
              {sync === "syncing" ? "Syncing…" : `Synced ${sync}`}
            </span>
            <span
              data-slot="spin"
              className={cn(
                "grid text-muted-foreground",
                sync === "syncing" && "[&>svg]:motion-safe:animate-[spin_900ms_linear_infinite]",
              )}
              data-spinning={sync === "syncing" || undefined}
            >
              <RefreshIcon />
            </span>
          </button>
          <div className="relative ms-auto min-w-0 @[681px]:ms-0" data-cxc-menu="">
            <button
              ref={clientBtn}
              type="button"
              className={CHIP_BTN_CLASS}
              aria-haspopup="listbox"
              aria-expanded={menu === "client"}
              onKeyDown={openOnArrow("client")}
              onClick={() => {
                setMenu(menu === "client" ? null : "client");
                setCreating(false);
              }}
            >
              Switch client
              <ChevronsIcon />
            </button>
            {menu === "client" && (
              <div
                data-slot="client-context-menu"
                className={MENU_POPOVER_CLASS}
                ref={menuBox}
                onKeyDown={onMenuKey}
              >
                <ul className="m-0 list-none p-0" role="listbox" aria-label="Client">
                  {clients.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={c.id === client.id}
                        tabIndex={-1}
                        data-item=""
                        className={MENU_ITEM_CLASS}
                        title={c.name}
                        onClick={() => pickClient(c.id)}
                      >
                        <Mark client={c} size={20} />
                        <span className="min-w-0 flex-1 overflow-hidden text-ellipsis">
                          {c.name}
                        </span>
                        <span className="grid w-4 flex-none place-items-center text-foreground">
                          {c.id === client.id && <CheckIcon />}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="my-1 h-[0.5px] bg-border" />
                {creating ? (
                  <form
                    className="flex gap-1 p-0.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      createClient();
                    }}
                  >
                    <input
                      autoFocus
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Client name"
                      aria-label="New client name"
                      maxLength={40}
                      className="h-7 min-w-0 flex-1 rounded-sm border-0 bg-muted px-2 font-inherit text-foreground outline-none transition-[background-color,box-shadow] duration-150 placeholder:text-muted-foreground focus:bg-card focus:shadow-xs focus:ring-1 focus:ring-input focus-visible:outline-none motion-reduce:transition-none [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:text-[16px]"
                    />
                    <button type="submit" className={PRIMARY_BTN_CLASS} disabled={!newName.trim()}>
                      Add
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    className={MENU_ITEM_CLASS}
                    tabIndex={-1}
                    data-item=""
                    onClick={() => setCreating(true)}
                  >
                    <span className="grid size-5 flex-none place-items-center text-muted-foreground">
                      <PlusIcon />
                    </span>
                    <span className="min-w-0 flex-1 overflow-hidden text-ellipsis">New client</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {client.kpis.length > 0 && (
        <div
          data-slot="client-context-kpis"
          className="mb-2 grid grid-cols-2 gap-2 @[681px]:mb-3 @[681px]:grid-cols-4 @[681px]:gap-3"
          key={`k-${client.id}`}
          data-picked={hasPickedMetric || undefined}
        >
          {client.kpis.map((k, i) => {
            const isPressed = tab === "financials" && metric === k.label;
            return (
              <button
                key={`${i}-${k.label}`}
                type="button"
                data-slot="client-context-kpi"
                className={cn(
                  "m-0 grid min-w-0 cursor-pointer grid-cols-[minmax(0,1fr)] gap-2 rounded-lg border-0 bg-card p-4 font-inherit text-start shadow-card ring-1 ring-border/70 transition-[box-shadow,opacity,transform] duration-200 hover:shadow-card hover:ring-input active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[480ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
                  hasPickedMetric && !isPressed && "opacity-50 hover:opacity-80",
                )}
                style={{ animationDelay: `${i * 50}ms` }}
                aria-pressed={isPressed}
                onClick={() => openMetric(k.label)}
              >
                <span
                  className="overflow-hidden text-[13px] leading-5 whitespace-nowrap text-ellipsis text-muted-foreground"
                  title={k.label}
                >
                  {k.label}
                </span>
                <span className="flex min-h-7 flex-wrap items-end justify-between gap-2">
                  <FitValue value={k.value} />
                  <Spark points={k.points} delay={i * 90} />
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div data-slot="client-context-card" className={CARD_CLASS}>
        <div
          data-slot="client-context-toolbar"
          className="flex min-h-7 flex-col items-stretch justify-between gap-3 @[681px]:flex-row @[681px]:items-center"
        >
          <div
            data-slot="client-context-tabs"
            className="relative grid flex-none grid-cols-4 rounded-md bg-muted p-0.5 @[681px]:grid-cols-[repeat(4,84px)]"
            role="tablist"
            aria-label="Client sections"
            style={{ "--i": tabIndex } as CSSProperties}
            onKeyDown={(e) => {
              const to =
                e.key === "ArrowRight"
                  ? (tabIndex + 1) % tabs.length
                  : e.key === "ArrowLeft"
                    ? (tabIndex - 1 + tabs.length) % tabs.length
                    : e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? tabs.length - 1
                        : -1;
              if (to < 0) return;
              e.preventDefault();
              setTab(tabs[to].id);
              e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[to]?.focus();
            }}
          >
            <span
              className="pointer-events-none absolute top-0.5 start-0.5 h-[calc(100%-4px)] w-[calc((100%-4px)/4)] translate-x-[calc(var(--i,0)*100%)] rounded-sm bg-card shadow-xs ring-1 ring-border/70 transition-transform duration-[420ms] ease-[cubic-bezier(0.34,1.2,0.64,1)] dark:bg-popover [&:dir(rtl)]:-translate-x-[calc(var(--i,0)*100%)] @[681px]:w-[84px] motion-reduce:transition-none forced-colors:border forced-colors:border-[Highlight]"
              aria-hidden="true"
            />
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`${uid}-tab-${t.id}`}
                aria-controls={`${uid}-panel`}
                aria-selected={tab === t.id}
                tabIndex={tab === t.id ? 0 : -1}
                className="relative m-0 h-6 cursor-pointer rounded-sm border-0 bg-transparent p-0 font-inherit text-[13px] font-medium leading-5 text-muted-foreground transition-colors duration-200 hover:text-foreground aria-[selected=true]:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:h-8"
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          {tab === "context" && (
            <div className="flex w-full min-w-0 items-center gap-2 @[681px]:w-auto">
              <label className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-sm bg-muted ps-2 pe-1 text-muted-foreground transition-[background-color,box-shadow] duration-150 focus-within:bg-card focus-within:shadow-xs focus-within:ring-1 focus-within:ring-input @[681px]:w-[220px] @[681px]:flex-none motion-reduce:transition-none [@media(pointer:coarse)]:h-9 forced-colors:border forced-colors:border-[CanvasText]">
                <SearchIcon />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search"
                  aria-label="Search context"
                  className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 font-inherit text-foreground outline-none placeholder:text-muted-foreground focus-visible:outline-none [@media(pointer:coarse)]:text-[16px]"
                />
                {query && (
                  <button
                    type="button"
                    className="m-0 grid size-5 flex-none cursor-pointer place-items-center rounded-[4px] border-0 bg-transparent p-0 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg]:size-3 [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:size-7"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                  >
                    <CloseIcon />
                  </button>
                )}
              </label>
              <div className="relative min-w-0" data-cxc-menu="">
                <button
                  ref={filterBtn}
                  type="button"
                  className={CHIP_BTN_CLASS}
                  aria-haspopup="listbox"
                  aria-expanded={menu === "filter"}
                  onKeyDown={openOnArrow("filter")}
                  data-active={filter !== "all" || undefined}
                  onClick={() => setMenu(menu === "filter" ? null : "filter")}
                >
                  <FilterIcon />
                  <span className="min-w-0 overflow-hidden text-ellipsis">
                    {kindLabels[filter]}
                  </span>
                  <ChevronIcon />
                </button>
                {menu === "filter" && (
                  <div
                    data-slot="client-context-menu"
                    className={MENU_POPOVER_CLASS}
                    ref={menuBox}
                    onKeyDown={onMenuKey}
                  >
                    <ul className="m-0 list-none p-0" role="listbox" aria-label="Show">
                      {(Object.keys(kindLabels) as ("all" | Kind)[]).map((k) => (
                        <li key={k}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={filter === k}
                            tabIndex={-1}
                            data-item=""
                            className={MENU_ITEM_CLASS}
                            onClick={() => {
                              setFilter(k);
                              setMenu(null);
                              filterBtn.current?.focus();
                            }}
                          >
                            <KindIcon kind={k} />
                            <span className="min-w-0 flex-1 overflow-hidden text-ellipsis">
                              {kindLabels[k]}
                            </span>
                            <span className="text-[12px] leading-4 tabular-nums text-muted-foreground">
                              {formatCount(
                                k === "all"
                                  ? entries.length
                                  : entries.filter((e) => e.kind === k).length,
                              )}
                            </span>
                            <span className="grid w-4 flex-none place-items-center text-foreground">
                              {filter === k && <CheckIcon />}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div
          data-slot="client-context-panel"
          className="pt-5 @[681px]:pt-6 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[320ms] motion-safe:ease-[var(--ui-ease)]"
          id={`${uid}-panel`}
          role="tabpanel"
          aria-labelledby={`${uid}-tab-${tab}`}
          key={`${tab}-${client.id}`}
        >
          {tab === "context" && (
            <>
              <div className="grid grid-cols-[28px_minmax(0,1fr)] items-start gap-3">
                <Avatar person={me} size={28} className="mt-2" />
                <div
                  data-slot="client-context-composer"
                  className="relative rounded-lg bg-card shadow-card ring-1 ring-border/70 transition-[box-shadow] duration-150 focus-within:ring-input motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                >
                  <textarea
                    ref={textarea}
                    value={draft}
                    onChange={(e) => onDraft(e.target.value, e.target.selectionStart)}
                    onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
                    onKeyDown={(e) => {
                      if (suggestions.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                        e.preventDefault();
                        const step = e.key === "ArrowDown" ? 1 : -1;
                        setMentionIdx(
                          (mentionActive + step + suggestions.length) % suggestions.length,
                        );
                        return;
                      }
                      if (suggestions.length && (e.key === "Enter" || e.key === "Tab")) {
                        e.preventDefault();
                        insertMention(suggestions[mentionActive]);
                        return;
                      }
                      if (e.key === "Escape") setMentionAt(null);
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault();
                        add();
                      }
                    }}
                    rows={2}
                    placeholder={
                      client.reports.length
                        ? "Add a goal, request or decision – type @ to mention a report"
                        : "Add a goal, request or decision for this client"
                    }
                    aria-label="New context"
                    aria-controls={suggestions.length ? `${uid}-mentions` : undefined}
                    aria-activedescendant={
                      suggestions.length ? `${uid}-mention-${mentionActive}` : undefined
                    }
                    className="block max-h-[180px] min-h-[52px] w-full resize-none border-0 bg-transparent px-3 pt-3 pb-0 font-inherit leading-5 text-foreground outline-none placeholder:text-muted-foreground focus-visible:outline-none [field-sizing:content] [@media(pointer:coarse)]:text-[16px]"
                  />
                  {suggestions.length > 0 && (
                    <ul
                      data-slot="client-context-suggest"
                      className="absolute start-2 top-[calc(100%-36px)] z-4 m-0 min-w-[220px] max-w-[calc(100%-16px)] list-none rounded-lg bg-popover p-1 shadow-float ring-1 ring-border motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                      role="listbox"
                      aria-label="Mention a report"
                      id={`${uid}-mentions`}
                    >
                      {suggestions.map((n, i) => (
                        <li key={n}>
                          <button
                            type="button"
                            role="option"
                            id={`${uid}-mention-${i}`}
                            aria-selected={i === mentionActive}
                            tabIndex={-1}
                            className={MENU_ITEM_CLASS}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => insertMention(n)}
                          >
                            <DocIcon />
                            <span className="min-w-0 flex-1 overflow-hidden text-ellipsis">
                              {n}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {files.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 px-3 pt-2">
                      {files.map((f) => (
                        <span
                          key={f.name}
                          className="inline-flex h-6 max-w-full items-center gap-1.5 rounded-sm bg-muted ps-2 pe-0.5 text-[12px] leading-4 whitespace-nowrap text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both [@media(pointer:coarse)]:h-8"
                        >
                          <FileIcon type={f.type} className="m-0 flex-none" />
                          <span
                            className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                            title={f.name}
                          >
                            {f.name}
                          </span>
                          <button
                            type="button"
                            className="m-0 grid size-5 flex-none cursor-pointer place-items-center rounded-[4px] border-0 bg-transparent p-0 text-muted-foreground hover:bg-muted-foreground/15 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg]:size-3 [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:size-7"
                            aria-label={`Remove ${f.name}`}
                            onClick={() => setFiles((all) => all.filter((x) => x.name !== f.name))}
                          >
                            <CloseIcon />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-2 p-2">
                    <button
                      type="button"
                      className="m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-150 hover:enabled:bg-muted hover:enabled:text-foreground disabled:cursor-default disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:size-9"
                      aria-label="Attach a file"
                      onClick={attach}
                      disabled={files.length >= attachable.length}
                    >
                      <PaperclipIcon />
                    </button>
                    <span
                      className="ms-auto hidden gap-0.5 @[681px]:inline-flex"
                      aria-hidden="true"
                    >
                      <kbd className="grid h-5 min-w-5 place-items-center rounded-[4px] bg-muted px-[5px] font-sans text-[12px] font-normal leading-4 text-muted-foreground">
                        ⌘
                      </kbd>
                      <kbd className="grid h-5 min-w-5 place-items-center rounded-[4px] bg-muted px-[5px] font-sans text-[12px] font-normal leading-4 text-muted-foreground">
                        Enter
                      </kbd>
                    </span>
                    <button
                      type="button"
                      className={cn(PRIMARY_BTN_CLASS, "ms-auto @[681px]:ms-0")}
                      onClick={add}
                      disabled={!draft.trim() && !files.length}
                    >
                      Add context
                    </button>
                  </div>
                </div>
              </div>

              {shown.length > 0 ? (
                <ol data-slot="client-context-timeline" className="m-0 mt-8 list-none p-0">
                  {shown.map((e) => (
                    <Item
                      key={e.id}
                      entry={e}
                      fresh={e.id === fresh}
                      query={query}
                      reports={reportNames}
                      mine={"author" in e && e.author.name === me.name}
                      onReport={showReport}
                      onRemove={(byKeyboard) => remove(e.id, byKeyboard)}
                    />
                  ))}
                </ol>
              ) : (
                <div className="mt-8 px-4 py-6 text-center wrap-anywhere text-muted-foreground">
                  {entries.length === 0 ? (
                    <p className="m-0">No context yet – add the first goal or file above.</p>
                  ) : (
                    <p className="m-0">
                      Nothing matches{query ? ` “${query}”` : ""}
                      {filter !== "all" ? ` in ${kindLabels[filter].toLowerCase()}` : ""}.{" "}
                      <button
                        type="button"
                        className="m-0 cursor-pointer border-0 bg-transparent p-0 font-inherit font-medium text-foreground underline decoration-muted-foreground/40 underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [-webkit-tap-highlight-color:transparent]"
                        onClick={() => {
                          setQuery("");
                          setFilter("all");
                        }}
                      >
                        Show everything
                      </button>
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {tab === "reports" &&
            (client.reports.length ? (
              <ul className="-mx-1 m-0 grid list-none gap-1 p-0 @[681px]:-mx-2">
                {client.reports.map((r) => {
                  const open = openReport === r.name;
                  const busy = regenerating === r.name;
                  return (
                    <li
                      key={r.name}
                      className={cn(
                        "rounded-md transition-colors duration-200 motion-reduce:transition-none",
                        open && "bg-muted/70",
                      )}
                      data-open={open || undefined}
                    >
                      <button
                        type="button"
                        className={cn(
                          "m-0 flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-md border-0 bg-transparent p-2 font-inherit transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
                          !open && "hover:bg-muted/70",
                        )}
                        aria-expanded={open}
                        onClick={() => setOpenReport(open ? null : r.name)}
                      >
                        <span className="grid size-8 flex-none place-items-center rounded-md bg-card text-muted-foreground shadow-xs ring-1 ring-border/70">
                          <ChartIcon />
                        </span>
                        <span className="grid min-w-0 flex-1 text-start">
                          <strong
                            className="overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground"
                            title={r.name}
                          >
                            {r.name}
                          </strong>
                          {(busy || reportTimes[`${client.id}:${r.name}`] || r.when) && (
                            <span className="wrap-anywhere text-[12px] leading-4 text-muted-foreground">
                              {busy
                                ? "Regenerating…"
                                : `Generated ${reportTimes[`${client.id}:${r.name}`] ?? r.when}`}
                            </span>
                          )}
                        </span>
                        <span
                          className={cn(
                            "grid w-4 flex-none place-items-center text-muted-foreground transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0.24,1)] [&>svg]:size-3 motion-reduce:transition-none",
                            open && "rotate-180",
                          )}
                        >
                          <ChevronIcon />
                        </span>
                      </button>
                      <div
                        className={cn(
                          "grid transition-[grid-template-rows] duration-[320ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                        )}
                        inert={!open || undefined}
                      >
                        <div className="min-h-0 overflow-hidden pe-2 ps-2 @[681px]:ps-[52px]">
                          {r.summary && (
                            <p className="m-0 leading-5 wrap-anywhere text-muted-foreground">
                              {r.summary}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-2 pt-3 pb-4">
                            <button
                              type="button"
                              className={CHIP_BTN_CLASS}
                              onClick={() => mentionInContext(r.name)}
                            >
                              <AtIcon />
                              Mention in context
                            </button>
                            <button
                              type="button"
                              className={CHIP_BTN_CLASS}
                              onClick={() => regenerate(r.name)}
                              disabled={busy}
                            >
                              <span
                                data-slot="spin"
                                className={cn(
                                  "grid text-muted-foreground",
                                  busy &&
                                    "[&>svg]:motion-safe:animate-[spin_900ms_linear_infinite]",
                                )}
                                data-spinning={busy || undefined}
                              >
                                <RefreshIcon />
                              </span>
                              {busy ? "Regenerating…" : "Regenerate"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="px-4 py-6 text-center wrap-anywhere text-muted-foreground">
                <p className="m-0">
                  No reports yet. Connect the books under Settings to generate the first one.
                </p>
              </div>
            ))}

          {tab === "financials" && !client.kpis.length && (
            <div className="px-4 py-6 text-center wrap-anywhere text-muted-foreground">
              <p className="m-0">
                No figures yet. Connect the books under Settings to see them here.
              </p>
            </div>
          )}

          {tab === "financials" && client.kpis.length > 0 && (
            <ul className="-mx-1 m-0 grid list-none gap-1 p-0 @[681px]:-mx-2">
              {client.kpis.map((k, i) => {
                const isActive = metric === k.label;
                return (
                  <li key={`${i}-${k.label}`} data-active={isActive || undefined}>
                    <button
                      type="button"
                      className={cn(
                        "m-0 flex min-h-14 w-full cursor-pointer items-center gap-4 rounded-md border-0 bg-transparent p-2 font-inherit transition-colors duration-200 hover:bg-muted/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
                        isActive && "bg-muted",
                      )}
                      onClick={() => setMetric(isActive ? null : k.label)}
                      aria-pressed={isActive}
                    >
                      <span className="grid min-w-0 flex-1 text-start">
                        <strong
                          className="overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground"
                          title={k.label}
                        >
                          {k.label}
                        </strong>
                        {k.previous && (
                          <span className="wrap-anywhere text-[12px] leading-4 text-muted-foreground">
                            Previous month {k.previous}
                          </span>
                        )}
                      </span>
                      <Spark points={k.points} delay={0} wide className="hidden @[681px]:block" />
                      <span className="grid min-w-[84px] flex-none justify-items-end gap-0.5">
                        <strong className="text-[13px] font-medium leading-5 whitespace-nowrap tabular-nums text-foreground">
                          {k.value}
                        </strong>
                        {k.value !== "–" && Number.isFinite(k.delta) && (
                          <span
                            data-trend={k.delta >= 0 ? "up" : "down"}
                            className={cn(
                              "inline-flex h-5 items-center rounded-[5px] px-1.5 text-[12px] font-medium leading-4 whitespace-nowrap tabular-nums forced-colors:border forced-colors:border-[CanvasText]",
                              k.delta >= 0
                                ? "bg-success-soft text-success"
                                : "bg-destructive-soft text-destructive",
                            )}
                          >
                            {k.delta >= 0 ? "+" : "−"}
                            {deltaFormat.format(Math.abs(k.delta))}%
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {tab === "settings" && (
            <ul className="-mx-1 m-0 grid list-none gap-1 p-0 @[681px]:-mx-2">
              <li className="flex min-h-14 items-center gap-3 p-2">
                <span className="grid flex-none">
                  <StripeMark className="size-8" />
                </span>
                <span className="grid min-w-0 flex-1 text-start">
                  <strong className="overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground">
                    Stripe
                  </strong>
                  <span className="wrap-anywhere text-[12px] leading-4 text-muted-foreground">
                    {stripeOn ? "Revenue and payouts sync every hour" : "Not connected"}
                  </span>
                </span>
                <button type="button" className={CHIP_BTN_CLASS} onClick={toggleStripe}>
                  {stripeOn ? "Disconnect" : "Connect"}
                </button>
              </li>
              {(
                [
                  [
                    "ai",
                    "Use context in AI answers",
                    "Notes and files are read before every answer",
                    true,
                  ],
                  [
                    "digest",
                    "Daily digest",
                    "A short email when new context or files arrive",
                    false,
                  ],
                  [
                    "share",
                    "Share reports with the client",
                    "Generated reports show up in their portal",
                    false,
                  ],
                ] as const
              ).map(([key, label, hint, fallback]) => {
                const on = setting(key, fallback);
                return (
                  <li key={key} className="flex min-h-14 items-center gap-3 p-2">
                    <span className="grid min-w-0 flex-1 text-start">
                      <strong className="overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground">
                        {label}
                      </strong>
                      <span className="wrap-anywhere text-[12px] leading-4 text-muted-foreground">
                        {hint}
                      </span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={label}
                      className="relative m-0 h-5 w-8 flex-none cursor-pointer rounded-full border-0 bg-input p-0 transition-colors duration-200 aria-[checked=true]:bg-info focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:h-6 [@media(pointer:coarse)]:w-10 forced-colors:border forced-colors:border-[CanvasText] forced-colors:aria-[checked=true]:bg-[Highlight]"
                      onClick={() =>
                        setSettings((s) => ({ ...s, [client.id]: { ...s[client.id], [key]: !on } }))
                      }
                    >
                      <span
                        className={cn(
                          "pointer-events-none absolute top-0.5 start-0.5 size-4 rounded-full bg-white shadow-[0_0_0_0.5px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.18)] transition-transform duration-[260ms] ease-[cubic-bezier(0.34,1.2,0.64,1)] [--knob-x:12px] motion-reduce:transition-none [@media(pointer:coarse)]:size-5 [@media(pointer:coarse)]:[--knob-x:16px]",
                          on &&
                            "translate-x-[var(--knob-x)] [&:dir(rtl)]:-translate-x-[var(--knob-x)]",
                        )}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function Item({
  entry,
  fresh,
  query,
  reports,
  mine,
  onReport,
  onRemove,
}: {
  entry: ContextEntry;
  fresh: boolean;
  query: string;
  reports: string[];
  mine: boolean;
  onReport: (name: string) => void;
  onRemove: (byKeyboard: boolean) => void;
}) {
  const hl = (text: string) => highlight(text, query);
  const reportLink = (name: string) =>
    reports.includes(name) ? (
      <button
        type="button"
        className={cn(
          REF_CLASS,
          "m-0 cursor-pointer border-0 bg-transparent p-0 font-inherit text-start hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [-webkit-tap-highlight-color:transparent]",
        )}
        onClick={() => onReport(name)}
      >
        {hl(name)}
      </button>
    ) : (
      <span className={REF_CLASS}>{hl(name)}</span>
    );

  return (
    <li
      data-slot="client-context-item"
      className={cn(
        "group/item grid grid-cols-[28px_minmax(0,1fr)] gap-3 pb-6 last:pb-0",
        fresh &&
          "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:duration-[520ms] motion-safe:ease-[var(--ui-ease)]",
      )}
      data-fresh={fresh || undefined}
    >
      <span
        className={cn(
          "grid size-7 place-items-center rounded-md text-muted-foreground",
          entry.kind === "integration"
            ? "bg-transparent shadow-none"
            : "bg-card shadow-xs ring-1 ring-border/70 [&>svg]:size-3.5",
        )}
        data-kind={entry.kind}
      >
        {entry.kind === "integration" ? <StripeMark /> : <KindIcon kind={entry.kind} />}
      </span>
      <div className="min-w-0 pt-1">
        <div className="flex min-h-5 flex-wrap items-start gap-x-2 gap-y-0 leading-5 text-muted-foreground @[681px]:flex-nowrap">
          {entry.kind === "integration" ? (
            <span className="min-w-0 flex-[1_1_calc(100%-28px)] wrap-anywhere @[681px]:flex-[0_1_auto]">
              {entry.connected ? "Connected " : "Disconnected "}
              <strong className="font-medium text-foreground">{hl(entry.app)}</strong>
            </span>
          ) : (
            <>
              <Avatar person={entry.author} size={20} />
              <span className="min-w-0 flex-[1_1_calc(100%-28px)] wrap-anywhere @[681px]:flex-[0_1_auto]">
                <strong className="font-medium text-foreground">{hl(entry.author.name)}</strong>
                {entry.kind === "note" && " added context"}
                {entry.kind === "report" && <> generated {reportLink(entry.report)}</>}
                {entry.kind === "files" && (
                  <>
                    {" added "}
                    {entry.files.map((f, i) => (
                      <span
                        key={`${i}-${f.name}`}
                        className="whitespace-normal @[681px]:whitespace-nowrap"
                      >
                        {i > 0 && (i === entry.files.length - 1 ? " and " : ", ")}
                        <FileIcon type={f.type} />
                        <span className={cn(REF_CLASS, "whitespace-normal wrap-anywhere")}>
                          {hl(f.name)}
                        </span>
                      </span>
                    ))}
                  </>
                )}
              </span>
            </>
          )}
          {entry.when && (
            <span className="order-3 ms-7 flex-none text-[12px] whitespace-nowrap text-muted-foreground @[681px]:order-none @[681px]:ms-0">
              {entry.when}
            </span>
          )}
          {mine && (
            <button
              type="button"
              className="m-0 -mt-0.5 -me-1 ms-auto grid size-6 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground opacity-0 transition-[opacity,background-color,color] duration-150 group-hover/item:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg]:size-3.5 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(hover:none)]:opacity-100 [@media(pointer:coarse)]:-mt-1.5 [@media(pointer:coarse)]:size-8 [@media(pointer:coarse)]:opacity-100"
              aria-label="Remove entry"
              onClick={(e) => onRemove(e.detail === 0)}
            >
              <TrashIcon />
            </button>
          )}
        </div>
        {(entry.kind === "note" || (entry.kind === "files" && entry.text)) && (
          <div className="mt-1.5 leading-5 wrap-anywhere text-foreground">
            {withMentions(entry.text ?? "", reports, query, onReport)}
          </div>
        )}
      </div>
    </li>
  );
}

function withMentions(
  text: string,
  reports: string[],
  query: string,
  onReport: (name: string) => void,
) {
  if (!reports.length) return highlight(text, query);
  const names = [...reports].sort((a, b) => b.length - a.length).map(escapeRe);
  return text.split(new RegExp(`(@(?:${names.join("|")}))`, "g")).map((part, i) => {
    const name = part.startsWith("@") ? part.slice(1) : "";
    return reports.includes(name) ? (
      <button
        key={i}
        type="button"
        className="mx-[1px] inline-flex h-5 max-w-full cursor-pointer items-center gap-1 rounded-[5px] border-0 bg-info-soft ps-[5px] pe-1.5 align-top font-inherit font-medium leading-5 whitespace-nowrap text-info transition-colors duration-150 hover:bg-info/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg]:size-3 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
        title={name}
        onClick={() => onReport(name)}
      >
        <DocIcon />
        <span className="min-w-0 overflow-hidden text-ellipsis">{name}</span>
      </button>
    ) : (
      <span key={i}>{highlight(part, query)}</span>
    );
  });
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function highlight(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  return text.split(new RegExp(`(${escapeRe(q)})`, "ig")).map((p, i) =>
    p.toLowerCase() === q.toLowerCase() ? (
      <mark key={i} className="rounded-[3px] bg-info/20 text-inherit dark:bg-info/30">
        {p}
      </mark>
    ) : (
      p
    ),
  );
}

const matches = (e: ContextEntry, q: string) => {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  const hay = [
    "author" in e ? e.author.name : "",
    e.kind === "note" ? e.text : "",
    e.kind === "files" ? `${e.text ?? ""} ${e.files.map((f) => f.name).join(" ")}` : "",
    e.kind === "report" ? e.report : "",
    e.kind === "integration" ? e.app : "",
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(s);
};

function Mark({ client, size }: { client: ContextClient; size: number }) {
  return (
    <span
      className={cn(
        "grid flex-none place-items-center font-medium leading-none shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.1)] dark:shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.12)]",
        size <= 20 ? "rounded-[5px]" : "rounded-[28%]",
      )}
      style={{
        width: size,
        height: size,
        background: client.mark.bg,
        color: client.mark.fg,
        fontSize: size * 0.5,
      }}
      aria-hidden="true"
    >
      {client.mark.letter || initial(client.name)}
    </span>
  );
}

function Avatar({
  person,
  size,
  className,
}: {
  person: ContextPerson;
  size: number;
  className?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return person.avatar && failed !== person.avatar ? (
    <img
      className={cn(
        "block flex-none rounded-full object-cover shadow-[0_0_0_0.5px_var(--border)]",
        className,
      )}
      src={person.avatar}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      onError={() => setFailed(person.avatar ?? null)}
    />
  ) : (
    <span
      className={cn(
        "grid flex-none place-items-center rounded-full bg-muted font-medium leading-none text-muted-foreground shadow-[0_0_0_0.5px_var(--border)]",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.45 }}
      aria-hidden="true"
    >
      {initial(person.name)}
    </span>
  );
}

function FitValue({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = "";
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth + 1 && size > 13) {
        size -= 1;
        el.style.fontSize = `${size}px`;
      }
    };
    fit();

    document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(el.parentElement ?? el);
    return () => ro.disconnect();
  }, [value]);
  return (
    <span
      ref={ref}
      className="max-w-full text-[20px] font-medium leading-7 tracking-[-0.2px] whitespace-nowrap tabular-nums text-foreground"
    >
      {value}
    </span>
  );
}

function Spark({
  points,
  delay,
  wide = false,
  className,
}: {
  points: number[];
  delay: number;
  wide?: boolean;
  className?: string;
}) {
  const w = wide ? 96 : 64;
  const h = 24;

  points = points.filter(Number.isFinite);
  const svgClass = cn(
    "block h-[22px] flex-none overflow-visible text-info",
    wide ? "mb-0 w-[84px]" : "mb-[3px] w-14",
    className,
  );
  if (points.length < 2)
    return (
      <svg
        className={svgClass}
        data-wide={wide || undefined}
        viewBox={`0 0 ${w} ${h}`}
        aria-hidden="true"
      />
    );
  const min = Math.min(...points);
  const max = Math.max(...points);
  const xy = points.map((p, i) => [
    (i / (points.length - 1)) * (w - 4) + 2,
    h - 3 - ((p - min) / (max - min || 1)) * (h - 6),
  ]);
  const d = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const [lx, ly] = xy[xy.length - 1];
  return (
    <svg
      className={svgClass}
      data-wide={wide || undefined}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden="true"
    >
      <path
        d={d}
        pathLength={1}
        className="fill-none stroke-current [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round] [vector-effect:non-scaling-stroke] [stroke-dasharray:1] [stroke-dashoffset:1] motion-safe:animate-[stroke-to-zero_800ms_cubic-bezier(0.32,0.72,0.24,1)_forwards] motion-reduce:[stroke-dashoffset:0]"
        style={{ animationDelay: `${delay}ms` }}
      />
      <circle
        cx={lx}
        cy={ly}
        r="2.25"
        className="fill-card stroke-current [stroke-width:1.5] motion-safe:animate-[fade-in_240ms_ease_both]"
        style={{ animationDelay: `${delay + 520}ms` }}
      />
    </svg>
  );
}

function FileIcon({ type, className }: { type: ContextFile["type"]; className?: string }) {
  const color = {
    pdf: "var(--destructive)",
    xlsx: "var(--success)",
    csv: "var(--ui-cyan)",
    doc: "var(--info)",
  }[type];
  return (
    <svg
      className={cn("ms-0.5 me-1 inline-block h-3.5 w-3 align-[-2px]", className)}
      viewBox="0 0 16 18"
      aria-label={type.toUpperCase()}
    >
      <path
        d="M3 1.5h6.5l4 4v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Z"
        fill="var(--card)"
        stroke="var(--input)"
      />
      <path d="M9.5 1.5v3a1 1 0 0 0 1 1h3" fill="none" stroke="var(--input)" />
      <rect x="0.5" y="9.5" width="10" height="5" rx="1.5" fill={color} />
    </svg>
  );
}

const StripeMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={cn("block size-7", className)} aria-label="Stripe">
    <rect width="24" height="24" rx="6" fill="#635BFF" />
    <path
      fill="#fff"
      transform="translate(5 5) scale(0.5833)"
      d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z"
    />
  </svg>
);

const Svg = ({ children }: { children: ReactNode }) => (
  <svg
    className="block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.5]"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    {children}
  </svg>
);
const PlusIcon = () => (
  <Svg>
    <path d="M12 4v16M4 12h16" />
  </Svg>
);
const ChevronsIcon = () => (
  <Svg>
    <path d="m8 9 4-4 4 4M8 15l4 4 4-4" />
  </Svg>
);
const ChevronIcon = () => (
  <Svg>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);
const CheckIcon = () => (
  <Svg>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Svg>
);
const CloseIcon = () => (
  <Svg>
    <path d="M18 6 6 18M6 6l12 12" />
  </Svg>
);
const RefreshIcon = () => (
  <Svg>
    <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" />
  </Svg>
);
const SearchIcon = () => (
  <Svg>
    <circle cx="11" cy="11" r="7" />
    <path d="m16.5 16.5 4 4" />
  </Svg>
);
const FilterIcon = () => (
  <Svg>
    <path d="M4 7h16M7 12h10M10 17h4" />
  </Svg>
);
const PaperclipIcon = () => (
  <Svg>
    <path d="m20 11.5-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L15 7" />
  </Svg>
);
const NoteIcon = () => (
  <Svg>
    <path d="M8 13h8M8 9h5M4.5 5.5A2 2 0 0 1 6.5 3.5h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H10l-5.5 4v-15Z" />
  </Svg>
);
const ChartIcon = () => (
  <Svg>
    <path d="M7 17v-5M12 17V7M17 17v-3M3.5 12c0-4 0-6 1.25-7.25S8 3.5 12 3.5s6 0 7.25 1.25S20.5 8 20.5 12s0 6-1.25 7.25S16 20.5 12 20.5s-6 0-7.25-1.25S3.5 16 3.5 12Z" />
  </Svg>
);
const FolderIcon = () => (
  <Svg>
    <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-10Z" />
  </Svg>
);
const PlugIcon = () => (
  <Svg>
    <path d="M9 3.5v4M15 3.5v4M6.5 7.5h11v3a5.5 5.5 0 0 1-11 0v-3ZM12 16v4.5" />
  </Svg>
);
const ListIcon = () => (
  <Svg>
    <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
  </Svg>
);
const DocIcon = () => (
  <Svg>
    <path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10.5a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5ZM14 3.5V8h4" />
  </Svg>
);
const AtIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="3.5" />
    <path d="M15.5 12v1.5a2.5 2.5 0 0 0 5 0V12a8.5 8.5 0 1 0-3.4 6.8" />
  </Svg>
);
const TrashIcon = () => (
  <Svg>
    <path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l.8 12a1.5 1.5 0 0 0 1.5 1.5h6.4a1.5 1.5 0 0 0 1.5-1.5l.8-12M10 11v5M14 11v5" />
  </Svg>
);

function KindIcon({ kind }: { kind: "all" | Kind }) {
  if (kind === "note") return <NoteIcon />;
  if (kind === "report") return <ChartIcon />;
  if (kind === "files") return <FolderIcon />;
  if (kind === "integration") return <PlugIcon />;
  return <ListIcon />;
}
