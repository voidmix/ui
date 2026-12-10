"use client";

import {
  isValidElement,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type ToastId = string | number;
export type ToastType = "default" | "success" | "error" | "info" | "loading";
export type ToastPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export type ToastAction = {
  label: string;
  onClick: (event: ReactMouseEvent<HTMLButtonElement>) => void;
};

export type ToastOptions = {
  id?: ToastId;
  description?: ReactNode;
  action?: ToastAction;
  duration?: number;
  icon?: ReactNode;
  toaster?: string;
  onDismiss?: (id: ToastId) => void;
};

export type ToastContent = ReactNode | { title: ReactNode; description?: ReactNode };

export type ToastPromiseMessages<T> = {
  loading: ToastContent;
  success: ToastContent | ((value: T) => ToastContent);
  error: ToastContent | ((error: unknown) => ToastContent);
};

export type ToasterProps = {
  position?: ToastPosition;
  inline?: boolean;
  id?: string;
  duration?: number;
  visibleToasts?: number;
  expand?: boolean;
  offset?: number;
  gap?: number;
  hotkey?: string | null;
  hairline?: boolean;
  closeButton?: boolean;
  label?: string;
  className?: string;
};

type ToastData = {
  id: ToastId;
  type: ToastType;
  title: ReactNode;
  description?: ReactNode;
  action?: ToastAction;
  duration?: number;
  icon?: ReactNode;
  toaster?: string;
  onDismiss?: (id: ToastId) => void;
  version: number;
  removing?: boolean;
};

let toasts: ToastData[] = [];
const listeners = new Set<() => void>();
const EMPTY: ToastData[] = [];
let counter = 0;

const commit = (next: ToastData[]) => {
  toasts = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getSnapshot = () => toasts;
const getServerSnapshot = () => EMPTY;

function show(type: ToastType, title: ReactNode, options: ToastOptions = {}): ToastId {
  if (isContentObject(title)) {
    options = { description: title.description, ...options };
    title = title.title;
  }
  const { id: given, ...rest } = options;
  const existing =
    given !== undefined ? toasts.find((t) => same(t.id, given) && !t.removing) : undefined;
  if (existing) {
    commit(
      toasts.map((t) =>
        t === existing ? { ...t, ...rest, type, title, version: t.version + 1 } : t,
      ),
    );
    return existing.id;
  }
  const id = given ?? `toast-${++counter}`;
  commit([...toasts.filter((t) => !same(t.id, id)), { ...rest, id, type, title, version: 0 }]);
  return id;
}

const EXIT_MS = 420;
const same = (a: ToastId, b: ToastId) => String(a) === String(b);

function dismiss(id?: ToastId) {
  const targets = toasts.filter((t) => !t.removing && (id === undefined || same(t.id, id)));
  if (!targets.length) return;
  commit(toasts.map((t) => (targets.includes(t) ? { ...t, removing: true } : t)));
  targets.forEach((t) => t.onDismiss?.(t.id));
  window.setTimeout(
    () => commit(toasts.filter((t) => !(t.removing && targets.some((x) => x.id === t.id)))),
    EXIT_MS,
  );
}

const isContentObject = (c: unknown): c is { title: ReactNode; description?: ReactNode } =>
  typeof c === "object" && c !== null && !isValidElement(c) && !Array.isArray(c) && "title" in c;
const split = (c: ToastContent) => (isContentObject(c) ? c : { title: c, description: undefined });

function promise<T>(
  input: Promise<T> | (() => Promise<T>),
  messages: ToastPromiseMessages<T>,
  options: Omit<ToastOptions, "id"> & { id?: ToastId } = {},
): Promise<T> {
  const run = typeof input === "function" ? input() : input;
  const first = split(messages.loading);
  const id = show("loading", first.title, { ...options, description: first.description });
  const loadingToast = toasts.find((t) => same(t.id, id));
  const settle = (type: "success" | "error", content: ToastContent) => {
    if (!loadingToast || !toasts.includes(loadingToast)) return;
    const c = split(content);
    show(type, c.title, { ...options, id, description: c.description });
  };
  run.then(
    (value) =>
      settle(
        "success",
        typeof messages.success === "function" ? messages.success(value) : messages.success,
      ),
    (error: unknown) =>
      settle(
        "error",
        typeof messages.error === "function" ? messages.error(error) : messages.error,
      ),
  );
  return run;
}

export const toast = Object.assign(
  (title: ReactNode, options?: ToastOptions) => show("default", title, options),
  {
    success: (title: ReactNode, options?: ToastOptions) => show("success", title, options),
    error: (title: ReactNode, options?: ToastOptions) => show("error", title, options),
    info: (title: ReactNode, options?: ToastOptions) => show("info", title, options),
    loading: (title: ReactNode, options?: ToastOptions) => show("loading", title, options),
    promise,
    dismiss,
  },
);

function StatusIcon({ type }: { type: ToastType }) {
  const settled = type === "success" || type === "error";
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn(
        "block size-4 flex-none overflow-visible fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8]",
        settled &&
          "motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-450 motion-safe:ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-safe:fill-mode-both",
      )}
      aria-hidden="true"
    >
      <g
        className={cn(
          "origin-center [transform-box:fill-box] animate-[spin_760ms_linear_infinite]",
          type === "loading" ? "[animation-play-state:running]" : "[animation-play-state:paused]",
        )}
      >
        <circle
          cx="12"
          cy="12"
          r="9.25"
          pathLength={1}
          className={cn(
            "[transition:stroke-dasharray_560ms_cubic-bezier(0.22,1,0.36,1),stroke-opacity_360ms_ease] motion-reduce:transition-none",
            type === "loading"
              ? "[stroke-dasharray:0.28_0.72] [stroke-opacity:1]"
              : "[stroke-dasharray:1_0] [stroke-opacity:0.24]",
          )}
        />
      </g>
      <path
        className={cn(
          "[stroke-dasharray:1] [stroke-dashoffset:1] opacity-0",
          type === "success" &&
            "opacity-100 [stroke-dashoffset:0] motion-safe:animate-[stroke-draw_340ms_cubic-bezier(0.22,1,0.36,1)_160ms_both]",
        )}
        d="M8.3 12.4l2.5 2.5 4.9-5.3"
        pathLength={1}
      />
      <path
        className={cn(
          "[stroke-dasharray:1] [stroke-dashoffset:1] opacity-0",
          type === "error" &&
            "opacity-100 [stroke-dashoffset:0] motion-safe:animate-[stroke-draw_340ms_cubic-bezier(0.22,1,0.36,1)_160ms_both]",
        )}
        d="M9.5 9.5l5 5"
        pathLength={1}
      />
      <path
        className={cn(
          "[stroke-dasharray:1] [stroke-dashoffset:1] opacity-0",
          type === "error" &&
            "opacity-100 [stroke-dashoffset:0] motion-safe:animate-[stroke-draw_340ms_cubic-bezier(0.22,1,0.36,1)_260ms_both]",
        )}
        d="M14.5 9.5l-5 5"
        pathLength={1}
      />
      <path
        className={cn(
          "transition-opacity duration-240 ease-out motion-reduce:transition-none",
          type === "info" ? "opacity-100" : "opacity-0",
        )}
        d="M12 11.2v4.6M12 8.2h.01"
      />
    </svg>
  );
}

