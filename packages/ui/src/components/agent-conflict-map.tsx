"use client";

import { cva } from "class-variance-authority";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/*
 * Agent Overlap Map – where the work of people's AI agents collides, in a single self-contained file.
 *   · every agent is a small chip with its own pixel mark and whose agent it is, on the left and the right
 *   · every open conflict is a badge in the middle, a curve runs into it from each agent it involves
 *   · red needs a decision, amber is a heads-up, a grey dashed curve is minor
 *   · point at a conflict or an agent and what belongs to it stays while the rest fades back, its agents' marks twinkle
 *   · click an agent or a conflict and a card opens below it – who and what, and everything it's tangled up in
 *   · people whose agents collide with no one are listed as in sync below
 */

export type OverlapPerson = {
  id: string;
  name: string;
  /** A short line for the tooltip – what they're working on */
  note?: string;
};
export type OverlapSide = {
  personId: string;
  /** The agent's name – "Codex", "Claude Code", "Review bot" */
  agentName: string;
  /** The agent's tool – its company's logo shows next to the name; a key into harnesses */
  harness?: string;
};
export type OverlapConflict = {
  id: string;
  /** Short badge text – "Contradicts", "Same files" */
  label: string;
  /** The full sentence – the tooltip and the accessible name */
  title: string;
  severity: "high" | "medium" | "low";
  sides: OverlapSide[];
};
export type OverlapHarness = {
  name?: string;
  logo?: ReactNode;
};
export type AgentConflictMapProps = {
  people: OverlapPerson[];
  conflicts: OverlapConflict[];
  /** A logo per harness key – the model company's mark next to the agent's name */
  harnesses?: Record<string, OverlapHarness>;
  /** Controlled selection – leave out to let the map keep its own; null clears it */
  selectedPersonId?: string | null;
  selectedConflictId?: string | null;
  highlightedConflictId?: string | null;
  onSelectPerson?: (id: string | null) => void;
  onSelectConflict?: (id: string | null) => void;
  onHighlightConflict?: (id: string | null) => void;
  /** Smallest height of the map area in px – it grows with the number of agents and conflicts */
  height?: number;
  title?: string;
  className?: string;
};

/* ---------- Helpers ---------- */

type Agent = {
  key: string;
  personId: string;
  agentName: string;
  harness?: string;
  conflicts: string[];
  color: string;
};
type Placed = {
  a: Agent;
  x: number;
  y: number;
  side: "left" | "right";
};
type Badge = {
  c: OverlapConflict;
  x: number;
  y: number;
};

const first = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .find((w) => /\p{L}/u.test(w)) ||
  name.trim() ||
  name;

const SEVERITY = {
  high: "Needs a decision",
  medium: "Heads-up",
  low: "Minor",
} as const;

const SEVERITY_COLOR: Record<OverlapConflict["severity"], string> = {
  high: "var(--destructive)",
  medium: "var(--warning)",
  low: "color-mix(in srgb, var(--foreground) 32%, transparent)",
};

const list = (names: string[]) => {
  try {
    return new Intl.ListFormat("en", {
      type: "conjunction",
    }).format(names);
  } catch {
    return names.join(", ");
  }
};

/* The agents' colors – the first is the library's info blue */
const COLORS = [
  "var(--info)",
  "var(--ui-violet)",
  "var(--ui-cyan)",
  "var(--chart-1)",
  "var(--success)",
  "var(--ui-pink)",
];

const dotVariants = cva("size-1.5 flex-none rounded-full", {
  variants: {
    severity: {
      high: "bg-destructive",
      medium: "bg-warning",
      low: "bg-foreground/30",
    },
  },
});

const chipVariants = cva(
  "inline-flex h-[18px] flex-none items-center rounded-[4px] px-1.5 py-0 text-[11px] leading-4 font-medium whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      severity: {
        high: "bg-destructive-soft text-destructive",
        medium: "bg-warning-soft text-warning",
        low: "bg-muted text-muted-foreground",
      },
    },
  },
);

