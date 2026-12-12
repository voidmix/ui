export type Rect = { x: number; y: number; w: number; h: number };
export type Side = "top" | "bottom" | "left" | "right";
export const CARD_H = 74;
export const AGENT_W = 224;
export const AGENT_H = 100;

export const SPOTS = 6;
export const ANGLES = [30, 60, 80, 100, 120, 150];
export const fillOrder = (n: number) => {
  const mid = (n - 1) / 2;
  return Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b,
  );
};

export const elbowX = (x1: number, y1: number, x2: number, y2: number, bar: number, R = 8) => {
  const dy = y2 - y1;
  if (Math.abs(dy) < 2) return `M${x1} ${y1}H${x2}`;
  const s1 = Math.sign(bar - x1) || 1;
  const s2 = Math.sign(x2 - bar) || 1;
  const sy = Math.sign(dy);
  const r = Math.max(0, Math.min(R, Math.abs(dy) / 2, Math.abs(bar - x1), Math.abs(x2 - bar)));
  return `M${x1} ${y1}H${bar - s1 * r}Q${bar} ${y1} ${bar} ${y1 + sy * r}V${y2 - sy * r}Q${bar} ${y2} ${bar + s2 * r} ${y2}H${x2}`;
};

const elbowY = (x1: number, y1: number, x2: number, y2: number, bar: number, R = 8) => {
  const dx = x2 - x1;
  if (Math.abs(dx) < 2) return `M${x1} ${y1}V${y2}`;
  const s1 = Math.sign(bar - y1) || 1;
  const s2 = Math.sign(y2 - bar) || 1;
  const sx = Math.sign(dx);
  const r = Math.max(0, Math.min(R, Math.abs(dx) / 2, Math.abs(bar - y1), Math.abs(y2 - bar)));
  return `M${x1} ${y1}V${bar - s1 * r}Q${x1} ${bar} ${x1 + sx * r} ${bar}H${x2 - sx * r}Q${x2} ${bar} ${x2} ${bar + s2 * r}V${y2}`;
};

export const hang = (x1: number, y1: number, x2: number, y2: number, R = 8) => {
  const r = Math.max(0, Math.min(R, (x2 - x1) / 2, (y2 - y1) / 2));
  return x2 - x1 < 2
    ? `M${x1} ${y1}V${y2}`
    : `M${x1} ${y1}V${y2 - r}Q${x1} ${y2} ${x1 + r} ${y2}H${x2}`;
};

export const connect = (
  A: Rect,
  c: Rect,
  start: number,
): { d: string; from: [number, number]; side: Side } => {
  const cy = c.y + c.h / 2;
  const cx = c.x + c.w / 2;
  if (c.x + c.w <= A.x - 16) {
    const bar = Math.round(c.x + c.w + (A.x - c.x - c.w) / 2);
    return { d: elbowX(A.x, start, c.x + c.w, cy, bar), from: [A.x, start], side: "right" };
  }
  if (c.x >= A.x + A.w + 16) {
    const bar = Math.round(A.x + A.w + (c.x - A.x - A.w) / 2);
    return { d: elbowX(A.x + A.w, start, c.x, cy, bar), from: [A.x + A.w, start], side: "left" };
  }

  if (c.y + c.h <= A.y) {
    const bar = Math.round(Math.min(c.y + c.h + 14, (c.y + c.h + A.y) / 2));
    return { d: elbowY(start, A.y, cx, c.y + c.h, bar), from: [start, A.y], side: "bottom" };
  }
  const bar = Math.round(Math.max(c.y - 14, (A.y + A.h + c.y) / 2));
  return { d: elbowY(start, A.y + A.h, cx, c.y, bar), from: [start, A.y + A.h], side: "top" };
};

export const wire = (A: Rect, cards: { key: string; r: Rect }[]) => {
  const out = new Map<string, number>();
  const beside = (sgn: -1 | 1) =>
    cards
      .filter(({ r }) => (sgn < 0 ? r.x + r.w <= A.x - 16 : r.x >= A.x + A.w + 16))
      .sort((a, b) => a.r.y - b.r.y);
  for (const list of [beside(-1), beside(1)]) {
    list.forEach(({ key }, i) =>
      out.set(
        key,
        Math.round(
          list.length === 1 ? A.y + A.h / 2 : A.y + 18 + (i * (A.h - 36)) / (list.length - 1),
        ),
      ),
    );
  }
  for (const { key, r } of cards) {
    if (out.has(key)) continue;
    out.set(key, Math.round(Math.min(A.x + A.w - 20, Math.max(A.x + 20, r.x + r.w / 2))));
  }
  return out;
};

export const reverse = (d: string) => {
  const tokens = d.match(/[MHVQL][^MHVQL]*/g) ?? [];
  let x = 0;
  let y = 0;
  const pts: { q?: [number, number]; to: [number, number] }[] = [];
  for (const t of tokens) {
    const n = t
      .slice(1)
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    const c = t[0];
    if (c === "Q") {
      pts.push({ q: [n[0], n[1]], to: [n[2], n[3]] });
      [x, y] = [n[2], n[3]];
      continue;
    }
    if (c === "M" || c === "L") [x, y] = [n[0], n[1]];
    else if (c === "H") x = n[0];
    else if (c === "V") y = n[0];
    pts.push({ to: [x, y] });
  }
  if (!pts.length) return d;
  let out = `M${pts[pts.length - 1].to[0]} ${pts[pts.length - 1].to[1]}`;
  for (let i = pts.length - 1; i > 0; i--) {
    const prev = pts[i - 1].to;
    const q = pts[i].q;
    out += q ? `Q${q[0]} ${q[1]} ${prev[0]} ${prev[1]}` : `L${prev[0]} ${prev[1]}`;
  }
  return out;
};
