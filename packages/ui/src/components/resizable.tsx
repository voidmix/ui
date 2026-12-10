"use client";

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type ResizableProps = ComponentPropsWithRef<"div"> & {
  direction?: "horizontal" | "vertical";
  onLayout?: (sizes: number[]) => void;
  keyboardStep?: number;
};

export type ResizablePanelProps = ComponentPropsWithRef<"div"> & {
  defaultSize?: number;
  minSize?: number;
  maxSize?: number;
  collapsible?: boolean;
  collapsedSize?: number;
};

export type ResizableHandleProps = ComponentPropsWithRef<"div"> & {
  withHandle?: boolean;
};

type Config = {
  min: number;
  max: number;
  collapsible: boolean;
  collapsed: number;
  initial?: number;
};
type Group = {
  direction: "horizontal" | "vertical";
  sizes: Record<string, number>;
  configs: Map<string, Config>;
  register: () => () => void;
  read: () => number[];
  resize: (
    handle: HTMLElement,
    change: (sizes: number[], cfg: Config[], at: number) => number[] | null,
    animate?: boolean,
  ) => void;
  dragging: (on: boolean) => void;
  step: number;
};

const Ctx = createContext<Group | null>(null);
const EPS = 0.01;
const PANEL = "data-rszc-panel";

export function Resizable({
  direction = "horizontal",
  onLayout,
  keyboardStep = 5,
  className,
  style,
  children,
  ref,
  ...rest
}: ResizableProps) {
  const el = useRef<HTMLDivElement | null>(null);
  const configs = useRef(new Map<string, Config>()).current;
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const sizesRef = useRef(sizes);
  sizesRef.current = sizes;
  const [panes, setPanes] = useState(0);
  const layout = useRef(onLayout);
  layout.current = onLayout;
  const snap = useRef(0);

  const order = useCallback(
    () =>
      el.current
        ? [...el.current.children]
            .filter((c) => c.hasAttribute(PANEL))
            .map((c) => c.getAttribute(PANEL)!)
        : [],
    [],
  );

  useLayoutEffect(() => {
    const ids = order();
    const cur = sizesRef.current;
    if (!ids.length) return;

    for (const id of [...configs.keys()]) if (!ids.includes(id)) configs.delete(id);
    const preferred = ids.map((id) => cur[id] ?? configs.get(id)?.initial);
    const missing = preferred.filter((n) => n === undefined).length;
    const remaining = 100 - preferred.reduce<number>((sum, n) => sum + (n ?? 0), 0);
    const share = missing && remaining > 0 ? remaining / missing : 100 / ids.length;
    const weights = preferred.map((n) => Math.max(0, n ?? share));
    const total = weights.reduce((sum, n) => sum + n, 0);
    const bounds = ids.map((id, i) => {
      const cfg = configs.get(id);
      const folded = cfg?.collapsible && preferred[i] === cfg.collapsed;
      return {
        min: folded ? cfg.collapsed : (cfg?.min ?? 0),
        max: folded ? cfg.collapsed : (cfg?.max ?? 100),
      };
    });
    const next = weights.map((weight, i) =>
      clamp(total ? (weight * 100) / total : share, bounds[i].min, bounds[i].max),
    );
    // Redistribute the difference only among panels with room in that direction.
    for (let pass = 0; pass < ids.length; pass++) {
      const delta = 100 - next.reduce((sum, n) => sum + n, 0);
      if (Math.abs(delta) < EPS) break;
      const room = next.map((n, i) => (delta > 0 ? bounds[i].max - n : n - bounds[i].min));
      const count = room.filter((n) => n > EPS).length;
      if (!count) break;
      next.forEach((n, i) => {
        next[i] = n + Math.sign(delta) * Math.min(room[i], Math.abs(delta) / count);
      });
    }
    const same =
      ids.length === Object.keys(cur).length &&
      ids.every((id, i) => Math.abs((cur[id] ?? -1) - next[i]) < EPS);
    if (!same) setSizes(Object.fromEntries(ids.map((id, i) => [id, next[i]])));
  }, [panes, order, configs]);

  const register = useCallback(() => {
    setPanes((n) => n + 1);
    return () => setPanes((n) => n + 1);
  }, []);

  const group = useMemo<Group>(
    () => ({
      direction,
      sizes,
      configs,
      step: keyboardStep,
      register,
      read: () => order().map((id) => sizesRef.current[id] ?? 0),
      dragging: (on) => el.current?.toggleAttribute("data-resizing", on),
      resize: (handle, change, animate) => {
        const ids = order();
        const before = prevPanel(handle);
        const at = before ? ids.indexOf(before) : -1;
        if (at < 0 || at >= ids.length - 1) return;
        const cur = ids.map((id) => sizesRef.current[id] ?? 0);
        const next = change(
          cur,
          ids.map(
            (id) => configs.get(id) ?? { min: 0, max: 100, collapsible: false, collapsed: 0 },
          ),
          at,
        );
        if (!next || next.every((s, i) => Math.abs(s - cur[i]) < EPS)) return;

        const g = el.current;
        if (g && animate) {
          g.setAttribute("data-snap", "");
          window.clearTimeout(snap.current);
          snap.current = window.setTimeout(() => g.removeAttribute("data-snap"), 240);
        }
        const out = Object.fromEntries(ids.map((id, i) => [id, next[i]]));
        sizesRef.current = out;
        setSizes(out);
        layout.current?.(next.map((s) => Math.round(s * 100) / 100));
      },
    }),
    [direction, sizes, configs, keyboardStep, register, order],
  );

  const setRef = useCallback(
    (node: HTMLDivElement | null) => {
      el.current = node;
      assign(ref, node);
    },
    [ref],
  );

  return (
    <Ctx.Provider value={group}>
      <div
        ref={setRef}
        data-slot="resizable-panel-group"
        data-direction={direction}
        className={cn(
          "box-border flex size-full min-h-0 min-w-0 overflow-hidden data-[resizing]:select-none [&[data-resizing]>[data-slot=resizable-panel]]:pointer-events-none motion-safe:[&[data-snap]>[data-slot=resizable-panel]]:transition-[flex-grow] motion-safe:[&[data-snap]>[data-slot=resizable-panel]]:duration-[220ms] motion-safe:[&[data-snap]>[data-slot=resizable-panel]]:ease-[cubic-bezier(0.22,1,0.36,1)]",
          direction === "vertical"
            ? "flex-col data-[resizing]:cursor-row-resize"
            : "data-[resizing]:cursor-col-resize",
          className,
        )}
        style={style}
        {...rest}
      >
        {children}
      </div>
    </Ctx.Provider>
  );
}

