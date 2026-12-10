"use client";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Agent Workbench – one agent at work: who asked, what it reads, which tools it calls, in a single self-contained file.
 *   · the person who asked on the left, with their message
 *   · the agent in the middle, with a work area that shows what it does right now – the newest step shimmering
 *   · the files it was given on the right, under a macOS folder, the one it reads lit up
 *   · its tools below as cards – what each may do and where, and what it did last; the one it calls lights up
 *   · soft rounded connectors join them, and a light runs along the one in use
 *   · click the agent, a tool or a file and an info card opens below it
 */

export type WorkbenchTool = {
  id: string;
  name: string;
  logo?: ReactNode;
  /** What it may do and where – "Read & send · lea@lumen.co" */
  scope?: string;
  /** What it did last – "Sent the weekly digest" */
  last?: string;
  /** When that was – "2h ago" */
  when?: string;
  /** More about it, in its info card – { label: "Connected", value: "Mar 4" } */
  details?: WorkbenchDetail[];
};

/** One line in an info card: a quiet label on the left, its value on the right */
export type WorkbenchDetail = {
  label: string;
  value: ReactNode;
};

export type WorkbenchFile = {
  id: string;
  name: string;
  logo?: ReactNode;
  /** "48 KB", "12 pages" */
  meta?: string;
  /** More about it, in its info card – { label: "Added", value: "Today, 9:40" } */
  details?: WorkbenchDetail[];
};

export type WorkbenchStep = {
  id: string;
  /** What the agent does – "Checking Marc's calendar" */
  text: string;
  /** Where it reaches for it: a tool id, "files" or "user" */
  at?: string;
  /** Still going – it shimmers, and the light runs to where it reaches */
  running?: boolean;
};

export type AgentWorkContextProps = {
  /** Who asked – photo is a URL shown round beside the name (avatar takes your own node instead); without one, or if it
   * doesn't load, the person's full mark */
  user: {
    name: string;
    message: string;
    photo?: string;
    avatar?: ReactNode;
  };
  /** details go in its info card – { label: "Model", value: "…" } */
  agent: {
    id: string;
    name: string;
    subtitle?: string;
    details?: WorkbenchDetail[];
  };
  tools: WorkbenchTool[];
  files?: WorkbenchFile[];
  /** What the agent did and does, oldest first – the last three show in its work area */
  steps: WorkbenchStep[];
  /** The file it reads right now */
  reading?: string;
  /** Finished – the agent says Done and nothing runs */
  done?: boolean;
  title?: string;
  className?: string;
};

type Wire = {
  id: string;
  d: string;
  from: [number, number];
  to: [number, number];
};

/* ---------- Styles ---------- */

const cardBase =
  "relative z-1 min-w-0 rounded-[12px] bg-card shadow-card ring-[0.5px] ring-border/70 transition-[box-shadow,background-color] duration-300 motion-reduce:transition-none has-[>[data-slot=workbench-hit]:hover]:shadow-md data-open:shadow-md data-open:z-4 forced-colors:border forced-colors:border-[CanvasText]";

const tagVariants = cva(
  "flex-none self-start px-1.5 rounded-[5px] text-[11px] font-medium leading-[18px] transition-[background-color,color] duration-200 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      state: {
        ready: "bg-muted text-muted-foreground",
        on: "bg-info-soft text-info",
        used: "bg-success-soft text-success",
      },
    },
    defaultVariants: {
      state: "ready",
    },
  },
);

const shineClass =
  "bg-[linear-gradient(90deg,var(--muted-foreground)_0_35%,var(--foreground)_50%,var(--muted-foreground)_65%_100%)] bg-[position:100%_0] bg-[length:260%_100%] bg-clip-text [-webkit-text-fill-color:transparent] motion-safe:animate-[shimmer_2s_linear_infinite] motion-reduce:bg-none motion-reduce:[-webkit-text-fill-color:currentColor]";

/* ---------- Icons and marks ---------- */

