"use client";

import { chars } from "../internal/text";
import { cva } from "class-variance-authority";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "../lib/utils";

export type RadarAgent = {
  id: string;
  name: string;
  model?: string;
  avatar?: ReactNode;
  status?: "running" | "done";
};

export type RadarEdit = {
  agentId: string;
  lines: [number, number];
  summary?: string;
  active?: boolean;
};

export type RadarFile = {
  path: string;
  edits: RadarEdit[];
};

export type ConflictRadarProps = {
  agents: RadarAgent[];
  files: RadarFile[];
  title?: string;
  resolved?: Record<string, string>;
  onResolve?: (path: string, agentId: string) => void;
  onMerge?: () => void;
  className?: string;
};

type Conflict = { agents: string[]; from: number; to: number };
type Edit = RadarEdit & { span: [number, number] | null };
type File = { path: string; edits: Edit[] };
type BarRole = "edit" | "conflict" | "kept" | "lost" | "none";

const spanOf = (lines: unknown): [number, number] | null => {
  const [a, b] = Array.isArray(lines) ? lines.map(Number) : [];
  const lo = Number.isFinite(a) ? a : b;
  const hi = Number.isFinite(b) ? b : a;
  return Number.isFinite(lo) && Number.isFinite(hi) ? [Math.min(lo, hi), Math.max(lo, hi)] : null;
};

const conflictOf = (file: File): Conflict | null => {
  const ids = new Set<string>();
  let from = Infinity;
  let to = -Infinity;
  file.edits.forEach((a, i) =>
    file.edits.slice(i + 1).forEach((b) => {
      if (
        !a.span ||
        !b.span ||
        a.agentId === b.agentId ||
        a.span[0] > b.span[1] ||
        b.span[0] > a.span[1]
      )
        return;
      ids.add(a.agentId).add(b.agentId);
      from = Math.min(from, a.span[0], b.span[0]);
      to = Math.max(to, a.span[1], b.span[1]);
    }),
  );
  return ids.size ? { agents: [...ids], from, to } : null;
};

const SUFFIX = /^(jr|sr|ii|iii|iv)\.?$/i;
const initials = (name: string) => {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w) && !SUFFIX.test(w));
  const pick = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return (
    pick
      .map((w) => chars(w)[0])
      .join("")
      .toUpperCase() ||
    chars(name.trim())[0] ||
    "?"
  );
};

const LABEL = { edit: "Changed", conflict: "Conflict", kept: "Kept", lost: "Left out" } as const;
const num = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const linesOf = ([a, b]: [number, number]) =>
  a === b ? `line ${num(a)}` : `lines ${num(a)}–${num(b)}`;
const split = (path: string) => {
  const i = path.lastIndexOf("/") + 1;
  return [path.slice(0, i), path.slice(i)];
};

const barVariants = cva(
  "relative overflow-hidden bg-[linear-gradient(var(--crc-tint),var(--crc-tint)),var(--card)] shadow-[inset_0_0_0_0.5px_var(--crc-edge)] transition-[box-shadow,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      role: {
        edit: "[--crc-tint:color-mix(in_srgb,var(--info)_15%,transparent)] dark:[--crc-tint:color-mix(in_srgb,var(--info)_22%,transparent)] [--crc-edge:color-mix(in_srgb,var(--info)_38%,transparent)] dark:[--crc-edge:color-mix(in_srgb,var(--info)_50%,transparent)]",
        conflict:
          "[--crc-tint:color-mix(in_srgb,var(--chart-1)_22%,transparent)] dark:[--crc-tint:color-mix(in_srgb,var(--warning)_22%,transparent)] [--crc-edge:color-mix(in_srgb,var(--chart-1)_56%,transparent)] dark:[--crc-edge:color-mix(in_srgb,var(--warning)_55%,transparent)]",
        kept: "[--crc-tint:color-mix(in_srgb,var(--success)_20%,transparent)] [--crc-edge:color-mix(in_srgb,var(--success)_44%,transparent)]",
        lost: "[--crc-tint:color-mix(in_srgb,var(--foreground)_7%,transparent)] dark:[--crc-tint:color-mix(in_srgb,var(--foreground)_11%,transparent)] [--crc-edge:transparent] forced-colors:border-[GrayText]",
        none: "[--crc-tint:color-mix(in_srgb,var(--foreground)_8%,transparent)] dark:[--crc-tint:color-mix(in_srgb,var(--foreground)_12%,transparent)] [--crc-edge:transparent] forced-colors:border-[GrayText]",
      },
      size: {
        bar: "h-2 w-8 rounded-[4px] @max-[440px]/crc:w-[22px] motion-safe:animate-[clip-reveal_520ms_cubic-bezier(0.22,1,0.36,1)_both]",
        lost: "h-2 w-3 rounded-[4px] motion-safe:animate-[clip-reveal_520ms_cubic-bezier(0.22,1,0.36,1)_both]",
        dot: "size-1 rounded-full",
        key: "h-1.5 w-3 rounded-[3px]",
      },
    },
    defaultVariants: {
      role: "edit",
      size: "bar",
    },
  },
);

