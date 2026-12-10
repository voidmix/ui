"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type ReasonStep = {
  id: string;
  kind: string;
  label: string;
  ms?: number;
  model?: string;
  running?: boolean;
};

export type ReasonModel = {
  id: string;
  name: string;
  logo?: ReactNode;
  effort?: "low" | "medium" | "high" | "max";
  role: string;
  provider?: string;
  tokens?: { input?: number; output?: number };
  cost?: number;
  note?: string;
};

export type ReasonSource = {
  id: string;
  name: string;
  logo?: ReactNode;
  href?: string;
  detail?: string;
};

export type ReasoningSummaryProps = {
  steps: ReasonStep[];
  models?: ReasonModel[];
  sources?: ReasonSource[];
  sourceCount?: number;
  running?: boolean;
  estimate?: number;
  kinds?: Record<string, { label: string; color: string; icon?: ReactNode }>;
  defaultOpen?: boolean;
  agent?: { id: string; color?: string };
  className?: string;
};

const Icon = ({ d }: { d: string }) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

const KINDS: Record<string, { label: string; color: string; icon?: ReactNode }> = {
  search: {
    label: "Search",
    color: "var(--destructive)",
    icon: <Icon d="M17 17l4 4M19 11a8 8 0 1 0-16 0 8 8 0 0 0 16 0Z" />,
  },
  analyze: {
    label: "Analyze",
    color: "var(--chart-4)",
    icon: <Icon d="M3 3v15a3 3 0 0 0 3 3h15M8 16v-4M12.5 16V8M17 16v-6" />,
  },
  code: {
    label: "Code",
    color: "var(--success)",
    icon: <Icon d="M7.5 7.5 3 12l4.5 4.5M16.5 7.5 21 12l-4.5 4.5M14 4l-4 16" />,
  },
  test: {
    label: "Test",
    color: "var(--info)",
    icon: (
      <Icon d="M9 3h6M10 3v6.5L4.6 18.4A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.4-2.6L14 9.5V3M7 15h10" />
    ),
  },
  plan: {
    label: "Plan",
    color: "var(--chart-5)",
    icon: <Icon d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  },
  read: {
    label: "Read",
    color: "var(--ui-teal, #13b3a0)",
    icon: (
      <Icon d="M12 6.5C10.5 5 8 4.5 3 4.5v14c5 0 7.5.5 9 2 1.5-1.5 4-2 9-2v-14c-5 0-7.5.5-9 2Zm0 0v14" />
    ),
  },
  write: {
    label: "Write",
    color: "var(--ui-cyan, #14b3f0)",
    icon: (
      <Icon d="M15.2 5.3 18.7 8.8M4 20l1-4.5L16.1 4.4a2.5 2.5 0 0 1 3.5 3.5L8.5 19 4 20ZM13 20h7" />
    ),
  },
  check: {
    label: "Check",
    color: "var(--ui-pink, #ee3e9e)",
    icon: <Icon d="M8 12.5 10.5 15 16 9M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />,
  },
};

const secs = (ms: number) => {
  const s = Math.max(0, Number.isFinite(ms) ? ms : 0) / 1000;
  if (s < 60) return `${s < 10 ? s.toFixed(1) : Math.round(s)}s`;
  const m = Math.floor(s / 60);
  return m < 60
    ? `${m}m ${String(Math.round(s % 60)).padStart(2, "0")}s`
    : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
};

const EFFORT = { low: 1, medium: 2, high: 3, max: 4 } as const;

const StepsIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
  </svg>
);

const LIVE_SHIMMER_CLASS =
  "bg-[linear-gradient(90deg,var(--muted-foreground)_0_35%,var(--foreground)_50%,var(--muted-foreground)_65%_100%)] bg-[position:100%_0] bg-[length:260%_100%] bg-clip-text text-transparent motion-safe:animate-[shimmer_2s_linear_infinite] motion-reduce:bg-none motion-reduce:text-current forced-colors:bg-none forced-colors:text-[CanvasText]";