export function ResizablePanel({
  defaultSize,
  minSize = 0,
  maxSize = 100,
  collapsible = false,
  collapsedSize = 0,
  id,
  className,
  style,
  children,
  ...rest
}: ResizablePanelProps) {
  const group = useContext(Ctx);
  const auto = useId();
  const key = id ?? auto;
  const min = clamp(minSize, 0, 100);

  group?.configs.set(key, {
    min,
    max: clamp(maxSize, min, 100),
    collapsible,
    collapsed: clamp(collapsedSize, 0, min),
    initial: defaultSize,
  });

  useLayoutEffect(() => {
    if (!group) return;
    return group.register();
  }, [key, min, maxSize, collapsible, collapsedSize, defaultSize, group?.register]);

  const size = group?.sizes[key] ?? defaultSize;
  const cfg = group?.configs.get(key);
  const folded = !!cfg?.collapsible && size != null && size <= cfg.collapsed + EPS;

  const hidden = folded && size! <= EPS;

  return (
    <div
      id={key}
      data-slot="resizable-panel"
      className={cn("relative min-h-0 min-w-0 overflow-auto", className)}
      {...{ [PANEL]: key }}
      data-collapsed={folded ? "" : undefined}
      inert={hidden || undefined}
      style={{ flex: `${size ?? 1} 1 0px`, ...style } as CSSProperties}
      {...rest}
    >
      {children}
    </div>
  );
}

