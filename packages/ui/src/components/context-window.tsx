"use client";

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "../lib/utils";
import { useRolling } from "../internal/use-rolling";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type ContextItem = { id: string; label: string; tokens: number };

export type ContextPart = {
  id: string;
  label: string;
  tokens?: number;
  items?: ContextItem[];
  locked?: boolean;
  compact?: boolean | number;
  color?: string;
};

export type ContextWindowProps = {
  parts: ContextPart[];
  limit: number;
  title?: string;
  model?: string;
  modelIcon?: ReactNode;
  onRemoveItem?: (partId: string, itemId: string) => void;
  onCompact?: (partId: string) => void | Promise<void>;
  action?: { label: string; onClick: () => void };
  warnAt?: number;
  cells?: number;
  columns?: number;
  className?: string;
};

const PALETTE = [
  "var(--chart-2)",
  "color-mix(in srgb, var(--chart-2) 66%, transparent)",
  "color-mix(in srgb, var(--chart-2) 38%, transparent)",
  "var(--ui-indigo)",
  "var(--chart-3)",
  "var(--chart-4)",
];

const SWAP_TONE_CLASSES: Record<string, string> = {
  ok: "text-success [&_b]:text-inherit",
  warn: "text-warning",
  full: "text-destructive",
};

const count = (n: number | undefined) =>
  typeof n === "number" && Number.isFinite(n) ? Math.max(0, n) : 0;
