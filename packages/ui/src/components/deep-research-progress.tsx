"use client";

import { nonNegativeNumber as num } from "../internal/values";
import { cva } from "class-variance-authority";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { getEventTarget } from "../lib/dom";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Deep Research Progress – an agent researching a question, in a single self-contained file.
 *   · the agent on top, its pixel mark twinkling while it works, the time it has taken and Stop
 *   · sources and citations count up as it goes; a ring shows how many sections of the report are written
 *   · on the left the sources it found, each with its site's logo – the one it reads shimmers
 *   · on the right the report taking shape, section by section – the one it writes has a turning ring
 *   · a line runs straight across and down, with rounded corners, from the source it reads to the section it writes, a light running along it; when the source is
 *     read, its logo drops into the section's stack of citations
 *   · point at, focus or click a source and a card shows the passage it took and where it is cited
 *   · Dig deeper on a section asks the agent to spend more time on it
 */

export type ResearchSourceStatus = "queued" | "reading" | "read" | "skipped";
export type ResearchSectionStatus = "queued" | "writing" | "done";
export type ResearchSource = {
  id: string;
  /** The page's title – "Agentforce pricing" */
  title: string;
  /** Where it lives – "salesforce.com" */
  domain: string;
  /** The site's logo – a small node, drawn on a white tile; without one, the domain's first letter */
  logo?: ReactNode;
  /** Without a logo: the site's brand color – the letter sits white on a tile of it, like an app icon */
  color?: string;
  /** The logo is a whole app icon with its own background (Adobe's PDF, Stripe) – it fills the tile edge to edge */
  full?: boolean;
  status: ResearchSourceStatus;
  /** The passage it took – shown in the source's card */
  quote?: string;
  /** Words in the quote to mark – "$2 per conversation" */
  mark?: string;
  /** Ids of the sections it feeds – the line runs to the first one that is not written yet */
  sections?: string[];
};
export type ResearchSection = {
  id: string;
  title: string;
  status: ResearchSectionStatus;
  /** One line about what it says so far */
  summary?: string;
  /** Words written */
  words?: number;
  /** Ids of the sources it cites – their logos stack up beside it */
  cites?: string[];
  /** Asked to go deeper – a quiet tag beside its title */
  deeper?: boolean;
};
export type DeepResearchProgressProps = {
  /** What it was asked – not shown; it names the region for screen readers */
  question?: string;
  sources: ResearchSource[];
  sections: ResearchSection[];
  /** The agent – id draws its mark */
  agent?: {
    id: string;
    name: string;
    model?: string;
    logo?: ReactNode;
  };
  /** Seconds since it started */
  elapsed?: number;
  /** running (default), done or stopped */
  status?: "running" | "done" | "stopped";
  /** Shows Stop while it runs */
  onStop?: () => void;
  /** Shows Dig deeper on every section that isn't done */
  onDeeper?: (sectionId: string) => void;
  /** Shows Open report when it is done */
  onOpen?: () => void;
  /** The source list is as tall as the report beside it – but never shows fewer rows than this. Default 4 */
  rows?: number;
  className?: string;
};

/* ---------- Variants ---------- */

const sourceRowVariants = cva(
  "flex items-center gap-2.5 min-w-0 pr-2 pl-1.5 rounded-md cursor-pointer outline-none transition-[background-color,opacity] duration-200 motion-reduce:transition-none hover:bg-muted/70 data-[open]:bg-muted/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
  {
    variants: {
      status: {
        queued: "[&>span:first-child]:opacity-65",
        reading: "bg-info-soft hover:bg-info-soft data-[open]:bg-info-soft",
        read: "",
        skipped: "opacity-45",
      },
    },
  },
);

const sectionCardVariants = cva(
  "group/sec relative flex items-start gap-2.5 min-w-0 min-h-14 py-2.5 pr-2.5 pl-3 rounded-lg bg-card shadow-xs ring-1 ring-border/75 transition-[box-shadow,background-color,opacity] duration-300 motion-reduce:transition-none has-[[data-slot=deep-research-progress-deeper]]:hover:[&_[data-slot=deep-research-progress-words]]:opacity-0 has-[[data-slot=deep-research-progress-deeper]:focus-visible]:[&_[data-slot=deep-research-progress-words]]:opacity-0 forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      state: {
        queued: "bg-transparent shadow-none ring-1 ring-inset ring-border",
        writing:
          "[background:color-mix(in_srgb,var(--info)_5%,var(--card))] shadow-[0_2px_8px_-2px_color-mix(in_srgb,var(--info)_18%,transparent)] ring-1 ring-info/35",
        default: "",
      },
    },
    defaultVariants: {
      state: "default",
    },
  },
);

