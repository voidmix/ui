"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/*
 * Source Map – what a model pulled out of a document, and where each value came from, in a single self-contained file.
 *   · the document on the left, the typed fields on the right
 *   · a soft line joins every field to the words it was taken from, and those words are marked in the field's colour
 *   · a field that isn't in the text gets no line – it says "Not in input" instead of guessing
 *   · every field shows where it came from: the input, or the system the agent looked it up in (provenance)
 *   · a field marked wrong keeps its old value struck through, with the right one beside it
 * Point at a field (or focus it) to light up its words. The fields fill one by one, then the next document comes in.
 */

export type SourceField = {
  id: string;
  /** The key the software gets – "amount" */
  label: string;
  /** Its type – string, number, date, boolean, enum … */
  type: string;
  /** The value, as the software gets it – may be normalised ("Dec 15" → "2026-12-15") */
  value?: ReactNode;
  /** The words it was taken from, exactly as they stand in the text – no quote, or one that isn't there, means "Not in input" */
  quote?: string;
  /** Not in the text, but looked up by the agent – where, and with which call */
  from?: FieldOrigin;
  /** Marked wrong by a person – its value is struck through, the right one shows beside it */
  flag?: {
    fixed?: ReactNode;
  };
};

/** Where an agent looked a value up – "CRM", with its logo and the call it made */
export type FieldOrigin = {
  source: string;
  logo?: ReactNode;
  /** The call it made – 'orders.get("48213")' */
  call?: string;
  /** What came back – "Order #48213 · Sam Ortega" */
  record?: string;
};

export type SourceDoc = {
  id: string;
  /** Where it came from – "Gmail" – with its logo */
  source?: {
    name: string;
    logo?: ReactNode;
  };
  title: string;
  /** A quiet line under the title – sender, date */
  meta?: string;
  text: string;
  fields: SourceField[];
};

export type SourceMapProps = {
  docs: SourceDoc[];
  /** The model that reads them – its name and a line under it */
  model: {
    id: string;
    name: string;
    subtitle?: string;
  };
  /** Fills the fields by itself and moves on to the next document – on by default; reduced motion shows them all */
  autoPlay?: boolean;
  /** The field picked – it stays lit, and the document stays */
  selected?: string | null;
  /** A click on a field – to open it, check where it came from or mark it wrong */
  onSelect?: (field: SourceField, doc: SourceDoc) => void;
  /** Each time a field fills – how many are there now; all of them at once under reduced motion */
  onFill?: (count: number, doc: SourceDoc) => void;
  className?: string;
};

/* ---------- Helpers ---------- */

type SourceTone = "blue" | "purple" | "teal" | "orange" | "pink" | "green";

/** Where each field's words stand in the text – the first match, exact or else ignoring case; overlaps keep the first */
type Range = {
  start: number;
  end: number;
  fields: number[];
};

type Wire = {
  id: string;
  d: string;
  from: [number, number];
  to: [number, number];
  tone: SourceTone;
};

const clampY = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const START = 700; // before the first field
const STEP = 650; // between two fields
const HOLD = 3200; // once all are there
const SWAP_MS = 460;
const TONES: readonly SourceTone[] = ["blue", "purple", "teal", "orange", "pink", "green"];

const TONE_CLASS: Record<SourceTone, string> = {
  blue: "[--tone:var(--info)]",
  purple: "[--tone:var(--chart-5)]",
  teal: "[--tone:var(--ui-teal)]",
  orange: "[--tone:var(--chart-1)]",
  pink: "[--tone:var(--ui-pink)]",
  green: "[--tone:var(--success)]",
};

/** A value as the software gets it – true / false and numbers written out; nothing given shows the quoted words */
const show = (f: SourceField): ReactNode =>
  typeof f.value === "boolean" || typeof f.value === "number"
    ? String(f.value)
    : (f.value ?? f.quote);

const plain = (f: SourceField) =>
  typeof f.value === "string" || typeof f.value === "number" || typeof f.value === "boolean"
    ? String(f.value)
    : (f.quote ?? "");

function Mark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      data-slot="source-map-mark"
      className="grid [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] place-content-center w-4 h-4"
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-info/80",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
            busy && on && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{
            animationDelay: `${WAVE[i]}ms`,
          }}
        />
      ))}
    </span>
  );
}

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com), redrawn at 16px */
const ic = {
  width: 12,
  height: 12,
  viewBox: "0 0 24 24",
  className: "block flex-none",
  "aria-hidden": true,
} as const;

