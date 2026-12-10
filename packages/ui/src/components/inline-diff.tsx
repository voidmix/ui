"use client";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type DiffSegment =
  | { type: "equal"; text: string }
  | { type: "change"; remove: string; insert: string };

export type InlineDiffVerdict = "accepted" | "rejected";

export type InlineDiffHandle = {
  highlight: (index: number | null) => void;
  accept: (index: number) => void;
  reject: (index: number) => void;
  acceptAll: () => void;
  rejectAll: () => void;
  undo: () => void;
  reset: () => void;
};

export type InlineDiffProps = {
  original?: string;
  suggested?: string;
  changes?: DiffSegment[];
  onChange?: (text: string) => void;
  onDone?: (text: string) => void;
  label?: string;
  ref?: Ref<InlineDiffHandle>;
  className?: string;
};

const toolbarButtonVariants = cva(
  "inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-2.5 text-[13px] leading-5 font-medium whitespace-nowrap [-webkit-tap-highlight-color:transparent] transition-[background-color,color,opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:enabled:scale-[0.97] disabled:cursor-default disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none has-[svg]:ps-2 has-[svg]:pe-2.5 [@media(hover:none)_and_(pointer:coarse)]:h-[34px] [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round] [&_svg]:[stroke-width:1.1] forced-colors:border forced-colors:border-[ButtonText]",
  {
    variants: {
      variant: {
        secondary:
          "border border-border/80 bg-card text-foreground shadow-xs hover:enabled:bg-muted/50 [&_svg]:text-muted-foreground",
        primary:
          "border border-transparent bg-primary text-primary-foreground shadow-none hover:enabled:bg-primary/90",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  },
);

const popoverButtonVariants = cva(
  "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm ps-2 pe-1.5 text-[13px] leading-5 font-medium whitespace-nowrap [-webkit-tap-highlight-color:transparent] transition-[background-color,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-[34px] [@media(hover:none)_and_(pointer:coarse)]:ps-2.5 [@media(hover:none)_and_(pointer:coarse)]:pe-3 [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round] [&_svg]:[stroke-width:1.1] forced-colors:border forced-colors:border-[ButtonText]",
  {
    variants: {
      variant: {
        secondary:
          "border border-border/80 bg-card text-foreground shadow-xs hover:bg-muted/50 [&_svg]:text-muted-foreground",
        primary:
          "border border-transparent bg-primary text-primary-foreground shadow-none hover:bg-primary/90 [&_svg]:text-current",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  },
);

const EMOJI =
  "\\p{Extended_Pictographic}[\\u{1F3FB}-\\u{1F3FF}\\uFE0F\\u20E3]*(?:\\u200D\\p{Extended_Pictographic}[\\u{1F3FB}-\\u{1F3FF}\\uFE0F]*)*";
const TOKEN = new RegExp(
  `\\s+|[\\p{L}\\p{M}\\p{N}_'’]+|${EMOJI}|\\p{Regional_Indicator}{2}|[^\\s\\p{L}\\p{N}_]\\p{M}*`,
  "gu",
);
const isSpace = (s: string) => /^\s+$/.test(s);

function myers(x: string[], y: string[], limit = 1500): { t: 0 | 1 | 2; s: string }[] | null {
  const n = x.length;
  const m = y.length;
  const off = n + m + 1;
  const v = new Int32Array(2 * off + 1);
  const trace: Int32Array[] = [];
  let found = -1;
  for (let d = 0; d <= Math.min(limit, n + m) && found < 0; d++) {
    trace.push(v.slice(off - d - 1, off + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let i =
        k === -d || (k !== d && v[off + k - 1] < v[off + k + 1])
          ? v[off + k + 1]
          : v[off + k - 1] + 1;
      let j = i - k;
      while (i < n && j < m && x[i] === y[j]) {
        i++;
        j++;
      }
      v[off + k] = i;
      if (i >= n && j >= m) {
        found = d;
        break;
      }
    }
  }
  if (found < 0) return null;
  const rev: { t: 0 | 1 | 2; s: string }[] = [];
  let i = n;
  let j = m;
  for (let d = found; d > 0; d--) {
    const t = trace[d];
    const at = (k: number) => t[k + d + 1];
    const k = i - j;
    const down = k === -d || (k !== d && at(k - 1) < at(k + 1));
    const pk = down ? k + 1 : k - 1;
    const pi = at(pk);
    const pj = pi - pk;
    while (i > pi && j > pj) (rev.push({ t: 0, s: x[--i] }), j--);
    if (down) rev.push({ t: 2, s: y[--j] });
    else rev.push({ t: 1, s: x[--i] });
  }
  while (i > 0 && j > 0) (rev.push({ t: 0, s: x[--i] }), j--);
  return rev.reverse();
}

export function diffWords(original: string, suggested: string): DiffSegment[] {
  const a = original.match(TOKEN) ?? [];
  const b = suggested.match(TOKEN) ?? [];

  let pre = 0;
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (
    suf < a.length - pre &&
    suf < b.length - pre &&
    a[a.length - 1 - suf] === b[b.length - 1 - suf]
  )
    suf++;
  const x = a.slice(pre, a.length - suf);
  const y = b.slice(pre, b.length - suf);
  const n = x.length;
  const m = y.length;

  type Op = { t: 0 | 1 | 2; s: string };
  const ops: Op[] = a.slice(0, pre).map((s) => ({ t: 0, s }));

  if (n * m > 4_000_000) {
    const mid = myers(x, y);
    if (mid) ops.push(...mid);
    else {
      x.forEach((s) => ops.push({ t: 1, s }));
      y.forEach((s) => ops.push({ t: 2, s }));
    }
  } else {
    const w = m + 1;
    const L = new Uint16Array((n + 1) * w);
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--)
        L[i * w + j] =
          x[i] === y[j]
            ? L[(i + 1) * w + j + 1] + 1
            : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (x[i] === y[j]) {
        ops.push({ t: 0, s: x[i] });
        i++;
        j++;
      } else if (L[(i + 1) * w + j] >= L[i * w + j + 1]) ops.push({ t: 1, s: x[i++] });
      else ops.push({ t: 2, s: y[j++] });
    }
    while (i < n) ops.push({ t: 1, s: x[i++] });
    while (j < m) ops.push({ t: 2, s: y[j++] });
  }
  a.slice(a.length - suf).forEach((s) => ops.push({ t: 0, s }));

  for (let s = 0; s < ops.length; s++) {
    if (ops[s].t === 0 || (s > 0 && ops[s - 1].t !== 0)) continue;
    const t = ops[s].t;
    let e = s;
    while (e < ops.length && ops[e].t === t) e++;
    if (e < ops.length && ops[e].t !== 0) continue;
    while (e < ops.length && ops[e].t === 0 && ops[e].s === ops[s].s && isSpace(ops[s].s)) {
      ops[e] = { t, s: ops[e].s };
      ops[s] = { t: 0, s: ops[s].s };
      s++;
      e++;
    }
    s = e - 1;
  }

  const raw: DiffSegment[] = [];
  for (const op of ops) {
    const last = raw[raw.length - 1];
    if (op.t === 0) {
      if (last?.type === "equal") last.text += op.s;
      else raw.push({ type: "equal", text: op.s });
    } else {
      if (last?.type !== "change") raw.push({ type: "change", remove: "", insert: "" });
      const c = raw[raw.length - 1] as Extract<DiffSegment, { type: "change" }>;
      if (op.t === 1) c.remove += op.s;
      else c.insert += op.s;
    }
  }

  const merged: DiffSegment[] = [];
  for (let k = 0; k < raw.length; k++) {
    const seg = raw[k];
    const prev = merged[merged.length - 1];
    const next = raw[k + 1];
    if (
      seg.type === "equal" &&
      isSpace(seg.text) &&
      prev?.type === "change" &&
      next?.type === "change"
    ) {
      prev.remove += seg.text + next.remove;
      prev.insert += seg.text + next.insert;
      k++;
      continue;
    }
    merged.push({ ...seg });
  }

  const out: DiffSegment[] = [];
  const pushEqual = (text: string) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last?.type === "equal") last.text += text;
    else out.push({ type: "equal", text });
  };
  for (const seg of merged) {
    if (seg.type === "equal") {
      pushEqual(seg.text);
      continue;
    }
    let { remove, insert } = seg;
    let lead = "";
    let trail = "";
    if (remove && insert) {
      const l = remove.match(/^\s+/)?.[0] ?? "";
      if (l && insert.startsWith(l) && l.length < remove.length && l.length < insert.length) {
        lead = l;
        remove = remove.slice(l.length);
        insert = insert.slice(l.length);
      }
      const t = remove.match(/\s+$/)?.[0] ?? "";
      if (t && insert.endsWith(t) && t.length < remove.length && t.length < insert.length) {
        trail = t;
        remove = remove.slice(0, -t.length);
        insert = insert.slice(0, -t.length);
      }
    }
    pushEqual(lead);
    out.push({ type: "change", remove, insert });
    pushEqual(trail);
  }
  return out;
}

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const clean = (list: DiffSegment[]): DiffSegment[] =>
  (Array.isArray(list) ? list : []).flatMap((s): DiffSegment[] => {
    if (s?.type === "equal") return str(s.text) ? [{ type: "equal", text: str(s.text) }] : [];
    if (s?.type === "change") {
      const remove = str(s.remove);
      const insert = str(s.insert);
      return remove || insert ? [{ type: "change", remove, insert }] : [];
    }
    return [];
  });
const count = (n: number) => n.toLocaleString("en-US");

type Decisions = Partial<Record<number, InlineDiffVerdict>>;

const plural = (n: number) => `${n.toLocaleString("en-US")} suggestion${n === 1 ? "" : "s"}`;
const quote = (s: string) => `“${s.trim()}”`;
const describe = (c: { remove: string; insert: string }) =>
  c.remove.trim() && c.insert.trim()
    ? `replace ${quote(c.remove)} with ${quote(c.insert)}`
    : c.insert.trim()
      ? `add ${quote(c.insert)}`
      : `remove ${quote(c.remove)}`;

export function InlineDiff({
  original = "",
  suggested = "",
  changes,
  onChange,
  onDone,
  label,
  ref,
  className,
}: InlineDiffProps) {
  const segments = useMemo(
    () => (changes ? clean(changes) : diffWords(String(original ?? ""), String(suggested ?? ""))),
    [changes, original, suggested],
  );
  const signature = useMemo(() => JSON.stringify(segments), [segments]);

  const list = useMemo(() => {
    const out: { seg: number; remove: string; insert: string }[] = [];
    segments.forEach((s, i) => {
      if (s.type === "change") out.push({ seg: i, remove: s.remove, insert: s.insert });
    });
    return out;
  }, [segments]);

  const [decisions, setDecisions] = useState<Decisions>({});
  const [history, setHistory] = useState<number[][]>([]);
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  const [seen, setSeen] = useState(signature);
  if (seen !== signature) {
    setSeen(signature);
    setDecisions({});
    setHistory([]);
    setHover(null);
    setFocused(null);
    setHighlighted(null);
  }

  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const undoRef = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLSpanElement | null)[]>([]);
  const leaveTimer = useRef(0);
  const focusAfter = useRef<"undo" | number | null>(null);
  const cursor = useRef<number | null>(null);
  const callbacks = useRef({ onChange, onDone });
  callbacks.current = { onChange, onDone };

  const pending = list.map((_, i) => i).filter((i) => !decisions[i]);
  const done = list.length > 0 && pending.length === 0;

  const textFor = (d: Decisions) => {
    let ci = -1;
    return segments
      .map((s) => {
        if (s.type === "equal") return s.text;
        ci++;
        return d[ci] === "accepted" ? s.insert : s.remove;
      })
      .join("");
  };

  const live = useRef({ decisions, history, list, pending });
  live.current = { decisions, history, list, pending };

  const decide = (ids: number[], verdict: InlineDiffVerdict, moveFocus = false) => {
    const { decisions: d, list: l } = live.current;
    const fresh = ids.filter((i) => i >= 0 && i < l.length && !d[i]);
    if (!fresh.length) return;
    const next = { ...d };
    fresh.forEach((i) => (next[i] = verdict));
    const left = l.length - Object.keys(next).length;
    setDecisions(next);
    setHistory((h) => [...h, fresh]);
    setHighlighted(null);
    cursor.current = Math.max(...fresh);
    const word = verdict === "accepted" ? "Accepted" : "Rejected";
    const what =
      fresh.length === 1
        ? describe(l[fresh[0]]).replace(/^./, (c) => c.toUpperCase())
        : `${count(fresh.length)} suggestions`;
    setMessage(`${word}: ${what}. ${left ? `${plural(left)} left.` : "All changes reviewed."}`);
    if (moveFocus) {
      const after = Math.max(...fresh);
      const rest = l.map((_, i) => i).filter((i) => !next[i]);
      focusAfter.current = left ? (rest.find((i) => i > after) ?? rest[0]) : "undo";
    }
    const text = textFor(next);
    callbacks.current.onChange?.(text);
    if (!left) callbacks.current.onDone?.(text);
  };

  const undo = (moveFocus = false) => {
    const { decisions: d, history: h } = live.current;
    const last = h[h.length - 1];
    if (!last) return;
    const next = { ...d };
    last.forEach((i) => delete next[i]);
    setDecisions(next);
    setHistory(h.slice(0, -1));
    setMessage(`Undone. ${plural(live.current.list.length - Object.keys(next).length)} left.`);
    if (moveFocus) focusAfter.current = Math.min(...last);
    callbacks.current.onChange?.(textFor(next));
  };

  const reset = () => {
    setDecisions({});
    setHistory([]);
    setHighlighted(null);
    setHover(null);
    setMessage("");
    cursor.current = null;
  };

  useImperativeHandle(ref, () => ({
    highlight: (i) => setHighlighted(i),
    accept: (i) => decide([i], "accepted"),
    reject: (i) => decide([i], "rejected"),
    acceptAll: () => decide(live.current.pending, "accepted"),
    rejectAll: () => decide(live.current.pending, "rejected"),
    undo: () => undo(),
    reset,
  }));

  useLayoutEffect(() => {
    const target = focusAfter.current;
    if (target === null) return;
    focusAfter.current = null;
    if (target === "undo") undoRef.current?.focus();
    else items.current[target]?.focus();
  }, [decisions]);

  const candidates = [hover, focused, highlighted];
  const active =
    candidates.find((i): i is number => i !== null && !decisions[i] && i < list.length) ?? null;
  useEffect(() => {
    if (active !== null) cursor.current = active;
  }, [active]);

  const step = (dir: 1 | -1) => {
    const p = live.current.pending;
    if (!p.length) return;
    const from = active ?? cursor.current ?? (dir === 1 ? -1 : Infinity);
    const target =
      dir === 1
        ? (p.find((i) => i > from) ?? p[0])
        : ([...p].reverse().find((i) => i < from) ?? p[p.length - 1]);
    window.clearTimeout(leaveTimer.current);
    setHover(null);
    setHighlighted(target);
    cursor.current = target;
    const el = items.current[target];
    if (!el) return;
    if (focused !== null) el.focus({ preventScroll: true });
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: still ? "auto" : "smooth" });
  };

  useEffect(() => {
    if (highlighted === null) return;
    const outside = (e: PointerEvent) => {
      if (!rootRef.current?.contains(getEventTarget(e) as Node)) setHighlighted(null);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [highlighted]);

  const [pos, setPos] = useState<{
    left: number;
    top: number;
    snap: boolean;
    below: boolean;
  } | null>(null);
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    const place = () => {
      const root = cardRef.current;
      const pop = popRef.current;
      const el = active === null ? null : items.current[active];
      if (!root || !pop || !el) return;
      const r = root.getBoundingClientRect();
      const scale = r.width ? root.offsetWidth / r.width : 1;
      const first = el.getClientRects()[0] ?? el.getBoundingClientRect();
      const pw = pop.offsetWidth;
      const ph = pop.offsetHeight;
      const center = (first.left - r.left + first.width / 2) * scale;
      const left = Math.min(Math.max(center - pw / 2, 8), Math.max(8, root.offsetWidth - pw - 8));
      const above = (first.top - r.top) * scale - ph - 6;
      const below = above < 4;
      const top = below ? (first.bottom - r.top) * scale + 6 : above;
      setPos({ left, top, snap: !wasOpen.current, below });
      wasOpen.current = true;
    };
    if (active === null) {
      wasOpen.current = false;
      return;
    }
    place();
    const ro = new ResizeObserver(place);
    if (cardRef.current) ro.observe(cardRef.current);
    return () => ro.disconnect();
  }, [active, decisions]);

  const enter = (i: number) => {
    window.clearTimeout(leaveTimer.current);
    setHover(i);
  };
  const leave = () => {
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => setHover(null), 140);
  };
  useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "y" || k === "enter") {
      e.preventDefault();
      decide([i], "accepted", true);
    } else if (k === "n" || k === "backspace" || k === "delete") {
      e.preventDefault();
      decide([i], "rejected", true);
    } else if (k === "escape") {
      (e.currentTarget as HTMLElement).blur();
    }
  };

  const total = list.length;
  let ci = -1;

  return (
    <div
      ref={rootRef}
      data-slot="inline-diff"
      className={cn(
        "relative box-border grid w-full min-w-0 font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased",
        className,
      )}
      data-done={done || undefined}
      onKeyDown={(e) => {
        if (e.key === "Escape" && highlighted !== null) setHighlighted(null);
      }}
    >
      <div
        ref={cardRef}
        data-slot="inline-diff-card"
        className="@container/card relative min-w-0 rounded-lg border border-border/70 bg-card shadow-xs forced-colors:border-[CanvasText]"
      >
        <div
          data-slot="inline-diff-body"
          className="px-4 pt-4 pb-[18px] @max-[360px]/card:px-3.5 @max-[360px]/card:pt-3.5 @max-[360px]/card:pb-4"
        >
          {label && (
            <div
              data-slot="inline-diff-label"
              className="mb-2 flex min-w-0 items-center gap-1.5 text-xs leading-4 text-muted-foreground"
            >
              <svg
                viewBox="0 0 16 16"
                aria-hidden="true"
                className="block size-4 flex-none fill-info"
              >
                <path d="M8 1.75c.3 2.9 1.35 3.95 4.25 4.25-2.9.3-3.95 1.35-4.25 4.25C7.7 7.35 6.65 6.3 3.75 6 6.65 5.7 7.7 4.65 8 1.75Z" />
                <path d="M12.5 10.25c.15 1.25.6 1.7 1.75 1.75-1.15.15-1.6.6-1.75 1.75-.15-1.15-.6-1.6-1.75-1.75 1.15-.05 1.6-.5 1.75-1.75Z" />
              </svg>
              <span dir="auto" title={label} className="truncate">
                {label}
              </span>
            </div>
          )}
          <p
            data-slot="inline-diff-text"
            className="m-0 text-start text-[13px] leading-[22px] whitespace-pre-line text-foreground [overflow-wrap:anywhere]"
            dir="auto"
          >
            {segments.map((s, i) => {
              if (s.type === "equal") return <span key={i}>{s.text}</span>;
              ci++;
              const idx = ci;
              const state: InlineDiffVerdict | "pending" = decisions[idx] ?? "pending";
              const open = state === "pending";
              const isActive = active === idx;
              return (
                <span
                  key={i}
                  ref={(el) => {
                    items.current[idx] = el;
                  }}
                  data-slot="inline-diff-change"
                  className={cn(
                    "scroll-mt-16 scroll-mb-[72px] rounded-[4px] outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                    open ? "cursor-pointer" : "cursor-auto",
                  )}
                  data-state={state}
                  data-active={isActive || undefined}
                  tabIndex={open ? 0 : undefined}
                  role={open ? "button" : undefined}
                  aria-description={
                    open
                      ? `Suggestion ${count(idx + 1)} of ${count(total)}: ${describe(s)}. Press Y to accept, N to reject`
                      : undefined
                  }
                  onKeyDown={open ? (e) => onKey(e, idx) : undefined}
                  onFocus={() => setFocused(idx)}
                  onBlur={() => setFocused((f) => (f === idx ? null : f))}
                  onMouseEnter={() => enter(idx)}
                  onMouseLeave={leave}
                >
                  {s.remove && (
                    <del
                      data-slot="inline-diff-del"
                      className={cn(
                        "rounded-[4px] px-0.5 py-px text-[1em] line-through decoration-1 [-webkit-box-decoration-break:clone] [box-decoration-break:clone] transition-[background-color,color,text-decoration-color,font-size,padding,margin,opacity] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                        state === "accepted"
                          ? "m-0 p-0 text-[0px] opacity-0"
                          : state === "rejected"
                            ? "m-0 bg-transparent p-0 text-inherit decoration-transparent"
                            : isActive
                              ? "bg-destructive/18 text-muted-foreground decoration-destructive/65 dark:bg-destructive/22"
                              : "bg-destructive/10 text-muted-foreground decoration-destructive/65 dark:bg-destructive/14",
                      )}
                      aria-hidden={state === "accepted" || undefined}
                    >
                      {s.remove}
                    </del>
                  )}
                  {s.insert && (
                    <ins
                      data-slot="inline-diff-ins"
                      className={cn(
                        "rounded-[4px] px-0.5 py-px text-[1em] no-underline [-webkit-box-decoration-break:clone] [box-decoration-break:clone] transition-[background-color,color,text-decoration-color,font-size,padding,margin,opacity] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                        s.remove && state === "pending" && "ms-[3px]",
                        state === "rejected"
                          ? "m-0 p-0 text-[0px] opacity-0"
                          : state === "accepted"
                            ? "m-0 bg-transparent p-0 text-inherit"
                            : isActive
                              ? "bg-success/20 text-foreground dark:bg-success/24"
                              : "bg-success/12 text-foreground dark:bg-success/15",
                      )}
                      aria-hidden={state === "rejected" || undefined}
                    >
                      {s.insert}
                    </ins>
                  )}
                </span>
              );
            })}
          </p>
        </div>

        <div
          data-slot="inline-diff-foot"
          className="grid min-h-11 items-center border-t border-border/70 py-2 pe-2 ps-4 @max-[360px]/card:ps-3.5 [@media(hover:none)_and_(pointer:coarse)]:min-h-[52px]"
        >
          <div className="grid">
            <div
              data-slot="inline-diff-pending-bar"
              className={cn(
                "col-start-1 row-start-1 flex min-w-0 flex-wrap items-center justify-between gap-2 transition-[opacity,transform,filter,visibility] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                !done
                  ? "visible translate-y-0 opacity-100 blur-none delay-[80ms]"
                  : "invisible translate-y-1 opacity-0 blur-[2px] motion-reduce:translate-y-0 motion-reduce:blur-none",
              )}
              data-show={!done || undefined}
              inert={done}
              aria-hidden={done || undefined}
            >
              <span
                data-slot="inline-diff-count"
                className="inline-flex items-center gap-2 text-[13px] leading-5 whitespace-nowrap text-muted-foreground"
              >
                <span className="inline-grid h-5 min-w-5 place-items-center rounded-[5px] bg-muted px-1.5 text-xs font-medium text-foreground tabular-nums">
                  {count(pending.length)}
                </span>
                <span className="@max-[400px]/card:sr-only">
                  {pending.length === 1 ? "suggestion" : "suggestions"}
                </span>
              </span>
              <span className="ms-auto inline-flex items-center gap-2">
                <span
                  data-slot="inline-diff-nav"
                  className="inline-flex gap-0.5 @max-[360px]/card:hidden"
                  onMouseDown={(e) => e.preventDefault()}
                >
                  <button
                    type="button"
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground [-webkit-tap-highlight-color:transparent] transition-[background-color,color,opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:enabled:bg-muted/70 hover:enabled:text-foreground active:enabled:scale-[0.97] disabled:cursor-default disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-[34px] [@media(hover:none)_and_(pointer:coarse)]:w-[34px] [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round] [&_svg]:[stroke-width:1.1] forced-colors:border forced-colors:border-[ButtonText]"
                    onClick={() => step(-1)}
                    disabled={!pending.length}
                    aria-label="Previous suggestion"
                  >
                    <svg
                      viewBox="0 0 16 16"
                      aria-hidden="true"
                      className="[&:dir(rtl)]:-scale-x-100"
                    >
                      <path d="M10 12.5 5.5 8 10 3.5" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground [-webkit-tap-highlight-color:transparent] transition-[background-color,color,opacity,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:enabled:bg-muted/70 hover:enabled:text-foreground active:enabled:scale-[0.97] disabled:cursor-default disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-[34px] [@media(hover:none)_and_(pointer:coarse)]:w-[34px] [&_svg]:block [&_svg]:size-4 [&_svg]:flex-none [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round] [&_svg]:[stroke-width:1.1] forced-colors:border forced-colors:border-[ButtonText]"
                    onClick={() => step(1)}
                    disabled={!pending.length}
                    aria-label="Next suggestion"
                  >
                    <svg
                      viewBox="0 0 16 16"
                      aria-hidden="true"
                      className="[&:dir(rtl)]:-scale-x-100"
                    >
                      <path d="M6 3.5 10.5 8 6 12.5" />
                    </svg>
                  </button>
                </span>
                <button
                  type="button"
                  data-slot="inline-diff-reject-all"
                  className={toolbarButtonVariants({ variant: "secondary" })}
                  onClick={() => decide(pending, "rejected")}
                  disabled={!pending.length}
                >
                  Reject all
                </button>
                <button
                  type="button"
                  data-slot="inline-diff-accept-all"
                  className={toolbarButtonVariants({ variant: "primary" })}
                  onClick={() => decide(pending, "accepted")}
                  disabled={!pending.length}
                >
                  Accept all
                </button>
              </span>
            </div>

            <div
              data-slot="inline-diff-done-bar"
              className={cn(
                "col-start-1 row-start-1 flex min-w-0 flex-wrap items-center justify-between gap-2 transition-[opacity,transform,filter,visibility] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                done
                  ? "visible translate-y-0 opacity-100 blur-none delay-[80ms]"
                  : "invisible translate-y-1 opacity-0 blur-[2px] motion-reduce:translate-y-0 motion-reduce:blur-none",
              )}
              data-show={done || undefined}
              inert={!done}
              aria-hidden={!done || undefined}
            >
              <span className="inline-flex items-center gap-1.5 text-[13px] leading-5 font-medium whitespace-nowrap text-foreground">
                <svg
                  className="block size-4 flex-none fill-none stroke-success [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.5]"
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                >
                  <path
                    d="M3.75 8.4 6.6 11.1 12.25 5"
                    pathLength={1}
                    className={
                      done
                        ? "motion-safe:[stroke-dasharray:1] motion-safe:[stroke-dashoffset:1] motion-safe:animate-[stroke-to-zero_420ms_cubic-bezier(0.22,1,0.36,1)_220ms_forwards] motion-reduce:[stroke-dashoffset:0]"
                        : "[stroke-dasharray:1] [stroke-dashoffset:1]"
                    }
                  />
                </svg>
                All changes reviewed
              </span>
              <button
                ref={undoRef}
                type="button"
                data-slot="inline-diff-undo"
                className={toolbarButtonVariants({ variant: "secondary" })}
                onClick={() => undo(true)}
                disabled={!history.length}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true" className="[&:dir(rtl)]:-scale-x-100">
                  <path d="M5.5 4 2.75 6.75 5.5 9.5" />
                  <path d="M3 6.75h6.5a3.75 3.75 0 0 1 0 7.5H7.5" />
                </svg>
                Undo
              </button>
            </div>
          </div>
        </div>

        <div
          ref={popRef}
          data-slot="inline-diff-popover"
          className={cn(
            "absolute top-0 left-0 z-10 flex items-center gap-1 rounded-lg border border-border/70 bg-popover p-1 shadow-float motion-reduce:transition-none forced-colors:border-[CanvasText]",
            pos?.below ? "origin-top" : "origin-bottom",
            pos?.snap
              ? "transition-[opacity,transform,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
              : "transition-[opacity,transform,left,top,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
            active !== null
              ? "pointer-events-auto visible translate-y-0 scale-100 opacity-100"
              : cn(
                  "pointer-events-none invisible scale-96 opacity-0",
                  pos?.below ? "-translate-y-1" : "translate-y-1",
                ),
          )}
          data-open={active !== null || undefined}
          data-snap={pos?.snap || undefined}
          data-below={pos?.below || undefined}
          style={pos ? { left: pos.left, top: pos.top } : undefined}
          role="group"
          aria-label="Review suggestion"
          aria-hidden={active === null || undefined}
          onMouseEnter={() => active !== null && enter(active)}
          onMouseLeave={leave}
          onMouseDown={(e) => e.preventDefault()}
        >
          <button
            type="button"
            tabIndex={-1}
            data-slot="inline-diff-accept"
            className={popoverButtonVariants({ variant: "primary" })}
            aria-label="Accept suggestion"
            onClick={() => active !== null && decide([active], "accepted", focused === active)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3.75 8.4 6.6 11.1 12.25 5" />
            </svg>
            Accept
            <kbd className="inline-grid h-4 min-w-4 place-items-center rounded-[4px] bg-primary-foreground/15 px-1 font-[inherit] text-[10px] leading-4 font-medium text-primary-foreground/70 [@media(hover:none)_and_(pointer:coarse)]:hidden">
              Y
            </kbd>
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-slot="inline-diff-reject"
            className={popoverButtonVariants({ variant: "secondary" })}
            aria-label="Reject suggestion"
            onClick={() => active !== null && decide([active], "rejected", focused === active)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
            </svg>
            Reject
            <kbd className="inline-grid h-4 min-w-4 place-items-center rounded-[4px] bg-muted px-1 font-[inherit] text-[10px] leading-4 font-medium text-muted-foreground [@media(hover:none)_and_(pointer:coarse)]:hidden">
              N
            </kbd>
          </button>
        </div>
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {message}
      </span>
    </div>
  );
}