export function ResizableHandle({
  withHandle = false,
  ref,
  className,
  "aria-label": ariaLabel,
  ...rest
}: ResizableHandleProps) {
  const group = useContext(Ctx);
  const self = useRef<HTMLDivElement | null>(null);
  const setHandle = useCallback(
    (node: HTMLDivElement | null) => {
      self.current = node;
      if (typeof ref === "function") {
        const cleanup = ref(node);
        if (cleanup)
          return () => {
            self.current = null;
            cleanup();
          };
      } else if (ref) ref.current = node;
    },
    [ref],
  );
  const start = useRef<{ pos: number; px: number; sizes: number[]; sign: number } | null>(null);

  const restore = useRef<Record<string, number>>({});
  const [near, setNear] = useState<{ before?: string; after?: string }>({});
  const [active, setActive] = useState(false);
  const horizontal = (group?.direction ?? "horizontal") === "horizontal";

  useLayoutEffect(() => {
    const el = self.current;
    if (!el) return;
    const before = prevPanel(el) ?? undefined;
    const after = nextPanel(el) ?? undefined;
    if (before !== near.before || after !== near.after) setNear({ before, after });
  });

  if (!group) return null;
  const cfg = near.before ? group.configs.get(near.before) : undefined;
  const now = near.before ? group.sizes[near.before] : undefined;

  const rtl = () =>
    horizontal && !!self.current && getComputedStyle(self.current).direction === "rtl";

  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = self.current;
    const g = el?.parentElement;
    if (e.button !== 0 || !el || !g) return;
    e.preventDefault();
    el.focus({ preventScroll: true });

    const rect = g.getBoundingClientRect();
    const scale = horizontal
      ? rect.width / (g.offsetWidth || 1)
      : rect.height / (g.offsetHeight || 1);
    const px =
      [...g.children]
        .filter((c) => c.hasAttribute(PANEL))
        .reduce(
          (s, c) =>
            s + (horizontal ? (c as HTMLElement).offsetWidth : (c as HTMLElement).offsetHeight),
          0,
        ) * (scale || 1);
    start.current = {
      pos: horizontal ? e.clientX : e.clientY,
      px: Math.max(1, px),
      sizes: group.read(),
      sign: rtl() ? -1 : 1,
    };
    el.setPointerCapture(e.pointerId);
    setActive(true);
    group.dragging(true);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s || !self.current || !s.sizes.length) return;
    const delta = (((horizontal ? e.clientX : e.clientY) - s.pos) / s.px) * 100 * s.sign;
    group.resize(self.current, (_, cfg, at) => shift(s.sizes, cfg, at, delta));
  };
  const up = () => {
    if (!start.current) return;
    start.current = null;
    setActive(false);
    group.dragging(false);
  };

  const toggle = () => {
    const el = self.current;
    if (!el) return;
    group.resize(
      el,
      (sizes, cfg, at) => {
        const side = cfg[at].collapsible ? at : cfg[at + 1].collapsible ? at + 1 : -1;
        if (side < 0) return null;
        const c = cfg[side];
        const id = side === at ? near.before : near.after;
        const sign = side === at ? 1 : -1;
        if (sizes[side] <= c.collapsed + EPS) {
          const back = clamp(restore.current[id ?? ""] ?? c.initial ?? c.min, c.min, c.max);
          return shift(sizes, cfg, at, (back - sizes[side]) * sign, true);
        }
        if (id) restore.current[id] = sizes[side];
        return shift(sizes, cfg, at, (c.collapsed - sizes[side]) * sign);
      },
      true,
    );
  };

  const key = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const el = self.current;
    if (!el) return;
    const step = group.step * (e.shiftKey ? 2 : 1);
    const back = horizontal ? (rtl() ? "ArrowRight" : "ArrowLeft") : "ArrowUp";
    const fwd = horizontal ? (rtl() ? "ArrowLeft" : "ArrowRight") : "ArrowDown";
    if (e.key === back || e.key === fwd) {
      e.preventDefault();
      group.resize(
        el,
        (sizes, cfg, at) => shift(sizes, cfg, at, e.key === fwd ? step : -step, true),
        true,
      );
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      group.resize(
        el,
        (sizes, cfg, at) =>
          shift(sizes, cfg, at, (e.key === "Home" ? cfg[at].min : cfg[at].max) - sizes[at], true),
        true,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      toggle();
    }
  };

  const reset = () => {
    const el = self.current;
    if (!el) return;
    group.resize(
      el,
      (sizes, cfg, at) =>
        cfg[at].initial == null ? null : shift(sizes, cfg, at, cfg[at].initial - sizes[at], true),
      true,
    );
  };

  return (
    <div
      ref={setHandle}
      data-slot="resizable-handle"
      className={cn(
        "relative z-[1] flex-none touch-none border-0 border-solid border-border outline-none select-none transition-[border-color] duration-150 ease-out after:absolute after:rounded-[4px] after:content-[''] hover:border-foreground/22 hover:delay-[120ms] focus-visible:border-foreground/22 focus-visible:delay-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring motion-reduce:transition-none forced-colors:border-[CanvasText] dark:hover:border-foreground/30 dark:focus-visible:border-foreground/30",
        horizontal
          ? "w-0 cursor-col-resize border-s-[0.5px] after:inset-y-0 after:-inset-x-1.5 [@media(pointer:coarse)]:after:-inset-x-3"
          : "h-0 cursor-row-resize border-t-[0.5px] after:inset-x-0 after:-inset-y-1.5 [@media(pointer:coarse)]:after:-inset-y-3",
        active && "border-foreground/22 delay-0 dark:border-foreground/30",
        className,
      )}
      role="separator"
      tabIndex={0}
      aria-orientation={horizontal ? "vertical" : "horizontal"}
      aria-label={ariaLabel ?? "Resize"}
      aria-controls={near.before}
      aria-valuenow={now != null ? Math.round(now) : undefined}
      aria-valuemin={cfg ? Math.round(cfg.collapsible ? cfg.collapsed : cfg.min) : 0}
      aria-valuemax={cfg ? Math.round(cfg.max) : 100}
      data-dragging={active || undefined}
      {...rest}
      onPointerDown={(e) => {
        rest.onPointerDown?.(e);
        if (!e.defaultPrevented) down(e);
      }}
      onPointerMove={(e) => {
        rest.onPointerMove?.(e);
        if (!e.defaultPrevented) move(e);
      }}
      onPointerUp={(e) => {
        rest.onPointerUp?.(e);
        up();
      }}
      onPointerCancel={(e) => {
        rest.onPointerCancel?.(e);
        up();
      }}
      onLostPointerCapture={(e) => {
        rest.onLostPointerCapture?.(e);
        up();
      }}
      onDoubleClick={(e) => {
        rest.onDoubleClick?.(e);
        if (!e.defaultPrevented) reset();
      }}
      onKeyDown={(e) => {
        rest.onKeyDown?.(e);
        if (!e.defaultPrevented) key(e);
      }}
    >
      {withHandle && (
        <span
          data-slot="resizable-grip"
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-1/2 left-1/2 z-[1] -translate-x-1/2 -translate-y-1/2 rounded-full bg-card shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--foreground)_10%,transparent),0_1px_2px_rgb(0_0_0/0.06)] dark:shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--foreground)_16%,transparent),0_1px_2px_rgb(0_0_0/0.25)] forced-colors:border forced-colors:border-[CanvasText]",
            horizontal
              ? "h-6 w-1.5 [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:w-2"
              : "h-1.5 w-6 [@media(pointer:coarse)]:h-2 [@media(pointer:coarse)]:w-8",
          )}
        />
      )}
    </div>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function prevPanel(el: Element) {
  let n = el.previousElementSibling;
  while (n && !n.hasAttribute(PANEL)) n = n.previousElementSibling;
  return n?.getAttribute(PANEL) ?? null;
}
function nextPanel(el: Element) {
  let n = el.nextElementSibling;
  while (n && !n.hasAttribute(PANEL)) n = n.nextElementSibling;
  return n?.getAttribute(PANEL) ?? null;
}

