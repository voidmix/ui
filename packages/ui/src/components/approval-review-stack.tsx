"use client";
import { useSchedule } from "../internal/use-schedule";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getActiveElement } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type GateKind = "tool" | "file" | "agent" | "message";
export type GateStatus = "open" | "approved" | "edited" | "rejected";
export type GateDecision = "approved" | "edited" | "rejected";

export type DiffLine = { type: "add" | "del" | "ctx"; text: string };

export type ApprovalGate = {
  id: string;
  agent: string;
  avatar?: ReactNode;
  kind: GateKind;
  action: string;
  reason: string;
  status: GateStatus;
  at?: string;
  input?: string;
  diff?: { file: string; lines: DiffLine[] }[];
  files?: string[];
  context?: string[];
  holds?: string[];
  note?: string;
};

export type ApprovalReviewStackProps = {
  gates: ApprovalGate[];
  task?: string;
  live?: boolean;
  onDecide?: (id: string, decision: GateDecision, value?: string) => void;
  title?: string;
  className?: string;
};

const KIND: Record<GateKind, string> = {
  tool: "Tool call",
  file: "File change",
  agent: "Sub-agent",
  message: "Message",
};
const DATA: Record<GateKind, string> = {
  tool: "Arguments",
  file: "Changes",
  agent: "Prompt",
  message: "Message",
};
const DONE: Record<GateDecision, string> = {
  approved: "Approved",
  edited: "Approved with changes",
  rejected: "Rejected",
};

const PEEK = 2;
const PEEK_PX = 11;
const SHRINK = 0.05;
const LEAVE = 360;
const EASE = "cubic-bezier(0.32, 0.72, 0.24, 1)";

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => Array.from(w.replace(/^[^\p{L}\p{N}]+/u, ""))[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase() || "?";

const pillVariants = cva(
  "ms-auto inline-flex h-5 flex-none items-center gap-[5px] rounded-sm px-[7px] text-[11.5px] leading-4 font-medium whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      state: {
        waiting: "bg-warning-soft text-warning",
        running: "bg-info-soft text-info",
        done: "bg-success-soft text-success",
        stopped: "bg-destructive-soft text-destructive",
      },
    },
  },
);

const badgeVariants = cva(
  "inline-flex h-5 flex-none items-center gap-1 rounded-sm px-[7px] text-[11.5px] leading-4 font-medium whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      status: {
        open: "bg-warning-soft text-warning",
        approved: "bg-success-soft text-success",
        edited: "bg-success-soft text-success",
        rejected: "bg-destructive-soft text-destructive",
      },
    },
  },
);

const actionBtnVariants = cva(
  "m-0 inline-flex h-[30px] cursor-pointer items-center justify-center gap-1.5 rounded-md border-0 text-[13px] leading-4 font-medium whitespace-nowrap transition-[background-color,opacity,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:enabled:scale-[0.97] disabled:cursor-default disabled:opacity-40 [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:px-3.5 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [&>svg]:flex-none [&>svg]:text-muted-foreground",
  {
    variants: {
      intent: {
        default:
          "bg-card px-3 text-foreground shadow-xs ring-1 ring-border/70 hover:bg-muted/60 forced-colors:border forced-colors:border-[ButtonText]",
        primary:
          "bg-primary px-3 text-primary-foreground shadow-none hover:opacity-88 forced-colors:border forced-colors:border-[Highlight] [&>svg]:text-current",
        quiet:
          "bg-transparent ps-1.5 pe-2 text-foreground/75 shadow-none hover:bg-muted hover:text-foreground",
      },
    },
    defaultVariants: {
      intent: "default",
    },
  },
);

const Mark = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <rect x="3.4" y="1.6" width="9.2" height="3" rx="1.2" fill="currentColor" opacity="0.3" />
    <rect x="2.2" y="3.6" width="11.6" height="3.4" rx="1.3" fill="currentColor" opacity="0.55" />
    <rect x="1" y="6.2" width="14" height="8.2" rx="2" fill="currentColor" />
  </svg>
);

const Lock = () => (
  <svg
    width="11"
    height="11"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M4.27 18.84C4.49 20.52 5.88 21.82 7.56 21.9C8.98 21.97 10.42 22 12 22C13.58 22 15.02 21.97 16.44 21.9C18.12 21.82 19.51 20.52 19.73 18.84C19.88 17.75 20 16.64 20 15.5C20 14.36 19.88 13.25 19.73 12.16C19.51 10.49 18.12 9.18 16.44 9.1C15.02 9.03 13.58 9 12 9C10.42 9 8.98 9.03 7.56 9.1C5.88 9.18 4.49 10.49 4.27 12.16C4.12 13.25 4 14.36 4 15.5C4 16.64 4.12 17.75 4.27 18.84Z"
      stroke="currentColor"
      strokeWidth="2"
    />
    <path
      d="M7.5 9V6.5C7.5 4.01 9.51 2 12 2C14.49 2 16.5 4.01 16.5 6.5V9"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
  </svg>
);

