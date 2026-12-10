"use client";

import { type Rect, type Item, layout } from "../internal/treemap";
import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type ContextKind = "system" | "tools" | "memory" | "file" | "chat" | "result" | "summary";

export type ContextBlock = {
  id: string;
  label: string;
  kind: ContextKind;
  tokens: number;
  detail?: string;
  icon?: ReactNode;
  items?: { label: string; icon?: ReactNode }[];
};

export type ContextFate = "kept" | "summarized" | "dropped";

export type ContextCompaction = {
  before: ContextBlock[];
  summarized?: string[];
  dropped?: string[];
  summary?: string;
};

export type ContextAgent = {
  id: string;
  name: string;
  model?: string;
  icon?: ReactNode;
  limit: number;
};

export type ContextMapProps = {
  blocks: ContextBlock[];
  limit: number;
  model?: string;
  modelIcon?: ReactNode;
  agents?: ContextAgent[];
  agent?: string;
  onAgentChange?: (id: string) => void;
  compaction?: ContextCompaction | null;
  view?: "before" | "after";
  onViewChange?: (view: "before" | "after") => void;
  status?: string;
  onSelect?: (block: ContextBlock | null) => void;
  title?: string;
  className?: string;
};

const clipRect = (el: Element) => {
  let clip = el.parentElement;
  while (clip && clip !== document.body && getComputedStyle(clip).overflow === "visible")
    clip = clip.parentElement;
  return clip && clip !== document.body
    ? clip.getBoundingClientRect()
    : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
};

const TILE_FATE: Record<ContextFate, string> = {
  kept: "· kept",
  summarized: "· summarized",
  dropped: "· dropped",
};

const KIND_VARS: Record<ContextKind, CSSProperties> = {
  system: {
    "--k-bg": "color-mix(in srgb, var(--foreground) 6%, transparent)",
    "--k-edge": "color-mix(in srgb, var(--foreground) 14%, transparent)",
    "--k-ink": "var(--muted-foreground)",
  } as CSSProperties,
  tools: {
    "--k-bg": "color-mix(in srgb, var(--ui-cyan) 12%, transparent)",
    "--k-edge": "color-mix(in srgb, var(--ui-cyan) 32%, transparent)",
    "--k-ink": "var(--ui-cyan)",
  } as CSSProperties,
  memory: {
    "--k-bg": "color-mix(in srgb, var(--ui-indigo) 12%, transparent)",
    "--k-edge": "color-mix(in srgb, var(--ui-indigo) 34%, transparent)",
    "--k-ink": "var(--ui-indigo)",
  } as CSSProperties,
  file: {
    "--k-bg": "color-mix(in srgb, var(--info) 12%, transparent)",
    "--k-edge": "color-mix(in srgb, var(--info) 32%, transparent)",
    "--k-ink": "var(--info)",
  } as CSSProperties,
  chat: {
    "--k-bg": "color-mix(in srgb, var(--ui-violet) 12%, transparent)",
    "--k-edge": "color-mix(in srgb, var(--ui-violet) 34%, transparent)",
    "--k-ink": "var(--ui-violet)",
  } as CSSProperties,
  result: {
    "--k-bg": "color-mix(in srgb, var(--warning) 14%, transparent)",
    "--k-edge": "color-mix(in srgb, var(--warning) 38%, transparent)",
    "--k-ink": "var(--warning)",
  } as CSSProperties,
  summary: {
    "--k-bg": "color-mix(in srgb, var(--success) 14%, transparent)",
    "--k-edge": "color-mix(in srgb, var(--success) 36%, transparent)",
    "--k-ink": "var(--success)",
  } as CSSProperties,
};

const pctVariants = cva(
  "h-5 min-w-9 rounded-[5px] px-1.5 text-center text-[11.5px] leading-5 font-medium transition-[background-color,color] duration-300 @max-[480px]:order-3 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      level: {
        normal: "bg-muted text-foreground/75",
        high: "bg-warning-soft text-warning",
        full: "bg-destructive-soft text-destructive",
      },
    },
    defaultVariants: {
      level: "normal",
    },
  },
);

