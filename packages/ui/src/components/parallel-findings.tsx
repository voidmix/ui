"use client";

import { timestamp as ms } from "../internal/duration";
import { letters } from "../internal/text";
import { cva } from "class-variance-authority";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { SparkOutlineIcon as Spark } from "../internal/inline-icons";

export type FindingSeverity = "critical" | "warning" | "note";

export type FindingAgent = {
  id: string;
  name: string;
  model?: string;
  avatar?: ReactNode;
  step?: string;
  done: number;
  total: number;
  status?: "running" | "done" | "failed";
};

export type Finding = {
  id: string;
  agentId: string;
  title: string;
  severity: FindingSeverity;
  location?: string;
  at: number | Date;
};

export type ParallelFindingsProps = {
  agents: FindingAgent[];
  findings: Finding[];
  title?: string;
  rows?: number;
  now?: number;
  onOpen?: (finding: Finding) => void;
  className?: string;
};

const ago = (t: number, now: number) => {
  if (!Number.isFinite(t) || !Number.isFinite(now)) return "";
  const s = Math.max(0, Math.round((now - t) / 1000));
  return s < 5
    ? "now"
    : s < 60
      ? `${s}s`
      : s < 3600
        ? `${Math.floor(s / 60)}m`
        : s < 86400
          ? `${Math.floor(s / 3600)}h`
          : `${Math.floor(s / 86400)}d`;
};

const initials = (name: string) => {
  const all = name.trim().split(/\s+/).filter(Boolean);
  const words = all.filter((w) => /^[\p{L}\p{N}]/u.test(w));
  if (!words.length) return all.length ? letters(all[0])[0] : "";
  return (words.length > 1 ? [words[0], words[words.length - 1]] : words)
    .map((w) => letters(w)[0])
    .join("")
    .toUpperCase();
};

const whole = (n: unknown) =>
  typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
const num = new Intl.NumberFormat("en");

const many = (n: number) => (n > 999 ? "999+" : num.format(n));
const toSeverity = (s: unknown): FindingSeverity =>
  s === "critical" || s === "warning" ? s : "note";
const LABEL: Record<FindingSeverity, string> = {
  critical: "Critical",
  warning: "Warning",
  note: "Note",
};
type Agent = FindingAgent & { key: string };
type Item = Omit<Finding, "at"> & { key: string; at: number; src: Finding };

const keyed = <T extends { id: string }>(list: unknown) => {
  const seen = new Map<string, number>();
  return (Array.isArray(list) ? list : [])
    .filter((x): x is T => !!x && typeof x === "object")
    .map((x) => {
      const id = String(x.id ?? "");
      const n = seen.get(id) ?? 0;
      seen.set(id, n + 1);
      return { x, id, key: n ? `${id}#${n}` : id };
    });
};
const ROW = 40;

const SEVERITY_TEXT: Record<FindingSeverity, string> = {
  critical: "text-destructive",
  warning: "text-warning",
  note: "text-info",
};

const progressFillVariants = cva(
  "absolute inset-y-0 start-0 overflow-hidden rounded-[3px] transition-[width,background-color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:bg-[Highlight]",
  {
    variants: {
      status: {
        done: "bg-foreground/8 shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--foreground)_14%,transparent)] dark:bg-foreground/10",
        running:
          "bg-info/15 shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--info)_45%,transparent)] before:absolute before:inset-0 before:bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--card)_70%,transparent),transparent)] before:content-[''] motion-safe:before:animate-[skeleton-sweep_1500ms_linear_infinite] motion-reduce:before:hidden dark:before:bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.16),transparent)] after:absolute after:inset-y-0 after:end-0 after:w-[18px] after:bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--info)_45%,transparent))] after:content-[''] [&:dir(rtl)]:after:bg-[linear-gradient(270deg,transparent,color-mix(in_srgb,var(--info)_45%,transparent))] motion-safe:after:animate-[fade-half_1100ms_ease-in-out_infinite_alternate] motion-reduce:after:hidden",
        failed:
          "bg-destructive/15 shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--destructive)_45%,transparent)]",
      },
    },
    defaultVariants: {
      status: "done",
    },
  },
);

const Mark = ({ severity, muted }: { severity: FindingSeverity; muted?: boolean }) => {
  const on =
    severity === "critical"
      ? [1, 1, 1, 0.6]
      : severity === "warning"
        ? [1, 0.6, 0.6, 0.3]
        : [0.6, 0.3, 0.3, 0.3];
  return (
    <svg
      className={cn("block flex-none", muted ? "text-muted-foreground" : SEVERITY_TEXT[severity])}
      data-severity={severity}
      width="10"
      height="10"
      viewBox="0 0 10 10"
      aria-hidden="true"
    >
      {[
        [0, 0],
        [5.5, 0],
        [0, 5.5],
        [5.5, 5.5],
      ].map(([x, y], i) => (
        <rect
          key={i}
          x={x}
          y={y}
          width="4.5"
          height="4.5"
          rx="1"
          fill="currentColor"
          opacity={on[i]}
        />
      ))}
    </svg>
  );
};