const tipStateVariants = cva(
  "flex-none h-[18px] -me-[3px] rounded-[5px] px-1.5 text-[11px] leading-[18px] font-medium",
  {
    variants: {
      role: {
        edit: "bg-info-soft text-info",
        conflict: "bg-warning-soft text-warning",
        kept: "bg-success-soft text-success",
        lost: "bg-muted text-muted-foreground",
        none: "bg-muted text-muted-foreground",
      },
    },
  },
);

const dotVariants = cva(
  "size-1.5 flex-none rounded-full transition-colors duration-300 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      state: {
        clean: "bg-foreground/15",
        conflict: "bg-chart-1 dark:bg-warning",
        settled: "bg-success",
      },
    },
  },
);

const Radar = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="6.4" stroke="currentColor" strokeWidth="1.3" opacity="0.45" />
    <circle cx="8" cy="8" r="3.3" stroke="currentColor" strokeWidth="1.3" opacity="0.7" />
    <path d="M8 8 12.6 3.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    <circle cx="11.2" cy="10.6" r="1.3" fill="currentColor" />
  </svg>
);

const Check = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="m2.8 6.3 2.1 2.1 4.3-4.6"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const Legend = ({ place }: { place: "head" | "foot" }) => (
  <span
    data-slot="conflict-radar-legend"
    className={cn(
      "min-w-0 items-center gap-3 overflow-hidden text-[11px] leading-4 whitespace-nowrap text-muted-foreground",
      place === "head"
        ? "flex @max-[440px]/crc:hidden"
        : "hidden h-8 border-t-[0.5px] border-border px-4 @max-[440px]/crc:flex",
    )}
    data-place={place}
    aria-hidden="true"
  >
    {(
      [
        ["edit", "Changed"],
        ["conflict", "Conflict"],
        ["kept", "Kept"],
      ] as const
    ).map(([role, label]) => (
      <span key={role} className="inline-flex items-center gap-[5px]">
        <span className={barVariants({ role, size: "key" })} data-role={role} data-key="" />
        {label}
      </span>
    ))}
  </span>
);

const Avatar = ({ agent, breathing }: { agent?: RadarAgent; breathing?: boolean }) => {
  const [broken, setBroken] = useState(false);
  const logo = agent?.avatar && !broken;
  return (
    <span
      data-slot="conflict-radar-avatar"
      className={cn(
        "grid size-[18px] flex-none place-items-center overflow-hidden rounded-[5px] bg-muted text-[9px] font-medium tracking-[0.3px] text-muted-foreground data-[logo]:bg-card data-[logo]:shadow-xs [&>img]:size-full [&>img]:object-cover [&>svg]:block [&>svg]:size-[11px] [&>svg]:flex-none",
        breathing && "motion-safe:animate-[fade-half_1400ms_ease-in-out_infinite_alternate]",
      )}
      data-logo={logo ? "" : undefined}
      onErrorCapture={() => setBroken(true)}
    >
      {logo ? agent?.avatar : initials(agent?.name ?? "?")}
    </span>
  );
};

