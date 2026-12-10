// Diagonal animation delays in milliseconds.
export const WAVE = [0, 120, 240, 120, 240, 360, 240, 360, 480];
export const AGENT_CELLS = [1, 0, 1, 1, 1, 1, 1, 0, 1];

/** Mirror three rows of pixels, keeping at least five cells lit. */
export function pixelPattern(id: string) {
  let hash = 0;
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  for (let attempt = 0; attempt < 64; attempt++) {
    const bits = (hash >> (attempt % 26)) & 63;
    const cells = [0, 1, 2].flatMap((row) => {
      const edge = (bits >> (row * 2)) & 1;
      const center = (bits >> (row * 2 + 1)) & 1;
      return [edge, center, edge];
    });
    if (cells.filter(Boolean).length >= 5) return cells;
    hash = (hash * 1103515245 + 12345) >>> 0;
  }
  return [1, 0, 1, 0, 1, 0, 1, 0, 1];
}