const Kept = () => (
  <svg viewBox="0 0 12 12" fill="none" aria-hidden="true" className="block flex-none">
    <path
      d="m2.5 6.3 2.3 2.2 4.7-5"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const Dropped = () => (
  <svg viewBox="0 0 12 12" fill="none" aria-hidden="true" className="block flex-none">
    <path
      d="m3.2 3.2 5.6 5.6M8.8 3.2 3.2 8.8"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
  </svg>
);

const Folded = () => (
  <svg viewBox="0 0 12 12" fill="none" aria-hidden="true" className="block flex-none">
    <path
      d="M6 1.5v3.2M4.4 3.3 6 4.9l1.6-1.6M6 10.5V7.3M4.4 8.7 6 7.1l1.6 1.6M2 6h8"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const FATE_ICON = { kept: Kept, summarized: Folded, dropped: Dropped } as const;
const KIND: Record<ContextKind, string> = {
  system: "System prompt",
  tools: "Tools",
  memory: "Memory",
  file: "File",
  chat: "Chat",
  result: "Tool result",
  summary: "Summary",
};
const FREE = "__free";

const tokens = (count: number) => {
  const n = Number.isFinite(count) ? Math.max(0, count) : 0;
  if (n >= 999_500) return `${(n / 1e6).toFixed(n >= 9_950_000 ? 0 : 1).replace(/\.0$/, "")}M`;
  return n >= 100_000
    ? `${Math.round(n / 1000)}k`
    : n >= 1000
      ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`
      : String(Math.round(n));
};
const validLimit = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n > 0;

const cleanBlocks = (list: ContextBlock[] | undefined): ContextBlock[] => {
  const seen = new Map<string, number>();
  return (Array.isArray(list) ? list : []).filter(Boolean).map((b) => {
    const id = String(b.id);
    const n = (seen.get(id) ?? 0) + 1;
    seen.set(id, n);
    const kind = b.kind in KIND ? b.kind : "file";
    return {
      ...b,
      id: n > 1 ? `${id}#${n}` : id,
      kind,
      label: String(b.label ?? "").trim() || KIND[kind],
      tokens: Number.isFinite(b.tokens) ? Math.max(0, b.tokens) : 0,
    };
  });
};

const hide = (e: SyntheticEvent<HTMLElement>) => (e.currentTarget.style.display = "none");

const ITEMS = 12;

const Spinner = () => (
  <svg
    className="block size-3 flex-none motion-safe:[animation:spin_800ms_steps(8)_infinite]"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
  >
    {Array.from({ length: 8 }, (_, i) => (
      <line
        key={i}
        x1="8"
        y1="1.75"
        x2="8"
        y2="4.75"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity={1 - i * 0.11}
        transform={`rotate(${-i * 45} 8 8)`}
      />
    ))}
  </svg>
);

const MapMark = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <rect x="1.8" y="1.8" width="7" height="12.4" rx="1.6" fill="currentColor" />
    <rect x="10" y="1.8" width="4.2" height="6" rx="1.4" fill="currentColor" opacity="0.6" />
    <rect x="10" y="9" width="4.2" height="5.2" rx="1.4" fill="currentColor" opacity="0.3" />
  </svg>
);