export function ConflictRadar({
  agents: agentList,
  files: fileList,
  title = "Parallel work",
  resolved: resolvedProp,
  onResolve,
  onMerge,
  className,
}: ConflictRadarProps) {
  const agents: RadarAgent[] = [];
  for (const a of agentList ?? [])
    if (a && !agents.some((x) => x.id === a.id))
      agents.push({ ...a, name: String(a.name ?? "").trim() || String(a.id) });
  const files: File[] = [];
  for (const f of fileList ?? []) {
    if (!f) continue;
    const edits = (f.edits ?? [])
      .filter((e) => e && agents.some((a) => a.id === e.agentId))
      .map((e) => ({ ...e, span: spanOf(e.lines) }));
    const same = files.find((x) => x.path === f.path);
    if (same) same.edits.push(...edits);
    else files.push({ path: String(f.path ?? ""), edits });
  }

  const [ownResolved, setOwnResolved] = useState<Record<string, string>>({});
  const resolved = resolvedProp ?? ownResolved;

  const [focus, setFocus] = useState<string | null>(null);
  const advance = useRef(0);
  useEffect(() => () => window.clearTimeout(advance.current), []);

  const rows = files.map((f) => {
    const conflict = conflictOf(f);
    const pick =
      conflict && conflict.agents.includes(resolved[f.path]) ? resolved[f.path] : undefined;
    return {
      file: f,
      conflict,
      pick,
      state: conflict ? (pick ? "settled" : "conflict") : "clean",
    } as const;
  });
  const open = rows.filter((r) => r.state === "conflict");
  const conflicts = rows.filter((r) => r.conflict);
  const shown =
    rows.find((r) => r.conflict && r.file.path === focus) ??
    open[0] ??
    conflicts[conflicts.length - 1];
  const agentOf = (id: string) => agents.find((a) => a.id === id);

  const running = agents.filter((a) => a.status !== "done").length;
  const branches = agents.filter((a) =>
    files.some((f) => f.edits.some((e) => e.agentId === a.id)),
  ).length;
  const ready = open.length === 0 && running === 0 && branches > 0;

  const pick = (path: string, agentId: string) => {
    if (resolvedProp === undefined) setOwnResolved((r) => ({ ...r, [path]: agentId }));
    onResolve?.(path, agentId);
    setFocus(path);
    window.clearTimeout(advance.current);
    advance.current = window.setTimeout(() => setFocus(null), 700);
  };

  const rowGridClass =
    "grid w-full items-center grid-cols-[minmax(var(--crc-file),1fr)_minmax(0,calc(var(--crc-n)*var(--crc-col)))] border-t-[0.5px] border-border transition-colors duration-[160ms] motion-reduce:transition-none";

  return (
    <div
      data-slot="conflict-radar"
      className={cn(
        "@container/crc relative box-border w-full max-w-[560px] font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased",
        className,
      )}
    >
      <div
        data-slot="conflict-radar-card"
        className="overflow-hidden rounded-lg border border-border/70 bg-card shadow-card [--crc-col:104px] [--crc-file:216px] @max-[440px]/crc:[--crc-col:44px] @max-[440px]/crc:[--crc-file:96px] forced-colors:border-[CanvasText]"
        style={{ "--crc-n": agents.length } as CSSProperties}
      >
        <header
          data-slot="conflict-radar-bar"
          className="flex h-[52px] min-w-0 items-center gap-2.5 border-b-[0.5px] border-border ps-4 pe-3"
        >
          <span
            data-slot="conflict-radar-icon"
            className="grid w-4 flex-none place-items-center text-info [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none"
          >
            <Radar />
          </span>
          <span className="min-w-0 flex-1 truncate font-medium text-foreground" title={title}>
            {title}
          </span>
          <button
            type="button"
            data-slot="conflict-radar-merge"
            className="h-6 flex-none cursor-pointer rounded-sm border-0 bg-card px-2 text-xs leading-4 font-medium whitespace-nowrap text-muted-foreground shadow-xs [-webkit-tap-highlight-color:transparent] transition-[background-color,color,box-shadow,opacity] duration-[240ms] disabled:cursor-default focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[ready]:bg-primary data-[ready]:text-primary-foreground data-[ready]:shadow-none data-[ready]:hover:opacity-90 [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:px-2.5 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]"
            data-ready={ready || undefined}
            disabled={!ready}
            onClick={onMerge}
          >
            <span
              className="block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
              key={ready ? "ready" : open.length ? `open${open.length}` : "wait"}
            >
              {open.length
                ? `${plural(open.length, "conflict")} to settle`
                : running
                  ? `Waiting for ${plural(running, "agent")}`
                  : branches
                    ? `Merge ${plural(branches, "branch", "branches")}`
                    : "Nothing to merge"}
            </span>
          </button>
        </header>

        <div
          data-slot="conflict-radar-grid"
          className="grid"
          role="table"
          aria-label="Files by agent"
        >
          <div
            data-slot="conflict-radar-row"
            className={cn(rowGridClass, "h-8 border-t-0")}
            data-head=""
            role="row"
          >
            <span
              className="flex h-full min-w-0 items-center gap-2.5 ps-4 pe-3"
              role="columnheader"
            >
              <span className="sr-only">File</span>
              <Legend place="head" />
            </span>
            <span className="relative grid h-full grid-cols-[repeat(var(--crc-n),minmax(0,1fr))] items-center">
              {agents.map((a, i) => {
                const working = a.status !== "done";
                const isLast = i === agents.length - 1;
                const touched = rows.filter((r) => r.file.edits.some((e) => e.agentId === a.id));
                const kpis = [
                  ["files", touched.length],
                  [
                    "conflicts",
                    touched.filter(
                      (r) => r.state === "conflict" && r.conflict!.agents.includes(a.id),
                    ).length,
                  ],
                  ["kept", touched.filter((r) => r.pick === a.id).length],
                ] as const;
                const word = {
                  files: ["File", "Files"],
                  conflicts: ["Conflict", "Conflicts"],
                  kept: ["Kept", "Kept"],
                } as const;
                return (
                  <span
                    key={a.id}
                    data-slot="conflict-radar-head"
                    className="@container/head group/head relative flex h-full min-w-0 cursor-default items-center justify-center gap-1.5 border-s-[0.5px] border-border px-3 hover:z-[4] @max-[440px]/crc:px-1"
                    role="columnheader"
                    data-status={working ? "running" : "done"}
                    data-last={isLast || undefined}
                  >
                    <Avatar agent={a} breathing={working} />
                    <span
                      className="min-w-0 truncate text-xs leading-4 text-muted-foreground @max-[72px]/head:hidden @max-[440px]/crc:hidden"
                      title={a.name}
                    >
                      {a.name}
                    </span>
                    <span className="sr-only">{working ? ", working" : ", done"}</span>
                    <span
                      data-slot="conflict-radar-kpi"
                      className={cn(
                        "pointer-events-none absolute top-[calc(100%-2px)] grid w-[232px] gap-0.5 rounded-lg border border-border/70 bg-popover px-3 pt-2.5 pb-3 text-start opacity-0 shadow-float transition-[opacity,transform,translate] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/head:opacity-100 group-hover/head:delay-[80ms] motion-reduce:transition-none forced-colors:border-[CanvasText]",
                        isLast
                          ? "end-1.5 -translate-y-[3px] group-hover/head:translate-y-0"
                          : "left-1/2 -translate-x-1/2 -translate-y-[3px] group-hover/head:translate-y-0",
                      )}
                      aria-hidden="true"
                    >
                      <span className="flex min-w-0 items-start gap-2 text-[13px] leading-5 whitespace-nowrap text-popover-foreground">
                        <Avatar agent={a} />
                        <b className="min-w-0 flex-1 font-medium whitespace-normal wrap-anywhere">
                          {a.name}
                        </b>
                        <span
                          className={cn(
                            "h-[18px] flex-none rounded-[5px] px-1.5 text-[11px] leading-[18px] font-medium",
                            working ? "bg-info-soft text-info" : "bg-muted text-muted-foreground",
                          )}
                        >
                          {working ? "Working" : "Done"}
                        </span>
                      </span>
                      {a.model && (
                        <span className="truncate ps-[26px] text-[11px] leading-4 text-muted-foreground">
                          {a.model}
                        </span>
                      )}
                      <span className="mt-2 flex gap-1.5">
                        {kpis.map(([key, value]) => (
                          <span
                            key={key}
                            className="flex h-6 flex-1 items-baseline justify-center gap-1 rounded-sm bg-muted/60 px-1.5 text-[11px] leading-6 whitespace-nowrap text-muted-foreground shadow-[inset_0_0_0_0.5px_var(--border)]"
                            data-kpi={key}
                            data-zero={value === 0 || undefined}
                          >
                            <b
                              className={cn(
                                "text-xs font-medium tabular-nums",
                                key === "conflicts" && value > 0
                                  ? "text-chart-1 dark:text-warning"
                                  : key === "kept" && value > 0
                                    ? "text-success"
                                    : "text-foreground",
                              )}
                            >
                              {num(value)}
                            </b>
                            {word[key][value === 1 ? 0 : 1]}
                          </span>
                        ))}
                      </span>
                    </span>
                  </span>
                );
              })}
            </span>
          </div>

          {rows.map(({ file, conflict, pick: kept, state }, r) => {
            const [dir, name] = split(file.path);
            const cols = conflict
              ? conflict.agents
                  .map((id) => agents.findIndex((a) => a.id === id))
                  .filter((i) => i >= 0)
              : [];
            const inner = (
              <>
                <span
                  className="relative flex h-full min-w-0 items-center gap-2.5 ps-4 pe-3"
                  role="cell"
                >
                  {conflict && (
                    <button
                      type="button"
                      className="absolute inset-0 z-2 cursor-pointer rounded-none border-0 bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      aria-label={`Inspect conflict in ${file.path}`}
                      aria-pressed={shown?.file.path === file.path}
                    />
                  )}
                  <span className={dotVariants({ state })} data-state={state} aria-hidden="true" />
                  <span className="sr-only">
                    {state === "conflict" ? "Conflict: " : state === "settled" ? "Settled: " : ""}
                  </span>
                  <span
                    className={cn(
                      "flex min-w-0 whitespace-nowrap",
                      state === "clean" ? "text-muted-foreground" : "text-foreground",
                    )}
                    title={file.path}
                  >
                    <span className="min-w-0 flex-[0_1000_auto] truncate text-muted-foreground @max-[440px]/crc:hidden">
                      {dir}
                    </span>
                    <span className="min-w-0 flex-[0_1_auto] truncate">{name}</span>
                  </span>
                </span>
                <span className="relative grid h-full grid-cols-[repeat(var(--crc-n),minmax(0,1fr))] items-center">
                  {cols.length > 1 && (
                    <span
                      key={conflict!.agents.join()}
                      data-slot="conflict-radar-link"
                      className={cn(
                        "absolute top-1/2 start-[calc((var(--a)+0.5)*100%/var(--crc-n))] -mt-[0.75px] h-[1.5px] w-[calc((var(--b)-var(--a))*100%/var(--crc-n))] overflow-hidden bg-chart-1/60 transition-opacity duration-300 after:absolute after:inset-0 after:bg-[linear-gradient(90deg,transparent_25%,var(--chart-1)_50%,transparent_75%)] after:bg-[length:200%_100%] after:content-[''] motion-safe:animate-[clip-reveal_560ms_cubic-bezier(0.22,1,0.36,1)_both] motion-safe:after:animate-[shimmer-sweep_1600ms_ease-in-out_infinite_alternate] motion-reduce:transition-none dark:bg-warning/55 dark:after:bg-[linear-gradient(90deg,transparent_25%,var(--warning)_50%,transparent_75%)]",
                        state === "settled" && "opacity-0",
                      )}
                      style={
                        { "--a": Math.min(...cols), "--b": Math.max(...cols) } as CSSProperties
                      }
                      aria-hidden="true"
                    />
                  )}
                  {agents.map((ag, i) => {
                    const isLast = i === agents.length - 1;
                    const e = file.edits.find((x) => x.agentId === ag.id);
                    const inConflict = conflict?.agents.includes(ag.id);
                    const role: BarRole = !e
                      ? "none"
                      : kept && inConflict
                        ? kept === ag.id
                          ? "kept"
                          : "lost"
                        : inConflict
                          ? "conflict"
                          : "edit";
                    const writing = e?.active && !kept;
                    const others =
                      inConflict && !kept
                        ? conflict!.agents
                            .filter((id) => id !== ag.id)
                            .map((id) => agentOf(id)?.name ?? id)
                        : [];
                    const barSize = role === "none" ? "dot" : role === "lost" ? "lost" : "bar";
                    return (
                      <span
                        key={ag.id}
                        data-slot="conflict-radar-cell"
                        className="group/cell relative z-[1] grid h-full place-items-center border-s-[0.5px] border-border hover:z-[3]"
                        role="cell"
                        data-last={isLast || undefined}
                      >
                        <span
                          data-slot="conflict-radar-bar-s"
                          className={cn(
                            barVariants({ role, size: barSize }),
                            writing &&
                              "after:absolute after:inset-0 after:bg-[linear-gradient(90deg,transparent,var(--card),transparent)] after:bg-[-60px_0] after:bg-[length:60px_100%] after:bg-no-repeat after:opacity-80 after:content-[''] motion-safe:after:animate-[shimmer-glint_1300ms_linear_infinite] dark:after:bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.22),transparent)]",
                          )}
                          data-role={role}
                          data-active={writing || undefined}
                        />
                        {e && (
                          <span
                            data-slot="conflict-radar-tip"
                            className={cn(
                              "pointer-events-none absolute bottom-[calc(50%+10px)] grid w-max max-w-[240px] gap-[3px] rounded-md border border-border/70 bg-popover px-2.5 pt-[7px] pb-2 text-start opacity-0 shadow-float transition-[opacity,transform,translate] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/cell:opacity-100 group-hover/cell:delay-[80ms] motion-reduce:transition-none forced-colors:border-[CanvasText]",
                              isLast
                                ? "end-2 translate-y-[3px] group-hover/cell:translate-y-0"
                                : "left-1/2 -translate-x-1/2 translate-y-[3px] group-hover/cell:translate-y-0",
                            )}
                            data-role={role}
                          >
                            <span className="flex items-center gap-2 text-xs leading-4 whitespace-nowrap text-popover-foreground">
                              <b className="min-w-0 truncate font-medium">{ag.name}</b>
                              <span className={tipStateVariants({ role })}>
                                {writing ? "Writing…" : LABEL[role as Exclude<typeof role, "none">]}
                              </span>
                            </span>
                            {(e.span || others.length > 0) && (
                              <span className="text-[11px] leading-4 text-muted-foreground wrap-anywhere">
                                {[
                                  e.span && linesOf(e.span).replace(/^l/, "L"),
                                  others.length > 0 && `overlaps ${others.join(", ")}`,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            )}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </span>
              </>
            );
            const isAlt = r % 2 === 1;
            return conflict ? (
              <div
                key={file.path}
                role="row"
                data-slot="conflict-radar-row"
                className={cn(
                  rowGridClass,
                  "h-9 cursor-pointer border-x-0 border-b-0 bg-transparent p-0 text-start [-webkit-tap-highlight-color:transparent] hover:bg-muted/60 data-[selected]:bg-muted/85",
                  isAlt && "bg-foreground/[0.014] dark:bg-foreground/[0.02]",
                  state === "conflict" &&
                    "data-[selected]:bg-warning-soft/70 dark:data-[selected]:bg-warning-soft/50",
                )}
                data-state={state}
                data-alt={isAlt || undefined}
                data-selected={shown?.file.path === file.path || undefined}
                onClick={() => setFocus(file.path)}
              >
                {inner}
              </div>
            ) : (
              <div
                key={file.path}
                role="row"
                data-slot="conflict-radar-row"
                className={cn(
                  rowGridClass,
                  "h-9",
                  isAlt && "bg-foreground/[0.014] dark:bg-foreground/[0.02]",
                )}
                data-state={state}
                data-alt={isAlt || undefined}
              >
                {inner}
              </div>
            );
          })}
          <Legend place="foot" />
        </div>

        <section
          data-slot="conflict-radar-pick"
          className="flex h-[164px] flex-col border-t-[0.5px] border-border @max-[440px]/crc:h-[238px]"
          aria-live="polite"
        >
          {shown?.conflict ? (
            <>
              <div
                data-slot="conflict-radar-phead"
                className="flex min-w-0 items-baseline gap-2 px-4 pt-3.5 pb-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
                key={shown.file.path}
              >
                <span className="flex-none font-medium text-foreground">
                  {shown.state === "settled" ? "Settled" : "Pick a way"}
                </span>
                <span
                  className="min-w-0 truncate text-xs leading-4 text-muted-foreground"
                  title={`${shown.file.path} · ${linesOf([shown.conflict.from, shown.conflict.to])}`}
                >
                  {split(shown.file.path)[1]} · {linesOf([shown.conflict.from, shown.conflict.to])}
                </span>
              </div>
              <div
                data-slot="conflict-radar-ways"
                className="grid min-h-0 flex-1 auto-cols-[minmax(120px,1fr)] grid-flow-col gap-2 overflow-auto px-3 pt-0.5 pb-3 [scrollbar-width:thin] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] @max-[440px]/crc:auto-cols-auto @max-[440px]/crc:grid-flow-row @max-[440px]/crc:grid-cols-1 @max-[440px]/crc:gap-1.5"
                key={`${shown.file.path}-ways`}
                role="radiogroup"
                aria-label={`Ways to settle ${shown.file.path}`}
              >
                {shown.conflict.agents.map((id) => {
                  const ag = agentOf(id);
                  const e = shown.file.edits.find((x) => x.agentId === id);
                  const kept = shown.pick === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={kept}
                      data-slot="conflict-radar-way"
                      className="flex h-[104px] min-w-0 cursor-pointer flex-col gap-2 rounded-md border-0 bg-muted/45 p-3 text-start shadow-xs [-webkit-tap-highlight-color:transparent] transition-[box-shadow,opacity,background-color] duration-200 hover:bg-muted/75 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-checked:cursor-default aria-checked:bg-card data-[lost]:opacity-50 data-[lost]:hover:opacity-80 @max-[440px]/crc:h-14 @max-[440px]/crc:flex-none @max-[440px]/crc:gap-0.5 @max-[440px]/crc:px-3 @max-[440px]/crc:py-2.5 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]"
                      data-lost={(shown.pick && !kept) || undefined}
                      onClick={() => pick(shown.file.path, id)}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Avatar agent={ag} />
                        <span
                          className="min-w-0 flex-1 truncate font-medium text-foreground"
                          title={ag?.name ?? id}
                        >
                          {ag?.name ?? id}
                        </span>
                        {kept && (
                          <span
                            data-slot="conflict-radar-kept"
                            className="-me-[3px] inline-flex h-[18px] flex-none items-center gap-[3px] rounded-[5px] bg-success-soft ps-1 pe-1.5 text-[11px] leading-[18px] font-medium text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[380ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText] [&_svg]:block [&_svg]:flex-none"
                          >
                            <Check /> Kept
                          </span>
                        )}
                      </span>
                      <span
                        className="line-clamp-3 text-xs leading-[18px] text-muted-foreground wrap-anywhere @max-[440px]/crc:ms-[26px] @max-[440px]/crc:block @max-[440px]/crc:line-clamp-1 @max-[440px]/crc:truncate @max-[440px]/crc:leading-4"
                        title={e?.summary}
                      >
                        {e?.summary ||
                          (e?.span ? `Changes ${linesOf(e.span)}` : "Changes this file")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div
              data-slot="conflict-radar-calm"
              className="grid h-full place-items-center text-xs text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              {running
                ? `Watching ${plural(running, "agent")} for overlaps`
                : branches > 1
                  ? "No overlaps – the branches merge cleanly"
                  : branches
                    ? "No overlaps – the branch merges cleanly"
                    : "No changes yet"}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
