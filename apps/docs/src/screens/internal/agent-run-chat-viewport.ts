import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import type { ArAgent } from "./agent-run-chat-fixture";

/* ---------- Layout ---------- */

const CARD_W = 248;
/** Fixed, so nothing jumps: 12 · head 24 · 8 · role 16 · 10 · three steps of 22 · 10 */
const CARD_H = 152;
const GAP = 28;
const DROP = 88;

const layoutOf = (agents: ArAgent[], narrow = false) => {
  const kids = agents.filter((a) => a.parent);
  // Narrow: the agents hang under the orchestrator one below the other, on a line down the left – room left for a block
  if (narrow) {
    const pos = new Map<string, { x: number; y: number }>();
    const root = agents.find((a) => !a.parent);
    if (root) pos.set(root.id, { x: 0, y: 0 });
    let y = CARD_H + 40;
    const x1 = 18;
    const lines = kids.map((k) => {
      pos.set(k.id, { x: 28, y });
      const ym = y + 24;
      const d = `M${x1} ${CARD_H}V${ym - 10}Q${x1} ${ym} ${x1 + 10} ${ym}H28`;
      const end: [number, number] = [28, ym];
      y += CARD_H + 24 + (k.block ? 118 : 0);
      return { id: k.id, d, start: [x1, CARD_H] as [number, number], end };
    });
    return { pos, lines, w: CARD_W + 28, h: y - 24 };
  }
  const w = Math.max(CARD_W, kids.length * CARD_W + (kids.length - 1) * GAP);
  const pos = new Map<string, { x: number; y: number }>();
  const root = agents.find((a) => !a.parent);
  if (root) pos.set(root.id, { x: (w - CARD_W) / 2, y: 0 });
  kids.forEach((k, i) => pos.set(k.id, { x: i * (CARD_W + GAP), y: CARD_H + DROP }));
  // The lines: down from the orchestrator, along a bar, down into each agent – with rounded corners
  const x1 = w / 2;
  const y1 = CARD_H;
  const mid = CARD_H + DROP / 2;
  const lines = kids.map((k) => {
    const p = pos.get(k.id)!;
    const x2 = p.x + CARD_W / 2;
    const r = Math.min(10, Math.abs(x2 - x1) / 2);
    const s = Math.sign(x2 - x1);
    const d =
      Math.abs(x2 - x1) < 1
        ? `M${x1} ${y1}V${p.y}`
        : `M${x1} ${y1}V${mid - r}Q${x1} ${mid} ${x1 + s * r} ${mid}H${x2 - s * r}Q${x2} ${mid} ${x2} ${mid + r}V${p.y}`;
    return { id: k.id, d, start: [x1, y1] as [number, number], end: [x2, p.y] as [number, number] };
  });
  return { pos, lines, w, h: CARD_H * 2 + DROP + (agents.some((agent) => agent.block) ? 112 : 0) };
};

type View = { x: number; y: number; k: number; duration: number };
type Point = { x: number; y: number };
type Drag = { pointerId: number; origin: Point; view: View; moved: boolean };

function gesture(points: Map<number, Point>) {
  const [a, b] = points.values();
  if (!a || !b) return null;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
}

function zoomAt(view: View, factor: number, origin: Point, target = origin, duration = 0): View {
  const k = Math.max(0.18, Math.min(2, view.k * factor));
  return {
    k,
    duration,
    x: target.x - (origin.x - view.x) * (k / view.k),
    y: target.y - (origin.y - view.y) * (k / view.k),
  };
}
type ViewportProps = {
  agents: ArAgent[];
  blockEvent: { id: string } | null;
  loading: boolean;
  open: string | null;
  pane: "chat" | "run";
  onBackgroundClick: () => void;
};

