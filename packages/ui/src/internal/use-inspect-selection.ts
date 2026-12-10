import { useState, useEffect, type CSSProperties, type RefObject } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";

const IN_MS = 560;
const OUT_MS = 180;
const GAP_MS = 120;

type Row = {
  name: string;
  x: number;
  top: number;
  height: number;
  width: number;
  card: { x: number; y: number; w: number; h: number };
};
type Card = { x: number; y: number; w: number; h: number; rows: Row[] };

const offset = (from: HTMLElement, to: HTMLElement) => {
  let x = 0;
  let y = 0;
  for (let e: HTMLElement | null = from; e && e !== to; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  return { x, y };
};

export function useInspectSelection(
  stage: RefObject<HTMLDivElement | null>,
  playing: boolean,
  hold: number,
  delay: number,
) {
  const [card, setCard] = useState<Card | null>(null);
  const [step, setStep] = useState(0);
  const [shown, setShown] = useState(false);

  useLayoutEffect(() => {
    const el = stage.current;
    const node = el?.querySelector<HTMLElement>("[data-main]");
    if (!el || !node) return;
    const measure = () => {
      const n = offset(node, el);
      const rows = [...el.querySelectorAll<HTMLElement>("[data-row]")]
        .sort((a, b) => Number(a.dataset.order) - Number(b.dataset.order))
        .map((r) => {
          const holder = r.closest<HTMLElement>("[data-card]") ?? node;
          const h = offset(holder, el);
          const c = { x: h.x - n.x, y: h.y - n.y, w: holder.offsetWidth, h: holder.offsetHeight };
          const at = offset(r, holder);

          const cs = getComputedStyle(r);
          const left = parseFloat(cs.paddingLeft) || 0;
          const right = parseFloat(cs.paddingRight) || 0;
          return {
            name: r.dataset.row ?? "",
            x: c.x + at.x + left,
            top: c.y + at.y,
            height: r.offsetHeight,
            width: r.offsetWidth - left - right,
            card: c,
          };
        });
      setCard({ x: n.x, y: n.y, w: node.offsetWidth, h: node.offsetHeight, rows });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [stage]);

  const count = card?.rows.length ?? 0;
  useEffect(() => {
    if (!count) return;
    if (!playing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStep(0);
      setShown(true);
      return;
    }
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    let i = 0;
    const next = () => {
      setStep(i);
      later(() => setShown(true), 30);
      later(() => setShown(false), 30 + IN_MS + hold);
      later(
        () => {
          i = (i + 1) % count;
          next();
        },
        30 + IN_MS + hold + OUT_MS + GAP_MS,
      );
    };
    setShown(false);
    later(next, delay);
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [count, playing, hold, delay]);

  const row = card?.rows[step % (count || 1)];
  const style =
    card && row
      ? ({
          "--x": `${card.x}px`,
          "--y": `${card.y}px`,
          "--w": `${card.w}px`,
          "--h": `${card.h}px`,
          "--cx": `${row.card.x}px`,
          "--cy": `${row.card.y}px`,
          "--cw": `${row.card.w}px`,
          "--ch": `${row.card.h}px`,
          "--ft": `${row.top - 10}px`,
          "--fh": `${row.height + 20}px`,
          "--rx": `${row.x}px`,
          "--rw": `${row.width}px`,
        } as CSSProperties)
      : undefined;
  return { row, style, shown, last: !!card && row === card.rows[count - 1] };
}
