import type { NetworkCall } from "../components/tool-call-network";
export type Item = {
  c: NetworkCall;
  i: number;
  /** When it was first tried – the earliest attempt */
  first: number;
  start: number;
  end: number;
  dur: number;
  /** Queued and waiting ms, and the rest – streaming or exec */
  q: number;
  w: number;
  rest: number;
  running: boolean;
  failed: boolean;
  retried: boolean;
  tokens: number;
  /** For sorting by size: bytes, or about four bytes a token */
  size: number;
};

export const fin = (n: unknown): number | undefined =>
  typeof n === "number" && Number.isFinite(n) ? n : undefined;
export const pos = (n: unknown) => Math.max(0, fin(n) ?? 0);
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export const measure = (c: NetworkCall, i: number, now: number): Item => {
  const start = fin(c.start) ?? 0;
  const running = c.status === "running" || c.status === "queued";
  const end = Math.max(start, fin(c.end) ?? (running ? Math.max(now, start) : start));
  const dur = end - start;
  const q = c.status === "queued" ? dur : clamp(pos(c.phases?.queued), 0, dur);
  const w =
    c.kind === "llm"
      ? c.status === "running" && c.phases?.waiting === undefined
        ? dur - q
        : clamp(pos(c.phases?.waiting), 0, dur - q)
      : 0;
  const retries = (c.retries ?? []).filter((r) => fin(r.start) !== undefined);
  const first = retries.reduce((min, r) => Math.min(min, r.start), start);
  const tokens = pos(c.tokensIn) + pos(c.tokensOut);
  return {
    c,
    i,
    first,
    start,
    end,
    dur,
    q,
    w,
    rest: Math.max(0, dur - q - w),
    running,
    failed: c.status === "failed",
    retried: retries.length > 0,
    tokens,
    size: c.kind === "llm" ? tokens * 4 : pos(c.bytes),
  };
};

// Dense timelines use occupancy per horizontal pixel. Difference arrays account for
// long calls without visiting every pixel in their interval.
export function timelineDensity(items: Item[], range: number, width: number) {
  const bins = clamp(Math.ceil(width || 600), 1, 1200);
  const channels = Array.from({ length: 3 }, () => new Int32Array(bins + 1));
  for (const item of items) {
    const counts = channels[item.failed ? 2 : item.c.kind === "llm" ? 1 : 0];
    const from = clamp(Math.floor((item.first * bins) / range), 0, bins - 1);
    const to = clamp(Math.ceil((item.end * bins) / range), from + 1, bins);
    counts[from]++;
    counts[to]--;
  }
  const paths = ["", "", ""];
  let peak = 1;
  for (let x = 0; x < bins; x++) {
    let height = 0;
    for (const [index, channel] of channels.entries()) {
      if (x) channel[x] += channel[x - 1];
      const count = channel[x];
      if (!count) continue;
      paths[index] += "M" + x + " " + height + "h1v" + count + "h-1Z";
      height += count;
    }
    peak = Math.max(peak, height);
  }
  return { paths, bins, peak };
}