export function ContextMap({
  blocks: liveProp,
  limit: windowSize,
  model,
  modelIcon,
  agents: agentList,
  agent,
  onAgentChange,
  compaction,
  view: viewProp,
  onViewChange,
  status,
  onSelect,
  title = "Context",
  className,
}: ContextMapProps) {
  const label = useId();
  const agents = agentList?.filter((a, i, all) => a && all.findIndex((x) => x?.id === a.id) === i);
  const current = agents?.find((a) => a.id === agent) ?? agents?.[0];
  const live = cleanBlocks(liveProp);
  const before = cleanBlocks(compaction?.before);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLSpanElement>(null);
  const listRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!menu || !list) return;
    list.style.left = "0px";
    const over =
      list.parentElement!.getBoundingClientRect().left +
      list.offsetWidth -
      (clipRect(list).right - 8);
    if (over > 0) list.style.left = `${-over}px`;
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const down = (e: PointerEvent) =>
      !menuRef.current?.contains(getEventTarget(e) as Node) && setMenu(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [menu]);

  const areaRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  useEffect(() => {
    if (!pinned) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setPinned(null);
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [pinned]);

  const [ownView, setOwnView] = useState<"before" | "after">("after");
  const view = compaction ? (viewProp ?? ownView) : "after";
  const setView = (v: "before" | "after") => {
    setOwnView(v);
    onViewChange?.(v);
  };

  useEffect(() => setOwnView("after"), [compaction]);
  const fateOf = (id: string): ContextFate =>
    compaction?.summarized?.includes(id)
      ? "summarized"
      : compaction?.dropped?.includes(id)
        ? "dropped"
        : "kept";
  const blocks = view === "before" && compaction ? before : live;
  const tipRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const used = blocks.reduce((s, b) => s + b.tokens, 0);
  const rawLimit = current?.limit ?? windowSize;
  const limit = validLimit(rawLimit) ? rawLimit : Math.max(1, used);
  const free = Math.max(0, limit - used);
  const share = used / limit;
  const level = share >= 0.95 ? "full" : share >= 0.8 ? "high" : undefined;

  const known = useRef(new Map<string, ContextBlock>());
  for (const b of blocks) known.current.set(b.id, b);

  const order = useRef<string[]>([]);
  const ids = blocks.filter((b) => b.tokens > 0).map((b) => b.id);
  {
    const next = [...order.current];
    ids.forEach((id, i) => {
      if (next.includes(id)) return;
      const prevId = ids
        .slice(0, i)
        .reverse()
        .find((x) => next.includes(x));
      next.splice(prevId ? next.indexOf(prevId) + 1 : 0, 0, id);
    });
    order.current = next;
  }
  const target = new Map<string, number>([
    ...order.current.map((id): [string, number] => [
      id,
      Math.max(0, blocks.find((b) => b.id === id)?.tokens ?? 0),
    ]),
    [FREE, free],
  ]);
  const shown = useRef(new Map<string, number>());
  const [, setFrame] = useState(0);

  const lastFrame = useRef(0);
  useEffect(() => {
    let raf = 0;
    const step = (now: number) => {
      const dt = lastFrame.current ? Math.min(64, Math.max(0, now - lastFrame.current)) : 16;
      lastFrame.current = now;
      const k = 1 - Math.exp(-dt / 110);
      let moving = false;
      let changed = false;
      for (const [id, to] of target) {
        const from = shown.current.get(id) ?? 0;
        const v = Math.abs(to - from) < 1 ? to : from + (to - from) * k;
        if (v !== to) moving = true;
        if (v !== from) changed = true;
        shown.current.set(id, v);
      }
      for (const id of [...shown.current.keys()]) {
        if (!target.has(id)) {
          shown.current.delete(id);
          changed = true;
        } else if (
          id !== FREE &&
          (target.get(id) ?? 0) === 0 &&
          (shown.current.get(id) ?? 0) === 0 &&
          order.current.includes(id)
        ) {
          order.current = order.current.filter((x) => x !== id);
          changed = true;
        }
      }
      if (changed) setFrame((f) => f + 1);
      if (moving) raf = requestAnimationFrame(step);
      else lastFrame.current = 0;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  });

  const items: Item[] = [...order.current, FREE]
    .map((id) => ({ id, value: shown.current.get(id) ?? 0 }))
    .filter((i) => i.value > 0.5);
  const rects = new Map<string, Rect>();
  if (size.w && size.h) layout(items, { x: 3, y: 3, w: size.w - 6, h: size.h - 6 }, rects);
  if (pinned && !order.current.includes(pinned)) setPinned(null);

  const showing = hover && hover !== FREE ? hover : pinned;
  const hovered = showing ? (known.current.get(showing) ?? null) : null;

  useLayoutEffect(() => {
    const tip = tipRef.current;
    const area = areaRef.current;
    const r = showing ? rects.get(showing) : undefined;
    if (!tip || !area || !r) return;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const a = area.getBoundingClientRect();
    const c = clipRect(area);
    const box = {
      l: c.left - a.left + 8,
      t: c.top - a.top + 8,
      r: c.right - a.left - 8,
      b: c.bottom - a.top - 8,
    };
    const x = Math.max(box.l, Math.min(r.x + r.w / 2 - w / 2, box.r - w));
    const above = r.y - h - 8;
    const below = r.y + r.h + 8;
    const top =
      above >= box.t
        ? above
        : below + h <= box.b
          ? below
          : Math.max(box.t, Math.min(r.y + 8, box.b - h));
    tip.style.left = `${x}px`;
    tip.style.top = `${top}px`;
  });

  return (
    <div
      data-slot="context-map"
      className={cn(
        "@container relative box-border w-full min-w-0 font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased",
        className,
      )}
    >
      <header
        data-slot="context-map-bar"
        className="mb-4 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
      >
        <span className="grid w-4 flex-none place-items-center text-info">
          <MapMark />
        </span>
        <span
          className="min-w-0 flex-[0_1_auto] truncate font-medium text-foreground"
          id={label}
          title={title}
        >
          {title}
        </span>
        {current ? (
          <span className="relative inline-flex min-w-0" ref={menuRef}>
            <button
              type="button"
              data-slot="context-map-agent"
              className="group/agent -my-1 inline-flex h-7 min-w-0 cursor-pointer items-center gap-[7px] rounded-md border-0 bg-card ps-2 pe-1.5 font-inherit text-inherit shadow-xs ring-1 ring-border/70 transition-shadow duration-150 hover:shadow-card hover:ring-input aria-expanded:shadow-card aria-expanded:ring-input focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-9 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent]"
              aria-haspopup="menu"
              aria-expanded={menu}
              title={current.name}
              onClick={() => setMenu((m) => !m)}
            >
              {current.icon && (
                <span
                  className="grid size-3.5 flex-none place-items-center [&>img]:size-3.5 [&>img]:object-contain [&>svg]:size-3.5"
                  aria-hidden="true"
                  onErrorCapture={hide}
                >
                  {current.icon}
                </span>
              )}
              <span className="min-w-0 truncate text-foreground/75">{current.name}</span>
              {validLimit(current.limit) && (
                <span className="h-[18px] flex-none rounded-[4px] bg-muted/75 px-1.5 text-[11px] leading-[18px] font-medium tabular-nums text-foreground/75">
                  {tokens(limit)}
                </span>
              )}
              <svg
                className="-ms-0.5 block size-3 flex-none text-muted-foreground transition-transform duration-[180ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] group-aria-expanded/agent:rotate-180 motion-reduce:transition-none"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="m3.5 4.75 2.5 2.5 2.5-2.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            {menu && (
              <span
                ref={listRef}
                data-slot="context-map-menu"
                className="absolute left-0 top-[calc(100%+6px)] z-6 grid w-[250px] gap-px rounded-lg bg-popover p-1 shadow-float ring-1 ring-border/80 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[160ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                role="menu"
              >
                {agents!.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={a.id === current.id}
                    className="flex w-full cursor-pointer items-center gap-[9px] rounded-[7px] border-0 bg-transparent py-1.5 ps-1.5 pe-2 font-inherit text-start text-inherit hover:bg-muted/75 aria-checked:bg-muted/75 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:py-2.5 [-webkit-tap-highlight-color:transparent]"
                    onClick={() => {
                      setMenu(false);
                      if (a.id !== current.id) onAgentChange?.(a.id);
                    }}
                  >
                    <span
                      className="grid size-6 flex-none place-items-center rounded-sm bg-card shadow-xs ring-1 ring-border/70 [&>img]:size-3.5 [&>img]:object-contain [&>svg]:size-[13px]"
                      aria-hidden="true"
                      onErrorCapture={hide}
                    >
                      {a.icon}
                    </span>
                    <span
                      className="grid min-w-0 flex-1"
                      title={[a.name, a.model].filter(Boolean).join(" · ")}
                    >
                      <span className="truncate text-[13px] leading-[17px] font-medium text-popover-foreground">
                        {a.name}
                      </span>
                      {a.model && (
                        <span className="truncate text-[11.5px] leading-[15px] text-muted-foreground">
                          {a.model}
                        </span>
                      )}
                    </span>
                    {validLimit(a.limit) && (
                      <span className="h-[18px] flex-none rounded-[4px] bg-muted/75 px-1.5 text-[11px] leading-[18px] font-medium tabular-nums text-foreground/75">
                        {tokens(a.limit)}
                      </span>
                    )}
                  </button>
                ))}
              </span>
            )}
          </span>
        ) : (
          (model || modelIcon) && (
            <span className="inline-flex min-w-0 items-center gap-[7px]" title={model}>
              {modelIcon && (
                <span
                  className="grid size-5 flex-none place-items-center rounded-[5px] bg-card shadow-xs ring-1 ring-border/70 [&>img]:size-3.5 [&>img]:object-contain [&>svg]:size-[11px]"
                  aria-hidden="true"
                  onErrorCapture={hide}
                >
                  {modelIcon}
                </span>
              )}
              {model && <span className="min-w-0 truncate text-foreground/75">{model}</span>}
              {validLimit(rawLimit) && (
                <span className="h-[18px] flex-none rounded-[4px] bg-muted/75 px-1.5 text-[11px] leading-[18px] font-medium tabular-nums text-foreground/75">
                  {tokens(limit)}
                </span>
              )}
            </span>
          )
        )}
        {status && (
          <span
            data-slot="context-map-status"
            className="inline-flex h-5 max-w-full min-w-0 flex-none items-center gap-[5px] overflow-hidden rounded-sm bg-success-soft ps-1.5 pe-[7px] text-[11.5px] font-medium whitespace-nowrap text-success motion-safe:[animation:fade-in_240ms_ease_both] forced-colors:border forced-colors:border-[CanvasText]"
            key={status}
            title={status}
          >
            <Spinner />
            <span className="min-w-0 truncate">{status}</span>
          </span>
        )}
        <span
          data-slot="context-map-summary"
          className="ms-auto flex items-center gap-2.5 text-xs leading-4 whitespace-nowrap tabular-nums text-muted-foreground @max-[480px]:ms-0 @max-[480px]:min-h-6 @max-[480px]:basis-full @max-[480px]:justify-between"
        >
          {compaction && (
            <span
              data-slot="context-map-compare"
              className="-my-0.5 inline-flex flex-none gap-px rounded-[7px] bg-muted/75 p-0.5 motion-safe:[animation:fade-in_280ms_ease_both] @max-[480px]:order-2 @max-[480px]:ms-auto"
              role="group"
              aria-label="Compaction"
            >
              {(["before", "after"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  className="h-5 cursor-pointer rounded-[5px] border-0 bg-transparent px-[9px] font-inherit text-[11.5px] font-medium text-muted-foreground transition-[background-color,color,box-shadow] duration-150 hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-7 motion-reduce:transition-none forced-colors:aria-pressed:border forced-colors:aria-pressed:border-[CanvasText] [-webkit-tap-highlight-color:transparent]"
                  onClick={() => setView(v)}
                >
                  {v === "before" ? "Before" : "After"}
                </button>
              ))}
            </span>
          )}
          <span>
            <b className="bg-[linear-gradient(90deg,var(--foreground)_0%,var(--foreground)_38%,color-mix(in_srgb,var(--foreground)_30%,var(--card))_50%,var(--foreground)_62%,var(--foreground)_100%)] bg-[length:300%_100%] bg-clip-text font-medium text-transparent motion-safe:[animation:shimmer_1100ms_linear_infinite] motion-reduce:bg-none motion-reduce:text-foreground">
              {tokens(used)}
            </b>{" "}
            / {tokens(limit)}
          </span>
          <span className={pctVariants({ level: level ?? "normal" })} data-level={level}>
            {Math.round(share * 100)}%
          </span>
        </span>
      </header>

      <div
        ref={areaRef}
        data-slot="context-map-area"
        className="relative h-[280px] rounded-lg bg-card p-0 shadow-card ring-1 ring-border/70 @max-[480px]:h-[240px] forced-colors:border forced-colors:border-[CanvasText]"
        role="list"
        aria-labelledby={label}
        onMouseLeave={() => setHover(null)}
      >
        {items.map((it) => {
          const r = rects.get(it.id);
          if (!r) return null;
          const b = known.current.get(it.id);
          const isFree = it.id === FREE;
          const name = r.w >= 54 && r.h >= 28;
          const second = name && r.h >= 44;
          const kind = second && r.w >= 120;
          const isInBefore = before.some((x) => x.id === it.id);
          const fate =
            isFree || !compaction
              ? undefined
              : view === "before"
                ? isInBefore
                  ? fateOf(it.id)
                  : undefined
                : it.id === compaction.summary
                  ? "summary"
                  : undefined;
          const isPinned = pinned === it.id;
          const isDim = !!hover && hover !== it.id;
          const tileVars = !isFree && b ? KIND_VARS[b.kind] : undefined;

          return (
            <div
              key={it.id}
              role="listitem"
              data-slot="context-map-tile"
              className={cn(
                "absolute top-0 left-0 h-[max(0px,calc(var(--h)-3px))] w-[max(0px,calc(var(--w)-3px))] overflow-hidden [border-radius:min(6px,calc(var(--w)/4),calc(var(--h)/4))] [transform:translate(calc(var(--x)+1.5px),calc(var(--y)+1.5px))] transition-[opacity,background-color] duration-200 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                isFree
                  ? "cursor-default bg-[repeating-linear-gradient(135deg,transparent_0_6px,color-mix(in_srgb,var(--foreground)_4%,transparent)_6px_7px)] shadow-[inset_0_0_0_0.5px_var(--input)] outline-1 outline-dashed -outline-offset-[3px] outline-input"
                  : "cursor-pointer bg-[var(--k-bg)] shadow-[inset_0_0_0_0.5px_var(--k-edge)]",
                isDim && "saturate-50",
                fate === "summarized" &&
                  "shadow-none outline-[1.5px] outline-dashed -outline-offset-[1.5px] outline-[color-mix(in_srgb,var(--k-ink)_55%,transparent)]",
                fate === "dropped" &&
                  "grayscale outline outline-dashed outline-border -outline-offset-1",
                fate === "summary" && "shadow-[inset_0_0_0_1px_var(--k-edge)]",
                isPinned && "shadow-[inset_0_0_0_1.5px_var(--k-ink)]",
                fate === "summarized" && isPinned && "outline-solid",
              )}
              data-kind={isFree ? "free" : b?.kind}
              data-fate={fate}
              data-dim={isDim ? "" : undefined}
              data-pinned={isPinned ? "" : undefined}
              style={
                {
                  ...tileVars,
                  "--x": `${r.x}px`,
                  "--y": `${r.y}px`,
                  "--w": `${r.w}px`,
                  "--h": `${r.h}px`,
                } as CSSProperties
              }
              aria-label={
                isFree
                  ? `Free – ${tokens(it.value)} tokens`
                  : `${b?.label}, ${KIND[b!.kind]} – ${tokens(it.value)} tokens`
              }
              onMouseEnter={() => setHover(it.id)}
              onClick={() => {
                if (isFree) return onSelect?.(null);
                setPinned((p) => (p === it.id ? null : it.id));
                onSelect?.(b ?? null);
              }}
            >
              {view === "before" &&
                isInBefore &&
                fateOf(it.id) === "summarized" &&
                r.w >= 40 &&
                r.h >= 28 && (
                  <span
                    className="pointer-events-none absolute top-1.5 right-1.5 z-1 grid size-[18px] place-items-center rounded-[5px] bg-muted/75 text-muted-foreground motion-safe:[animation:fade-in_240ms_ease_both] [&>svg]:size-[11px]"
                    title="Summarized – click for more"
                    aria-hidden="true"
                  >
                    <Folded />
                  </span>
                )}
              <span
                className="pointer-events-none absolute top-[7px] right-0 left-[9px] grid min-w-0"
                aria-hidden="true"
              >
                <span
                  className={cn(
                    "overflow-hidden text-xs leading-4 font-medium whitespace-nowrap transition-opacity duration-[220ms] [mask-image:linear-gradient(90deg,#000_calc(100%-22px),transparent_calc(100%-4px))] motion-reduce:transition-none",
                    "text-muted-foreground",
                    name ? "opacity-100" : "opacity-0",
                    fate === "dropped" && "line-through",
                  )}
                  data-show={name ? "" : undefined}
                >
                  {b?.icon && !isFree && (
                    <span
                      className="me-[5px] inline-flex align-[-2px] [&>img]:size-3.5 [&>img]:object-contain [&>svg]:size-3 [&>svg]:rounded-[3px]"
                      onErrorCapture={hide}
                    >
                      {b.icon}
                    </span>
                  )}
                  {isFree ? "Free" : b?.label}
                </span>
                <span
                  className={cn(
                    "overflow-hidden text-[11.5px] leading-[15px] whitespace-nowrap tabular-nums transition-opacity duration-[220ms] [mask-image:linear-gradient(90deg,#000_calc(100%-22px),transparent_calc(100%-4px))] motion-reduce:transition-none",
                    "text-muted-foreground",
                    second ? "opacity-100" : "opacity-0",
                  )}
                  data-show={second ? "" : undefined}
                >
                  {tokens(target.get(it.id) || it.value)}
                  {!isFree && b && (
                    <span
                      className={cn(
                        "transition-opacity duration-[220ms] motion-reduce:transition-none",
                        kind ? "opacity-100" : "opacity-0",
                      )}
                      data-show={kind ? "" : undefined}
                    >
                      {" "}
                      {view === "before" && isInBefore ? (
                        <Roll k={fateOf(it.id)}>
                          <span data-fate={fateOf(it.id)}>{TILE_FATE[fateOf(it.id)]}</span>
                        </Roll>
                      ) : (
                        <Roll k="kind">· {KIND[b.kind]}</Roll>
                      )}
                    </span>
                  )}
                </span>
              </span>
            </div>
          );
        })}

        {hovered && (
          <div
            ref={tipRef}
            data-slot="context-map-tooltip"
            className="pointer-events-none absolute top-0 left-0 z-5 grid w-max max-w-[300px] gap-0.5 rounded-lg bg-popover px-3 pt-[9px] pb-2.5 shadow-float ring-1 ring-border/80 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[160ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
            key={hovered.id}
            role="tooltip"
          >
            <span className="flex min-w-0 items-start gap-[7px]">
              {hovered.icon ? (
                <span
                  className="grid size-[18px] flex-none place-items-center rounded-[5px] bg-card text-foreground shadow-xs ring-1 ring-border/70 [&>img]:size-3.5 [&>img]:object-contain [&>svg]:size-2.5"
                  aria-hidden="true"
                  onErrorCapture={hide}
                >
                  {hovered.icon}
                </span>
              ) : (
                <span
                  className="mt-[5px] size-[9px] flex-none rounded-[2.5px] bg-[var(--k-bg)] shadow-[inset_0_0_0_0.5px_var(--k-edge)]"
                  style={KIND_VARS[hovered.kind]}
                  data-kind={hovered.kind}
                  aria-hidden="true"
                />
              )}
              <span className="line-clamp-3 wrap-anywhere font-medium text-popover-foreground">
                {hovered.label}
              </span>
            </span>
            <span className="text-xs leading-4 tabular-nums text-muted-foreground">
              {KIND[hovered.kind]} · {tokens(hovered.tokens)} tokens ·{" "}
              {(Math.round((hovered.tokens / limit) * 1000) / 10).toLocaleString("en-US")}%
            </span>
            {hovered.detail && (
              <span className="line-clamp-4 wrap-anywhere text-[12.5px] leading-[18px] text-foreground/75">
                {hovered.detail}
              </span>
            )}
            {compaction && view === "before" && before.some((x) => x.id === hovered.id) && (
              <span
                className={cn(
                  "mt-1 flex items-center gap-1.5 text-xs leading-4 font-medium [&>svg]:size-3 [&>svg]:flex-none",
                  fateOf(hovered.id) === "summarized"
                    ? "text-success"
                    : fateOf(hovered.id) === "dropped"
                      ? "text-muted-foreground"
                      : "text-foreground/75",
                )}
                data-fate={fateOf(hovered.id)}
              >
                {(() => {
                  const FateIcon = FATE_ICON[fateOf(hovered.id)];
                  return <FateIcon />;
                })()}
                {fateOf(hovered.id) === "summarized"
                  ? "Folded into the summary"
                  : fateOf(hovered.id) === "dropped"
                    ? "Dropped when it compacted"
                    : "Kept as it was"}
              </span>
            )}
            {compaction && view === "after" && hovered.id === compaction.summary && (
              <span
                className="mt-1 flex items-center gap-1.5 text-xs leading-4 font-medium text-success [&>svg]:size-3 [&>svg]:flex-none"
                data-fate="summary"
              >
                <Folded />
                {(() => {
                  const from = before.filter((b) => compaction.summarized?.includes(b.id));
                  return `From ${from.length.toLocaleString("en-US")} ${from.length === 1 ? "block" : "blocks"}, ${tokens(from.reduce((t, b) => t + b.tokens, 0))} before`;
                })()}
              </span>
            )}
            {Array.isArray(hovered.items) && hovered.items.length > 0 && (
              <ul className="mt-[7px] mb-0 grid list-none grid-cols-[repeat(2,minmax(0,max-content))] gap-x-4 gap-y-1.5 border-t border-border/70 p-0 pt-2">
                {hovered.items
                  .slice(0, hovered.items.length > ITEMS ? ITEMS - 1 : ITEMS)
                  .map((item, i) => (
                    <li
                      key={i}
                      className="flex min-w-0 items-center gap-[7px] text-xs leading-[18px] whitespace-nowrap text-foreground/75"
                    >
                      {item?.icon && (
                        <span
                          className="grid size-[18px] flex-none place-items-center rounded-[5px] bg-card text-foreground shadow-xs ring-1 ring-border/70 [&>img]:size-3.5 [&>img]:object-contain [&>svg]:size-2.5"
                          aria-hidden="true"
                          onErrorCapture={hide}
                        >
                          {item.icon}
                        </span>
                      )}
                      <span className="min-w-0 truncate">{item?.label}</span>
                    </li>
                  ))}
                {hovered.items.length > ITEMS && (
                  <li className="flex min-w-0 items-center text-xs leading-[18px] whitespace-nowrap text-muted-foreground">
                    +{(hovered.items.length - ITEMS + 1).toLocaleString("en-US")} more
                  </li>
                )}
              </ul>
            )}
          </div>
        )}
      </div>

      {compaction !== undefined && (
        <Fates compaction={compaction && { ...compaction, before }} after={live} />
      )}
    </div>
  );
}

