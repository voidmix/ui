"use client";

import { Input as BaseInput } from "@base-ui/react/input";
import { cva } from "class-variance-authority";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { SourceMap, type SourceDoc, type SourceField } from "./source-map";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/*
 * Extraction Review – checking what an agent pulled out of documents, in a single self-contained file built on Source Map.
 *   · the documents waiting on top; the open one as a Source Map – a line from every field to its words in the text
 *   · every field shows where it came from: the input, or the system the agent looked it up in (provenance)
 *   · a click on a field opens it beside the map: the words it was taken from, or the call the agent made and what came back
 *   · a wrong value is marked with the right one and what went wrong – it's saved as a failure case with a lesson,
 *     and the agent reads its failure cases before it looks anything up again
 */

export type ReviewDoc = SourceDoc & {
  /** A short name for its tab – the title when left out */
  short?: string;
};
export type FailureCase = {
  id: string;
  /** The field's key – "order_total" */
  field: string;
  /** Where the wrong value came from, with its logo */
  source: string;
  logo?: ReactNode;
  wrong: string;
  right?: string;
  reason: string;
  /** What the agent does differently from now on */
  lesson: string;
  /** How often it has kept the agent from the same mistake since */
  avoided?: number;
};
export type ExtractionReviewProps = {
  docs: ReviewDoc[];
  /** The agent that reads them – its name and a line under it */
  model: {
    id: string;
    name: string;
    subtitle?: string;
  };
  /** Failure cases saved before */
  cases?: FailureCase[];
  /** The document open at first – the first by default */
  initialDoc?: string;
  /** The field open at first – by default the selection follows the fields as they fill, until you pick one */
  initialField?: string;
  /** What can go wrong, each with the lesson it teaches */
  reasons?: {
    label: string;
    lesson: (field: string, source: string) => string;
  }[];
  /** Called when a failure case is saved – send it to the agent's memory */
  onSaveCase?: (c: FailureCase, doc: ReviewDoc) => void;
  className?: string;
};

/* ---------- Variants & shared styles ---------- */

const badgeVariants = cva(
  "flex-none px-1.5 py-0 rounded-[5px] text-[11px] font-medium leading-[18px] forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      kind: {
        input: "bg-muted text-muted-foreground",
        missing: "bg-muted text-muted-foreground",
        looked: "bg-info-soft text-info",
        ok: "bg-success-soft text-success",
        wrong: "bg-destructive-soft text-destructive",
      },
    },
    defaultVariants: {
      kind: "input",
    },
  },
);

const actionBtnVariants = cva(
  "inline-flex items-center justify-center gap-1.5 h-7 [@media(pointer:coarse)]:min-h-9 px-2.5 py-0 border-0 rounded-[7px] [font-family:inherit] text-[12px] font-medium whitespace-nowrap cursor-pointer transition-[background-color,transform] duration-150 motion-reduce:transition-none active:scale-[0.98] [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      tone: {
        secondary:
          "bg-card text-foreground shadow-xs ring-1 ring-border/75 hover:bg-muted/70 [&>svg]:text-muted-foreground",
        primary: "bg-primary text-primary-foreground shadow-none hover:bg-primary/85",
      },
    },
    defaultVariants: {
      tone: "secondary",
    },
  },
);

const DOT_CLASS =
  "grid place-items-center size-5 rounded-sm bg-card shadow-xs ring-1 ring-border/75 text-muted-foreground [&>svg]:block [&>svg]:flex-none [&>svg]:size-3";

const SKEL_CLASS =
  "inline-block rounded-sm bg-[linear-gradient(90deg,var(--muted)_30%,color-mix(in_srgb,var(--muted)_40%,transparent)_50%,var(--muted)_70%)] bg-[length:200%_100%] motion-safe:animate-[shimmer-sweep_1.4s_linear_infinite]";

const TRAIL_LIST_CLASS =
  "grid gap-2 m-0 p-2.5 list-none rounded-md bg-muted/60 ring-1 ring-inset ring-border/75 [&>li]:relative [&>li]:grid [&>li]:grid-cols-[20px_minmax(0,1fr)] [&>li]:items-center [&>li]:gap-2 [&>li]:min-h-5 [&>li+li]:before:content-[''] [&>li+li]:before:absolute [&>li+li]:before:left-[9.5px] [&>li+li]:before:-top-2 [&>li+li]:before:h-2 [&>li+li]:before:border-l [&>li+li]:before:border-border";

