"use client";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "../lib/utils";

export type LedgerEntry = {
  id: string;
  action: string;
  target?: string;
  system: string;
  icon?: ReactNode;
  at: number;
  change?: [before: string, after: string];
  detail?: string;
  reversible?: boolean;
  dependsOn?: string[];
};

export type ActionAuditLogProps = {
  entries: LedgerEntry[];
  agent?: string;
  now?: number;
  undone?: string[];
  defaultUndone?: string[];
  onUndo?: (ids: string[]) => void;
  onRedo?: (ids: string[]) => void;
  pointAt?: string | null;
  title?: string;
  className?: string;
};

const ago = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 10) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
};

const when = (at: number, now: number) => {
  const ms = now - at;
  if (ms > -60_000 && ms < 30 * 86_400_000) return ago(ms);
  const sameYear = new Date(at).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  }).format(at);
};

const firstLetter = (name: string) => (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "·").toUpperCase();

const childrenOf = (entries: LedgerEntry[]) => {
  const map = new Map<string, LedgerEntry[]>();
  for (const e of entries)
    for (const parent of e.dependsOn ?? []) map.set(parent, [...(map.get(parent) ?? []), e]);
  return map;
};

const dependentsOf = (id: string, children: Map<string, LedgerEntry[]>): LedgerEntry[] => {
  const out: LedgerEntry[] = [];
  const seen = new Set([id]);
  const queue = [id];
  for (let i = 0; i < queue.length; i++) {
    for (const e of children.get(queue[i]) ?? []) {
      if (!seen.has(e.id)) {
        seen.add(e.id);
        out.push(e);
        queue.push(e.id);
      }
    }
  }
  return out;
};

const flagVariants = cva(
  "col-start-1 row-start-1 inline-flex h-5 items-center gap-1 rounded-[5px] px-[7px] text-[11.5px] leading-5 font-medium whitespace-nowrap motion-safe:animate-[fade-in_160ms_ease_both] motion-reduce:animate-none forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      kind: {
        also: "bg-info-soft text-info",
        kept: "bg-warning-soft text-warning",
      },
    },
  },
);

const LedgerMark = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <rect x="2" y="1.8" width="12" height="12.4" rx="2.6" stroke="currentColor" strokeWidth="1.3" />
    <path
      d="M5 5.4h6M5 8h6M5 10.6h3.6"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
  </svg>
);

const UndoIcon = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M4 7H15C18.3137 7 21 9.68629 21 13C21 16.3137 18.3137 19 15 19H8"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
    <path
      d="M8 3L4 7L8 11"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

const RedoIcon = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M20 7H9C5.68629 7 3 9.68629 3 13C3 16.3137 5.68629 19 9 19H16"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
    <path
      d="M16 3L20 7L16 11"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

const Lock = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M4.26781 18.8447C4.49269 20.515 5.87613 21.8235 7.55966 21.9009C8.97627 21.966 10.4153 22 12 22C13.5847 22 15.0237 21.966 16.4403 21.9009C18.1239 21.8235 19.5073 20.515 19.7322 18.8447C19.879 17.7547 20 16.6376 20 15.5C20 14.3624 19.879 13.2453 19.7322 12.1553C19.5073 10.485 18.1239 9.17649 16.4403 9.09909C15.0237 9.03397 13.5847 9 12 9C10.4153 9 8.97627 9.03397 7.55966 9.09909C5.87613 9.17649 4.49269 10.485 4.26781 12.1553C4.12104 13.2453 4 14.3624 4 15.5C4 16.6376 4.12104 17.7547 4.26781 18.8447Z"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M7.5 9V6.5C7.5 4.01472 9.51472 2 12 2C14.4853 2 16.5 4.01472 16.5 6.5V9"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