export function useAgentRunViewport({
  agents,
  blockEvent,
  loading,
  open,
  pane,
  onBackgroundClick,
}: ViewportProps) {
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1, duration: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const touches = useRef(new Map<number, Point>());
  const pinch = useRef<{ origin: NonNullable<ReturnType<typeof gesture>>; view: View } | null>(
    null,
  );
  const viewRef = useRef(view);
  viewRef.current = view;
  const [flash, setFlash] = useState<string | null>(null);
  const [narrow, setNarrow] = useState(false);
  const {
    pos,
    lines,
    w: mapW,
    h: mapH,
  } = useMemo(() => layoutOf(agents, narrow), [agents, narrow]);
  const posRef = useRef(pos);
  posRef.current = pos;
  const focusAgent = (id: string, showBlock = false) => {
    const el = stage.current;
    const p = posRef.current.get(id);
    if (!el?.clientWidth || !p) return;
    const side = el.querySelector<HTMLElement>(".ui-cag-detail");
    const right = el.clientWidth - (side && !narrow ? side.offsetWidth + 16 : 0);
    setView((v) => {
      const pad = Math.min(24, right / 10);
      const top = 60;
      const bottom = el.clientHeight - 60;
      const x = p.x * v.k + v.x;
      const y = p.y * v.k + v.y;
      const width = CARD_W * v.k;
      const height = (CARD_H + (showBlock ? 110 : 0)) * v.k;
      const dx = x < pad ? pad - x : Math.min(0, right - pad - x - width);
      const dy = y < top || height >= bottom - top ? top - y : Math.min(0, bottom - y - height);
      return dx || dy ? { ...v, x: v.x + dx, y: v.y + dy, duration: 0.38 } : v;
    });
  };
  useEffect(() => {
    if (!blockEvent) return;
    setFlash(blockEvent.id);
    focusAgent(blockEvent.id, true);
    const timeout = window.setTimeout(() => setFlash(null), 1400);
    return () => window.clearTimeout(timeout);
    // Block position is read from the latest layout after its update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blockEvent]);
  useEffect(() => {
    if (pane !== "run" || !open) return;
    const frame = requestAnimationFrame(() => focusAgent(open, true));
    return () => cancelAnimationFrame(frame);
    // A newly opened agent can be selected while the canvas is hidden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pane, open]);

  /* ----- The canvas: fit, pan, zoom ----- */
  const fit = (animate = true) => {
    const el = stage.current;
    if (!el || !el.clientWidth) return;
    const width = el.clientWidth;
    const height = Math.max(120, el.clientHeight - 120);
    const fitWidth = (width - Math.min(72, width / 6)) / mapW;
    const fitHeight = height / mapH;
    const k = Math.min(1, fitWidth, narrow && !animate ? 1 : fitHeight);
    setView({
      x: (width - mapW * k) / 2,
      y: narrow && !animate ? 60 : 56 + Math.max(0, (height - mapH * k) / 2),
      k,
      duration: animate ? 0.38 : 0,
    });
  };
  const fitRef = useRef(fit);
  fitRef.current = fit;
  useLayoutEffect(() => {
    if (!loading) fitRef.current(false);
  }, [loading, narrow, pane]);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (!el.clientWidth) return;
      const nextNarrow = el.clientWidth < 640;
      if (nextNarrow === narrow) fitRef.current(false);
      else setNarrow(nextNarrow);
    });
    ro.observe(el);
    const wheel = (e: WheelEvent) => {
      if (e.target instanceof Element && e.target.closest(".ui-cag-detail")) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        const point = { x: e.clientX - r.left, y: e.clientY - r.top };
        setView((v) => zoomAt(v, Math.exp(-e.deltaY * 0.01), point));
      } else setView((v) => ({ ...v, duration: 0, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      ro.disconnect();
      el.removeEventListener("wheel", wheel);
    };
  }, [narrow]);
  const zoom = (factor: number) => {
    const el = stage.current;
    if (!el) return;
    const center = { x: el.clientWidth / 2, y: el.clientHeight / 2 };
    setView((v) => zoomAt(v, factor, center, center, 0.22));
  };
  const localPoint = (e: PointerEvent<HTMLDivElement>) => {
    const bounds = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - bounds.left, y: e.clientY - bounds.top };
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (
      (e.target as Element).closest("button, .ui-cag-card, .ui-cag-detail, .ui-cag-tb") ||
      e.button !== 0
    )
      return;
    const point = localPoint(e);
    if (e.pointerType === "touch") touches.current.set(e.pointerId, point);
    const start = gesture(touches.current);
    if (start) {
      pinch.current = { origin: start, view: viewRef.current };
      drag.current = null;
    } else {
      drag.current = { pointerId: e.pointerId, origin: point, view: viewRef.current, moved: false };
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const point = localPoint(e);
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, point);
    const pinching = pinch.current;
    const next = gesture(touches.current);
    if (pinching && next) {
      if (pinching.origin.distance > 0)
        setView(
          zoomAt(pinching.view, next.distance / pinching.origin.distance, pinching.origin, next),
        );
      return;
    }
    const dragging = drag.current;
    if (!dragging || dragging.pointerId !== e.pointerId) return;
    const dx = point.x - dragging.origin.x;
    const dy = point.y - dragging.origin.y;
    if (!dragging.moved && Math.hypot(dx, dy) < 4) return;
    dragging.moved = true;
    setView({ ...dragging.view, duration: 0, x: dragging.view.x + dx, y: dragging.view.y + dy });
  };
  const endPointer = (e: PointerEvent<HTMLDivElement>) => {
    touches.current.delete(e.pointerId);
    if (pinch.current) {
      if (touches.current.size >= 2) return;
      pinch.current = null;
      const [remaining] = touches.current;
      if (remaining)
        drag.current = {
          pointerId: remaining[0],
          origin: remaining[1],
          view: viewRef.current,
          moved: true,
        };
      return;
    }
    const dragging = drag.current;
    if (dragging?.pointerId !== e.pointerId) return;
    drag.current = null;
    if (!dragging.moved && e.type === "pointerup") onBackgroundClick();
  };

  return {
    stage,
    view,
    pos,
    lines,
    narrow,
    flash,
    fit,
    zoom,
    focusAgent,
    onDown,
    onMove,
    endPointer,
  };
}
