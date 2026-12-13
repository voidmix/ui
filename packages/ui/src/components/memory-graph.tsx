"use client";
import { kindOf, LABEL, LOGOS } from "../internal/memory-artifacts";
import {
  type Rect,
  type Side,
  CARD_H,
  AGENT_W,
  AGENT_H,
  SPOTS,
  ANGLES,
  fillOrder,
  elbowX,
  hang,
  connect,
  wire,
  reverse,
} from "../internal/memory-layout";

import { cva } from "class-variance-authority";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";
import { COLOR as GF_COLOR, LIGHT as GF_LIGHT, shapePath } from "../internal/gradient-path";
import { CloseIcon } from "../internal/inline-icons";

export type MemoryArtifact = {
  name: string;
  kind?:
    | "sheet"
    | "csv"
    | "doc"
    | "md"
    | "pdf"
    | "image"
    | "design"
    | "calendar"
    | "mail"
    | "chat"
    | "link"
    | "folder"
    | "code"
    | "file";
  logo?: ReactNode;

  href?: string;
};

export type Memory = {
  id: string;

  text: string;

  tag?: string;

  artifact?: MemoryArtifact;

  via?: string;

  related?: string[];

  outdated?: boolean;

  replaces?: string;

  source?: string;

  learned?: number;

  uses?: number;

  disabled?: boolean;
};

export type MemoryTool = {
  id: string;
  name: string;

  logo?: ReactNode;

  access?: string;

  scope?: string;

  used?: number;

  calls?: number;

  note?: string;

  disabled?: boolean;
};

export type MemoryGraphProps = {
  agent: { id: string; name: string; subtitle?: string; logo?: ReactNode };
  memories: Memory[];

  tools?: MemoryTool[];

  recalling?: string[];

  using?: string[];
  title?: string;

  onSelect?: (memory: Memory | null) => void;

  onForget?: (memory: Memory) => void;

  onToggle?: (kind: "memory" | "tool", id: string, enabled: boolean) => void;

  catalog?: MemoryTool[];
  onAddTool?: (tool: MemoryTool) => void;

  onAddFiles?: (files: File[]) => void;

  formatDate?: (ms: number) => string;

  now?: number;
  className?: string;
};

const day = (ms: number) =>
  Number.isFinite(ms)
    ? new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : "";
const real = (n?: number): n is number => n !== undefined && Number.isFinite(n);
const ago = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

const chipVariants = cva(
  "max-w-full overflow-hidden rounded-[5px] px-1.5 py-px text-[11px] leading-4 whitespace-nowrap text-ellipsis forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      tone: {
        default: "bg-muted text-muted-foreground",
        run: "bg-info-soft text-info",
      },
    },
    defaultVariants: {
      tone: "default",
    },
  },
);

const LIVE_TEXT_CLASS =
  "bg-[linear-gradient(90deg,var(--muted-foreground)_0_35%,var(--foreground)_50%,var(--muted-foreground)_65%_100%)] bg-[position:100%_0] bg-[length:260%_100%] bg-clip-text text-transparent motion-safe:animate-[shimmer_2s_linear_infinite] motion-reduce:bg-none motion-reduce:text-muted-foreground";

const CLOSE_BTN_CLASS =
  "-my-0.5 -me-1 ms-auto grid size-[22px] flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground outline-none transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(hover:none)_and_(pointer:coarse)]:-my-2 [@media(hover:none)_and_(pointer:coarse)]:-me-2 [@media(hover:none)_and_(pointer:coarse)]:ms-auto [@media(hover:none)_and_(pointer:coarse)]:size-8 motion-reduce:transition-none";

const CARD_LINK_CLASS =
  "m-0 inline-flex max-w-full min-w-0 cursor-pointer items-center overflow-hidden rounded-[5px] border-0 bg-muted px-[7px] py-px font-inherit text-[11px] leading-4 whitespace-nowrap text-ellipsis text-foreground outline-none transition-colors duration-150 hover:bg-foreground/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[old]:text-muted-foreground motion-reduce:transition-none";

const NODE_BASE_CLASS =
  "relative m-0 grid w-full overflow-hidden rounded-md border-0 bg-card font-inherit text-left text-foreground shadow-card ring-1 ring-border/70 outline-none [transition:box-shadow_200ms_ease,background-color_200ms_ease,opacity_360ms_cubic-bezier(0.32,0.72,0.24,1),transform_420ms_cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[linked]:shadow-card data-[linked]:ring-input data-[open]:shadow-card data-[open]:ring-info/60 data-[hot]:bg-[color-mix(in_srgb,var(--info)_7%,var(--card))] data-[hot]:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--info)_50%,transparent),0_0_0_2px_color-mix(in_srgb,var(--info)_9%,transparent)] data-[rising]:scale-[0.96] data-[rising]:opacity-0 data-[off]:opacity-[0.38] data-[off]:hover:opacity-60 data-[off]:data-[open]:opacity-60 [&>*:not([data-slot='memory-graph-floor'])]:relative [&>*:not([data-slot='memory-graph-floor'])]:z-1 forced-colors:border forced-colors:border-[CanvasText]";

const AgentMark = ({ id, busy }: { id: string; busy: boolean }) => (
  <span
    className="grid size-4 grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]"
    data-busy={busy ? "" : undefined}
  >
    {pixelPattern(id).map((on, i) => (
      <i
        key={i}
        data-on={on ? "" : undefined}
        className={cn(
          "rounded-[0.8px] bg-info",
          on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
          busy && "motion-safe:[animation:blink_1.2s_ease-in-out_infinite_both]",
        )}
        style={{ animationDelay: `${WAVE[i]}ms` }}
      />
    ))}
  </span>
);

const ArtifactLogo = ({ a, className }: { a: MemoryArtifact; className?: string }) => (
  <span
    data-slot="memory-graph-file"
    className={cn("grid size-4 flex-none place-items-center [&>svg]:size-4", className)}
    aria-hidden="true"
  >
    {a.logo ?? LOGOS[kindOf(a)]}
  </span>
);

const ToolMark = ({ t }: { t: MemoryTool }) =>
  t.logo ? (
    <>{t.logo}</>
  ) : (
    <span
      data-slot="memory-graph-letter"
      className="grid size-full min-h-3.5 min-w-3.5 place-items-center rounded-[4px] bg-muted text-[9px] font-semibold leading-none text-muted-foreground"
    >
      {Array.from(t.name.trim())[0]?.toUpperCase() ?? "?"}
    </span>
  );

function Card({
  anchor,
  bounds,
  label,
  onClose,
  kind,
  children,
}: {
  anchor: HTMLElement;
  bounds: { current: HTMLElement | null };
  label: string;
  onClose: (back?: boolean) => void;
  kind?: "add";
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      el.showPopover?.();
    } catch {
      // ignore if already open or unsupported
    }
    const put = () => {
      const a = anchor.getBoundingClientRect();
      const box = (bounds.current ?? document.body).getBoundingClientRect();
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const lo = Math.max(8, box.left);
      const hi = Math.min(window.innerWidth - 8, box.right);

      const gap = kind === "add" ? 6 : 8;
      const below = a.bottom + gap + h <= window.innerHeight - 8 || a.top - gap - h < 8;
      const top = below ? a.bottom + gap : a.top - gap - h;
      let left = a.left + a.width / 2 - w / 2;
      left = Math.min(Math.max(left, lo), Math.max(lo, hi - w));
      el.style.left = `${Math.round(left)}px`;
      el.style.top = `${Math.round(top)}px`;
      el.toggleAttribute("data-up", !below);
    };
    put();
    const ro = new ResizeObserver(put);
    ro.observe(el);
    window.addEventListener("scroll", put, true);
    window.addEventListener("resize", put);
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", put, true);
      window.removeEventListener("resize", put);
      try {
        el.hidePopover?.();
      } catch {
        // ignore if already closed or unsupported
      }
    };
  }, [anchor, bounds, kind]);

  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element;
      if (
        ref.current?.contains(t) ||
        anchor.contains(t) ||
        t.closest?.(
          '[data-slot="memory-graph-mem"], [data-slot="memory-graph-tool"], [data-slot="memory-graph-agent"], [data-slot="memory-graph-more"]',
        )
      )
        return;
      onClose();
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [anchor, onClose]);
  return (
    <div
      ref={ref}
      popover="manual"
      role="dialog"
      tabIndex={-1}
      aria-label={label}
      data-slot="memory-graph-card"
      className={cn(
        "fixed inset-auto m-0 overflow-visible rounded-md border-0 bg-popover font-sans text-[12px] leading-4 text-left text-muted-foreground antialiased ring-1 ring-border focus:outline-none [&:not(:popover-open)]:hidden motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1 data-[up]:motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
        kind === "add"
          ? "w-auto p-0.5 shadow-card data-[wide]:w-[min(264px,calc(100vw-24px))] data-[wide]:px-2 data-[wide]:pt-2 data-[wide]:pb-[9px]"
          : "w-[min(272px,calc(100vw-24px))] px-2.5 pt-2.5 pb-[11px] shadow-float",
      )}
      data-kind={kind}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose(true);
        }
      }}
    >
      {children}
    </div>
  );
}

