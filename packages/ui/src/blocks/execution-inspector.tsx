"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ExecutionTree, type TreeAgent } from "../components/execution-tree";
import { cn } from "../lib/utils";

export type RunSpanKind = "agent" | "llm" | "tool";
export type RunSpanStatus = "queued" | "running" | "waiting" | "done" | "failed";

export type RunSpan = {
  id: string;
  name: string;

  kind: RunSpanKind;
  status: RunSpanStatus;

  start: number;
  end?: number;
  model?: string;

  detail?: string;

  icon?: ReactNode;

  task?: string;

  ask?: string;

  tool?: string;

  args?: unknown;
  result?: unknown;
  tokensIn?: number;
  tokensOut?: number;

  cost?: number;

  input?: string;
  output?: string;
  error?: string;
  children?: RunSpan[];
};

export type ExecutionInspectorProps = {
  run: RunSpan;

  supervisor?: RunSpan;
  now?: number;
  startedAt?: number;
  selected?: string | null;
  onSelectedChange?: (id: string | null) => void;

  call?: string | null;
  onCallChange?: (id: string | null) => void;
  formatCost?: (amount: number) => string;
  className?: string;
};

const walk = (s: RunSpan): RunSpan[] => [s, ...(s.children ?? []).flatMap(walk)];
const ownCalls = (s: RunSpan) =>
  (s.children ?? []).filter((c) => c.kind !== "agent").sort((a, b) => a.start - b.start);
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const dollars = (n: number) => (n === 0 ? "$0" : n < 0.01 ? `$${n.toFixed(3)}` : money.format(n));
const took = (ms: number) => {
  if (ms < 10_000) return `${(ms / 1000).toFixed(1)}s`;
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;

  if (s < 600) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  return `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, "0")}m`;
};
const count = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`
    : n >= 1000
      ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k`
      : String(n);

const gist = (v: unknown) =>
  v === undefined || v === null || v === ""
    ? undefined
    : typeof v === "string"
      ? v
      : JSON.stringify(v)
          .replace(/"([^"]+)":/g, "$1: ")
          .replace(/,/g, ", ");

const ROWS = 5;

