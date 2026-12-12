"use client";
import { useSchedule } from "../internal/use-schedule";

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { useRolling } from "../internal/use-rolling";

export type PickerModel = {
  id: string;
  name: string;

  description?: string;

  icon?: ReactNode;

  speed?: number;
  quality?: number;
  cost?: number;

  latencyMs?: number;

  pricePerM?: number;
};

export type ModelEffort = "low" | "medium" | "high";

export type ModelPickerProps = {
  models: PickerModel[];

  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;

  thinking?: boolean;
  defaultThinking?: boolean;
  onThinkingChange?: (on: boolean) => void;

  webSearch?: boolean;
  defaultWebSearch?: boolean;
  onWebSearchChange?: (on: boolean) => void;

  effort?: ModelEffort;
  defaultEffort?: ModelEffort;
  onEffortChange?: (effort: ModelEffort) => void;

  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;

  align?: "start" | "end";

  side?: "bottom" | "top";
  className?: string;
};

const EFFORTS: { id: ModelEffort; label: string }[] = [
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
];

const THINK_FACTOR: Record<ModelEffort, number> = { low: 1.6, medium: 2.5, high: 4 };
const STRENGTHS = [
  { key: "speed", label: "Speed" },
  { key: "quality", label: "Quality" },
  { key: "cost", label: "Cost" },
] as const;

const clamp = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(5, Math.round(n))) : 0);
const pad = (n: number) => String(n).padStart(2, "0");

const seconds = (ms: number) => {
  const s = Math.max(0, ms) / 1000;
  if (s < 60) return `${s.toFixed(1)}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${pad(Math.floor(s % 60))}s`;
  return `${Math.floor(m / 60)}h ${pad(m % 60)}m`;
};

const dollars = (n: number, target: number) => {
  if (target > 0 && target < 0.01) return "<$0.01";
  const digits = Number.isInteger(target) ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);
};

const finite = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? n : undefined);

const initial = (name: string) => (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "").toUpperCase();

function Swap({
  id,
  multiline,
  children,
}: {
  id: string;
  multiline?: boolean;
  children: ReactNode;
}) {
  type Line = { id: string; node: ReactNode };
  const last = useRef<Line>({ id, node: children });
  const [shownId, setShownId] = useState(id);
  const [out, setOut] = useState<Line | null>(null);
  if (shownId !== id) {
    setShownId(id);
    setOut(last.current);
  }
  last.current = { id, node: children };
  useEffect(() => {
    if (!out) return;
    const timer = window.setTimeout(() => setOut(null), 260);
    return () => window.clearTimeout(timer);
  }, [out]);
  const itemClass = multiline
    ? "[grid-area:1/1] min-w-0 line-clamp-2 whitespace-normal text-clip [overflow-wrap:anywhere]"
    : "[grid-area:1/1] min-w-0 truncate";
  return (
    <span className="grid min-w-0">
      {out && (
        <span
          key={`out-${out.id}`}
          className={cn(
            itemClass,
            "motion-safe:animate-out motion-safe:fade-out-0 motion-safe:blur-out-2 motion-safe:animation-duration-[220ms] motion-safe:ease-out motion-safe:fill-mode-both",
          )}
          data-out=""
          aria-hidden="true"
        >
          {out.node}
        </span>
      )}
      <span
        key={id}
        className={cn(
          itemClass,
          "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-2 motion-safe:animation-duration-[320ms] motion-safe:ease-out motion-safe:fill-mode-both",
        )}
        dir="auto"
      >
        {children}
      </span>
    </span>
  );
}

