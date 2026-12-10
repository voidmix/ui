"use client";

import { useEffect, useId, useRef, useState } from "react";
import { getActiveElement } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type AwayKind = "done" | "needs-you" | "failed";

export type AwayItem = {
  id: string;
  title: string;
  kind: AwayKind;
  detail?: string;
  action?: string | false;
};

export type AwaySummaryLabels = {
  title: string;
  since: (time: string) => string;
  done: (n: number) => string;
  needsYou: (n: number) => string;
  failed: (n: number) => string;
  action: Record<AwayKind, string>;
  showMore: (n: number) => string;
  showLess: string;
  gotIt: string;
  collapsed: (away: string, updates: number) => string;
  empty: string;
};

export type AwaySummaryProps = {
  since: Date | number | string;
  items: AwayItem[];
  onAction?: (id: string, item: AwayItem) => void | Promise<unknown>;
  onDismiss?: () => void;
  defaultCollapsed?: boolean;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  limit?: number;
  timeStyle?: "duration" | "clock";
  now?: Date | number;
  locale?: string;
  labels?: Partial<AwaySummaryLabels>;
  className?: string;
};

const LABELS: AwaySummaryLabels = {
  title: "While you were away",
  since: (t) => `since ${t}`,
  done: (n) => `${n} done`,
  needsYou: (n) => `${n} need${n === 1 ? "s" : ""} you`,
  failed: (n) => `${n} failed`,
  action: { "needs-you": "Decide", done: "Open", failed: "Retry" },
  showMore: (n) => `Show ${n} more`,
  showLess: "Show less",
  gotIt: "Got it",
  collapsed: (away, n) => `You were away ${away} · ${n} update${n === 1 ? "" : "s"}`,
  empty: "Nothing happened while you were away",
};

const RANK: Record<AwayKind, number> = { "needs-you": 0, failed: 1, done: 2 };
const STATE: Record<AwayKind, string> = {
  "needs-you": "needs you",
  failed: "failed",
  done: "done",
};
const DOT_COLOR: Record<AwayKind, string> = {
  "needs-you": "bg-warning",
  failed: "bg-destructive",
  done: "bg-info",
};

const toMs = (v: Date | number | string) => {
  const t = v instanceof Date ? v.getTime() : typeof v === "number" ? v : new Date(v).getTime();
  return Number.isFinite(t) ? t : Date.now();
};