const headerBtnVariants = cva(
  "inline-flex flex-none items-center gap-1.5 h-7 [@media(pointer:coarse)]:min-h-9 px-2.5 py-0 border-0 rounded-md text-[13px] font-medium cursor-pointer [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      tone: {
        secondary:
          "bg-card text-foreground shadow-xs ring-1 ring-border/75 transition-shadow duration-200 motion-reduce:transition-none hover:ring-input hover:shadow-card",
        primary:
          "bg-primary text-primary-foreground shadow-none transition-opacity duration-150 motion-reduce:transition-none hover:opacity-90 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
      },
    },
    defaultVariants: {
      tone: "secondary",
    },
  },
);

const SHINE_CLASS =
  "bg-[linear-gradient(90deg,var(--muted-foreground)_0_35%,var(--foreground)_50%,var(--muted-foreground)_65%_100%)] bg-[length:260%_100%] bg-clip-text [-webkit-background-clip:text] [-webkit-text-fill-color:transparent] motion-safe:animate-[shimmer_2s_linear_infinite] motion-reduce:bg-none motion-reduce:[-webkit-text-fill-color:currentColor]";

/* ---------- Marks and icons ---------- */

type Wire = {
  d: string;
  from: [number, number];
  to: [number, number];
};

function Mark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      data-slot="deep-research-progress-mark"
      className="grid flex-none [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center] size-4"
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] [background:color-mix(in_srgb,var(--info)_85%,transparent)]",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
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

/* Hugeicons Free (MIT, © Hugeicons, hugeicons.com) */
const Check = ({ className }: { className?: string }) => (
  <svg
    width="10"
    height="10"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={cn("block flex-none", className)}
  >
    <path d="M5 13l4 4L19 7" />
  </svg>
);

const Stop = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className="block flex-none"
  >
    <rect x="5" y="5" width="14" height="14" rx="3.5" />
  </svg>
);

const Deeper = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block flex-none"
  >
    <path d="M17.5 17.5L22 22" />
    <path d="M20 11C20 6.02944 15.9706 2 11 2C6.02944 2 2 6.02944 2 11C2 15.9706 6.02944 20 11 20C15.9706 20 20 15.9706 20 11Z" />
    <path d="M11 7.5V14.5M7.5 11H14.5" />
  </svg>
);

const Doc = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block flex-none"
  >
    <path d="M3.5 10C3.5 6.22876 3.5 4.34315 4.7448 3.17157C5.98959 2 7.99306 2 12 2H12.7727C16.0339 2 17.6645 2 18.7969 2.79784C19.1214 3.02643 19.4094 3.29752 19.6523 3.60289C20.5 4.66867 20.5 6.20336 20.5 9.27273V11.8182C20.5 14.7814 20.5 16.2629 20.0311 17.4462C19.2772 19.3486 17.6829 20.8491 15.6616 21.5586C14.4044 22 12.8302 22 9.68182 22C7.88275 22 6.98322 22 6.26478 21.7478C5.10979 21.3424 4.19875 20.4849 3.76796 19.3979C3.5 18.7217 3.5 17.8751 3.5 16.1818V10Z" />
    <path d="M8 7H16M8 11.5H16M8 16H12" />
  </svg>
);

const StatIcon = ({ children }: { children: ReactNode }) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block flex-none self-center text-muted-foreground"
  >
    {children}
  </svg>
);

const SourcesIcon = () => (
  <StatIcon>
    <circle cx="12" cy="12" r="10" />
    <path d="M8 12C8 18 12 22 12 22C12 22 16 18 16 12C16 6 12 2 12 2C12 2 8 6 8 12Z" />
    <path d="M21 15H3" />
    <path d="M21 9H3" />
  </StatIcon>
);

const CitationsIcon = () => (
  <StatIcon>
    <path d="M14 16C14 14.1144 14 13.1716 14.5858 12.5858C15.1716 12 16.1144 12 18 12C19.8856 12 20.8284 12 21.4142 12.5858C22 13.1716 22 14.1144 22 16C22 17.8856 22 18.8284 21.4142 19.4142C20.8284 20 19.8856 20 18 20C16.1144 20 15.1716 20 14.5858 19.4142C14 18.8284 14 17.8856 14 16Z" />
    <path d="M14 16V11.8626C14 8.19569 16.5157 5.08584 20 4" />
    <path d="M2 16C2 14.1144 2 13.1716 2.58579 12.5858C3.17157 12 4.11438 12 6 12C7.88562 12 8.82843 12 9.41421 12.5858C10 13.1716 10 14.1144 10 16C10 17.8856 10 18.8284 9.41421 19.4142C8.82843 20 7.88562 20 6 20C4.11438 20 3.17157 20 2.58579 19.4142C2 18.8284 2 17.8856 2 16Z" />
    <path d="M2 16V11.8626C2 8.19569 4.51571 5.08584 8 4" />
  </StatIcon>
);

const WordsIcon = () => (
  <StatIcon>
    <path d="M3 6H21" />
    <path d="M3 10H15" />
    <path d="M3 14H21" />
    <path d="M3 18H11" />
  </StatIcon>
);