const Check = () => (
  <svg
    width="10"
    height="10"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M5 14.5C5 14.5 6.5 14.5 8.5 18C8.5 18 14.06 8.83 19 7"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="3"
    />
  </svg>
);

const Cross = () => (
  <svg
    width="10"
    height="10"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M18 6L6 18M6 6L18 18"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="3"
    />
  </svg>
);

const Chevron = ({ dir = "down" }: { dir?: "down" | "left" | "right" }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
    style={dir === "down" ? undefined : { transform: `rotate(${dir === "left" ? 90 : -90}deg)` }}
  >
    <path
      d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

const Pen = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M14.07 3.89C14.82 3.08 15.19 2.67 15.59 2.44C16.54 1.87 17.72 1.85 18.69 2.39C19.09 2.62 19.48 3.01 20.25 3.79C21.01 4.58 21.4 4.97 21.62 5.38C22.14 6.37 22.13 7.57 21.57 8.55C21.34 8.96 20.94 9.34 20.15 10.1L10.75 19.15C9.25 20.6 8.5 21.32 7.57 21.68C6.63 22.05 5.6 22.02 3.55 21.97L3.27 21.96C2.64 21.94 2.33 21.94 2.14 21.73C1.96 21.52 1.99 21.2 2.04 20.57L2.06 20.22C2.2 18.42 2.27 17.53 2.62 16.72C2.97 15.91 3.58 15.26 4.79 13.94L14.07 3.89Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M13 4L20 11" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
  </svg>
);

function GateData({
  gate: g,
  full,
  compact,
}: {
  gate: ApprovalGate;
  full: boolean;
  compact?: boolean;
}) {
  const scrollBox = cn(
    "overflow-auto overscroll-contain rounded-md bg-muted/50 shadow-[inset_0_0_0_0.5px_var(--border)] outline-none transition-[max-height] duration-300 ease-[cubic-bezier(0.32,0.72,0.24,1)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [scrollbar-width:thin]",
    compact ? "max-h-[88px]" : full ? "max-h-[260px]" : "max-h-[128px]",
  );

  if (g.diff)
    return (
      <div
        data-slot="approval-gates-diff"
        className={cn(scrollBox, "grid gap-2 py-1.5")}
        data-full={full ? "" : undefined}
        tabIndex={0}
        aria-label="Changes"
      >
        {g.diff.map((f) => (
          <div key={f.file} className="grid min-w-0 gap-1">
            <span
              className="min-w-0 truncate px-2.5 font-mono text-[11px] leading-4 text-muted-foreground"
              dir="auto"
              title={f.file}
            >
              {f.file}
            </span>
            <pre className="m-0 font-mono text-[11.5px] leading-[18px] whitespace-pre-wrap wrap-anywhere text-foreground">
              {f.lines.map((l, i) => (
                <span
                  key={i}
                  className={cn(
                    "block ps-[22px] pe-2.5 -indent-[14px] [&>span:first-child]:inline-block [&>span:first-child]:w-[14px] [&>span:first-child]:indent-0",
                    l.type === "add" && "bg-success-soft/75 text-success",
                    l.type === "del" && "bg-destructive-soft/75 text-destructive",
                    l.type === "ctx" && "[&>span:first-child]:text-muted-foreground/60",
                  )}
                  data-type={l.type}
                >
                  <span aria-hidden="true">
                    {l.type === "add" ? "+" : l.type === "del" ? "−" : " "}
                  </span>
                  {l.type !== "ctx" && (
                    <span className="sr-only">{l.type === "add" ? "Added: " : "Removed: "}</span>
                  )}
                  {l.text}
                  {"\n"}
                </span>
              ))}
            </pre>
          </div>
        ))}
      </div>
    );
  if (!g.input) return null;
  return (
    <pre
      data-slot="approval-gates-data"
      className={cn(
        scrollBox,
        "m-0 px-2.5 py-2 font-sans text-xs leading-[18px] whitespace-pre-wrap wrap-anywhere text-foreground data-[mono]:font-mono data-[mono]:text-[11.5px]",
      )}
      data-full={full ? "" : undefined}
      data-mono={g.kind === "tool" ? "" : undefined}
      dir="auto"
      tabIndex={0}
    >
      {g.input}
    </pre>
  );
}