const TrashIcon = () => (
  <svg
    className="block flex-none"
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
    <path d="M4 7h16M9 7V5h6v2M6.5 7l.8 12a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12M10 11v6M14 11v6" />
  </svg>
);
const OpenIcon = () => (
  <svg
    className="block flex-none"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
  </svg>
);

const LIGHT = 44;
const LAYERS = 8;
function Light({ d, onArrive, onDone }: { d: string; onArrive: () => void; onDone: () => void }) {
  const refs = useRef<(SVGPathElement | null)[]>([]);
  const arrive = useRef(onArrive);
  arrive.current = onArrive;
  const done = useRef(onDone);
  done.current = onDone;
  useLayoutEffect(() => {
    const layer = refs.current.filter(Boolean) as SVGPathElement[];
    const len = layer[0]?.getTotalLength() ?? 0;
    if (!len) {
      arrive.current();
      done.current();
      return;
    }
    const ms = Math.max(520, Math.min(1300, 380 + len * 1.6));
    const anims = layer.map((el, k) => {
      const l = (LIGHT * (LAYERS - k)) / LAYERS;
      el.style.strokeDasharray = `${l} ${len + LIGHT * 2}`;

      const at = (c: number) => -(c - l / 2);
      return el.animate(
        [{ strokeDashoffset: at(-LIGHT / 2) }, { strokeDashoffset: at(len + LIGHT / 2) }],
        {
          duration: ms,
          easing: "cubic-bezier(0.45, 0, 0.3, 1)",
          fill: "both",
        },
      );
    });

    const t = window.setTimeout(() => arrive.current(), ms * 0.88);
    anims[anims.length - 1].onfinish = () => done.current();
    return () => {
      window.clearTimeout(t);
      anims.forEach((a) => a.cancel());
    };
  }, []);
  return (
    <g>
      {Array.from({ length: LAYERS }, (_, k) => (
        <path
          key={k}
          ref={(el) => {
            refs.current[k] = el;
          }}
          d={d}
          className="fill-none stroke-info [stroke-width:1.5] [stroke-linecap:butt] [stroke-opacity:0.2] [filter:drop-shadow(0_0_1.5px_color-mix(in_srgb,var(--info)_30%,transparent))]"
        />
      ))}
    </g>
  );
}

const FLOOR = 950;

const FLOOR_EDGE = 208;
const floorPx = (n: number) => `${((n * FLOOR_EDGE) / 2200).toFixed(2)}px`;

function Floor({ side }: { side: Side }) {
  const id = `mgc-gf-${useId().replace(/[^\w-]/g, "")}`;
  const floorRef = useRef<HTMLSpanElement>(null);
  const colorBleedRef = useRef<HTMLSpanElement>(null);
  const lightBleedRef = useRef<HTMLSpanElement>(null);
  const color = useRef<SVGPathElement>(null);
  const light = useRef<SVGPathElement>(null);

  useEffect(() => {
    if (reduced()) return;
    const anims: Animation[] = [];
    if (floorRef.current)
      anims.push(
        floorRef.current.animate([{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], {
          duration: FLOOR,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "both",
        }),
      );
    if (colorBleedRef.current)
      anims.push(
        colorBleedRef.current.animate(
          [
            { transform: "translate(0, 0) scale(1, 1)" },
            { transform: `translate(${floorPx(-120)}, ${floorPx(-860)}) scale(1.08, 2)` },
          ],
          { duration: FLOOR, easing: "ease-in-out", fill: "both" },
        ),
      );
    if (lightBleedRef.current)
      anims.push(
        lightBleedRef.current.animate(
          [
            { transform: "translate(0, 0) scale(1, 1)" },
            { transform: `translate(${floorPx(-100)}, ${floorPx(-760)}) scale(1.04, 1.8)` },
          ],
          { duration: FLOOR, easing: "ease-in-out", fill: "both" },
        ),
      );
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = ((now - start) / 1100) * Math.PI * 2;
      color.current?.setAttribute("d", shapePath(GF_COLOR, t));
      light.current?.setAttribute("d", shapePath(GF_LIGHT, t));
      if (now - start < FLOOR) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      anims.forEach((a) => a.cancel());
    };
  }, []);
  return (
    <span
      data-slot="memory-graph-floor"
      className="pointer-events-none absolute inset-0 z-0 isolate overflow-hidden rounded-[inherit] [container-type:size] motion-reduce:hidden"
      data-side={side}
      style={
        {
          "--ui-mgc-floor-1":
            "color-mix(in srgb, color-mix(in srgb, var(--info) 55%, #fff) 55%, transparent)",
          "--ui-mgc-floor-2": "color-mix(in srgb, var(--info) 50%, transparent)",
          "--ui-mgc-floor-3":
            "color-mix(in srgb, color-mix(in srgb, var(--info) 85%, #000) 45%, transparent)",
        } as CSSProperties
      }
      aria-hidden="true"
    >
      <span
        ref={floorRef}
        className="absolute top-0 left-0 h-[100cqh] w-[100cqw] opacity-0 [container-type:inline-size] after:absolute after:inset-0 after:bg-white/40 after:content-[''] dark:after:bg-transparent"
      >
        <span
          className={cn(
            "absolute [container-type:inline-size]",
            side === "top" && "inset-0 rotate-180",
            side === "left" &&
              "inset-auto top-0 left-0 h-[100cqw] w-[100cqh] origin-top-left [transform:translateX(100cqw)_rotate(90deg)]",
            side === "right" &&
              "inset-auto top-0 left-0 h-[100cqw] w-[100cqh] origin-top-left [transform:translateY(100cqh)_rotate(-90deg)]",
            side === "bottom" && "inset-0",
          )}
        >
          <span className="absolute top-0 bottom-0 left-1/2 -ml-[104px] w-[208px] [container-type:inline-size]">
            <span className="pointer-events-none absolute bottom-[calc(-484.5*100cqw/2200)] left-[calc(-290*100cqw/2200)] h-[calc(931.5*100cqw/2200)] w-[calc(2864.5*100cqw/2200)]">
              <span
                ref={colorBleedRef}
                className="absolute inset-[-31.27%_-10.17%] origin-[50%_70%]"
              >
                <svg
                  className="absolute inset-0 block size-full overflow-visible [filter:blur(calc(145.65*100cqw/2200))]"
                  viewBox="0 0 3447.1 1514.1"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient
                      id={`${id}-fill`}
                      x1="1723.8"
                      y1="423.3"
                      x2="1723.8"
                      y2="894.3"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop style={{ stopColor: "var(--ui-mgc-floor-1)" }} />
                      <stop offset="0.302885" style={{ stopColor: "var(--ui-mgc-floor-2)" }} />
                      <stop offset="0.673077" style={{ stopColor: "var(--ui-mgc-floor-3)" }} />
                    </linearGradient>
                  </defs>
                  <path ref={color} d={shapePath(GF_COLOR, 0)} fill={`url(#${id}-fill)`} />
                </svg>
              </span>
            </span>
            <span className="pointer-events-none absolute bottom-[calc(-507*100cqw/2200)] left-[calc(-65*100cqw/2200)] h-[calc(785*100cqw/2200)] w-[calc(2414*100cqw/2200)] mix-blend-plus-lighter dark:opacity-20">
              <span
                ref={lightBleedRef}
                className="absolute inset-[-31.27%_-10.17%] origin-[50%_70%]"
              >
                <svg
                  className="absolute inset-0 block size-full overflow-visible [filter:blur(calc(122.74*100cqw/2200))]"
                  viewBox="0 0 2904.96 1275.97"
                  preserveAspectRatio="none"
                >
                  <path ref={light} d={shapePath(GF_LIGHT, 0)} fill="#fff" fillOpacity="0.8" />
                </svg>
              </span>
            </span>
          </span>
        </span>
      </span>
    </span>
  );
}