const badgeVariants = cva(
  "absolute z-2 m-0 inline-flex h-[22px] -translate-y-1/2 cursor-pointer items-center rounded-sm border-0 px-2 py-0 font-inherit text-[12px] leading-4 font-medium tracking-inherit whitespace-nowrap transition-[box-shadow,opacity] duration-200 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards motion-reduce:transition-none [@media(pointer:coarse)]:h-[26px] [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      severity: {
        high: "bg-destructive-soft text-destructive after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-2 after:ring-destructive/35 after:content-[''] motion-safe:after:[animation:pulse-soft_2.4s_ease-in-out_infinite]",
        medium: "bg-warning-soft text-warning",
        low: "bg-muted text-muted-foreground",
      },
    },
  },
);

/* An agent's mark: its own pixel pattern in its color – it twinkles while the agent is busy; a person is the full mark in ink */
function Mark({
  id,
  busy,
  full,
  className,
}: {
  id: string;
  busy?: boolean;
  full?: boolean;
  className?: string;
}) {
  const cells = full ? [1, 1, 1, 1, 1, 1, 1, 1, 1] : pixelPattern(id);
  return (
    <span
      data-slot="agent-overlap-map-mark"
      className={cn(
        "grid size-4 flex-none place-content-center [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px]",
        className,
      )}
      data-busy={busy ? "" : undefined}
      data-full={full ? "" : undefined}
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <i
          key={i}
          className={cn(
            "rounded-[0.75px] transition-opacity duration-200 motion-reduce:transition-none",
            full ? "bg-foreground" : "[background:var(--aomc-m,var(--info))]",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
            busy && "motion-safe:[animation:blink_1.2s_ease-in-out_infinite_both]",
          )}
          data-on={on ? "" : undefined}
          style={{
            animationDelay: `${WAVE[i]}ms`,
          }}
        />
      ))}
    </span>
  );
}

const NODE_PITCH = 44;
const BADGE_PITCH = 40;
const PAD = 14;

/* ---------- The map ---------- */