function Step({ text }: { text?: string }) {
  return (
    <span
      className="truncate text-xs leading-4 text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none"
      key={text}
      dir="auto"
      title={text}
    >
      {text}
    </span>
  );
}

function Face({ avatar, name }: { avatar?: ReactNode; name: string }) {
  const [broken, setBroken] = useState(false);
  const logo = avatar != null && avatar !== false && !broken;
  return (
    <span
      data-slot="agent-findings-avatar"
      className={cn(
        "grid size-6 place-items-center overflow-hidden rounded-sm text-[10px] font-medium tracking-[0.3px] [&>img]:block [&>img]:size-full [&>img]:object-cover [&>svg]:block [&>svg]:size-3.5 [&>svg]:flex-none",
        logo
          ? "border border-border/60 bg-card text-foreground shadow-xs"
          : "bg-muted text-muted-foreground",
      )}
      data-logo={logo ? "" : undefined}
      onErrorCapture={() => setBroken(true)}
    >
      {logo ? avatar : initials(name)}
    </span>
  );
}

export function ParallelFindings({
  agents,
  findings,
  title = "Verification",
  rows = 4,
  now: nowProp,
  onOpen,
  className,
}: ParallelFindingsProps) {
  const [tick, setTick] = useState(() => Date.now());
  const [only, setOnly] = useState<string | null>(null);
  useEffect(() => {
    if (nowProp !== undefined) return;
    const id = window.setInterval(() => setTick(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, [nowProp]);
  const now = nowProp ?? tick;

  const rowsN =
    typeof rows === "number" && Number.isFinite(rows) && rows >= 1 ? Math.floor(rows) : 4;

  const list: Agent[] = keyed<FindingAgent>(agents).map(({ x, id, key }) => {
    const total = whole(x.total);
    const status =
      x.status === "running" || x.status === "done" || x.status === "failed" ? x.status : undefined;
    return {
      ...x,
      id,
      key,
      name: String(x.name ?? "").trim() || id || "Agent",
      total,
      done: Math.min(whole(x.done), total),
      status,
    };
  });
  const items: Item[] = keyed<Finding>(findings).map(({ x, id, key }) => ({
    ...x,
    id,
    key,
    src: x,
    agentId: String(x.agentId ?? ""),
    title: String(x.title ?? ""),
    severity: toSeverity(x.severity),
    at: ms(x.at),
  }));

  const done = list.reduce((n, a) => n + a.done, 0);
  const total = list.reduce((n, a) => n + a.total, 0);
  const count = (severity: FindingSeverity, agentId?: string) =>
    items.filter((f) => f.severity === severity && (!agentId || f.agentId === agentId)).length;
  const crit = count("critical");
  const warn = count("warning");

  const countW = Math.max(
    0,
    ...list.map((a) => `${num.format(a.done)}/${num.format(a.total)}`.length),
  );
  const foundW = Math.max(
    1,
    ...list.map((a) =>
      Math.max(many(count("critical", a.id)).length, many(count("warning", a.id)).length),
    ),
  );

  const agentOf = (id: string) => list.find((a) => a.id === id);

  const filtered = only ? agentOf(only) : undefined;
  const pick = filtered ? only : null;

  const when = (f: Item) => (Number.isFinite(f.at) ? f.at : -Infinity);
  const feed = items
    .filter((f) => !pick || f.agentId === pick)
    .sort((a, b) => (when(a) === when(b) ? 0 : when(b) > when(a) ? 1 : -1))
    .slice(0, rowsN + 1);

  return (
    <div
      data-slot="agent-findings"
      className={cn(
        "@container relative box-border w-full max-w-[640px] font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased",
        className,
      )}
      style={
        {
          "--count-w": `${countW}ch`,
          "--found-w": `calc(38px + ${foundW * 2}ch)`,
        } as CSSProperties
      }
    >
      <div
        data-slot="agent-findings-card"
        className="overflow-hidden rounded-[10px] bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)]"
      >
        <header
          data-slot="agent-findings-bar"
          className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-border/70 px-4 py-3.5"
        >
          <span className="grid w-4 flex-none place-items-center text-info">
            <Spark />
          </span>
          <span
            className="max-w-[calc(100%-1.625rem)] min-w-0 wrap-anywhere font-medium text-foreground"
            title={title}
          >
            {title}
          </span>
          <span className="max-w-full min-w-0 flex-auto wrap-anywhere text-xs leading-4 tabular-nums text-muted-foreground @max-[480px]:hidden">
            {total > 0 &&
              `${num.format(done)} of ${num.format(total)} ${total === 1 ? "check" : "checks"}`}
          </span>
          <span
            className="ms-auto flex max-w-full flex-wrap gap-x-3 gap-y-1 text-xs leading-4"
            aria-label={`${num.format(crit)} critical, ${num.format(warn)} ${warn === 1 ? "warning" : "warnings"}`}
          >
            <span
              data-severity="critical"
              data-zero={crit === 0 || undefined}
              className={cn(
                "inline-flex items-center gap-1.5 transition-colors duration-300 before:size-1.5 before:rounded-full before:bg-current before:content-[''] motion-reduce:transition-none forced-colors:before:bg-[CanvasText]",
                crit === 0 ? "text-muted-foreground" : "text-destructive",
              )}
            >
              <b
                key={crit}
                className="inline-block font-medium tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none"
              >
                {num.format(crit)}
              </b>{" "}
              critical
            </span>
            <span
              data-severity="warning"
              data-zero={warn === 0 || undefined}
              className={cn(
                "inline-flex items-center gap-1.5 transition-colors duration-300 before:size-1.5 before:rounded-full before:bg-current before:content-[''] motion-reduce:transition-none forced-colors:before:bg-[CanvasText]",
                warn === 0 ? "text-muted-foreground" : "text-warning",
              )}
            >
              <b
                key={warn}
                className="inline-block font-medium tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none"
              >
                {num.format(warn)}
              </b>{" "}
              {warn === 1 ? "warning" : "warnings"}
            </span>
          </span>
        </header>

        <ul
          data-slot="agent-findings-agents"
          className="m-0 list-none px-1.5 pt-1.5 pb-0.5"
          aria-label="Agents"
        >
          {list.length === 0 && (
            <li className="grid h-12 place-items-center text-xs text-muted-foreground">
              No agents yet
            </li>
          )}
          {list.map((a) => {
            const status = a.status ?? (a.done >= a.total ? "done" : "running");
            const pct = a.total ? Math.min(100, (a.done / a.total) * 100) : 0;
            const c = count("critical", a.id);
            const w = count("warning", a.id);
            const selected = pick === a.id;
            const step =
              status === "done" ? "All checks done" : status === "failed" ? "Stopped" : a.step;
            return (
              <li key={a.key}>
                <button
                  type="button"
                  data-slot="agent-findings-agent"
                  className={cn(
                    "m-0 grid h-12 w-full cursor-pointer items-center gap-3 rounded-md border-0 bg-transparent px-2.5 text-start font-[inherit] text-[inherit] transition-[background-color,opacity] duration-200 hover:bg-foreground/[0.03] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:bg-foreground/[0.05] dark:hover:bg-foreground/[0.04] dark:aria-pressed:bg-foreground/[0.07] data-[dim]:opacity-50 data-[dim]:hover:opacity-80 motion-reduce:transition-none [@media(pointer:coarse)]:min-h-[52px] forced-colors:focus-visible:outline-[Highlight] [-webkit-tap-highlight-color:transparent]",
                    "grid-cols-[24px_minmax(0,1fr)_128px_max(40px,var(--count-w))_max(60px,var(--found-w))] @max-[480px]:grid-cols-[24px_minmax(0,1fr)_64px_max(52px,var(--found-w))] @max-[480px]:gap-2.5",
                  )}
                  data-status={status}
                  aria-pressed={selected}
                  data-dim={pick && !selected ? "" : undefined}
                  title={a.model ? `${a.name} · ${a.model}` : a.name}
                  onClick={() => setOnly(selected ? null : a.id)}
                >
                  <Face avatar={a.avatar} name={a.name} />
                  <span className="grid min-w-0">
                    <span
                      className="truncate leading-[18px] font-medium text-foreground"
                      dir="auto"
                    >
                      {a.name}
                    </span>
                    <Step text={step} />
                  </span>
                  <span
                    className="relative h-1.5 overflow-hidden rounded-[3px] bg-foreground/[0.06] dark:bg-foreground/[0.08] forced-colors:border forced-colors:border-[CanvasText]"
                    aria-hidden="true"
                  >
                    <span
                      className={progressFillVariants({ status })}
                      style={{ width: `${pct}%` }}
                    />
                  </span>
                  <span className="text-end text-xs leading-4 tabular-nums text-muted-foreground @max-[480px]:hidden">
                    {num.format(a.done)}/{num.format(a.total)}
                  </span>
                  <span
                    className="flex justify-end gap-2.5 text-xs leading-4"
                    aria-label={`${num.format(c)} critical, ${num.format(w)} ${w === 1 ? "warning" : "warnings"}`}
                  >
                    <span
                      data-severity="critical"
                      data-zero={c === 0 || undefined}
                      className={cn(
                        "inline-flex min-w-[22px] items-center gap-1",
                        c === 0 && "opacity-30",
                      )}
                    >
                      <Mark severity="critical" muted={c === 0} />
                      <b
                        key={c}
                        className={cn(
                          "inline-block font-medium tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none",
                          c === 0 ? "text-muted-foreground" : "text-destructive",
                        )}
                      >
                        {many(c)}
                      </b>
                    </span>
                    <span
                      data-severity="warning"
                      data-zero={w === 0 || undefined}
                      className={cn(
                        "inline-flex min-w-[22px] items-center gap-1",
                        w === 0 && "opacity-30",
                      )}
                    >
                      <Mark severity="warning" muted={w === 0} />
                      <b
                        key={w}
                        className={cn(
                          "inline-block font-medium tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none",
                          w === 0 ? "text-muted-foreground" : "text-warning",
                        )}
                      >
                        {many(w)}
                      </b>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div
          data-slot="agent-findings-feed-head"
          className="mt-1 flex h-10 items-center gap-2 border-t border-border/70 px-4"
        >
          <span className="text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground">
            Latest findings
          </span>
          {filtered && (
            <button
              type="button"
              data-slot="agent-findings-chip"
              className="m-0 inline-flex h-5 max-w-[60%] cursor-pointer items-center gap-1 rounded-sm border-0 bg-muted ps-2 pe-1.5 font-[inherit] text-xs leading-4 font-medium text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none [@media(pointer:coarse)]:h-7 forced-colors:border forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent] [&_svg]:block [&_svg]:flex-none [&_svg]:text-muted-foreground"
              onClick={() => setOnly(null)}
              aria-label={`Show all agents (now only ${filtered.name})`}
              title={filtered.name}
            >
              <span className="min-w-0 truncate">{filtered.name}</span>
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <path
                  d="M2.5 2.5l5 5M7.5 2.5l-5 5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          )}
        </div>

        <ol
          data-slot="agent-findings-feed"
          className="relative mx-1.5 my-0 list-none overflow-hidden p-0 pb-2"
          style={{ height: `${rowsN * ROW + 8}px` }}
          aria-live="polite"
        >
          {feed.length === 0 && (
            <li className="grid h-10 place-items-center text-xs text-muted-foreground">
              Nothing found yet
            </li>
          )}
          {feed.map((f, i) => {
            const who = agentOf(f.agentId)?.name;
            const where = f.location ? String(f.location) : "";
            return (
              <li
                key={f.key}
                data-slot="agent-findings-slot"
                className="absolute inset-x-0 top-0 h-10 transition-[transform,opacity] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[out]:pointer-events-none data-[out]:opacity-0 motion-reduce:transition-none"
                style={{ transform: `translateY(${i * ROW}px)` }}
                data-out={i >= rowsN || undefined}
                aria-hidden={i >= rowsN || undefined}
              >
                <button
                  type="button"
                  data-slot="agent-findings-item"
                  className="m-0 block size-full cursor-pointer rounded-md border-0 bg-transparent p-0 text-start font-[inherit] text-[inherit] transition-colors duration-150 hover:bg-foreground/[0.03] dark:hover:bg-foreground/[0.04] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none forced-colors:focus-visible:outline-[Highlight] [-webkit-tap-highlight-color:transparent]"
                  tabIndex={i >= rowsN ? -1 : 0}
                  onClick={() => onOpen?.(f.src)}
                >
                  <span className="flex h-full min-w-0 items-center gap-2.5 px-2.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:blur-in-2 motion-safe:duration-[560ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:animate-none">
                    <Mark severity={f.severity} />
                    <span className="sr-only">{LABEL[f.severity]}: </span>
                    <span
                      className="min-w-0 flex-[0_1_auto] truncate text-foreground @max-[480px]:flex-1"
                      dir="auto"
                      title={f.title}
                    >
                      {f.title}
                    </span>
                    <span
                      className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-xs leading-4 whitespace-nowrap text-muted-foreground @max-[480px]:hidden"
                      title={[who, where].filter(Boolean).join(" · ") || undefined}
                    >
                      {who && <span className="min-w-0 flex-[0_1_auto] truncate">{who}</span>}
                      {who && where && <span className="text-muted-foreground">·</span>}
                      {where && (
                        <code className="min-w-0 flex-[0_1_auto] truncate font-mono text-[11.5px]">
                          {where}
                        </code>
                      )}
                    </span>
                    <span className="min-w-7 flex-none text-end text-xs leading-4 tabular-nums text-muted-foreground">
                      {ago(f.at, now)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