/** A site's logo on a small white tile – or the domain's first letter */
function Tile({
  src,
  small,
}: {
  src: Pick<ResearchSource, "logo" | "domain" | "color" | "full">;
  small?: boolean;
}) {
  const letter =
    Array.from(
      String(src.domain || "?")
        .replace(/^www\./, "")
        .trim(),
    )[0]?.toUpperCase() || "?";
  const tint = !src.logo && src.color ? src.color : undefined;
  const full = Boolean(src.logo && src.full);
  return (
    <span
      data-slot="deep-research-progress-tile"
      className={cn(
        "grid flex-none place-items-center bg-white shadow-[0_0_0_0.5px_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.06)] [&>svg]:block [&>svg]:flex-none forced-colors:border forced-colors:border-[CanvasText]",
        small
          ? "size-[18px] rounded-[5px] [&>svg]:size-[11px]"
          : "size-6 rounded-[7px] [&>svg]:size-3.5",
        tint && "shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.12)]",
        full &&
          "overflow-hidden shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.12),0_1px_2px_rgba(0,0,0,0.06)] [&>svg]:size-full",
      )}
      data-small={small ? "" : undefined}
      data-tint={tint ? "" : undefined}
      data-full={full ? "" : undefined}
      style={
        tint
          ? {
              background: tint,
            }
          : undefined
      }
      aria-hidden="true"
    >
      {src.logo ?? (
        <span
          className={cn(
            "leading-none",
            small ? "text-[9px]" : "text-[11px]",
            tint ? "font-bold text-white" : "font-semibold text-black/60",
          )}
        >
          {letter}
        </span>
      )}
    </span>
  );
}

/* ---------- Helpers ---------- */

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
/** Big numbers short – 12.4K, 1B – so a count never pushes a title out */
const short = (n: number) =>
  n >= 10000
    ? new Intl.NumberFormat("en-US", {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(n)
    : fmt(n);
const clock = (s: number) => {
  const t = Math.floor(num(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const ss = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/** A number that rolls to its new value instead of jumping */
function useRoll(value: number) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reduced()) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 520);
      const v = a + (value - a) * (1 - Math.pow(1 - p, 3));
      from.current = v;
      setShown(v);
      if (p < 1) raf = scheduleMotionFrame(tick);
    };
    raf = scheduleMotionFrame(tick);
    return () => cancelMotionFrame(raf);
  }, [value]);
  return shown;
}

/** Marks the words in a quote */
function Quote({ text, mark }: { text: string; mark?: string }) {
  const at = mark ? text.toLowerCase().indexOf(mark.toLowerCase()) : -1;
  if (!mark || at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="px-0.5 rounded-[3px] bg-warning-soft text-inherit">
        {text.slice(at, at + mark.length)}
      </mark>
      {text.slice(at + mark.length)}
    </>
  );
}

/*
 * A light that runs along the line – Agent Crew's way: stacked dashes of growing length share one head, so it's full at
 * the front and fades to nothing at the tail
 */
const LAYERS = 8;

function Light({ d }: { d: string }) {
  const ref = useRef<SVGGElement>(null);
  const len = useRef(0);
  useEffect(() => {
    const g = ref.current;
    if (!g || reduced()) return;
    const paths = [...g.querySelectorAll("path")];
    const total = paths[0]?.getTotalLength() ?? 0;
    if (!total) return;
    // Only restart when the line really changed length – it is re-measured while the list scrolls
    if (Math.abs(total - len.current) < 2 && g.dataset.on) return;
    len.current = total;
    g.dataset.on = "1";
    const L = Math.min(80, total * 0.6);
    const runs = paths.map((el, k) => {
      const l = (L * (k + 1)) / LAYERS;
      el.style.strokeDasharray = `${l} ${total + L * 2}`;
      return el.animate(
        [
          {
            strokeDashoffset: l,
          },
          {
            strokeDashoffset: -(total + L) + l,
          },
        ],
        {
          duration: Math.max(900, total * 4.5),
          easing: "cubic-bezier(0.45, 0, 0.25, 1)",
          iterations: Infinity,
        },
      );
    });
    return () => {
      g.dataset.on = "";
      runs.forEach((r) => r.cancel());
    };
  }, [d]);
  return (
    <g
      ref={ref}
      data-slot="deep-research-progress-light"
      className="motion-reduce:hidden [filter:drop-shadow(0_0_3px_color-mix(in_srgb,var(--info)_60%,transparent))] [&>path]:fill-none [&>path]:stroke-info [&>path]:stroke-2 [&>path]:[stroke-opacity:0.3] [&>path]:[stroke-linecap:butt]"
    >
      {Array.from(
        {
          length: LAYERS,
        },
        (_, k) => (
          <path
            key={k}
            d={d}
            style={{
              strokeDasharray: `0 ${1e6}`,
            }}
          />
        ),
      )}
    </g>
  );
}

/* ---------- The component ---------- */

const MAX_CITES = 3;