const CloseGlyph = () => (
  <svg
    viewBox="0 0 24 24"
    className="block size-2.5 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-width:2.2]"
    aria-hidden="true"
  >
    <path d="M7.5 7.5l9 9M16.5 7.5l-9 9" />
  </svg>
);

type Layout = {
  y: number;
  scale: number;
  height: number;
  z: number;
  behind: boolean;
  hidden: boolean;
};

const keyOf = (t: ToastData) => String(t.id);
const msOf = (n?: number) =>
  typeof n === "number" && (n === Infinity || (Number.isFinite(n) && n >= 0)) ? n : undefined;
const hasText = (n: ReactNode) => n != null && n !== "" && n !== false;

function ToastItem({
  t,
  layout,
  edge,
  paused,
  defaultDuration,
  hairline,
  closeButton,
  onHeight,
}: {
  t: ToastData;
  layout: Layout;
  edge: 1 | -1;
  paused: boolean;
  defaultDuration: number;
  hairline: boolean;
  closeButton: boolean;
  onHeight: (key: string, height: number) => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [swiping, setSwiping] = useState(false);
  const [ghost, setGhost] = useState<{
    title: ReactNode;
    description?: ReactNode;
    version: number;
  } | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const swipeRef = useRef<HTMLDivElement>(null);
  const prev = useRef({ title: t.title, description: t.description, version: t.version });
  const ghostTimer = useRef(0);
  const timer = useRef({ version: -1, left: 0 });
  const drag = useRef<{
    pointer: number;
    x: number;
    y: number;
    axis: "x" | "y" | null;
    samples: { v: number; at: number }[];
  } | null>(null);
  const dragged = useRef(false);
  const removing = !!t.removing;

  const [iconFailed, setIconFailed] = useState(false);
  useEffect(() => setIconFailed(false), [t.icon]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setMounted(true)));
    return () => cancelAnimationFrame(raf);
  }, []);

  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const key = keyOf(t);
    const report = () => onHeight(key, el.offsetHeight);
    report();
    const ro = new ResizeObserver(report);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const old = prev.current;
    if (old.version === t.version) return;
    prev.current = { title: t.title, description: t.description, version: t.version };
    if (old.title === t.title && old.description === t.description) return;
    setGhost(old);
    window.clearTimeout(ghostTimer.current);
    ghostTimer.current = window.setTimeout(() => setGhost(null), 320);
  }, [t.version]);
  useEffect(() => () => window.clearTimeout(ghostTimer.current), []);

  const duration = msOf(t.duration) ?? msOf(defaultDuration) ?? 4000;
  const timed = t.type !== "loading" && Number.isFinite(duration);
  const running = timed && !paused && !swiping && !removing;
  useEffect(() => {
    if (timer.current.version !== t.version) timer.current = { version: t.version, left: duration };
    if (!running) return;
    const version = t.version;
    const started = Date.now();
    const id = window.setTimeout(() => dismiss(t.id), Math.max(0, timer.current.left));
    return () => {
      window.clearTimeout(id);
      if (timer.current.version === version) timer.current.left -= Date.now() - started;
    };
  }, [running, t.version, duration, t.id]);

  const onPointerDown = (e: ReactPointerEvent<HTMLLIElement>) => {
    if (e.button !== 0 || removing) return;
    if ((e.target as HTMLElement).closest("button, a, input, textarea, select")) return;
    drag.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, axis: null, samples: [] };
    dragged.current = false;
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLLIElement>) => {
    const d = drag.current;
    const el = swipeRef.current;
    if (!d || d.pointer !== e.pointerId || !el) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.axis) {
      if (Math.hypot(dx, dy) < 6) return;
      d.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      e.currentTarget.setPointerCapture(e.pointerId);
      dragged.current = true;
      setSwiping(true);
      el.style.transition = "none";
    }
    let v = d.axis === "x" ? dx : dy;
    const outward = d.axis === "x" || v * edge > 0;
    if (!outward) v = Math.sign(v) * Math.pow(Math.abs(v), 0.7) * 0.6;
    const size = d.axis === "x" ? el.offsetWidth : el.offsetHeight * 2;
    el.style.transform = d.axis === "x" ? `translateX(${v}px)` : `translateY(${v}px)`;
    el.style.opacity = outward ? String(Math.max(0.25, 1 - Math.abs(v) / (size * 1.1))) : "";
    d.samples.push({ v, at: e.timeStamp });
    if (d.samples.length > 6) d.samples.shift();
  };
  const endDrag = (e: ReactPointerEvent<HTMLLIElement>) => {
    const d = drag.current;
    const el = swipeRef.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    if (!d.axis || !el) return;
    setSwiping(false);
    const last = d.samples[d.samples.length - 1] ?? { v: 0, at: 0 };
    const first = d.samples[0] ?? last;
    const velocity = last.at > first.at ? (last.v - first.v) / (last.at - first.at) : 0;
    const outward = d.axis === "x" || last.v * edge > 0;
    const fast = Math.abs(velocity) > 0.45 && Math.sign(velocity) === Math.sign(last.v);
    if (e.type === "pointerup" && outward && (Math.abs(last.v) > 64 || fast)) {
      const distance = (d.axis === "x" ? el.offsetWidth : el.offsetHeight) + 48;
      el.style.transition = "transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease";
      el.style.transform = `${d.axis === "x" ? "translateX" : "translateY"}(${Math.sign(last.v) * distance}px)`;
      el.style.opacity = "0";
      dismiss(t.id);
    } else {
      el.style.transition = "";
      el.style.transform = "";
      el.style.opacity = "";
    }
  };

  const inward = -edge;
  let transform = `translateY(${inward * layout.y}px) scale(${layout.scale})`;
  if (!mounted) transform = `translateY(${edge * 100}%) scale(${layout.scale})`;
  if (removing)
    transform = `translateY(${inward * layout.y + edge * 10}px) scale(${layout.scale * 0.96})`;

  const custom = !iconFailed && t.icon != null && t.type !== "loading";
  const icon = custom ? t.icon : t.type === "default" ? null : <StatusIcon type={t.type} />;

  return (
    <li
      data-slot="toast"
      className={cn(
        "group/toast absolute inset-x-0 touch-none outline-none select-none motion-reduce:transition-none",
        edge === 1 ? "bottom-0 origin-[50%_0]" : "top-0 origin-[50%_100%]",
        removing
          ? "pointer-events-none [transition:transform_380ms_cubic-bezier(0.22,1,0.36,1),opacity_260ms_ease,height_380ms_cubic-bezier(0.22,1,0.36,1)]"
          : "[transition:transform_440ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms_ease,height_380ms_cubic-bezier(0.22,1,0.36,1)]",
        swiping && "cursor-grabbing",
      )}
      data-toast-id={keyOf(t)}
      data-type={t.type}
      data-behind={layout.behind || undefined}
      data-removing={removing || undefined}
      data-swiping={swiping || undefined}
      tabIndex={0}
      inert={layout.hidden || removing}
      style={{
        transform,
        opacity: !mounted || removing || layout.hidden ? 0 : 1,
        height: layout.height ? `${layout.height}px` : undefined,
        zIndex: layout.z,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClickCapture={(e) => {
        if (!dragged.current) return;
        dragged.current = false;
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <div
        ref={swipeRef}
        data-slot="toast-swipe"
        className="relative h-full [transition:transform_460ms_cubic-bezier(0.34,1.3,0.64,1),opacity_260ms_ease] motion-reduce:transition-none"
      >
        <div
          data-slot="toast-card"
          className="relative h-full overflow-hidden rounded-lg border border-border/70 bg-card shadow-float group-focus-visible/toast:outline-2 group-focus-visible/toast:outline-offset-2 group-focus-visible/toast:outline-ring forced-colors:border-[CanvasText]"
        >
          <div
            ref={contentRef}
            data-slot="toast-content"
            className={cn(
              "flex items-start gap-2 py-3 ps-3 transition-opacity duration-260 ease-out motion-reduce:transition-none @max-[300px]:py-2.5 @max-[300px]:ps-2.5 @max-[300px]:pe-3",
              t.action ? "pe-3" : "pe-3.5",
              layout.behind && "opacity-0",
            )}
            data-action={t.action ? "" : undefined}
          >
            {icon && (
              <span
                data-slot="toast-icon"
                className={cn(
                  "grid h-5 w-4 flex-none place-items-center transition-colors duration-300 ease-out motion-reduce:transition-none",
                  t.type === "success"
                    ? "text-success"
                    : t.type === "error"
                      ? "text-destructive"
                      : t.type === "info"
                        ? "text-info"
                        : "text-muted-foreground",
                  custom && "overflow-hidden [&>*]:size-4 [&>*]:object-contain",
                )}
                data-type={custom ? "custom" : t.type}
                onErrorCapture={() => setIconFailed(true)}
              >
                {icon}
              </span>
            )}
            <div className="relative min-w-0 flex-1">
              <div
                data-slot="toast-copy"
                key={t.version}
                data-changed={t.version > 0 || undefined}
                className={cn(
                  t.version > 0 &&
                    "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-3 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
                )}
              >
                {hasText(t.title) && (
                  <div
                    data-slot="toast-title"
                    className="leading-5 font-medium text-foreground wrap-anywhere"
                    dir="auto"
                  >
                    {t.title}
                  </div>
                )}
                {hasText(t.description) && (
                  <div
                    data-slot="toast-description"
                    className="text-[13px] leading-5 text-muted-foreground wrap-anywhere"
                    dir="auto"
                  >
                    {t.description}
                  </div>
                )}
              </div>
              {ghost && (
                <div
                  data-slot="toast-ghost"
                  className="pointer-events-none absolute inset-x-0 top-0 motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-top-1 motion-safe:blur-out-3 motion-safe:duration-220 motion-safe:ease-out motion-safe:fill-mode-both motion-reduce:hidden"
                  key={`ghost-${ghost.version}`}
                  aria-hidden="true"
                >
                  {hasText(ghost.title) && (
                    <div className="leading-5 font-medium text-foreground wrap-anywhere" dir="auto">
                      {ghost.title}
                    </div>
                  )}
                  {hasText(ghost.description) && (
                    <div
                      className="text-[13px] leading-5 text-muted-foreground wrap-anywhere"
                      dir="auto"
                    >
                      {ghost.description}
                    </div>
                  )}
                </div>
              )}
            </div>
            {t.action && (
              <button
                type="button"
                data-slot="toast-action"
                className="-my-1 h-7 min-w-0 max-w-[50%] flex-[0_1_auto] cursor-pointer self-center rounded-sm border border-border/80 bg-card px-2.5 text-[13px] leading-5 font-medium whitespace-nowrap text-foreground shadow-xs transition-[background-color,border-color,box-shadow,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:border-input hover:bg-muted/40 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none dark:bg-muted/60 dark:hover:bg-muted forced-colors:border-[CanvasText] [@media(hover:none)_and_(pointer:coarse)]:-my-2 [@media(hover:none)_and_(pointer:coarse)]:-me-0.5 [@media(hover:none)_and_(pointer:coarse)]:h-9 [@media(hover:none)_and_(pointer:coarse)]:px-3.5"
                title={typeof t.action.label === "string" ? t.action.label : undefined}
                onClick={(e) => {
                  t.action!.onClick(e);
                  if (!e.defaultPrevented) dismiss(t.id);
                }}
              >
                <span className="block truncate" dir="auto">
                  {t.action.label}
                </span>
              </button>
            )}
          </div>
          {hairline && timed && (
            <span
              data-slot="toast-timer"
              className={cn(
                "pointer-events-none absolute inset-x-3 bottom-0 h-px overflow-hidden transition-opacity duration-260 ease-out motion-reduce:transition-none",
                layout.behind && "opacity-0",
              )}
              aria-hidden="true"
            >
              <span
                key={t.version}
                className="block size-full bg-border animate-out slide-out-to-start ease-linear fill-mode-both forced-colors:bg-[Highlight]"
                style={{
                  animationDuration: `${duration}ms`,
                  animationPlayState: running ? "running" : "paused",
                }}
              />
            </span>
          )}
        </div>
        {closeButton && (
          <button
            type="button"
            data-slot="toast-close"
            className={cn(
              "absolute -top-[7px] -start-[7px] z-1 grid size-5 scale-80 cursor-pointer place-items-center rounded-full border border-border/80 bg-card p-0 text-muted-foreground opacity-0 shadow-xs [transition:opacity_160ms_ease,transform_200ms_cubic-bezier(0.22,1,0.36,1),color_160ms_ease,border-color_160ms_ease,box-shadow_160ms_ease] [-webkit-tap-highlight-color:transparent] before:absolute before:-inset-1.5 before:content-[''] hover:border-input hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none dark:bg-popover forced-colors:border-[CanvasText] [@media(hover:none)_and_(pointer:coarse)]:-top-2 [@media(hover:none)_and_(pointer:coarse)]:-start-2 [@media(hover:none)_and_(pointer:coarse)]:size-6 [@media(hover:none)_and_(pointer:coarse)]:before:-inset-2",
              !layout.behind &&
                "group-hover/toast:scale-100 group-hover/toast:opacity-100 group-focus-within/toast:scale-100 group-focus-within/toast:opacity-100 [@media(hover:none)_and_(pointer:coarse)]:scale-100 [@media(hover:none)_and_(pointer:coarse)]:opacity-100",
            )}
            aria-label="Dismiss notification"
            onClick={() => dismiss(t.id)}
          >
            <CloseGlyph />
          </button>
        )}
      </div>
    </li>
  );
}

const POSITIONS: ToastPosition[] = [
  "top-left",
  "top-center",
  "top-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
];
const PEEK = 10;
const SHRINK = 0.05;
const HIDDEN: Layout = { y: 0, scale: 1, height: 0, z: 0, behind: false, hidden: true };

export function Toaster({
  position = "bottom-right",
  inline = false,
  id,
  duration = 4000,
  visibleToasts = 3,
  expand = false,
  offset,
  gap = 10,
  hotkey = "F8",
  hairline = true,
  closeButton = true,
  label = "Notifications",
  className,
}: ToasterProps) {
  const all = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [polite, setPolite] = useState("");
  const [assertive, setAssertive] = useState("");
  const sectionRef = useRef<HTMLElement>(null);
  const frozen = useRef(new Map<string, Layout>());
  const lastFront = useRef(0);
  const returnFocus = useRef<HTMLElement | null>(null);
  const pointerType = useRef("mouse");
  const announced = useRef(new Map<string, number>());

  const where = POSITIONS.includes(position) ? position : "bottom-right";
  const [yEdge, xEdge] = where.split("-") as ["top" | "bottom", "left" | "center" | "right"];
  const edge: 1 | -1 = yEdge === "bottom" ? 1 : -1;

  const list = all.filter((t) => (t.toaster ?? null) === (id ?? null)).reverse();
  const live = list.filter((t) => !t.removing);
  const expanded = expand || hovered || focused || touched;
  const paused = hovered || focused || touched || tabHidden;
  const limit = Number.isFinite(visibleToasts) ? Math.max(1, Math.floor(visibleToasts)) : 3;
  const space = Number.isFinite(gap) ? gap : 10;

  const onHeight = useCallback((key: string, h: number) => {
    setHeights((map) => (map[key] === h ? map : { ...map, [key]: h }));
  }, []);

  const frontHeight = (live[0] && heights[keyOf(live[0])]) || lastFront.current;
  if (frontHeight) lastFront.current = frontHeight;
  const layouts = new Map<string, Layout>();
  let stacked = 0;
  live.forEach((t, i) => {
    const own = heights[keyOf(t)] ?? 0;
    const depth = Math.min(i, limit - 1);
    const layout: Layout = expanded
      ? { y: stacked, scale: 1, height: own, z: live.length - i, behind: false, hidden: i >= limit }
      : {
          y: depth * PEEK,
          scale: 1 - depth * SHRINK,
          height: i === 0 ? own : frontHeight,
          z: live.length - i,
          behind: i > 0,
          hidden: i >= limit,
        };
    if (i < limit) stacked += own + space;
    layouts.set(keyOf(t), layout);
    frozen.current.set(keyOf(t), layout);
  });
  const shown = Math.min(live.length, limit);
  const stackHeight = !live.length
    ? 0
    : expanded
      ? Math.max(0, stacked - space)
      : frontHeight + PEEK * (shown - 1);

  useEffect(() => {
    const keys = new Set(list.map(keyOf));
    setHeights((map) => {
      const stale = Object.keys(map).filter((k) => !keys.has(k));
      if (!stale.length) return map;
      const next = { ...map };
      stale.forEach((k) => delete next[k]);
      return next;
    });
    frozen.current.forEach((_, k) => !keys.has(k) && frozen.current.delete(k));
    if (!live.length) setTouched(false);
  }, [all]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    live.forEach((t) => {
      const key = keyOf(t);
      if (announced.current.get(key) === t.version) return;
      announced.current.set(key, t.version);
      const node = Array.from(section.querySelectorAll<HTMLElement>("[data-toast-id]")).find(
        (el) => el.dataset.toastId === key,
      );
      const text = node?.querySelector("[data-slot='toast-copy']")?.textContent?.trim();
      if (!text) return;
      const set = t.type === "error" ? setAssertive : setPolite;
      set((old) => (old === text ? `${text}\u00a0` : text));
    });
    announced.current.forEach(
      (_, k) => !list.some((t) => keyOf(t) === k) && announced.current.delete(k),
    );
  }, [all]);

  useEffect(() => {
    const sync = () => setTabHidden(document.visibilityState === "hidden");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    if (!touched) return;
    const onDown = (e: PointerEvent) => {
      if (!sectionRef.current?.contains(getEventTarget(e) as Node)) setTouched(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [touched]);

  const toastNodes = () =>
    Array.from(
      sectionRef.current?.querySelectorAll<HTMLElement>("[data-toast-id]:not([data-removing])") ??
        [],
    );

  useEffect(() => {
    if (!hotkey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== hotkey && e.code !== hotkey) return;
      const first = toastNodes().find((el) => !el.inert);
      if (!first) return;
      e.preventDefault();
      if (!sectionRef.current?.contains(getActiveElement()))
        returnFocus.current = getActiveElement() as HTMLElement | null;
      first.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hotkey]);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (e.key !== "Escape" || !live.length) return;
    e.preventDefault();
    e.stopPropagation();
    const host = (e.target as HTMLElement).closest<HTMLElement>("[data-toast-id]");
    const target = live.find((t) => keyOf(t) === host?.dataset.toastId) ?? live[0];
    const index = live.indexOf(target);
    dismiss(target.id);
    const next = live.filter((t) => t !== target)[Math.min(index, live.length - 2)];
    const nextNode = next && toastNodes().find((el) => el.dataset.toastId === keyOf(next));
    if (nextNode) nextNode.focus();
    else if (returnFocus.current?.isConnected) returnFocus.current.focus();
    else (getActiveElement() as HTMLElement | null)?.blur();
  };

  const onFocus = (e: ReactFocusEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).matches(":focus-visible")) setFocused(true);
  };
  const onBlur = (e: ReactFocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
  };

  const resolvedOffset =
    offset !== undefined && Number.isFinite(offset) ? offset : inline ? 20 : 24;
  const style = { "--toaster-offset": `${resolvedOffset}px` } as CSSProperties;

  return (
    <section
      ref={sectionRef}
      data-slot="toaster"
      className={cn(
        "@container box-border m-0 w-[356px] max-w-[calc(100%-2*var(--toaster-offset))] p-0 font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased outline-none max-[600px]:left-3 max-[600px]:right-3 max-[600px]:w-auto max-[600px]:max-w-none max-[600px]:translate-x-0",
        inline ? "absolute z-20" : "fixed z-9999",
        yEdge === "bottom"
          ? inline
            ? "bottom-(--toaster-offset) max-[600px]:bottom-3"
            : "bottom-[max(var(--toaster-offset),env(safe-area-inset-bottom))] max-[600px]:bottom-[max(12px,env(safe-area-inset-bottom))]"
          : "top-(--toaster-offset) max-[600px]:top-3",
        xEdge === "right" && "right-(--toaster-offset)",
        xEdge === "left" && "left-(--toaster-offset)",
        xEdge === "center" && "left-1/2 -translate-x-1/2",
        !live.length && "pointer-events-none",
        className,
      )}
      data-y={yEdge}
      data-x={xEdge}
      data-inline={inline || undefined}
      data-expanded={expanded || undefined}
      data-empty={!live.length || undefined}
      aria-label={hotkey ? `${label} (${hotkey})` : label}
      tabIndex={-1}
      style={style}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
      onPointerDownCapture={(e) => (pointerType.current = e.pointerType)}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHovered(false)}
      onClick={() => pointerType.current !== "mouse" && live.length > 1 && setTouched(true)}
    >
      <ol
        data-slot="toaster-list"
        className="relative m-0 list-none p-0"
        style={{ height: `${stackHeight}px` }}
      >
        {list.map((t) => (
          <ToastItem
            key={keyOf(t)}
            t={t}
            layout={layouts.get(keyOf(t)) ?? frozen.current.get(keyOf(t)) ?? HIDDEN}
            edge={edge}
            paused={paused || (layouts.get(keyOf(t))?.hidden ?? false)}
            defaultDuration={duration}
            hairline={hairline}
            closeButton={closeButton}
            onHeight={onHeight}
          />
        ))}
      </ol>

      <div className="sr-only" role="status" aria-live="polite">
        {polite}
      </div>
      <div className="sr-only" role="alert">
        {assertive}
      </div>
    </section>
  );
}