function Mark({ id, busy, person }: { id: string; busy?: boolean; person?: boolean }) {
  const cells = person ? [1, 1, 1, 1, 1, 1, 1, 1, 1] : pixelPattern(id);
  return (
    <span
      data-slot="workbench-mark"
      className="grid [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center] size-4"
      data-busy={busy ? "" : undefined}
      data-person={person ? "" : undefined}
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px]",
            person ? "bg-foreground" : "bg-info",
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

/** The macOS folder: a darker back with its tab, a lighter front with a soft top light and two creases near the foot */
function FolderLogo({ className }: { className?: string }) {
  const id = "awbc-folder-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg viewBox="0 0 32 26" className={cn("block flex-none", className)} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3E9FDF" />
          <stop offset="1" stopColor="#2B88D2" />
        </linearGradient>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#74C9F9" />
          <stop offset="1" stopColor="#5BB6EE" />
        </linearGradient>
      </defs>
      <path
        d="M3.2 0h7.6c1.1 0 1.8.3 2.6 1l1.5 1.3c.6.5 1.2.7 2 .7h11.9A3.2 3.2 0 0 1 32 6.2v16.6a3.2 3.2 0 0 1-3.2 3.2H3.2A3.2 3.2 0 0 1 0 22.8V3.2A3.2 3.2 0 0 1 3.2 0Z"
        fill={`url(#${id}b)`}
      />
      <rect y="5" width="32" height="21" rx="3.2" fill={`url(#${id}f)`} />
      <rect x="0.6" y="5.3" width="30.8" height="0.8" rx="0.4" fill="#fff" opacity="0.28" />
      <rect y="21.2" width="32" height="0.7" fill="#fff" opacity="0.22" />
      <rect y="22.8" width="32" height="0.7" fill="#fff" opacity="0.16" />
    </svg>
  );
}

/* A plain page, for a file without a logo – Hugeicons Free (MIT, © Hugeicons, hugeicons.com) */
const FileIcon = () => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block flex-none text-muted-foreground"
  >
    <path d="M14 2.5H7A2.5 2.5 0 0 0 4.5 5v14A2.5 2.5 0 0 0 7 21.5h10a2.5 2.5 0 0 0 2.5-2.5V8Z" />
    <path d="M14 2.5V8h5.5" />
  </svg>
);

/* Check: Hugeicons Free (MIT, © Hugeicons, hugeicons.com) */
const Check = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block flex-none"
  >
    <path d="M5 13l4 4L19 7" />
  </svg>
);

/* A turning ring – the agent is at work */
const Spinner = () => (
  <svg
    className="block flex-none motion-safe:animate-spin motion-safe:[animation-duration:900ms]"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
    <path
      d="M12 3.5A8.5 8.5 0 0 1 20.5 12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2.5"
    />
  </svg>
);

/* ---------- Light along a connector ---------- */

const LAYERS = 8;