const line = {
  stroke: "currentColor",
  strokeWidth: 1.2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;
const ChevronIcon = () => (
  <svg
    className="-ms-0.5 block flex-none text-muted-foreground transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0.24,1)] group-data-[open]/mdpc:rotate-180 motion-reduce:transition-none"
    width="14"
    height="14"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
  >
    <path d="m3 4.5 3 3 3-3" {...line} />
  </svg>
);
const CheckIcon = () => (
  <svg
    className="block flex-none text-info motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
    width="16"
    height="16"
    viewBox="0 0 14 14"
    fill="none"
    aria-hidden="true"
  >
    <path d="m3.4 7.3 2.4 2.4 4.8-5.2" {...line} strokeWidth={1.3} />
  </svg>
);
const ThinkIcon = () => (
  <svg
    className="block flex-none"
    width="16"
    height="16"
    viewBox="0 0 14 14"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M5.3 10.6h3.4M5.8 12.3h2.4M7 1.7a3.9 3.9 0 0 0-2.3 7c.4.3.6.7.6 1.1v.1h3.4v-.1c0-.4.2-.8.6-1.1A3.9 3.9 0 0 0 7 1.7Z"
      {...line}
    />
  </svg>
);
const GlobeIcon = () => (
  <svg
    className="block flex-none"
    width="16"
    height="16"
    viewBox="0 0 14 14"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="7" cy="7" r="5.3" {...line} />
    <path
      d="M1.9 7h10.2M7 1.7c1.4 1.5 2 3.3 2 5.3s-.6 3.8-2 5.3c-1.4-1.5-2-3.3-2-5.3s.6-3.8 2-5.3Z"
      {...line}
    />
  </svg>
);

function Glyph({ model, inTrigger }: { model: PickerModel; inTrigger?: boolean }) {
  return (
    <span
      data-slot="model-picker-glyph"
      className={cn(
        "grid flex-none place-items-center overflow-hidden rounded-[5px] border border-border/80 bg-card text-[10px] leading-none font-medium text-foreground shadow-xs dark:bg-muted",
        inTrigger
          ? "size-[18px] [&_img]:size-2.5 [&_svg]:size-2.5"
          : "size-5 [&_img]:size-3 [&_svg]:size-3 @max-[300px]:hidden",
      )}
      aria-hidden="true"
    >
      {model.icon ?? initial(model.name)}
    </span>
  );
}

type OptionProps = {
  model: PickerModel;
  index: number;
  optionId: string;
  selected: boolean;
  active: boolean;
  lit: boolean;
  onPoint: (index: number) => void;
  onPick: (index: number) => void;
};

const Option = memo(function Option({
  model: m,
  index: i,
  optionId,
  selected,
  active,
  lit,
  onPoint,
  onPick,
}: OptionProps) {
  const rated = m.speed !== undefined || m.quality !== undefined || m.cost !== undefined;
  return (
    <div
      id={optionId}
      data-slot="model-picker-option"
      role="option"
      aria-selected={selected}
      aria-description={`${m.name}${m.description ? `, ${m.description}` : ""}${rated ? `. Speed ${clamp(m.speed ?? 0)}, quality ${clamp(m.quality ?? 0)}, cost ${clamp(m.cost ?? 0)} of 5` : ""}`}
      className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-sm px-2 py-1.5 [transition:background-color_90ms_ease-out,opacity_200ms_ease] motion-reduce:transition-none [@media(pointer:coarse)]:min-h-[52px]"
      data-active={active ? "" : undefined}
      data-lit={lit ? "" : undefined}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        onPoint(i);
      }}
      onClick={() => onPick(i)}
    >
      <Glyph model={m} />
      <span className="grid min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1 font-medium text-foreground">
          <span className="min-w-0 truncate" dir="auto" title={m.name}>
            {m.name}
          </span>
          {selected && <CheckIcon />}
        </span>
        {m.description && (
          <span
            className="truncate text-xs leading-4 text-muted-foreground"
            dir="auto"
            title={m.description}
          >
            {m.description}
          </span>
        )}
      </span>
      {rated ? (
        <span className="grid flex-none grid-cols-[repeat(3,40px)] gap-2" aria-hidden="true">
          {STRENGTHS.map((s, c) => {
            const level = clamp(m[s.key] ?? 0);
            return (
              <span key={s.key} className="grid h-1 grid-cols-5 gap-0.5">
                {[0, 1, 2, 3, 4].map((k) => {
                  const on = k < level;
                  const delay = lit && on ? `${c * 70 + k * 45}ms` : undefined;
                  return (
                    <span
                      key={k}
                      className={cn(
                        "rounded-[1px] [transition:background-color_180ms_ease,transform_260ms_cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                        !on && "bg-muted forced-colors:border forced-colors:border-[GrayText]",
                        on && !lit && "bg-muted-foreground/35 forced-colors:bg-[CanvasText]",
                        on &&
                          lit &&
                          "bg-info motion-safe:animate-[scale-y_360ms_cubic-bezier(0.32,0.72,0.24,1)_both] forced-colors:bg-[Highlight]",
                      )}
                      data-on={on ? "" : undefined}
                      style={delay ? { transitionDelay: delay, animationDelay: delay } : undefined}
                    />
                  );
                })}
              </span>
            );
          })}
        </span>
      ) : (
        <span
          className="w-[136px] flex-none text-center text-xs leading-4 text-muted-foreground"
          aria-hidden="true"
        >
          Varies
        </span>
      )}
    </div>
  );
});

