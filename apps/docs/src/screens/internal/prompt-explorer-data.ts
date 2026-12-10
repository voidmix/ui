/** A prompt or keyword with how many times a month people ask it, and how much that changed since last month */
export type PexKeyword = {
  id: string;
  text: string;
  volume: number;
  change: number;
  /** Twelve months, oldest first – the sparkline */ trend?: number[];
};
/** What Analyse found for one prompt */
export type PexResult = {
  text: string;
  volume: number;
  change: number;
  trend: number[];
  /** Share of answers that mention you, 0–1 */ share: number;
};
export type PexMode = "keyword" | "url";

/* ---------- Sample content – replace with your own data ---------- */

/** A twelve-month line that ends at `to`, rising or falling – the same text always draws the same line */
const seeded = (text: string, to: number, change: number) => {
  let h = 0;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 2 ** 32;
  const from = Math.max(1, to - change * 6);
  return Array.from({ length: 12 }, (_, i) =>
    Math.max(0, Math.round(from + ((to - from) * i) / 11 + (rnd() - 0.5) * to * 0.12)),
  );
};
const kw = (text: string, volume: number, change: number): PexKeyword => ({
  id: text,
  text,
  volume,
  change,
  trend: seeded(text, volume, change),
});

/** Sample questions observed in the Repair Studio campaign. */
export const samplePrompts: PexKeyword[] = [
  kw("how to repair a torn bike bag", 5400, 1350),
  kw("field repair kit for bike commuting", 3610, 720),
  kw("best way to patch a canvas bag", 2740, 560),
  kw("tools for a five-minute repair", 2360, 390),
  kw("community repair workshops near me", 5860, 1660),
  kw("bike bag repair vs replacement", 2000, 220),
  kw("how to replace a buckle without sewing", 3120, 770),
  kw("repair studio workshop booking", 1690, 480),
  kw("buy a new backpack", 6400, -650),
  kw("press-on patches for panniers", 2490, 340),
  kw("waterproof zipper replacement", 1540, -180),
  kw("reusable straps for a cargo bike", 1930, 210),
  kw("single-use luggage covers", 1370, -350),
  kw("how long does a ripstop patch last", 1110, 150),
  kw("travel luggage replacement warranty", 820, -130),
  kw("mobile bike repairs on weekdays", 2770, 420),
  kw("repair kit refill packs", 1810, 310),
  kw("repair shop drop-off fees", 1450, -70),
  kw("can I recycle a torn backpack", 2200, 480),
  kw("seam kit for damaged fabric", 1290, 190),
  kw("used replacement bike bags", 1720, -240),
  kw("beginner repair classes", 2930, 500),
  kw("which patch works on waxed canvas", 1660, 260),
  kw("how to mend a zipper pull", 2060, 590),
];
export const samplePopular = [...samplePrompts].sort((a, b) => b.volume - a.volume).slice(0, 7);
export const sampleRising = samplePrompts
  .filter((prompt) => prompt.change > 0)
  .sort((a, b) => b.change - a.change)
  .slice(0, 7);
export const sampleFalling = samplePrompts
  .filter((prompt) => prompt.change < 0)
  .sort((a, b) => a.change - b.change)
  .slice(0, 7);

/* ---------- Numbers ---------- */

/** 549.4k, 35k, 1.2M – volumes never read as "549400" */
export const short = (n: number) => {
  const v = Math.abs(n);
  if (!Number.isFinite(v)) return "–";
  if (v >= 999_950_000) return `${+(v / 1_000_000_000).toFixed(1)}B`;
  if (v >= 999_950) return `${+(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1000) return `${+(v / 1000).toFixed(v >= 100_000 ? 0 : 1)}k`;
  return `${Math.round(v)}`;
};
export const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${short(n)}`;
export const percent = (v: number) => `${Math.round(Math.min(1, Math.max(0, v)) * 100)}%`;
/** A made-up but steady answer for a prompt nobody asked yet – the same text always gives the same numbers */
export const analyse = (text: string, known: PexKeyword[]): PexResult => {
  const hit = known.find((k) => k.text.toLowerCase() === text.toLowerCase());
  let h = 0;
  for (const c of text) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  const volume = hit?.volume ?? 800 + (h % 64_000);
  const change = hit?.change ?? Math.round(((h >> 5) % 4_000) - 1_400);
  return {
    text,
    volume,
    change,
    trend: hit?.trend ?? seeded(text, volume, change),
    share: ((h >> 9) % 70) / 100 + 0.04,
  };
};