const Pause = () => (
  <svg {...ic} fill="currentColor">
    <rect x="6" y="5" width="4" height="14" rx="1.2" />
    <rect x="14" y="5" width="4" height="14" rx="1.2" />
  </svg>
);

const Play = () => (
  <svg {...ic} fill="currentColor">
    <path d="M8 5.6v12.8c0 .8.9 1.3 1.6.9l10-6.4c.6-.4.6-1.3 0-1.7l-10-6.4C8.9 4.3 8 4.8 8 5.6Z" />
  </svg>
);

const Chevron = ({ left }: { left?: boolean }) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none [&:dir(rtl)]:-scale-x-100"
    aria-hidden="true"
  >
    <path d={left ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
  </svg>
);

const DocIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    <path d="M6.5 3.5h7l4 4v12a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1Z" />
    <path d="M13.5 3.5v4h4M9 12.5h6M9 16h4" />
  </svg>
);

const LookupIcon = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="block flex-none"
    aria-hidden="true"
  >
    <ellipse cx="12" cy="5.5" rx="7.5" ry="2.5" />
    <path d="M4.5 5.5v6.5c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5V5.5M4.5 12v6.5c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5V12" />
  </svg>
);

/** Where each field's words stand in the text – the first match, exact or else ignoring case; overlaps keep the first */
function locate(text: string, fields: SourceField[]): Range[] {
  const lower = text.toLowerCase();
  const out: Range[] = [];
  fields.forEach((f, i) => {
    const q = f.quote?.trim();
    if (!q) return;
    let at = text.indexOf(q);
    if (at < 0) at = lower.indexOf(q.toLowerCase());
    if (at < 0) return;
    // Words already marked for another field – both share them, and both lines leave from there
    const shared = out.find((o) => at < o.end && o.start < at + q.length);
    if (shared) shared.fields.push(i);
    else
      out.push({
        start: at,
        end: at + q.length,
        fields: [i],
      });
  });
  return out.sort((a, b) => a.start - b.start);
}

/** Content that changes with the document: the old blurs out and lifts away while the new blurs in from below */
function Swap({
  id,
  children,
  className,
  layerClassName,
}: {
  id: string;
  children: ReactNode;
  className?: string;
  layerClassName?: string;
}) {
  const [old, setOld] = useState<{
    id: string;
    node: ReactNode;
  } | null>(null);
  const last = useRef({
    id,
    node: children,
  });

  useEffect(() => {
    if (last.current.id === id) return;
    setOld(last.current);
    const t = window.setTimeout(() => setOld(null), SWAP_MS);
    return () => window.clearTimeout(t);
  }, [id]);

  useEffect(() => {
    last.current = {
      id,
      node: children,
    };
  });

  return (
    <div
      data-slot="source-map-swap"
      className={cn("grid grid-cols-[minmax(0,1fr)] min-w-0", className)}
    >
      {old && old.id !== id && (
        <div
          key={`old-${old.id}`}
          data-slot="source-map-swap-layer"
          className={cn(
            "[grid-area:1/1] min-w-0 pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:blur-out-6 motion-safe:slide-out-to-top-2 motion-safe:duration-[260ms] motion-safe:ease-in-out motion-safe:fill-mode-both",
            layerClassName,
          )}
          data-leave=""
          aria-hidden="true"
        >
          {old.node}
        </div>
      )}
      <div
        key={id}
        data-slot="source-map-swap-layer"
        className={cn(
          "[grid-area:1/1] min-w-0",
          old &&
            "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-6 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[460ms] motion-safe:delay-[120ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
          layerClassName,
        )}
        data-enter={old ? "" : undefined}
      >
        {children}
      </div>
    </div>
  );
}

/* ---------- The component ---------- */

