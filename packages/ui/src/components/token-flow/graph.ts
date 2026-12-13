import type {
  TokenSource,
  TokenSourceKind,
  TokenOutcome,
  TokenOutcomeTone,
  TokenModel,
  TokenLink,
} from "../token-flow";
import { nonNegativeNumber as num } from "../../internal/values";
export type Node = {
  key: string;
  id: string;
  col: 0 | 1 | 2;
  i: number;
  label: string;
  color: string;
  price: number;
  src?: TokenSource;
  model?: TokenModel;
  kind?: TokenSourceKind;
  tone?: TokenOutcomeTone;
};

export type Flow = {
  key: string;
  a: Node;
  b: Node;
  tokens: number;
  cost: number;
};

const KINDS: TokenSourceKind[] = ["system", "user", "agent", "tool", "file", "memory"];
const TONES: TokenOutcomeTone[] = ["delivered", "retried", "wasted"];

const KIND_COLOR: Record<TokenSourceKind, string> = {
  system: "var(--chart-5)",
  user: "var(--ui-pink)",
  agent: "var(--info)",
  tool: "var(--ui-teal)",
  file: "var(--chart-4)",
  memory: "var(--ui-cyan)",
};

const KIND_NAME: Record<TokenSourceKind, string> = {
  system: "System prompt",
  user: "You",
  agent: "Agent",
  tool: "Tool results",
  file: "Files",
  memory: "Memory",
};

const TONE_COLOR: Record<TokenOutcomeTone, string> = {
  delivered: "var(--success)",
  retried: "var(--chart-1)",
  wasted: "var(--destructive)",
};

const MODEL_DEFAULT_COLOR = "color-mix(in srgb, var(--foreground) 34%, transparent)";

export const str = (v: unknown) => (typeof v === "string" ? v : "");
function uniq<T extends { id: string }>(list: T[]) {
  const seen = new Set<string>();
  return (Array.isArray(list) ? list : []).filter((item: T) => {
    if (!item || typeof item.id !== "string" || !item.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export function buildFlowGraph({
  sources,
  models,
  outcomes,
  links,
}: {
  sources: TokenSource[];
  models: TokenModel[];
  outcomes: TokenOutcome[];
  links: TokenLink[];
}) {
  const src: Node[] = uniq(sources).map((s, i) => {
    const kind = s.kind && s.kind in KIND_COLOR ? s.kind : KINDS[i % KINDS.length];
    return {
      key: `s:${s.id}`,
      id: s.id,
      col: 0,
      i,
      label: str(s.label).trim() || KIND_NAME[kind],
      color: str(s.color) || KIND_COLOR[kind],
      price: 0,
      src: s,
      kind,
    };
  });
  const mod: Node[] = uniq(models).map((m, i) => ({
    key: `m:${m.id}`,
    id: m.id,
    col: 1,
    i,
    label: str(m.label).trim() || m.id,
    color: str(m.color) || MODEL_DEFAULT_COLOR,
    price: num(m.price),
    model: m,
  }));
  const out: Node[] = uniq(outcomes).map((o, i) => {
    const tone = o.tone && o.tone in TONE_COLOR ? o.tone : TONES[i % TONES.length];
    return {
      key: `o:${o.id}`,
      id: o.id,
      col: 2,
      i,
      label: str(o.label).trim() || o.id,
      color: str(o.color) || TONE_COLOR[tone],
      price: 0,
      tone,
    };
  });

  const bySrc = new Map(src.map((n) => [n.id, n]));
  const byMod = new Map(mod.map((n) => [n.id, n]));
  const byOut = new Map(out.map((n) => [n.id, n]));
  const merged = new Map<string, Flow>();
  for (const l of Array.isArray(links) ? links : []) {
    if (!l) continue;
    const f = str(l.from);
    const t = str(l.to);
    const pair =
      bySrc.has(f) && byMod.has(t)
        ? [bySrc.get(f)!, byMod.get(t)!]
        : byMod.has(f) && byOut.has(t)
          ? [byMod.get(f)!, byOut.get(t)!]
          : null;
    if (!pair) continue;
    const [a, b] = pair;
    const tokens = num(l.tokens);
    const model = a.col === 1 ? a : b;
    const cost =
      typeof l.cost === "number" && Number.isFinite(l.cost)
        ? Math.max(0, l.cost)
        : (tokens * model.price) / 1e6;
    const key = `${a.key}>${b.key}`;
    const prev = merged.get(key);
    merged.set(
      key,
      prev
        ? {
            ...prev,
            tokens: prev.tokens + tokens,
            cost: prev.cost + cost,
          }
        : {
            key,
            a,
            b,
            tokens,
            cost,
          },
    );
  }
  const flows = [...merged.values()];
  return { src, mod, out, flows };
}