const duration = (ms: number) => {
  const m = Math.max(0, Math.floor(ms / 60_000));
  if (m < 1) return "a moment";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
  return h % 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${Math.floor(h / 24)}d`;
};

function Mark({ kind, pop }: { kind: AwayKind; pop: boolean }) {
  if (kind === "done")
    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 14 14"
        aria-hidden="true"
        className="block flex-none"
      >
        <circle cx="7" cy="7" r="6" className="fill-info" />
        <path
          d="M4.3 7.2 6.1 9 9.7 5.2"
          fill="none"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          className={cn(
            "stroke-info-foreground",
            pop &&
              "[stroke-dasharray:1] motion-safe:animate-[stroke-draw_360ms_ease-out_120ms_both] motion-reduce:[stroke-dashoffset:0]",
          )}
        />
      </svg>
    );
  if (kind === "failed")
    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 14 14"
        aria-hidden="true"
        className="block flex-none"
      >
        <circle cx="7" cy="7" r="6" className="fill-destructive" />
        <path
          d="M7 4v3.4"
          strokeWidth="1.5"
          strokeLinecap="round"
          className="stroke-destructive-foreground"
        />
        <circle cx="7" cy="9.8" r="0.85" className="fill-destructive-foreground" />
      </svg>
    );
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="block flex-none">
      <circle
        cx="7"
        cy="7"
        r="5.25"
        className="origin-[7px_7px] fill-warning opacity-0 motion-safe:animate-ping motion-safe:opacity-35 motion-safe:[animation-duration:2400ms]"
      />
      <circle cx="7" cy="7" r="5.25" fill="none" strokeWidth="1.5" className="stroke-warning" />
      <circle cx="7" cy="7" r="2.25" className="fill-warning" />
    </svg>
  );
}

const Chevron = ({ up }: { up?: boolean }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn(
      "block flex-none transition-transform duration-200 motion-reduce:transition-none",
      up && "rotate-180",
    )}
  >
    <path
      d="M18 9.00005C18 9.00005 13.5811 15 12 15C10.4188 15 6 9 6 9"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

const Tick = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M5 14L8.5 17.5L19 6.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

export function AwaySummary({
  since,
  items,
  onAction,
  onDismiss,
  defaultCollapsed = false,
  collapsed: controlled,
  onCollapsedChange,
  limit = 5,
  timeStyle = "duration",
  now: givenNow,
  locale,
  labels: given,
  className,
}: AwaySummaryProps) {
  const L = { ...LABELS, ...given, action: { ...LABELS.action, ...given?.action } };
  const uid = useId();
  const cardId = `${uid}-card`;

  const [own, setOwn] = useState(defaultCollapsed);
  const collapsed = controlled ?? own;

  const [settled, setSettled] = useState(true);
  const lastCollapsed = useRef(collapsed);
  if (lastCollapsed.current !== collapsed) {
    lastCollapsed.current = collapsed;
    if (settled) setSettled(false);
  }
  useEffect(() => {
    if (settled || !reduced()) return;
    setSettled(true);
  }, [settled]);
  const rootRef = useRef<HTMLElement>(null);
  const setCollapsed = (next: boolean) => {
    if (controlled === undefined) setOwn(next);
    onCollapsedChange?.(next);
    if (next) onDismiss?.();
  };

  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    if (givenNow !== undefined) return;
    const t = window.setInterval(() => setClock(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, [givenNow]);
  const now = givenNow === undefined ? clock : toMs(givenNow);
  const sinceMs = toMs(since);
  const away =
    timeStyle === "clock"
      ? L.since(
          new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(sinceMs),
        )
      : duration(now - sinceMs);

  const ranks = useRef(new Map<string, number>());
  const counter = useRef(0);
  for (const it of items)
    if (!ranks.current.has(it.id))
      ranks.current.set(it.id, RANK[it.kind] * 1e6 + counter.current++);
  const sorted = [...items].sort((a, b) => ranks.current.get(a.id)! - ranks.current.get(b.id)!);
  const [all, setAll] = useState(false);

  const first = sorted.slice(0, limit);
  const rest = sorted.slice(limit);
  const hidden = all ? 0 : rest.length;

  const n = { "needs-you": 0, failed: 0, done: 0 } as Record<AwayKind, number>;
  for (const it of items) n[it.kind]++;
  const counts = (
    [
      ["needs-you", L.needsYou],
      ["failed", L.failed],
      ["done", L.done],
    ] as const
  ).filter(([k]) => n[k] > 0);

  const [busy, setBusy] = useState<Set<string>>(() => new Set());
  const act = (it: AwayItem) => {
    if (busy.has(it.id)) return;
    const r = onAction?.(it.id, it);
    if (!r || typeof (r as Promise<unknown>).then !== "function") return;
    setBusy((s) => new Set(s).add(it.id));
    const clear = () =>
      setBusy((s) => {
        const next = new Set(s);
        next.delete(it.id);
        return next;
      });
    (r as Promise<unknown>).then(clear, clear);
  };

  const [announce, setAnnounce] = useState("");
  const kinds = useRef<Map<string, AwayKind> | null>(null);
  useEffect(() => {
    const before = kinds.current;
    kinds.current = new Map(items.map((it) => [it.id, it.kind]));
    if (!before) return;
    const changed = items.filter((it) => before.has(it.id) && before.get(it.id) !== it.kind);
    const added = items.filter((it) => !before.has(it.id));
    if (!changed.length && !added.length) return;
    const what = [...changed, ...added].map((it) => `${it.title}: ${STATE[it.kind]}`).join(". ");
    setAnnounce(`${what}. ${n["needs-you"] ? L.needsYou(n["needs-you"]) : "Nothing needs you"}`);
  }, [items]);

  const lastFocus = useRef<{ el: HTMLElement; row: string | null } | null>(null);

  const foldRow = useRef<string | null>(null);
  const usable = (el: Element | null): el is HTMLElement =>
    el instanceof HTMLElement && el.isConnected && !el.closest("[inert]");
  const nextFocus = (from: { el: HTMLElement; row: string | null }) => {
    const root = rootRef.current;
    if (!root) return null;
    const q = (s: string) => root.querySelector<HTMLElement>(s);
    if (collapsed) {
      foldRow.current = from.el.dataset.slot === "away-summary-action" ? from.row : null;
      return q('[data-slot="away-summary-divider-btn"]');
    }
    const acts = [
      ...root.querySelectorAll<HTMLElement>('[data-slot="away-summary-action"]'),
    ].filter(usable);
    const rowId = from.el.dataset.slot === "away-summary-divider-btn" ? foldRow.current : from.row;
    if (rowId !== null) {
      const li = [...root.querySelectorAll<HTMLElement>("[data-row]")].find(
        (x) => x.dataset.row === rowId,
      );
      if (usable(li ?? null)) {
        const after = acts.find(
          (a) => li!.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING,
        );
        const before = acts
          .filter((a) => li!.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_PRECEDING)
          .pop();
        if (after || before) return (after ?? before)!;
      } else if (usable(q('[data-slot="away-summary-more"]')))
        return q('[data-slot="away-summary-more"]');
    }
    return acts[0] ?? q('[data-slot="away-summary-done-btn"]');
  };
  const keepFocus = () => {
    const from = lastFocus.current;
    const root = rootRef.current;
    if (!from || !root || usable(from.el)) return;
    const active = getActiveElement();

    if (active && active !== document.body && active !== from.el) {
      if (!root.contains(active)) lastFocus.current = null;
      return;
    }
    nextFocus(from)?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => {
    keepFocus();
    const f = requestAnimationFrame(keepFocus);
    return () => cancelAnimationFrame(f);
  });

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(!reduced()), []);

  const row = (it: AwayItem) => {
    const label = it.action === false ? null : (it.action ?? L.action[it.kind]);
    const working = busy.has(it.id);
    const isNeedsYou = it.kind === "needs-you";
    return (
      <li
        key={it.id}
        data-slot="away-summary-row"
        data-kind={it.kind}
        data-row={it.id}
        data-detail={it.detail ? "" : undefined}
        className="grid h-12 grid-cols-[14px_minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-md ps-2.5 pe-2 transition-colors duration-150 hover:bg-muted/45 motion-reduce:transition-none @max-[460px]:ps-2 @max-[460px]:pe-1.5 [@media(pointer:coarse)]:h-[52px]"
      >
        <span
          key={it.kind}
          data-pop={mounted ? "" : undefined}
          className={cn(
            "relative grid size-3.5 place-items-center",
            it.detail ? "mt-[9px] self-start [@media(pointer:coarse)]:mt-[11px]" : "self-center",
            mounted &&
              "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-350 motion-safe:fill-mode-both",
          )}
        >
          <Mark kind={it.kind} pop={mounted} />
          <span className="sr-only">{STATE[it.kind]}: </span>
        </span>
        <span className="grid min-w-0 grid-cols-[minmax(0,1fr)] text-start">
          <span
            className="min-w-0 truncate text-[13px] leading-5 font-medium text-foreground"
            dir="auto"
            title={it.title}
          >
            {it.title}
          </span>
          {it.detail && (
            <span
              key={it.detail}
              dir="auto"
              title={it.detail}
              data-pop={mounted ? "" : undefined}
              className={cn(
                "min-w-0 truncate text-xs leading-4 text-muted-foreground",
                mounted && "motion-safe:animate-[fade-in_320ms_ease_both]",
              )}
            >
              {it.detail}
            </span>
          )}
        </span>
        {label && (
          <button
            type="button"
            data-slot="away-summary-action"
            data-kind={it.kind}
            aria-label={`${label}: ${it.title}`}
            title={typeof it.action === "string" ? label : undefined}
            aria-busy={working || undefined}
            aria-disabled={working || undefined}
            onClick={() => act(it)}
            className={cn(
              "relative inline-grid h-[26px] min-w-14 max-w-[max(64px,42cqi)] place-items-center rounded-sm px-2.5 text-xs leading-4 font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:min-w-16 [-webkit-tap-highlight-color:transparent]",
              isNeedsYou
                ? "border border-border/80 bg-card text-foreground shadow-xs hover:bg-muted/45"
                : "border-0 bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
              working ? "cursor-default" : "cursor-pointer active:scale-97",
            )}
          >
            <span className={cn("min-w-0 max-w-full truncate", working && "opacity-0")}>
              {label}
            </span>
            {working && (
              <span
                aria-hidden="true"
                className="absolute size-3 rounded-full border-[1.5px] border-muted border-t-muted-foreground motion-safe:animate-spin motion-safe:[animation-duration:700ms] forced-colors:border-[GrayText] forced-colors:border-t-[CanvasText]"
              />
            )}
          </button>
        )}
      </li>
    );
  };

  const summary = counts.map(([k, f]) => f(n[k])).join(", ");

  return (
    <section
      ref={rootRef}
      data-slot="away-summary"
      data-collapsed={collapsed ? "" : undefined}
      aria-label={L.title}
      className={cn(
        "@container relative box-border w-full font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased",
        className,
      )}
      onFocus={(e) => {
        const el = e.target as HTMLElement;
        lastFocus.current = { el, row: el.closest<HTMLElement>("[data-row]")?.dataset.row ?? null };
      }}
      onBlur={(e) => {
        const from = lastFocus.current;
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node))
          lastFocus.current = null;
        else if (!e.relatedTarget && from && usable(from.el))
          requestAnimationFrame(() => {
            if (lastFocus.current === from && getActiveElement() === document.body)
              lastFocus.current = null;
          });
      }}
    >
      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>

      <div
        data-open={collapsed ? "" : undefined}
        className={cn(
          "grid grid-cols-[minmax(0,1fr)] transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
          collapsed ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={!collapsed}>
          <div data-slot="away-summary-divider" className="flex min-w-0 items-center gap-2">
            <span
              className="h-px min-w-2 flex-1 bg-border/80 forced-colors:bg-[CanvasText]"
              aria-hidden="true"
            />
            <button
              type="button"
              data-slot="away-summary-divider-btn"
              aria-expanded={false}
              aria-controls={cardId}
              onClick={() => setCollapsed(false)}
              className="inline-flex h-7 min-w-0 flex-[0_1_auto] cursor-pointer items-center gap-1.5 rounded-full border-0 bg-transparent ps-2.5 pe-2 text-xs leading-4 text-muted-foreground transition-colors duration-150 hover:bg-muted/70 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-9 [-webkit-tap-highlight-color:transparent] [&_svg]:text-muted-foreground/65"
            >
              {n["needs-you"] > 0 && (
                <span
                  data-kind="needs-you"
                  aria-hidden="true"
                  className="size-1.5 flex-none rounded-full bg-warning forced-colors:bg-[CanvasText]"
                />
              )}
              <span
                className="min-w-0 truncate tabular-nums"
                title={L.collapsed(away, items.length)}
              >
                {L.collapsed(away, items.length)}
              </span>
              {n["needs-you"] > 0 && (
                <span className="sr-only">, {L.needsYou(n["needs-you"])}</span>
              )}
              <Chevron />
            </button>
            <span
              className="h-px min-w-2 flex-1 bg-border/80 forced-colors:bg-[CanvasText]"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      <div
        data-open={collapsed ? undefined : ""}
        data-settled={settled && !collapsed ? "" : undefined}
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && e.propertyName === "grid-template-rows")
            setSettled(true);
        }}
        className={cn(
          "grid grid-cols-[minmax(0,1fr)] transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
          !collapsed ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div
          className={cn("min-h-0", settled && !collapsed ? "overflow-visible" : "overflow-hidden")}
          inert={collapsed}
        >
          <div
            id={cardId}
            data-slot="away-summary-card"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                setCollapsed(true);
              }
            }}
            className="grid grid-cols-[minmax(0,1fr)] rounded-panel border border-border/70 bg-card shadow-card"
          >
            <header
              data-slot="away-summary-head"
              className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-border/70 px-3.5 pt-2.5 pb-[9px] @max-[460px]:flex-col @max-[460px]:items-stretch @max-[460px]:px-3"
            >
              <h3 className="m-0 min-w-0 flex-auto truncate text-[13px] leading-5 font-medium text-foreground @max-[460px]:flex-none">
                {L.title}
                <span className="font-normal text-muted-foreground tabular-nums">
                  <span aria-hidden="true"> · </span>
                  <span className="sr-only">, </span>
                  {away}
                </span>
              </h3>
              {counts.length > 0 && (
                <p className="m-0 flex flex-none flex-wrap items-center gap-x-1.5 text-xs leading-4 whitespace-nowrap tabular-nums text-muted-foreground">
                  <span className="sr-only">{summary}</span>
                  {counts.map(([k, f], i) => (
                    <span key={k} className="inline-flex items-center gap-1.5" aria-hidden="true">
                      {i > 0 && <span className="text-muted-foreground/50">·</span>}
                      <span
                        data-kind={k}
                        className={cn(
                          "size-1.5 flex-none rounded-full forced-colors:bg-[CanvasText]",
                          DOT_COLOR[k],
                        )}
                      />
                      <span
                        key={n[k]}
                        className="inline-block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-300 motion-safe:fill-mode-both"
                      >
                        {f(n[k])}
                      </span>
                    </span>
                  ))}
                </p>
              )}
            </header>

            {items.length === 0 ? (
              <p className="m-0 p-3.5 text-xs leading-4 text-muted-foreground">{L.empty}</p>
            ) : (
              <div data-slot="away-summary-rows" className="p-1">
                <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] p-0">
                  {first.map(row)}
                </ul>
                {rest.length > 0 && (
                  <div
                    data-slot="away-summary-extra"
                    data-open={all ? "" : undefined}
                    className={cn(
                      "grid grid-cols-[minmax(0,1fr)] transition-[grid-template-rows,opacity] duration-350 ease-out motion-reduce:transition-none",
                      all ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                    )}
                  >
                    <div className="min-h-0 overflow-hidden" inert={!all}>
                      <ul className="m-0 grid list-none grid-cols-[minmax(0,1fr)] p-0">
                        {rest.map(row)}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )}

            <footer
              data-slot="away-summary-foot"
              className="flex items-center gap-1 border-t border-border/70 px-1.5 pt-1 pb-1.5"
            >
              {(hidden > 0 || all) && sorted.length > limit && (
                <button
                  type="button"
                  data-slot="away-summary-more"
                  aria-expanded={all}
                  onClick={() => {
                    setAll(!all);
                    if (!all)
                      requestAnimationFrame(() =>
                        rootRef.current
                          ?.querySelector<HTMLElement>(
                            '[data-slot="away-summary-extra"] [data-slot="away-summary-action"]',
                          )
                          ?.focus(),
                      );
                  }}
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-sm border-0 bg-transparent px-2 text-xs leading-4 font-medium whitespace-nowrap text-muted-foreground transition-colors duration-150 hover:bg-muted/70 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-9 [-webkit-tap-highlight-color:transparent] [&_svg]:text-muted-foreground/65"
                >
                  {all ? L.showLess : L.showMore(hidden)}
                  <Chevron up={all} />
                </button>
              )}
              <button
                type="button"
                data-slot="away-summary-done-btn"
                aria-expanded={true}
                aria-controls={cardId}
                onClick={() => setCollapsed(true)}
                className="ms-auto inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent ps-2 pe-2.5 text-xs leading-4 font-medium whitespace-nowrap text-muted-foreground transition-colors duration-150 hover:bg-muted/70 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-9 [-webkit-tap-highlight-color:transparent] [&_svg]:text-muted-foreground"
              >
                <Tick />
                {L.gotIt}
              </button>
            </footer>
          </div>
        </div>
      </div>
    </section>
  );
}