export function SourceMap({
  docs,
  model,
  autoPlay = true,
  selected = null,
  onSelect,
  onFill,
  className,
}: SourceMapProps) {
  const n = docs.length;
  const [at, setAt] = useState(0);
  const doc = n ? docs[Math.min(at, n - 1)] : undefined;
  const fields = doc?.fields ?? [];
  const ranges = useMemo(() => (doc ? locate(doc.text, doc.fields) : []), [doc]);
  const found = useMemo(() => new Set(ranges.flatMap((r) => r.fields)), [ranges]);

  // Reduced motion: every field shows at once, and the arrows step through the documents
  const [still, setStill] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const [playing, setPlaying] = useState(autoPlay);
  // Pointing at a field, or focusing it, lights its words and its line, the others fade – and the document stays
  const [hot, setHot] = useState<string | null>(null);
  useEffect(() => {
    setHot(null);
    // A new document starts at its top
    paperRef.current?.scrollTo({
      top: 0,
    });
  }, [doc?.id]);

  // What's lit: the field pointed at, else the one picked
  const lit = hot ?? (selected && fields.some((f) => f.id === selected) ? selected : null);
  const [shown, setShown] = useState(0);
  const count = still ? fields.length : shown;

  // One field after the other; once all are there, a pause, then the next document
  useEffect(() => {
    if (!doc || still || !playing) return;
    const done = shown >= fields.length;
    // A field pointed at or focused keeps the document – the next one waits until it's let go
    if (done && lit) return;
    const t = window.setTimeout(
      () => {
        if (!done) setShown((s) => s + 1);
        else if (n > 1) {
          setShown(0);
          setAt((i) => (i + 1) % n);
        }
      },
      done ? HOLD : shown === 0 ? START : STEP,
    );
    return () => window.clearTimeout(t);
  }, [doc, shown, fields.length, playing, still, n, lit]);

  const step = (d: 1 | -1) => {
    if (!n) return;
    setAt((i) => (i + d + n) % n);
    // Stepping by hand: the next one shows complete
    setShown(playing && !still ? 0 : Number.MAX_SAFE_INTEGER);
  };

  const busy = !still && playing && count < fields.length;
  // Tell the parent each time a field fills – a side panel can follow along
  const fillRef = useRef(onFill);
  fillRef.current = onFill;
  useEffect(() => {
    if (doc) fillRef.current?.(Math.min(count, fields.length), doc);
  }, [count, doc?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // The lines, drawn from the marked words to the field rows – redrawn whenever the layout moves
  const root = useRef<HTMLDivElement>(null);
  const docRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const marks = useRef(new Map<string, HTMLElement>());
  const rows = useRef(new Map<string, HTMLElement>());
  const [wires, setWires] = useState<Wire[]>([]);
  const [size, setSize] = useState({
    w: 0,
    h: 0,
  });
  const [swapping, setSwapping] = useState(false);

  useEffect(() => {
    setSwapping(true);
    const t = window.setTimeout(() => setSwapping(false), SWAP_MS);
    return () => window.clearTimeout(t);
  }, [doc?.id]);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !doc) return;
    const place = () => {
      const box = el.getBoundingClientRect();
      const k = el.offsetWidth ? box.width / el.offsetWidth : 1;
      const cs = getComputedStyle(el);
      const stacked = cs.getPropertyValue("--smpc-stacked").trim() === "1";
      const rtl = cs.direction === "rtl";
      const card = docRef.current?.getBoundingClientRect();
      const sheet = paperRef.current?.getBoundingClientRect();
      const next: Wire[] = [];
      if (!stacked && card) {
        const edge = ((rtl ? card.left : card.right) - box.left) / k;
        fields.forEach((f, i) => {
          if (i >= count || !found.has(i)) return;
          const m = marks.current.get(`${doc.id}:${f.id}`);
          const r = rows.current.get(f.id);
          if (!m || !r) return;
          // The words may wrap: the line leaves from the middle of their first line
          const mr = m.getClientRects()[0] ?? m.getBoundingClientRect();
          const rr = r.getBoundingClientRect();
          let y1 = (mr.top + mr.height / 2 - box.top) / k;
          // Words scrolled out of the sheet: the line waits at its edge
          if (sheet)
            y1 = clampY(y1, (sheet.top - box.top) / k + 10, (sheet.bottom - box.top) / k - 10);
          // Two quotes on one line: their ports sit a little apart, so both lines can be told apart
          while (next.some((w) => Math.abs(w.from[1] - y1) < 7)) y1 += 8;
          const x2 = ((rtl ? rr.right : rr.left) - box.left) / k;
          const y2 = (rr.top + rr.height / 2 - box.top) / k;
          const c = (x2 - edge) * 0.5;
          next.push({
            id: `${doc.id}:${f.id}`,
            d: `M${edge} ${y1}C${edge + c} ${y1} ${x2 - c} ${y2} ${x2} ${y2}`,
            from: [edge, y1],
            to: [x2, y2],
            tone: TONES[i % TONES.length],
          });
        });
      }
      // A long document: a soft fade where more text waits below
      const paper = paperRef.current;
      if (paper)
        paper.toggleAttribute(
          "data-more",
          paper.scrollTop + paper.clientHeight < paper.scrollHeight - 2,
        );
      setWires(next);
      setSize({
        w: el.offsetWidth,
        h: el.offsetHeight,
      });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    // The document card grows by itself when the arrows slide open – its lines follow
    if (docRef.current) ro.observe(docRef.current);
    let raf = 0;
    const onScroll = () => {
      cancelMotionFrame(raf);
      raf = scheduleMotionFrame(place);
    };
    const paper = paperRef.current;
    paper?.addEventListener("scroll", onScroll, {
      passive: true,
    });
    return () => {
      ro.disconnect();
      cancelMotionFrame(raf);
      paper?.removeEventListener("scroll", onScroll);
    };
  }, [doc, fields, count, found]);

  // The field being filled, or the one pointed at: its words scroll into view in a long document
  const focusId = lit ?? (count > 0 && count <= fields.length ? fields[count - 1]?.id : undefined);
  useEffect(() => {
    const paper = paperRef.current;
    const m = doc && focusId ? marks.current.get(`${doc.id}:${focusId}`) : undefined;
    if (!paper || !m || paper.scrollHeight <= paper.clientHeight + 1) return;
    const p = paper.getBoundingClientRect();
    const r = m.getBoundingClientRect();
    if (r.top >= p.top + 8 && r.bottom <= p.bottom - 8) return;
    paper.scrollTo({
      top: paper.scrollTop + (r.top - p.top) - p.height / 2 + r.height / 2,
      behavior: still ? "auto" : "smooth",
    });
  }, [focusId, doc, still]);

  const grounded = fields.filter((_, i) => found.has(i)).length;
  const toneOf = (i: number): SourceTone => TONES[i % TONES.length];

  // The text, with each field's words marked in its colour
  const body = (d: SourceDoc, rs: Range[], visible: number) => {
    const parts: ReactNode[] = [];
    let pos = 0;
    rs.forEach((r) => {
      if (r.start > pos) parts.push(d.text.slice(pos, r.start));
      const first = r.fields[0];
      const f = d.fields[first];
      const ids = r.fields.map((k) => d.fields[k].id);
      const isOn = r.fields.some((k) => k < visible);
      const isHot = !!(lit && ids.includes(lit));
      const tone = toneOf(first);
      parts.push(
        <mark
          key={f.id}
          ref={(node) => {
            ids.forEach((id) => {
              if (node) marks.current.set(`${d.id}:${id}`, node);
              else marks.current.delete(`${d.id}:${id}`);
            });
          }}
          data-slot="source-map-quote"
          className={cn(
            "px-0 py-px rounded-[3px] bg-transparent text-inherit [box-decoration-break:clone] [-webkit-box-decoration-break:clone] [transition:background-color_360ms_ease,color_360ms_ease,box-shadow_360ms_ease] motion-reduce:transition-none",
            TONE_CLASS[tone],
            isHot
              ? "[background:color-mix(in_srgb,var(--tone)_24%,transparent)] text-foreground [box-shadow:0_0_0_1.5px_color-mix(in_srgb,var(--tone)_45%,transparent)]"
              : isOn && hot
                ? "[background:color-mix(in_srgb,var(--tone)_6%,transparent)] text-inherit"
                : isOn
                  ? "[background:color-mix(in_srgb,var(--tone)_13%,transparent)] text-foreground"
                  : undefined,
          )}
          data-tone={tone}
          data-on={isOn ? "" : undefined}
          data-hot={isHot ? "" : undefined}
          onPointerEnter={() => setHot(f.id)}
          onPointerLeave={() => setHot(null)}
        >
          {d.text.slice(r.start, r.end)}
        </mark>,
      );
      pos = r.end;
    });
    if (pos < d.text.length) parts.push(d.text.slice(pos));
    return parts;
  };

  return (
    <section
      data-slot="source-map"
      className={cn(
        "@container relative box-border block w-full font-sans text-[13px] leading-5 text-start tabular-nums text-muted-foreground antialiased",
        className,
      )}
      aria-label={`${model.name} – source map`}
    >
      {!doc ? (
        <p data-slot="source-map-empty" className="px-0 py-10 text-center text-muted-foreground">
          No documents yet
        </p>
      ) : (
        <div
          ref={root}
          data-slot="source-map-stage"
          className="relative grid [grid-template-columns:minmax(0,1.15fr)_minmax(0,1fr)] items-center gap-x-18 [--smpc-stacked:0] @max-[640px]:[--smpc-stacked:1] @max-[640px]:grid-cols-1 @max-[640px]:gap-y-3"
          data-hot={hot ? "" : undefined}
        >
          <svg
            data-slot="source-map-wires"
            className="block flex-none absolute top-0 left-0 z-0 overflow-visible pointer-events-none transition-opacity duration-200 ease-in-out data-[swapping]:opacity-0 data-[swapping]:transition-none motion-reduce:transition-none @max-[640px]:hidden"
            width={size.w}
            height={size.h}
            viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
            aria-hidden="true"
            data-swapping={swapping ? "" : undefined}
          >
            {wires.map((w) => {
              const wireHot = !!(lit && w.id.endsWith(`:${lit}`));
              return (
                <path
                  key={w.id}
                  d={w.d}
                  pathLength={1}
                  data-slot="source-map-wire"
                  className={cn(
                    "fill-none [stroke-linecap:round] [stroke-dasharray:1] [stroke-dashoffset:0] [transition:stroke_200ms_ease,opacity_200ms_ease,stroke-width_200ms_ease] motion-reduce:transition-none motion-safe:animate-[stroke-from-one_620ms_cubic-bezier(0.32,0.72,0.24,1)_both]",
                    TONE_CLASS[w.tone],
                    wireHot
                      ? "[stroke:var(--tone)] [stroke-width:1.75]"
                      : "[stroke:color-mix(in_srgb,var(--tone)_45%,transparent)] [stroke-width:1.25]",
                    hot && !wireHot && "opacity-20",
                  )}
                  data-tone={w.tone}
                  data-hot={wireHot ? "" : undefined}
                />
              );
            })}
          </svg>
          <svg
            data-slot="source-map-ports"
            className="block flex-none absolute top-0 left-0 z-2 overflow-visible pointer-events-none transition-opacity duration-200 ease-in-out data-[swapping]:opacity-0 data-[swapping]:transition-none motion-reduce:transition-none @max-[640px]:hidden"
            width={size.w}
            height={size.h}
            viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
            aria-hidden="true"
            data-swapping={swapping ? "" : undefined}
          >
            {wires.flatMap((w) => {
              const wireHot = !!(lit && w.id.endsWith(`:${lit}`));
              return [w.from, w.to].map((p, k) => (
                <circle
                  key={`${w.id}${k}`}
                  cx={p[0]}
                  cy={p[1]}
                  r={3.25}
                  data-slot="source-map-port"
                  className={cn(
                    "fill-card [stroke-width:1.5] transition-opacity duration-200 ease-in-out motion-reduce:transition-none motion-safe:animate-[fade-in_300ms_ease_200ms_both]",
                    TONE_CLASS[w.tone],
                    wireHot
                      ? "[stroke:var(--tone)]"
                      : "[stroke:color-mix(in_srgb,var(--tone)_60%,transparent)]",
                    hot && !wireHot && "opacity-20",
                  )}
                  data-tone={w.tone}
                  data-hot={wireHot ? "" : undefined}
                />
              ));
            })}
          </svg>
          <div
            ref={docRef}
            data-slot="source-map-doc"
            className="relative z-1 grid gap-x-2 gap-y-0 min-w-0 p-1.5 rounded-panel border border-border/70 bg-card shadow-card"
          >
            <div
              data-slot="source-map-head"
              className="flex items-center gap-2.5 min-w-0 px-1.5 pt-1.5 pb-0.5"
            >
              <Swap
                id={doc.id}
                className="flex-1 min-w-0"
                layerClassName="flex items-center gap-2.5 min-w-0"
              >
                <span
                  data-slot="source-map-logo"
                  className="grid flex-none place-items-center w-7 h-7 rounded-md border border-border/60 bg-card shadow-xs text-muted-foreground [&>svg]:w-4 [&>svg]:h-4"
                >
                  {doc.source?.logo ?? <DocIcon />}
                </span>
                <span
                  data-slot="source-map-who"
                  className="grid flex-1 min-w-0 leading-4 [&>*]:truncate"
                >
                  <b dir="auto" title={doc.source?.name} className="font-medium text-foreground">
                    {doc.source?.name ?? "Document"}
                  </b>
                  <span className="text-[12px] text-muted-foreground">Input</span>
                </span>
              </Swap>
              {n > 1 && !still && (
                <ControlButton
                  type="button"
                  data-slot="source-map-toggle"
                  className="grid flex-none place-items-center w-6 h-6 [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:h-9 p-0 border-0 rounded-sm bg-transparent font-[inherit] text-muted-foreground cursor-pointer transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                  aria-label={playing ? "Pause" : "Play"}
                  onClick={() => setPlaying((p) => !p)}
                >
                  {playing ? <Pause /> : <Play />}
                </ControlButton>
              )}
            </div>
            <div
              data-slot="source-map-paper"
              className="mt-2 p-0 rounded-md bg-muted/55 [box-shadow:inset_0_0_0_0.5px_var(--border)]"
            >
              <div
                ref={paperRef}
                data-slot="source-map-scroll"
                className="max-h-[320px] overflow-y-auto overscroll-contain [scrollbar-width:thin] px-3.5 pt-3 pb-3.5 rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring has-[[data-slot=source-map-swap-layer][data-leave]]:overflow-y-hidden data-[more]:[mask-image:linear-gradient(#000_calc(100%-28px),transparent)]"
              >
                <Swap id={doc.id} layerClassName="grid grid-cols-[minmax(0,1fr)] content-start">
                  <p
                    data-slot="source-map-title"
                    className="m-0 truncate text-[12px] font-medium leading-[18px] text-foreground"
                    dir="auto"
                    title={doc.title}
                  >
                    {doc.title}
                  </p>
                  {doc.meta && (
                    <p
                      data-slot="source-map-meta"
                      className="m-0 truncate text-[11px] leading-4 text-muted-foreground"
                      dir="auto"
                    >
                      {doc.meta}
                    </p>
                  )}
                  <p
                    data-slot="source-map-text"
                    className="m-0 mt-2.5 text-[12px] leading-5 whitespace-pre-line wrap-anywhere text-muted-foreground"
                    dir="auto"
                  >
                    {body(doc, ranges, count)}
                  </p>
                </Swap>
              </div>
            </div>
            {n > 1 && (
              // Paused: the arrows slide open under the card instead of popping in
              <div
                data-slot="source-map-nav-wrap"
                className="grid grid-rows-[0fr] mt-0 opacity-0 [transition:grid-template-rows_320ms_cubic-bezier(0.32,0.72,0.24,1),margin-top_320ms_cubic-bezier(0.32,0.72,0.24,1),opacity_200ms_ease] data-[open]:grid-rows-[1fr] data-[open]:mt-1 data-[open]:opacity-100 data-[open]:[transition:grid-template-rows_320ms_cubic-bezier(0.32,0.72,0.24,1),margin-top_320ms_cubic-bezier(0.32,0.72,0.24,1),opacity_260ms_ease_80ms] motion-reduce:transition-none"
                data-open={still || !playing ? "" : undefined}
                inert={!(still || !playing)}
              >
                <div data-slot="source-map-nav-clip" className="min-h-0 overflow-hidden">
                  <div
                    data-slot="source-map-nav"
                    className="flex items-center justify-center gap-2 pt-1 pb-1.5 text-[12px] text-muted-foreground"
                  >
                    <ControlButton
                      type="button"
                      data-slot="source-map-prev"
                      className="grid flex-none place-items-center w-6 h-6 [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:h-9 p-0 border-0 rounded-sm bg-transparent font-[inherit] text-muted-foreground cursor-pointer transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                      aria-label="Previous document"
                      onClick={() => step(-1)}
                    >
                      <Chevron left />
                    </ControlButton>
                    <span>
                      {Math.min(at, n - 1) + 1} / {n}
                    </span>
                    <ControlButton
                      type="button"
                      data-slot="source-map-next"
                      className="grid flex-none place-items-center w-6 h-6 [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:h-9 p-0 border-0 rounded-sm bg-transparent font-[inherit] text-muted-foreground cursor-pointer transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                      aria-label="Next document"
                      onClick={() => step(1)}
                    >
                      <Chevron />
                    </ControlButton>
                  </div>
                </div>
              </div>
            )}
          </div>
          <div
            data-slot="source-map-out"
            className="relative z-1 grid gap-2 min-w-0 p-1.5 rounded-panel border border-border/70 bg-card shadow-card"
          >
            <div
              data-slot="source-map-head"
              className="flex items-center gap-2.5 min-w-0 px-1.5 pt-1.5 pb-0.5"
            >
              <span
                data-slot="source-map-avatar"
                className="grid flex-none place-items-center w-7 h-7 rounded-md border border-border/60 bg-card shadow-xs text-muted-foreground"
              >
                <Mark id={model.id} busy={busy} />
              </span>
              <span
                data-slot="source-map-who"
                className="grid flex-1 min-w-0 leading-4 [&>*]:truncate"
              >
                <b dir="auto" title={model.name} className="font-medium text-foreground">
                  {model.name}
                </b>
                <span className="text-[12px] text-muted-foreground">
                  {model.subtitle ?? "Typed output"}
                </span>
              </span>
              <span
                data-slot="source-map-tag"
                className={cn(
                  "flex-none px-1.5 py-0 rounded-[5px] text-[11px] font-medium leading-[18px] transition-colors duration-250 ease-in-out motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                  count >= fields.length
                    ? "bg-info-soft text-info"
                    : "bg-muted text-muted-foreground",
                )}
                data-done={count >= fields.length ? "" : undefined}
                title="Fields found word for word in the input"
              >
                {!fields.length
                  ? "No fields"
                  : count >= fields.length
                    ? `${grounded}/${fields.length} from input`
                    : "Reading…"}
              </span>
            </div>
            {fields.length > 0 && (
              <ul
                data-slot="source-map-fields"
                className="grid gap-0.5 m-0 p-0.5 list-none rounded-md bg-muted/55 [box-shadow:inset_0_0_0_0.5px_var(--border)]"
                aria-label="Fields"
              >
                {fields.map((f, i) => {
                  const on = i < count;
                  const has = found.has(i);
                  // Not in the text, but looked up elsewhere
                  const looked = !has && !!f.from;
                  const filled = has || looked;
                  const origin = has ? (doc.source?.name ?? "Input") : f.from?.source;
                  const isFieldHot = lit === f.id;
                  const tone = toneOf(i);
                  return (
                    <li key={`${doc.id}:${f.id}`}>
                      <ControlButton
                        type="button"
                        ref={(node) => {
                          if (node) rows.current.set(f.id, node);
                          else rows.current.delete(f.id);
                        }}
                        data-slot="source-map-field"
                        className={cn(
                          "relative grid [grid-template-columns:auto_auto_minmax(0,1fr)_auto] @max-[420px]:[grid-template-columns:auto_minmax(0,1fr)_auto] items-center gap-1.5 w-full h-[34px] [@media(pointer:coarse)]:min-h-10 m-0 px-2.5 py-0 border-0 rounded-sm bg-transparent text-inherit font-[inherit] text-start cursor-default [transition:background-color_200ms_ease,opacity_200ms_ease] motion-reduce:transition-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-default",
                          TONE_CLASS[tone],
                          ((on && filled) || (on && !!onSelect)) && "cursor-pointer",
                          onSelect && on && !isFieldHot && "hover:bg-card/60",
                          isFieldHot &&
                            "bg-card shadow-xs [box-shadow:var(--shadow-xs)] forced-colors:outline forced-colors:outline-1 forced-colors:outline-[Highlight]",
                          hot && on && !isFieldHot && "opacity-45",
                        )}
                        data-tone={tone}
                        data-on={on ? "" : undefined}
                        data-missing={on && !filled ? "" : undefined}
                        data-looked={on && looked ? "" : undefined}
                        data-flag={on && filled && f.flag ? "" : undefined}
                        data-pick={onSelect ? "" : undefined}
                        data-hot={isFieldHot ? "" : undefined}
                        disabled={!on}
                        aria-pressed={onSelect ? selected === f.id : undefined}
                        title={
                          on && has
                            ? `“${f.quote}”`
                            : on && looked
                              ? [f.from?.source, f.from?.call].filter(Boolean).join(" · ")
                              : undefined
                        }
                        aria-description={
                          on
                            ? `${f.label}: ${filled ? plain(f) : "not in input"}${has ? ", from the input" : looked ? `, looked up in ${origin}` : ""}${filled && f.flag ? ", marked wrong" : ""}`
                            : `${f.label}: reading`
                        }
                        onPointerEnter={() => on && filled && setHot(f.id)}
                        onPointerLeave={() => setHot(null)}
                        onFocus={() => on && filled && setHot(f.id)}
                        onBlur={() => setHot(null)}
                        onClick={() => on && onSelect?.(f, doc)}
                      >
                        <code
                          data-slot="source-map-key"
                          className={cn(
                            "min-w-0 max-w-[130px] @max-[420px]:max-w-[110px] truncate px-1.5 py-0 rounded-[5px] font-mono text-[11px] leading-5 transition-colors duration-300 ease-in-out motion-reduce:transition-none",
                            on && has
                              ? "[background:color-mix(in_srgb,var(--tone)_12%,var(--card))] dark:[background:color-mix(in_srgb,var(--tone)_18%,var(--card))] [color:color-mix(in_srgb,var(--tone)_75%,#000)] dark:[color:color-mix(in_srgb,var(--tone)_70%,#fff)]"
                              : "bg-muted text-muted-foreground",
                          )}
                          dir="ltr"
                        >
                          {f.label}
                        </code>
                        <span
                          data-slot="source-map-type"
                          className="flex-none font-mono text-[10.5px] text-muted-foreground @max-[420px]:hidden"
                        >
                          {f.type}
                        </span>
                        <span
                          data-slot="source-map-value"
                          className="min-w-0 truncate text-[12px] font-medium text-end text-foreground"
                          dir="auto"
                        >
                          {!on ? (
                            <i
                              data-slot="source-map-skel"
                              className="inline-block w-16 h-2 rounded-[4px] align-middle [background:linear-gradient(90deg,var(--muted)_30%,color-mix(in_srgb,var(--muted)_40%,transparent)_50%,var(--muted)_70%)] [background-size:200%_100%] motion-safe:animate-[shimmer-sweep_1.4s_linear_infinite]"
                            />
                          ) : !filled ? (
                            <span
                              data-slot="source-map-none"
                              className="inline-block max-w-full truncate align-top px-1.5 rounded-[5px] [box-shadow:inset_0_0_0_1px_var(--border)] text-[11px] font-normal leading-[18px] text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-6 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                            >
                              Not in input
                            </span>
                          ) : f.flag ? (
                            <span
                              key="f"
                              data-slot="source-map-fixed"
                              className="inline-flex justify-end gap-1.5 max-w-full overflow-hidden align-top motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-6 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                            >
                              <s className="min-w-0 truncate font-normal text-muted-foreground/55 decoration-destructive/70">
                                {show(f)}
                              </s>
                              {f.flag.fixed != null && (
                                <span className="flex-none">{f.flag.fixed}</span>
                              )}
                            </span>
                          ) : (
                            <span
                              key="v"
                              className="inline-block max-w-full truncate align-top motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-6 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                            >
                              {show(f)}
                            </span>
                          )}
                        </span>
                        {on && filled && (
                          <span
                            data-slot="source-map-from"
                            className={cn(
                              "inline-flex flex-none items-center gap-1 w-[72px] @max-[420px]:w-auto h-5 ps-1 pe-1.5 @max-[420px]:pe-1 rounded-[5px] text-[11px] leading-5 motion-safe:animate-[fade-in_300ms_ease_120ms_both] [transition:background-color_200ms_ease,color_200ms_ease,box-shadow_200ms_ease] motion-reduce:transition-none",
                              f.flag
                                ? "bg-destructive-soft text-destructive"
                                : looked
                                  ? "[outline:1px_dashed_color-mix(in_srgb,var(--muted-foreground)_45%,transparent)] -outline-offset-1 text-foreground/80"
                                  : "[box-shadow:inset_0_0_0_1px_var(--border)] text-muted-foreground",
                            )}
                            aria-hidden="true"
                          >
                            <span
                              data-slot="source-map-from-logo"
                              className="grid flex-none place-items-center w-3 h-3 [&>svg]:w-3 [&>svg]:h-3"
                            >
                              {has
                                ? (doc.source?.logo ?? <DocIcon />)
                                : (f.from?.logo ?? <LookupIcon />)}
                            </span>
                            <span
                              data-slot="source-map-from-name"
                              className="min-w-0 truncate @max-[420px]:hidden"
                            >
                              {has ? "Input" : origin}
                            </span>
                          </span>
                        )}
                      </ControlButton>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <p className="sr-only" aria-live="polite">
            {count >= fields.length
              ? `${doc.title}: ${grounded} of ${fields.length} fields found in the input`
              : ""}
          </p>
        </div>
      )}
    </section>
  );
}

export default SourceMap;