export function DeepResearchProgress({
  question,
  sources: rawSources,
  sections: rawSections,
  agent = {
    id: "research",
    name: "Research agent",
  },
  elapsed,
  status = "running",
  onStop,
  onDeeper,
  onOpen,
  rows = 4,
  className,
}: DeepResearchProgressProps) {
  // Duplicate ids would mix up rows – the first one wins
  const uniq = <T extends { id: string }>(list: T[] | undefined) => {
    const seen = new Set<string>();
    return (Array.isArray(list) ? list : []).filter(
      (x) => x && typeof x.id === "string" && !seen.has(x.id) && !!seen.add(x.id),
    );
  };
  const sources = uniq(rawSources);
  const sections = uniq(rawSections);
  const byId = new Map(sources.map((s) => [s.id, s]));
  const running = status === "running";
  const reading = running ? sources.find((s) => s.status === "reading") : undefined;
  const writing = running ? sections.find((s) => s.status === "writing") : undefined;
  // The line runs from the source it reads to the first of its sections not written yet – else the one being written
  const target = reading
    ? ((reading.sections ?? [])
        .map((id) => sections.find((s) => s.id === id))
        .find((s) => s && s.status !== "done") ?? writing)
    : undefined;
  const read = sources.filter((s) => s.status === "read").length;
  const cites = sections.reduce(
    (n, s) => n + (s.cites ?? []).filter((id) => byId.has(id)).length,
    0,
  );
  const words = sections.reduce((n, s) => n + num(s.words), 0);
  const done = sections.filter((s) => s.status === "done").length;
  const readN = useRoll(read);
  const citesN = useRoll(cites);
  const wordsN = useRoll(words);

  // The source list – roving focus with the arrows, a card per source
  const listRef = useRef<HTMLUListElement>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [kbd, setKbd] = useState<string | null>(null);
  const cardId = opened ?? kbd ?? hover;
  const card = cardId ? byId.get(cardId) : undefined;
  const popId = "drp-pop-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const tabId = focusId && byId.has(focusId) ? focusId : (reading?.id ?? sources[0]?.id);

  // Keep the source being read in view – unless a card is open
  useEffect(() => {
    if (!reading || cardId) return;
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-id="${CSS.escape(reading.id)}"]`);
    if (!list || !row) return;
    const top = row.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + row.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTo({
        top: Math.max(0, top - list.clientHeight / 2 + row.offsetHeight / 2),
        behavior: reduced() ? "auto" : "smooth",
      });
  }, [reading?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // More below: the list's foot fades out
  const [more, setMore] = useState(false);
  const checkMore = () => {
    const l = listRef.current;
    setMore(!!l && l.scrollHeight - l.scrollTop - l.clientHeight > 4);
  };
  useLayoutEffect(checkMore, [sources.length, rows]); // eslint-disable-line react-hooks/exhaustive-deps

  // A click outside or Esc closes an opened card
  useEffect(() => {
    if (!opened) return;
    const down = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element | null;
      if (
        t?.closest?.(
          '[data-slot="deep-research-progress-source"], [data-slot="deep-research-progress-popover"]',
        )
      )
        return;
      setOpened(null);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [opened]);

  const onKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const ids = sources.map((s) => s.id);
    const i = ids.indexOf(tabId ?? "");
    let next: string | undefined;
    if (e.key === "ArrowDown") next = ids[Math.min(ids.length - 1, i + 1)];
    else if (e.key === "ArrowUp") next = ids[Math.max(0, i - 1)];
    else if (e.key === "Home") next = ids[0];
    else if (e.key === "End") next = ids[ids.length - 1];
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (tabId) setOpened((o) => (o === tabId ? null : tabId));
      return;
    } else if (e.key === "Escape") {
      if (opened || kbd) {
        e.stopPropagation();
        setOpened(null);
        setKbd(null);
      }
      return;
    } else return;
    e.preventDefault();
    if (!next) return;
    setFocusId(next);
    setOpened(null);
    setKbd(next);
    listRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(next)}"]`)?.focus();
  };

  // The line – from the source row being read to the section being written, measured from the layout
  const root = useRef<HTMLDivElement>(null);
  const [wire, setWire] = useState<Wire | null>(null);
  const [size, setSize] = useState({
    w: 0,
    h: 0,
  });
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const place = () => {
      setSize({
        w: el.offsetWidth,
        h: el.offsetHeight,
      });
      checkMore();
      const stacked = getComputedStyle(el).getPropertyValue("--rshc-stacked").trim() === "1";
      if (!reading || !target || stacked) return setWire(null);
      const box = el.getBoundingClientRect();
      const k = el.offsetWidth ? box.width / el.offsetWidth : 1;
      const list = listRef.current;
      const row = list?.querySelector<HTMLElement>(`[data-id="${CSS.escape(reading.id)}"]`);
      const sec = el.querySelector<HTMLElement>(`[data-sec="${CSS.escape(target.id)}"]`);
      if (!row || !sec || !list) return setWire(null);
      const r = row.getBoundingClientRect();
      const lb = list.getBoundingClientRect();
      const s = sec.getBoundingClientRect();
      // Out of the list's view: the line leaves from the list's edge
      const y1 =
        (Math.min(Math.max((r.top + r.bottom) / 2, lb.top + 10), lb.bottom - 10) - box.top) / k;
      const x1 = (lb.right - box.left) / k + 8;
      const x2 = (s.left - box.left) / k;
      const y2 = (s.top + 22 - box.top) / k;
      // Straight lines only – across, down or up in the middle, across again – with rounded corners like Agent Tree's
      const mx = Math.round((x1 + x2) / 2);
      const dy = y2 - y1;
      const rad = Math.min(8, Math.abs(dy) / 2, (x2 - x1) / 4);
      const d =
        Math.abs(dy) < 1
          ? `M${x1} ${y1}H${x2}`
          : `M${x1} ${y1}H${mx - rad}Q${mx} ${y1} ${mx} ${y1 + Math.sign(dy) * rad}V${y2 - Math.sign(dy) * rad}Q${mx} ${y2} ${mx + rad} ${y2}H${x2}`;
      setWire({
        d,
        from: [x1, y1],
        to: [x2, y2],
      });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    const list = listRef.current;
    list?.addEventListener("scroll", place, {
      passive: true,
    });
    // The list scrolls smoothly to the source – follow it for a moment
    let raf = 0;
    const until = performance.now() + 600;
    const follow = () => {
      place();
      if (performance.now() < until) raf = scheduleMotionFrame(follow);
    };
    raf = scheduleMotionFrame(follow);
    return () => {
      ro.disconnect();
      list?.removeEventListener("scroll", place);
      cancelMotionFrame(raf);
    };
  }, [reading?.id, target?.id, sources.length, sections.length]);

  // Card position – under its row, inside the sources column
  const colRef = useRef<HTMLDivElement>(null);
  const [cardTop, setCardTop] = useState(0);
  useLayoutEffect(() => {
    if (!card) return;
    const col = colRef.current;
    const row = listRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(card.id)}"]`);
    if (!col || !row) return;
    const c = col.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    const k = col.offsetWidth ? c.width / col.offsetWidth : 1;
    setCardTop((r.bottom - c.top) / k + 6);
  }, [card?.id]);

  const live =
    status === "done"
      ? `Report ready – ${sections.length} sections, ${fmt(words)} words, ${read} sources`
      : status === "stopped"
        ? "Research stopped"
        : reading
          ? `Reading ${reading.title}`
          : writing
            ? `Writing ${writing.title}`
            : "Searching";
  const ring = sections.length ? done / sections.length : 0;

  return (
    <section
      data-slot="deep-research-progress"
      className={cn(
        "@container/rsh relative box-border grid w-full grid-cols-[minmax(0,1fr)] rounded-panel bg-card text-left font-sans text-[13px] leading-5 text-muted-foreground tabular-nums antialiased shadow-card ring-1 ring-border/75 forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      aria-label={question ? `Deep research: ${question}` : "Deep research"}
      data-status={status}
    >
      <header
        data-slot="deep-research-progress-head"
        className="flex items-center gap-2 min-w-0 pt-3.5 pr-3.5 pb-0 pl-[18px] @max-[380px]/rsh:pl-3.5"
      >
        <span
          data-slot="deep-research-progress-agent"
          className="flex flex-1 items-center gap-2 min-w-0"
        >
          <Mark id={agent.id} busy={running} />
          <span
            data-slot="deep-research-progress-agent-name"
            className="min-w-0 truncate font-medium text-foreground"
            dir="auto"
          >
            {agent.name || "Research agent"}
          </span>
          {agent.model ? (
            <span
              data-slot="deep-research-progress-model"
              className="inline-flex flex-[0_1_auto] items-center gap-[5px] min-w-0 h-[22px] pr-[7px] pl-1.5 rounded-sm bg-muted text-[12px] text-muted-foreground whitespace-nowrap @max-[380px]/rsh:hidden"
            >
              {agent.logo ? (
                <span className="grid flex-none place-items-center size-3 [&>svg]:block [&>svg]:size-3">
                  {agent.logo}
                </span>
              ) : null}
              <span className="truncate" dir="auto">
                {agent.model}
              </span>
            </span>
          ) : null}
        </span>
        <span
          data-slot="deep-research-progress-state"
          className={cn(
            "flex-none text-[12px]",
            status === "done"
              ? "h-[22px] px-2 rounded-sm bg-success-soft text-success font-medium leading-[22px]"
              : "text-muted-foreground",
          )}
          data-status={status}
        >
          {status === "done" ? "Ready" : status === "stopped" ? "Stopped" : clock(elapsed ?? 0)}
        </span>
        {running && onStop ? (
          <ControlButton
            type="button"
            data-slot="deep-research-progress-stop"
            className={headerBtnVariants({ tone: "secondary" })}
            onClick={onStop}
          >
            <Stop />
            Stop
          </ControlButton>
        ) : null}
      </header>
      <div
        ref={root}
        data-slot="deep-research-progress-body"
        className="[--rshc-stacked:0] @max-[560px]/rsh:[--rshc-stacked:1] relative grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-x-9 px-3.5 pt-3 pb-3.5 @max-[560px]/rsh:grid-cols-[minmax(0,1fr)] @max-[560px]/rsh:gap-y-3.5 @max-[380px]/rsh:px-2.5"
      >
        <svg
          data-slot="deep-research-progress-wires"
          className="absolute top-0 left-0 z-2 block overflow-visible pointer-events-none @max-[560px]/rsh:hidden"
          width={size.w}
          height={size.h}
          viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
          aria-hidden="true"
        >
          {wire ? (
            <>
              <path
                d={wire.d}
                className="fill-none [stroke:color-mix(in_srgb,var(--info)_35%,transparent)] stroke-[1.25] [stroke-linecap:round]"
              />
              <Light key={`${reading?.id}-${target?.id}`} d={wire.d} />
              {[wire.from, wire.to].map((p, i) => (
                <circle
                  key={i}
                  cx={p[0]}
                  cy={p[1]}
                  r={3.25}
                  className="fill-card stroke-info [stroke-width:1.5]"
                />
              ))}
            </>
          ) : null}
        </svg>
        <div
          ref={colRef}
          data-slot="deep-research-progress-sources-col"
          className="relative flex flex-col min-w-0"
        >
          <div
            data-slot="deep-research-progress-col-head"
            className="flex items-center justify-between gap-2 h-6 px-1.5 text-[12px] text-muted-foreground"
          >
            <span>Sources</span>
            {reading ? (
              <span
                data-slot="deep-research-progress-now"
                className="inline-flex items-center h-[18px] px-1.5 rounded-[5px] bg-info-soft text-[11px] font-medium text-info"
              >
                Reading
              </span>
            ) : null}
          </div>
          {sources.length ? (
            <ul
              ref={listRef}
              data-slot="deep-research-progress-sources"
              className={cn(
                "relative grid flex-[1_0_0] h-0 content-start auto-rows-[36px] mt-1 mb-0 p-0 list-none overflow-y-auto overscroll-contain no-scrollbar [&::-webkit-scrollbar]:hidden outline-none @max-[560px]/rsh:flex-none @max-[560px]/rsh:h-auto @max-[560px]/rsh:!min-h-0 @max-[560px]/rsh:max-h-[184px]",
                more &&
                  "[mask-image:linear-gradient(to_bottom,#000_calc(100%-22px),transparent)] [-webkit-mask-image:linear-gradient(to_bottom,#000_calc(100%-22px),transparent)]",
              )}
              role="listbox"
              aria-label="Sources"
              onKeyDown={onKey}
              onScroll={checkMore}
              data-more={more ? "" : undefined}
              style={{
                minHeight:
                  Math.min(sources.length, Math.max(1, Math.round(num(rows) || 4))) * 36 + 4,
              }}
            >
              {sources.map((s) => (
                <li
                  key={s.id}
                  data-id={s.id}
                  data-slot="deep-research-progress-source"
                  role="option"
                  aria-selected={cardId === s.id}
                  aria-controls={cardId === s.id ? popId : undefined}
                  aria-description={`${s.title || s.domain}, ${s.domain}, ${s.status === "read" ? "read" : s.status === "reading" ? "reading now" : s.status === "skipped" ? "skipped" : "queued"}`}
                  tabIndex={s.id === tabId ? 0 : -1}
                  className={sourceRowVariants({ status: s.status })}
                  data-status={s.status}
                  data-open={cardId === s.id ? "" : undefined}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setHover(s.id)}
                  onPointerLeave={() => setHover((h) => (h === s.id ? null : h))}
                  onFocus={(e) => {
                    setFocusId(s.id);
                    if (e.currentTarget.matches(":focus-visible")) setKbd(s.id);
                  }}
                  onBlur={() => setKbd(null)}
                  onClick={() => setOpened((o) => (o === s.id ? null : s.id))}
                >
                  <Tile src={s} />
                  <span className="grid flex-1 min-w-0 leading-[15px]">
                    <span
                      className={cn(
                        "min-w-0 truncate text-foreground",
                        s.status === "skipped" && "line-through decoration-muted-foreground/50",
                        s.status === "reading" && running && SHINE_CLASS,
                      )}
                      dir="auto"
                      data-shine={s.status === "reading" && running ? "" : undefined}
                    >
                      {s.title || s.domain || "Untitled source"}
                    </span>
                    <span
                      className="min-w-0 truncate text-[11.5px] text-muted-foreground"
                      dir="auto"
                    >
                      {s.domain}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "grid flex-none place-items-center min-w-3.5 h-3.5 text-[11px]",
                      s.status === "read" ? "text-success" : "text-muted-foreground",
                    )}
                    aria-hidden="true"
                  >
                    {s.status === "read" ? (
                      <Check />
                    ) : s.status === "reading" && running ? (
                      <span className="size-3 rounded-full border-[1.5px] border-info/25 border-t-info motion-safe:animate-spin motion-safe:[animation-duration:800ms]" />
                    ) : s.status === "skipped" ? (
                      "Skipped"
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 px-1.5 py-2.5 text-[12px] text-muted-foreground">
              {running ? "Searching the web…" : "No sources"}
            </p>
          )}
          {card ? (
            <div
              id={popId}
              data-slot="deep-research-progress-popover"
              className="absolute -right-1.5 -left-1.5 z-6 grid gap-2.5 p-3 rounded-[12px] bg-popover text-popover-foreground shadow-float ring-1 ring-border pointer-events-auto origin-top motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
              role="tooltip"
              style={{
                top: cardTop,
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Tile src={card} />
                <span className="grid flex-1 min-w-0 leading-4">
                  <b className="truncate font-medium text-foreground" dir="auto">
                    {card.title || card.domain || "Untitled source"}
                  </b>
                  <span className="truncate text-[12px] text-muted-foreground" dir="auto">
                    {card.domain}
                  </span>
                </span>
              </div>
              {card.quote ? (
                <blockquote
                  className="m-0 px-2.5 py-2 rounded-md bg-muted/60 ring-1 ring-inset ring-border/75 text-[12.5px] leading-[19px] text-foreground wrap-anywhere line-clamp-5"
                  dir="auto"
                >
                  <Quote text={card.quote} mark={card.mark} />
                </blockquote>
              ) : null}
              <div className="flex items-center flex-wrap gap-1.5 min-w-0 text-[12px] text-muted-foreground">
                {(() => {
                  const where = sections.filter((x) => (x.cites ?? []).includes(card.id));
                  return where.length ? (
                    <>
                      <span>Cited in</span>
                      {where.map((x) => (
                        <span
                          key={x.id}
                          className="max-w-full truncate px-1.5 rounded-[5px] bg-muted text-[11.5px] leading-[18px] text-muted-foreground"
                          dir="auto"
                        >
                          {x.title}
                        </span>
                      ))}
                    </>
                  ) : (
                    <span>
                      {card.status === "skipped"
                        ? "Skipped – not relevant"
                        : card.status === "reading"
                          ? "Reading now"
                          : "Not cited yet"}
                    </span>
                  );
                })()}
              </div>
            </div>
          ) : null}
        </div>
        <div data-slot="deep-research-progress-report-col" className="relative min-w-0">
          <div className="flex items-center justify-between gap-2 h-6 px-1.5 text-[12px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Doc />
              Report
            </span>
          </div>
          {sections.length ? null : (
            <p className="m-0 px-1.5 py-2.5 text-[12px] text-muted-foreground">
              {running ? "The outline comes once it has searched" : "No sections"}
            </p>
          )}
          <ol
            data-slot="deep-research-progress-sections"
            className="grid gap-1.5 mt-1 mb-0 p-0 list-none"
          >
            {sections.map((s, i) => {
              const list = (s.cites ?? [])
                .map((id) => byId.get(id))
                .filter(Boolean) as ResearchSource[];
              const isWriting = s.status === "writing" && running;
              const showDeeper = Boolean(onDeeper && running && s.status !== "done" && !s.deeper);
              return (
                <li
                  key={s.id}
                  data-sec={s.id}
                  data-slot="deep-research-progress-section"
                  className={sectionCardVariants({
                    state: isWriting ? "writing" : s.status === "queued" ? "queued" : "default",
                  })}
                  data-status={s.status}
                  data-now={isWriting ? "" : undefined}
                  data-hit={target?.id === s.id ? "" : undefined}
                >
                  <span
                    className="grid flex-none place-items-center w-4 h-5 text-success"
                    aria-hidden="true"
                  >
                    {s.status === "done" ? (
                      <Check className="size-4 p-[3px] rounded-full bg-success-soft motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both" />
                    ) : isWriting ? (
                      <span className="size-3 rounded-full border-[1.5px] border-info/25 border-t-info motion-safe:animate-spin motion-safe:[animation-duration:800ms]" />
                    ) : (
                      <span className="size-3 rounded-full border-[1.25px] border-dashed border-muted-foreground/45" />
                    )}
                  </span>
                  <span className="grid flex-1 min-w-0 gap-px">
                    <span
                      className={cn(
                        "flex items-center gap-1.5 min-w-0 font-medium text-foreground",
                        showDeeper && "@max-[560px]/rsh:pr-[22px]",
                      )}
                    >
                      <span className="flex-none font-normal text-muted-foreground">{i + 1}</span>
                      <span
                        className={cn("min-w-0 truncate", isWriting && SHINE_CLASS)}
                        dir="auto"
                        data-shine={isWriting ? "" : undefined}
                      >
                        {s.title}
                      </span>
                      {s.deeper ? (
                        <span className="flex-none px-1.5 rounded-[5px] bg-info-soft text-[11px] font-medium leading-[18px] text-info">
                          Deeper
                        </span>
                      ) : null}
                      <span
                        data-slot="deep-research-progress-words"
                        className="flex-none ml-auto pl-1.5 text-[12px] font-normal text-muted-foreground whitespace-nowrap transition-opacity duration-150 motion-reduce:transition-none @max-[560px]/rsh:hidden @max-[380px]/rsh:text-[11.5px]"
                      >
                        {num(s.words) ? `${short(num(s.words))} words` : ""}
                      </span>
                      {showDeeper ? (
                        <ControlButton
                          type="button"
                          data-slot="deep-research-progress-deeper"
                          className="absolute top-[9px] right-2 grid place-items-center size-[22px] [@media(pointer:coarse)]:size-7 border-0 rounded-sm bg-transparent text-muted-foreground opacity-0 group-hover/sec:opacity-100 focus-visible:opacity-100 @max-[560px]/rsh:opacity-100 hover:bg-muted hover:text-foreground transition-[opacity,background-color,color] duration-150 motion-reduce:transition-none cursor-pointer [-webkit-tap-highlight-color:transparent]"
                          aria-label={`Dig deeper into ${s.title}`}
                          title="Dig deeper"
                          onClick={() => onDeeper?.(s.id)}
                        >
                          <Deeper />
                        </ControlButton>
                      ) : null}
                    </span>
                    <span className="flex items-center gap-2.5 min-w-0 h-5">
                      <span
                        className="flex-1 min-w-0 truncate text-[12px] leading-[18px] text-muted-foreground"
                        dir="auto"
                      >
                        {s.summary ||
                          (s.status === "queued"
                            ? "Waiting for sources"
                            : isWriting
                              ? "Writing…"
                              : "")}
                      </span>
                      {list.length ? (
                        <span
                          className="flex items-center"
                          role="img"
                          aria-label={`${list.length} ${list.length === 1 ? "citation" : "citations"}`}
                        >
                          {list.slice(-MAX_CITES).map((c) => (
                            <span
                              key={c.id}
                              className="block -ml-[5px] first:ml-0 rounded-sm ring-[1.5px] ring-card motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:slide-in-from-top-1 motion-safe:animation-duration-[520ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                            >
                              <Tile src={c} small />
                            </span>
                          ))}
                          {list.length > MAX_CITES ? (
                            <span className="ml-1 text-[11.5px] text-muted-foreground">
                              +{list.length - MAX_CITES}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <footer
        data-slot="deep-research-progress-foot"
        className="flex items-center justify-between gap-3 min-h-[52px] py-2 pr-3.5 pl-[18px] border-t border-border/75 @max-[380px]/rsh:pl-3.5"
      >
        <div className="flex items-center flex-wrap gap-x-[18px] gap-y-1.5 min-w-0 @max-[440px]/rsh:gap-x-3.5 @max-[440px]/rsh:flex-nowrap">
          <div className="inline-flex items-baseline gap-1.5 text-[12px] leading-5 whitespace-nowrap">
            <SourcesIcon />
            <span className="@max-[440px]/rsh:sr-only">Sources</span>
            <b className="text-[13px] font-medium text-foreground">
              {fmt(readN)}
              <i className="not-italic font-normal text-muted-foreground">
                {" "}
                / {fmt(sources.filter((s) => s.status !== "skipped").length)}
              </i>
            </b>
          </div>
          <div className="inline-flex items-baseline gap-1.5 text-[12px] leading-5 whitespace-nowrap">
            <CitationsIcon />
            <span className="@max-[440px]/rsh:sr-only">Citations</span>
            <b className="text-[13px] font-medium text-foreground">{fmt(citesN)}</b>
          </div>
          <div className="inline-flex items-baseline gap-1.5 text-[12px] leading-5 whitespace-nowrap">
            <WordsIcon />
            <span className="@max-[440px]/rsh:sr-only">Words</span>
            <b className="text-[13px] font-medium text-foreground">{short(wordsN)}</b>
          </div>
        </div>
        {status === "done" && onOpen ? (
          <ControlButton
            type="button"
            data-slot="deep-research-progress-open"
            className={headerBtnVariants({ tone: "primary" })}
            onClick={onOpen}
          >
            Open report
          </ControlButton>
        ) : (
          <div
            data-slot="deep-research-progress-progress"
            className="inline-flex flex-none items-center gap-1.5 text-[12px] leading-5 whitespace-nowrap"
            aria-label={`${done} of ${sections.length} sections written`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              aria-hidden="true"
              className="block flex-none"
            >
              <circle cx="8" cy="8" r="6" className="fill-none stroke-border stroke-2" />
              <circle
                cx="8"
                cy="8"
                r="6"
                pathLength="100"
                className="fill-none stroke-info stroke-2 [stroke-linecap:round] -rotate-90 origin-center transition-[stroke-dasharray] duration-[600ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
                style={{
                  strokeDasharray: `${ring * 100} 100`,
                }}
                data-fill=""
              />
            </svg>
            <b className="text-[13px] font-medium text-foreground">
              {done}/{sections.length}
            </b>
            <span>sections</span>
          </div>
        )}
      </footer>
      <span className="sr-only" aria-live="polite">
        {live}
      </span>
    </section>
  );
}

export default DeepResearchProgress;