export function ExecutionInspector({
  run,
  supervisor,
  now: nowProp,
  startedAt,
  selected,
  onSelectedChange,
  call,
  onCallChange,
  formatCost = dollars,
  className,
}: ExecutionInspectorProps) {
  const base = useRef(startedAt ?? Date.now() - (nowProp ?? 0));
  if (startedAt !== undefined) base.current = startedAt;
  const all = useMemo(
    () => [...walk(run), ...(supervisor ? walk(supervisor) : [])],
    [run, supervisor],
  );
  const live = all.some((s) => s.status === "running" || s.status === "waiting");
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined || !live) return;
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [nowProp, live]);
  const now = nowProp ?? tick - base.current;

  const endOf = (s: RunSpan) => s.end ?? (s.status === "queued" ? s.start : Math.max(now, s.start));

  const [innerSelected, setInnerSelected] = useState<string | null>(null);
  const pickedId = selected !== undefined ? selected : innerSelected;
  const picked = (pickedId && all.find((s) => s.id === pickedId && s.kind === "agent")) || run;
  const pick = (id: string | null) => {
    const next = id === run.id || id === pickedId ? null : id;
    setInnerSelected(next);
    onSelectedChange?.(next);
  };
  const [innerCall, setInnerCall] = useState<string | null>(null);
  const callId = call !== undefined ? call : innerCall;
  const pickCall = (id: string | null) => {
    setInnerCall(id);
    onCallChange?.(id);
  };
  const [more, setMore] = useState<string[]>([]);

  const trace = (a: RunSpan) => {
    const calls = ownCalls(a);
    if (!calls.length) return undefined;
    const from = a.start;
    const span = Math.max(1, endOf(a) - from);
    const open = more.includes(a.id);
    const rows = open || calls.length <= ROWS ? calls : calls.slice(0, ROWS - 1);
    return (
      <div
        data-slot="run-inspector-trace"
        className="mt-0.5 -mx-1.5 grid gap-px pt-1.5 shadow-[inset_0_0.5px_0_var(--border)]"
        role="list"
        aria-label={`Calls of ${a.name}`}
      >
        {rows.map((c) => {
          const left = ((c.start - from) / span) * 100;
          const width = Math.max(2.5, ((endOf(c) - c.start) / span) * 100);
          const shown = callId === c.id;
          const isFailed = c.status === "failed";
          const isRunning = c.status === "running";
          const isLlm = c.kind === "llm";
          return (
            <div key={c.id} data-slot="run-inspector-item" role="listitem" className="grid min-w-0">
              <button
                type="button"
                data-slot="run-inspector-row"
                className={cn(
                  "m-0 grid h-6 cursor-pointer grid-cols-[16px_minmax(0,1fr)_60px_46px] items-center gap-1.5 rounded-sm border-0 bg-transparent px-1.5 font-inherit text-[12px] leading-4 text-start text-muted-foreground transition-[background-color,color] duration-[140ms] ease-in-out hover:bg-muted hover:text-foreground aria-[expanded=true]:bg-info/[0.08] aria-[expanded=true]:text-foreground dark:aria-[expanded=true]:bg-info/[0.14] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:h-8 forced-colors:border forced-colors:border-transparent forced-colors:aria-[expanded=true]:border-[Highlight]",
                )}
                data-kind={c.kind}
                data-status={c.status}
                aria-expanded={shown}
                aria-controls={shown ? `${c.id}-detail` : undefined}
                aria-label={`${c.name}, ${isRunning ? "running" : took(endOf(c) - c.start)}${isFailed ? ", failed" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  pickCall(callId === c.id ? null : c.id);
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Escape" && shown) pickCall(null);
                }}
              >
                <span className="grid size-4 place-items-center [&>svg]:block [&>svg]:size-3 [&>svg]:flex-none">
                  {c.icon}
                </span>
                <span
                  className="overflow-hidden whitespace-nowrap text-ellipsis"
                  dir="auto"
                  title={c.name}
                >
                  {c.name}
                </span>
                <span
                  className="relative h-2 overflow-hidden rounded-[3px] bg-foreground/[0.04] dark:bg-foreground/[0.06] forced-colors:border forced-colors:border-[CanvasText]"
                  aria-hidden="true"
                >
                  <span
                    className={cn(
                      "absolute inset-y-0 rounded-[3px] transition-[left,width] duration-[400ms] ease-[var(--ui-ease)] motion-reduce:transition-none forced-colors:bg-[Highlight]",
                      isFailed
                        ? "bg-destructive/15 shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--destructive)_42%,transparent)] dark:bg-destructive/20 dark:shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--destructive)_50%,transparent)]"
                        : isLlm
                          ? "bg-[color-mix(in_srgb,var(--chart-5)_14%,transparent)] shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--chart-5)_38%,transparent)] dark:bg-[color-mix(in_srgb,var(--chart-5)_22%,transparent)] dark:shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--chart-5)_50%,transparent)]"
                          : "bg-[color-mix(in_srgb,var(--ui-cyan)_12%,transparent)] shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--ui-cyan)_34%,transparent)] dark:bg-[color-mix(in_srgb,var(--ui-cyan)_20%,transparent)] dark:shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--ui-cyan)_48%,transparent)]",
                      isRunning &&
                        "[background-image:linear-gradient(90deg,transparent,rgba(255,255,255,0.7),transparent)] [background-size:40px_100%] [background-position:-40px_0] bg-no-repeat motion-safe:animate-[shimmer-glint_1.3s_linear_infinite] after:content-[''] after:absolute after:inset-y-0 after:right-0 after:w-1.5 after:rounded-[3px]",
                      isRunning &&
                        (isLlm
                          ? "after:[background:linear-gradient(90deg,transparent,color-mix(in_srgb,var(--chart-5)_38%,transparent))] dark:after:[background:linear-gradient(90deg,transparent,color-mix(in_srgb,var(--chart-5)_50%,transparent))]"
                          : "after:[background:linear-gradient(90deg,transparent,color-mix(in_srgb,var(--ui-cyan)_34%,transparent))] dark:after:[background:linear-gradient(90deg,transparent,color-mix(in_srgb,var(--ui-cyan)_48%,transparent))]"),
                    )}
                    style={
                      {
                        left: `${Math.min(left, 100 - width)}%`,
                        width: `${width}%`,
                      } as CSSProperties
                    }
                  />
                </span>
                <span
                  className={cn(
                    "tabular-nums text-end whitespace-nowrap",
                    isFailed ? "text-destructive" : "text-muted-foreground",
                  )}
                >
                  {isRunning ? "…" : took(endOf(c) - c.start)}
                </span>
              </button>
              {shown && (
                <div
                  id={`${c.id}-detail`}
                  data-slot="run-inspector-detail"
                  className="mt-0.5 mb-1.5 grid gap-0.5 rounded-[7px] bg-muted px-2.5 pt-2 pb-[9px] text-[12px] leading-[17px] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[260ms] motion-safe:ease-[var(--ui-ease)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                  data-status={c.status}
                >
                  <p className="m-0 flex min-w-0 items-baseline gap-2">
                    <span className="min-w-0 overflow-hidden font-mono text-[11px] whitespace-nowrap text-ellipsis text-muted-foreground">
                      {c.kind === "tool" ? (c.tool ?? c.detail ?? "Tool") : (c.model ?? "Model")}
                    </span>
                    <span
                      data-state=""
                      className={cn(
                        "ms-auto flex-none text-[11px]",
                        isFailed ? "font-medium text-destructive" : "text-muted-foreground",
                      )}
                    >
                      {isFailed
                        ? "Failed"
                        : isRunning
                          ? "Running…"
                          : c.status === "done"
                            ? "Done"
                            : "Queued"}
                    </span>
                  </p>
                  {c.error ? (
                    <p className="m-0 wrap-anywhere text-destructive" dir="auto">
                      {c.error}
                    </p>
                  ) : (
                    <p className="m-0 line-clamp-3 wrap-anywhere text-foreground" dir="auto">
                      {gist(c.result ?? c.output) ?? (isRunning ? "Still running…" : "No output")}
                    </p>
                  )}
                  {gist(c.args ?? c.input) && (
                    <p
                      className="m-0 overflow-hidden font-mono text-[11px] whitespace-nowrap text-ellipsis text-muted-foreground"
                      dir="auto"
                    >
                      <span className="font-sans text-muted-foreground/60">
                        {c.kind === "tool" ? "Called with" : "Prompt"}
                      </span>{" "}
                      {gist(c.args ?? c.input)}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {calls.length > ROWS && (
          <button
            type="button"
            data-slot="run-inspector-more"
            className="m-0 ms-0.5 h-[22px] justify-self-start cursor-pointer rounded-[5px] border-0 bg-transparent px-1 font-inherit text-[11.5px] text-muted-foreground transition-colors duration-[140ms] hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:h-8"
            onClick={(e) => {
              e.stopPropagation();
              setMore((m) => (open ? m.filter((x) => x !== a.id) : [...m, a.id]));
            }}
            onKeyDown={(e) => e.stopPropagation()}
          >
            {open ? "Show less" : `+${calls.length - ROWS + 1} more`}
          </button>
        )}
      </div>
    );
  };

  const toTree = (s: RunSpan): TreeAgent => {
    const own = ownCalls(s);
    return {
      id: s.id,
      name: s.name,
      task: s.task ?? s.input ?? "",
      model: s.model,
      avatar: s.icon,
      status: s.status,
      cost: (s.cost ?? 0) + own.reduce((sum, c) => sum + (c.cost ?? 0), 0) || undefined,
      ask: s.ask,
      error: s.error,
      started: base.current + s.start,
      ended: s.end !== undefined ? base.current + s.end : undefined,
      extra: trace(s),
      children: (s.children ?? []).filter((c) => c.kind === "agent").map(toTree),
    };
  };

  const part = walk(picked);
  const calls = part.filter((s) => s.kind !== "agent");
  const facts: [string, string, boolean?][] = [
    ["Duration", took(endOf(picked) - picked.start)],
    ["Cost", formatCost(part.reduce((sum, s) => sum + (s.cost ?? 0), 0))],
    ["Tokens", count(part.reduce((sum, s) => sum + (s.tokensIn ?? 0) + (s.tokensOut ?? 0), 0))],
    ["Model calls", String(calls.filter((c) => c.kind === "llm").length)],
    ["Tool calls", String(calls.filter((c) => c.kind === "tool").length)],
    [
      "Errors",
      String(part.filter((s) => s.status === "failed").length),
      part.some((s) => s.status === "failed"),
    ],
  ];

  return (
    <section
      data-slot="run-inspector"
      className={cn(
        "@container box-border w-full min-w-0 font-sans text-[13px] leading-5 text-foreground antialiased [--ui-rinc-details-w:680px] [&_[data-slot=agent-tree]]:[--ui-agtc-card-w:292px] [&_[data-slot=agent-tree-bar]]:mx-auto [&_[data-slot=agent-tree-bar]]:w-[min(100%,var(--ui-rinc-details-w))]",
        className,
      )}
      aria-label={`Run: ${run.task ?? run.name}`}
    >
      <ExecutionTree
        root={toTree(run)}
        beside={supervisor ? toTree(supervisor) : undefined}
        now={base.current + now}
        selected={picked.id === run.id ? null : picked.id}
        onSelect={(a) => pick(a.id)}
        formatCost={formatCost}
        title={run.task ?? "Agents"}
        top={
          <section
            data-slot="run-inspector-card"
            className="mx-auto grid w-[min(100%,var(--ui-rinc-details-w))] min-w-0 rounded-lg bg-card shadow-card ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText]"
            aria-label={picked.id === run.id ? "Whole run" : picked.name}
          >
            <div data-slot="run-inspector-card-head" className="px-5 py-3">
              <dl
                data-slot="run-inspector-facts"
                className="m-0 grid grid-cols-3 gap-x-7 gap-y-3 @[721px]:grid-cols-6"
              >
                {facts.map(([k, v, bad]) => (
                  <div key={k}>
                    <dt className="text-[11px] leading-4 text-muted-foreground">{k}</dt>
                    <dd
                      className={cn(
                        "m-0 text-[13px] font-medium leading-[18px] tabular-nums",
                        bad ? "text-destructive" : "text-foreground",
                      )}
                      data-bad={bad ? "" : undefined}
                    >
                      {v}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        }
      />
    </section>
  );
}