const toggleSwitchTrackClass =
  "relative h-4 w-[26px] flex-none rounded-[5px] bg-input/60 transition-colors duration-[220ms] ease-out data-[checked]:bg-info after:absolute after:top-0.5 after:start-0.5 after:size-3 after:rounded-[3.5px] after:bg-card after:shadow-xs after:transition-transform after:duration-[280ms] after:ease-[cubic-bezier(0.32,0.72,0.24,1)] after:content-[''] data-[checked]:after:translate-x-[10px] [&:dir(rtl)]:data-[checked]:after:-translate-x-[10px] data-[checked]:after:bg-info-foreground motion-reduce:transition-none motion-reduce:after:transition-none dark:bg-input/80 dark:after:bg-foreground forced-colors:border forced-colors:border-[ButtonText] forced-colors:data-[checked]:bg-[Highlight]";

const kbdClass =
  "grid h-5 min-w-5 place-items-center rounded-[5px] border border-border px-[5px] font-sans text-[11px] leading-4 font-medium text-muted-foreground";

export function ModelPicker({
  models,
  value,
  defaultValue,
  onChange,
  thinking,
  defaultThinking = false,
  onThinkingChange,
  webSearch,
  defaultWebSearch = false,
  onWebSearchChange,
  effort,
  defaultEffort = "medium",
  onEffortChange,
  open,
  defaultOpen = false,
  onOpenChange,
  align = "start",
  side = "bottom",
  className,
}: ModelPickerProps) {
  const schedule = useSchedule();

  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [innerValue, setInnerValue] = useState(defaultValue ?? models[0]?.id);
  const [innerThinking, setInnerThinking] = useState(defaultThinking);
  const [innerSearch, setInnerSearch] = useState(defaultWebSearch);
  const [innerEffort, setInnerEffort] = useState<ModelEffort>(defaultEffort);
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const chosenId = value ?? innerValue;
  const isThinking = thinking ?? innerThinking;
  const isSearching = webSearch ?? innerSearch;
  const effortNow = effort ?? innerEffort;
  const isOpen = open ?? innerOpen;

  const chosenIndex = Math.max(
    0,
    models.findIndex((m) => m.id === chosenId),
  );
  const chosen = models[chosenIndex];

  const [active, setActive] = useState(chosenIndex);
  const [pointing, setPointing] = useState(false);

  const [hint, setHint] = useState<"search" | null>(null);

  const lit = models[pointing ? active : chosenIndex] ?? chosen;

  const setOpen = (next: boolean, focus?: "list" | "trigger") => {
    if (next !== isOpen) {
      if (next) {
        setActive(chosenIndex);
        setPointing(false);
      } else setHint(null);
      setInnerOpen(next);
      onOpenChange?.(next);
    }

    if (focus === "list") schedule.frame(() => listRef.current?.focus({ preventScroll: true }));
    if (focus === "trigger") triggerRef.current?.focus({ preventScroll: true });
  };

  const wasOpen = useRef(isOpen);
  useEffect(() => {
    if (isOpen && !wasOpen.current) {
      setActive(chosenIndex);
      setPointing(false);
    }
    wasOpen.current = isOpen;
  }, [isOpen, chosenIndex]);

  const popRef = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    if (!isOpen) return;
    const measure = () => {
      const trigger = triggerRef.current?.getBoundingClientRect();
      const width = popRef.current?.offsetWidth ?? 0;
      if (!trigger || !width) return;
      const room = document.documentElement.clientWidth;
      const left = align === "end" ? trigger.right - width : trigger.left;
      const margin = 12;
      setShift(
        left < margin
          ? margin - left
          : left + width > room - margin
            ? Math.min(0, room - margin - (left + width))
            : 0,
      );
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [isOpen, align]);

  useEffect(() => {
    if (!isOpen) return;
    const down = (e: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(getEventTarget(e) as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  });

  const focusInside = () => rootRef.current?.contains(getActiveElement()) ?? false;

  const pick = (index: number) => {
    const m = models[index];
    if (!m) return;
    setInnerValue(m.id);
    if (m.id !== chosenId) onChange?.(m.id);
    setOpen(false, focusInside() ? "trigger" : undefined);
  };
  const toggleThinking = () => {
    setInnerThinking(!isThinking);
    onThinkingChange?.(!isThinking);
  };
  const toggleSearch = () => {
    setInnerSearch(!isSearching);
    onWebSearchChange?.(!isSearching);
  };
  const chooseEffort = (next: ModelEffort) => {
    setInnerEffort(next);
    if (next !== effortNow) onEffortChange?.(next);
  };

  const latest = useRef({ point: (_i: number) => {}, pick: (_i: number) => {} });
  latest.current.point = (i: number) => {
    setActive(i);
    setPointing(true);
  };
  latest.current.pick = (i: number) => pick(i);
  const onPoint = useCallback((i: number) => latest.current.point(i), []);
  const onPick = useCallback((i: number) => latest.current.pick(i), []);

  useEffect(() => {
    const list = listRef.current;
    const row = list?.children[active] as HTMLElement | undefined;
    if (!isOpen || !list || !row) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
  }, [active, isOpen]);

  const onTriggerKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true, "list");
    }
  };
  const onListKey = (e: KeyboardEvent) => {
    const n = models.length;
    if (!n) return;
    const move = (to: number) => {
      e.preventDefault();
      setActive(((to % n) + n) % n);
      setPointing(true);
    };
    if (e.key === "ArrowDown") move(active + 1);
    else if (e.key === "ArrowUp") move(active - 1);
    else if (e.key === "Home") move(0);
    else if (e.key === "End") move(n - 1);
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(active);
    }
  };

  const segRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const btn = segRef.current?.querySelector<HTMLElement>(`[data-effort="${effortNow}"]`);
    if (btn) setThumb({ x: btn.offsetLeft, w: btn.offsetWidth });
  }, [effortNow, isOpen, isThinking]);
  const onEffortKey = (e: KeyboardEvent) => {
    const i = EFFORTS.findIndex((x) => x.id === effortNow);
    const step =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const next = EFFORTS[(i + step + EFFORTS.length) % EFFORTS.length];
    chooseEffort(next.id);
    rootRef.current?.querySelector<HTMLElement>(`[data-effort="${next.id}"]`)?.focus();
  };
  const onRootKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !isOpen) return;
    e.stopPropagation();
    setOpen(false, "trigger");
  };

  const factor = isThinking ? THINK_FACTOR[effortNow] : 1;
  const litLatency = finite(lit?.latencyMs);
  const litPrice = finite(lit?.pricePerM);
  const latency = (litLatency ?? 0) * factor;
  const price = litPrice ?? 0;
  const rolled = useRolling({ latency, price }, 560);
  const hasStats = litLatency !== undefined || litPrice !== undefined;

  let caption: ReactNode;
  let captionKey: string;
  let spoken: string;
  if (hint === "search") {
    caption = isSearching
      ? "Looks things up on the web when it helps"
      : "Answers from what it already knows";
    captionKey = `search-${isSearching}`;
    spoken = caption as string;
  } else if (!hasStats) {
    caption = lit?.description ?? lit?.name ?? "";
    captionKey = `plain-${lit?.id}`;
    spoken = `${lit?.name ?? ""}: ${caption as string}`;
  } else {
    const parts: ReactNode[] = [];
    const words: string[] = [];
    if (litLatency !== undefined) {
      parts.push(
        <span key="l">
          ~<b className="font-medium text-foreground">{seconds(rolled.latency ?? latency)}</b> first
          token
        </span>,
      );
      words.push(`about ${seconds(latency)} to the first token`);
    }
    if (litPrice !== undefined) {
      parts.push(
        <span key="p">
          <b className="font-medium text-foreground">{dollars(rolled.price ?? price, price)}</b> / M
          tokens
        </span>,
      );
      words.push(`${dollars(price, price)} per million tokens`);
    }
    caption = parts.flatMap((p, i) =>
      i
        ? [
            <span key={`d${i}`} className="text-muted-foreground/50">
              {" "}
              ·{" "}
            </span>,
            p,
          ]
        : [p],
    );

    captionKey = "stats";
    spoken = `${lit.name}: ${words.join(", ")}`;
  }

  const activeId = models[active] ? `${uid}-opt-${active}` : undefined;

  return (
    <div
      ref={rootRef}
      data-slot="model-picker"
      className={cn(
        "group/mdpc relative inline-block max-w-full min-w-0 font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased",
        className,
      )}
      data-open={isOpen ? "" : undefined}
      data-align={align}
      data-side={side}
      onKeyDown={onRootKey}
      onBlur={(e) => {
        if (isOpen && e.relatedTarget && !rootRef.current?.contains(e.relatedTarget as Node))
          setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        data-slot="model-picker-trigger"
        className="inline-flex h-7 max-w-full cursor-pointer appearance-none items-center gap-1.5 rounded-sm border-0 bg-transparent px-1.5 font-medium whitespace-nowrap text-muted-foreground [-webkit-tap-highlight-color:transparent] transition-[background-color,color] duration-150 ease-out hover:bg-muted/60 hover:text-foreground group-data-[open]/mdpc:bg-muted/60 group-data-[open]/mdpc:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] forced-colors:border forced-colors:border-[ButtonText]"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={`${uid}-menu`}
        aria-label={`Model: ${chosen?.name ?? "none"}${isThinking ? ", extended thinking" : ""}`}
        onClick={() => setOpen(!isOpen, isOpen ? undefined : "list")}
        onKeyDown={onTriggerKey}
      >
        {chosen && <Glyph model={chosen} inTrigger />}
        <span className="grid min-w-0" title={chosen?.name}>
          <Swap id={chosen?.id ?? "none"}>{chosen?.name ?? "Choose a model"}</Swap>
        </span>
        <span
          data-slot="model-picker-flag"
          className={cn(
            "grid text-info motion-reduce:transition-none",
            isThinking
              ? "-ms-0.5 grid-cols-[1fr] opacity-100 [transition:grid-template-columns_360ms_cubic-bezier(0.32,0.72,0.24,1),margin_360ms_cubic-bezier(0.32,0.72,0.24,1),opacity_280ms_ease_80ms]"
              : "-ms-1.5 grid-cols-[0fr] opacity-0 [transition:grid-template-columns_360ms_cubic-bezier(0.32,0.72,0.24,1),margin_360ms_cubic-bezier(0.32,0.72,0.24,1),opacity_220ms_ease]",
          )}
          data-on={isThinking ? "" : undefined}
          aria-hidden="true"
        >
          <span className="min-w-0 overflow-hidden">
            <ThinkIcon />
          </span>
        </span>
        <ChevronIcon />
      </button>

      <div
        id={`${uid}-menu`}
        ref={popRef}
        data-slot="model-picker-popover"
        className={cn(
          "@container absolute z-30 w-[min(320px,calc(100vw-32px))] rounded-lg border border-border/70 bg-popover text-popover-foreground shadow-float motion-reduce:transition-none forced-colors:border-[CanvasText]",
          align === "end" ? "right-0" : "left-0",
          side === "top" ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]",
          side === "top"
            ? align === "end"
              ? "origin-bottom-right"
              : "origin-bottom-left"
            : align === "end"
              ? "origin-top-right"
              : "origin-top-left",
          isOpen
            ? "visible translate-y-0 scale-100 opacity-100 [transition:opacity_200ms_ease,transform_320ms_cubic-bezier(0.32,0.72,0.24,1),visibility_0s]"
            : cn(
                "invisible scale-[0.96] opacity-0 [transition:opacity_160ms_ease,transform_220ms_cubic-bezier(0.32,0.72,0.24,1),visibility_0s_linear_220ms]",
                side === "top" ? "translate-y-1" : "-translate-y-1",
              ),
        )}
        style={shift ? { translate: `${shift}px 0` } : undefined}
        role="dialog"
        aria-label="Model settings"
        inert={!isOpen}
      >
        <div className="p-1">
          <div
            data-slot="model-picker-head"
            className="flex h-7 items-center justify-between gap-3 px-2 pt-1 text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground uppercase"
            aria-hidden="true"
          >
            <span>Model</span>
            <span className="grid grid-cols-[repeat(3,40px)] gap-2">
              {STRENGTHS.map((s) => (
                <span key={s.key} className="flex justify-center whitespace-nowrap">
                  {s.label}
                </span>
              ))}
            </span>
          </div>

          {models.length === 0 && (
            <div className="px-2 py-3.5 text-center text-xs leading-4 text-muted-foreground">
              No models available
            </div>
          )}
          <div
            ref={listRef}
            data-slot="model-picker-list"
            className="relative grid max-h-[min(360px,50vh)] gap-0 overflow-y-auto overscroll-contain rounded-sm outline-none focus-visible:outline-none data-[pointing]:[&>[data-active]]:bg-muted data-[pointing]:[&>:not([data-active])]:opacity-55 focus-visible:[&>[data-active]]:bg-muted focus-visible:[&>[data-active]]:shadow-[inset_0_0_0_1px_var(--ring)] forced-colors:focus-visible:[&>[data-active]]:outline forced-colors:focus-visible:[&>[data-active]]:outline-1 forced-colors:focus-visible:[&>[data-active]]:outline-[Highlight]"
            role="listbox"
            aria-label="Model"
            tabIndex={0}
            aria-activedescendant={isOpen ? activeId : undefined}
            data-pointing={pointing ? "" : undefined}
            onKeyDown={onListKey}
            onPointerLeave={() => setPointing(false)}
          >
            {models.map((m, i) => (
              <Option
                key={m.id}
                model={m}
                index={i}
                optionId={`${uid}-opt-${i}`}
                selected={i === chosenIndex}
                active={i === active}
                lit={m.id === lit?.id}
                onPoint={onPoint}
                onPick={onPick}
              />
            ))}
          </div>

          <div
            data-slot="model-picker-settings"
            className="-mx-1 mt-1 border-t border-border/70 px-1 pt-1"
          >
            <button
              type="button"
              role="switch"
              aria-checked={isThinking}
              data-slot="model-picker-toggle"
              className="group/toggle flex h-8 w-full cursor-pointer appearance-none items-center gap-2.5 rounded-sm border-0 bg-transparent px-2 text-start text-foreground [-webkit-tap-highlight-color:transparent] transition-colors duration-100 ease-out hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-10"
              onClick={toggleThinking}
            >
              <span className="grid w-5 flex-none place-items-center text-muted-foreground transition-colors duration-200 group-aria-checked/toggle:text-foreground motion-reduce:transition-none">
                <ThinkIcon />
              </span>
              <span className="min-w-0 flex-1 truncate">Extended thinking</span>
              <span
                className={toggleSwitchTrackClass}
                data-checked={isThinking ? "" : undefined}
                aria-hidden="true"
              />
            </button>

            <div
              data-slot="model-picker-fold"
              className={cn(
                "grid motion-reduce:transition-none",
                isThinking
                  ? "grid-rows-[1fr] opacity-100 [transition:grid-template-rows_420ms_cubic-bezier(0.32,0.72,0.24,1),opacity_320ms_ease_100ms]"
                  : "grid-rows-[0fr] opacity-0 [transition:grid-template-rows_420ms_cubic-bezier(0.32,0.72,0.24,1),opacity_220ms_ease]",
              )}
              data-open={isThinking ? "" : undefined}
              inert={!isThinking}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="flex items-center gap-2.5 ps-[38px] pe-2 pt-0.5 pb-1.5 @max-[300px]:ps-2">
                  <span className="min-w-0 flex-1 text-muted-foreground" id={`${uid}-effort`}>
                    Effort
                  </span>
                  <div
                    ref={segRef}
                    data-slot="model-picker-effort"
                    className="relative flex flex-none gap-1"
                    role="radiogroup"
                    aria-labelledby={`${uid}-effort`}
                    style={
                      thumb
                        ? ({ "--x": `${thumb.x}px`, "--w": `${thumb.w}px` } as CSSProperties)
                        : undefined
                    }
                    onKeyDown={onEffortKey}
                  >
                    <span
                      className="pointer-events-none absolute top-0 bottom-0 left-0 rounded-[5px] bg-muted [width:var(--w,0px)] [transform:translateX(var(--x,0px))] [transition:transform_220ms_cubic-bezier(0.32,0.72,0.24,1),width_220ms_cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[Highlight]"
                      aria-hidden="true"
                    />
                    {EFFORTS.map((x) => (
                      <button
                        key={x.id}
                        type="button"
                        role="radio"
                        aria-checked={x.id === effortNow}
                        tabIndex={x.id === effortNow ? 0 : -1}
                        data-effort={x.id}
                        className="relative h-[22px] cursor-pointer appearance-none rounded-[5px] border border-border/70 bg-transparent px-[7px] text-center text-xs leading-4 font-medium text-muted-foreground [-webkit-tap-highlight-color:transparent] transition-[color,background-color] duration-150 hover:aria-[checked=false]:bg-muted/50 hover:aria-[checked=false]:text-foreground aria-checked:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[30px] [@media(pointer:coarse)]:px-2.5 forced-colors:border-[ButtonText]"
                        onClick={() => chooseEffort(x.id)}
                      >
                        {x.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isSearching}
              data-slot="model-picker-toggle"
              className="group/toggle flex h-8 w-full cursor-pointer appearance-none items-center gap-2.5 rounded-sm border-0 bg-transparent px-2 text-start text-foreground [-webkit-tap-highlight-color:transparent] transition-colors duration-100 ease-out hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-10"
              onClick={toggleSearch}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHint("search")}
              onPointerLeave={() => setHint(null)}
              onFocus={() => setHint("search")}
              onBlur={() => setHint(null)}
            >
              <span className="grid w-5 flex-none place-items-center text-muted-foreground transition-colors duration-200 group-aria-checked/toggle:text-foreground motion-reduce:transition-none">
                <GlobeIcon />
              </span>
              <span className="min-w-0 flex-1 truncate">Web search</span>
              <span
                className={toggleSwitchTrackClass}
                data-checked={isSearching ? "" : undefined}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <div
          data-slot="model-picker-footer"
          className="flex min-h-9 items-center gap-2 border-t border-border/70 py-1.5 ps-3 pe-2"
        >
          <span
            className="min-w-0 flex-1 overflow-hidden text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums"
            aria-hidden="true"
          >
            <Swap id={captionKey} multiline>
              {caption}
            </Swap>
          </span>
          <span
            className="flex flex-none gap-0.5 @max-[300px]:hidden [@media(pointer:coarse)]:hidden"
            aria-hidden="true"
          >
            <kbd className={kbdClass}>↑↓</kbd>
            <kbd className={kbdClass}>↵</kbd>
          </span>
          <span className="sr-only" aria-live="polite">
            {isOpen ? spoken : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