export function ActionAuditLog({
  entries,
  agent,
  now: nowProp,
  undone: undoneProp,
  defaultUndone = [],
  onUndo,
  onRedo,
  pointAt = null,
  title = "Ledger",
  className,
}: ActionAuditLogProps) {
  const label = useId();

  const initial = useRef<Set<string> | null>(null);
  if (initial.current === null) initial.current = new Set(entries.map((e) => e.id));
  const [ownUndone, setOwnUndone] = useState<string[]>(defaultUndone);
  const undone = new Set(undoneProp ?? ownUndone);
  const [preview, setPreview] = useState<string | null>(null);

  const [order, setOrder] = useState<Record<string, number>>({});

  const before = useRef<string[]>(undoneProp ?? []);
  useEffect(() => {
    if (!undoneProp) return;
    const fresh = undoneProp.filter((id) => !before.current.includes(id));
    before.current = undoneProp;
    if (fresh.length) setOrder(Object.fromEntries(fresh.map((id, i) => [id, i])));
  }, [undoneProp]);

  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (nowProp !== undefined) return;
    const t = window.setInterval(() => setTick(Date.now()), 15000);
    return () => window.clearInterval(t);
  }, [nowProp]);
  const now = nowProp ?? tick;

  const sorted = [...entries].sort((a, b) => b.at - a.at);
  const children = useMemo(() => childrenOf(entries), [entries]);
  const chainOf = (id: string) => dependentsOf(id, children).filter((e) => !undone.has(e.id));
  const lit = preview ?? pointAt;
  const previewChain = lit ? chainOf(lit) : [];
  const previewIds = new Map(
    previewChain.map((e) => [e.id, e.reversible !== false ? "also" : "kept"] as const),
  );

  const undo = (e: LedgerEntry) => {
    const ids = [
      e.id,
      ...chainOf(e.id)
        .filter((d) => d.reversible !== false)
        .map((d) => d.id),
    ];
    setOrder(Object.fromEntries(ids.map((id, i) => [id, i])));
    setOwnUndone((u) => [...u, ...ids.filter((id) => !u.includes(id))]);
    setPreview(null);
    onUndo?.(ids);
  };
  const redo = (e: LedgerEntry) => {
    const ids = [
      e.id,
      ...dependentsOf(e.id, children)
        .filter((d) => undone.has(d.id))
        .map((d) => d.id),
    ];
    setOrder({});
    setOwnUndone((u) => u.filter((id) => !ids.includes(id)));
    onRedo?.(ids);
  };

  const count = entries.length;
  const undoneCount = entries.filter((e) => undone.has(e.id)).length;

  return (
    <div
      data-slot="agent-ledger"
      className={cn(
        "@container relative box-border w-full min-w-0 font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased",
        className,
      )}
    >
      <header
        data-slot="agent-ledger-bar"
        className="mb-4 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
      >
        <span className="grid w-4 flex-none place-items-center text-info">
          <LedgerMark />
        </span>
        <span className="min-w-0 wrap-anywhere font-medium text-foreground" id={label}>
          {title}
        </span>
        {agent && <span className="min-w-0 wrap-anywhere text-muted-foreground">{agent}</span>}
        <span className="ms-auto flex items-center gap-3.5 text-xs leading-4 whitespace-nowrap tabular-nums text-muted-foreground @max-[480px]:ms-0 @max-[480px]:basis-full @max-[480px]:justify-between">
          <span>
            <b className="font-medium text-foreground">{count.toLocaleString("en-US")}</b>{" "}
            {count === 1 ? "change" : "changes"}
          </span>
          {undoneCount > 0 && (
            <span className="motion-safe:animate-[fade-in_240ms_ease_both] motion-reduce:animate-none">
              <b className="font-medium text-foreground">{undoneCount.toLocaleString("en-US")}</b>{" "}
              undone
            </span>
          )}
        </span>
      </header>

      <ol
        data-slot="agent-ledger-panel"
        className="m-0 grid list-none overflow-hidden rounded-lg border border-border/70 bg-card p-1 shadow-card"
        aria-labelledby={label}
      >
        {sorted.map((e, idx) => {
          const isUndone = undone.has(e.id);
          const isInitial = initial.current?.has(e.id) ?? false;
          const isPreview = lit === e.id;
          const mark = previewIds.get(e.id);
          const blocked = e.reversible === false;
          const canAct = isUndone || !blocked;
          const builtOn = isUndone || blocked ? 0 : chainOf(e.id).length;
          const change =
            e.change && (e.change[0].trim() || e.change[1].trim()) ? e.change : undefined;

          const prevEntry = idx > 0 ? sorted[idx - 1] : undefined;
          const isHighlighted = isPreview || mark !== undefined;
          const prevHighlighted =
            prevEntry !== undefined && (lit === prevEntry.id || previewIds.has(prevEntry.id));
          const showDivider = idx > 0 && !isHighlighted && !prevHighlighted;

          const rowActionBtnClass = cn(
            "relative z-1 col-start-1 row-start-1 m-0 -me-1.5 inline-flex h-6 cursor-pointer items-center gap-[5px] rounded-sm border-0 bg-transparent px-[7px] font-[inherit] text-xs font-medium whitespace-nowrap text-foreground opacity-0 transition-[opacity,background-color,color] duration-[140ms] hover:bg-muted/85 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring group-hover/row:opacity-100 group-focus-within/row:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100 [@media(pointer:coarse)]:min-h-8 @max-[480px]:w-7 @max-[480px]:justify-center @max-[480px]:px-0 forced-colors:border forced-colors:border-[ButtonText] forced-colors:focus-visible:outline-[Highlight] [-webkit-tap-highlight-color:transparent]",
            isPreview && "bg-info-soft text-info opacity-100 hover:bg-info-soft",
          );

          return (
            <li
              key={e.id}
              data-slot="agent-ledger-row"
              className={cn(
                "group/row relative grid min-h-[56px] grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-[7px] py-[9px] ps-2.5 pe-3 transition-colors duration-200 motion-reduce:transition-none @max-[480px]:gap-x-2.5 @max-[480px]:px-2",
                !isInitial &&
                  "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none",
                showDivider &&
                  "before:pointer-events-none before:absolute before:top-[-0.25px] before:start-[50px] before:end-3 before:h-px before:bg-border/60 before:content-[''] @max-[480px]:before:start-[46px] @max-[480px]:before:end-2",
                isPreview
                  ? "bg-info/10 dark:bg-info/15"
                  : mark === "also"
                    ? "bg-info/[0.06] dark:bg-info/10"
                    : mark === "kept"
                      ? "bg-warning-soft/75 dark:bg-warning-soft/70"
                      : "hover:bg-muted/45",
              )}
              data-undone={isUndone ? "" : undefined}
              data-initial={isInitial ? "" : undefined}
              data-preview={isPreview ? "" : undefined}
              data-chain={mark}
              style={{ "--o": order[e.id] ?? 0 } as CSSProperties}
            >
              <span
                data-slot="agent-ledger-icon"
                className={cn(
                  "grid size-7 place-items-center rounded-[7px] border border-border/60 bg-card text-xs font-medium text-muted-foreground shadow-xs transition-[opacity,filter] duration-300 motion-reduce:transition-none [&>svg]:block [&>svg]:size-3.5 [&>svg]:flex-none",
                  isUndone && "opacity-50 grayscale [transition-delay:calc(var(--o,0)*110ms)]",
                )}
                aria-hidden="true"
              >
                {e.icon ?? firstLetter(e.system)}
              </span>

              <div className="relative grid min-w-0">
                <span
                  className={cn(
                    "min-w-0 wrap-anywhere",
                    isUndone &&
                      "line-through decoration-muted-foreground/70 forced-colors:decoration-[CanvasText]",
                  )}
                >
                  <span
                    className={cn(
                      "font-medium transition-colors duration-300 motion-reduce:transition-none",
                      isUndone
                        ? "text-muted-foreground [transition-delay:calc(var(--o,0)*110ms)]"
                        : "text-foreground",
                    )}
                    dir="auto"
                  >
                    {e.action}
                  </span>
                  {e.target && (
                    <>
                      {" "}
                      <span
                        className={cn(
                          "transition-colors duration-300 motion-reduce:transition-none",
                          isUndone
                            ? "text-muted-foreground [transition-delay:calc(var(--o,0)*110ms)]"
                            : "text-foreground/75",
                        )}
                        dir="auto"
                      >
                        {e.target}
                      </span>
                    </>
                  )}
                </span>
                <span className="min-w-0 wrap-anywhere text-xs leading-[17px] text-muted-foreground">
                  {change ? (
                    <>
                      <span className="line-through decoration-muted-foreground/45" dir="auto">
                        {change[0]}
                      </span>{" "}
                      <span className="text-muted-foreground/50" aria-label="to">
                        →
                      </span>{" "}
                      <span
                        className={cn(
                          "transition-colors duration-300 motion-reduce:transition-none",
                          isUndone
                            ? "text-muted-foreground [transition-delay:calc(var(--o,0)*110ms)]"
                            : "text-foreground/80",
                        )}
                        dir="auto"
                      >
                        {change[1]}
                      </span>
                    </>
                  ) : (
                    <span dir="auto">{e.detail}</span>
                  )}
                </span>
              </div>

              <div
                data-slot="agent-ledger-end"
                className="relative grid h-6 min-w-[108px] items-center justify-items-end @max-[480px]:min-w-16"
              >
                {mark ? (
                  <span
                    data-slot="agent-ledger-flag"
                    className={flagVariants({ kind: mark })}
                    data-kind={mark}
                  >
                    {mark === "also" ? (
                      "Also undone"
                    ) : (
                      <>
                        <Lock />
                        Can't undo
                      </>
                    )}
                  </span>
                ) : (
                  <>
                    <span
                      className={cn(
                        "pointer-events-none col-start-1 row-start-1 text-xs leading-4 whitespace-nowrap tabular-nums transition-opacity duration-[140ms] motion-reduce:transition-none",
                        isUndone ? "text-muted-foreground/55" : "text-muted-foreground",
                        canAct &&
                          "group-hover/row:opacity-0 group-focus-within/row:opacity-0 [@media(hover:none)]:opacity-0",
                        canAct && isPreview && "opacity-0",
                      )}
                      data-hide={canAct ? "" : undefined}
                    >
                      {isUndone ? (
                        "Undone"
                      ) : (
                        <>
                          {when(e.at, now)}
                          <span className="@max-[480px]:hidden"> · {e.system}</span>
                        </>
                      )}
                    </span>
                    {isUndone ? (
                      <button
                        type="button"
                        data-slot="agent-ledger-action"
                        className={rowActionBtnClass}
                        onClick={() => redo(e)}
                        aria-label={`Redo: ${e.action}${e.target ? ` ${e.target}` : ""}`}
                      >
                        <RedoIcon />
                        <span className="@max-[480px]:sr-only">Redo</span>
                      </button>
                    ) : blocked ? null : (
                      <button
                        type="button"
                        data-slot="agent-ledger-action"
                        className={rowActionBtnClass}
                        onMouseEnter={() => setPreview(e.id)}
                        onMouseLeave={() => setPreview((p) => (p === e.id ? null : p))}
                        onFocus={() => setPreview(e.id)}
                        onBlur={() => setPreview((p) => (p === e.id ? null : p))}
                        onClick={() => undo(e)}
                        aria-label={`Undo: ${e.action}${e.target ? ` ${e.target}` : ""}${builtOn ? ` – and ${builtOn} that build on it` : ""}`}
                      >
                        <UndoIcon />
                        <span className="@max-[480px]:sr-only">Undo</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
