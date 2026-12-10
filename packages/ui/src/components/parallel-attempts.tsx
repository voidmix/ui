"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "../lib/utils";

export type AttemptStatus = "running" | "done" | "failed";

export type Attempt = {
  id: string;
  name: string;
  approach: string;
  model?: string;
  icon?: ReactNode;
  status: AttemptStatus;
  progress?: number;
  step?: string;
  score?: number;
  note?: string;
  took?: number;
  cost?: number;
};

export type ParallelAttemptsProps = {
  attempts: Attempt[];
  task?: string;
  picked?: string | null;
  onPick?: (attempt: Attempt) => void;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

const SEC = 1000;
const dollars = (n: number): string => {
  if (n < 0) return `-${dollars(-n)}`;
  return n === 0
    ? "$0"
    : n < 0.001
      ? "<$0.001"
      : n < 0.01
        ? `$${n.toFixed(3)}`
        : n < 100
          ? `$${n.toFixed(2)}`
          : `$${Math.round(n).toLocaleString("en-US")}`;
};
const pad = (n: number) => String(n).padStart(2, "0");
const took = (ms: number) => {
  if (ms < SEC) return `${Math.max(0, Math.round(ms))}ms`;
  if (ms < 10 * SEC) return `${(ms / SEC).toFixed(1)}s`;
  const s = Math.round(ms / SEC);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${pad(s % 60)}s`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ${pad(m % 60)}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
};

const num = (n?: number) => (n !== undefined && Number.isFinite(n) ? n : undefined);
const count = new Intl.NumberFormat("en");

const initial = (name: string) => (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "").toUpperCase();
const STATUS: Record<AttemptStatus, string> = {
  running: "Running",
  done: "Done",
  failed: "Failed",
};

const RaceMark = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <rect x="1.5" y="2.5" width="9" height="2.4" rx="1.2" fill="currentColor" />
    <rect x="1.5" y="6.8" width="12" height="2.4" rx="1.2" fill="currentColor" opacity="0.55" />
    <rect x="1.5" y="11.1" width="6" height="2.4" rx="1.2" fill="currentColor" opacity="0.3" />
  </svg>
);

const Tick = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M5 14L8.5 17.5L19 6.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.4"
    />
  </svg>
);

export function ParallelAttempts({
  attempts,
  task,
  picked: pickedProp,
  onPick,
  formatCost = dollars,
  title,
  className,
}: ParallelAttemptsProps) {
  const [own, setOwn] = useState<string | null>(null);
  const label = useId();

  const finished = attempts.filter((a) => a.status !== "running");
  const done = attempts.filter((a) => a.status === "done");
  const best = done.reduce<Attempt | undefined>(
    (b, a) => (b === undefined || (num(a.score) ?? 0) > (num(b.score) ?? 0) ? a : b),
    undefined,
  );
  const settled = finished.length === attempts.length && attempts.length > 0;

  const picked =
    pickedProp !== undefined ? pickedProp : (own ?? (settled ? (best?.id ?? null) : null));
  const cost = attempts.reduce((sum, a) => sum + (num(a.cost) ?? 0), 0);
  const pick = (a: Attempt) => {
    setOwn(a.id);
    onPick?.(a);
  };

  return (
    <div
      data-slot="parallel-attempts"
      className={cn(
        "@container relative box-border w-full min-w-0 font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased",
        className,
      )}
    >
      <header
        data-slot="parallel-attempts-bar"
        className="mb-4 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
      >
        <span className="grid w-4 flex-none place-items-center text-info">
          <RaceMark />
        </span>
        <span
          id={label}
          dir="auto"
          title={title}
          className="min-w-0 flex-[0_1_auto] truncate font-medium text-foreground"
        >
          {title ?? `Best of ${count.format(attempts.length)}`}
        </span>
        {task && (
          <span className="min-w-0 truncate text-muted-foreground" dir="auto" title={task}>
            {task}
          </span>
        )}
        <span className="ms-auto flex items-center gap-3.5 text-xs leading-4 whitespace-nowrap tabular-nums text-muted-foreground @max-[560px]:ms-0 @max-[560px]:basis-full @max-[560px]:justify-between [&_b]:font-medium [&_b]:text-foreground">
          <span>
            <b>{count.format(finished.length)}</b> of {count.format(attempts.length)} done
          </span>
          <span>
            <b>{formatCost(cost)}</b>
          </span>
        </span>
      </header>

      <div
        data-slot="parallel-attempts-panel"
        className="grid gap-2"
        role="radiogroup"
        aria-labelledby={label}
      >
        {attempts.map((a, i) => {
          const isBest = settled && a.id === best?.id;
          const isPicked = a.id === picked;
          const isQuiet = Boolean(settled && picked && !isPicked);
          const line =
            a.status === "running" ? (a.step ?? "Working…") : (a.note ?? STATUS[a.status]);
          const progress =
            a.status === "done" ? 1 : Math.max(0.03, Math.min(1, num(a.progress) ?? 0));
          const score = num(a.score);
          const meta = [
            num(a.took) !== undefined ? took(a.took!) : undefined,
            num(a.cost) !== undefined ? formatCost(a.cost!) : undefined,
          ]
            .filter(Boolean)
            .join(" · ");
          const hideMeta = a.status === "done" && (isPicked || settled);

          return (
            <div
              key={a.id}
              data-slot="parallel-attempts-row"
              data-status={a.status}
              data-best={isBest ? "" : undefined}
              data-picked={isPicked ? "" : undefined}
              data-quiet={isQuiet ? "" : undefined}
              style={{ animationDelay: `${Math.min(i, 12) * 70}ms` }}
              className={cn(
                "group/row relative grid grid-cols-[28px_minmax(0,1fr)_minmax(120px,36%)_minmax(96px,auto)] items-center gap-x-3.5 rounded-lg border py-3 pe-4 ps-3 shadow-xs transition-[opacity,background-color,border-color,box-shadow] duration-300 ease-out motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-400 motion-safe:fill-mode-both motion-reduce:transition-none @max-[560px]:grid-cols-[28px_minmax(0,1fr)_minmax(84px,auto)] @max-[560px]:gap-x-3 @max-[560px]:gap-y-3 @max-[560px]:pt-3 @max-[560px]:pe-3.5 @max-[560px]:pb-3.5 @max-[560px]:ps-3",
                isPicked
                  ? "border-success/45 bg-[color-mix(in_srgb,var(--success)_4%,var(--card))] dark:bg-[color-mix(in_srgb,var(--success)_8%,var(--card))] forced-colors:border-[Highlight]"
                  : "border-border/70 bg-card",
                isQuiet && "bg-muted/35 hover:bg-muted/60",
              )}
            >
              <span
                aria-hidden="true"
                className="grid size-7 place-items-center rounded-[7px] border border-border/70 bg-background text-xs font-medium text-muted-foreground shadow-xs dark:bg-muted [&_svg]:size-3.5 [&_svg]:flex-none"
              >
                {a.icon ?? initial(a.name)}
              </span>

              <div className="grid min-w-0">
                <span
                  className="flex min-w-0 items-baseline gap-1.5 leading-5 font-medium whitespace-nowrap text-foreground"
                  title={[a.name, a.model, a.approach].filter(Boolean).join(" · ")}
                >
                  <span className="min-w-0 truncate" dir="auto">
                    {a.name}
                  </span>
                  {a.model && (
                    <span className="min-w-0 flex-[0_10_auto] truncate font-normal text-muted-foreground">
                      {a.model}
                    </span>
                  )}
                  {a.approach && (
                    <span
                      dir="auto"
                      className="min-w-0 flex-[0_100_auto] truncate font-normal text-muted-foreground before:me-1.5 before:text-muted-foreground/50 before:content-['·'] @max-[560px]:hidden"
                    >
                      {a.approach}
                    </span>
                  )}
                </span>
                <span
                  key={a.status}
                  dir="auto"
                  title={line}
                  className={cn(
                    "truncate text-xs leading-[18px] motion-safe:animate-[fade-in_320ms_ease_both] @max-[560px]:line-clamp-2 @max-[560px]:min-h-9 @max-[560px]:whitespace-normal",
                    a.status === "running"
                      ? "text-info"
                      : a.status === "failed"
                        ? "text-destructive"
                        : "text-muted-foreground",
                  )}
                >
                  {line}
                </span>
              </div>

              <div
                data-slot="parallel-attempts-lane"
                aria-hidden="true"
                className="relative ms-1.5 h-2 rounded-[4px] bg-foreground/[0.04] dark:bg-foreground/[0.07] @max-[560px]:col-span-3 @max-[560px]:row-start-2 @max-[560px]:ms-0 forced-colors:border forced-colors:border-[CanvasText]"
              >
                <span
                  style={{ width: `${progress * 100}%` }}
                  className={cn(
                    "absolute inset-y-0 start-0 overflow-hidden rounded-[4px] border transition-[width,background-color,border-color] duration-600 ease-out motion-reduce:transition-none forced-colors:border-[Highlight] forced-colors:bg-[Highlight]",
                    a.status === "running" &&
                      "border-info/40 bg-info/15 dark:border-info/50 dark:bg-info/25",
                    a.status === "failed" &&
                      "border-destructive/40 bg-destructive/15 dark:border-destructive/50 dark:bg-destructive/25",
                    a.status === "done" &&
                      (isBest
                        ? "border-success/55 bg-success/25 dark:border-success/60 dark:bg-success/35"
                        : "border-success/35 bg-success/15 dark:border-success/45 dark:bg-success/22"),
                  )}
                >
                  {a.status === "running" && (
                    <>
                      <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,transparent_25%,rgba(255,255,255,0.75)_50%,transparent_75%)] bg-[length:200%_100%] bg-no-repeat dark:bg-[linear-gradient(90deg,transparent_25%,rgba(255,255,255,0.28)_50%,transparent_75%)] motion-safe:animate-[shimmer-sweep_1500ms_linear_infinite] motion-reduce:hidden" />
                      <span className="pointer-events-none absolute inset-y-0 end-0 w-6 bg-linear-to-r from-transparent to-info/45 [&:dir(rtl)]:bg-linear-to-l motion-safe:animate-[fade-half_1100ms_ease-in-out_infinite_alternate] motion-reduce:hidden" />
                    </>
                  )}
                </span>
              </div>

              <div className="grid min-w-0 justify-items-end text-end @max-[560px]:col-start-3 @max-[560px]:row-start-1">
                <span
                  key={a.status}
                  className="inline-flex items-center gap-1.5 text-[13px] leading-5 font-medium tabular-nums text-foreground motion-safe:animate-[fade-in_320ms_ease_both]"
                >
                  {a.status === "running" ? (
                    <span className="font-normal text-muted-foreground">
                      {Math.round(progress * 100)}%
                    </span>
                  ) : a.status === "failed" ? (
                    <span className="text-destructive">Failed</span>
                  ) : (
                    <>
                      {isBest && (
                        <span
                          data-slot="parallel-attempts-best"
                          className="h-[18px] rounded-[4px] bg-success-soft px-1.5 text-[11px] leading-[18px] font-medium text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-400 motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                        >
                          Best
                        </span>
                      )}
                      {score !== undefined ? Math.round(score) : STATUS.done}
                    </>
                  )}
                </span>

                <span className="relative grid h-[18px] justify-items-end">
                  <span
                    data-hide={hideMeta ? "" : undefined}
                    className={cn(
                      "text-xs leading-[18px] whitespace-nowrap tabular-nums text-muted-foreground transition-opacity duration-150 motion-reduce:transition-none",
                      hideMeta &&
                        (isPicked
                          ? "opacity-0"
                          : "group-hover/row:opacity-0 group-focus-within/row:opacity-0 [@media(hover:none)]:opacity-0"),
                    )}
                  >
                    {meta}
                  </span>
                  {a.status === "done" && settled && (
                    <button
                      type="button"
                      data-slot="parallel-attempts-use"
                      role="radio"
                      aria-checked={isPicked}
                      data-on={isPicked ? "" : undefined}
                      onClick={() => pick(a)}
                      aria-label={`${isPicked ? "Using" : "Use"} ${a.name}${score !== undefined ? `, score ${Math.round(score)}` : ""}`}
                      className={cn(
                        "absolute -top-[3px] -end-1.5 inline-flex h-6 items-center gap-1 rounded-sm border-0 bg-transparent px-1.5 text-xs font-medium whitespace-nowrap transition-[opacity,background-color,color] duration-150 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:-top-[5px] [@media(pointer:coarse)]:h-7 [-webkit-tap-highlight-color:transparent]",
                        isPicked
                          ? "cursor-default text-success opacity-100 hover:bg-transparent"
                          : "cursor-pointer text-muted-foreground opacity-0 group-hover/row:opacity-100 hover:bg-muted/80 hover:text-foreground [@media(hover:none)]:opacity-100",
                      )}
                    >
                      {isPicked ? (
                        <>
                          <Tick />
                          In use
                        </>
                      ) : (
                        "Use this one"
                      )}
                    </button>
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
