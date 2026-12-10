import type { MachineState, MachineTransition } from "./agent-state-machine-model";

/* Geometry, px */
export const NODE_W = 150;
export const NODE_H = 58;
const COL = 196;
const ROW = 116;
const START = 44;
const TOP = 44;
const UNDER = 14;

type Placed = { s: MachineState; col: number; row: number; x: number; y: number };
export type Edge = {
  t: MachineTransition;
  id: string;
  from: Placed;
  to: Placed;
  d: string;
  head: string;
  dot: [number, number];
  chip: [number, number];
  kind: "forward" | "down" | "up" | "back" | "self";
};

function transitionId(transition: MachineTransition) {
  return transition.id ?? `${transition.from}->${transition.to}`;
}

export function layoutStateMachine(
  states: MachineState[],
  transitions: MachineTransition[],
  viewportWidth: number,
) {
  const byId = new Map<string, MachineState>();
  states.forEach((s) => !byId.has(s.id) && byId.set(s.id, s));
  const list = [...byId.values()];
  const shownById = new Map<string, MachineTransition>();
  for (const transition of transitions) {
    const id = transitionId(transition);
    if (byId.has(transition.from) && byId.has(transition.to) && !shownById.has(id)) {
      shownById.set(id, transition);
    }
  }
  const shown = [...shownById.values()];
  // Columns: the first state at 0, every other one column after the first state that leads to it (breadth first)
  const col = new Map<string, number>();
  if (list.length) {
    const first = list[0].id;
    col.set(first, 0);
    const queue = [first];
    while (queue.length) {
      const id = queue.shift()!;
      shown
        .filter((t) => t.from === id && !col.has(t.to))
        .forEach((t) => {
          col.set(t.to, col.get(id)! + 1);
          queue.push(t.to);
        });
    }
  }
  // States nothing leads to go after the rest; set columns and rows win
  let spare = Math.max(-1, ...col.values()) + 1;
  list.forEach((s) => !col.has(s.id) && col.set(s.id, spare++));
  list.forEach(
    (s) =>
      s.col !== undefined &&
      Number.isFinite(s.col) &&
      col.set(s.id, Math.max(0, Math.round(s.col))),
  );
  const rows = new Map<string, number>();
  const used = new Map<number, Set<number>>();
  list.forEach((s) => {
    if (s.row === undefined || !Number.isFinite(s.row)) return;
    const r = Math.max(0, Math.round(s.row));
    rows.set(s.id, r);
    (used.get(col.get(s.id)!) ?? used.set(col.get(s.id)!, new Set()).get(col.get(s.id)!)!).add(r);
  });
  list.forEach((s) => {
    if (rows.has(s.id)) return;
    const c = col.get(s.id)!;
    const set = used.get(c) ?? used.set(c, new Set()).get(c)!;
    let r = 0;
    while (set.has(r)) r++;
    set.add(r);
    rows.set(s.id, r);
  });
  const cols = Math.max(0, ...col.values()) + (list.length ? 1 : 0);
  const rowCount = Math.max(0, ...rows.values()) + (list.length ? 1 : 0);
  const loops = shown.some((t) => t.from === t.to);
  // Lines back to an earlier state go over the top where nothing sits above their ends, otherwise under everything –
  // never through a card; the shorter ones inside, so they don't cross
  const at = (id: string) => ({ c: col.get(id)!, r: rows.get(id)! });
  const freeAbove = (id: string) =>
    !list.some((o) => col.get(o.id) === at(id).c && rows.get(o.id)! < at(id).r);
  const span = (t: MachineTransition) => at(t.from).c - at(t.to).c;
  const backAll = shown.filter((t) => at(t.to).c < at(t.from).c).sort((p, q) => span(p) - span(q));
  const overList = backAll.filter((t) => freeAbove(t.from) && freeAbove(t.to));
  const underList = backAll.filter((t) => !overList.includes(t));
  const over = overList.length;
  // Over-the-top lines run above any retry loops and their counts
  const overBase = loops ? 48 : 18;
  const top = Math.max(loops ? TOP : 22, over ? overBase + (over - 1) * 12 + 16 : 0);
  // Room to spare spreads out over the columns; short of room the gaps narrow, then the diagram scales down
  const room = viewportWidth || 800;
  const natural = START + cols * COL - (COL - NODE_W) + 4;
  const colW =
    cols > 1 ? Math.max(NODE_W + 28, Math.min(COL + 40, COL + (room - natural) / (cols - 1))) : COL;
  const nodes = new Map<string, Placed>(
    list.map((s) => {
      const c = col.get(s.id)!;
      const r = rows.get(s.id)!;
      return [s.id, { s, col: c, row: r, x: START + c * colW, y: top + r * ROW }];
    }),
  );
  // The transitions – forward to the right, down or up within a column, back around underneath, a retry as a loop on top
  const bottom = top + (rowCount - 1) * ROW + NODE_H;
  const backs = underList.length;
  const edges: Edge[] = shown.map((t) => {
    const a = nodes.get(t.from)!;
    const b = nodes.get(t.to)!;
    const r = 4;
    if (a === b) {
      const sx = a.x + NODE_W * 0.68;
      const ex = a.x + NODE_W * 0.32;
      const y = a.y;
      const ty = y - 20;
      return {
        t,
        id: transitionId(t),
        from: a,
        to: b,
        kind: "self",
        d: `M${sx} ${y}V${ty + r}Q${sx} ${ty} ${sx - r} ${ty}H${ex + r}Q${ex} ${ty} ${ex} ${ty + r}V${y - 7}`,
        head: `M${ex - 4} ${y - 7}L${ex} ${y - 0.5}L${ex + 4} ${y - 7}Z`,
        dot: [sx, y],
        chip: [(sx + ex) / 2, ty],
      };
    }
    if (b.col > a.col) {
      const x1 = a.x + NODE_W;
      const y1 = a.y + NODE_H / 2;
      const x2 = b.x - 1;
      const y2 = b.y + NODE_H / 2;
      if (Math.abs(y1 - y2) < 1)
        return {
          t,
          id: transitionId(t),
          from: a,
          to: b,
          kind: "forward",
          d: `M${x1} ${y1}H${x2 - 6}`,
          head: `M${x2 - 7} ${y2 - 4}L${x2} ${y2}L${x2 - 7} ${y2 + 4}Z`,
          dot: [x1, y1],
          chip: [(x1 + x2) / 2, y1],
        };
      const s = y2 > y1 ? 1 : -1;
      const gap = colW - NODE_W;
      const mx = b.col - a.col > 1 ? x2 - gap / 2 : x1 + gap / 2;
      return {
        t,
        id: transitionId(t),
        from: a,
        to: b,
        kind: "forward",
        d: `M${x1} ${y1}H${mx - r}Q${mx} ${y1} ${mx} ${y1 + s * r}V${y2 - s * r}Q${mx} ${y2} ${mx + r} ${y2}H${x2 - 6}`,
        head: `M${x2 - 7} ${y2 - 4}L${x2} ${y2}L${x2 - 7} ${y2 + 4}Z`,
        dot: [x1, y1],
        chip: [mx, (y1 + y2) / 2],
      };
    }
    if (b.col === a.col) {
      // Down on the right, up on the left – far enough apart that their counts don't touch
      const x = a.x + NODE_W / 2 + (b.row > a.row ? 18 : -18);
      const down = b.row > a.row;
      const y1 = down ? a.y + NODE_H : a.y;
      const y2 = down ? b.y - 1 : b.y + NODE_H + 1;
      return {
        t,
        id: transitionId(t),
        from: a,
        to: b,
        kind: down ? "down" : "up",
        d: `M${x} ${y1}V${down ? y2 - 6 : y2 + 6}`,
        head: down
          ? `M${x - 4} ${y2 - 7}L${x} ${y2}L${x + 4} ${y2 - 7}Z`
          : `M${x - 4} ${y2 + 7}L${x} ${y2}L${x + 4} ${y2 + 7}Z`,
        dot: [x, y1],
        chip: [x, (y1 + y2) / 2],
      };
    }
    // Back to an earlier state over the top: up from the source, along above everything, down into the target
    if (overList.includes(t)) {
      const k = overList.indexOf(t);
      const into = overList.filter((o) => o.to === t.to);
      const sx = a.x + NODE_W / 2 - 14;
      const ex = b.x + NODE_W / 2 + 14 + into.indexOf(t) * 12;
      const y1 = a.y;
      const y2 = b.y - 1;
      const ly = top - overBase - k * 12;
      return {
        t,
        id: transitionId(t),
        from: a,
        to: b,
        kind: "back",
        d: `M${sx} ${y1}V${ly + r}Q${sx} ${ly} ${sx - r} ${ly}H${ex + r}Q${ex} ${ly} ${ex} ${ly + r}V${y2 - 6}`,
        head: `M${ex - 4} ${y2 - 7}L${ex} ${y2}L${ex + 4} ${y2 - 7}Z`,
        dot: [sx, y1],
        chip: [(sx + ex) / 2, ly],
      };
    }
    // Back to an earlier state under everything: down from the source, along the bottom, up into the target
    const k = underList.indexOf(t);
    // Several lines into the same state arrive side by side
    const into = underList.filter((o) => o.to === t.to);
    const sx = a.x + NODE_W / 2 + 14;
    const ex = b.x + NODE_W / 2 - 14 - into.indexOf(t) * 12;
    const y1 = a.y + NODE_H;
    const y2 = b.y + NODE_H + 1;
    const ly = bottom + UNDER + k * 12;
    return {
      t,
      id: transitionId(t),
      from: a,
      to: b,
      kind: "back",
      d: `M${sx} ${y1}V${ly - r}Q${sx} ${ly} ${sx - r} ${ly}H${ex + r}Q${ex} ${ly} ${ex} ${ly - r}V${y2 + 6}`,
      head: `M${ex - 4} ${y2 + 7}L${ex} ${y2}L${ex + 4} ${y2 + 7}Z`,
      dot: [sx, y1],
      chip: [(sx + ex) / 2, ly],
    };
  });
  const width = START + (cols - 1) * colW + NODE_W + 4;
  const height = bottom + (backs ? UNDER + (backs - 1) * 12 + 26 : 22);
  const first = list[0] ? nodes.get(list[0].id) : undefined;
  return { nodes, edges, width: list.length ? width : 0, height, first };
}