function Light({ d }: { d: string }) {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    const g = ref.current;
    if (!g || reduced()) return;
    const paths = [...g.querySelectorAll("path")];
    const len = paths[0]?.getTotalLength() ?? 0;
    if (!len) return;
    const L = Math.min(72, len * 0.7);
    const runs = paths.map((el, k) => {
      const l = (L * (k + 1)) / LAYERS;
      el.style.strokeDasharray = `${l} ${len + L * 2}`;
      // The head runs from before the start to past the end; each dash trails it by its own length
      return el.animate([{ strokeDashoffset: l }, { strokeDashoffset: -(len + L) + l }], {
        duration: Math.max(700, len * 4),
        easing: "cubic-bezier(0.45, 0, 0.25, 1)",
        iterations: Infinity,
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

/* ---------- Popover card ---------- */

function Pop({
  id,
  side,
  align,
  leaving,
  inFile,
  label,
  head,
  facts,
  children,
}: {
  id: string;
  side: "above" | "below";
  align?: "end";
  leaving?: boolean;
  inFile?: boolean;
  label: string;
  head: ReactNode;
  facts: WorkbenchDetail[];
  children?: ReactNode;
}) {
  const rows = facts.filter((f) => f.value !== undefined && f.value !== null && f.value !== "");
  return (
    <div
      id={id}
      data-slot="workbench-pop"
      className={cn(
        "absolute left-0 z-5 grid gap-2.5 w-full p-3 rounded-[12px] bg-popover shadow-float ring-[0.5px] ring-border text-muted-foreground cursor-auto forced-colors:border forced-colors:border-[CanvasText]",
        inFile
          ? "top-[calc(100%+6px)] right-[-10px] left-[-10px] w-auto"
          : side === "below"
            ? "top-[calc(100%+8px)] origin-top"
            : "bottom-[calc(100%+8px)] origin-bottom",
        align === "end" && "right-0 left-auto",
        leaving
          ? cn(
              "pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:zoom-out-95 motion-safe:duration-[130ms] motion-safe:ease-in fill-mode-both",
              side === "below"
                ? "motion-safe:slide-out-to-top-1"
                : "motion-safe:slide-out-to-bottom-1",
            )
          : cn(
              "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] fill-mode-both",
              side === "below"
                ? "motion-safe:slide-in-from-top-1"
                : "motion-safe:slide-in-from-bottom-1",
            ),
      )}
      role="dialog"
      aria-label={label}
      data-side={side}
      data-align={align}
      data-leaving={leaving ? "" : undefined}
    >
      <div className="flex items-center gap-2.5 min-w-0 px-0.5">{head}</div>
      {rows.length ? (
        <dl className="grid m-0 px-2.5 py-1 rounded-md bg-muted/60 shadow-[inset_0_0_0_0.5px_var(--border)] text-[12px] leading-6">
          {rows.map((f, k) => (
            <div key={`${f.label}${k}`} className="flex gap-4 min-w-0">
              <dt className="flex-none text-muted-foreground" dir="auto">
                {f.label}
              </dt>
              <dd
                className="flex-1 min-w-0 m-0 overflow-hidden text-foreground text-end whitespace-nowrap text-ellipsis"
                dir="auto"
                title={typeof f.value === "string" ? f.value : undefined}
              >
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {children}
    </div>
  );
}

/* ---------- The workbench ---------- */

const MAX_TOOLS = 4;
const MAX_FILES = 4;
const R = 10;

export function AgentWorkContext({
  user,
  agent,
  tools,
  files = [],
  steps,
  reading,
  done = false,
  title = "Agent workbench",
  className,
}: AgentWorkContextProps) {
  const running = done ? undefined : steps.find((s) => s.running);
  // Up to four tools as cards; with more, the last spot sums up the rest – their lines would cross otherwise
  const shownTools = tools.length > MAX_TOOLS ? tools.slice(0, MAX_TOOLS - 1) : tools;
  const moreTools = tools.slice(shownTools.length);
  const [photoFailed, setPhotoFailed] = useState(false);
  const active = running?.at;
  // The newest step on top – each new one comes in from above and pushes the others down
  const recent = steps.slice(-3).reverse();
  const liveId = useId();

  // One info card open at a time – click the agent, a tool or a file; click again, click outside or Esc closes it
  const [pop, setPop] = useState<{
    kind: "agent" | "tool" | "file";
    id: string;
    leaving?: boolean;
  } | null>(null);
  const popId = "awbc-pop-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const trigger = useRef<HTMLElement | null>(null);
  const leaveTimer = useRef(0);
  const close = (refocus?: boolean) => {
    window.clearTimeout(leaveTimer.current);
    setPop((p) => (p ? { ...p, leaving: true } : p));
    leaveTimer.current = window.setTimeout(
      () => setPop((p) => (p?.leaving ? null : p)),
      reduced() ? 0 : 130,
    );
    if (refocus) trigger.current?.focus();
  };
  const toggle = (kind: "agent" | "tool" | "file", id: string, el: HTMLElement) => {
    if (pop && !pop.leaving && pop.kind === kind && pop.id === id) return close();
    window.clearTimeout(leaveTimer.current);
    trigger.current = el;
    setPop({ kind, id });
  };
  const openOn = (kind: "agent" | "tool" | "file", id: string) =>
    pop?.kind === kind && pop.id === id;

  useEffect(() => {
    if (!pop || pop.leaving) return;
    const down = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element | null;
      if (
        t &&
        root.current?.contains(t) &&
        t.closest('[data-slot="workbench-pop"], [data-awbc-trigger]')
      )
        return;
      close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [pop]);
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  const popProps = (kind: "agent" | "tool" | "file", id: string, label: string) => ({
    "data-awbc-trigger": "",
    ...(kind === "file" ? { "aria-description": "Open file details" } : { "aria-label": label }),
    "aria-expanded": openOn(kind, id) && !pop?.leaving,
    "aria-controls": openOn(kind, id) ? popId : undefined,
    onClick: (e: MouseEvent<HTMLElement>) => toggle(kind, id, e.currentTarget),
  });

  const finished = steps.filter((s) => !s.running || done).length;
  const usedTools = tools.filter((t) => steps.some((s) => s.at === t.id)).length;

  // Where the cards stand – the connectors are drawn from their boxes and redrawn whenever the layout moves
  const root = useRef<HTMLDivElement>(null);
  const agentRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const filesRef = useRef<HTMLDivElement>(null);
  const toolRefs = useRef(new Map<string, HTMLDivElement>());
  const [wires, setWires] = useState<Wire[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const place = () => {
      const box = el.getBoundingClientRect();
      const k = el.offsetWidth ? box.width / el.offsetWidth : 1;
      const rect = (n: HTMLElement | null) => {
        if (!n) return null;
        const r = n.getBoundingClientRect();
        return {
          l: (r.left - box.left) / k,
          t: (r.top - box.top) / k,
          r: (r.right - box.left) / k,
          b: (r.bottom - box.top) / k,
        };
      };
      const a = rect(agentRef.current);
      if (!a) return;
      // Stacked (narrow): no connectors – the cards read top to bottom
      const stacked = getComputedStyle(el).getPropertyValue("--awbc-stacked").trim() === "1";
      const next: Wire[] = [];
      if (!stacked) {
        const u = rect(userRef.current);
        const f = rect(filesRef.current);
        const mid = (a.t + a.b) / 2;
        if (u) {
          const y = (u.t + u.b) / 2;
          next.push({
            id: "user",
            d: `M${u.r} ${y}H${a.l}`,
            from: [u.r, y],
            to: [a.l, y],
          });
        }
        if (f)
          next.push({
            id: "files",
            d: `M${a.r} ${mid}H${f.l}`,
            from: [a.r, mid],
            to: [f.l, mid],
          });
        const list = shownTools.map((t) => rect(toolRefs.current.get(t.id) ?? null));
        const cards = list.filter(Boolean) as NonNullable<ReturnType<typeof rect>>[];
        const top = cards.length ? Math.min(...cards.map((c) => c.t)) : a.b + 60;
        const bend = (a.b + top) / 2;
        shownTools.forEach((t, i) => {
          const c = list[i];
          if (!c) return;
          // Each line leaves the agent at its own point and comes into its card from above
          const sx = a.l + ((a.r - a.l) * (i + 1)) / (shownTools.length + 1);
          const ex = (c.l + c.r) / 2;
          // Nearly in line: one straight drop instead of a tiny jog
          if (Math.abs(sx - ex) < 16 && ex > a.l + 12 && ex < a.r - 12) {
            next.push({
              id: t.id,
              d: `M${ex} ${a.b}V${c.t}`,
              from: [ex, a.b],
              to: [ex, c.t],
            });
            return;
          }
          const dir = ex > sx ? 1 : -1;
          const r = Math.min(R, Math.abs(ex - sx) / 2, (bend - a.b) / 2);
          next.push({
            id: t.id,
            d:
              `M${sx} ${a.b}V${bend - r}Q${sx} ${bend} ${sx + dir * r} ${bend}` +
              `H${ex - dir * r}Q${ex} ${bend} ${ex} ${bend + r}V${c.t}`,
            from: [sx, a.b],
            to: [ex, c.t],
          });
        });
      }
      setWires(next);
      setSize({ w: el.offsetWidth, h: el.offsetHeight });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tools.length, files.length]);

  const toolState = (id: string) =>
    active === id ? "on" : steps.some((s) => s.at === id && !s.running) ? "used" : undefined;

  const toolColsCount = Math.max(1, shownTools.length + (moreTools.length ? 1 : 0));
  const toolCols = `repeat(${toolColsCount}, minmax(0, ${toolColsCount < 3 ? "calc((100% - 32px) / 3)" : "1fr"}))`;

  return (
    <section
      data-slot="agent-workbench"
      className={cn(
        "@container relative box-border block w-full font-sans text-[13px] leading-5 text-start text-muted-foreground tabular-nums antialiased [&_svg]:block [&_svg]:flex-none",
        className,
      )}
      aria-label={title}
    >
      <div
        ref={root}
        data-slot="workbench-stage"
        className="relative grid grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)_minmax(0,1.1fr)] [grid-template-areas:'user_agent_files'_'tools_tools_tools'] items-center gap-x-9 gap-y-16 [--awbc-stacked:0] @max-[720px]:[--awbc-stacked:1] @max-[720px]:grid-cols-[minmax(0,1fr)] @max-[720px]:[grid-template-areas:'user'_'agent'_'files'_'tools'] @max-[720px]:gap-y-3"
      >
        <svg
          data-slot="workbench-wires"
          className="absolute top-0 left-0 z-0 overflow-visible pointer-events-none @max-[720px]:hidden"
          width={size.w}
          height={size.h}
          viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
          aria-hidden="true"
        >
          {wires.map((w) => (
            <path
              key={w.id}
              d={w.d}
              className="fill-none [stroke:color-mix(in_srgb,var(--info)_26%,transparent)] data-on:[stroke:color-mix(in_srgb,var(--info)_60%,transparent)] [stroke-width:1.25] [stroke-linecap:round] [transition:stroke_300ms_ease] motion-reduce:transition-none"
              data-on={active === w.id ? "" : undefined}
            />
          ))}
          {wires
            .filter((w) => w.id === active)
            .map((w) => (
              <Light key={`${w.id}-${running?.id}`} d={w.d} />
            ))}
        </svg>

        <svg
          data-slot="workbench-ports"
          className="absolute top-0 left-0 z-2 overflow-visible pointer-events-none @max-[720px]:hidden"
          width={size.w}
          height={size.h}
          viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
          aria-hidden="true"
        >
          {wires.flatMap((w) =>
            [w.from, w.to].map((p, k) => (
              <circle
                key={`${w.id}${k}`}
                cx={p[0]}
                cy={p[1]}
                r={3.25}
                className="fill-card [stroke:color-mix(in_srgb,var(--info)_40%,transparent)] data-on:stroke-info [stroke-width:1.5] [transition:stroke_300ms_ease] motion-reduce:transition-none"
                data-on={active === w.id ? "" : undefined}
              />
            )),
          )}
        </svg>

        {/* User card */}
        <div
          ref={userRef}
          data-slot="workbench-user"
          className={cn(cardBase, "[grid-area:user] grid gap-2.5 pt-3 px-3.5 pb-3.5")}
          data-on={active === "user" ? "" : undefined}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={cn(
                "grid flex-none place-items-center size-[26px]",
                user.avatar || (user.photo && !photoFailed)
                  ? "overflow-hidden rounded-full ring-[0.5px] ring-border [&>img]:block [&>img]:size-full [&>img]:object-cover"
                  : "rounded-[7px] bg-card shadow-xs ring-[0.5px] ring-border/70",
              )}
              data-photo={user.avatar || (user.photo && !photoFailed) ? "" : undefined}
            >
              {user.avatar ??
                (user.photo && !photoFailed ? (
                  <img src={user.photo} alt="" onError={() => setPhotoFailed(true)} />
                ) : (
                  <Mark id="person" person />
                ))}
            </span>
            <span className="min-w-0 wrap-anywhere font-medium text-foreground" dir="auto">
              {user.name}
            </span>
          </div>
          {user.message ? (
            <p
              className="m-0 px-2.5 py-2 rounded-[4px_10px_10px_10px] bg-muted/60 shadow-[inset_0_0_0_0.5px_var(--border)] text-foreground wrap-anywhere"
              dir="auto"
            >
              <span className="line-clamp-4">{user.message}</span>
            </p>
          ) : null}
        </div>

        {/* Agent card */}
        <div
          ref={agentRef}
          data-slot="workbench-agent"
          className={cn(cardBase, "[grid-area:agent] grid gap-2.5 pt-3 px-3.5 pb-3.5")}
          data-done={done ? "" : undefined}
          data-open={openOn("agent", agent.id) ? "" : undefined}
        >
          <ControlButton
            type="button"
            data-slot="workbench-hit"
            className="absolute inset-0 z-1 m-0 p-0 border-0 rounded-[inherit] bg-transparent cursor-pointer [-webkit-tap-highlight-color:transparent]"
            {...popProps("agent", agent.id, `${agent.name} – details`)}
          />
          <div className="flex items-center gap-2 min-w-0">
            <span className="grid flex-none place-items-center size-[26px] rounded-[7px] bg-card shadow-xs ring-[0.5px] ring-border/70">
              <Mark id={agent.id} busy={!done && !!running} />
            </span>
            <span className="grid flex-1 min-w-0 leading-4">
              <b className="wrap-anywhere font-medium text-foreground" dir="auto">
                {agent.name}
              </b>
              {agent.subtitle ? (
                <span className="wrap-anywhere text-[12px] text-muted-foreground" dir="auto">
                  {agent.subtitle}
                </span>
              ) : null}
            </span>
            <span
              data-slot="workbench-state"
              className={cn(
                "inline-flex flex-none items-center h-[22px] px-2 rounded-sm text-[12px] font-medium forced-colors:border forced-colors:border-[CanvasText]",
                done ? "gap-1 bg-success-soft text-success" : "gap-1.5 bg-info-soft text-info",
              )}
              data-done={done ? "" : undefined}
            >
              {done ? (
                <>
                  <Check />
                  Done
                </>
              ) : running ? (
                <>
                  <Spinner />
                  Working
                </>
              ) : (
                "Idle"
              )}
            </span>
          </div>

          <ol
            data-slot="workbench-work"
            className="grid [grid-template-rows:repeat(3,24px)] m-0 px-2.5 py-1.5 rounded-md bg-muted/60 shadow-[inset_0_0_0_0.5px_var(--border)] list-none"
            aria-label="What it does"
            aria-live="polite"
            id={liveId}
          >
            {[0, 1, 2].map((slot) => {
              const s = recent[slot];
              if (!s)
                return slot === 0 && !recent.length ? (
                  <li key="wait" className="flex items-center gap-2 min-w-0 text-muted-foreground">
                    Waiting for a request
                  </li>
                ) : (
                  <li
                    key={`e${slot}`}
                    className="flex items-center gap-2 min-w-0"
                    data-empty=""
                    aria-hidden="true"
                  />
                );
              const live = s.running && !done;
              const tool = tools.find((t) => t.id === s.at);
              return (
                <li
                  key={s.id}
                  className={cn(
                    "flex items-center gap-2 min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:duration-[320ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] fill-mode-both",
                    live ? "text-foreground" : "text-muted-foreground",
                  )}
                  data-live={live ? "" : undefined}
                >
                  <span
                    className="grid flex-none place-items-center size-4 text-success"
                    aria-hidden="true"
                  >
                    {live ? (
                      <i className="size-3 rounded-full border-[1.5px] border-info/25 border-t-info motion-safe:animate-spin motion-safe:[animation-duration:800ms]" />
                    ) : (
                      <Check />
                    )}
                  </span>
                  <span
                    className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                    dir="auto"
                  >
                    <span className={live ? shineClass : undefined}>
                      {s.text || (live ? "Working…" : "Done")}
                    </span>
                  </span>
                  {s.at === "files" ? (
                    <span className="grid flex-none place-items-center size-3.5 [&>svg]:size-[13px]">
                      <FolderLogo />
                    </span>
                  ) : tool?.logo ? (
                    <span className="grid flex-none place-items-center size-3.5 [&>svg]:size-[13px]">
                      {tool.logo}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>

          {openOn("agent", agent.id) ? (
            <Pop
              id={popId}
              side="below"
              leaving={pop?.leaving}
              label={`${agent.name} – details`}
              head={
                <>
                  <span className="grid flex-none place-items-center size-[30px] rounded-md bg-card shadow-xs ring-[0.5px] ring-border/70">
                    <Mark id={agent.id} busy={!done && !!running} />
                  </span>
                  <span className="grid flex-1 min-w-0 leading-4">
                    <b className="wrap-anywhere font-medium text-foreground" dir="auto">
                      {agent.name}
                    </b>
                    {agent.subtitle ? (
                      <span className="wrap-anywhere text-[12px] text-muted-foreground" dir="auto">
                        {agent.subtitle}
                      </span>
                    ) : null}
                  </span>
                </>
              }
              facts={[
                ...(agent.details ?? []),
                {
                  label: "Now",
                  value: done ? "Finished" : running ? running.text || "Working…" : "Idle",
                },
                {
                  label: "Steps",
                  value: `${finished} done`,
                },
                {
                  label: "Tools used",
                  value: `${usedTools} of ${tools.length}`,
                },
              ]}
            />
          ) : null}
        </div>

        {/* Files card */}
        {files.length ? (
          <div
            ref={filesRef}
            data-slot="workbench-files"
            className={cn(cardBase, "[grid-area:files] grid gap-2 pt-3 px-2.5 pb-2.5")}
            data-on={active === "files" ? "" : undefined}
            data-open={pop?.kind === "file" ? "" : undefined}
          >
            <div className="flex items-center gap-2.5 min-w-0 px-1">
              <span className="grid flex-none place-items-center size-[30px] rounded-md bg-card shadow-xs ring-[0.5px] ring-border/70 [&>svg]:w-[18px] [&>svg]:h-[15px]">
                <FolderLogo />
              </span>
              <span className="grid min-w-0 leading-4">
                <b className="font-medium text-foreground">Uploaded files</b>
                <span className="text-[12px] text-muted-foreground">
                  {files.length} {files.length === 1 ? "file" : "files"}
                </span>
              </span>
            </div>
            <ul className="grid m-0 p-0 list-none">
              {files.slice(0, files.length > MAX_FILES ? MAX_FILES - 1 : MAX_FILES).map((f) => {
                const isReading = reading === f.id && active === "files";
                return (
                  <li key={f.id} className="relative">
                    <ControlButton
                      type="button"
                      className={cn(
                        "flex items-center gap-2 w-full min-w-0 h-7 [@media(pointer:coarse)]:min-h-9 m-0 px-1 border-0 rounded-sm bg-transparent [font:inherit] text-inherit text-start cursor-pointer transition-colors duration-200 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] focus-visible:-outline-offset-2",
                        isReading ? "bg-info-soft" : "hover:bg-muted/60 aria-expanded:bg-muted/60",
                      )}
                      data-on={isReading ? "" : undefined}
                      {...popProps("file", f.id, `${f.name} – details`)}
                    >
                      <span className="grid flex-none place-items-center size-4 [&>svg]:size-[15px]">
                        {f.logo ?? <FileIcon />}
                      </span>
                      <span
                        className="flex-1 min-w-0 overflow-hidden text-foreground whitespace-nowrap text-ellipsis"
                        dir="auto"
                        title={f.name}
                      >
                        {f.name}
                      </span>
                      {f.meta ? (
                        <span className="flex-none text-[12px] text-muted-foreground">
                          {f.meta}
                        </span>
                      ) : null}
                    </ControlButton>
                    {openOn("file", f.id) ? (
                      <Pop
                        id={popId}
                        side="below"
                        inFile
                        leaving={pop?.leaving}
                        label={`${f.name} – details`}
                        head={
                          <>
                            <span className="grid flex-none place-items-center size-[30px] rounded-md bg-card shadow-xs ring-[0.5px] ring-border/70 [&>svg]:size-[17px]">
                              {f.logo ?? <FileIcon />}
                            </span>
                            <span className="grid flex-1 min-w-0 leading-4">
                              <b className="wrap-anywhere font-medium text-foreground" dir="auto">
                                {f.name}
                              </b>
                              {f.meta ? (
                                <span className="wrap-anywhere text-[12px] text-muted-foreground">
                                  {f.meta}
                                </span>
                              ) : null}
                            </span>
                            {isReading ? (
                              <span
                                className={cn(tagVariants({ state: "on" }), "self-center")}
                                data-state="on"
                              >
                                Reading
                              </span>
                            ) : null}
                          </>
                        }
                        facts={f.details ?? []}
                      />
                    ) : null}
                  </li>
                );
              })}
              {files.length > MAX_FILES ? (
                <li
                  className="flex items-center gap-2 w-full min-w-0 h-7 ps-7 pe-1 rounded-sm text-[12px] text-muted-foreground"
                  title={files
                    .slice(MAX_FILES - 1)
                    .map((f) => f.name)
                    .join(", ")}
                >
                  +{files.length - MAX_FILES + 1} more
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}

        {/* Tools row */}
        <ul
          data-slot="workbench-tools"
          className="[grid-area:tools] grid justify-center gap-4 m-0 p-0 list-none grid-cols-[var(--awbc-tool-cols)] @max-[720px]:grid-cols-[minmax(0,1fr)] @max-[720px]:gap-3"
          style={{ "--awbc-tool-cols": toolCols } as CSSProperties}
        >
          {shownTools.map((t) => {
            const state = toolState(t.id);
            const now = state === "on" ? running?.text : undefined;
            const calls = steps
              .filter((s) => s.at === t.id)
              .slice(-3)
              .reverse();
            return (
              <li key={t.id}>
                <div
                  ref={(el) => {
                    if (el) toolRefs.current.set(t.id, el);
                    else toolRefs.current.delete(t.id);
                  }}
                  data-slot="workbench-tool"
                  className={cn(cardBase, "grid gap-2.5 px-3.5 py-3")}
                  data-on={state === "on" ? "" : undefined}
                  data-open={openOn("tool", t.id) ? "" : undefined}
                >
                  <ControlButton
                    type="button"
                    data-slot="workbench-hit"
                    className="absolute inset-0 z-1 m-0 p-0 border-0 rounded-[inherit] bg-transparent cursor-pointer [-webkit-tap-highlight-color:transparent]"
                    {...popProps("tool", t.id, `${t.name} – details`)}
                  />
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="grid flex-none place-items-center size-[30px] rounded-md bg-card shadow-xs ring-[0.5px] ring-border/70 [&>svg]:size-[17px]">
                      {t.logo ?? (
                        <b className="font-medium text-foreground">
                          {Array.from(t.name)[0]?.toUpperCase()}
                        </b>
                      )}
                    </span>
                    <span className="grid flex-1 min-w-0 leading-4">
                      <b className="wrap-anywhere font-medium text-foreground" dir="auto">
                        {t.name}
                      </b>
                      {t.scope ? (
                        <span
                          className="wrap-anywhere text-[12px] text-muted-foreground"
                          dir="auto"
                          title={t.scope}
                        >
                          {t.scope}
                        </span>
                      ) : null}
                    </span>
                    <span className={tagVariants({ state: state ?? "ready" })} data-state={state}>
                      {state === "on" ? "Calling" : state === "used" ? "Used" : "Ready"}
                    </span>
                  </div>
                  <p className="flex items-baseline gap-2 min-w-0 h-5 m-0 text-[12px]" dir="auto">
                    {now ? (
                      <span
                        className={cn(
                          "flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis",
                          shineClass,
                        )}
                      >
                        {now}
                      </span>
                    ) : (
                      <>
                        <span className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-muted-foreground">
                          {t.last || "Nothing yet"}
                        </span>
                        {t.when ? (
                          <span className="flex-none text-muted-foreground/80">{t.when}</span>
                        ) : null}
                      </>
                    )}
                  </p>
                  {openOn("tool", t.id) ? (
                    <Pop
                      id={popId}
                      side="below"
                      leaving={pop?.leaving}
                      label={`${t.name} – details`}
                      head={
                        <>
                          <span className="grid flex-none place-items-center size-[30px] rounded-md bg-card shadow-xs ring-[0.5px] ring-border/70 [&>svg]:size-[17px]">
                            {t.logo ?? (
                              <b className="font-medium text-foreground">
                                {Array.from(t.name)[0]?.toUpperCase()}
                              </b>
                            )}
                          </span>
                          <span className="grid flex-1 min-w-0 leading-4">
                            <b className="wrap-anywhere font-medium text-foreground" dir="auto">
                              {t.name}
                            </b>
                            {t.scope ? (
                              <span
                                className="wrap-anywhere text-[12px] text-muted-foreground"
                                dir="auto"
                              >
                                {t.scope}
                              </span>
                            ) : null}
                          </span>
                          <span
                            className={cn(tagVariants({ state: state ?? "ready" }), "self-center")}
                            data-state={state}
                          >
                            {state === "on" ? "Calling" : state === "used" ? "Used" : "Ready"}
                          </span>
                        </>
                      }
                      facts={t.details ?? []}
                    >
                      <div className="grid gap-0.5 px-0.5">
                        <p className="m-0 text-[12px] leading-[18px] text-muted-foreground">
                          This request
                        </p>
                        {calls.length ? (
                          <ol className="grid m-0 p-0 list-none">
                            {calls.map((c) => {
                              const live = c.running && !done;
                              return (
                                <li
                                  key={c.id}
                                  data-live={live ? "" : undefined}
                                  className={cn(
                                    "flex items-center gap-2 min-w-0 h-6 text-[12px]",
                                    live ? "text-foreground" : "text-muted-foreground",
                                  )}
                                >
                                  <span
                                    className="grid flex-none place-items-center size-4 text-success"
                                    aria-hidden="true"
                                  >
                                    {live ? (
                                      <i className="size-3 rounded-full border-[1.5px] border-info/25 border-t-info motion-safe:animate-spin motion-safe:[animation-duration:800ms]" />
                                    ) : (
                                      <Check />
                                    )}
                                  </span>
                                  <span
                                    className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                                    dir="auto"
                                  >
                                    <span className={live ? shineClass : undefined}>
                                      {c.text || (live ? "Working…" : "Done")}
                                    </span>
                                  </span>
                                </li>
                              );
                            })}
                          </ol>
                        ) : (
                          <p className="m-0 text-[12px] leading-6 text-muted-foreground">
                            Not called yet
                          </p>
                        )}
                      </div>
                    </Pop>
                  ) : null}
                </div>
              </li>
            );
          })}

          {moreTools.length ? (
            <li>
              <div
                data-slot="workbench-more"
                className={cn(cardBase, "grid gap-2.5 px-3.5 py-3 [align-content:space-between]")}
                data-on={moreTools.some((t) => t.id === active) ? "" : undefined}
              >
                <div className="flex" aria-hidden="true">
                  {moreTools.slice(0, 4).map((t, idx) => (
                    <span
                      key={t.id}
                      className={cn(
                        "grid flex-none place-items-center size-[30px] rounded-md bg-card shadow-xs ring-[0.5px] ring-border/70 [&>svg]:size-[17px]",
                        idx > 0 && "-ms-1.5",
                      )}
                    >
                      {t.logo ?? (
                        <b className="font-medium text-foreground">
                          {Array.from(t.name)[0]?.toUpperCase()}
                        </b>
                      )}
                    </span>
                  ))}
                </div>
                <p className="flex items-baseline gap-2 min-w-0 h-5 m-0 text-[12px]">
                  <span
                    className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis text-muted-foreground"
                    title={moreTools.map((t) => t.name).join(", ")}
                  >
                    +{moreTools.length} more {moreTools.length === 1 ? "tool" : "tools"}
                  </span>
                </p>
              </div>
            </li>
          ) : null}
        </ul>
      </div>
    </section>
  );
}

export default AgentWorkContext;