const tokens = (n: number) => {
  const v = count(n);
  if (v >= 999_950_000) return `${(v / 1_000_000_000).toFixed(1)}B`;
  if (v >= 999_950) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}K`;
  return `${Math.round(v)}`;
};

const plain = (n: number) => tokens(n).replace(/\.0(?=[KMB]$)/, "");
const exact = (n: number) => Math.round(count(n)).toLocaleString("en-US");

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function Swap({ id, tone, children }: { id: string; tone?: string; children: ReactNode }) {
  type Line = { id: string; tone?: string; node: ReactNode };
  const last = useRef<Line>({ id, tone, node: children });
  const [shownId, setShownId] = useState(id);
  const [out, setOut] = useState<Line | null>(null);
  if (shownId !== id) {
    setShownId(id);
    setOut(last.current);
  }
  last.current = { id, tone, node: children };
  useEffect(() => {
    if (!out) return;
    const timer = window.setTimeout(() => setOut(null), 260);
    return () => window.clearTimeout(timer);
  }, [out]);
  return (
    <span className="grid min-w-0">
      {out && (
        <span
          key={`out-${out.id}`}
          className={cn(
            "col-start-1 row-start-1 min-w-0 truncate animate-out fade-out-0 blur-out-2 duration-200 ease-out fill-mode-both motion-reduce:animate-none",
            out.tone && SWAP_TONE_CLASSES[out.tone],
          )}
          data-out=""
          data-tone={out.tone}
          aria-hidden="true"
        >
          {out.node}
        </span>
      )}
      <span
        key={id}
        className={cn(
          "col-start-1 row-start-1 min-w-0 truncate animate-in fade-in-0 blur-in-2 duration-300 ease-out fill-mode-both motion-reduce:animate-none",
          tone && SWAP_TONE_CLASSES[tone],
        )}
        data-tone={tone}
      >
        {children}
      </span>
    </span>
  );
}

const line = {
  stroke: "currentColor",
  strokeWidth: 1.1,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;
const ChevronIcon = ({ open }: { open: boolean }) => (
  <svg
    className={cn(
      "block flex-none [transition:transform_300ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
      open && "rotate-180",
    )}
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
  >
    <path d="m5 6.75 3 3 3-3" {...line} />
  </svg>
);
const CloseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="m5 5 6 6m0-6-6 6" {...line} />
  </svg>
);
const DoneIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="m2.6 6.3 2.2 2.2 4.6-5" {...line} strokeWidth={1.3} />
  </svg>
);
const CompactIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path
      d="M6 1.5v3m0 0L4.6 3.1M6 4.5l1.4-1.4M6 10.5v-3m0 0L4.6 8.9M6 7.5l1.4 1.4M2 6h8"
      {...line}
    />
  </svg>
);
const ArrowIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" {...line} />
  </svg>
);

const Items = memo(function Items({
  partId,
  items,
  leaving,
  onRemove,
}: {
  partId: string;
  items: ContextItem[];
  leaving: Record<string, true>;
  onRemove: (partId: string, itemId: string) => void;
}) {
  return (
    <ul data-slot="context-window-items" className="m-0 list-none pt-0 pe-0 pb-1.5 ps-[18px]">
      {items.length === 0 && (
        <li className="h-7 text-[12px] leading-7 text-muted-foreground">Nothing attached</li>
      )}
      {items.map((it) => {
        const isOpen = !leaving[`${partId}/${it.id}`];
        return (
          <li
            key={it.id}
            className="grid [grid-template-rows:0fr] opacity-0 [transition:grid-template-rows_240ms_cubic-bezier(0.22,1,0.36,1),opacity_180ms_ease] data-[open]:[grid-template-rows:1fr] data-[open]:opacity-100 motion-reduce:transition-none"
            data-open={isOpen ? "" : undefined}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="me-[-4px] flex h-7 items-center gap-2 text-[12px] leading-4 [@media(pointer:coarse)]:h-[34px]">
                <span
                  className="min-w-0 flex-1 truncate text-muted-foreground"
                  title={it.label}
                  dir="auto"
                >
                  {it.label}
                </span>
                <span
                  className="flex-none tabular-nums text-muted-foreground/80"
                  title={`${exact(it.tokens)} tokens`}
                >
                  {tokens(it.tokens)}
                </span>
                <button
                  type="button"
                  data-slot="context-window-remove"
                  className="grid h-6 w-6 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground/80 [-webkit-tap-highlight-color:transparent] transition-[background-color,color] duration-150 ease-out hover:bg-destructive-soft hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-[30px] [@media(pointer:coarse)]:w-[30px] motion-reduce:transition-none"
                  aria-label={`Remove ${it.label}`}
                  onClick={() => onRemove(partId, it.id)}
                >
                  <CloseIcon />
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
});

export function ContextWindow({
  parts,
  limit,
  title = "Context window",
  model,
  modelIcon,
  onRemoveItem,
  onCompact,
  action,
  warnAt = 0.8,
  cells = 216,
  columns = 36,
  className,
}: ContextWindowProps) {
  const uid = useId();
  const [removed, setRemoved] = useState<Record<string, true>>({});
  const [shrunk, setShrunk] = useState<Record<string, number>>({});
  const [leaving, setLeaving] = useState<Record<string, true>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [hot, setHot] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ id: number; amount: number } | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const itemsOf = useMemo(
    () =>
      Object.fromEntries(
        parts.map((p) => [
          p.id,
          p.items?.filter((it) => onRemoveItem || !removed[`${p.id}/${it.id}`]),
        ]),
      ),
    [parts, removed, onRemoveItem],
  );
  const list = parts.map((p, i) => {
    const items = itemsOf[p.id];
    const raw = items ? items.reduce((sum, it) => sum + count(it.tokens), 0) : count(p.tokens);
    return {
      ...p,
      items,
      tokens: shrunk[p.id] !== undefined && !onCompact ? Math.min(raw, shrunk[p.id]) : raw,
      color: p.color ?? PALETTE[i % PALETTE.length],
    };
  });
  const used = list.reduce((sum, p) => sum + p.tokens, 0);

  const cap = count(limit);
  const share = cap > 0 ? used / cap : 0;
  const level = share >= 0.95 ? "full" : share >= warnAt ? "warn" : "ok";
  const hotPart = list.find((p) => p.id === hot) ?? null;

  const target: Record<string, number> = {
    "#used": used,
    "#figure": hotPart ? hotPart.tokens : used,
  };
  for (const p of list) target[p.id] = p.tokens;
  const shown = useRolling(target, 640);

  const perCell = cap / cells;
  const owner: (number | null)[] = new Array(cells).fill(null);
  let sum = 0;
  let from = 0;
  if (cap > 0)
    list.forEach((p, index) => {
      sum += p.tokens;
      const to = Math.min(
        cells,
        Math.max(p.tokens > 0 ? from + 1 : from, Math.round(sum / perCell)),
      );
      for (let i = from; i < to; i++) owner[i] = index;
      from = to;
    });

  const remove = async (partId: string, itemId: string) => {
    const key = `${partId}/${itemId}`;
    setLeaving((l) => ({ ...l, [key]: true }));
    if (!reduced()) await wait(240);
    if (!alive.current) return;
    setLeaving(({ [key]: _gone, ...rest }) => rest);
    if (onRemoveItem) onRemoveItem(partId, itemId);
    else setRemoved((r) => ({ ...r, [key]: true }));
  };

  const removeRef = useRef(remove);
  removeRef.current = remove;
  const onRemove = useCallback(
    (partId: string, itemId: string) => removeRef.current(partId, itemId),
    [],
  );

  const compact = async (part: (typeof list)[number]) => {
    if (busy) return;
    setBusy(part.id);
    const before = part.tokens;
    await Promise.all([
      Promise.resolve(onCompact?.(part.id)).catch(() => {}),
      wait(reduced() ? 0 : 1300),
    ]);
    if (!alive.current) return;
    setBusy(null);
    setCompacted((c) => ({ ...c, [part.id]: before }));
    setFarewell({ id: part.id, leaving: false });
    if (!onCompact) {
      const keep = typeof part.compact === "number" ? part.compact : 0.3;
      const after = Math.round(before * keep);
      setShrunk((s) => ({ ...s, [part.id]: after }));
      setCompacted((c) => ({ ...c, [part.id]: after }));
      setSaved({ id: Date.now(), amount: before - after });
    } else {
      watch.current = { id: part.id, before };
    }
  };
  const watch = useRef<{ id: string; before: number } | null>(null);
  const watched = watch.current ? (list.find((p) => p.id === watch.current?.id)?.tokens ?? 0) : 0;
  useEffect(() => {
    const w = watch.current;
    if (!w || watched >= w.before) return;
    watch.current = null;
    setCompacted((c) => ({ ...c, [w.id]: watched }));
    setSaved({ id: Date.now(), amount: w.before - watched });
  }, [watched]);

  useEffect(() => {
    if (!saved) return;
    const id = window.setTimeout(() => setSaved(null), 3200);
    return () => window.clearTimeout(id);
  }, [saved]);

  const free = Math.max(0, cap - used);
  let caption: ReactNode = <>{plain(free)} free</>;
  let captionKey = "rest";
  let captionTone: string | undefined;
  if (busy) {
    caption = (
      <span
        className="relative inline-block after:pointer-events-none after:absolute after:inset-0 after:bg-[linear-gradient(90deg,transparent_38%,color-mix(in_srgb,var(--card)_82%,transparent)_50%,transparent_62%)] dark:after:bg-[linear-gradient(90deg,transparent_38%,var(--foreground)_50%,transparent_62%)] after:bg-[position:100%_0] after:bg-[length:300%_100%] after:bg-no-repeat after:bg-clip-text after:whitespace-nowrap after:text-transparent after:content-[attr(data-text)] after:animate-[shimmer_1.6s_linear_infinite] motion-reduce:after:animate-none"
        data-text="Compacting…"
      >
        Compacting…
      </span>
    );
    captionKey = "busy";
  } else if (hotPart) {
    caption = (
      <span className="flex min-w-0">
        <b className="min-w-8 truncate" dir="auto">
          {hotPart.label}
        </b>
        <span className="flex-none whitespace-pre">
          {" "}
          ·{" "}
          {cap > 0 ? ((hotPart.tokens / cap) * 100).toFixed(hotPart.tokens / cap < 0.1 ? 1 : 0) : 0}
          % of the window
        </span>
      </span>
    );
    captionKey = `hot-${hotPart.id}`;
  } else if (saved) {
    caption = (
      <>
        Saved <b>{plain(saved.amount)}</b> tokens
      </>
    );
    captionKey = `saved-${saved.id}`;
    captionTone = "ok";
  } else if (level !== "ok") {
    caption =
      level !== "full"
        ? `${plain(free)} left`
        : used > cap
          ? `${plain(used - cap)} over the limit`
          : "Window is full";
    captionKey = level;
    captionTone = level;
  }

  const [compacted, setCompacted] = useState<Record<string, number>>({});
  const isCompacted = (p: { id: string; tokens: number }) =>
    compacted[p.id] !== undefined && p.tokens <= compacted[p.id];

  const [farewell, setFarewell] = useState<{ id: string; leaving: boolean } | null>(null);
  useEffect(() => {
    if (!farewell) return;
    const timer = window.setTimeout(
      () => setFarewell(farewell.leaving ? null : { ...farewell, leaving: true }),
      farewell.leaving ? 420 : 1500,
    );
    return () => window.clearTimeout(timer);
  }, [farewell]);

  const compactButton = (p: (typeof list)[number]) => {
    const isBusy = busy === p.id;
    const isDone = isCompacted(p);
    const isLeaving = farewell?.id === p.id && farewell.leaving;
    return (
      <button
        type="button"
        data-slot="context-window-compact"
        className={cn(
          "me-[-8px] inline-flex h-6 cursor-pointer items-center gap-1 rounded-sm border-0 bg-transparent ps-1.5 pe-2 text-[12px] leading-4 font-medium whitespace-nowrap text-muted-foreground [-webkit-tap-highlight-color:transparent] [transition:background-color_160ms_ease,color_160ms_ease,opacity_200ms_ease] enabled:hover:bg-muted enabled:hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50 @max-[310px]:px-1.5 [@media(pointer:coarse)]:h-[30px] [@media(pointer:coarse)]:ps-[7px] [@media(pointer:coarse)]:pe-[9px] motion-reduce:transition-none",
          isBusy && "text-foreground opacity-100",
          isDone && "bg-success-soft text-success opacity-100",
          isLeaving &&
            "animate-out fade-out-0 blur-out-3 zoom-out-90 duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both motion-reduce:animate-none",
        )}
        aria-label={isDone ? `${p.label} is compacted` : `Compact ${p.label}`}
        disabled={Boolean(busy) || p.tokens === 0 || isDone}
        data-busy={isBusy ? "" : undefined}
        data-done={isDone ? "" : undefined}
        data-leaving={isLeaving ? "" : undefined}
        onClick={() => compact(p)}
        onFocus={() => setHot(p.id)}
        onBlur={() => setHot(null)}
      >
        <span
          className="grid h-3 w-3 place-items-center animate-in fade-in-0 blur-in-2 duration-300 ease-out fill-mode-both motion-reduce:animate-none"
          key={isBusy ? "icon-busy" : isDone ? "icon-done" : "icon-idle"}
        >
          {isBusy ? (
            <span className="block h-[11px] w-[11px] rounded-full border-[1.25px] border-muted border-t-info animate-[spin_700ms_linear_infinite] motion-reduce:animate-none" />
          ) : isDone ? (
            <DoneIcon />
          ) : (
            <CompactIcon />
          )}
        </span>
        <span
          className="animate-in fade-in-0 blur-in-2 duration-300 ease-out fill-mode-both @max-[310px]:hidden motion-reduce:animate-none"
          key={isDone ? "text-done" : "text-idle"}
        >
          {isDone ? "Compacted" : "Compact"}
        </span>
      </button>
    );
  };

  const narrowCols = Math.max(8, Math.round((columns * 2) / 3));

  return (
    <div
      data-slot="context-window"
      className={cn(
        "@container box-border w-full max-w-[360px] min-w-0 rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased shadow-xs forced-colors:border-[CanvasText] [&_b]:font-medium [&_b]:text-foreground [&_svg]:block [&_svg]:flex-none",
        className,
      )}
      role="group"
      aria-labelledby={`${uid}-title`}
      data-level={level}
      onPointerLeave={() => setHot(null)}
    >
      <div
        data-slot="context-window-card"
        className="relative px-4 pt-3.5 pb-2 @max-[310px]:px-3.5 @max-[310px]:pt-3 @max-[310px]:pb-1.5"
      >
        <div
          data-slot="context-window-head"
          className="flex min-h-5 items-center justify-between gap-2.5"
        >
          <span
            id={`${uid}-title`}
            data-slot="context-window-title"
            className="truncate text-[13px] leading-5 font-medium text-foreground"
            title={title}
            dir="auto"
          >
            {title}
          </span>
          {model && (
            <span
              data-slot="context-window-model"
              className="inline-flex h-5 max-w-[62%] flex-none items-center gap-[5px] rounded-[5px] bg-muted px-1.5 text-[11px] leading-4 font-medium whitespace-nowrap text-muted-foreground @max-[310px]:max-w-[42%]"
              title={model}
            >
              {modelIcon && (
                <span className="grid h-3 w-3 flex-none place-items-center [&>*]:h-3 [&>*]:w-3">
                  {modelIcon}
                </span>
              )}
              <span className="min-w-0 truncate">{model}</span>
            </span>
          )}
        </div>

        <div data-slot="context-window-figure" className="mt-2.5 flex items-center gap-2">
          <span
            className="text-[24px] leading-8 font-medium tracking-[-0.02em] tabular-nums text-foreground"
            aria-hidden="true"
          >
            {tokens(shown["#figure"] ?? used)}
          </span>
          <span
            className="min-w-0 flex-1 overflow-hidden pt-1 text-[12px] leading-4 text-ellipsis whitespace-nowrap text-muted-foreground"
            aria-hidden="true"
          >
            <Swap id={hotPart ? hotPart.id : "total"}>
              {hotPart ? hotPart.label : `of ${plain(cap)} tokens`}
            </Swap>
          </span>
          <span
            data-slot="context-window-pill"
            className={cn(
              "h-5 flex-none rounded-[5px] px-1.5 text-[12px] leading-5 font-medium tabular-nums transition-[color,background-color] duration-300 ease-out motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
              level === "full"
                ? "bg-destructive-soft text-destructive"
                : level === "warn"
                  ? "bg-warning-soft text-warning"
                  : "bg-muted text-muted-foreground",
            )}
            aria-hidden="true"
          >
            {cap > 0 ? Math.round(((shown["#used"] ?? used) / cap) * 100) : 0}%
          </span>
          <span className="sr-only">
            {plain(used)} of {plain(cap)} tokens used, {Math.round(share * 100)} percent
          </span>
        </div>

        <div
          data-slot="context-window-field"
          className="mt-2.5 grid gap-0.5 [grid-template-columns:repeat(var(--ui-cwc-cols),minmax(0,1fr))] @max-[310px]:[grid-template-columns:repeat(var(--ui-cwc-cols-narrow),minmax(0,1fr))]"
          aria-hidden="true"
          data-hot={hotPart ? "" : undefined}
          style={
            {
              ["--ui-cwc-cols" as string]: columns,
              ["--ui-cwc-cols-narrow" as string]: narrowCols,
            } as CSSProperties
          }
        >
          {owner.map((index, i) => {
            const part = index === null ? null : list[index];
            const isOn = Boolean(part && hot === part.id);
            const isDim = Boolean(part && hotPart && hot !== part.id);
            const isBusy = Boolean(part && busy === part.id);
            return (
              <span
                key={i}
                data-slot="context-window-cell"
                className={cn(
                  "relative aspect-square rounded-[2px] [transition:background-color_380ms_ease,opacity_220ms_ease,transform_300ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                  !part && "bg-muted",
                  isOn && "scale-110",
                  isDim && "opacity-25",
                  isBusy &&
                    "animate-[pulse-soft_900ms_ease-in-out_infinite] motion-reduce:animate-none",
                )}
                data-on={isOn ? "" : undefined}
                data-busy={isBusy ? "" : undefined}
                data-free={part ? undefined : ""}
                style={{
                  backgroundColor: part ? part.color : undefined,
                  transitionDelay: `${i * 2}ms, 0ms, 0ms`,
                  ...(isBusy ? { animationDelay: `${i * 15}ms` } : null),
                }}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHot(part ? part.id : null)}
              />
            );
          })}
        </div>

        <ul data-slot="context-window-parts" className="m-0 mt-2.5 list-none p-0">
          {list.map((p) => {
            const canOpen = Boolean(p.items);
            const isOpen = opened === p.id;
            const isHot = hot === p.id;
            const isDim = Boolean(hot && hot !== p.id);
            const main = (
              <>
                <span className="h-2 w-2 flex-none rounded-[2px]" style={{ background: p.color }} />
                <span
                  className="flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden text-ellipsis whitespace-nowrap text-foreground"
                  title={p.label}
                >
                  <span className="min-w-0 truncate" dir="auto">
                    {p.label}
                  </span>
                  {canOpen && (
                    <span
                      className="grid h-4 w-4 flex-none place-items-center text-muted-foreground/80"
                      data-open={isOpen ? "" : undefined}
                    >
                      <ChevronIcon open={isOpen} />
                    </span>
                  )}
                </span>
                {p.compact &&
                  !p.locked &&
                  (!isCompacted(p) || farewell?.id === p.id) &&
                  compactButton(p)}
                <span
                  className={cn(
                    "min-w-[52px] flex-none text-end tabular-nums transition-colors duration-150 ease-out motion-reduce:transition-none",
                    isHot ? "text-foreground" : "text-muted-foreground",
                  )}
                  title={`${exact(p.tokens)} tokens`}
                >
                  {tokens(shown[p.id] ?? p.tokens)}
                </span>
              </>
            );
            return (
              <li
                key={p.id}
                data-slot="context-window-part"
                className={cn(
                  "-mx-2 rounded-sm px-2 [transition:background-color_120ms_ease-out,opacity_220ms_ease] motion-reduce:transition-none",
                  isHot && "bg-muted/50",
                  isDim && "opacity-50",
                )}
                data-hot={isHot ? "" : undefined}
                data-dim={isDim ? "" : undefined}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHot(p.id)}
              >
                <div className="flex min-h-8 items-center gap-2 [@media(pointer:coarse)]:min-h-[38px]">
                  {canOpen ? (
                    <button
                      type="button"
                      className="flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-sm border-0 bg-transparent p-0 text-start [font:inherit] text-inherit [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-[38px]"
                      aria-expanded={isOpen}
                      aria-controls={`${uid}-${p.id}`}
                      onClick={() => setOpened(isOpen ? null : p.id)}
                      onFocus={() => setHot(p.id)}
                      onBlur={() => setHot(null)}
                    >
                      {main}
                    </button>
                  ) : (
                    <div className="flex h-8 min-w-0 flex-1 items-center gap-2.5 rounded-sm [@media(pointer:coarse)]:h-[38px]">
                      {main}
                    </div>
                  )}
                </div>

                {p.items && (
                  <div
                    id={`${uid}-${p.id}`}
                    className={cn(
                      "grid [grid-template-rows:0fr] opacity-0 [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_240ms_ease] motion-reduce:transition-none",
                      isOpen &&
                        "[grid-template-rows:1fr] opacity-100 [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms_ease_80ms]",
                    )}
                    data-open={isOpen ? "" : undefined}
                    inert={!isOpen}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <Items partId={p.id} items={p.items} leaving={leaving} onRemove={onRemove} />
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div
        data-slot="context-window-foot"
        className="flex h-11 items-center gap-2 border-t border-border/70 pe-2 ps-4 @max-[310px]:ps-3.5 [@media(pointer:coarse)]:h-[52px]"
      >
        <span
          data-slot="context-window-caption"
          className="min-w-0 flex-1 truncate text-[12px] leading-4 tabular-nums text-muted-foreground"
          aria-live="polite"
        >
          <Swap id={captionKey} tone={captionTone}>
            {caption}
          </Swap>
        </span>
        {action && (
          <button
            type="button"
            data-slot="context-window-action"
            className="inline-flex h-7 min-w-0 max-w-[50%] flex-[0_1_auto] cursor-pointer items-center gap-1.5 rounded-sm border border-border/70 bg-card pe-2 ps-2.5 text-[13px] leading-5 font-medium whitespace-nowrap text-foreground shadow-xs [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-[34px] motion-reduce:transition-none [&_svg]:text-muted-foreground/80 [&_svg]:[transition:transform_220ms_cubic-bezier(0.22,1,0.36,1),color_160ms_ease] hover:[&_svg]:translate-x-0.5 hover:[&_svg]:text-foreground [&:dir(rtl)]:[&_svg]:scale-x-[-1] [&:dir(rtl)]:hover:[&_svg]:-translate-x-0.5 motion-reduce:[&_svg]:transition-none"
            onClick={action.onClick}
            title={action.label}
          >
            <span className="min-w-0 truncate">{action.label}</span>
            <ArrowIcon />
          </button>
        )}
      </div>
    </div>
  );
}