export function AgentConflictMap({
  people,
  conflicts,
  harnesses = {},
  selectedPersonId,
  selectedConflictId,
  highlightedConflictId,
  onSelectPerson,
  onSelectConflict,
  onHighlightConflict,
  height = 0,
  title = "Agent overlaps",
  className,
}: AgentConflictMapProps) {
  // Controlled when the prop is given, otherwise the map keeps its own
  const [ownPerson, setOwnPerson] = useState<string | null>(null);
  const [ownConflict, setOwnConflict] = useState<string | null>(null);
  const [ownHighlight, setOwnHighlight] = useState<string | null>(null);
  const person = selectedPersonId !== undefined ? selectedPersonId : ownPerson;
  const picked = selectedConflictId !== undefined ? selectedConflictId : ownConflict;
  const lit = highlightedConflictId !== undefined ? highlightedConflictId : ownHighlight;
  const pickPerson = (id: string | null) => {
    setOwnPerson(id);
    onSelectPerson?.(id);
  };
  const pickConflict = (id: string | null) => {
    setOwnConflict(id);
    onSelectConflict?.(id);
  };
  const light = (id: string | null) => {
    setOwnHighlight(id);
    onHighlightConflict?.(id);
  };
  // Pointing at an agent lights all of its conflicts – only inside the map
  const [hoverAgent, setHoverAgent] = useState<string | null>(null);

  // The map's width – everything is placed from it
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  // Only conflicts whose agents are on the map, each agent once per conflict
  const shown = useMemo(
    () =>
      conflicts
        .map((c) => ({
          ...c,
          sides: c.sides.filter(
            (s, i, all) =>
              byId.has(s.personId) &&
              all.findIndex((o) => o.personId === s.personId && o.agentName === s.agentName) === i,
          ),
        }))
        .filter((c) => c.sides.length > 0),
    [conflicts, byId],
  );

  // Every agent once – a person working with two agents shows twice
  const agents = useMemo(() => {
    const m = new Map<string, Agent>();
    shown.forEach((c) =>
      c.sides.forEach((s) => {
        const key = `${s.personId}\u0000${s.agentName}`;
        const a = m.get(key) ?? {
          key,
          personId: s.personId,
          agentName: s.agentName,
          harness: s.harness,
          conflicts: [],
          color: COLORS[m.size % COLORS.length],
        };
        a.conflicts.push(c.id);
        m.set(key, a);
      }),
    );
    return [...m.values()];
  }, [shown]);
  const agentOf = (s: OverlapSide) =>
    agents.find((a) => a.personId === s.personId && a.agentName === s.agentName)!;
  const wide = w >= 560;
  const narrow = Boolean(w && !wide);
  const layout = useMemo(() => {
    if (!w || !agents.length) return null;
    // Order: whoever shares the most with the last one comes next – then alternate sides, so partners face each other
    const shared = (a: Agent, b: Agent) =>
      a.conflicts.filter((id) => b.conflicts.includes(id)).length;
    const left = [...agents].sort((a, b) => b.conflicts.length - a.conflicts.length);
    const order: Agent[] = [];
    while (left.length) {
      const last = order[order.length - 1];
      let best = 0;
      if (last) left.forEach((a, i) => shared(last, a) > shared(last, left[best]) && (best = i));
      order.push(left.splice(best, 1)[0]);
    }
    let L = wide ? order.filter((_, i) => i % 2 === 0) : order;
    let R = wide ? order.filter((_, i) => i % 2 === 1) : [];
    let C = [...shown];
    // A few rounds of sorting by the average place on the other side – fewer crossings
    const rank = (n: number, i: number) => (n > 1 ? i / (n - 1) : 0.5);
    const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0.5);
    const where = (a: Agent) =>
      L.includes(a) ? rank(L.length, L.indexOf(a)) : rank(R.length, R.indexOf(a));
    const ofC = (c: OverlapConflict) => mean(c.sides.map((s) => where(agentOf(s))));
    const ofA = (a: Agent) =>
      mean(
        a.conflicts.map((id) =>
          rank(
            C.length,
            C.findIndex((c) => c.id === id),
          ),
        ),
      );
    for (let n = 0; n < 4; n++) {
      C = [...C].sort((p, q) => ofC(p) - ofC(q));
      L = [...L].sort((p, q) => ofA(p) - ofA(q));
      R = [...R].sort((p, q) => ofA(p) - ofA(q));
    }
    const inner = Math.max(L.length * NODE_PITCH, R.length * NODE_PITCH, C.length * BADGE_PITCH);
    const h = Math.max(height, inner + PAD * 2);
    const col = (n: number, pitch: number, i: number) => h / 2 + (i - (n - 1) / 2) * pitch;
    const nodeW = wide ? Math.min(196, w * 0.3) : Math.min(190, w * 0.5);
    const placed: Placed[] = [
      ...L.map((a, i) => ({
        a,
        side: "left" as const,
        x: 0,
        y: col(L.length, NODE_PITCH, i),
      })),
      ...R.map((a, i) => ({
        a,
        side: "right" as const,
        x: w - nodeW,
        y: col(R.length, NODE_PITCH, i),
      })),
    ];
    // Badges in the middle – on a phone lined up on the right edge, the curves end under them
    const badgeX = wide ? w / 2 : w - 24;
    const badges: Badge[] = C.map((c, i) => ({
      c,
      x: badgeX,
      y: col(C.length, BADGE_PITCH, i),
    }));
    const badgeMax = wide ? Math.min(180, w - nodeW * 2 - 48) : Math.max(64, w - nodeW - 24);
    return {
      placed,
      badges,
      h,
      nodeW,
      badgeMax,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, wide, agents, shown, height]);

  // One info card at a time – an agent's (internal) or the picked conflict's
  const [ownAgent, setOwnAgent] = useState<string | null>(null);
  // A person picked from outside opens their (first) agent's card
  const openAgent =
    ownAgent && (!person || agents.find((a) => a.key === ownAgent)?.personId === person)
      ? ownAgent
      : person
        ? (agents.find((a) => a.personId === person)?.key ?? null)
        : null;
  const openKey = openAgent ? `a:${openAgent}` : picked ? `c:${picked}` : null;
  const close = (refocus: boolean) => {
    const key = openKey;
    if (openAgent) {
      setOwnAgent(null);
      pickPerson(null);
    }
    if (picked) pickConflict(null);
    if (refocus && key)
      box.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus();
  };
  // Esc closes it and puts focus back; a click anywhere else closes it
  useEffect(() => {
    if (!openKey) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && close(true);
    const down = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element | null;
      if (
        !t?.closest?.(
          '[data-slot="agent-overlap-map-pop"], [data-slot="agent-overlap-map-agent"], [data-slot="agent-overlap-map-badge"]',
        ) ||
        !box.current?.contains(t)
      )
        close(false);
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", down);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", down);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey]);
  const pop = useRef<HTMLDivElement>(null);
  const [popH, setPopH] = useState(0);
  useLayoutEffect(() => {
    if (pop.current) setPopH(pop.current.offsetHeight);
  }, [openKey, w]);
  const logo = (h?: string) =>
    h && harnesses[h]?.logo ? (
      <span
        className="grid size-3.5 flex-none place-items-center [&>img]:block [&>img]:size-3.5 [&>svg]:block [&>svg]:size-3.5"
        aria-hidden="true"
      >
        {harnesses[h].logo}
      </span>
    ) : null;
  const hovered = agents.find((a) => a.key === hoverAgent);
  const isLit = (id: string) => lit === id || !!hovered?.conflicts.includes(id);
  const anyLit = !!lit || !!hovered;
  const inSync = people.filter((p) => !shown.some((c) => c.sides.some((s) => s.personId === p.id)));

  return (
    <section
      data-slot="agent-overlap-map"
      className={cn(
        "relative box-border grid w-full gap-1 rounded-panel bg-card px-[18px] pt-4 pb-3.5 text-left font-sans text-[13px] leading-5 tracking-[-0.15px] text-muted-foreground shadow-card ring-1 ring-border/70 antialiased [&_b]:font-medium [&_b]:text-foreground forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      aria-label={title}
    >
      <div
        data-slot="agent-overlap-map-head"
        className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1"
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          <b className="overflow-hidden whitespace-nowrap text-ellipsis">{title}</b>
          {shown.length ? (
            <span className="h-[18px] min-w-[18px] flex-none rounded-[4px] bg-muted px-[5px] py-0 text-center text-[11px] leading-[18px] font-medium text-muted-foreground tabular-nums">
              {shown.length}
            </span>
          ) : null}
        </span>
        {shown.length ? (
          <ul
            className="m-0 flex list-none flex-wrap gap-x-3 gap-y-0.5 p-0 text-[12px] leading-4 text-muted-foreground"
            aria-label="Severity"
          >
            {(["high", "medium", "low"] as const).map((s) => (
              <li key={s} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <i className={dotVariants({ severity: s })} data-severity={s} aria-hidden="true" />
                {SEVERITY[s]}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div
        ref={box}
        data-slot="agent-overlap-map-canvas"
        className="relative min-w-0"
        data-narrow={narrow ? "" : undefined}
        style={{
          height: shown.length ? (layout?.h ?? Math.max(height, 160)) : undefined,
        }}
        data-lit={anyLit ? "" : undefined}
      >
        {layout ? (
          <>
            <svg
              data-slot="agent-overlap-map-lines"
              className="absolute inset-0 overflow-visible"
              width={w}
              height={layout.h}
              viewBox={`0 0 ${w} ${layout.h}`}
              aria-hidden="true"
            >
              {layout.badges.map((b) =>
                b.c.sides.map((s) => {
                  const p = layout.placed.find(
                    (o) => o.a.personId === s.personId && o.a.agentName === s.agentName,
                  )!;
                  const x0 = p.side === "left" ? p.x + layout.nodeW : p.x;
                  const k = (b.x - x0) * 0.55;
                  const lineLit = isLit(b.c.id);
                  return (
                    <path
                      key={`${b.c.id}-${p.a.key}`}
                      d={`M${x0} ${p.y} C${x0 + k} ${p.y} ${b.x - k} ${b.y} ${b.x} ${b.y}`}
                      pathLength={b.c.severity === "low" ? undefined : 1}
                      className={cn(
                        "fill-none [stroke-width:1.25] [stroke-linecap:round] transition-[stroke,opacity] duration-[280ms] ease-out motion-reduce:transition-none",
                        lineLit
                          ? "[stroke:var(--aomc-c)]"
                          : "[stroke:color-mix(in_srgb,var(--aomc-c)_32%,transparent)]",
                        b.c.severity === "low"
                          ? "[stroke-dasharray:3_4] motion-safe:[animation:fade-in_480ms_ease_200ms_backwards]"
                          : "[stroke-dasharray:1] motion-safe:[animation:stroke-draw_720ms_cubic-bezier(0.32,0.72,0.24,1)_120ms_backwards]",
                      )}
                      style={
                        {
                          "--aomc-c": SEVERITY_COLOR[b.c.severity],
                        } as CSSProperties
                      }
                      data-severity={b.c.severity}
                      data-lit={lineLit ? "" : undefined}
                    />
                  );
                }),
              )}
            </svg>
            {layout.placed.map(({ a, x, y, side }, i) => {
              const who = byId.get(a.personId)!;
              const on = openAgent === a.key;
              const busy = lit ? a.conflicts.includes(lit) : hoverAgent === a.key;
              const near = a.conflicts.some(isLit);
              const hasLogo = Boolean(a.harness && harnesses[a.harness]?.logo);
              return (
                <ControlButton
                  key={a.key}
                  type="button"
                  data-slot="agent-overlap-map-agent"
                  className={cn(
                    "absolute z-1 m-0 flex h-8 -translate-y-1/2 cursor-pointer items-center gap-2 rounded-md border-0 bg-card pr-2.5 pl-2 font-inherit text-[13px] leading-5 tracking-inherit whitespace-nowrap text-foreground shadow-xs ring-1 ring-border/75 transition-[box-shadow,background-color,opacity] duration-200 hover:shadow-card hover:ring-input data-[lit]:shadow-card data-[lit]:ring-input aria-[expanded=true]:bg-muted/70 motion-safe:[animation:fade-in_360ms_ease_backwards] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
                    anyLit && !near && "opacity-40",
                  )}
                  style={
                    {
                      left: x,
                      top: y,
                      width: layout.nodeW,
                      "--aomc-m": a.color,
                      animationDelay: `${i * 40}ms`,
                    } as CSSProperties
                  }
                  data-key={`a:${a.key}`}
                  data-side={side}
                  data-lit={busy ? "" : undefined}
                  data-near={near ? "" : undefined}
                  aria-expanded={on}
                  aria-description={`${who.name}’s ${a.agentName}, ${a.conflicts.length} ${a.conflicts.length === 1 ? "overlap" : "overlaps"}`}
                  onClick={() => {
                    if (picked) pickConflict(null);
                    setOwnAgent(on ? null : a.key);
                    pickPerson(on ? null : a.personId);
                  }}
                  onPointerEnter={() => setHoverAgent(a.key)}
                  onPointerLeave={() => setHoverAgent(null)}
                  onFocus={() => setHoverAgent(a.key)}
                  onBlur={() => setHoverAgent(null)}
                >
                  <Mark id={a.key} busy={busy} />
                  <span
                    className={cn(
                      "overflow-hidden font-medium text-ellipsis",
                      narrow ? "min-w-0 flex-[0_1_auto]" : "max-w-[50%] flex-none",
                    )}
                    dir="auto"
                  >
                    {first(who.name)}
                  </span>
                  <span
                    className={cn(
                      "flex min-w-0 items-center gap-[5px] text-muted-foreground",
                      narrow && hasLogo && "ml-auto flex-none",
                    )}
                  >
                    {logo(a.harness)}
                    <span
                      className={cn("min-w-0 overflow-hidden text-ellipsis", narrow && "hidden")}
                      dir="auto"
                    >
                      {a.agentName}
                    </span>
                  </span>
                </ControlButton>
              );
            })}
            {layout.badges.map((b, i) => {
              const on = picked === b.c.id;
              const badgeLit = isLit(b.c.id);
              return (
                <ControlButton
                  key={b.c.id}
                  type="button"
                  data-slot="agent-overlap-map-badge"
                  className={cn(
                    badgeVariants({ severity: b.c.severity }),
                    wide ? "-translate-x-1/2" : "origin-right",
                    badgeLit &&
                      "[background:color-mix(in_srgb,var(--aomc-c)_22%,var(--card))] [box-shadow:inset_0_0_0_1px_color-mix(in_srgb,var(--aomc-c)_60%,transparent)]",
                    on && "[box-shadow:inset_0_0_0_1px_var(--aomc-c)]",
                    anyLit && !badgeLit && "opacity-40",
                  )}
                  style={
                    {
                      left: wide ? b.x : undefined,
                      right: wide ? undefined : 0,
                      top: b.y,
                      maxWidth: layout.badgeMax,
                      animationDelay: `${160 + i * 50}ms`,
                      "--aomc-c": SEVERITY_COLOR[b.c.severity],
                    } as CSSProperties
                  }
                  data-end={wide ? undefined : ""}
                  data-severity={b.c.severity}
                  data-key={`c:${b.c.id}`}
                  data-lit={badgeLit ? "" : undefined}
                  aria-expanded={on}
                  aria-description={`${b.c.label} – ${b.c.title}`}
                  onClick={() => {
                    if (openAgent) {
                      setOwnAgent(null);
                      pickPerson(null);
                    }
                    pickConflict(on ? null : b.c.id);
                  }}
                  onPointerEnter={() => light(b.c.id)}
                  onPointerLeave={() => light(null)}
                  onFocus={() => light(b.c.id)}
                  onBlur={() => light(null)}
                >
                  <span className="min-w-0 overflow-hidden text-ellipsis" dir="auto">
                    {b.c.label}
                  </span>
                </ControlButton>
              );
            })}
            {(() => {
              const cw = Math.min(272, w);
              const at = (x: number, y: number, below: number) => {
                // Below if it fits in the map and its footer, otherwise above if that fits under the header, otherwise where there's more room
                const fitsBelow = y + below + popH <= layout.h + 40;
                const fitsAbove = y - below - popH >= -34;
                const up = !fitsBelow && (fitsAbove || y > layout.h / 2);
                return {
                  left: Math.min(w - cw, Math.max(0, x)),
                  top: up ? y - below : y + below,
                  width: cw,
                  up,
                };
              };
              const agent = openAgent
                ? layout.placed.find((o) => o.a.key === openAgent)
                : undefined;
              if (agent) {
                const who = byId.get(agent.a.personId)!;
                const pos = at(
                  agent.side === "left" ? agent.x : agent.x + layout.nodeW - cw,
                  agent.y,
                  22,
                );
                const mine = shown.filter((c) => agent.a.conflicts.includes(c.id));
                return (
                  <div
                    ref={pop}
                    key={openKey}
                    data-slot="agent-overlap-map-pop"
                    className={cn(
                      "absolute z-6 grid gap-2 rounded-lg bg-popover px-3 pt-2.5 pb-3 text-[12px] leading-4 whitespace-normal text-muted-foreground shadow-float ring-1 ring-border/80 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:animation-duration-[200ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
                      pos.up
                        ? "-translate-y-full motion-safe:slide-in-from-bottom-1"
                        : "motion-safe:slide-in-from-top-1",
                    )}
                    style={{
                      left: pos.left,
                      top: pos.top,
                      width: pos.width,
                    }}
                    data-up={pos.up ? "" : undefined}
                    role="group"
                    aria-label={`${who.name}’s ${agent.a.agentName}`}
                  >
                    <div
                      className="flex min-w-0 items-center gap-2"
                      style={
                        {
                          "--aomc-m": agent.a.color,
                        } as CSSProperties
                      }
                    >
                      <Mark id={agent.a.key} />
                      <span className="grid min-w-0 text-[13px] leading-[18px]">
                        <b className="overflow-hidden whitespace-nowrap text-ellipsis" dir="auto">
                          {who.name}
                        </b>
                        <span className="flex min-w-0 items-center gap-[5px] text-[12px] leading-4 text-muted-foreground">
                          {logo(agent.a.harness)}
                          <span className="min-w-0 overflow-hidden text-ellipsis" dir="auto">
                            {agent.a.agentName}
                          </span>
                        </span>
                      </span>
                    </div>
                    {who.note ? (
                      <p className="m-0 wrap-anywhere" dir="auto">
                        {who.note}
                      </p>
                    ) : null}
                    <ul
                      className="m-0 grid list-none gap-1.5 border-t border-border/70 px-0 pt-2 pb-0"
                      aria-label="Overlaps"
                    >
                      {mine.map((c) => (
                        <li key={c.id} className="flex min-w-0 items-start gap-2">
                          <span
                            className={chipVariants({ severity: c.severity })}
                            data-severity={c.severity}
                          >
                            {c.label}
                          </span>
                          <span className="line-clamp-2 min-w-0 wrap-anywhere" dir="auto">
                            {c.title}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              }
              const badge = picked ? layout.badges.find((o) => o.c.id === picked) : undefined;
              if (badge) {
                const pos = at(wide ? badge.x - cw / 2 : w - cw, badge.y, 17);
                return (
                  <div
                    ref={pop}
                    key={openKey}
                    data-slot="agent-overlap-map-pop"
                    className={cn(
                      "absolute z-6 grid gap-2 rounded-lg bg-popover px-3 pt-2.5 pb-3 text-[12px] leading-4 whitespace-normal text-muted-foreground shadow-float ring-1 ring-border/80 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:animation-duration-[200ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
                      pos.up
                        ? "-translate-y-full motion-safe:slide-in-from-bottom-1"
                        : "motion-safe:slide-in-from-top-1",
                    )}
                    style={{
                      left: pos.left,
                      top: pos.top,
                      width: pos.width,
                    }}
                    data-up={pos.up ? "" : undefined}
                    role="group"
                    aria-label={badge.c.label}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          chipVariants({ severity: badge.c.severity }),
                          "min-w-0 flex-[0_1_auto] overflow-hidden text-ellipsis",
                        )}
                        data-severity={badge.c.severity}
                      >
                        {badge.c.label}
                      </span>
                      <span className="ml-auto flex-none whitespace-nowrap text-muted-foreground">
                        {SEVERITY[badge.c.severity]}
                      </span>
                    </div>
                    <p
                      className="m-0 wrap-anywhere text-[13px] leading-[18px] text-popover-foreground"
                      dir="auto"
                    >
                      {badge.c.title}
                    </p>
                    <ul
                      className="m-0 grid list-none gap-1.5 border-t border-border/70 px-0 pt-2 pb-0"
                      aria-label="Agents"
                    >
                      {badge.c.sides.map((sd) => {
                        const a = agentOf(sd);
                        const who = byId.get(sd.personId)!;
                        return (
                          <li
                            key={a.key}
                            className="flex min-w-0 items-center gap-2 text-[13px] leading-[18px]"
                            style={
                              {
                                "--aomc-m": a.color,
                              } as CSSProperties
                            }
                          >
                            <Mark id={a.key} />
                            <b
                              className="max-w-[40%] flex-none overflow-hidden whitespace-nowrap text-ellipsis"
                              dir="auto"
                            >
                              {first(who.name)}
                            </b>
                            <span className="flex min-w-0 items-center gap-[5px] text-muted-foreground">
                              {logo(a.harness)}
                              <span
                                className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                                dir="auto"
                              >
                                {a.agentName}
                              </span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              }
              return null;
            })()}
          </>
        ) : null}
        {!shown.length ? (
          <p className="m-0 px-3 pt-7 pb-[18px] text-center text-[13px] text-muted-foreground">
            No overlaps right now – everyone’s agents are in sync.
          </p>
        ) : null}
      </div>
      {shown.length && inSync.length ? (
        <p
          data-slot="agent-overlap-map-sync"
          className="m-0 flex min-w-0 items-center gap-2 border-t border-border/70 pt-2.5 text-[12px] leading-4 text-muted-foreground"
        >
          <Mark id="person" full className="opacity-40" />
          <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis">
            {inSync.length > 3
              ? `${list(inSync.slice(0, 2).map((p) => first(p.name)))} and ${inSync.length - 2} more`
              : list(inSync.map((p) => first(p.name)))}{" "}
            {inSync.length === 1 ? "is" : "are"} in sync
          </span>
        </p>
      ) : null}
    </section>
  );
}

export default AgentConflictMap;
