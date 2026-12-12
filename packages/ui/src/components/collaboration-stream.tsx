"use client";
import { useSchedule } from "../internal/use-schedule";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type StreamKind = "ask" | "reply" | "handoff" | "share" | "question" | "spawn";

export type StreamAgent = {
  id: string;
  name: string;
  model?: string;
  avatar?: ReactNode;
};

export type StreamAttachment = {
  label: string;
  kind?: "file" | "folder" | "table" | "tool" | "link";
  preview?: string;
  meta?: string;
};

export type StreamMessage = {
  id: string;
  from: string;
  to: string | string[];
  kind: StreamKind;
  text: string;
  at?: string;
  replyTo?: string;
  typing?: boolean;
  attachments?: StreamAttachment[];
  details?: StreamDetails;
};

export type StreamDetails = {
  facts?: { label: string; value: ReactNode }[];
  items?: { label: string; detail?: string; icon?: ReactNode }[];
};

export type CollaborationStreamProps = {
  agents: StreamAgent[];
  messages: StreamMessage[];
  task?: string;
  live?: boolean;
  selected?: string | null;
  onSelectedChange?: (id: string | null) => void;
  focusAgent?: string | null;
  onFocusAgentChange?: (id: string | null) => void;
  maxHeight?: number;
  onSend?: (message: { text: string; to: string[]; replyTo?: string }) => void;
  placeholder?: string;
  logos?: Record<string, ReactNode>;
  title?: string;
  className?: string;
};

const YOU = "you";

const toList = (to: string | string[]) => (Array.isArray(to) ? to : [to]);

const FULL = [1, 1, 1, 1, 1, 1, 1, 1, 1];

const MAX_TO = 3;

const middle = (label: string, max = 40) => {
  if (label.length <= max) return label;
  const tail = Math.min(16, Math.floor(max / 2.5));
  return `${label.slice(0, max - tail - 1).trimEnd()}…${label.slice(-tail)}`;
};

const COLORS = [
  "var(--info)",
  "var(--ui-violet)",
  "var(--ui-cyan)",
  "var(--chart-1)",
  "var(--success)",
  "var(--ui-pink)",
];

const FolderIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M1.4 3.1c0-.72.58-1.3 1.3-1.3h1.72c.38 0 .73.19.94.5l.6.9h3.34c.72 0 1.3.58 1.3 1.3V6H1.4Z"
      fill="currentColor"
    />
    <path
      d="M1 6.95C.86 6.3 1.36 5.7 2.02 5.7h7.96c.66 0 1.16.6 1.02 1.25l-.5 2.4a1.3 1.3 0 0 1-1.27 1.05H2.77A1.3 1.3 0 0 1 1.5 9.35Z"
      fill="currentColor"
      opacity="0.45"
    />
  </svg>
);

const FileIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M3.3 1h3.9L10 3.8v6.4c0 .72-.58 1.3-1.3 1.3H3.3c-.72 0-1.3-.58-1.3-1.3V2.3C2 1.58 2.58 1 3.3 1Z"
      fill="currentColor"
      opacity="0.45"
    />
    <path d="M7.2 1v1.8c0 .55.45 1 1 1H10Z" fill="currentColor" />
    <path d="M4 6.6h4M4 8.6h2.6" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
  </svg>
);

const TableIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M3.3 1h3.9L10 3.8v6.4c0 .72-.58 1.3-1.3 1.3H3.3c-.72 0-1.3-.58-1.3-1.3V2.3C2 1.58 2.58 1 3.3 1Z"
      fill="currentColor"
      opacity="0.45"
    />
    <path d="M7.2 1v1.8c0 .55.45 1 1 1H10Z" fill="currentColor" />
    <rect x="3.4" y="5.6" width="2.3" height="1.6" rx="0.4" fill="currentColor" />
    <rect x="6.3" y="5.6" width="2.3" height="1.6" rx="0.4" fill="currentColor" />
    <rect x="3.4" y="7.8" width="2.3" height="1.6" rx="0.4" fill="currentColor" />
    <rect x="6.3" y="7.8" width="2.3" height="1.6" rx="0.4" fill="currentColor" />
  </svg>
);

const LinkIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M5.2 7.6 4.4 8.4a1.9 1.9 0 0 1-2.7-2.7l1.6-1.6a1.9 1.9 0 0 1 2.7 0"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      opacity="0.5"
    />
    <path
      d="M6.8 4.4l.8-.8a1.9 1.9 0 0 1 2.7 2.7L8.7 7.9a1.9 1.9 0 0 1-2.7 0"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
  </svg>
);

const ToolIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M3.8 3.6 1.6 6l2.2 2.4M8.2 3.6 10.4 6 8.2 8.4"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M6.9 2.8 5.1 9.2"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      opacity="0.5"
    />
  </svg>
);