function shift(
  start: number[],
  cfg: Config[],
  at: number,
  delta: number,
  keyboard = false,
): number[] {
  const next = start.slice();
  if (Math.abs(delta) < EPS) return next;
  const grow = delta > 0 ? at : at + 1;
  const order: number[] = [];
  if (delta > 0) for (let i = at + 1; i < start.length; i++) order.push(i);
  else for (let i = at; i >= 0; i--) order.push(i);
  const g = cfg[grow];
  let want = Math.abs(delta);
  const opening = g.collapsible && start[grow] <= g.collapsed + EPS && g.min > g.collapsed;
  if (opening) {
    if (!keyboard && want < (g.min - g.collapsed) / 2) return next;
    want = Math.max(want, g.min - g.collapsed);
  }
  want = Math.min(want, g.max - start[grow]);
  if (want <= EPS) return next;
  let taken = 0;
  for (const i of order) {
    const c = cfg[i];
    const need = want - taken;
    if (need <= EPS) break;
    const room = Math.max(0, start[i] - c.min);
    const open = !(c.collapsible && start[i] <= c.collapsed + EPS);

    if (
      i === order[0] &&
      c.collapsible &&
      open &&
      need > room + (c.min - c.collapsed) / 2 &&
      start[grow] + (start[i] - c.collapsed) <= g.max + EPS
    ) {
      taken += start[i] - c.collapsed;
      next[i] = c.collapsed;
      break;
    }
    if (!open) continue;
    const take = Math.min(room, need);
    next[i] = start[i] - take;
    taken += take;
  }

  if (opening && taken < g.min - g.collapsed - EPS) return start.slice();
  next[grow] = start[grow] + taken;
  return next;
}

function assign<T>(ref: Ref<T> | undefined, el: T | null) {
  if (typeof ref === "function") ref(el);
  else if (ref) (ref as { current: T | null }).current = el;
}
