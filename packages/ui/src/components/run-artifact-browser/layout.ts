import type { FinderPoint } from "../run-artifact-browser";
export function layoutIcons<T extends { id: string }>(
  items: T[],
  gw: number,
  saved: Record<string, FinderPoint> = {},
) {
  const narrow = gw > 0 && gw < 400;
  const cw = narrow ? 92 : 104;
  const ch = narrow ? 112 : 118;
  const px = narrow ? 8 : 16;
  const py = narrow ? 14 : 18;
  const rowH = ch + 6;
  const width = gw || 600;
  const cols = Math.max(1, Math.floor((width - 2 * px) / (cw + 4)));
  const step = (width - 2 * px) / cols;
  const clamp = (p: FinderPoint) => ({
    x: Math.round(Math.max(0, Math.min(width - cw, p.x))),
    y: Math.round(Math.max(0, p.y)),
  });
  const slot = (n: number) => ({
    x: Math.round(px + (n % cols) * step + (step - cw) / 2),
    y: py + Math.floor(n / cols) * rowH,
  });

  const at = new Map<string, FinderPoint>();
  const taken: FinderPoint[] = [];
  items.forEach((e) => {
    const p = saved[e.id];
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y))
      taken.push(at.set(e.id, clamp(p)).get(e.id)!);
  });
  const free = (p: FinderPoint) =>
    taken.every((t) => Math.abs(t.x - p.x) > cw * 0.6 || Math.abs(t.y - p.y) > ch * 0.6);
  let k = 0;
  items.forEach((e) => {
    if (at.has(e.id)) return;
    while (!free(slot(k))) k++;
    taken.push(at.set(e.id, slot(k++)).get(e.id)!);
  });
  let height = 0;
  at.forEach((p) => (height = Math.max(height, p.y + ch)));
  // Reading order – rows from the top, left to right in each – for Tab, Home, End and screen readers
  const sorted = [...items].sort((a, b) => {
    const p = at.get(a.id)!;
    const q = at.get(b.id)!;
    return Math.round(p.y / rowH) - Math.round(q.y / rowH) || p.x - q.x;
  });
  return {
    at,
    cw,
    ch,
    rowH,
    step,
    height: height + py,
    sorted,
    clamp,
  };
}
