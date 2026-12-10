"use client";

import {
  memo,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type CitedSegment = {
  text: string;
  cite?: string[];
  paragraph?: boolean;
};

export type CitedSource = {
  id: string;
  title: string;
  url?: string;
  site: string;
  date?: string;
  quote?: string;
  highlight?: string[];
  icon?: ReactNode;
};

export type CitedAnswerProps = {
  segments: CitedSegment[];
  sources: CitedSource[];
  pagesRead?: number;
  defaultOpen?: string;
  onOpenSource?: (source: CitedSource) => void;
  onPreviewChange?: (id: string | null) => void;
  action?: { label: string; onClick: () => void };
  className?: string;
};

const TONES = ["blue", "violet", "green", "amber", "gray"] as const;
type GlyphTone = (typeof TONES)[number];

const TONE_CLASS: Record<GlyphTone, string> = {
  blue: "bg-info-soft text-info",
  violet: "bg-[color-mix(in_srgb,var(--ui-violet)_14%,transparent)] text-[var(--ui-violet)]",
  green: "bg-success-soft text-success",
  amber: "bg-warning-soft text-warning",
  gray: "bg-muted text-muted-foreground",
};

const tone = (name: string): GlyphTone =>
  TONES[[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) % TONES.length];

const domain = (url?: string) => {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

const fmt = new Intl.NumberFormat("en");

const letter = (...names: string[]) => {
  for (const n of names) {
    const m = n.match(/[\p{L}\p{N}]/u);
    if (m) return m[0].toUpperCase();
  }
  return "";
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const STOP = new Set([
  "about",
  "after",
  "again",
  "their",
  "there",
  "these",
  "those",
  "which",
  "while",
  "would",
  "could",
  "should",
  "every",
  "other",
  "being",
  "still",
  "where",
  "until",
  "since",
  "under",
  "first",
  "people",
  "thing",
  "things",
]);

function marked(quote: string, phrases: string[] | undefined, answer: string) {
  let pattern: RegExp | null = null;
  if (phrases?.length) {
    const list = phrases.filter((p) => p.trim()).map(escape);
    if (list.length) pattern = new RegExp(`(${list.join("|")})`, "gi");
  } else {
    const words = [
      ...new Set(
        (answer.toLowerCase().match(/[a-z0-9%]+/g) ?? []).filter(
          (w) => (w.length >= 5 || /\d/.test(w)) && !STOP.has(w),
        ),
      ),
    ];
    if (words.length) pattern = new RegExp(`\\b(${words.map(escape).join("|")})\\b`, "gi");
  }
  if (!pattern) return quote;
  return quote.split(pattern).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}

function Swap({ id, tone: t, children }: { id: string; tone?: string; children: ReactNode }) {
  type Line = { id: string; tone?: string; node: ReactNode };
  const last = useRef<Line>({ id, tone: t, node: children });
  const [shownId, setShownId] = useState(id);
  const [out, setOut] = useState<Line | null>(null);
  if (shownId !== id) {
    setShownId(id);
    setOut(last.current);
  }
  last.current = { id, tone: t, node: children };
  useEffect(() => {
    if (!out) return;
    const timer = window.setTimeout(() => setOut(null), 260);
    return () => window.clearTimeout(timer);
  }, [out]);
  return (
    <span data-slot="cited-answer-swap" className="grid min-w-0">
      {out && (
        <span
          key={`out-${out.id}`}
          data-out=""
          data-tone={out.tone}
          aria-hidden="true"
          className={cn(
            "col-start-1 row-start-1 min-w-0 truncate motion-safe:animate-out motion-safe:fade-out-0 motion-safe:blur-out-2 motion-safe:duration-[220ms] motion-safe:ease-in-out motion-safe:fill-mode-both",
            out.tone === "ok" && "text-success",
          )}
        >
          {out.node}
        </span>
      )}
      <span
        key={id}
        data-tone={t}
        className={cn(
          "col-start-1 row-start-1 min-w-0 truncate motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-2 motion-safe:duration-[320ms] motion-safe:ease-out motion-safe:fill-mode-both",
          t === "ok" && "text-success",
        )}
      >
        {children}
      </span>
    </span>
  );
}

const Icon = ({ d, className }: { d: string; className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    aria-hidden="true"
    className={cn(
      "block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1]",
      className,
    )}
  >
    <path d={d} />
  </svg>
);

const icons = {
  close: "M4.75 4.75l6.5 6.5m0-6.5-6.5 6.5",
  out: "M6.5 4.5h5v5M11.25 4.75 4.5 11.5",
  copy: "M6.75 5.5h5c.69 0 1.25.56 1.25 1.25v5c0 .69-.56 1.25-1.25 1.25h-5c-.69 0-1.25-.56-1.25-1.25v-5c0-.69.56-1.25 1.25-1.25ZM10.5 3.5A1.25 1.25 0 0 0 9.25 3h-5C3.56 3 3 3.56 3 4.25v5c0 .54.34 1 .82 1.17",
  done: "M3.75 8.4 6.6 11.2 12.25 5",
  arrow: "M3.5 8h9M8.75 4.25 12.5 8l-3.75 3.75",
};

function SourceGlyph({ source, className }: { source: CitedSource; className?: string }) {
  const [failed, setFailed] = useState(false);
  const t = tone(source.site);
  return (
    <span
      data-slot="cited-answer-glyph"
      data-tone={t}
      aria-hidden="true"
      onErrorCapture={() => setFailed(true)}
      className={cn(
        "grid size-4 flex-none place-items-center overflow-hidden rounded-[4px] text-[9.5px] leading-none font-medium [&>img]:size-full [&>img]:object-cover [&>svg]:size-full [&>svg]:object-cover forced-colors:border forced-colors:border-[CanvasText]",
        TONE_CLASS[t],
        className,
      )}
    >
      {source.icon && !failed ? source.icon : letter(source.site, source.title)}
    </span>
  );
}

type Mark = { id: string; n: number; label: string };
type SegmentApi = { setHot: (hot: Hot) => void; toggle: (id: string) => void };

const Segment = memo(function Segment({
  seg,
  index,
  marks,
  state,
  lit,
  hasHot,
  openHere,
  previewId,
  api,
}: {
  seg: CitedSegment;
  index: number;
  marks: Mark[];
  state?: "hl" | "dim";
  lit?: string;
  hasHot: boolean;
  openHere: string | null;
  previewId: string;
  api: { current: SegmentApi };
}) {
  const [, lead, body, trail] = seg.text.match(/^(\s*)([\s\S]*?)(\s*)$/) ?? ["", "", seg.text, ""];
  const word = marks.length ? Math.max(0, body.search(/\S+$/)) : body.length;
  const cut = body.length - word > 24 ? body.length : word;

  const marker = (m: Mark) => {
    const isLit = lit === m.id;
    const isOpen = openHere === m.id;
    const dimmed = hasHot && !isLit && !isOpen;
    return (
      <button
        key={m.id}
        type="button"
        data-slot="cited-answer-marker"
        data-source={m.id}
        data-lit={isLit ? "" : undefined}
        aria-expanded={isOpen}
        aria-controls={previewId}
        aria-label={`Source ${m.n}: ${m.label}`}
        onPointerEnter={(e) =>
          e.pointerType === "mouse" && api.current.setHot({ source: m.id, segment: index })
        }
        onPointerLeave={(e) => e.pointerType === "mouse" && api.current.setHot(null)}
        onFocus={() => api.current.setHot({ source: m.id, segment: index })}
        onBlur={() => api.current.setHot(null)}
        onClick={() => api.current.toggle(m.id)}
        className={cn(
          "relative ms-[3px] inline-grid h-4 min-w-4 cursor-pointer place-items-center rounded-[4px] border-0 bg-muted px-1 align-[1px] font-sans text-[10px] leading-4 font-medium tabular-nums text-muted-foreground ring-1 ring-inset ring-border/70 transition-[background-color,color,opacity] duration-150 hover:bg-muted-foreground/15 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [&+[data-slot=cited-answer-marker]]:ms-0.5 after:absolute after:-inset-x-0.5 after:-inset-y-1 after:content-[''] [@media(pointer:coarse)]:after:-inset-x-[5px] [@media(pointer:coarse)]:after:-inset-y-2 forced-colors:border forced-colors:border-[ButtonText]",
          (isLit || isOpen) && "bg-muted-foreground/15 text-foreground",
          dimmed && "opacity-50",
        )}
      >
        {fmt.format(m.n)}
      </button>
    );
  };

  return (
    <span>
      {lead}
      <span
        data-slot="cited-answer-segment"
        data-hl={state === "hl" ? "" : undefined}
        data-dim={state === "dim" ? "" : undefined}
        className={cn(
          "-mx-0.5 rounded-[4px] px-0.5 py-0.5 box-decoration-clone transition-colors duration-200 motion-reduce:transition-none",
          state === "hl" &&
            "bg-info/10 text-foreground dark:bg-info/15 forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]",
          state === "dim" && "text-muted-foreground/45",
        )}
      >
        {body.slice(0, cut)}
        <span className="whitespace-nowrap">
          {body.slice(cut)}
          {marks.slice(0, 1).map(marker)}
        </span>
        {marks.slice(1).map(marker)}
      </span>
      {trail}
    </span>
  );
});

type Hot = { source: string; segment?: number } | null;

const CHIP_GAP = 4;

const CHIP_BASE_CLASS =
  "inline-flex h-7 min-w-0 max-w-full cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent ps-1.5 pe-2 font-sans text-xs leading-4 font-medium whitespace-nowrap text-muted-foreground ring-1 ring-inset ring-border/70 transition-[background-color,color,opacity] duration-150 hover:bg-muted/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[ButtonText]";

const MORE_BASE_CLASS =
  "inline-grid h-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent px-2 font-sans text-xs leading-4 font-medium tabular-nums text-muted-foreground ring-1 ring-inset ring-border/70 transition-[background-color,color] duration-150 hover:bg-muted/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[ButtonText]";

export function CitedAnswer({
  segments,
  sources,
  pagesRead,
  defaultOpen,
  onOpenSource,
  onPreviewChange,
  action,
  className,
}: CitedAnswerProps) {
  const uid = useId();
  const [hot, setHot] = useState<Hot>(null);
  const [open, setOpen] = useState<string | null>(
    defaultOpen && sources.some((s) => s.id === defaultOpen) ? defaultOpen : null,
  );
  const lastOpen = useRef<string | null>(open);
  if (open) lastOpen.current = open;
  const [copied, setCopied] = useState<{ id: number; source: string } | null>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(sources.length);
  const [allChips, setAllChips] = useState(false);

  const at = useMemo(() => new Map(sources.map((s, i) => [s.id, i])), [sources]);
  const number = (id: string) => (at.get(id) ?? -1) + 1;
  const byId = (id: string | null | undefined) =>
    id != null && at.has(id) ? sources[at.get(id)!] : null;
  const known = (id: string) => at.has(id);

  const marksOf = useMemo(
    () =>
      segments.map((seg) =>
        [...new Set(seg.cite ?? [])]
          .filter((id) => at.has(id))
          .map((id) => {
            const s = sources[at.get(id)!];
            return { id, n: at.get(id)! + 1, label: `${s.site} – ${s.title}` };
          }),
      ),
    [segments, sources, at],
  );

  useLayoutEffect(() => {
    const row = chipsRef.current;
    const ruler = measureRef.current;
    if (!row || !ruler) return;
    const measure = () => {
      const widths = [...ruler.querySelectorAll<HTMLElement>("[data-chip]")].map(
        (el) => el.offsetWidth,
      );
      const more = ruler.querySelector<HTMLElement>("[data-more]")?.offsetWidth ?? 36;
      const width = row.clientWidth;
      const total = widths.reduce((a, w) => a + w, 0) + CHIP_GAP * Math.max(0, widths.length - 1);
      if (total <= width + 0.5) return setFit(widths.length);
      let used = 0;
      let k = 0;
      for (; k < widths.length; k++) {
        const next = used + (k ? CHIP_GAP : 0) + widths[k];
        if (next + CHIP_GAP + more > width) break;
        used = next;
      }
      setFit(Math.max(1, k));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(row);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => ro.disconnect();
  }, [sources]);

  const visible = allChips ? sources.length : Math.min(fit, sources.length);
  const hidden = sources.length - visible;

  const paragraphs: { seg: CitedSegment; index: number }[][] = [];
  segments.forEach((seg, index) => {
    if (seg.paragraph || paragraphs.length === 0) paragraphs.push([]);
    paragraphs[paragraphs.length - 1].push({ seg, index });
  });
  const sentences = segments.filter((s) => s.text.trim()).length;
  const cited = segments.filter((s) => s.text.trim() && s.cite?.some(known)).length;
  const citing = (id: string) => segments.filter((s) => s.cite?.includes(id));

  const toggle = (id: string) => {
    const next = open === id ? null : id;
    setOpen(next);
    onPreviewChange?.(next);
  };
  const api = useRef<SegmentApi>({ setHot, toggle });
  api.current = { setHot, toggle };
  const close = () => {
    if (!open) return;
    const was = open;
    setOpen(null);
    onPreviewChange?.(null);
    chipsRef.current
      ?.querySelector<HTMLElement>(`[data-source="${CSS.escape(was)}"]`)
      ?.focus({ preventScroll: true });
  };

  const copyQuote = (s: CitedSource) => {
    const text = `“${s.quote ?? s.title}” – ${s.title}, ${s.site}${s.url ? ` (${s.url})` : ""}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied({ id: Date.now(), source: s.id });
  };
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      close();
    }
  };

  const onChipKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const items = [
      ...(chipsRef.current?.querySelectorAll<HTMLElement>(
        '[data-slot="cited-answer-chip"], [data-slot="cited-answer-more"]',
      ) ?? []),
    ];
    const i = items.indexOf(e.currentTarget);
    const last = items.length - 1;
    const to =
      e.key === "ArrowRight"
        ? Math.min(last, i + 1)
        : e.key === "ArrowLeft"
          ? Math.max(0, i - 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (to === null || i < 0) return;
    e.preventDefault();
    items[to]?.focus();
  };

  const focusSource = hot?.source ?? null;
  const segState = (seg: CitedSegment, index: number): "hl" | "dim" | undefined => {
    if (hot) {
      if (hot.segment !== undefined) return hot.segment === index ? "hl" : undefined;
      return seg.cite?.includes(hot.source) ? "hl" : "dim";
    }
    if (open && seg.cite?.includes(open)) return "hl";
    return undefined;
  };

  const hotSource = byId(focusSource);
  const openSource = byId(open);
  const dotClass = "text-muted-foreground/50";
  let caption: ReactNode = (
    <>
      <b>{fmt.format(cited)}</b> of {fmt.format(sentences)}{" "}
      {sentences === 1 ? "sentence" : "sentences"} backed by a source
    </>
  );
  let captionKey = "rest";
  let captionTone: string | undefined;
  if (copied) {
    caption = "Quote copied";
    captionKey = `copied-${copied.id}`;
    captionTone = "ok";
  } else if (hotSource && hot?.segment !== undefined) {
    caption = (
      <>
        <b>{hotSource.site}</b> <span className={dotClass}>·</span> {hotSource.title}
      </>
    );
    captionKey = `mark-${hot.segment}-${hotSource.id}`;
  } else if (hotSource) {
    const n = citing(hotSource.id).length;
    caption = n ? (
      <>
        <b>{hotSource.site}</b> <span className={dotClass}>·</span> cited in {fmt.format(n)}{" "}
        {n === 1 ? "sentence" : "sentences"}
      </>
    ) : (
      <>
        <b>{hotSource.site}</b> <span className={dotClass}>·</span> read, not cited
      </>
    );
    captionKey = `src-${hotSource.id}`;
  } else if (openSource) {
    caption = (
      <>
        Quote from <b>{openSource.site}</b>
      </>
    );
    captionKey = `open-${openSource.id}`;
  }

  const shown = byId(open ?? lastOpen.current);
  const previewId = `${uid}-preview`;
  const meta = [
    `${fmt.format(sources.length)} ${sources.length === 1 ? "source" : "sources"}`,
    Number.isFinite(pagesRead)
      ? `${fmt.format(pagesRead!)} ${pagesRead === 1 ? "page" : "pages"} read`
      : null,
  ].filter(Boolean) as string[];
  const hasHot = Boolean(hot);
  const chipItemCount = visible + (hidden > 0 ? 1 : 0);

  return (
    <div
      data-slot="cited-answer"
      role="group"
      aria-label="Answer with sources"
      data-hot={hot ? (hot.segment !== undefined ? "mark" : "source") : undefined}
      onKeyDown={onKeyDown}
      className={cn(
        "@container relative box-border w-full max-w-[460px] min-w-0 rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased shadow-xs [&_b]:font-medium [&_b]:text-foreground",
        className,
      )}
    >
      <div
        data-slot="cited-answer-body"
        className="px-5 pt-4 pb-4 @max-[400px]:px-4 @max-[400px]:pt-3.5"
      >
        <div data-slot="cited-answer-head" className="flex h-4 items-center gap-2">
          <span
            aria-hidden="true"
            className="flex flex-none [&>[data-slot=cited-answer-glyph]]:ring-[1.5px] [&>[data-slot=cited-answer-glyph]]:ring-card [&>[data-slot=cited-answer-glyph]+[data-slot=cited-answer-glyph]]:-ms-1"
          >
            {sources.slice(0, 3).map((s) => (
              <SourceGlyph key={s.id} source={s} />
            ))}
          </span>
          <span
            data-slot="cited-answer-meta"
            className="min-w-0 truncate text-xs leading-4 tabular-nums text-muted-foreground"
          >
            {meta.map((m, i) => (
              <span key={m}>
                {i > 0 && <span className={dotClass}> · </span>}
                {m}
              </span>
            ))}
          </span>
        </div>

        <div
          data-slot="cited-answer-text"
          onPointerLeave={() => setHot(null)}
          className="mt-3 text-foreground"
        >
          {paragraphs.map((para, p) => (
            <p
              key={p}
              dir="auto"
              className="m-0 wrap-anywhere whitespace-pre-line text-start text-[13px] leading-[22px] not-first:mt-2.5"
            >
              {para.map(({ seg, index }) => {
                const marks = marksOf[index];
                const lit =
                  hot &&
                  (hot.segment === index ||
                    (hot.segment === undefined && marks.some((m) => m.id === hot.source)))
                    ? hot.source
                    : undefined;
                return (
                  <Segment
                    key={index}
                    seg={seg}
                    index={index}
                    marks={marks}
                    state={segState(seg, index)}
                    lit={lit}
                    hasHot={hasHot}
                    openHere={open && marks.some((m) => m.id === open) ? open : null}
                    previewId={previewId}
                    api={api}
                  />
                );
              })}
            </p>
          ))}
        </div>

        <div
          data-slot="cited-answer-chips"
          data-all={allChips ? "" : undefined}
          ref={chipsRef}
          role="list"
          aria-label="Sources"
          onPointerLeave={() => setHot(null)}
          className="mt-4 flex min-w-0 gap-1 data-[all]:flex-wrap"
        >
          {sources.slice(0, visible).map((s, i) => {
            const lit = focusSource === s.id;
            const expanded = open === s.id;
            const dimmed = Boolean(focusSource && !lit && !expanded);
            const canShrink =
              (visible === 1 && hidden === 0) || (!allChips && i === 0 && chipItemCount === 2);
            return (
              <span
                role="listitem"
                key={s.id}
                className={cn(
                  "flex min-w-0 max-w-full",
                  canShrink ? "flex-[0_1_auto]" : "flex-none",
                )}
              >
                <button
                  type="button"
                  data-slot="cited-answer-chip"
                  data-source={s.id}
                  data-lit={lit ? "" : undefined}
                  data-dim={focusSource && !lit ? "" : undefined}
                  aria-expanded={expanded}
                  aria-controls={previewId}
                  aria-description={`Source ${i + 1}: ${s.site} – ${s.title}`}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setHot({ source: s.id })}
                  onFocus={() => setHot({ source: s.id })}
                  onBlur={() => setHot(null)}
                  onKeyDown={onChipKey}
                  onClick={() => toggle(s.id)}
                  className={cn(
                    CHIP_BASE_CLASS,
                    lit && "bg-muted/50 text-foreground",
                    expanded && "bg-muted text-foreground",
                    dimmed && "opacity-50",
                  )}
                >
                  <SourceGlyph source={s} />
                  <span className="min-w-0 truncate" dir="auto" title={s.site}>
                    {s.site}
                  </span>
                  <span className="-ms-px flex-none text-[11px] font-normal tabular-nums text-muted-foreground/50">
                    {fmt.format(i + 1)}
                  </span>
                </button>
              </span>
            );
          })}
          {hidden > 0 && (
            <span role="listitem" className="flex min-w-0 max-w-full flex-none">
              <button
                type="button"
                data-slot="cited-answer-more"
                aria-label={`Show ${hidden} more ${hidden === 1 ? "source" : "sources"}`}
                onKeyDown={onChipKey}
                onClick={() => setAllChips(true)}
                className={MORE_BASE_CLASS}
              >
                +{hidden}
              </button>
            </span>
          )}
        </div>

        <div
          ref={measureRef}
          aria-hidden="true"
          className="pointer-events-none invisible absolute top-0 left-0 flex h-0 gap-1 overflow-hidden [&>*]:flex-none"
        >
          {sources.map((s, i) => (
            <span key={s.id} data-chip="" className={CHIP_BASE_CLASS}>
              <SourceGlyph source={s} />
              <span className="min-w-0 truncate">{s.site}</span>
              <span className="-ms-px flex-none text-[11px] font-normal tabular-nums text-muted-foreground/50">
                {i + 1}
              </span>
            </span>
          ))}
          <span data-more="" className={MORE_BASE_CLASS}>
            +{sources.length}
          </span>
        </div>

        <div
          id={previewId}
          data-slot="cited-answer-fold"
          data-open={open ? "" : undefined}
          inert={!open}
          role="region"
          aria-label={shown ? `Source ${number(shown.id)}: ${shown.site}` : "Source"}
          className="grid grid-rows-[0fr] opacity-0 [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease] data-[open]:grid-rows-[1fr] data-[open]:opacity-100 data-[open]:[transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms_ease_80ms] motion-reduce:transition-none"
        >
          <div className="-mx-1 -mb-1 min-h-0 overflow-hidden px-1 pb-1">
            {shown && (
              <div
                key={shown.id}
                data-slot="cited-answer-preview"
                className="mt-3 rounded-md border border-border/70 bg-card px-3 pt-2.5 pb-3 shadow-xs motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-2 motion-safe:duration-[320ms] motion-safe:ease-out motion-safe:fill-mode-both"
              >
                <div className="flex h-6 items-center gap-2">
                  <SourceGlyph source={shown} />
                  <span className="flex min-w-0 flex-1 truncate text-xs leading-4 text-muted-foreground">
                    <span
                      className="min-w-0 truncate text-foreground/80"
                      title={shown.url || shown.site}
                    >
                      {domain(shown.url) || shown.site}
                    </span>
                    {shown.date && (
                      <span className="flex-none whitespace-pre">
                        <span className={dotClass}> · </span>
                        {shown.date}
                      </span>
                    )}
                  </span>
                  <span className="grid h-4 min-w-4 flex-none place-items-center rounded-[4px] bg-muted px-1 text-[10px] leading-4 font-medium tabular-nums text-muted-foreground @max-[360px]:hidden">
                    {fmt.format(number(shown.id))}
                  </span>
                  <button
                    type="button"
                    data-slot="cited-answer-close"
                    aria-label="Close source"
                    onClick={close}
                    className="-me-1.5 grid size-6 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent text-muted-foreground transition-colors duration-150 hover:bg-muted/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:-me-2 [@media(pointer:coarse)]:size-8 [-webkit-tap-highlight-color:transparent]"
                  >
                    <Icon d={icons.close} />
                  </button>
                </div>

                <div
                  dir="auto"
                  title={shown.title}
                  className="mt-1.5 line-clamp-2 wrap-anywhere text-start text-[13px] leading-5 font-medium text-foreground"
                >
                  {shown.title}
                </div>

                {shown.quote && (
                  <blockquote
                    dir="auto"
                    className="mt-2 max-h-[200px] overflow-auto overscroll-contain wrap-anywhere whitespace-pre-line border-s-2 border-border ps-2.5 text-start text-xs leading-5 text-muted-foreground [&_mark]:-mx-px [&_mark]:rounded-[3px] [&_mark]:bg-info/15 [&_mark]:px-px [&_mark]:py-px [&_mark]:text-foreground [&_mark]:box-decoration-clone dark:[&_mark]:bg-info/25 forced-colors:[&_mark]:bg-[Highlight] forced-colors:[&_mark]:text-[HighlightText]"
                  >
                    {marked(
                      shown.quote,
                      shown.highlight,
                      citing(shown.id)
                        .map((s) => s.text)
                        .join(" "),
                    )}
                  </blockquote>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {shown.url ? (
                    <a
                      data-slot="cited-answer-open-source"
                      href={shown.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      onClick={(e) => {
                        if (!onOpenSource) return;
                        e.preventDefault();
                        onOpenSource(shown);
                      }}
                      className="group/main inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm border border-border/70 bg-card ps-2 pe-2.5 text-[13px] leading-5 font-medium whitespace-nowrap text-foreground no-underline shadow-xs transition-[background-color,color] duration-150 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent]"
                    >
                      <Icon
                        d={icons.out}
                        className="text-muted-foreground transition-[color,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/main:translate-x-[1px] group-hover/main:-translate-y-[1px] group-hover/main:text-foreground motion-reduce:transition-none"
                      />
                      Open source
                    </a>
                  ) : (
                    onOpenSource && (
                      <button
                        type="button"
                        data-slot="cited-answer-open-source"
                        onClick={() => onOpenSource(shown)}
                        className="group/main inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm border border-border/70 bg-card ps-2 pe-2.5 font-sans text-[13px] leading-5 font-medium whitespace-nowrap text-foreground shadow-xs transition-[background-color,color] duration-150 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent]"
                      >
                        <Icon
                          d={icons.out}
                          className="text-muted-foreground transition-[color,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/main:translate-x-[1px] group-hover/main:-translate-y-[1px] group-hover/main:text-foreground motion-reduce:transition-none"
                        />
                        Open source
                      </button>
                    )
                  )}
                  {shown.quote && (
                    <button
                      type="button"
                      data-slot="cited-answer-copy"
                      data-done={copied?.source === shown.id ? "" : undefined}
                      aria-label="Copy quote"
                      onClick={() => copyQuote(shown)}
                      className="group/copy inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent ps-2 pe-2.5 font-sans text-[13px] leading-5 font-medium whitespace-nowrap text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted/50 hover:text-foreground data-[done]:text-success focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent]"
                    >
                      <span
                        key={copied?.source === shown.id ? "done" : "idle"}
                        className="grid size-4 place-items-center motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-2 motion-safe:duration-[280ms] motion-safe:ease-out motion-safe:fill-mode-both"
                      >
                        <Icon
                          d={copied?.source === shown.id ? icons.done : icons.copy}
                          className={cn(
                            "text-muted-foreground transition-colors duration-150 group-hover/copy:text-foreground motion-reduce:transition-none",
                            copied?.source === shown.id &&
                              "text-success group-hover/copy:text-success",
                          )}
                        />
                      </span>
                      <span className="@max-[280px]:hidden">
                        {copied?.source === shown.id ? "Copied" : "Copy quote"}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div
        data-slot="cited-answer-foot"
        className={cn(
          "flex h-11 items-center gap-3 border-t border-border/70 ps-5 @max-[400px]:ps-4 [@media(pointer:coarse)]:h-[52px]",
          action ? "pe-2" : "pe-5 @max-[400px]:pe-4",
        )}
      >
        <span
          data-slot="cited-answer-caption"
          aria-live="polite"
          className="min-w-0 flex-1 truncate text-xs leading-4 tabular-nums text-muted-foreground"
        >
          <Swap id={captionKey} tone={captionTone}>
            {caption}
          </Swap>
        </span>
        {action && (
          <button
            type="button"
            data-slot="cited-answer-action"
            title={action.label}
            onClick={action.onClick}
            className="group/act inline-flex h-7 max-w-[60%] min-w-0 flex-[0_1_auto] cursor-pointer items-center gap-1.5 rounded-sm border border-border/70 bg-card ps-2.5 pe-2 font-sans text-[13px] leading-5 font-medium whitespace-nowrap text-foreground shadow-xs transition-colors duration-150 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent]"
          >
            <span className="min-w-0 truncate">{action.label}</span>
            <Icon
              d={icons.arrow}
              className="text-muted-foreground transition-[transform,color] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/act:translate-x-0.5 group-hover/act:text-foreground [&:dir(rtl)]:-scale-x-100 motion-reduce:transition-none"
            />
          </button>
        )}
      </div>
    </div>
  );
}