const PlusIcon = () => (
  <svg
    className="block flex-none"
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const ADD_TOOL_BTN_CLASS =
  "group/add-tool m-0 grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-[9px] rounded-[7px] border-0 bg-transparent px-1.5 py-[5px] font-inherit text-left text-foreground outline-none transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[off]:opacity-45 [@media(hover:none)_and_(pointer:coarse)]:min-h-11 motion-reduce:transition-none";

const ADD_TOOL_LOGO_CLASS =
  "grid size-7 flex-none place-items-center rounded-[7px] bg-card shadow-xs ring-1 ring-border/70 [&>svg]:size-3.5 [&>img]:size-3.5 [&_[data-slot=memory-graph-file]]:size-[15px] [&_[data-slot=memory-graph-file]>svg]:size-[15px] [&_[data-slot=memory-graph-letter]]:size-[18px] [&_[data-slot=memory-graph-letter]]:text-[10px]";

function AddPanel({
  name,
  catalog,
  onFiles,
  onTool,
  onClose,
}: {
  name: string;
  catalog: MemoryTool[];
  onFiles?: (files: File[]) => void;
  onTool?: (tool: MemoryTool) => void;
  onClose: (back?: boolean) => void;
}) {
  const [wide, setWide] = useState(false);
  const [over, setOver] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const from = useRef<DOMRect | null>(null);

  useLayoutEffect(() => {
    const el = ref.current?.closest<HTMLElement>('[data-slot="memory-graph-card"]');
    if (!el) return;
    el.toggleAttribute("data-wide", wide);
    if (!wide || !from.current || reduced()) return;
    const to = el.getBoundingClientRect();
    el.style.overflow = "hidden";
    const a = el.animate(
      [
        { width: `${from.current.width}px`, height: `${from.current.height}px` },
        { width: `${to.width}px`, height: `${to.height}px` },
      ],
      { duration: 300, easing: "cubic-bezier(0.32, 0.72, 0.24, 1)" },
    );
    a.onfinish = a.oncancel = () => (el.style.overflow = "");

    el.focus({ preventScroll: true });
  }, [wide]);
  const take = (list: FileList | null) => {
    const files = list ? [...list] : [];
    if (!files.length) return;
    onFiles?.(files);
    onClose();
  };
  if (!wide)
    return (
      <div ref={ref} className="grid min-w-0 gap-2">
        <button
          type="button"
          className="m-0 inline-flex h-6 cursor-pointer items-center gap-1 rounded-sm border-0 bg-transparent ps-1.5 pe-[9px] font-inherit text-[12px] font-medium whitespace-nowrap text-foreground outline-none transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [@media(hover:none)_and_(pointer:coarse)]:h-9 [@media(hover:none)_and_(pointer:coarse)]:ps-2.5 [@media(hover:none)_and_(pointer:coarse)]:pe-3.5 motion-reduce:transition-none"
          onClick={(e) => {
            from.current = (
              e.currentTarget.closest('[data-slot="memory-graph-card"]') as HTMLElement
            ).getBoundingClientRect();
            setWide(true);
          }}
        >
          <PlusIcon />
          Add
        </button>
      </div>
    );
  return (
    <div
      ref={ref}
      className="grid min-w-0 gap-2 motion-safe:animate-[fade-in_220ms_ease_80ms_both]"
      data-wide=""
    >
      <div className="flex min-h-[22px] min-w-0 items-center gap-1.5">
        <p className="m-0 min-w-0 flex-1 overflow-hidden wrap-anywhere text-[13px] font-medium leading-[18px] whitespace-nowrap text-ellipsis text-foreground">
          Add to {name}
        </p>
        <button
          type="button"
          className={CLOSE_BTN_CLASS}
          aria-label="Close"
          onClick={() => onClose(true)}
        >
          <CloseIcon />
        </button>
      </div>
      {onFiles ? (
        <div
          className="flex items-center gap-2 rounded-[7px] bg-card px-2.5 py-2 text-left outline-1 -outline-offset-1 outline-dashed outline-foreground/18 transition-[background-color,outline-color] duration-150 data-[over]:bg-[color-mix(in_srgb,var(--info)_8%,var(--card))] data-[over]:outline-info/60 motion-reduce:transition-none"
          data-over={over ? "" : undefined}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            take(e.dataTransfer.files);
          }}
        >
          <span
            className="grid size-[18px] flex-none place-items-center [&>svg]:size-4"
            aria-hidden="true"
          >
            {LOGOS.folder}
          </span>
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-[5px] gap-y-0">
            <span className="text-[12px] font-medium leading-4 text-foreground">Drop a file</span>
            <span className="text-[12px] leading-4 text-muted-foreground">
              or{" "}
              <button
                type="button"
                className="m-0 cursor-pointer rounded-[3px] border-0 bg-transparent px-px font-inherit font-medium text-info outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                onClick={() => input.current?.click()}
              >
                browse
              </button>
            </span>
          </span>
          <input
            ref={input}
            type="file"
            multiple
            hidden
            onChange={(e) => take(e.currentTarget.files)}
          />
        </div>
      ) : null}
      {onTool && catalog.length ? (
        <div className="grid gap-1.5">
          <p className="m-0 px-0.5 text-[12px] font-medium leading-4 text-muted-foreground">
            Connect a tool
          </p>
          <ul className="m-0 grid list-none gap-0.5 p-0">
            {catalog.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  className={ADD_TOOL_BTN_CLASS}
                  onClick={() => {
                    onTool(t);
                    onClose();
                  }}
                >
                  <span className={ADD_TOOL_LOGO_CLASS}>
                    <ToolMark t={t} />
                  </span>
                  <span className="grid min-w-0">
                    <span
                      className="overflow-hidden text-[13px] font-medium leading-[18px] whitespace-nowrap text-ellipsis text-foreground"
                      dir="auto"
                    >
                      {t.name}
                    </span>
                    <span
                      className="overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground"
                      dir="auto"
                    >
                      {[t.access, t.scope].filter(Boolean).join(" · ") || "Connect"}
                    </span>
                  </span>
                  <span
                    className="grid size-6 place-items-center rounded-sm text-muted-foreground group-hover/add-tool:text-foreground"
                    aria-hidden="true"
                  >
                    <PlusIcon />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

const Switch = ({
  on,
  label,
  onChange,
}: {
  on: boolean;
  label: string;
  onChange: (on: boolean) => void;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    className="m-0 flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-sm border-0 bg-transparent py-1.5 pe-0.5 ps-0 font-inherit text-[12px] text-left text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(hover:none)_and_(pointer:coarse)]:min-h-10"
    onClick={() => onChange(!on)}
  >
    <span>{label}</span>
    <span
      className={cn(
        "relative h-4 w-7 flex-none rounded-full transition-colors duration-[180ms] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
        on ? "bg-info" : "bg-foreground/15",
      )}
      data-on={on ? "" : undefined}
      aria-hidden="true"
    >
      <i
        className={cn(
          "absolute top-0.5 left-0.5 size-3 rounded-full bg-white shadow-xs transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
          on && "translate-x-3",
        )}
      />
    </span>
  </button>
);

type Placed = {
  key: string;
  kind: "mem" | "tool";
  ref: string;
  r: Rect;
  d: string;
  from: [number, number];
  side: Side;
  more?: string[];
};

export function MemoryGraph({
  agent,
  memories,
  tools = [],
  recalling = [],
  using = [],
  title,
  onSelect,
  onForget,
  onToggle,
  catalog = [],
  onAddTool,
  onAddFiles,
  formatDate = day,
  now,
  className,
}: MemoryGraphProps) {
  const section = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);

  const shown = useMemo(() => {
    const replaced = new Set(memories.map((m) => m.replaces).filter(Boolean) as string[]);
    return memories.map((m) => (replaced.has(m.id) && !m.outdated ? { ...m, outdated: true } : m));
  }, [memories]);
  const byId = useMemo(() => new Map(shown.map((m) => [m.id, m])), [shown]);
  const toolById = useMemo(() => new Map(tools.map((t) => [t.id, t])), [tools]);

  const [W, setW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.round(el.clientWidth)));
    ro.observe(el);
    setW(Math.round(el.clientWidth));
    return () => ro.disconnect();
  }, []);
  const wide = W >= 640;

  const { plan, placedBy } = useMemoryLayout({ tools, shown, byId, W, wide });
  const own = (key: string) => placedBy.get(key)?.key === key;

  const {
    lights,
    rising,
    floors,
    said,
    fresh,
    freshTools,
    arrive,
    finish,
    learning,
    isOff,
    toggle,
  } = useMemoryUpdates({
    agent,
    memories,
    tools,
    using,
    onToggle,
    shown,
    byId,
    toolById,
    plan,
    placedBy,
  });

  const { nodes, hover, setHover, open, setOpen, close, pickMem, pickTool } = useMemorySelection({
    onSelect,
    byId,
    toolById,
    placedBy,
  });

  const showFor =
    (open?.kind === "mem" ? open.id : null) ?? (hover && byId.has(hover) ? hover : null);
  const pairs = (() => {
    if (!showFor) return [];
    const m = byId.get(showFor);
    if (!m) return [];
    const ids = new Set([
      ...(m.related ?? []),
      ...(m.replaces ? [m.replaces] : []),
      ...shown.filter((q) => q.related?.includes(m.id) || q.replaces === m.id).map((q) => q.id),
    ]);
    return [...ids]
      .filter((id) => byId.has(id) && id !== m.id)
      .map((id) => ({ id, replace: m.replaces === id || byId.get(id)!.replaces === m.id }));
  })();
  const linked = new Set(pairs.map((p) => p.id));
  const viaTool = showFor ? byId.get(showFor)?.via : undefined;

  const bridge = (a: string, b: string, i = 0) => {
    const p = placedBy.get(a)?.r;
    const q = placedBy.get(b)?.r;
    if (!p || !q) return null;
    const x1 = wide ? p.x : p.x + p.w;
    const x2 = wide ? q.x : q.x + q.w;
    const y1 = p.y + p.h / 2;
    const y2 = q.y + q.h / 2;

    const bar = wide ? Math.min(x1, x2) - 14 - i * 7 : Math.max(x1, x2) + 14 + i * 7;
    return elbowX(x1, y1, x2, y2, bar);
  };

  const { setCursor, stop, onKey, onAgentKey } = useMemoryKeyboard({ plan, nodes, open, close });

  const recall = new Set(recalling.filter((id) => byId.has(id) && !isOff(id)));
  const busy = new Set(using.filter((id) => toolById.has(id) && !isOff(`t:${id}`)));
  const live = shown.filter((m) => !m.outdated).length;
  const count =
    live === 0 ? "Nothing remembered yet" : live === 1 ? "1 memory" : `${live} memories`;
  const status = busy.size
    ? `Using ${[...busy].map((id) => toolById.get(id)!.name).join(", ")}`
    : recall.size
      ? `Recalling ${recall.size} ${recall.size === 1 ? "memory" : "memories"}`
      : learning
        ? "Learning…"
        : count;
  const openKey = open
    ? open.kind === "tool"
      ? `t:${open.id}`
      : open.kind === "agent"
        ? "@agent"
        : open.id
    : null;
  const moreOf = (p: Placed) =>
    (p.more ?? []).filter((id) => (p.kind === "tool" ? toolById.has(id) : byId.has(id)));
  const canAdd = !!onAddFiles || (!!onAddTool && catalog.some((t) => !toolById.has(t.id)));

  const anchor = openKey
    ? (nodes.current.get(openKey) ?? nodes.current.get(placedBy.get(openKey)?.key ?? ""))
    : null;
  const clock = now ?? Date.now();
  const dots = plan
    ? [...new Map(plan.placed.map((p) => [`${p.from[0]}-${p.from[1]}`, p.from])).values()]
    : [];

  return (
    <section
      ref={section}
      data-slot="memory-graph"
      className={cn(
        "relative box-border w-full font-sans text-[13px] leading-5 text-left text-muted-foreground antialiased",
        className,
      )}
      aria-label={title || `${agent.name}'s memory`}
    >
      {title ? (
        <div
          data-slot="memory-graph-bar"
          className="mb-3 flex min-w-0 flex-wrap items-center gap-2"
        >
          <p
            className="m-0 min-w-[min(160px,100%)] flex-1 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground"
            dir="auto"
            title={title}
          >
            {title}
          </p>
          <p className="m-0 ms-auto flex flex-wrap gap-x-2.5 gap-y-1 text-[12px] leading-4 tabular-nums text-muted-foreground">
            <span>{count}</span>
            {tools.length ? (
              <span>{tools.length === 1 ? "1 tool" : `${tools.length} tools`}</span>
            ) : null}
          </p>
        </div>
      ) : null}

      <div
        ref={box}
        data-slot="memory-graph-stage"
        className="relative w-full"
        data-wide={wide ? "" : undefined}
        style={{ height: plan?.H ?? 0 }}
      >
        {plan ? (
          <>
            <svg
              className="pointer-events-none absolute top-0 left-0 block overflow-visible"
              width={W}
              height={plan.H}
              aria-hidden="true"
            >
              {plan.placed.map((p) => {
                const m = p.kind === "mem" ? byId.get(p.ref) : undefined;
                const hot = p.kind === "mem" ? recall.has(p.ref) : busy.has(p.ref);
                const isLit = p.kind === "tool" && viaTool === p.ref;
                const isOld = !!m?.outdated;
                const off = isOff(p.key);
                const isWait = !!(m && (rising.has(m.id) || fresh.includes(m)));
                return (
                  <path
                    key={p.key}
                    className={cn(
                      "fill-none [stroke:color-mix(in_srgb,var(--info)_50%,var(--card))] [stroke-width:1.5] [stroke-linecap:round] transition-[opacity,stroke] duration-[240ms] motion-reduce:transition-none",
                      isOld && "opacity-45",
                      isWait && "opacity-0 transition-none",
                      isLit && "[stroke:color-mix(in_srgb,var(--info)_70%,var(--card))]",
                      hot &&
                        "stroke-info [stroke-dasharray:4_6] [stroke-dashoffset:20] motion-safe:animate-[stroke-to-zero_700ms_linear_infinite]",
                      off && "opacity-25 [stroke-dasharray:2_4]",
                    )}
                    data-hot={hot ? "" : undefined}
                    data-lit={isLit ? "" : undefined}
                    data-old={isOld ? "" : undefined}
                    data-off={off ? "" : undefined}
                    data-wait={isWait ? "" : undefined}
                    d={p.d}
                  />
                );
              })}
              {showFor
                ? pairs.map((p, i) => {
                    const d = bridge(showFor, p.id, i);
                    return d ? (
                      <path
                        key={`${showFor}-${p.id}`}
                        className={cn(
                          "fill-none [stroke-width:1.5] [stroke-dasharray:3_4] [stroke-linecap:round] motion-safe:animate-[fade-in_200ms_ease_both]",
                          p.replace
                            ? "stroke-warning/70"
                            : "[stroke:color-mix(in_srgb,var(--info)_50%,var(--card))]",
                        )}
                        data-replace={p.replace ? "" : undefined}
                        d={d}
                      />
                    ) : null;
                  })
                : null}
              {lights.map((l) => (
                <Light
                  key={l.key}
                  d={l.d}
                  onArrive={() => arrive(l.to, l.id)}
                  onDone={() => finish(l.key)}
                />
              ))}
            </svg>
            <svg
              className="pointer-events-none absolute top-0 left-0 z-3 block overflow-visible"
              width={W}
              height={plan.H}
              aria-hidden="true"
            >
              {dots.map(([x, y]) => (
                <circle
                  key={`${x}-${y}`}
                  className="fill-card [stroke:color-mix(in_srgb,var(--info)_50%,var(--card))] [stroke-width:1.5]"
                  cx={x}
                  cy={y}
                  r="3"
                />
              ))}
            </svg>

            {plan.labels.map((l) => (
              <p
                key={l.text}
                className="absolute m-0 flex gap-1.5 text-[12px] font-medium leading-4 text-muted-foreground"
                style={{ top: l.y, left: 30 }}
              >
                {l.text} <span className="font-normal text-muted-foreground">{l.n}</span>
              </p>
            ))}

            <button
              ref={(el) => {
                nodes.current.set("@agent", el);
              }}
              type="button"
              data-slot="memory-graph-agent"
              className={cn(
                NODE_BASE_CLASS,
                "absolute z-2 grid-rows-[auto_auto] content-between py-4 pr-4 pl-[15px] [box-shadow:var(--shadow-card),0_6px_18px_-8px_rgb(0_0_0/0.16)]",
                canAdd ? "cursor-pointer hover:ring-input" : "cursor-default",
              )}
              data-open={openKey === "@agent" ? "" : undefined}
              data-static={canAdd ? undefined : ""}
              aria-haspopup={canAdd ? "dialog" : undefined}
              aria-expanded={canAdd ? openKey === "@agent" : undefined}
              aria-description={`${agent.name}${agent.subtitle ? `, ${agent.subtitle}` : ""} – ${status}${canAdd ? ". Add files or tools" : ""}`}
              style={{ left: plan.A.x, top: plan.A.y, width: plan.A.w, height: plan.A.h }}
              onKeyDown={onAgentKey}
              onClick={() => {
                if (!canAdd) return;
                if (open?.kind === "mem") onSelect?.(null);
                setOpen((o) => (o?.kind === "agent" ? null : { kind: "agent", id: agent.id }));
              }}
            >
              <span className="flex min-w-0 items-center gap-[9px]">
                <span className="grid size-[30px] flex-none place-items-center rounded-md bg-card shadow-xs ring-1 ring-border/70 [&>svg]:size-[17px]">
                  {agent.logo ?? (
                    <AgentMark id={agent.id} busy={learning || recall.size > 0 || busy.size > 0} />
                  )}
                </span>
                <span className="grid min-w-0">
                  <span
                    className="overflow-hidden text-[13px] font-medium leading-[18px] whitespace-nowrap text-ellipsis text-foreground"
                    dir="auto"
                    title={agent.name}
                  >
                    {agent.name}
                  </span>
                  {learning || recall.size || busy.size ? (
                    <span
                      className={cn(
                        "overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground",
                        LIVE_TEXT_CLASS,
                      )}
                      data-live=""
                      title={status}
                    >
                      {status}
                    </span>
                  ) : (
                    <span
                      className="overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground"
                      dir="auto"
                      title={agent.subtitle ?? status}
                    >
                      {agent.subtitle ?? status}
                    </span>
                  )}
                </span>
              </span>
              {tools.length ? (
                <span
                  className="pointer-events-none flex items-center gap-[5px] ps-px"
                  aria-label={`Tools: ${tools.map((t) => t.name + (busy.has(t.id) ? " (in use)" : "")).join(", ")}`}
                >
                  {(tools.length > 6
                    ? [...tools]
                        .sort((a, b) => Number(busy.has(b.id)) - Number(busy.has(a.id)))
                        .slice(0, 5)
                    : tools
                  ).map((t) => (
                    <span
                      key={t.id}
                      className="grid size-[22px] place-items-center rounded-sm bg-card opacity-35 shadow-xs ring-1 ring-border/70 transition-[opacity,box-shadow,background-color] duration-[240ms] data-[on]:bg-[color-mix(in_srgb,var(--info)_9%,var(--card))] data-[on]:opacity-100 data-[on]:ring-info/50 data-[off]:opacity-[0.12] data-[off]:grayscale [&>svg]:size-3 motion-reduce:transition-none"
                      data-on={busy.has(t.id) ? "" : undefined}
                      data-off={isOff(`t:${t.id}`) ? "" : undefined}
                      title={t.name}
                    >
                      <ToolMark t={t} />
                    </span>
                  ))}
                  {tools.length > 6 ? (
                    <span className="grid size-[22px] place-items-center rounded-sm bg-card text-[10px] font-medium tabular-nums text-muted-foreground shadow-xs ring-1 ring-border/70">
                      +{tools.length - 5}
                    </span>
                  ) : null}
                </span>
              ) : null}
            </button>

            {shown.length ? (
              <ul className="m-0 list-none p-0" aria-label="Memory">
                {shown.map((m) => {
                  const p = placedBy.get(m.id);
                  if (!p || !own(m.id)) return null;
                  const a = m.artifact;
                  return (
                    <li
                      key={m.id}
                      className="absolute z-1"
                      style={{ left: p.r.x, top: p.r.y, width: p.r.w }}
                    >
                      <button
                        ref={(el) => {
                          nodes.current.set(m.id, el);
                        }}
                        type="button"
                        data-slot="memory-graph-mem"
                        className={cn(
                          NODE_BASE_CLASS,
                          "h-[74px] cursor-pointer content-center gap-0.5 px-[11px] hover:ring-input",
                          m.outdated && "ring-border/40",
                        )}
                        data-old={m.outdated ? "" : undefined}
                        data-hot={recall.has(m.id) ? "" : undefined}
                        data-open={openKey === m.id ? "" : undefined}
                        data-linked={linked.has(m.id) ? "" : undefined}
                        data-rising={rising.has(m.id) || fresh.includes(m) ? "" : undefined}
                        data-off={isOff(m.id) ? "" : undefined}
                        tabIndex={stop("mem") === m.id ? 0 : -1}
                        aria-haspopup="dialog"
                        aria-expanded={openKey === m.id}
                        aria-description={`${m.text}${a ? `, from ${a.name}` : ""}${m.outdated ? ", outdated" : ""}${isOff(m.id) ? ", switched off" : ""}${recall.has(m.id) ? ", recalled now" : ""}`}
                        onClick={() => {
                          setCursor((c) => ({ ...c, mem: m.id }));
                          pickMem(m);
                        }}
                        onKeyDown={onKey("mem", m.id)}
                        onPointerEnter={() => setHover(m.id)}
                        onPointerLeave={() => setHover((h) => (h === m.id ? null : h))}
                      >
                        {floors[m.id] ? (
                          <Floor key={floors[m.id].n} side={floors[m.id].side} />
                        ) : null}
                        <span
                          className={cn(
                            "overflow-hidden text-[13px] font-medium leading-[18px] whitespace-nowrap text-ellipsis",
                            m.outdated ? "text-muted-foreground" : "text-foreground",
                          )}
                          dir="auto"
                          title={m.text}
                        >
                          {m.text}
                        </span>
                        <span
                          className="min-h-4 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground"
                          dir="auto"
                          title={m.source}
                        >
                          {m.source ?? m.tag ?? "Remembered"}
                        </span>
                        {a ? (
                          <span className="mt-[3px] flex h-[18px] min-w-0 items-center gap-1.5 text-[12px] leading-4">
                            <ArtifactLogo a={a} className={cn(m.outdated && "opacity-45")} />
                            <span
                              className="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-ellipsis text-muted-foreground"
                              dir="auto"
                              title={a.name}
                            >
                              {a.name}
                            </span>
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}

            {tools.length ? (
              <ul className="m-0 list-none p-0" aria-label="Tools">
                {tools.map((t) => {
                  const p = placedBy.get(`t:${t.id}`);
                  if (!p || !own(`t:${t.id}`)) return null;
                  const on = busy.has(t.id);
                  return (
                    <li
                      key={t.id}
                      className="absolute z-1"
                      style={{ left: p.r.x, top: p.r.y, width: p.r.w }}
                    >
                      <button
                        ref={(el) => {
                          nodes.current.set(`t:${t.id}`, el);
                        }}
                        type="button"
                        data-slot="memory-graph-tool"
                        className={cn(
                          NODE_BASE_CLASS,
                          "h-[74px] cursor-pointer content-center gap-0.5 px-[11px] hover:ring-input",
                        )}
                        data-hot={on ? "" : undefined}
                        data-linked={viaTool === t.id ? "" : undefined}
                        data-open={openKey === `t:${t.id}` ? "" : undefined}
                        data-off={isOff(`t:${t.id}`) ? "" : undefined}
                        data-rising={
                          rising.has(`t:${t.id}`) || freshTools.includes(t) ? "" : undefined
                        }
                        tabIndex={stop("tool") === `t:${t.id}` ? 0 : -1}
                        aria-haspopup="dialog"
                        aria-expanded={openKey === `t:${t.id}`}
                        aria-description={`${t.name}${t.access ? `, ${t.access}` : ""}${t.scope ? `, ${t.scope}` : ""}${isOff(`t:${t.id}`) ? ", switched off" : on ? ", in use" : ""}`}
                        onClick={() => {
                          setCursor((c) => ({ ...c, tool: `t:${t.id}` }));
                          pickTool(t);
                        }}
                        onKeyDown={onKey("tool", `t:${t.id}`)}
                      >
                        {floors[`t:${t.id}`] ? (
                          <Floor key={floors[`t:${t.id}`].n} side={floors[`t:${t.id}`].side} />
                        ) : null}
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span
                            className="grid size-3.5 flex-none place-items-center [&>svg]:size-3.5 [&>img]:size-3.5"
                            aria-hidden="true"
                          >
                            <ToolMark t={t} />
                          </span>
                          <span
                            className="min-w-0 flex-1 overflow-hidden text-[13px] font-medium leading-[18px] whitespace-nowrap text-ellipsis text-foreground"
                            dir="auto"
                            title={t.name}
                          >
                            {t.name}
                          </span>
                          <span
                            className={cn(
                              "self-center pt-0 text-[11px] leading-4 whitespace-nowrap tabular-nums text-muted-foreground",
                              on && LIVE_TEXT_CLASS,
                            )}
                            data-live={on ? "" : undefined}
                          >
                            {isOff(`t:${t.id}`)
                              ? "Off"
                              : on
                                ? "In use"
                                : real(t.used)
                                  ? ago(clock - t.used)
                                  : ""}
                          </span>
                        </span>
                        <span
                          className="overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground"
                          dir="auto"
                          title={[t.access, t.scope].filter(Boolean).join(" · ")}
                        >
                          {[t.access, t.scope].filter(Boolean).join(" · ") || "Connected"}
                        </span>
                        <span
                          className="min-h-4 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground"
                          dir="auto"
                          title={t.note}
                        >
                          {t.note ??
                            (real(t.calls) ? `${Math.max(0, Math.round(t.calls))} calls` : "")}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {plan.placed.some((p) => p.more) ? (
              <ul className="m-0 list-none p-0" aria-label="More">
                {plan.placed
                  .filter((p) => p.more)
                  .map((p) => {
                    const ids = moreOf(p);
                    const items =
                      p.kind === "tool"
                        ? ids.map((id) => toolById.get(id)!)
                        : ids.map((id) => byId.get(id)!);
                    return (
                      <li
                        key={p.key}
                        className="absolute z-1"
                        style={{ left: p.r.x, top: p.r.y, width: p.r.w }}
                      >
                        <button
                          ref={(el) => {
                            nodes.current.set(p.key, el);
                          }}
                          type="button"
                          data-slot="memory-graph-more"
                          className={cn(
                            NODE_BASE_CLASS,
                            "h-[74px] cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 bg-card/70 px-[11px] hover:ring-input",
                          )}
                          data-open={openKey === p.key ? "" : undefined}
                          tabIndex={stop(p.kind) === p.key ? 0 : -1}
                          onKeyDown={onKey(p.kind, p.key)}
                          aria-haspopup="dialog"
                          aria-expanded={openKey === p.key}
                          aria-label={`${ids.length} more ${p.kind === "tool" ? "tools" : "memories"}`}
                          onClick={() => {
                            if (open?.kind === "mem") onSelect?.(null);
                            setCursor((c) => ({ ...c, [p.kind]: p.key }));
                            setOpen((o) =>
                              o?.kind === "more" && o.id === p.key
                                ? null
                                : { kind: "more", id: p.key },
                            );
                          }}
                        >
                          {floors[p.key] ? (
                            <Floor key={floors[p.key].n} side={floors[p.key].side} />
                          ) : null}
                          <span className="flex" aria-hidden="true">
                            {items.slice(0, 3).map((q) =>
                              p.kind === "tool" ? (
                                <span
                                  key={q.id}
                                  className="grid size-7 place-items-center rounded-[7px] bg-card shadow-xs ring-1 ring-border/70 [&:not(:first-child)]:-ml-[9px] [&>svg]:size-3.5"
                                >
                                  <ToolMark t={q as MemoryTool} />
                                </span>
                              ) : (
                                <span
                                  key={q.id}
                                  className="grid size-7 place-items-center rounded-[7px] bg-card shadow-xs ring-1 ring-border/70 [&:not(:first-child)]:-ml-[9px] [&>svg]:size-3.5 [&_[data-slot=memory-graph-file]]:size-3.5 [&_[data-slot=memory-graph-file]>svg]:size-3.5"
                                >
                                  {(q as Memory).artifact ? (
                                    <ArtifactLogo a={(q as Memory).artifact!} />
                                  ) : (
                                    LOGOS.file
                                  )}
                                </span>
                              ),
                            )}
                          </span>
                          <span className="grid min-w-0">
                            <span className="overflow-hidden text-[13px] font-medium leading-[18px] whitespace-nowrap text-ellipsis text-foreground">
                              +{ids.length} more
                            </span>
                            <span className="min-h-4 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground">
                              {p.kind === "tool"
                                ? ids.length === 1
                                  ? "tool"
                                  : "tools"
                                : ids.length === 1
                                  ? "memory"
                                  : "memories"}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            ) : null}
            {!shown.length && !tools.length ? (
              <p className="absolute inset-x-0 bottom-0 m-0 text-center text-[12px] text-muted-foreground">
                Nothing remembered yet
              </p>
            ) : null}
          </>
        ) : null}
      </div>

      {open?.kind === "mem" && anchor && byId.get(open.id)
        ? (() => {
            const m = byId.get(open.id)!;
            const newer = shown.find((q) => q.replaces === m.id);
            const older = m.replaces ? byId.get(m.replaces) : undefined;
            const all = pairs
              .map((p) => byId.get(p.id)!)
              .filter((q) => q && q !== newer && q !== older);
            const via = m.via ? toolById.get(m.via) : undefined;
            return (
              <Card key={m.id} anchor={anchor} bounds={section} label={m.text} onClose={close}>
                <div className="grid min-w-0 gap-2">
                  <div className="flex min-h-[22px] min-w-0 items-center gap-1.5">
                    {m.tag ? <span className={chipVariants()}>{m.tag}</span> : null}
                    {m.outdated ? <span className={chipVariants()}>Outdated</span> : null}
                    {isOff(m.id) ? <span className={chipVariants()}>Off</span> : null}
                    {recall.has(m.id) ? (
                      <span className={chipVariants({ tone: "run" })} data-tone="run">
                        Recalled now
                      </span>
                    ) : null}
                    <button
                      type="button"
                      className={CLOSE_BTN_CLASS}
                      aria-label="Close"
                      onClick={() => close(true)}
                    >
                      <CloseIcon />
                    </button>
                  </div>
                  <p
                    className={cn(
                      "m-0 wrap-anywhere text-[13px] font-medium leading-[18px]",
                      m.outdated ? "text-muted-foreground" : "text-foreground",
                    )}
                    dir="auto"
                    data-old={m.outdated ? "" : undefined}
                  >
                    {m.text}
                  </p>
                  {m.artifact ? (
                    <div className="flex min-w-0 items-center gap-2 rounded-sm bg-muted px-2 py-[7px]">
                      <ArtifactLogo a={m.artifact} className="size-[22px] [&>svg]:size-[22px]" />
                      <span className="grid min-w-0 flex-1">
                        <b
                          className="overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground"
                          dir="auto"
                          title={m.artifact.name}
                        >
                          {m.artifact.name}
                        </b>
                        <span className="overflow-hidden text-[11px] whitespace-nowrap text-ellipsis text-muted-foreground">
                          {LABEL[kindOf(m.artifact)]}
                          {via ? ` · via ${via.name}` : ""}
                        </span>
                      </span>
                      {m.artifact.href ? (
                        <a
                          className="grid size-6 flex-none place-items-center rounded-[5px] text-muted-foreground outline-none transition-[background-color,color] duration-150 hover:bg-foreground/[0.06] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                          href={m.artifact.href}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${m.artifact.name}`}
                        >
                          <OpenIcon />
                        </a>
                      ) : null}
                    </div>
                  ) : null}
                  {m.source ? (
                    <p className="m-0 wrap-anywhere text-muted-foreground" dir="auto">
                      {m.source}
                    </p>
                  ) : null}
                  {newer ? (
                    <p className="m-0 wrap-anywhere text-muted-foreground">
                      Replaced by{" "}
                      <button
                        type="button"
                        className={cn(
                          CARD_LINK_CLASS,
                          "inline px-[5px] py-0 align-baseline whitespace-normal",
                        )}
                        onClick={() => pickMem(newer)}
                      >
                        {newer.text}
                      </button>
                    </p>
                  ) : older ? (
                    <p className="m-0 wrap-anywhere text-muted-foreground">
                      Replaces{" "}
                      <button
                        type="button"
                        className={cn(
                          CARD_LINK_CLASS,
                          "inline px-[5px] py-0 align-baseline whitespace-normal",
                        )}
                        data-old=""
                        onClick={() => pickMem(older)}
                      >
                        {older.text}
                      </button>
                    </p>
                  ) : null}
                  {all.length ? (
                    <div className="flex min-w-0 flex-wrap items-center gap-1 text-muted-foreground">
                      <span className="me-0.5">Linked to</span>
                      {all.map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          className={CARD_LINK_CLASS}
                          title={q.text}
                          onClick={() => pickMem(q)}
                        >
                          {q.text}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <Switch
                    on={!isOff(m.id)}
                    label="Use this memory"
                    onChange={(on) => toggle("memory", m.id, on)}
                  />
                  <div className="flex min-w-0 items-center gap-2 border-t-[0.5px] border-border pt-2">
                    <span className="flex min-w-0 flex-1 flex-wrap gap-x-2.5 gap-y-0.5 tabular-nums text-muted-foreground">
                      {real(m.learned) ? <span>Learned {formatDate(m.learned)}</span> : null}
                      {real(m.uses) ? <span>Used {Math.max(0, Math.round(m.uses))}×</span> : null}
                    </span>
                    {onForget ? (
                      <button
                        type="button"
                        className="m-0 inline-flex h-[26px] flex-none cursor-pointer items-center gap-[5px] rounded-sm border-0 bg-card ps-[7px] pe-[9px] font-inherit text-[12px] font-medium text-foreground shadow-xs ring-1 ring-border outline-none transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                        onClick={() => {
                          onForget(m);
                          close();
                        }}
                      >
                        <TrashIcon />
                        Forget
                      </button>
                    ) : null}
                  </div>
                </div>
              </Card>
            );
          })()
        : null}
      {open?.kind === "tool" && anchor && toolById.get(open.id)
        ? (() => {
            const t = toolById.get(open.id)!;
            const taught = shown.filter((m) => m.via === t.id);
            return (
              <Card
                key={`t-${t.id}`}
                anchor={anchor}
                bounds={section}
                label={t.name}
                onClose={close}
              >
                <div className="grid min-w-0 gap-2">
                  <div className="flex min-h-[22px] min-w-0 items-center gap-1.5">
                    <span className="grid size-6 flex-none place-items-center rounded-sm bg-card shadow-xs ring-1 ring-border/70 [&>svg]:size-[13px] [&>img]:size-4 [&_[data-slot=memory-graph-letter]]:size-[18px] [&_[data-slot=memory-graph-letter]]:text-[10px]">
                      <ToolMark t={t} />
                    </span>
                    <p
                      className="m-0 min-w-0 flex-1 overflow-hidden wrap-anywhere text-[13px] font-medium leading-[18px] whitespace-nowrap text-ellipsis text-foreground"
                      dir="auto"
                      title={t.name}
                    >
                      {t.name}
                    </p>
                    {busy.has(t.id) ? (
                      <span className={chipVariants({ tone: "run" })} data-tone="run">
                        In use
                      </span>
                    ) : null}
                    <button
                      type="button"
                      className={CLOSE_BTN_CLASS}
                      aria-label="Close"
                      onClick={() => close(true)}
                    >
                      <CloseIcon />
                    </button>
                  </div>
                  {t.access || t.scope ? (
                    <p className="m-0 flex min-w-0 flex-wrap gap-1">
                      {t.access ? <span className={chipVariants()}>{t.access}</span> : null}
                      {t.scope ? (
                        <span className={chipVariants()} title={t.scope}>
                          {t.scope}
                        </span>
                      ) : null}
                    </p>
                  ) : null}
                  <Switch
                    on={!isOff(`t:${t.id}`)}
                    label="Allow access"
                    onChange={(on) => toggle("tool", t.id, on)}
                  />
                  {taught.length ? (
                    <div className="flex min-w-0 flex-wrap items-center gap-1 text-muted-foreground">
                      <span className="me-0.5">Taught</span>
                      {taught.map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          className={CARD_LINK_CLASS}
                          data-old={q.outdated ? "" : undefined}
                          title={q.text}
                          onClick={() => pickMem(q)}
                        >
                          {q.text}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  {real(t.used) || real(t.calls) ? (
                    <div className="flex min-w-0 items-center gap-2 border-t-[0.5px] border-border pt-2">
                      <span className="flex min-w-0 flex-1 flex-wrap gap-x-2.5 gap-y-0.5 tabular-nums text-muted-foreground">
                        {real(t.used) ? <span>Used {ago(clock - t.used)}</span> : null}
                        {real(t.calls) ? (
                          <span>{Math.max(0, Math.round(t.calls))} calls</span>
                        ) : null}
                      </span>
                    </div>
                  ) : null}
                </div>
              </Card>
            );
          })()
        : null}
      {open?.kind === "more" && anchor && placedBy.get(open.id)
        ? (() => {
            const p = placedBy.get(open.id)!;
            const ids = moreOf(p);
            return (
              <Card
                key={p.key}
                anchor={anchor}
                bounds={section}
                label={`${ids.length} more`}
                onClose={close}
              >
                <div className="grid min-w-0 gap-2">
                  <div className="flex min-h-[22px] min-w-0 items-center gap-1.5">
                    <p className="m-0 min-w-0 flex-1 overflow-hidden wrap-anywhere text-[13px] font-medium leading-[18px] whitespace-nowrap text-ellipsis text-foreground">
                      {p.kind === "tool" ? "More tools" : "More memories"}
                    </p>
                    <button
                      type="button"
                      className={CLOSE_BTN_CLASS}
                      aria-label="Close"
                      onClick={() => close(true)}
                    >
                      <CloseIcon />
                    </button>
                  </div>
                  <ul className="m-0 grid list-none gap-0.5 p-0">
                    {ids.map((id) => {
                      const m = p.kind === "mem" ? byId.get(id)! : undefined;
                      const t = p.kind === "tool" ? toolById.get(id)! : undefined;
                      return (
                        <li key={id}>
                          <button
                            type="button"
                            className={ADD_TOOL_BTN_CLASS}
                            data-off={isOff(t ? `t:${id}` : id) ? "" : undefined}
                            onClick={() => (m ? pickMem(m) : pickTool(t!))}
                          >
                            <span className={ADD_TOOL_LOGO_CLASS}>
                              {t ? (
                                <ToolMark t={t} />
                              ) : m?.artifact ? (
                                <ArtifactLogo a={m.artifact} />
                              ) : (
                                LOGOS.file
                              )}
                            </span>
                            <span className="grid min-w-0">
                              <span
                                className="overflow-hidden text-[13px] font-medium leading-[18px] whitespace-nowrap text-ellipsis text-foreground data-[old]:text-muted-foreground"
                                dir="auto"
                                data-old={m?.outdated ? "" : undefined}
                              >
                                {m ? m.text : t!.name}
                              </span>
                              <span
                                className="overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis text-muted-foreground"
                                dir="auto"
                              >
                                {m
                                  ? (m.artifact?.name ?? m.source ?? "")
                                  : [t!.access, t!.scope].filter(Boolean).join(" · ")}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </Card>
            );
          })()
        : null}
      {open?.kind === "agent" && anchor ? (
        <Card
          key="add"
          anchor={anchor}
          bounds={section}
          label={`Add to ${agent.name}`}
          onClose={close}
          kind="add"
        >
          <AddPanel
            name={agent.name}
            catalog={catalog.filter((t) => !toolById.has(t.id))}
            onFiles={onAddFiles}
            onTool={onAddTool}
            onClose={close}
          />
        </Card>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
    </section>
  );
}

export default MemoryGraph;

function useMemoryLayout({
  tools,
  shown,
  byId,
  W,
  wide,
}: {
  tools: MemoryTool[];
  shown: Memory[];
  byId: Map<string, Memory>;
  W: number;
  wide: boolean;
}) {
  const spots = useRef(new Map<string, number>());
  const plan = useMemo(() => {
    if (!W) return null;
    const placed: Placed[] = [];
    if (wide) {
      const n = SPOTS;
      const cardW = Math.round(Math.min(208, Math.max(172, (W - AGENT_W) / 2.5)));

      const rad = ANGLES.map((d) => (d * Math.PI) / 180);
      const gap = Math.min(...rad.slice(1).map((t, k) => Math.cos(rad[k]) - Math.cos(t)));
      const ry = Math.max(236, (CARD_H + 22) / gap);
      const H = Math.round(2 * ry * Math.cos(rad[0]) + CARD_H + 8);
      const cx = W / 2;
      const cy = H / 2;
      const rx = W / 2 - cardW / 2 - 2;
      const ah = tools.length ? AGENT_H : AGENT_H - 34;
      const A: Rect = {
        x: Math.round(cx - AGENT_W / 2),
        y: Math.round(cy - ah / 2),
        w: AGENT_W,
        h: ah,
      };
      const at = (side: -1 | 1, k: number): Rect => {
        const t = rad[k];
        const x = cx + side * rx * Math.sin(t);
        const y = cy - ry * Math.cos(t);
        return { x: Math.round(x - cardW / 2), y: Math.round(y - CARD_H / 2), w: cardW, h: CARD_H };
      };

      const order = fillOrder(n);
      const last = order[n - 1];
      const memFull = shown.length > n;
      const taken = new Set<number>(memFull ? [last] : []);
      for (const [id, k] of [...spots.current]) {
        if (!byId.has(id) || (memFull && k === last)) spots.current.delete(id);
        else taken.add(k);
      }
      for (const m of shown) {
        if (spots.current.has(m.id)) continue;
        const k = order.find((s) => !taken.has(s));
        if (k === undefined) continue;
        spots.current.set(m.id, k);
        taken.add(k);
      }
      const cards: {
        key: string;
        kind: "mem" | "tool";
        ref: string;
        r: Rect;
        k: number;
        more?: string[];
      }[] = [];
      for (const m of shown) {
        const k = spots.current.get(m.id);
        if (k !== undefined) cards.push({ key: m.id, kind: "mem", ref: m.id, r: at(-1, k), k });
      }
      const memOver = shown.filter((m) => !spots.current.has(m.id)).map((m) => m.id);
      if (memOver.length)
        cards.push({
          key: "more:mem",
          kind: "mem",
          ref: "",
          r: at(-1, last),
          k: last,
          more: memOver,
        });
      const toolRoom = tools.length > n ? n - 1 : n;
      tools.slice(0, toolRoom).forEach((t, i) =>
        cards.push({
          key: `t:${t.id}`,
          kind: "tool",
          ref: t.id,
          r: at(1, order[i]),
          k: order[i],
        }),
      );
      if (tools.length > toolRoom)
        cards.push({
          key: "more:tool",
          kind: "tool",
          ref: "",
          r: at(1, last),
          k: last,
          more: tools.slice(toolRoom).map((t) => t.id),
        });

      const ports = wire(
        A,
        Array.from({ length: n }, (_, k) => [
          { key: `L${k}`, r: at(-1, k) },
          { key: `R${k}`, r: at(1, k) },
        ]).flat(),
      );
      for (const { k, ...c } of cards)
        placed.push({
          ...c,
          ...connect(A, c.r, ports.get(`${c.kind === "mem" ? "L" : "R"}${k}`)!),
        });
      return { A, H, placed, labels: [] as { text: string; n: number; y: number }[] };
    }

    const A: Rect = {
      x: 0,
      y: 0,
      w: Math.min(W, AGENT_W + 40),
      h: tools.length ? AGENT_H : AGENT_H - 34,
    };
    const x = 28;
    const w = W - x;
    let y = A.h + 12;
    const labels: { text: string; n: number; y: number }[] = [];
    if (shown.length) {
      labels.push({ text: "Memory", n: shown.filter((m) => !m.outdated).length, y });
      y += 24;
      for (const m of shown) {
        const r = { x, y, w, h: CARD_H };
        placed.push({
          key: m.id,
          kind: "mem",
          ref: m.id,
          r,
          d: hang(18, A.h, x, y + CARD_H / 2),
          from: [18, A.h],
          side: "left",
        });
        y += CARD_H + 8;
      }
      y += 8;
    }
    if (tools.length) {
      labels.push({ text: "Tools", n: tools.length, y });
      y += 24;
      for (const t of tools) {
        const r = { x, y, w, h: CARD_H };
        placed.push({
          key: `t:${t.id}`,
          kind: "tool",
          ref: t.id,
          r,
          d: hang(18, A.h, x, y + CARD_H / 2),
          from: [18, A.h],
          side: "left",
        });
        y += CARD_H + 8;
      }
    }
    return { A, H: y, placed, labels };
  }, [W, wide, shown, tools, byId]);

  const placedBy = useMemo(() => {
    const map = new Map<string, Placed>();
    for (const p of plan?.placed ?? []) {
      map.set(p.key, p);
      for (const id of p.more ?? []) map.set(p.kind === "tool" ? `t:${id}` : id, p);
    }
    return map;
  }, [plan]);
  return { plan, placedBy };
}

function useMemoryUpdates({
  agent,
  memories,
  tools,
  using,
  onToggle,
  shown,
  byId,
  toolById,
  plan,
  placedBy,
}: {
  agent: MemoryGraphProps["agent"];
  memories: Memory[];
  tools: MemoryTool[];
  using: string[];
  onToggle: MemoryGraphProps["onToggle"];
  shown: Memory[];
  byId: Map<string, Memory>;
  toolById: Map<string, MemoryTool>;
  plan: ReturnType<typeof useMemoryLayout>["plan"];
  placedBy: Map<string, Placed>;
}) {
  const seen = useRef<Set<string> | null>(null);
  if (seen.current === null) seen.current = new Set(memories.map((m) => m.id));
  const busyBefore = useRef<Set<string> | null>(null);
  if (busyBefore.current === null) busyBefore.current = new Set(using);
  const [lights, setLights] = useState<{ key: string; d: string; to: string; id: string }[]>([]);
  const [rising, setRising] = useState<Set<string>>(new Set());
  const [floors, setFloors] = useState<Record<string, { n: number; side: Side }>>({});
  const [said, setSaid] = useState("");
  const fresh = shown.filter((m) => !seen.current!.has(m.id));
  const seenTools = useRef<Set<string> | null>(null);
  if (seenTools.current === null) seenTools.current = new Set(tools.map((t) => t.id));
  const freshTools = tools.filter((t) => !seenTools.current!.has(t.id));
  useEffect(() => {
    if (!plan) return;
    const nowUsing = new Set(using.filter((id) => toolById.has(id) && !isOff(`t:${id}`)));
    const started = [...nowUsing].filter((id) => !busyBefore.current!.has(id));
    busyBefore.current = nowUsing;
    const add: { key: string; d: string; to: string; id: string }[] = [];
    if (started.length) {
      setSaid(`${agent.name} is using ${started.map((id) => toolById.get(id)!.name).join(", ")}`);
      for (const id of started) {
        const p = placedBy.get(`t:${id}`);
        if (p) add.push({ key: `t:${id}:${Date.now()}`, d: p.d, to: p.key, id: `t:${id}` });
      }
    }

    if (freshTools.length && freshTools.every((t) => placedBy.has(`t:${t.id}`))) {
      freshTools.forEach((t) => seenTools.current!.add(t.id));
      setSaid(`${agent.name} can now reach ${freshTools.map((t) => t.name).join(", ")}`);
      setRising((s) => new Set([...s, ...freshTools.map((t) => `t:${t.id}`)]));
      for (const t of freshTools) {
        const p = placedBy.get(`t:${t.id}`)!;
        add.push({ key: `n:${t.id}`, d: p.d, to: p.key, id: `t:${t.id}` });
      }
    }
    if (fresh.length && fresh.every((m) => placedBy.has(m.id))) {
      fresh.forEach((m) => seen.current!.add(m.id));
      setSaid(`${agent.name} learned: ${fresh[fresh.length - 1].text}`);
      setRising((s) => new Set([...s, ...fresh.map((m) => m.id)]));
      for (const m of fresh) {
        const p = placedBy.get(m.id)!;
        const via = m.via ? placedBy.get(`t:${m.via}`) : undefined;

        const d = via
          ? `${reverse(via.d)}L${p.from[0]} ${p.from[1]}${p.d.replace(/^M[^HVQL]+/, "")}`
          : p.d;
        add.push({ key: `m:${m.id}`, d, to: p.key, id: m.id });
      }
    }
    if (!add.length) return;
    if (reduced()) {
      setRising(new Set());
      return;
    }
    setLights((list) => [...list, ...add]);
  });
  const arrive = (to: string, id: string) => {
    const p = placedBy.get(to);
    setRising((s) => {
      if (!s.has(id)) return s;
      const n = new Set(s);
      n.delete(id);
      return n;
    });
    if (p) setFloors((f) => ({ ...f, [to]: { n: (f[to]?.n ?? 0) + 1, side: p.side } }));
  };
  const finish = (key: string) => setLights((list) => list.filter((l) => l.key !== key));
  const learning = rising.size > 0 || lights.some((l) => l.key.startsWith("m:"));

  const [switched, setSwitched] = useState(new Map<string, boolean>());
  const isOff = (key: string) =>
    switched.get(key) ??
    (key.startsWith("t:") ? !!toolById.get(key.slice(2))?.disabled : !!byId.get(key)?.disabled);
  const toggle = (kind: "memory" | "tool", id: string, enabled: boolean) => {
    setSwitched((m) => new Map(m).set(kind === "tool" ? `t:${id}` : id, !enabled));
    onToggle?.(kind, id, enabled);
  };
  return {
    lights,
    rising,
    floors,
    said,
    fresh,
    freshTools,
    arrive,
    finish,
    learning,
    isOff,
    toggle,
  };
}

function useMemorySelection({
  onSelect,
  byId,
  toolById,
  placedBy,
}: {
  onSelect: MemoryGraphProps["onSelect"];
  byId: Map<string, Memory>;
  toolById: Map<string, MemoryTool>;
  placedBy: Map<string, Placed>;
}) {
  const nodes = useRef(new Map<string, HTMLButtonElement | null>());
  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<{ kind: "mem" | "tool" | "agent" | "more"; id: string } | null>(
    null,
  );
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;
  const close = useCallback((back?: boolean) => {
    setOpen((o) => {
      if (o?.kind === "mem") window.setTimeout(() => selectRef.current?.(null));
      if (back && o) {
        const key = o.kind === "tool" ? `t:${o.id}` : o.kind === "agent" ? "@agent" : o.id;
        const el = nodes.current.get(key) ?? nodes.current.get(placedBy.get(key)?.key ?? "");
        window.requestAnimationFrame(() => el?.focus());
      }
      return null;
    });
  }, []);
  const pickMem = (m: Memory) => {
    const same = open?.kind === "mem" && open.id === m.id;
    setOpen(same ? null : { kind: "mem", id: m.id });
    onSelect?.(same ? null : m);
  };
  const pickTool = (t: MemoryTool) => {
    if (open?.kind === "mem") onSelect?.(null);
    setOpen(open?.kind === "tool" && open.id === t.id ? null : { kind: "tool", id: t.id });
  };
  useEffect(() => {
    if (
      open &&
      open.kind !== "agent" &&
      !(open.kind === "more"
        ? placedBy.has(open.id)
        : open.kind === "mem"
          ? byId.has(open.id)
          : toolById.has(open.id))
    )
      setOpen(null);
  }, [byId, toolById, open, placedBy]);
  return { nodes, hover, setHover, open, setOpen, close, pickMem, pickTool };
}

function useMemoryKeyboard({
  plan,
  nodes,
  open,
  close,
}: {
  plan: ReturnType<typeof useMemoryLayout>["plan"];
  nodes: React.RefObject<Map<string, HTMLButtonElement | null>>;
  open: { kind: "mem" | "tool" | "agent" | "more"; id: string } | null;
  close: (back?: boolean) => void;
}) {
  const [cursor, setCursor] = useState({ mem: "", tool: "" });
  const sideKeys = (kind: "mem" | "tool") =>
    (plan?.placed ?? [])
      .filter((p) => p.kind === kind)
      .sort((a, b) => a.r.y - b.r.y || a.r.x - b.r.x)
      .map((p) => p.key);
  const memKeys = sideKeys("mem");
  const toolKeys = sideKeys("tool");
  const stop = (kind: "mem" | "tool") => {
    const list = kind === "mem" ? memKeys : toolKeys;
    return list.includes(cursor[kind]) ? cursor[kind] : list[0];
  };
  const focusKey = (kind: "mem" | "tool", key?: string) => {
    if (!key) return;
    setCursor((c) => ({ ...c, [kind]: key }));
    nodes.current.get(key)?.focus();
  };
  const onKey = (kind: "mem" | "tool", key: string) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const list = kind === "mem" ? memKeys : toolKeys;
    const i = list.indexOf(key);
    const keys: Record<string, () => void> = {
      ArrowDown: () => focusKey(kind, list[Math.min(list.length - 1, i + 1)]),
      ArrowUp: () => focusKey(kind, list[Math.max(0, i - 1)]),
      Home: () => focusKey(kind, list[0]),
      End: () => focusKey(kind, list[list.length - 1]),
      [kind === "mem" ? "ArrowRight" : "ArrowLeft"]: () => nodes.current.get("@agent")?.focus(),
      Escape: () => open && close(),
    };
    const run = keys[e.key];
    if (!run) return;
    e.preventDefault();
    run();
  };
  const onAgentKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const to =
      e.key === "ArrowLeft"
        ? (["mem", stop("mem")] as const)
        : e.key === "ArrowRight"
          ? (["tool", stop("tool")] as const)
          : null;
    if (e.key === "Escape" && open) {
      e.preventDefault();
      close();
      return;
    }
    if (!to?.[1]) return;
    e.preventDefault();
    focusKey(to[0], to[1]);
  };
  return { setCursor, stop, onKey, onAgentKey };
}