function GateContext({ gate: g }: { gate: ApprovalGate }) {
  return (
    <>
      {g.context && g.context.length > 0 && (
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
          <span className="text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground">
            Before this
          </span>
          <ol
            className="m-0 grid max-h-[168px] list-none gap-0.5 overflow-auto overscroll-contain rounded-sm p-0 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [counter-reset:gatec-step] [scrollbar-width:thin]"
            tabIndex={0}
            aria-label="Steps before this"
          >
            {g.context.map((c, i) => (
              <li
                key={i}
                dir="auto"
                className="relative min-w-0 ps-5 text-xs leading-[18px] wrap-anywhere text-foreground/75 [counter-increment:gatec-step] before:absolute before:start-0 before:w-[14px] before:text-end before:text-[11px] before:tabular-nums before:text-muted-foreground/60 before:[content:counter(gatec-step)]"
              >
                {c}
              </li>
            ))}
          </ol>
        </div>
      )}
      {g.files && g.files.length > 0 && (
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
          <span className="text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground">
            Touches
          </span>
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {g.files.map((f) => (
              <li
                key={f}
                dir="auto"
                title={f}
                className="max-w-full truncate rounded-sm bg-muted px-[7px] py-0.5 font-mono text-[11.5px] leading-4 text-foreground/75"
              >
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function BackCard({
  gate,
  k,
  fresh,
  onPick,
}: {
  gate: ApprovalGate;
  k: number;
  fresh: boolean;
  onPick: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!fresh || !el || reduced() || typeof el.animate !== "function") return;
    const anim = el.animate(
      [
        { opacity: 0, transform: `translateY(${-k * PEEK_PX - 12}px) scale(0.9)` },
        {
          opacity: 1 - k * 0.22,
          transform: `translateY(${-k * PEEK_PX}px) scale(${1 - k * SHRINK})`,
        },
      ],
      { duration: 420, easing: EASE, fill: "backwards" },
    );
    return () => anim.cancel();
  }, [fresh, k]);

  return (
    <button
      ref={ref}
      type="button"
      data-slot="approval-gates-back"
      className="absolute inset-x-0 top-[22px] m-0 h-[var(--front-h)] origin-top cursor-pointer rounded-panel border-0 bg-card p-0 text-start shadow-card ring-1 ring-border/70 transition-[transform,opacity] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] [opacity:calc(1-var(--k)*0.22)] [transform:translateY(calc(var(--k)*-11px))_scale(calc(1-var(--k)*0.05))] [z-index:calc(3-var(--k))] hover:opacity-100 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText] [-webkit-tap-highlight-color:transparent]"
      data-fresh={fresh ? "" : undefined}
      style={{ "--k": k } as CSSProperties}
      tabIndex={-1}
      aria-hidden="true"
      onClick={onPick}
    >
      <span className="absolute top-0 inset-x-4 h-[11px] overflow-hidden text-[0px]" dir="auto">
        {gate.action}
      </span>
    </button>
  );
}

function LeavingCard({ gate, decision }: { gate: ApprovalGate; decision: GateDecision }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reduced() || typeof el.animate !== "function") return;
    const frames =
      decision === "rejected"
        ? [
            { opacity: 1, transform: "none" },
            { opacity: 1, transform: "translateX(-4px)", offset: 0.2 },
            { opacity: 1, transform: "translateX(3px)", offset: 0.4 },
            { opacity: 0, transform: "translateY(36px) scale(0.96)" },
          ]
        : [
            { opacity: 1, transform: "none" },
            { opacity: 0, transform: "translateY(36px) scale(0.96)" },
          ];
    const anim = el.animate(frames, { duration: LEAVE, easing: EASE, fill: "both" });
    return () => anim.cancel();
  }, [decision]);

  return (
    <div
      ref={ref}
      data-slot="approval-gates-leaving"
      className="pointer-events-none absolute inset-x-0 top-[22px] z-5 flex min-w-0 flex-col gap-2.5 rounded-panel bg-card px-4 py-3.5 shadow-float ring-1 ring-border/75 @max-[560px]:p-3 forced-colors:border forced-colors:border-[CanvasText]"
      data-decision={decision}
      aria-hidden="true"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="grid size-5 flex-none place-items-center rounded-[5px] bg-card text-[9px] leading-none font-semibold text-muted-foreground shadow-xs ring-1 ring-border/70">
          {gate.avatar ?? initials(gate.agent)}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs leading-4 text-muted-foreground">
          {gate.agent}
        </span>
        <span className={badgeVariants({ status: decision })} data-status={decision}>
          {DONE[decision]}
        </span>
      </div>
      <div className="contents">
        <p className="m-0 wrap-anywhere text-[15px] leading-[22px] font-medium text-foreground">
          {gate.action}
        </p>
      </div>
    </div>
  );
}

export function ApprovalReviewStack({
  gates: given,
  task,
  live = false,
  onDecide,
  title = "Approvals",
  className,
}: ApprovalReviewStackProps) {
  const schedule = useSchedule();

  const [decided, setDecided] = useState<
    Record<string, { status: GateDecision; note?: string; order: number }>
  >({});
  const gates = given.map((g) => {
    const d = decided[g.id];
    return d && g.status === "open"
      ? { ...g, status: d.status as GateStatus, note: d.note ?? g.note, at: "just now" }
      : g;
  });
  const open = gates.filter((g) => g.status === "open");
  const done = gates
    .filter((g) => g.status !== "open")
    .map((g, i) => ({ g, rank: decided[g.id] ? 10_000 + decided[g.id].order : i }))
    .sort((a, b) => b.rank - a.rank)
    .map((x) => x.g);

  const [frontId, setFrontId] = useState<string | null>(null);
  const front = open.find((g) => g.id === frontId) ?? open[0];
  const index = front ? open.indexOf(front) : -1;
  const stack = front ? [...open.slice(index), ...open.slice(0, index)] : [];

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [more, setMore] = useState(false);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const frontRef = useRef<HTMLElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);

  const lastFront = useRef(front?.id);
  if (lastFront.current !== front?.id) {
    lastFront.current = front?.id;
    if (editing) setEditing(false);
    if (more) setMore(false);
  }

  const [leaving, setLeaving] = useState<{ gate: ApprovalGate; decision: GateDecision } | null>(
    null,
  );
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => setLeaving(null), reduced() ? 0 : LEAVE);
    return () => window.clearTimeout(t);
  }, [leaving]);

  const lastTop = useRef<ApprovalGate | undefined>(undefined);
  useLayoutEffect(() => {
    const was = lastTop.current;
    lastTop.current = front;
    if (!was || was.id === front?.id || decided[was.id]) return;
    const now = gates.find((g) => g.id === was.id);
    if (now && now.status !== "open")
      setLeaving({ gate: was, decision: now.status as GateDecision });
  });

  const [frontH, setFrontH] = useState(0);
  useLayoutEffect(() => {
    const el = frontRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFrontH(el.offsetHeight));
    ro.observe(el);
    setFrontH(el.offsetHeight);
    return () => ro.disconnect();
  }, [front?.id]);

  const [floor, setFloor] = useState(0);
  useLayoutEffect(() => {
    const el = frontRef.current;
    if (el) setFloor((f) => Math.max(f, el.offsetHeight));
  }, [front?.id]);

  const decide = (g: ApprovalGate, decision: GateDecision, value?: string) => {
    const note =
      decision === "edited"
        ? g.kind === "file"
          ? `Asked for: ${value}`
          : `Changed to: ${value}`
        : undefined;
    setDecided((d) => ({ ...d, [g.id]: { status: decision, note, order: Object.keys(d).length } }));
    setLeaving({ gate: g, decision });
    setEditing(false);
    setFrontId(null);
    onDecide?.(g.id, decision, value);
    const rest = open.length - 1;
    setAnnounce(
      `${DONE[decision]}: ${g.action}. ${rest ? `${plural(rest, "request")} left` : "Nothing waits any more"}`,
    );
    schedule.frame(() =>
      (stackRef.current?.querySelector<HTMLElement>("[data-approve]") ?? stackRef.current)?.focus({
        preventScroll: true,
      }),
    );
  };

  const stopEditing = () => {
    setEditing(false);
    schedule.frame(() =>
      stackRef.current?.querySelector<HTMLElement>("[data-edit]")?.focus({ preventScroll: true }),
    );
  };
  const go = (step: number) => {
    if (open.length < 2) return;
    const inside = !!stackRef.current?.contains(getActiveElement());
    setFrontId(open[(index + step + open.length) % open.length].id);
    if (inside)
      schedule.frame(() =>
        stackRef.current
          ?.querySelector<HTMLElement>("[data-approve]")
          ?.focus({ preventScroll: true }),
      );
  };
  const onStackKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("textarea")) return;
    if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
    else return;
    e.preventDefault();
  };

  const stopped = done.find((g) => g.status === "rejected");
  const state = stopped ? "stopped" : open.length ? "waiting" : live ? "running" : "done";
  const STATE = {
    stopped: "Stopped",
    waiting: "Waiting on you",
    running: "Running",
    done: "Done",
  } as const;
  const holds = open.flatMap((g) => g.holds ?? []);
  const runText = stopped
    ? `Stopped at “${stopped.action}”`
    : open.length
      ? `Paused – ${holds.length ? `${plural(holds.length, "step")} ${holds.length === 1 ? "waits" : "wait"}` : "the run waits"} on ${plural(open.length, "gate")}`
      : live
        ? "Running – nothing waits"
        : gates.length
          ? "Every gate is through"
          : "No approvals in this run";

  const seen = useRef(new Set<string>());
  const mounted = useRef(false);
  const fresh = new Set(
    mounted.current ? open.filter((g) => !seen.current.has(g.id)).map((g) => g.id) : [],
  );
  useLayoutEffect(() => {
    mounted.current = true;
    for (const g of gates) seen.current.add(g.id);
  });

  return (
    <div
      data-slot="approval-gates"
      className={cn(
        "@container relative box-border w-full font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased",
        className,
      )}
      data-state={state}
    >
      <div
        data-slot="approval-gates-summary"
        className="mx-auto mb-3.5 w-[min(100%,560px)] rounded-xl bg-card shadow-card ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText]"
      >
        <header
          data-slot="approval-gates-bar"
          className="flex min-w-0 items-center gap-2 border-b border-border/70 py-[9px] ps-3 pe-2.5"
        >
          <span className="grid w-4 flex-none place-items-center text-muted-foreground">
            <Mark />
          </span>
          <span className="flex-none font-medium whitespace-nowrap text-foreground">{title}</span>
          {task && (
            <span
              className="min-w-0 flex-1 truncate text-muted-foreground @max-[560px]:hidden"
              dir="auto"
              title={task}
            >
              {task}
            </span>
          )}
          <span className={pillVariants({ state })} data-state={state}>
            {(state === "waiting" || state === "running") && (
              <span
                className="size-1.5 rounded-full bg-current motion-safe:[animation:pulse-soft_1400ms_ease-in-out_infinite]"
                aria-hidden="true"
              />
            )}
            {STATE[state]}
          </span>
        </header>

        <dl
          data-slot="approval-gates-stats"
          className="m-0 grid grid-cols-[minmax(0,0.8fr)_minmax(0,0.6fr)_minmax(0,2fr)] pt-[9px] pb-2.5 @max-[560px]:grid-cols-2 @max-[560px]:gap-y-2"
        >
          <div className="grid min-w-0 gap-px px-3">
            <dt className="truncate text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground">
              Waiting on you
            </dt>
            <dd className="m-0 flex min-w-0 overflow-hidden text-[13px] leading-5 font-medium whitespace-nowrap tabular-nums text-foreground">
              {open.length.toLocaleString("en-US")}
            </dd>
          </div>
          <div className="grid min-w-0 gap-px border-s border-border/70 px-3">
            <dt className="truncate text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground">
              Decided
            </dt>
            <dd className="m-0 flex min-w-0 overflow-hidden text-[13px] leading-5 font-medium whitespace-nowrap tabular-nums text-foreground">
              {done.length}/{gates.length}
            </dd>
          </div>
          <div
            className="grid min-w-0 gap-px border-s border-border/70 px-3 @max-[560px]:col-span-full @max-[560px]:border-s-0 @max-[560px]:ps-3"
            data-wide=""
          >
            <dt className="truncate text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground">
              Run
            </dt>
            <dd className="m-0 flex min-w-0 overflow-hidden text-[13px] leading-5 font-medium whitespace-nowrap tabular-nums text-foreground">
              <span className="min-w-0 truncate" dir="auto" title={runText}>
                {runText}
              </span>
            </dd>
          </div>
        </dl>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-0">
        <div
          ref={stackRef}
          data-slot="approval-gates-stack"
          className="relative mx-auto grid w-[min(100%,560px)] justify-items-center gap-2 outline-none"
          tabIndex={-1}
          role="group"
          aria-roledescription="stack"
          aria-label={
            open.length
              ? `${plural(open.length, "request")} waiting – ${front ? `${index + 1} of ${open.length}` : ""}`
              : "Nothing waits"
          }
          data-count={Math.min(stack.length, PEEK + 1)}
          style={{ "--front-h": `${frontH}px`, "--floor": `${floor}px` } as CSSProperties}
          onKeyDown={onStackKey}
        >
          <div
            data-slot="approval-gates-pile"
            className="relative grid min-h-[calc(var(--floor,0px)+22px)] w-full content-start pt-[22px]"
          >
            {stack.slice(1, PEEK + 1).map((g, i) => (
              <BackCard
                key={g.id}
                gate={g}
                k={i + 1}
                fresh={fresh.has(g.id)}
                onPick={() => setFrontId(g.id)}
              />
            ))}

            {leaving && (
              <LeavingCard
                key={`${leaving.gate.id}~out`}
                gate={leaving.gate}
                decision={leaving.decision}
              />
            )}

            {front ? (
              <section
                ref={frontRef}
                key={front.id}
                data-slot="approval-gates-card"
                className={cn(
                  "relative z-4 flex min-h-[var(--floor,0px)] min-w-0 flex-col gap-2.5 rounded-panel bg-card px-4 py-3.5 shadow-float ring-1 ring-border/75 @max-[560px]:p-3 forced-colors:border forced-colors:border-[CanvasText]",
                  fresh.has(front.id)
                    ? "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-3 motion-safe:zoom-in-95 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                    : "motion-safe:animate-in motion-safe:fade-in-60 motion-safe:slide-in-from-top-3 motion-safe:zoom-in-95 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
                )}
                data-fresh={fresh.has(front.id) ? "" : undefined}
                aria-label={`${front.action} – waiting for you`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="grid size-5 flex-none place-items-center rounded-[5px] bg-card text-[9px] leading-none font-semibold text-muted-foreground shadow-xs ring-1 ring-border/70 data-[logo]:[&>svg]:size-3"
                    data-logo={front.avatar ? "" : undefined}
                  >
                    {front.avatar ?? initials(front.agent)}
                  </span>
                  <span
                    className="min-w-0 flex-1 truncate text-xs leading-4 text-muted-foreground"
                    dir="auto"
                  >
                    <span className="text-foreground/80">{front.agent}</span> · {KIND[front.kind]}
                    {front.at ? ` · ${front.at}` : ""}
                  </span>
                  <span className={badgeVariants({ status: "open" })} data-status="open">
                    <Lock />
                    Blocking
                  </span>
                </div>
                <div className="contents">
                  <h3
                    className="m-0 wrap-anywhere text-[15px] leading-[22px] font-medium text-foreground"
                    dir="auto"
                  >
                    {front.action}
                  </h3>
                  <p
                    className="m-0 -mt-1.5 wrap-anywhere text-[12.5px] leading-[18px] text-foreground/75"
                    dir="auto"
                  >
                    {front.reason}
                  </p>

                  {(front.input || front.diff || editing) && (
                    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
                      <span className="text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground">
                        {editing && front.kind === "file"
                          ? "What should change?"
                          : DATA[front.kind]}
                      </span>
                      {editing ? (
                        <textarea
                          data-slot="approval-gates-edit"
                          className="min-h-[72px] w-full resize-y rounded-md border-0 bg-card px-2.5 py-2 font-sans text-xs leading-[18px] text-foreground shadow-[inset_0_0_0_1px_var(--input)] outline-none placeholder:text-muted-foreground/60 focus-visible:shadow-[inset_0_0_0_1.5px_var(--ring)] focus-visible:outline-none data-[mono]:font-mono data-[mono]:text-[11.5px]"
                          data-mono={front.kind === "tool" ? "" : undefined}
                          value={draft}
                          rows={
                            front.kind === "file"
                              ? 3
                              : Math.min(9, Math.max(3, draft.split("\n").length + 1))
                          }
                          spellCheck={front.kind !== "tool"}
                          placeholder={
                            front.kind === "file"
                              ? "e.g. Keep the old price for existing customers"
                              : undefined
                          }
                          aria-label={
                            front.kind === "file"
                              ? "What should change"
                              : `Edit ${DATA[front.kind].toLowerCase()}`
                          }
                          onChange={(e) => setDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              e.stopPropagation();
                              stopEditing();
                            }
                            if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && draft.trim()) {
                              e.preventDefault();
                              decide(front, "edited", draft);
                            }
                          }}
                          autoFocus
                        />
                      ) : (
                        <GateData gate={front} full={more} />
                      )}
                    </div>
                  )}

                  {(front.context?.length || front.files?.length) && (
                    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]">
                      <button
                        type="button"
                        className="m-0 -ms-1.5 -mt-0.5 -mb-1 inline-flex h-[22px] cursor-pointer items-center gap-1 justify-self-start rounded-sm border-0 bg-transparent px-1.5 text-xs leading-4 font-medium text-foreground/75 transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-8 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                        aria-expanded={more}
                        onClick={() => setMore((m) => !m)}
                      >
                        {more ? "Less context" : "Full context"}
                        <span
                          className="grid text-muted-foreground/60 transition-transform duration-[240ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] data-[open]:rotate-180 motion-reduce:transition-none"
                          data-open={more ? "" : undefined}
                        >
                          <Chevron />
                        </span>
                      </button>
                      <div
                        className="grid grid-cols-[minmax(0,1fr)] grid-rows-[0fr] transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0.24,1)] data-[open]:grid-rows-[1fr] motion-reduce:transition-none"
                        data-open={more ? "" : undefined}
                        inert={more ? undefined : true}
                      >
                        <div
                          className={cn(
                            "grid min-h-0 gap-2.5 overflow-hidden transition-opacity duration-200 ease-out motion-reduce:transition-none",
                            more ? "pt-2.5 opacity-100" : "opacity-0",
                          )}
                        >
                          <GateContext gate={front} />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div
                  data-slot="approval-gates-actions"
                  className="mt-auto flex flex-wrap items-center gap-1.5 pt-1"
                >
                  {editing ? (
                    <>
                      <button
                        type="button"
                        className={cn(actionBtnVariants({ intent: "quiet" }), "ms-auto")}
                        data-quiet=""
                        onClick={stopEditing}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className={actionBtnVariants({ intent: "primary" })}
                        data-primary=""
                        disabled={!draft.trim()}
                        onClick={() => decide(front, "edited", draft)}
                      >
                        Approve with changes
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={actionBtnVariants({ intent: "quiet" })}
                        data-quiet=""
                        data-edit=""
                        onClick={() => {
                          setDraft(front.kind === "file" ? "" : (front.input ?? ""));
                          setEditing(true);
                        }}
                      >
                        <Pen />
                        {front.kind === "file" ? "Ask for changes" : "Edit"}
                      </button>
                      <span className="flex-1" />
                      <button
                        type="button"
                        className={actionBtnVariants({ intent: "default" })}
                        onClick={() => decide(front, "rejected")}
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        className={actionBtnVariants({ intent: "primary" })}
                        data-primary=""
                        data-approve=""
                        onClick={() => decide(front, "approved")}
                      >
                        Approve
                      </button>
                    </>
                  )}
                </div>
              </section>
            ) : (
              <div
                data-slot="approval-gates-empty"
                className="relative z-4 flex min-h-[var(--floor,0px)] min-w-0 flex-col items-center justify-center gap-1 rounded-panel bg-muted/50 px-4 py-[22px] text-center motion-safe:animate-in motion-safe:fade-in-60 motion-safe:slide-in-from-top-3 motion-safe:zoom-in-95 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                key="empty"
              >
                <span
                  className={cn(
                    "mb-1 grid size-[26px] place-items-center rounded-full [&>svg]:size-3",
                    state === "stopped"
                      ? "bg-destructive-soft text-destructive"
                      : "bg-success-soft text-success",
                  )}
                  data-state={state}
                  aria-hidden="true"
                >
                  {stopped ? <Cross /> : <Check />}
                </span>
                <p className="m-0 font-medium text-foreground">
                  {stopped
                    ? "The run stopped"
                    : live
                      ? "Nothing waits for you"
                      : gates.length
                        ? "Every gate is through"
                        : "No approvals in this run"}
                </p>
                <p className="m-0 text-xs leading-[18px] wrap-anywhere text-muted-foreground">
                  {stopped
                    ? `“${stopped.action}” was rejected – nothing after it runs`
                    : live
                      ? "New requests show up here as the agents ask"
                      : "The run needed you for nothing else"}
                </p>
              </div>
            )}
          </div>
        </div>

        <div
          data-slot="approval-gates-after"
          className="mx-auto flex min-h-9 w-[min(100%,560px)] items-center gap-3 px-0.5 pt-2.5"
        >
          <div
            data-slot="approval-gates-pager"
            className="order-2 -my-1 -me-0.5 flex flex-none items-center gap-0.5 transition-opacity duration-200 data-[off]:opacity-0 motion-reduce:transition-none"
            data-off={open.length > 1 ? undefined : ""}
            inert={open.length > 1 ? undefined : true}
          >
            <button
              type="button"
              className="m-0 grid size-6 cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-8 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
              aria-label="Previous request"
              onClick={() => go(-1)}
            >
              <Chevron dir="left" />
            </button>
            <span
              className="min-w-11 text-center text-xs leading-4 tabular-nums text-muted-foreground"
              aria-hidden="true"
            >
              {index + 1} of {open.length}
            </span>
            <button
              type="button"
              className="m-0 grid size-6 cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-8 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
              aria-label="Next request"
              onClick={() => go(1)}
            >
              <Chevron dir="right" />
            </button>
          </div>
          {front?.holds?.length ? (
            <p
              className="m-0 flex min-w-0 flex-1 items-center gap-1.5 text-xs leading-4 text-warning motion-safe:[animation:fade-in_300ms_ease_both] [&>span]:min-w-0 [&>span]:truncate"
              key={front.id}
              title={front.holds.join(", ")}
            >
              <Lock />
              <span>
                Holds {plural(front.holds.length, "step")}:{" "}
                <span className="text-muted-foreground">{front.holds.join(", ")}</span>
              </span>
            </p>
          ) : null}
        </div>

        {done.length > 0 && (
          <div
            data-slot="approval-gates-done"
            className="mx-auto mt-1.5 grid w-[min(100%,560px)] grid-cols-[minmax(0,1fr)] gap-1.5"
          >
            <span className="text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground">
              Decided
            </span>
            <ol className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-[3px] p-0">
              {done.map((g) => {
                const isOpen = openRow === g.id;
                const isFresh = !!decided[g.id];
                return (
                  <li
                    key={g.id}
                    data-slot="approval-gates-row"
                    className={cn(
                      "rounded-lg bg-card shadow-card ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText]",
                      isFresh &&
                        "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:zoom-in-95 motion-safe:animation-duration-[420ms] motion-safe:delay-[120ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
                    )}
                    data-status={g.status}
                    data-fresh={isFresh ? "" : undefined}
                    data-open={isOpen ? "" : undefined}
                  >
                    <button
                      type="button"
                      className="m-0 flex h-8 w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent px-[9px] text-start transition-colors duration-150 hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                      aria-expanded={isOpen}
                      onClick={() => setOpenRow(isOpen ? null : g.id)}
                    >
                      <span
                        className={cn(
                          "grid size-3.5 flex-none place-items-center rounded-full",
                          g.status === "rejected"
                            ? "bg-destructive-soft text-destructive"
                            : "bg-muted text-muted-foreground",
                        )}
                        data-status={g.status}
                        aria-hidden="true"
                      >
                        {g.status === "rejected" ? <Cross /> : <Check />}
                      </span>
                      <span
                        className="min-w-0 flex-1 truncate text-xs font-medium text-foreground"
                        dir="auto"
                        title={g.action}
                      >
                        {g.action}
                      </span>
                      <span
                        className="min-w-0 flex-[0_1_auto] truncate text-[11.5px] text-muted-foreground @max-[560px]:hidden"
                        dir="auto"
                      >
                        {g.agent}
                      </span>
                      <span
                        className="inline-flex flex-none items-center text-[11.5px] leading-4 whitespace-pre text-foreground/75"
                        data-status={g.status}
                      >
                        {g.status === "rejected" ? (
                          <span className="inline-flex h-[18px] items-center rounded-sm bg-destructive-soft px-1.5 text-[11px] leading-4 font-medium text-destructive">
                            Stopped the run
                          </span>
                        ) : (
                          DONE[g.status as GateDecision]
                        )}
                        {g.at && <span className="text-muted-foreground"> · {g.at}</span>}
                      </span>
                      <span
                        className="grid text-muted-foreground/60 transition-transform duration-[240ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] data-[open]:rotate-180 motion-reduce:transition-none"
                        data-open={isOpen ? "" : undefined}
                      >
                        <Chevron />
                      </span>
                    </button>
                    <div
                      className="grid grid-cols-[minmax(0,1fr)] grid-rows-[0fr] transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0.24,1)] data-[open]:grid-rows-[1fr] motion-reduce:transition-none"
                      data-open={isOpen ? "" : undefined}
                      inert={isOpen ? undefined : true}
                    >
                      <div
                        className={cn(
                          "grid min-h-0 gap-1.5 overflow-hidden ps-[31px] pe-2.5 transition-opacity duration-200 ease-out motion-reduce:transition-none",
                          isOpen ? "pb-2.5 opacity-100" : "opacity-0",
                        )}
                      >
                        <p
                          className="m-0 text-xs leading-[18px] wrap-anywhere text-foreground/75"
                          dir="auto"
                        >
                          {g.reason}
                        </p>
                        {g.note && (
                          <p
                            className={cn(
                              "m-0 rounded-md px-2.5 py-2 text-xs leading-[18px] wrap-anywhere",
                              g.status === "rejected"
                                ? "bg-destructive-soft text-destructive"
                                : "bg-muted/50 text-foreground/75",
                            )}
                            data-status={g.status}
                            dir="auto"
                          >
                            {g.note}
                          </p>
                        )}
                        {(g.input || g.diff) && (
                          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
                            <span className="text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground">
                              {DATA[g.kind]}
                            </span>
                            <GateData gate={g} full={false} compact />
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}