const FIELD_ENTER_CLASS =
  "grid min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both";

const SWAP_ENTER_CLASS =
  "grid min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both";

/* ---------- Helpers ---------- */

const REASONS: NonNullable<ExtractionReviewProps["reasons"]> = [
  {
    label: "Wrong record",
    lesson: (f, s) => `Match the ${s} record to the input before taking ${f}`,
  },
  {
    label: "Out of date",
    lesson: (f, s) => `Read ${f} fresh from ${s} – don't reuse an older answer`,
  },
  {
    label: "Misread",
    lesson: (f) => `Copy ${f} exactly as it stands – don't round or reformat it`,
  },
];

const text = (v: ReactNode) =>
  typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? String(v) : "";
const key = (doc: string, field: string) => `${doc}:${field}`;

function Mark({ id, busy, className }: { id: string; busy?: boolean; className?: string }) {
  return (
    <span
      data-slot="extraction-review-mark"
      className={cn(
        "grid [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center] size-4",
        className,
      )}
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] [background:color-mix(in_srgb,var(--info)_85%,transparent)]",
            on ? "opacity-100" : "opacity-0",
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
const Svg = ({ children, size = 14 }: { children: ReactNode; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block flex-none"
  >
    {children}
  </svg>
);

const CheckIcon = () => (
  <Svg>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Svg>
);

const FlagIcon = () => (
  <Svg>
    <path d="M5 21V4M5 4.5c4-2 7 2 11 0 1-.5 2-.5 3-.5v10c-1 0-2 0-3 .5-4 2-7-2-11 0" />
  </Svg>
);

const CodeIcon = () => (
  <Svg size={12}>
    <path d="m8 7-5 5 5 5M16 7l5 5-5 5" />
  </Svg>
);

const LookupIcon = () => (
  <Svg size={12}>
    <ellipse cx="12" cy="5.5" rx="7.5" ry="2.5" />
    <path d="M4.5 5.5v6.5c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5V5.5M4.5 12v6.5c0 1.4 3.4 2.5 7.5 2.5s7.5-1.1 7.5-2.5V12" />
  </Svg>
);

const DocIcon = () => (
  <Svg size={12}>
    <path d="M6.5 3.5h7l4 4v12a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1Z" />
    <path d="M13.5 3.5v4h4" />
  </Svg>
);

const ArrowIcon = () => (
  <svg
    width="10"
    height="10"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block flex-none text-muted-foreground/50 [&:dir(rtl)]:scale-x-[-1]"
  >
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const PRESSED_FIELD_SELECTOR = '[data-slot="source-map-field"][aria-pressed="true"]';
const SOURCE_CARD_SELECTOR = '[data-slot="source-map-out"], [data-slot="source-map-doc"]';
const SOURCE_OUT_SELECTOR = '[data-slot="source-map-out"]';

/* ---------- The block ---------- */

export function ExtractionReview({
  docs,
  model,
  cases: initialCases = [],
  initialDoc,
  initialField,
  reasons = REASONS,
  onSaveCase,
  className,
}: ExtractionReviewProps) {
  const uid = useId();
  const [docId, setDocId] = useState(initialDoc ?? docs[0]?.id);
  const doc = docs.find((d) => d.id === docId) ?? docs[0];

  // Where each field stands: found in the text, looked up, or neither
  const inText = (d: SourceDoc, f: SourceField) =>
    !!f.quote?.trim() && d.text.toLowerCase().includes(f.quote.trim().toLowerCase());
  const kindOf = (d: SourceDoc, f: SourceField) =>
    inText(d, f) ? "input" : f.from ? "looked" : "missing";

  // The selection follows the field being filled – until you pick one yourself
  const [fieldId, setFieldId] = useState<string | null>(
    () => initialField ?? doc?.fields[0]?.id ?? null,
  );
  const [touched, setTouched] = useState(!!initialField);
  const [filled, setFilled] = useState(0);
  const [flags, setFlags] = useState<
    Record<
      string,
      {
        fixed?: string;
      }
    >
  >({});
  const [ok, setOk] = useState<Record<string, true>>({});
  const [cases, setCases] = useState<FailureCase[]>(initialCases);
  const [fresh, setFresh] = useState<string | null>(null);

  // The form to mark a field wrong
  const [open, setOpen] = useState(false);
  const [right, setRight] = useState("");
  const [reason, setReason] = useState(reasons[0]?.label ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const markRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    setOpen(false);
    setRight("");
    setReason(reasons[0]?.label ?? "");
  }, [docId, fieldId, reasons]);

  useEffect(() => {
    // Open: the cursor goes into the field; shut again: back to Mark as wrong
    if (open)
      inputRef.current?.focus({
        preventScroll: true,
      });
    else if (wasOpen.current) {
      // Saved, Mark as wrong is gone – back to the field in the map instead of losing focus
      const back =
        markRef.current ?? mainRef.current?.querySelector<HTMLElement>(PRESSED_FIELD_SELECTOR);
      back?.focus({
        preventScroll: true,
      });
    }
    wasOpen.current = open;
  }, [open]);

  const pickDoc = (id: string) => {
    if (id === docId) return;
    setDocId(id);
    setFieldId(docs.find((d) => d.id === id)?.fields[0]?.id ?? null);
    setTouched(false);
    setFilled(0);
  };

  const onFill = (n: number, d: SourceDoc) => {
    setFilled(n);
    if (!touched && n > 0) setFieldId(d.fields[n - 1]?.id ?? null);
  };

  // The map gets each field with its flag; a new document restarts its fill
  const shown = useMemo<SourceDoc[]>(
    () =>
      doc
        ? [
            {
              ...doc,
              fields: doc.fields.map((f) =>
                flags[key(doc.id, f.id)]
                  ? {
                      ...f,
                      flag: flags[key(doc.id, f.id)],
                    }
                  : f,
              ),
            },
          ]
        : [],
    [doc, flags],
  );

  const field = doc?.fields.find((f) => f.id === fieldId);
  // Not filled yet: the panel waits with it
  const reading = !!field && !!doc && doc.fields.indexOf(field) >= filled;
  const kind = doc && field ? kindOf(doc, field) : null;
  const k = doc && field ? key(doc.id, field.id) : "";
  const flag = flags[k];
  const source =
    kind === "input" ? (doc?.source?.name ?? "the input") : (field?.from?.source ?? "");
  const logo = kind === "input" ? doc?.source?.logo : field?.from?.logo;

  const save = () => {
    if (!doc || !field) return;
    const fixed = right.trim() || undefined;
    const c: FailureCase = {
      id: `${k}:${Date.now()}`,
      field: field.label,
      source,
      logo,
      wrong: text(field.value ?? field.quote),
      right: fixed,
      reason,
      lesson: (reasons.find((r) => r.label === reason) ?? reasons[0]).lesson(field.label, source),
    };
    setFlags((m) => ({
      ...m,
      [k]: {
        fixed,
      },
    }));
    setOk((m) => {
      const { [k]: _, ...rest } = m;
      return rest;
    });
    setCases((list) => [c, ...list]);
    setFresh(c.id);
    listRef.current?.scrollTo({
      top: 0,
      behavior: "smooth",
    });
    setOpen(false);
    onSaveCase?.(c, doc);
  };

  // The field card takes the height of what's in it, and morphs smoothly when that changes
  const bodyRef = useRef<HTMLDivElement>(null);
  const [fitH, setFitH] = useState<number | null>(null);
  useLayoutEffect(() => {
    const b = bodyRef.current;
    if (!b) return;
    const measure = () => setFitH(b.offsetHeight + 24);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(b);
    return () => ro.disconnect();
  }, []);

  // A line from the field picked in the map across to its card
  const mainRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [lift, setLift] = useState(0);
  // On first show the card is simply in place – it only glides once it's been placed
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setSettled(true), 900);
    return () => window.clearTimeout(t);
  }, []);
  const [link, setLink] = useState<{
    d: string;
    a: [number, number];
    b: [number, number];
    tone: string;
    w: number;
    h: number;
  } | null>(null);

  useLayoutEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const place = () => {
      const card = cardRef.current;
      const row = fieldId ? el.querySelector<HTMLElement>(PRESSED_FIELD_SELECTOR) : null;
      const from = row?.closest<HTMLElement>(SOURCE_CARD_SELECTOR);
      if (
        !card ||
        !row ||
        !from ||
        getComputedStyle(el).getPropertyValue("--exrc-linked").trim() !== "1"
      )
        return setLink(null);
      const box = el.getBoundingClientRect();
      const k = el.offsetWidth ? box.width / el.offsetWidth : 1;
      const r = row.getBoundingClientRect();
      const x1 = (from.getBoundingClientRect().right - box.left) / k;
      const y1 = (r.top + r.height / 2 - box.top) / k;
      const c = card.getBoundingClientRect();
      // Into the field card's left edge, at its head – a soft curve like the map's own lines
      const x2 = (c.left - box.left) / k;
      const y2 = (c.top - box.top) / k + 24;
      const bend = (x2 - x1) * 0.5;
      const d = `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`;
      setLink({
        d,
        a: [x1, y1],
        b: [x2, y2],
        tone: getComputedStyle(row).getPropertyValue("--tone").trim(),
        w: el.offsetWidth,
        h: el.offsetHeight,
      });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    if (cardRef.current) ro.observe(cardRef.current);
    // The map's cards glide in – follow them for a moment
    let n = 0;
    const tick = window.setInterval(() => {
      place();
      if (++n > 12) window.clearInterval(tick);
    }, 60);
    return () => {
      ro.disconnect();
      window.clearInterval(tick);
    };
  }, [fieldId, filled, docId, lift]);

  // The field card sits centred on the fields beside it, like the document on them; the failure cases follow below
  const mapRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = mainRef.current;
    const map = mapRef.current;
    if (!el || !map || fitH == null) return;
    const place = () => {
      const out = map.querySelector<HTMLElement>(SOURCE_OUT_SELECTOR);
      if (!out || getComputedStyle(el).getPropertyValue("--exrc-linked").trim() !== "1")
        return setLift(0);
      const box = el.getBoundingClientRect();
      const k = el.offsetWidth ? box.width / el.offsetWidth : 1;
      const o = out.getBoundingClientRect();
      const mid = (o.top + o.height / 2 - box.top) / k;
      setLift(Math.max(0, Math.round(mid - fitH / 2)));
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(map);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitH, docId]);

  if (!doc)
    return (
      <section
        data-slot="extraction-review"
        className={cn(
          "@container/exr relative box-border grid gap-3.5 w-full font-sans text-[13px] leading-5 text-left text-muted-foreground tabular-nums antialiased",
          className,
        )}
        aria-label="Extraction review"
      >
        <p className="m-0 py-10 text-center text-muted-foreground">Nothing to review</p>
      </section>
    );

  const status = !field
    ? null
    : flag
      ? "Marked wrong"
      : kind === "missing"
        ? "Not in input"
        : ok[k]
          ? "Checked"
          : kind === "looked"
            ? "Looked up"
            : "From input";

  const badgeKind: "input" | "missing" | "looked" | "ok" | "wrong" = flag
    ? "wrong"
    : ok[k]
      ? "ok"
      : (kind ?? "input");

  return (
    <section
      data-slot="extraction-review"
      className={cn(
        "@container/exr relative box-border grid gap-3.5 w-full font-sans text-[13px] leading-5 text-left text-muted-foreground tabular-nums antialiased",
        className,
      )}
      aria-label="Extraction review"
    >
      <nav data-slot="extraction-review-queue" className="min-w-0" aria-label="Documents">
        <ul
          data-slot="extraction-review-docs"
          className="flex gap-1.5 -m-0.5 p-0.5 list-none overflow-x-auto no-scrollbar [&::-webkit-scrollbar]:hidden"
        >
          {docs.map((d) => {
            const current = d.id === doc.id;
            return (
              <li
                key={d.id}
                className="flex-[0_1_auto] min-w-0 first:ml-auto last:mr-auto @max-[680px]/exr:flex-none"
              >
                <ControlButton
                  type="button"
                  data-slot="extraction-review-doc"
                  className={cn(
                    "grid grid-cols-[24px_minmax(0,1fr)] items-center gap-2 w-full max-w-[240px] h-10 [@media(pointer:coarse)]:min-h-11 pr-3 pl-2 border-0 rounded-lg [font-family:inherit] text-inherit text-left cursor-pointer transition-[background-color,box-shadow] duration-150 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
                    current
                      ? "bg-card shadow-xs ring-1 ring-border/75"
                      : "bg-muted/80 hover:bg-muted",
                  )}
                  aria-current={current ? "true" : undefined}
                  onClick={() => pickDoc(d.id)}
                >
                  <span className="grid place-items-center size-6 rounded-[7px] bg-card shadow-xs ring-1 ring-border/75 text-muted-foreground [&>svg]:block [&>svg]:flex-none [&>svg]:size-3.5">
                    {d.source?.logo ?? <DocIcon />}
                  </span>
                  <span
                    className={cn(
                      "min-w-0 truncate text-[12.5px] font-medium",
                      current ? "text-foreground" : "text-muted-foreground",
                    )}
                    dir="auto"
                    title={d.title}
                  >
                    {d.short ?? d.title}
                  </span>
                </ControlButton>
              </li>
            );
          })}
        </ul>
      </nav>
      <div
        ref={mainRef}
        data-slot="extraction-review-main"
        className="[--exrc-linked:1] @max-[1060px]/exr:[--exrc-linked:0] relative grid grid-cols-[minmax(0,1fr)_320px] @max-[1060px]/exr:grid-cols-[minmax(0,1fr)] items-start gap-x-12 gap-y-6"
      >
        {link && (
          <svg
            data-slot="extraction-review-link"
            className="absolute top-0 left-0 z-2 block overflow-visible pointer-events-none"
            width={link.w}
            height={link.h}
            viewBox={`0 0 ${link.w || 1} ${link.h || 1}`}
            aria-hidden="true"
            style={{
              ["--tone" as string]: link.tone || undefined,
            }}
          >
            <path
              key={fieldId ?? ""}
              d={link.d}
              pathLength={1}
              className="fill-none [stroke:color-mix(in_srgb,var(--tone,var(--muted-foreground))_55%,transparent)] stroke-[1.25] [stroke-linecap:round] [stroke-dasharray:1] motion-safe:animate-[stroke-from-one_520ms_cubic-bezier(0.32,0.72,0.24,1)_both]"
            />
            <circle
              cx={link.a[0]}
              cy={link.a[1]}
              r={3.25}
              className="fill-card [stroke:color-mix(in_srgb,var(--tone,var(--muted-foreground))_70%,transparent)] [stroke-width:1.5]"
            />
            <circle
              cx={link.b[0]}
              cy={link.b[1]}
              r={3.25}
              className="fill-card [stroke:color-mix(in_srgb,var(--tone,var(--muted-foreground))_70%,transparent)] [stroke-width:1.5]"
            />
          </svg>
        )}
        <div
          ref={mapRef}
          data-slot="extraction-review-map"
          className="min-w-0 pt-1 [&_[data-slot=source-map-stage]]:gap-x-12"
        >
          <SourceMap
            key={doc.id}
            docs={shown}
            model={model}
            selected={fieldId}
            onSelect={(f) => {
              setTouched(true);
              setFieldId(f.id === fieldId ? null : f.id);
            }}
            onFill={onFill}
          />
        </div>
        <div
          data-slot="extraction-review-side"
          className={cn(
            "grid content-start gap-3 min-w-0 pt-1 @max-[1060px]/exr:grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] @max-[1060px]/exr:items-start @max-[1060px]/exr:!pt-0",
            settled &&
              "transition-[padding-top] duration-[340ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
          )}
          data-settled={settled ? "" : undefined}
          style={{
            paddingTop: lift || undefined,
          }}
        >
          <div
            ref={cardRef}
            data-slot="extraction-review-field"
            className={cn(
              "relative block overflow-hidden min-w-0 p-3 rounded-[12px] bg-card shadow-xs ring-1 ring-border/75 forced-colors:border forced-colors:border-[CanvasText]",
              fitH &&
                "transition-[height] duration-[340ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
            )}
            aria-live="polite"
            data-fit={fitH ? "" : undefined}
            style={{
              height: fitH ?? undefined,
            }}
          >
            <div ref={bodyRef} className="grid min-w-0">
              {!field ? (
                <p className="m-0 px-1 py-3.5 text-[12px] text-center text-muted-foreground">
                  {doc?.fields.length
                    ? "Pick a field to see where it came from"
                    : "No fields to check in this document"}
                </p>
              ) : reading ? (
                <div className={FIELD_ENTER_CLASS} aria-busy="true">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <code
                      className="min-w-0 truncate px-1.5 py-0 rounded-[5px] bg-muted font-mono text-[11px] leading-5 text-foreground"
                      dir="ltr"
                    >
                      {field.label}
                    </code>
                    <span className="flex-1 font-mono text-[10.5px] text-muted-foreground">
                      {field.type}
                    </span>
                    <span className={badgeVariants({ kind: "input" })}>Reading…</span>
                  </div>
                  <p className="flex items-baseline gap-2 min-w-0 mt-2.5 mb-3.5 truncate text-[18px] font-medium leading-6 tracking-[-0.01em] text-foreground">
                    <i className={cn(SKEL_CLASS, "w-24 h-3 my-1.5")} />
                  </p>
                  <p className="block m-0 mb-1.5 text-[11.5px] leading-4 text-muted-foreground">
                    Where it came from
                  </p>
                  <ol className={TRAIL_LIST_CLASS} aria-hidden="true">
                    <li>
                      <i className={cn(SKEL_CLASS, "size-5 m-0")} />
                      <i className={cn(SKEL_CLASS, "w-[84%] h-2.5 m-0 rounded-[5px]")} />
                    </li>
                    <li>
                      <i className={cn(SKEL_CLASS, "size-5 m-0")} />
                      <i
                        className={cn(SKEL_CLASS, "h-2.5 m-0 rounded-[5px]")}
                        style={{
                          width: "62%",
                        }}
                      />
                    </li>
                  </ol>
                  <div className="grid grid-cols-2 gap-1.5 mt-3" aria-hidden="true">
                    <i className={cn(SKEL_CLASS, "w-auto h-7 m-0 rounded-[7px]")} />
                    <i className={cn(SKEL_CLASS, "w-auto h-7 m-0 rounded-[7px]")} />
                  </div>
                </div>
              ) : (
                <div key={k} className={FIELD_ENTER_CLASS}>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <code
                      className="min-w-0 truncate px-1.5 py-0 rounded-[5px] bg-muted font-mono text-[11px] leading-5 text-foreground"
                      dir="ltr"
                    >
                      {field.label}
                    </code>
                    <span className="flex-1 font-mono text-[10.5px] text-muted-foreground">
                      {field.type}
                    </span>
                    <span className={badgeVariants({ kind: badgeKind })} data-kind={badgeKind}>
                      {status}
                    </span>
                  </div>
                  <p
                    className="flex items-baseline gap-2 min-w-0 mt-2.5 mb-3.5 truncate text-[18px] font-medium leading-6 tracking-[-0.01em] text-foreground"
                    dir="auto"
                  >
                    {kind === "missing" ? (
                      <span className="font-normal text-muted-foreground">Empty</span>
                    ) : flag ? (
                      <>
                        <s className="font-normal text-muted-foreground decoration-destructive/70">
                          {field.value ?? field.quote}
                        </s>
                        {flag.fixed && <span>{flag.fixed}</span>}
                      </>
                    ) : (
                      (field.value ?? field.quote)
                    )}
                  </p>
                  {open && kind !== "missing" && !flag ? (
                    <form
                      key="form"
                      data-slot="extraction-review-form"
                      className={SWAP_ENTER_CLASS}
                      onSubmit={(e) => {
                        e.preventDefault();
                        save();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setOpen(false);
                      }}
                    >
                      <label
                        className="block mb-1.5 text-[11.5px] leading-4 text-muted-foreground"
                        htmlFor={`${uid}-right`}
                      >
                        Right value
                      </label>
                      <BaseInput
                        ref={inputRef}
                        id={`${uid}-right`}
                        data-slot="extraction-review-input"
                        className="w-full h-8 [@media(pointer:coarse)]:min-h-10 mb-2.5 px-2.5 py-0 border-0 rounded-[7px] bg-card [font-family:inherit] text-[13px] text-foreground shadow-[inset_0_0_0_1px_var(--border)] outline-none transition-shadow duration-150 motion-reduce:transition-none placeholder:text-muted-foreground/60 placeholder:line-through focus:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_40%,transparent)] forced-colors:border forced-colors:border-[CanvasText]"
                        value={right}
                        placeholder={text(field.value ?? field.quote)}
                        autoComplete="off"
                        dir="auto"
                        onChange={(e) => setRight(e.target.value)}
                      />
                      <span
                        className="block mb-1.5 text-[11.5px] leading-4 text-muted-foreground"
                        id={`${uid}-why`}
                      >
                        What went wrong
                      </span>
                      <div
                        className="flex flex-wrap gap-1"
                        role="radiogroup"
                        aria-labelledby={`${uid}-why`}
                      >
                        {reasons.map((r) => (
                          <label key={r.label} className="relative cursor-pointer">
                            <input
                              type="radio"
                              name={`${uid}-why`}
                              value={r.label}
                              checked={reason === r.label}
                              onChange={() => setReason(r.label)}
                              className="peer absolute inset-0 m-0 opacity-0 cursor-pointer"
                            />
                            <span className="block px-2 rounded-sm bg-muted text-muted-foreground text-[12px] leading-[26px] [@media(pointer:coarse)]:leading-8 transition-[background-color,color,box-shadow] duration-150 motion-reduce:transition-none peer-checked:bg-card peer-checked:text-foreground peer-checked:shadow-xs peer-checked:ring-1 peer-checked:ring-foreground/35 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring forced-colors:border forced-colors:border-[CanvasText]">
                              {r.label}
                            </span>
                          </label>
                        ))}
                      </div>
                      <p className="grid grid-cols-[16px_minmax(0,1fr)] gap-2 mt-3 mb-0 px-2.5 py-2 rounded-md bg-muted/60 ring-1 ring-inset ring-border/75 text-[12px] leading-[17px] text-muted-foreground">
                        <Mark id={model.id} className="mt-px" />
                        <span dir="auto">
                          {(reasons.find((r) => r.label === reason) ?? reasons[0])?.lesson(
                            field.label,
                            source,
                          )}
                        </span>
                      </p>
                      <div className="flex justify-end gap-1.5 mt-3">
                        <ControlButton
                          type="button"
                          className={actionBtnVariants({ tone: "secondary" })}
                          onClick={() => setOpen(false)}
                        >
                          Cancel
                        </ControlButton>
                        <ControlButton
                          type="submit"
                          className={actionBtnVariants({ tone: "primary" })}
                          data-primary=""
                        >
                          Save as failure case
                        </ControlButton>
                      </div>
                    </form>
                  ) : (
                    <div key="trail" className={SWAP_ENTER_CLASS}>
                      <p className="block m-0 mb-1.5 text-[11.5px] leading-4 text-muted-foreground">
                        Where it came from
                      </p>
                      {kind === "missing" ? (
                        <p className="m-0 text-[12px] leading-[18px] text-muted-foreground">
                          Not in the input and not looked up – left empty instead of guessed.
                        </p>
                      ) : (
                        <ol className={TRAIL_LIST_CLASS}>
                          {kind === "input" ? (
                            <>
                              <li>
                                <span className={DOT_CLASS}>{doc.source?.logo ?? <DocIcon />}</span>
                                <span
                                  className="min-w-0 truncate text-[12px] leading-[18px] text-muted-foreground"
                                  dir="auto"
                                >
                                  <b className="font-medium text-foreground">
                                    {doc.source?.name ?? "Input"}
                                  </b>{" "}
                                  · {doc.title}
                                </span>
                              </li>
                              <li>
                                <span
                                  className={cn(
                                    DOT_CLASS,
                                    "font-serif text-[15px] leading-none pt-[5px]",
                                  )}
                                  aria-hidden="true"
                                >
                                  “
                                </span>
                                <q
                                  className="min-w-0 text-[12px] leading-[18px] text-foreground [quotes:none]"
                                  dir="auto"
                                >
                                  {field.quote}
                                </q>
                              </li>
                            </>
                          ) : (
                            <>
                              <li>
                                <span className={DOT_CLASS}>
                                  <Mark id={model.id} className="scale-75" />
                                </span>
                                <span className="min-w-0 truncate text-[12px] leading-[18px] text-muted-foreground">
                                  <b className="font-medium text-foreground">{model.name}</b> looked
                                  it up
                                </span>
                              </li>
                              {field.from?.call && (
                                <li>
                                  <span className={DOT_CLASS}>
                                    <CodeIcon />
                                  </span>
                                  <code
                                    className="min-w-0 truncate font-mono text-[11px] leading-[18px] text-foreground"
                                    dir="ltr"
                                    title={field.from.call}
                                  >
                                    {field.from.call}
                                  </code>
                                </li>
                              )}
                              <li>
                                <span className={DOT_CLASS}>
                                  {field.from?.logo ?? <LookupIcon />}
                                </span>
                                <span
                                  className="min-w-0 truncate text-[12px] leading-[18px] text-muted-foreground"
                                  dir="auto"
                                >
                                  <b className="font-medium text-foreground">
                                    {field.from?.source}
                                  </b>{" "}
                                  returned {field.from?.record ?? text(field.value)}
                                </span>
                              </li>
                            </>
                          )}
                        </ol>
                      )}
                      {kind !== "missing" &&
                        (flag ? (
                          <p className="flex items-center justify-center gap-1.5 h-7 mt-3 mb-0 rounded-[7px] bg-destructive-soft text-[12px] font-medium text-destructive">
                            <FlagIcon /> Saved as a failure case
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 gap-1.5 mt-3">
                            {ok[k] ? (
                              <p
                                className="flex items-center justify-center gap-1.5 h-7 m-0 rounded-[7px] bg-success-soft text-[12px] font-medium text-success"
                                data-ok=""
                              >
                                <CheckIcon /> Checked by you
                              </p>
                            ) : (
                              <ControlButton
                                type="button"
                                className={actionBtnVariants({ tone: "secondary" })}
                                onClick={() => {
                                  setTouched(true);
                                  setOk((m) => ({
                                    ...m,
                                    [k]: true,
                                  }));
                                }}
                              >
                                <CheckIcon /> Looks right
                              </ControlButton>
                            )}
                            <ControlButton
                              ref={markRef}
                              type="button"
                              className={actionBtnVariants({ tone: "secondary" })}
                              aria-expanded={false}
                              onClick={() => {
                                setTouched(true);
                                // Words read from the input are most likely misread; a lookup most likely hit the wrong record
                                setReason(
                                  (kind === "input"
                                    ? reasons.find((r) => r.label === "Misread")
                                    : undefined
                                  )?.label ??
                                    reasons[0]?.label ??
                                    "",
                                );
                                setOpen(true);
                              }}
                            >
                              <FlagIcon /> Mark as wrong
                            </ControlButton>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        <div
          data-slot="extraction-review-cases"
          className="col-span-full justify-self-center relative grid gap-2.5 w-full max-w-[720px] min-w-0 p-3 rounded-[12px] bg-card shadow-xs ring-1 ring-border/75 forced-colors:border forced-colors:border-[CanvasText]"
        >
          <div className="flex items-center gap-2 min-w-0 px-0.5">
            <span className="grid flex-1 min-w-0 leading-[17px]">
              <b className="truncate font-medium text-foreground">Failure cases</b>
              <span className="truncate text-[12px] text-muted-foreground">
                {model.name} reads these before every lookup
              </span>
            </span>
            <span className="flex-none min-w-5 px-1.5 rounded-[5px] bg-muted text-[11px] font-medium leading-[18px] text-center text-muted-foreground">
              {cases.length}
            </span>
          </div>
          {cases.length === 0 ? (
            <p className="m-0 px-1 py-3.5 text-[12px] text-center text-muted-foreground">
              None yet – a value marked wrong lands here
            </p>
          ) : (
            <ul
              ref={listRef}
              data-slot="extraction-review-case-list"
              className="grid gap-0 max-h-[176px] m-0 p-0.5 list-none overflow-y-auto overscroll-contain [scrollbar-width:thin] rounded-md bg-muted/60 ring-1 ring-inset ring-border/75 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              tabIndex={0}
              aria-label="Failure cases"
            >
              {cases.map((c) => {
                const isFresh = c.id === fresh;
                return (
                  <li
                    key={c.id}
                    data-slot="extraction-review-case"
                    className={cn(
                      "grid grid-cols-[20px_minmax(0,1fr)] items-center gap-2 h-7 px-2 rounded-sm",
                      isFresh &&
                        "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2 motion-safe:blur-in-2 motion-safe:animation-duration-[520ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
                    )}
                    data-fresh={isFresh ? "" : undefined}
                    title={c.lesson}
                  >
                    <span className={DOT_CLASS}>{c.logo ?? <LookupIcon />}</span>
                    <span className="grid gap-0.5 min-w-0">
                      <span className="flex items-center gap-[5px] min-w-0 overflow-hidden text-[12px] leading-[18px] whitespace-nowrap">
                        <code
                          className="flex-[0_1_auto] max-w-[45%] min-w-[2ch] truncate font-mono text-[11px] text-foreground"
                          dir="ltr"
                        >
                          {c.field}
                        </code>
                        <s
                          className="flex-[0_3_auto] min-w-[2.5em] truncate text-muted-foreground decoration-destructive/70"
                          dir="auto"
                        >
                          {c.wrong}
                        </s>
                        {c.right && (
                          <>
                            <ArrowIcon />
                            <b
                              className="flex-[0_1_auto] max-w-[45%] min-w-[3em] truncate font-medium text-foreground"
                              dir="auto"
                            >
                              {c.right}
                            </b>
                          </>
                        )}
                        <span
                          className={cn(
                            "flex-none ml-auto pl-1.5 text-[11px] whitespace-nowrap",
                            isFresh ? "text-info font-medium" : "text-muted-foreground",
                          )}
                          title={c.avoided ? `Avoided ${c.avoided}×` : undefined}
                        >
                          {c.avoided ? (
                            <>
                              <span className="@max-[480px]/exr:hidden">Avoided </span>
                              {c.avoided}×
                            </>
                          ) : (
                            "New"
                          )}
                        </span>
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export default ExtractionReview;