function Preview({ a }: { a: StreamAttachment }) {
  const kind = kindOf(a);
  if (!a.preview)
    return <p className="m-0 py-5 text-center text-muted-foreground">No preview for {a.label}</p>;
  if (kind === "table") {
    const [head, ...rows] = a.preview
      .trim()
      .split("\n")
      .map((r) => r.split(","));
    return (
      <table className="min-w-full border-collapse text-[12.5px] tabular-nums [&_td]:py-[7px] [&_td]:pe-2.5 [&_td]:whitespace-nowrap [&_td]:text-foreground/75 [&_td]:shadow-[inset_0_0.5px_0_var(--border)] [&_td:first-child]:font-medium [&_td:first-child]:text-foreground [&_th]:pe-2.5 [&_th]:pb-1.5 [&_th]:text-start [&_th]:text-[11.5px] [&_th]:font-medium [&_th]:whitespace-nowrap [&_th]:text-muted-foreground">
        <thead>
          <tr>
            {head.map((c, i) => (
              <th key={i}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, k) => (
                <td key={k}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  if (kind === "folder")
    return (
      <ul className="m-0 grid list-none gap-0.5 p-0 font-mono text-xs [&_li]:flex [&_li]:h-[26px] [&_li]:items-center [&_li]:gap-2 [&_li]:text-foreground/75 [&_svg]:flex-none [&_svg]:text-muted-foreground">
        {a.preview
          .trim()
          .split("\n")
          .map((line, i) => {
            const Icon = /\/$/.test(line) ? FolderIcon : FileIcon;
            return (
              <li key={i}>
                <Icon />
                {line}
              </li>
            );
          })}
      </ul>
    );

  if (/\.md$/i.test(a.label))
    return (
      <div className="m-0 font-inherit whitespace-pre-wrap wrap-anywhere text-foreground/75 [&_p]:m-0">
        {a.preview
          .trim()
          .split("\n")
          .filter((line, i, all) => line || !/^#/.test(all[i - 1] ?? ""))
          .map((line, i) => {
            const h = /^#{1,3}\s+(.*)$/.exec(line);
            return h ? (
              <p key={i} className="mb-1! text-sm font-semibold text-foreground">
                {h[1]}
              </p>
            ) : (
              <p key={i}>{line || "\u00a0"}</p>
            );
          })}
      </div>
    );
  return (
    <pre
      className="m-0 font-inherit whitespace-pre-wrap wrap-anywhere text-foreground/75 data-[code]:font-mono data-[code]:text-xs data-[code]:leading-[19px]"
      data-code={/\.(tsx?|jsx?|json|css|py)$/i.test(a.label) || kind === "tool" ? "" : undefined}
    >
      {a.preview.trim()}
    </pre>
  );
}

const kindOf = (a: StreamAttachment) =>
  a.kind ??
  (/\/$/.test(a.label) ? "folder" : /\.(csv|tsv|xlsx?)$/i.test(a.label) ? "table" : "file");
const ATTACH = {
  file: FileIcon,
  folder: FolderIcon,
  table: TableIcon,
  tool: ToolIcon,
  link: LinkIcon,
} as const;

export function CollaborationStream({
  agents,
  messages,
  task,
  live = false,
  selected: selectedProp,
  onSelectedChange,
  focusAgent: focusProp,
  onFocusAgentChange,
  maxHeight = 520,
  logos,
  onSend,
  placeholder = "Message the agents – @ to name one",
  title = "Agent chat",
  className,
}: CollaborationStreamProps) {
  const schedule = useSchedule();

  const byId = new Map<string, StreamAgent>([
    ...agents.map((a) => [a.id, a] as const),
    [YOU, { id: YOU, name: "You" }],
  ]);
  const nameOf = (id: string) => (id === "all" ? "everyone" : (byId.get(id)?.name ?? id));

  const Mark = ({
    id,
    busy,
    className: markClass,
  }: {
    id: string;
    busy?: boolean;
    className?: string;
  }) => {
    const a = byId.get(id);
    if (a?.avatar)
      return (
        <span
          className={cn(
            "grid size-4 flex-none place-items-center [&>svg]:size-3.5",
            busy && "motion-safe:[animation:pulse-soft_1200ms_ease-in-out_infinite]",
            markClass,
          )}
          data-busy={busy ? "" : undefined}
          aria-hidden="true"
        >
          {a.avatar}
        </span>
      );
    const cells = id === YOU ? FULL : pixelPattern(id);
    const index = agents.findIndex((x) => x.id === id);
    return (
      <span
        className={cn(
          "grid size-4 flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]",
          markClass,
        )}
        data-busy={busy ? "" : undefined}
        data-you={id === YOU ? "" : undefined}
        style={
          { "--mark-c": index < 0 ? undefined : COLORS[index % COLORS.length] } as CSSProperties
        }
        aria-hidden="true"
      >
        {cells.map((on, i) => (
          <i
            key={i}
            data-on={on ? "" : undefined}
            className={cn(
              "rounded-[0.75px] transition-opacity duration-[240ms] motion-reduce:transition-none",
              id === YOU ? "bg-foreground" : "bg-[var(--mark-c,var(--muted-foreground))]",
              on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
              busy && "motion-safe:[animation:blink_1.2s_ease-in-out_infinite_both]",
            )}
            style={{ animationDelay: `${WAVE[i]}ms` }}
          />
        ))}
      </span>
    );
  };

  const names = Object.keys(logos ?? {}).sort((a, b) => b.length - a.length);
  const escape = (n: string) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const nameRe = names.length ? new RegExp(`\\b(${names.map(escape).join("|")})\\b`, "g") : null;
  const withLogos = (text: string): ReactNode => {
    if (!nameRe || !logos) return text;
    const parts = text.split(nameRe);
    return parts.map((part, k) =>
      k % 2 ? (
        <span key={k} className="inline-flex items-baseline gap-1 whitespace-nowrap">
          <span
            className="inline-grid size-4 translate-y-px self-center place-items-center rounded-[4px] bg-card shadow-xs ring-1 ring-border/70 [&>svg]:size-2.5"
            aria-hidden="true"
          >
            {logos[part]}
          </span>
          {part}
        </span>
      ) : (
        part
      ),
    );
  };

  const [innerSel, setInnerSel] = useState<string | null>(null);
  const selected = selectedProp === undefined ? innerSel : selectedProp;
  const setSelected = (id: string | null) => {
    setInnerSel(id);
    onSelectedChange?.(id);
  };
  const [innerFocus, setInnerFocus] = useState<string | null>(null);
  const focusAgent = focusProp === undefined ? innerFocus : focusProp;
  const setFocusAgent = (id: string | null) => {
    setInnerFocus(id);
    onFocusAgentChange?.(id);
  };

  const byMsg = new Map(messages.map((m) => [m.id, m]));
  const picked = selected && byMsg.has(selected) ? selected : null;
  const involves = (m: StreamMessage, id: string) =>
    m.from === id || toList(m.to).includes(id) || (toList(m.to).includes("all") && m.from !== id);
  const keeps = (m: StreamMessage) =>
    picked ? m.id === picked : focusAgent ? involves(m, focusAgent) : true;
  const picking = !!picked || !!focusAgent;

  const scrollRef = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(true);
  const [missed, setMissed] = useState(0);
  const lastCount = useRef(messages.length);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const added = messages.length - lastCount.current;
    lastCount.current = messages.length;
    if (!el) return;
    if (atEnd)
      el.scrollTo({ top: el.scrollHeight, behavior: reduced() || added <= 0 ? "auto" : "smooth" });
    else if (added > 0) setMissed((n) => n + added);
  }, [messages.length, messages.at(-1)?.typing]);
  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const end = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    setAtEnd(end);
    if (end) setMissed(0);
  };
  const toEnd = () => {
    const el = scrollRef.current;
    el?.scrollTo({ top: el.scrollHeight, behavior: reduced() ? "auto" : "smooth" });
    setMissed(0);
  };

  const rowEls = useRef(new Map<string, HTMLDivElement>());
  const [active, setActive] = useState<string | null>(null);
  const activeId = active && byMsg.has(active) ? active : messages.at(-1)?.id;
  const onRowKey = (e: KeyboardEvent<HTMLDivElement>, i: number) => {
    const to =
      e.key === "ArrowDown"
        ? i + 1
        : e.key === "ArrowUp"
          ? i - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? messages.length - 1
              : -2;
    if (to !== -2) {
      e.preventDefault();
      const m = messages[Math.max(0, Math.min(messages.length - 1, to))];
      setActive(m.id);
      rowEls.current.get(m.id)?.focus();
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const id = messages[i].id;
      setFocusAgent(null);
      setSelected(selected === id ? null : id);
    }
    if (e.key === "Escape" && picking) {
      e.preventDefault();
      setSelected(null);
      setFocusAgent(null);
    }
  };

  const [flash, setFlash] = useState<string | null>(null);
  const jumpTo = (id: string) => {
    const el = rowEls.current.get(id);
    if (!el) return;
    el.scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" });
    setActive(id);
    setFlash(id);
    schedule.delay(() => setFlash((f) => (f === id ? null : f)), 1400);
  };

  const seen = useRef(new Set<string>());
  const mounted = useRef(false);
  const fresh = new Set(
    mounted.current ? messages.filter((m) => !seen.current.has(m.id)).map((m) => m.id) : [],
  );
  useLayoutEffect(() => {
    mounted.current = true;
    for (const m of messages) seen.current.add(m.id);
  });

  const rootRef = useRef<HTMLDivElement>(null);

  const previewRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [preview, setPreview] = useState<{ a: StreamAttachment; m: StreamMessage } | null>(null);
  const openPreview = (a: StreamAttachment, m: StreamMessage, el: HTMLElement) => {
    opener.current = el;
    setPreview({ a, m });
  };
  const closePreview = () => {
    setPreview(null);
    opener.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (preview)
      previewRef.current
        ?.querySelector<HTMLElement>('[data-slot="collaboration-stream-preview-close"]')
        ?.focus({ preventScroll: true });
  }, [preview]);
  useEffect(() => {
    if (!picking) return;
    const away = (e: PointerEvent) => {
      const t = getEventTarget(e) as Node;
      if (previewRef.current?.contains(t)) return;
      if (picked && !rowEls.current.get(picked)?.contains(t)) setSelected(null);
      if (rootRef.current && !rootRef.current.contains(t)) setFocusAgent(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  });

  const tabsRef = useRef<HTMLDivElement>(null);
  const [tabStop, setTabStop] = useState<string | null>(null);
  const [tabsMore, setTabsMore] = useState("");
  const readTabs = () => {
    const el = tabsRef.current;
    if (!el) return;
    const start = el.scrollLeft > 1;
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setTabsMore(start && end ? "both" : start ? "start" : end ? "end" : "");
  };
  useEffect(() => {
    const el = tabsRef.current;
    if (!el) return;
    readTabs();
    const ro = new ResizeObserver(readTabs);
    ro.observe(el);
    return () => ro.disconnect();
  });
  const onTabsKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const tabs = [
      ...(tabsRef.current?.querySelectorAll<HTMLButtonElement>(
        '[data-slot="collaboration-stream-tab"]',
      ) ?? []),
    ];
    const i = tabs.indexOf(getActiveElement() as HTMLButtonElement);
    const rtl = tabsRef.current && getComputedStyle(tabsRef.current).direction === "rtl";
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? tabs.length - 1
          : e.key === (rtl ? "ArrowLeft" : "ArrowRight")
            ? i + 1
            : e.key === (rtl ? "ArrowRight" : "ArrowLeft")
              ? i - 1
              : null;
    if (next === null || i < 0) return;
    e.preventDefault();
    const t = tabs[Math.max(0, Math.min(tabs.length - 1, next))];
    t.focus();
    t.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  const answered = new Set(
    messages.filter((m) => m.from === YOU && m.replyTo).map((m) => m.replyTo),
  );
  const needsYou = (m: StreamMessage) =>
    m.kind === "question" && !m.typing && toList(m.to).includes(YOU) && !answered.has(m.id);

  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState("");
  const [reply, setReply] = useState<StreamMessage | null>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [pick, setPick] = useState(false);
  const [hit, setHit] = useState(0);
  const replyTo = (m: StreamMessage) => {
    setReply(m);
    setSelected(null);
    schedule.frame(() => fieldRef.current?.focus());
  };

  const readQuery = (el: HTMLTextAreaElement) => {
    const before = el.value.slice(0, el.selectionStart ?? el.value.length);
    const next = /(?:^|\s)@([^\s@]*)$/.exec(before)?.[1] ?? null;
    if (next === query) return;
    setQuery(next);
    setHit(0);
  };
  const hits = pick
    ? agents.slice(0, 6)
    : query === null
      ? []
      : agents.filter((a) => a.name.toLowerCase().includes(query.toLowerCase())).slice(0, 6);
  const menu = (pick || query !== null) && hits.length > 0;
  const mentionListId = useId();
  const mention = (a: StreamAgent) => {
    const el = fieldRef.current;
    if (!el) return;
    const at = el.selectionStart ?? draft.length;
    const typed = draft.slice(0, at);
    const before = pick
      ? `${typed}${typed && !/\s$/.test(typed) ? " " : ""}@${a.name} `
      : typed.replace(/@([^\s@]*)$/, `@${a.name} `);
    const next = before + draft.slice(at);
    setDraft(next);
    setQuery(null);
    setPick(false);
    schedule.frame(() => {
      el.focus();
      el.setSelectionRange(before.length, before.length);
    });
  };

  const named = [...agents]
    .sort((a, b) => b.name.length - a.name.length)
    .filter((a) => draft.toLowerCase().includes(`@${a.name.toLowerCase()}`));
  const targets = [
    ...new Set([
      ...(reply ? [reply.from] : []),
      ...agents.filter((a) => named.includes(a)).map((a) => a.id),
    ]),
  ].filter((id) => id !== YOU);
  const send = () => {
    const text = draft.trim();
    if (!text || !onSend) return;
    onSend({ text, to: targets.length ? targets : ["all"], replyTo: reply?.id });
    setDraft("");
    setReply(null);
    setQuery(null);
    setPick(false);
  };
  const onFieldKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
    if (menu) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setHit((h) => (h + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        mention(hits[hit]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setQuery(null);
        setPick(false);
        return;
      }
    }
    if (e.key === "Escape" && reply) {
      e.preventDefault();
      setReply(null);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const order: string[] = [];
  for (const m of messages)
    if (m.kind !== "spawn" && byId.has(m.from) && !order.includes(m.from)) order.push(m.from);

  const tabBtnClass =
    "m-0 inline-flex h-7 flex-none cursor-pointer items-center gap-[7px] rounded-md border-0 bg-transparent px-2 text-[12.5px] leading-4 whitespace-nowrap text-muted-foreground transition-[color,background-color] duration-150 hover:text-foreground/80 aria-pressed:bg-muted aria-pressed:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-[34px] motion-reduce:transition-none forced-colors:aria-pressed:border forced-colors:aria-pressed:border-[CanvasText] [-webkit-tap-highlight-color:transparent]";

  const freshClass =
    "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both";

  return (
    <div
      ref={rootRef}
      data-slot="collaboration-stream"
      className={cn(
        "@container relative box-border w-full font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased",
        className,
      )}
      data-picking={picking ? "" : undefined}
    >
      <div data-slot="collaboration-stream-top" className="flex min-w-0 items-center gap-3 pb-1">
        <div
          ref={tabsRef}
          data-slot="collaboration-stream-tabs"
          className={cn(
            "no-scrollbar -ms-2 flex min-w-0 flex-1 gap-0.5 overflow-x-auto [&::-webkit-scrollbar]:hidden",
            tabsMore === "end" &&
              "[mask-image:linear-gradient(to_right,#000_calc(100%-32px),transparent)] [&:dir(rtl)]:[mask-image:linear-gradient(to_left,#000_calc(100%-32px),transparent)]",
            tabsMore === "start" &&
              "[mask-image:linear-gradient(to_right,transparent,#000_32px)] [&:dir(rtl)]:[mask-image:linear-gradient(to_left,transparent,#000_32px)]",
            tabsMore === "both" &&
              "[mask-image:linear-gradient(to_right,transparent,#000_32px,#000_calc(100%-32px),transparent)]",
          )}
          role="toolbar"
          aria-label={task ? `${title}: ${task} – show messages of` : `${title} – show messages of`}
          data-more={tabsMore || undefined}
          onScroll={readTabs}
          onKeyDown={onTabsKey}
        >
          <button
            type="button"
            data-slot="collaboration-stream-tab"
            className={tabBtnClass}
            aria-pressed={!focusAgent}
            tabIndex={tabStop === null ? 0 : -1}
            onFocus={() => setTabStop(null)}
            onClick={() => (setFocusAgent(null), setSelected(null))}
          >
            Everyone
          </button>
          {order.map((id) => (
            <button
              key={id}
              type="button"
              data-slot="collaboration-stream-tab"
              className={tabBtnClass}
              aria-pressed={focusAgent === id}
              tabIndex={tabStop === id ? 0 : -1}
              onFocus={() => setTabStop(id)}
              title={byId.get(id)?.model ? `${nameOf(id)} · ${byId.get(id)?.model}` : nameOf(id)}
              onClick={() => {
                setSelected(null);
                setFocusAgent(focusAgent === id ? null : id);
              }}
            >
              <Mark id={id} />
              <span className="max-w-[160px] truncate" dir="auto">
                {nameOf(id)}
              </span>
            </button>
          ))}
        </div>
        {live && (
          <span className="inline-flex flex-none items-center gap-1.5 text-xs leading-4 text-muted-foreground">
            <span
              className="size-1.5 rounded-full bg-info motion-safe:[animation:pulse-soft_1400ms_ease-in-out_infinite]"
              aria-hidden="true"
            />
            Live
          </span>
        )}
      </div>

      <div data-slot="collaboration-stream-panel" className="relative">
        <div
          ref={scrollRef}
          data-slot="collaboration-stream-scroll"
          className="-mx-2 overflow-y-auto overscroll-contain px-2 [mask-image:linear-gradient(transparent,#000_24px,#000_calc(100%-24px),transparent)] [scrollbar-width:thin]"
          style={onSend ? { height: maxHeight } : { maxHeight }}
          onScroll={onScroll}
        >
          {messages.length === 0 ? (
            <p className="m-0 py-5 text-xs leading-4 text-muted-foreground">
              {live ? "Waiting for the first message…" : "No messages in this run"}
            </p>
          ) : (
            <div
              data-slot="collaboration-stream-list"
              className="grid pt-[18px] pb-5"
              role="log"
              aria-label={title}
              aria-live={live ? "polite" : undefined}
            >
              {messages.map((m, i) => {
                const to = toList(m.to);
                const toText = to.includes("all") ? "everyone" : to.map(nameOf).join(", ");
                const prev = messages[i - 1];
                const same =
                  !!prev &&
                  prev.kind !== "spawn" &&
                  m.kind !== "spawn" &&
                  prev.from === m.from &&
                  toList(prev.to).join() === to.join() &&
                  !prev.typing;
                const isFresh = fresh.has(m.id);
                const isKept = keeps(m);
                const isSelected = selected === m.id;
                const isYou = m.from === YOU;
                const common = {
                  ref: (el: HTMLDivElement | null) => {
                    if (el) rowEls.current.set(m.id, el);
                    else rowEls.current.delete(m.id);
                  },
                  tabIndex: activeId === m.id ? 0 : -1,
                  "data-fresh": isFresh ? "" : undefined,
                  "data-kept": picking ? (isKept ? "" : undefined) : undefined,
                  onFocus: (e: FocusEvent<HTMLDivElement>) =>
                    e.target === e.currentTarget && setActive(m.id),
                  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => onRowKey(e, i),
                  onClick: () => {
                    setActive(m.id);
                    setFocusAgent(null);
                    const opening = selected !== m.id;
                    setSelected(opening ? m.id : null);
                    if (opening && m.details)
                      schedule.delay(
                        () =>
                          rowEls.current
                            .get(m.id)
                            ?.querySelector('[data-slot="collaboration-stream-more"]')
                            ?.scrollIntoView({
                              block: "nearest",
                              behavior: reduced() ? "auto" : "smooth",
                            }),
                        340,
                      );
                  },
                };
                if (m.kind === "spawn")
                  return (
                    <div
                      key={m.id}
                      {...common}
                      data-slot="collaboration-stream-system"
                      className={cn(
                        "-mx-2 flex h-[30px] min-w-0 cursor-pointer items-center rounded-md ps-[34px] pe-2 outline-none transition-opacity duration-[240ms] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
                        picking && !isKept && "opacity-30",
                        isFresh && freshClass,
                      )}
                      aria-label={`${nameOf(m.from)} started ${toText}: ${m.text}`}
                    >
                      <span
                        className="min-w-0 truncate text-xs leading-4 text-muted-foreground"
                        dir="auto"
                        title={m.text}
                      >
                        {nameOf(m.from)} started{" "}
                        <span className="text-muted-foreground">{toText}</span>
                      </span>
                    </div>
                  );

                const quoted =
                  m.replyTo && m.replyTo !== prev?.id ? byMsg.get(m.replyTo) : undefined;
                return (
                  <div
                    key={m.id}
                    {...common}
                    data-slot="collaboration-stream-message"
                    className={cn(
                      "group/msg -mx-2 grid cursor-pointer items-start gap-x-2.5 rounded-panel px-2 py-1 outline-none transition-opacity duration-[240ms] focus-visible:outline-none motion-reduce:transition-none",
                      isYou ? "grid-cols-[minmax(0,1fr)]" : "grid-cols-[16px_minmax(0,1fr)]",
                      same && "-mt-0.5",
                      isSelected && "relative z-4",
                      picking && !isKept && "opacity-30",
                      isFresh && freshClass,
                    )}
                    data-you={isYou ? "" : undefined}
                    data-flash={flash === m.id ? "" : undefined}
                    data-same={same ? "" : undefined}
                    data-typing={m.typing ? "" : undefined}
                    data-selected={isSelected ? "" : undefined}
                    aria-current={isSelected ? "true" : undefined}
                    aria-label={`${nameOf(m.from)} to ${toText}${m.at ? `, ${m.at}` : ""}: ${m.typing ? "writing…" : m.text}`}
                  >
                    {!isYou && (
                      <span className="grid h-[38px] place-items-center">
                        {!same && <Mark id={m.from} busy={m.typing} />}
                      </span>
                    )}
                    <div
                      data-slot="collaboration-stream-bubble"
                      className={cn(
                        "grid min-w-0 max-w-[min(100%,560px)] grid-cols-[minmax(0,1fr)] gap-[7px] rounded-xl px-3 pt-2.5 pb-[11px] transition-[box-shadow,filter] duration-200 group-focus-visible/msg:outline-2 group-focus-visible/msg:outline-offset-2 group-focus-visible/msg:outline-ring @max-[480px]:max-w-full motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                        isYou
                          ? cn(
                              "justify-self-end bg-muted/50 shadow-[inset_0_0_0_1px_var(--border)] group-hover/msg:brightness-[0.985] dark:group-hover/msg:brightness-110",
                              isSelected && "brightness-[0.985] dark:brightness-110",
                            )
                          : cn(
                              "justify-self-start bg-card shadow-card ring-1 ring-border/70 group-hover/msg:shadow-[0_2px_6px_-2px_rgb(0_0_0/0.12)] group-hover/msg:ring-input",
                              isSelected && "shadow-[0_2px_6px_-2px_rgb(0_0_0/0.12)] ring-input",
                            ),
                        flash === m.id && "ring-2 ring-ring",
                      )}
                    >
                      {!same && (
                        <div className="flex min-w-0 items-baseline gap-1.5">
                          <span
                            className="min-w-0 flex-[0_1_auto] truncate font-medium text-foreground transition-colors duration-150"
                            dir="auto"
                          >
                            {nameOf(m.from)}
                          </span>
                          {m.kind === "handoff" && (
                            <span className="h-[18px] flex-none self-center rounded-sm bg-muted px-1.5 text-[11px] leading-[18px] font-medium text-foreground/75">
                              Handoff
                            </span>
                          )}
                          {needsYou(m) && (
                            <span className="h-[18px] flex-none self-center rounded-sm bg-warning-soft px-1.5 text-[11px] leading-[18px] font-medium text-warning forced-colors:border forced-colors:border-[CanvasText]">
                              Needs you
                            </span>
                          )}
                          {needsYou(m) && onSend && (
                            <button
                              type="button"
                              className="relative m-0 h-[18px] flex-none cursor-pointer self-center rounded-sm border-0 bg-transparent px-1.5 text-[11px] leading-[18px] font-medium text-foreground/75 transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-x-1 [@media(pointer:coarse)]:after:-inset-y-2 [@media(pointer:coarse)]:after:content-[''] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                              tabIndex={activeId === m.id ? 0 : -1}
                              aria-label={`Reply to ${nameOf(m.from)}`}
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                replyTo(m);
                              }}
                            >
                              Reply
                            </button>
                          )}
                          {m.at && !m.typing && (
                            <span className="ms-auto flex-none ps-3 text-xs leading-4 tabular-nums text-muted-foreground @max-[480px]:ps-2">
                              {m.at}
                            </span>
                          )}
                        </div>
                      )}
                      {quoted && (
                        <button
                          type="button"
                          className={cn(
                            "m-0 grid min-w-0 cursor-pointer gap-px rounded-md border-0 pt-[5px] pe-2.5 pb-1.5 ps-2 text-start transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
                            isYou ? "bg-card" : "bg-muted/60",
                          )}
                          tabIndex={-1}
                          aria-description="Jump to the quoted message"
                          onClick={(e) => {
                            e.stopPropagation();
                            jumpTo(quoted.id);
                          }}
                        >
                          <span
                            className="flex min-w-0 items-center gap-1.5 overflow-hidden text-[11.5px] leading-4 font-medium whitespace-nowrap text-foreground/80"
                            dir="auto"
                          >
                            {to.includes(quoted.from) && (
                              <span className="-me-px font-normal text-muted-foreground">to</span>
                            )}
                            <Mark id={quoted.from} className="-ms-[3.5px] -me-px scale-80" />
                            {nameOf(quoted.from)}
                          </span>
                          <span
                            className="truncate text-xs leading-[17px] text-muted-foreground"
                            dir="auto"
                          >
                            {quoted.text}
                          </span>
                        </button>
                      )}
                      {!quoted && !same && (
                        <span
                          className={cn(
                            "m-0 grid min-w-0 justify-self-start gap-px rounded-md py-1 pe-2.5 ps-2 text-start",
                            isYou ? "bg-card" : "bg-muted/60",
                          )}
                          data-only=""
                        >
                          <span
                            className="flex min-w-0 items-center gap-1.5 overflow-hidden text-[11.5px] leading-4 font-medium whitespace-nowrap text-foreground/80"
                            dir="auto"
                          >
                            <span className="-me-px font-normal text-muted-foreground">to</span>
                            {to.includes("all")
                              ? "Everyone"
                              : to.slice(0, to.length > MAX_TO ? MAX_TO - 1 : MAX_TO).map((t) => (
                                  <span
                                    key={t}
                                    className="ms-2 inline-flex min-w-0 items-center gap-1.5"
                                  >
                                    <Mark id={t} className="-ms-[3.5px] -me-px scale-80" />
                                    {nameOf(t)}
                                  </span>
                                ))}
                            {!to.includes("all") && to.length > MAX_TO && (
                              <span
                                className="ms-2 flex-none tabular-nums text-muted-foreground"
                                title={to.map(nameOf).join(", ")}
                              >
                                +{to.length - MAX_TO + 1}
                              </span>
                            )}
                          </span>
                        </span>
                      )}
                      {m.typing ? (
                        <span
                          className="relative justify-self-start text-muted-foreground after:pointer-events-none after:absolute after:inset-0 after:bg-[linear-gradient(90deg,transparent_38%,var(--card)_50%,transparent_62%)] after:bg-[length:300%_100%] after:bg-no-repeat after:bg-clip-text after:text-transparent after:[content:attr(data-text)] dark:after:bg-[linear-gradient(90deg,transparent_38%,var(--foreground)_50%,transparent_62%)] motion-safe:after:[animation:shimmer_1.6s_linear_infinite] motion-reduce:after:hidden"
                          data-text="Writing…"
                        >
                          Writing…
                        </span>
                      ) : (
                        m.text && (
                          <p
                            className={cn(
                              "m-0 wrap-anywhere transition-colors duration-150 group-hover/msg:text-foreground motion-reduce:transition-none",
                              isSelected ? "text-foreground" : "line-clamp-3 text-foreground/75",
                            )}
                            dir="auto"
                          >
                            {withLogos(m.text)}
                          </p>
                        )
                      )}
                      {!m.typing && m.attachments && m.attachments.length > 0 && (
                        <div
                          className="flex flex-wrap gap-1.5 pt-px text-xs leading-[18px] text-foreground/75"
                          dir="auto"
                        >
                          {m.attachments.map((a, k) => {
                            const Icon = ATTACH[kindOf(a)];
                            return (
                              <button
                                key={k}
                                type="button"
                                className="m-0 inline-flex h-6 min-w-0 max-w-full cursor-pointer items-center gap-[5px] rounded-md border-0 bg-muted/60 ps-[7px] pe-2 text-inherit transition-[background-color,color,transform] duration-150 hover:bg-muted hover:text-foreground active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-[30px] [@media(pointer:coarse)]:ps-2.5 [@media(pointer:coarse)]:pe-[11px] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [&>svg]:flex-none [&>svg]:text-muted-foreground"
                                title={a.label}
                                aria-label={`Open ${a.label}`}
                                aria-haspopup="dialog"
                                tabIndex={activeId === m.id ? 0 : -1}
                                onKeyDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openPreview(a, m, e.currentTarget);
                                }}
                              >
                                <Icon />
                                <span className="min-w-0 truncate" dir="auto">
                                  {kindOf(a) === "link" || kindOf(a) === "tool"
                                    ? a.label
                                    : middle(a.label)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    {m.details && (
                      <div
                        data-slot="collaboration-stream-more"
                        className="pointer-events-none absolute start-[34px] top-[calc(100%-2px)] z-5 w-[min(calc(100%-42px),560px)] data-[open]:pointer-events-auto"
                        data-open={isSelected ? "" : undefined}
                        inert={isSelected ? undefined : true}
                      >
                        <div
                          className={cn(
                            "grid origin-[24px_top] cursor-default scroll-mb-7 gap-2.5 rounded-xl bg-popover px-3 pt-2.5 pb-3 shadow-float ring-1 ring-border/80 transition-[opacity,transform] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                            isSelected
                              ? "translate-y-0 scale-100 opacity-100"
                              : "-translate-y-1 scale-[0.98] opacity-0",
                          )}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {m.details.facts && m.details.facts.length > 0 && (
                            <dl className="m-0 flex flex-wrap gap-x-5 gap-y-1.5">
                              {m.details.facts.map((f, k) => (
                                <div key={k} className="grid gap-0">
                                  <dt className="text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground">
                                    {f.label}
                                  </dt>
                                  <dd className="m-0 text-[12.5px] leading-[18px] font-medium tabular-nums text-foreground">
                                    {f.value}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          )}
                          {m.details.items && m.details.items.length > 0 && (
                            <ul
                              className={cn(
                                "m-0 grid list-none gap-0.5 p-0",
                                m.details.facts &&
                                  m.details.facts.length > 0 &&
                                  "border-t border-border/70 pt-2",
                              )}
                            >
                              {m.details.items.map((it, k) => (
                                <li key={k} className="flex h-[26px] min-w-0 items-center gap-2">
                                  <span
                                    className="grid size-5 flex-none place-items-center rounded-[5px] bg-card shadow-xs ring-1 ring-border/70 [&>svg]:size-3"
                                    aria-hidden="true"
                                  >
                                    {it.icon ?? (
                                      <span className="size-1.5 rounded-[2px] bg-muted-foreground/45" />
                                    )}
                                  </span>
                                  <span
                                    className="min-w-0 flex-[0_1_auto] truncate text-[12.5px] text-foreground"
                                    dir="auto"
                                    title={it.label}
                                  >
                                    {it.label}
                                  </span>
                                  {it.detail && (
                                    <span
                                      className="min-w-0 flex-1 truncate text-xs text-muted-foreground"
                                      dir="auto"
                                      title={it.detail}
                                    >
                                      {it.detail}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {missed > 0 && (
          <button
            type="button"
            data-slot="collaboration-stream-missed"
            className="absolute bottom-2 left-1/2 z-3 m-0 h-[26px] -translate-x-1/2 cursor-pointer rounded-full border-0 bg-card px-2.5 text-xs font-medium text-foreground shadow-float ring-1 ring-border/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:[animation:fade-in_260ms_ease_both] forced-colors:border forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent]"
            onClick={toEnd}
          >
            {missed} new ↓
          </button>
        )}
      </div>

      {onSend && (
        <div data-slot="collaboration-stream-composer" className="relative pt-1.5">
          {menu && (
            <ul
              data-slot="collaboration-stream-menu"
              id={mentionListId}
              className="absolute start-2 bottom-[calc(100%-2px)] z-6 m-0 grid min-w-[220px] list-none gap-px rounded-lg bg-popover p-1 shadow-float ring-1 ring-border/80 motion-safe:[animation:fade-in_160ms_ease_both] forced-colors:border forced-colors:border-[CanvasText]"
              role="listbox"
              aria-label="Agents"
            >
              {hits.map((a, k) => (
                <li
                  key={a.id}
                  role="option"
                  id={`${mentionListId}-${k}`}
                  aria-selected={k === hit}
                  className="flex h-[30px] cursor-pointer items-center gap-2 rounded-sm px-2 text-[12.5px] text-popover-foreground aria-selected:bg-muted [@media(pointer:coarse)]:h-10"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    mention(a);
                  }}
                  onPointerEnter={() => setHit(k)}
                >
                  <Mark id={a.id} />
                  <span dir="auto">{a.name}</span>
                  {a.model && (
                    <span className="ms-auto text-[11.5px] text-muted-foreground">{a.model}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div
            data-slot="collaboration-stream-write"
            className="relative grid cursor-text gap-2 rounded-2xl bg-card px-2.5 pt-3 pb-2.5 shadow-card ring-1 ring-border/70 transition-shadow duration-200 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
            onClick={() => fieldRef.current?.focus()}
          >
            {reply && (
              <div className="m-0 grid min-w-0 gap-px rounded-md bg-muted/60 pt-[5px] pe-2.5 pb-1.5 ps-2 text-start">
                <span
                  className="flex min-w-0 items-center gap-1.5 overflow-hidden text-[11.5px] leading-4 font-medium whitespace-nowrap text-foreground/80"
                  dir="auto"
                >
                  <span className="-me-px font-normal text-muted-foreground">to</span>
                  <Mark id={reply.from} className="-ms-[3.5px] -me-px scale-80" />
                  {nameOf(reply.from)}
                  <button
                    type="button"
                    className="ms-auto m-0 grid size-[18px] cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-sm leading-none text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [-webkit-tap-highlight-color:transparent]"
                    aria-label="Don't reply to this message"
                    onClick={() => setReply(null)}
                  >
                    ×
                  </button>
                </span>
                <span className="truncate text-xs leading-[17px] text-muted-foreground" dir="auto">
                  {reply.text}
                </span>
              </div>
            )}
            <textarea
              ref={fieldRef}
              data-slot="collaboration-stream-field"
              className="m-0 block max-h-[120px] min-h-10 w-full resize-none border-0 bg-transparent px-1 font-inherit text-foreground caret-info outline-none placeholder:text-muted-foreground/60 [field-sizing:content]"
              rows={1}
              value={draft}
              placeholder={reply ? `Answer ${nameOf(reply.from)}…` : placeholder}
              aria-label="Message the agents"
              aria-autocomplete="list"
              aria-controls={menu ? mentionListId : undefined}
              aria-activedescendant={menu && hits[hit] ? `${mentionListId}-${hit}` : undefined}
              onChange={(e) => {
                setDraft(e.target.value);
                setPick(false);
                readQuery(e.target);
              }}
              onBlur={() => setPick(false)}
              onSelect={(e) => readQuery(e.currentTarget)}
              onKeyDown={onFieldKey}
            />
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                className="m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-sm font-medium text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-[34px] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                aria-label="Name an agent"
                aria-expanded={pick}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  fieldRef.current?.focus();
                  setQuery(null);
                  setHit(0);
                  setPick((p) => !p);
                }}
              >
                @
              </button>
              <span className="flex min-w-0 flex-1 items-center gap-x-2 gap-y-1 overflow-hidden text-xs leading-4 whitespace-nowrap text-muted-foreground">
                {targets.length ? (
                  <>
                    to{" "}
                    {targets.slice(0, targets.length > MAX_TO ? MAX_TO - 1 : MAX_TO).map((id) => (
                      <span
                        key={id}
                        className="inline-flex items-center gap-[5px] text-foreground/75"
                      >
                        <Mark id={id} className="-mx-0.5 scale-80" />
                        {nameOf(id)}
                      </span>
                    ))}
                    {targets.length > MAX_TO && (
                      <span
                        className="ms-2 flex-none tabular-nums text-muted-foreground"
                        title={targets.map(nameOf).join(", ")}
                      >
                        +{targets.length - MAX_TO + 1}
                      </span>
                    )}
                  </>
                ) : (
                  "to everyone"
                )}
              </span>
              <button
                type="button"
                className="ms-auto m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-full border-0 bg-primary p-0 text-primary-foreground transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] enabled:active:scale-[0.94] disabled:cursor-default disabled:bg-muted disabled:text-muted-foreground/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-[34px] motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent] [&>svg]:size-4"
                aria-label="Send"
                disabled={!draft.trim()}
                onClick={send}
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="block flex-none">
                  <path
                    d="M12 5.5V19"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M18 11C18 11 13.5811 5.00001 12 5C10.4188 4.99999 6 11 6 11"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div
          data-slot="collaboration-stream-preview"
          className="absolute inset-0 z-10 grid place-items-center bg-background/72 px-4 py-6 backdrop-blur-[2px] motion-safe:[animation:fade-in_180ms_ease_both]"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) closePreview();
          }}
        >
          <div
            ref={previewRef}
            data-slot="collaboration-stream-window"
            className="grid max-h-[min(100%,440px)] w-[min(100%,560px)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-panel bg-popover shadow-float ring-1 ring-border/80 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
            role="dialog"
            aria-modal="true"
            aria-label={preview.a.label}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                closePreview();
              } else if (e.key === "Tab") {
                const els = [
                  ...(previewRef.current?.querySelectorAll<HTMLElement>("button, [tabindex='0']") ??
                    []),
                ];
                const i = els.indexOf(getActiveElement() as HTMLElement);
                if (e.shiftKey ? i <= 0 : i === els.length - 1) {
                  e.preventDefault();
                  els[e.shiftKey ? els.length - 1 : 0]?.focus();
                }
              }
            }}
          >
            <div className="flex items-center gap-2.5 border-b border-border/70 py-3 ps-3.5 pe-3">
              <span className="grid size-7 flex-none place-items-center rounded-md bg-muted/60 text-muted-foreground [&>svg]:size-3.5">
                {(() => {
                  const Icon = ATTACH[kindOf(preview.a)];
                  return <Icon />;
                })()}
              </span>
              <span className="grid min-w-0 flex-1">
                <span
                  className="line-clamp-2 wrap-anywhere font-medium text-popover-foreground"
                  dir="auto"
                >
                  {preview.a.label}
                </span>
                <span className="flex items-center gap-[5px] overflow-hidden text-xs leading-4 whitespace-pre text-muted-foreground">
                  <Mark id={preview.m.from} className="-ms-0.5 -me-px scale-80" />
                  {nameOf(preview.m.from)}
                  {preview.m.at && <> · {preview.m.at}</>}
                  {preview.a.meta && <> · {preview.a.meta}</>}
                </span>
              </span>
              <button
                type="button"
                data-slot="collaboration-stream-preview-close"
                className="m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-[34px] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [&>svg]:size-4"
                aria-label="Close preview"
                onClick={closePreview}
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="block flex-none">
                  <path
                    d="M18 6L6 18M6 6L18 18"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
            <div
              className="min-h-0 overflow-auto overscroll-contain px-3.5 pt-3 pb-3.5 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              tabIndex={0}
            >
              <Preview a={preview.a} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