function AgentMark({ id, color, busy }: { id: string; color?: string; busy?: boolean }) {
  return (
    <span
      data-slot="reasoning-summary-mark"
      data-busy={busy ? "" : undefined}
      style={color ? ({ "--rsc-mark": color } as CSSProperties) : undefined}
      aria-hidden="true"
      className="grid size-4 flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          style={{ animationDelay: `${WAVE[i]}ms` }}
          className={cn(
            "rounded-[0.75px] bg-[var(--rsc-mark,var(--info))] transition-opacity duration-[240ms] motion-reduce:transition-none forced-colors:bg-[CanvasText]",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
            busy && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
        />
      ))}
    </span>
  );
}

export function ReasoningSummary({
  steps,
  models = [],
  sources = [],
  sourceCount,
  running = false,
  estimate,
  kinds,
  defaultOpen = false,
  agent,
  className,
}: ReasoningSummaryProps) {
  const kindOf = (k: string) =>
    kinds?.[k] ??
    KINDS[k] ?? {
      label: k.charAt(0).toUpperCase() + k.slice(1),
      color: "var(--muted-foreground)",
    };

  const since = useRef(new Map<string, number>());
  const [now, setNow] = useState(() => Date.now());
  const live = steps.some((s) => s.running && s.ms === undefined);
  useEffect(() => {
    if (!live) return;
    let raf = 0;
    const tick = () => {
      setNow(Date.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live]);
  for (const s of steps)
    if (s.running && !since.current.has(s.id)) since.current.set(s.id, Date.now());
  const msOf = (s: ReasonStep) =>
    Math.max(
      0,
      Number.isFinite(s.ms)
        ? (s.ms as number)
        : s.running
          ? now - (since.current.get(s.id) ?? now)
          : 0,
    );

  const total = steps.reduce((t, s) => t + msOf(s), 0);
  const thinking = running || steps.some((s) => s.running);
  const scale = Math.max(
    total,
    Number.isFinite(estimate) ? (estimate as number) : 0,
    thinking ? total / 0.82 : 0,
    1,
  );

  const perKind = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of steps) map.set(s.kind, (map.get(s.kind) ?? 0) + msOf(s));
    return [...map];
  }, [steps, now]);
  const perModel = (id: string) =>
    steps.filter((s) => s.model === id).reduce((t, s) => t + msOf(s), 0);
  const activeModel = steps.find((s) => s.running)?.model;

  const [hover, setHl] = useState<{ by: "kind" | "model" | "step"; id: string } | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const hl = hover ?? (shown ? { by: "model" as const, id: shown } : null);
  const lit = (s: ReasonStep) =>
    !hl ||
    (hl.by === "kind" ? s.kind === hl.id : hl.by === "model" ? s.model === hl.id : s.id === hl.id);
  const litSteps = hl ? steps.filter(lit) : steps;
  const kindLit = (k: string) => litSteps.some((s) => s.kind === k);
  const modelLit = (id: string) => litSteps.some((s) => s.model === id);
  const leave = (by: "kind" | "model" | "step", id: string) =>
    setHl((h) => (h && h.by === by && h.id === id ? null : h));

  const mainKind = (id: string) => {
    const map = new Map<string, number>();
    for (const s of steps) if (s.model === id) map.set(s.kind, (map.get(s.kind) ?? 0) + msOf(s));
    return [...map].sort((a, b) => b[1] - a[1])[0]?.[0];
  };

  const [panel, setPanel] = useState<"steps" | "sources" | null>(defaultOpen ? "steps" : null);
  const listId = useId();
  const [kindAt, setKindAt] = useState(0);
  const [modelAt, setModelAt] = useState(0);

  const rove = (e: KeyboardEvent<HTMLElement>, cols: number, set: (i: number) => void) => {
    const list = [...e.currentTarget.querySelectorAll<HTMLButtonElement>(":scope > li > button")];
    const i = list.indexOf(e.target as HTMLButtonElement);
    if (i < 0) return;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step = {
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
      ArrowDown: cols,
      ArrowUp: -cols,
    } as Record<string, number>;
    let n: number;
    if (e.key === "Home") n = 0;
    else if (e.key === "End") n = list.length - 1;
    else if (e.key in step && (cols > 1 || e.key === "ArrowDown" || e.key === "ArrowUp"))
      n = i + step[e.key];
    else return;
    e.preventDefault();
    n = Math.max(0, Math.min(list.length - 1, n));
    list[n].focus();
    set(n);
  };
  const srcId = useId();
  const detailId = useId();

  const seen = useRef<Set<string> | null>(null);
  if (seen.current === null) seen.current = new Set(steps.map((s) => s.id));
  const fresh = (id: string) => !seen.current!.has(id) && !reduced();
  useEffect(() => {
    const t = window.setTimeout(() => steps.forEach((s) => seen.current!.add(s.id)), 700);
    return () => window.clearTimeout(t);
  }, [steps]);

  const [said, setSaid] = useState("");
  const was = useRef(thinking);
  useEffect(() => {
    if (was.current && !thinking) setSaid(`Reasoned for ${secs(total)}, ${steps.length} steps`);
    was.current = thinking;
  }, [thinking]);

  const count = Number.isFinite(sourceCount)
    ? Math.max(0, Math.round(sourceCount as number))
    : sources.length;

  return (
    <section
      data-slot="reasoning-summary"
      aria-label="Reasoning summary"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || (!shown && !panel)) return;
        e.stopPropagation();
        setShown(null);
        setPanel(null);
      }}
      className={cn(
        "@container relative box-border grid w-full grid-cols-1 rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 text-start tabular-nums text-muted-foreground antialiased shadow-card [&_b]:font-medium [&_b]:text-foreground [&_p]:m-0 [&_svg]:block [&_svg]:flex-none",
        className,
      )}
    >
      <div
        data-slot="reasoning-summary-overview"
        className="m-0 grid list-none gap-3 px-4 py-3.5 @max-[340px]:px-3.5"
      >
        <div className="flex min-w-0 items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
            <AgentMark id={agent?.id ?? "agent"} color={agent?.color} busy={thinking} />
            <span className="min-w-0 truncate">
              {thinking ? <span className={LIVE_SHIMMER_CLASS}>Reasoning</span> : "Reasoned for"}
            </span>
          </p>
          <p className="flex-none">
            <b>{secs(total)}</b>
          </p>
        </div>

        <div
          data-slot="reasoning-summary-bar"
          role="img"
          aria-label={
            perKind.map(([k, ms]) => `${kindOf(k).label} ${secs(ms)}`).join(", ") || "No steps yet"
          }
          className="flex h-[7px] gap-0.5"
        >
          {steps.map((s) => {
            const ms = msOf(s);
            return (
              <span
                key={s.id}
                data-slot="reasoning-summary-seg"
                data-running={s.running ? "" : undefined}
                data-fresh={fresh(s.id) ? "" : undefined}
                data-dim={hl && !lit(s) ? "" : undefined}
                style={
                  {
                    "--kind-color": kindOf(s.kind).color,
                    flexGrow: ms,
                  } as CSSProperties
                }
                title={`${s.label} · ${secs(ms)}`}
                onPointerEnter={() => setHl({ by: "step", id: s.id })}
                onPointerLeave={() => leave("step", s.id)}
                className={cn(
                  "relative min-w-1 flex-[0_1_0] overflow-hidden rounded-[2px] bg-[var(--kind-color)] transition-opacity duration-200 data-[dim]:opacity-25 motion-reduce:transition-none forced-colors:bg-[Highlight]",
                  fresh(s.id) &&
                    "motion-safe:animate-[clip-reveal_700ms_cubic-bezier(0.32,0.72,0.24,1)_both]",
                  s.running &&
                    "before:absolute before:inset-0 before:bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.55),transparent)] before:bg-[position:-60px_0] before:bg-[length:60px_100%] before:bg-no-repeat before:content-[''] motion-safe:before:animate-[shimmer-glint_2.4s_linear_infinite] after:absolute after:inset-y-0 after:end-0 after:w-3 after:bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.4))] after:content-[''] [&:dir(rtl)]:after:bg-[linear-gradient(270deg,transparent,rgba(255,255,255,0.4))] motion-safe:after:animate-[fade-half_1.6s_ease-in-out_infinite_alternate]",
                )}
              />
            );
          })}
          {scale - total > 1 || !steps.length ? (
            <span
              aria-hidden="true"
              style={{ flexGrow: Math.max(1, scale - total) }}
              className="min-w-0 flex-[0_1_0] rounded-[2px] bg-muted"
            />
          ) : null}
        </div>

        <Grow>
          {perKind.length ? (
            <ul
              data-slot="reasoning-summary-kinds"
              aria-label="Time per kind"
              onPointerLeave={() => setHl((h) => (h?.by === "kind" ? null : h))}
              onKeyDown={(e) => rove(e, 2, setKindAt)}
              className="m-0 grid list-none grid-cols-2 gap-0 p-0"
            >
              {perKind.map(([k, ms], i) => (
                <li
                  key={k}
                  className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                >
                  <button
                    type="button"
                    data-slot="reasoning-summary-kind"
                    tabIndex={i === Math.min(kindAt, perKind.length - 1) ? 0 : -1}
                    aria-pressed={hl?.by === "kind" && hl.id === k}
                    data-hover={hl?.by === "kind" && hl.id === k ? "" : undefined}
                    data-dim={hl && !kindLit(k) ? "" : undefined}
                    style={{ "--kind-color": kindOf(k).color } as CSSProperties}
                    onPointerEnter={() => setHl({ by: "kind", id: k })}
                    onFocus={() => setHl({ by: "kind", id: k })}
                    onBlur={() => leave("kind", k)}
                    className="m-0 flex w-full min-w-0 cursor-default items-center gap-2 rounded-sm border-0 bg-transparent px-2 py-1 text-start font-sans text-muted-foreground outline-none transition-opacity duration-200 data-[dim]:opacity-45 data-[hover]:bg-muted/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:min-h-9"
                  >
                    <KindIcon icon={kindOf(k).icon} />
                    <span className="min-w-0 flex-1 truncate">{kindOf(k).label}</span>
                    <span className="flex-none text-foreground">{secs(ms)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </Grow>
      </div>

      {models.length ? (
        <ul
          data-slot="reasoning-summary-models"
          aria-label="Models"
          onKeyDown={(e) => rove(e, 1, setModelAt)}
          className="m-0 grid list-none gap-0 border-t border-border/70 px-4 py-2 @max-[340px]:px-3.5"
        >
          {models.map((m, i) => {
            const on = thinking && activeModel === m.id;
            const level = m.effort ? EFFORT[m.effort] : 0;
            const main = mainKind(m.id);
            return (
              <li
                key={m.id}
                data-slot="reasoning-summary-model"
                data-on={on ? "" : undefined}
                data-lit={shown === m.id || (hl && modelLit(m.id)) ? "" : undefined}
                data-dim={shown !== m.id && hl && !modelLit(m.id) ? "" : undefined}
                style={main ? ({ "--kind-color": kindOf(main).color } as CSSProperties) : undefined}
                onPointerEnter={() => setHl({ by: "model", id: m.id })}
                onPointerLeave={() => leave("model", m.id)}
                className="min-w-0 transition-opacity duration-[240ms] data-[dim]:opacity-40 data-[lit]:opacity-100 motion-reduce:transition-none"
              >
                <button
                  type="button"
                  data-slot="reasoning-summary-model-btn"
                  tabIndex={i === Math.min(modelAt, models.length - 1) ? 0 : -1}
                  aria-expanded={shown === m.id}
                  aria-controls={`${detailId}-${m.id}`}
                  aria-description={m.effort ? `${m.effort} effort` : undefined}
                  onClick={() => setShown((x) => (x === m.id ? null : m.id))}
                  onFocus={() => setHl({ by: "model", id: m.id })}
                  onBlur={() => leave("model", m.id)}
                  className="-mx-2 flex w-[calc(100%+16px)] min-w-0 cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent px-2 py-[5px] text-start font-sans text-inherit outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:min-h-10 [-webkit-tap-highlight-color:transparent]"
                >
                  <span
                    aria-hidden="true"
                    className="grid size-[22px] flex-none place-items-center rounded-sm border border-border/70 bg-card shadow-xs [&>b]:text-[11px] [&>b]:font-medium [&>b]:text-muted-foreground [&>img]:size-[13px] [&>svg]:size-[13px]"
                  >
                    {m.logo ?? <b>{Array.from(m.name.trim())[0]?.toUpperCase()}</b>}
                  </span>
                  <span
                    dir="auto"
                    title={m.name}
                    className="max-w-[62%] min-w-0 flex-[0_1_auto] truncate font-medium text-foreground"
                  >
                    {m.name}
                  </span>
                  {level ? <Effort level={level} /> : null}
                  <span
                    dir="auto"
                    title={m.role}
                    className="ms-auto min-w-0 flex-[0_3_auto] truncate @max-[340px]:hidden"
                  >
                    <span className={on ? LIVE_SHIMMER_CLASS : undefined}>{m.role}</span>
                  </span>
                  <b className="-ms-0.5 flex-none @max-[340px]:ms-auto">{secs(perModel(m.id))}</b>
                </button>
                <div
                  id={`${detailId}-${m.id}`}
                  data-slot="reasoning-summary-model-details"
                  data-open={shown === m.id ? "" : undefined}
                  className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-[320ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] data-[open]:grid-rows-[1fr] motion-reduce:transition-none"
                >
                  <div className="min-h-0 overflow-hidden">
                    {shown === m.id ? (
                      <ModelDetails
                        m={m}
                        steps={steps.filter((s) => s.model === m.id)}
                        msOf={msOf}
                        kindOf={kindOf}
                      />
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div
        data-slot="reasoning-summary-foot"
        className="m-0 flex list-none items-center justify-between gap-3 border-t border-border/70 px-4 py-2.5 @max-[340px]:px-3.5"
      >
        {count ? (
          <button
            type="button"
            data-slot="reasoning-summary-sources-btn"
            aria-expanded={panel === "sources"}
            aria-controls={srcId}
            disabled={!sources.length}
            onClick={() => setPanel((x) => (x === "sources" ? null : "sources"))}
            className="-ms-1.5 flex h-[30px] min-w-0 cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent ps-1.5 pe-2 font-sans whitespace-nowrap text-inherit outline-none hover:not-disabled:text-foreground aria-expanded:text-foreground disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-9 [-webkit-tap-highlight-color:transparent]"
          >
            <span
              aria-hidden="true"
              className="flex flex-none @max-[310px]:[&>span:nth-child(n+3)]:hidden [&>[data-slot=reasoning-summary-src]+[data-slot=reasoning-summary-src]]:-ms-1"
            >
              {sources.slice(0, 4).map((s) => (
                <span
                  key={s.id}
                  data-slot="reasoning-summary-src"
                  title={s.name}
                  className="grid size-[22px] place-items-center overflow-hidden rounded-sm border border-border/70 bg-card shadow-xs [&>b]:text-[10px] [&>b]:text-muted-foreground [&>img]:size-3 [&>svg]:size-3"
                >
                  {s.logo ?? <b>{Array.from(s.name)[0]?.toUpperCase()}</b>}
                </span>
              ))}
            </span>
            <span className="truncate">
              Searched {count.toLocaleString("en-US")} {count === 1 ? "source" : "sources"}
            </span>
          </button>
        ) : (
          <span className="-ms-1.5 flex h-[30px] min-w-0 items-center gap-2 rounded-sm ps-1.5 pe-2 whitespace-nowrap text-muted-foreground/80 [@media(pointer:coarse)]:h-9">
            No sources
          </span>
        )}
        {steps.length ? (
          <button
            type="button"
            data-slot="reasoning-summary-toggle"
            aria-label="Steps"
            title="Steps"
            aria-expanded={panel === "steps"}
            aria-controls={listId}
            onClick={() => setPanel((x) => (x === "steps" ? null : "steps"))}
            className="-me-1.5 inline-grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 font-sans text-muted-foreground outline-none hover:bg-muted/70 hover:text-foreground aria-expanded:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-9 [-webkit-tap-highlight-color:transparent]"
          >
            <StepsIcon />
          </button>
        ) : null}
      </div>

      <div
        id={listId}
        data-slot="reasoning-summary-steps-panel"
        data-open={panel === "steps" ? "" : undefined}
        hidden={!steps.length}
        className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-[320ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] data-[open]:grid-rows-[1fr] motion-reduce:transition-none"
      >
        <div className="min-h-0 overflow-hidden">
          <ol
            aria-label="Steps"
            className="m-0 grid list-none gap-0.5 border-t border-border/70 px-3 pt-1 pb-3"
          >
            {steps.map((s) => {
              const m = s.model ? models.find((q) => q.id === s.model) : undefined;
              return (
                <li
                  key={s.id}
                  data-slot="reasoning-summary-step"
                  data-running={s.running ? "" : undefined}
                  style={{ "--kind-color": kindOf(s.kind).color } as CSSProperties}
                  className="group/step flex h-[30px] min-w-0 items-center gap-2 px-1 text-xs"
                >
                  <KindIcon icon={kindOf(s.kind).icon} />
                  <span
                    dir="auto"
                    title={s.label}
                    className="min-w-0 flex-1 truncate text-foreground"
                  >
                    <span className={s.running ? LIVE_SHIMMER_CLASS : undefined}>
                      {s.label || kindOf(s.kind).label}
                    </span>
                  </span>
                  {m?.logo ? (
                    <span
                      title={m.name}
                      className="grid size-3.5 flex-none place-items-center opacity-80 [&>svg]:size-3"
                    >
                      {m.logo}
                    </span>
                  ) : null}
                  <span className="min-w-9 flex-none text-end text-muted-foreground group-data-[running]/step:text-foreground">
                    {secs(msOf(s))}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <div
        id={srcId}
        data-slot="reasoning-summary-sources-panel"
        data-open={panel === "sources" ? "" : undefined}
        hidden={!sources.length}
        className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-[320ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] data-[open]:grid-rows-[1fr] motion-reduce:transition-none"
      >
        <div className="min-h-0 overflow-hidden">
          <ul
            aria-label="Sources"
            className="m-0 grid list-none gap-0.5 border-t border-border/70 px-3 pt-1 pb-3"
          >
            {sources.map((src) => (
              <li
                key={src.id}
                className="flex h-[30px] min-w-0 items-center gap-2 px-1 text-xs [&_a]:text-inherit [&_a]:no-underline [&_a:hover]:underline [&_a:focus-visible]:rounded-[3px] [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-ring"
              >
                <span
                  aria-hidden="true"
                  className="grid size-[22px] place-items-center overflow-hidden rounded-sm border border-border/70 bg-card shadow-xs [&>b]:text-[10px] [&>b]:text-muted-foreground [&>img]:size-3 [&>svg]:size-3"
                >
                  {src.logo ?? <b>{Array.from(src.name)[0]?.toUpperCase()}</b>}
                </span>
                <span
                  dir="auto"
                  title={src.name}
                  className="min-w-0 flex-1 truncate text-foreground"
                >
                  {src.href ? (
                    <a href={src.href} target="_blank" rel="noreferrer">
                      {src.name}
                    </a>
                  ) : (
                    src.name
                  )}
                </span>
                {src.detail ? (
                  <span
                    dir="auto"
                    title={src.detail}
                    className="max-w-[45%] flex-none truncate text-muted-foreground"
                  >
                    {src.detail}
                  </span>
                ) : null}
              </li>
            ))}
            {count > sources.length ? (
              <li className="flex h-[30px] min-w-0 items-center gap-2 ps-[34px] pe-1 text-xs text-muted-foreground">
                +{(count - sources.length).toLocaleString("en-US")} more
              </li>
            ) : null}
          </ul>
        </div>
      </div>

      <span className="sr-only" aria-live="polite">
        {said}
      </span>
    </section>
  );
}

function Grow({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [h, setH] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const measure = () => setH(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      style={{ height: h }}
      className="-mx-2 -mt-3 overflow-hidden transition-[height] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
    >
      <div ref={inner} className="flow-root pt-3">
        {children}
      </div>
    </div>
  );
}

function Effort({ level }: { level: number }) {
  return (
    <span aria-hidden="true" className="inline-flex h-[9px] flex-none items-end gap-[1.5px] px-0.5">
      {[1, 2, 3, 4].map((n) => (
        <i
          key={n}
          data-on={n <= level ? "" : undefined}
          style={{ height: 3 + n * 1.5 }}
          className={cn(
            "w-[2.5px] rounded-[0.75px]",
            n <= level
              ? "bg-[var(--kind-color,var(--info))] forced-colors:bg-[Highlight]"
              : "bg-foreground/15",
          )}
        />
      ))}
    </span>
  );
}

const num = (n?: number) =>
  n === undefined || !Number.isFinite(n)
    ? null
    : n >= 1e6
      ? `${(n / 1e6).toFixed(1)}M`
      : n >= 1e3
        ? `${(n / 1e3).toFixed(1)}k`
        : String(Math.round(n));

function ModelDetails({
  m,
  steps,
  msOf,
  kindOf,
}: {
  m: ReasonModel;
  steps: ReasonStep[];
  msOf: (s: ReasonStep) => number;
  kindOf: (k: string) => { label: string; color: string; icon?: ReactNode };
}) {
  const tokens = (m.tokens?.input ?? 0) + (m.tokens?.output ?? 0);
  const facts = [
    m.provider,
    `${steps.length} ${steps.length === 1 ? "step" : "steps"}`,
    Number.isFinite(tokens) && tokens > 0
      ? `${num(tokens)} ${tokens === 1 ? "token" : "tokens"}`
      : null,
    m.cost !== undefined && Number.isFinite(m.cost)
      ? `$${m.cost < 0.01 ? m.cost.toFixed(3) : m.cost.toFixed(2)}`
      : null,
  ].filter(Boolean);
  return (
    <div className="grid gap-1.5 pt-0.5 pb-2 ps-[30px]">
      {steps.length ? (
        <div aria-hidden="true" className="flex h-1 gap-0.5">
          {steps.map((s) => (
            <i
              key={s.id}
              style={
                {
                  "--kind-color": kindOf(s.kind).color,
                  flexGrow: Math.max(1, msOf(s)),
                } as CSSProperties
              }
              className="min-w-[3px] flex-[0_1_0] rounded-[2px] bg-[var(--kind-color)] forced-colors:bg-[Highlight]"
            />
          ))}
        </div>
      ) : null}
      <p className="m-0 flex flex-wrap gap-x-1.5 gap-y-0 text-xs leading-[18px] text-muted-foreground [&>span+span]:before:me-1.5 [&>span+span]:before:text-muted-foreground/70 [&>span+span]:before:content-['·']">
        {facts.map((f, i) => (
          <span key={i}>{f}</span>
        ))}
      </p>
      {m.note ? (
        <p dir="auto" className="m-0 text-xs leading-[17px] text-muted-foreground/80">
          {m.note}
        </p>
      ) : null}
    </div>
  );
}

function KindIcon({ icon }: { icon?: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-5 flex-none place-items-center rounded-[5px] bg-[color-mix(in_srgb,var(--kind-color)_12%,transparent)] text-[var(--kind-color)] [&>i]:size-2 [&>i]:rounded-[2px] [&>i]:bg-[var(--kind-color)] [&>svg]:size-[13px] forced-colors:border forced-colors:border-[CanvasText]"
    >
      {icon ?? <i />}
    </span>
  );
}

export default ReasoningSummary;