function Roll({ k, children, className }: { k: string; children: ReactNode; className?: string }) {
  const last = useRef({ k, node: children });
  const [out, setOut] = useState<{ k: string; node: ReactNode } | null>(null);
  if (last.current.k !== k) {
    const gone = last.current;
    last.current = { k, node: children };
    setOut(gone);
  } else last.current.node = children;
  useEffect(() => {
    if (!out) return;
    const id = window.setTimeout(() => setOut(null), 360);
    return () => clearTimeout(id);
  }, [out]);
  return (
    <span className={cn("inline-grid overflow-hidden align-top [&>*]:[grid-area:1/1]", className)}>
      {out && (
        <span
          className="pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-top-2 motion-safe:animation-duration-[300ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
          key={`out-${out.k}`}
          aria-hidden="true"
        >
          {out.node}
        </span>
      )}
      <span
        className={cn(
          out &&
            "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:animation-duration-[340ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
        )}
        key={k}
        data-rolling={out ? "" : undefined}
      >
        {children}
      </span>
    </span>
  );
}

function Fates({
  compaction,
  after,
}: {
  compaction: ContextCompaction | null;
  after: ContextBlock[];
}) {
  const baseFates =
    "mt-2.5 mb-0 flex min-h-4 flex-wrap items-center gap-x-4 gap-y-1 text-xs leading-4 tabular-nums @max-[480px]:min-h-9 @max-[480px]:content-start";

  if (!compaction)
    return (
      <div data-slot="context-map-fates" className="grid">
        <Roll k="none" className="grid">
          <p className={cn(baseFates, "text-muted-foreground/65")}>
            Not compacted yet – once it is, compare before and after here.
          </p>
        </Roll>
      </div>
    );
  const sum = (list: ContextBlock[]) => list.reduce((t, b) => t + Math.max(0, b.tokens), 0);
  const of = (fate: ContextFate) =>
    compaction.before.filter(
      (b) =>
        (compaction.summarized?.includes(b.id)
          ? "summarized"
          : compaction.dropped?.includes(b.id)
            ? "dropped"
            : "kept") === fate,
    );
  const kept = of("kept");
  const summarized = of("summarized");
  const dropped = of("dropped");
  const summary = after.find((b) => b.id === compaction.summary);
  return (
    <div data-slot="context-map-fates" className="grid">
      <Roll k="done" className="grid">
        <p
          className={cn(baseFates, "text-muted-foreground [&_b]:font-medium [&_b]:text-foreground")}
        >
          <b>
            {tokens(sum(compaction.before))} → {tokens(sum(after))}
          </b>
          <span
            className="inline-flex items-center gap-1.5 whitespace-nowrap before:size-2 before:flex-none before:rounded-[2.5px] before:bg-foreground/6 before:shadow-[inset_0_0_0_1px_var(--border)] before:content-['']"
            data-fate="kept"
          >
            {kept.length} kept · {tokens(sum(kept))}
          </span>
          {summarized.length > 0 && (
            <span
              className="inline-flex items-center gap-1.5 whitespace-nowrap before:size-2 before:flex-none before:rounded-[2.5px] before:outline-1 before:outline-dashed before:-outline-offset-1 before:outline-muted-foreground before:content-['']"
              data-fate="summarized"
            >
              {summarized.length} summarized · {tokens(sum(summarized))}
              {summary && <> into {tokens(summary.tokens)}</>}
            </span>
          )}
          {dropped.length > 0 && (
            <span
              className="inline-flex items-center gap-1.5 whitespace-nowrap before:size-2 before:flex-none before:rounded-[2.5px] before:bg-foreground/6 before:opacity-45 before:shadow-[inset_0_0_0_1px_var(--border)] before:content-['']"
              data-fate="dropped"
            >
              {dropped.length} dropped · {tokens(sum(dropped))}
            </span>
          )}
        </p>
      </Roll>
    </div>
  );
}
