"use client";

import { formatSeconds as clock } from "../internal/duration";
import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

export type DiffLine = { kind: "add" | "del" | "ctx"; text: string };

export type DiffEdit = {
  at: number;

  file: string;
  added: number;
  removed: number;

  diff?: DiffLine[];
};

export type DiffTimelineProps = {
  agent: { id: string; name: string };

  context?: string;

  edits: DiffEdit[];

  elapsed?: number;

  live?: boolean;

  duration?: number;

  maxRows?: number;
  className?: string;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const signed = (n: number, sign: "+" | "−") => `${sign}${n.toLocaleString("en-US")}`;

const brief = (n: number, sign: "+" | "−") =>
  n >= 1000 ? `${sign}${+(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : `${sign}${n}`;

const short = (n: number, k = false) =>
  n >= 10_000 || (k && n > 0)
    ? `${+(n / 1000).toFixed(n >= 100_000 ? 0 : 1)}k`
    : n.toLocaleString("en-US");

const timeStep = (end: number) =>
  [15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200].find((s) => end / s <= 6) ?? 14400;
const split = (path: string) => {
  const i = path.lastIndexOf("/");
  return { dir: i >= 0 ? path.slice(0, i + 1) : "", name: path.slice(i + 1) };
};

const niceScale = (max: number) => {
  const want = Math.max(30, max) * 1.04;
  const mag = Math.max(1, 10 ** Math.floor(Math.log10(want / 4)));
  for (const m of [1, 2, 2.5, 5, 10]) {
    const step = m * mag;
    const rows = Math.ceil(want / step);
    if (rows <= 4) return { step, rows: Math.max(3, rows) };
  }
  return { step: 10 * mag, rows: 4 };
};
const smoothstep = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

function AgentMark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      data-slot="diff-timeline-mark"
      className="grid flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px] size-4"
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          className={cn(
            "rounded-[0.75px] bg-info transition-opacity duration-[240ms] motion-reduce:transition-none",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
            busy && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
          data-on={on ? "" : undefined}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
}

const TIP_W = 236;

const kindOf = (e: DiffEdit) =>
  e.added + e.removed === 0 ? "bin" : e.added >= e.removed ? "add" : "del";

type GlyphType = "doc" | "sheet" | "code" | "image" | "folder";
const typeOf = (file: string): GlyphType => {
  const name = file.slice(file.lastIndexOf("/") + 1);
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "";
  if (!ext) return "folder";
  if (["csv", "xls", "xlsx", "ods", "tsv"].includes(ext)) return "sheet";
  if (["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "ico"].includes(ext)) return "image";
  if (
    [
      "json",
      "yaml",
      "yml",
      "js",
      "ts",
      "tsx",
      "jsx",
      "mjs",
      "py",
      "sh",
      "toml",
      "sql",
      "css",
      "scss",
      "html",
    ].includes(ext)
  )
    return "code";
  return "doc";
};

const glyphVariants = cva("block flex-none m-px", {
  variants: {
    type: {
      doc: "text-info",
      code: "text-info",
      image: "text-[var(--ui-pink)]",
      sheet: "text-success",
      folder: "text-chart-4",
    },
  },
});

const dotVariants = cva(
  "absolute z-1 rounded-full pointer-events-none shadow-[0_0_0_1.5px_var(--card)]",
  {
    variants: {
      kind: {
        add: "size-1.5 -mt-[3px] -ms-[3px] bg-success text-success",
        del: "size-1.5 -mt-[3px] -ms-[3px] bg-destructive text-destructive",
        net: "size-[5px] -mt-[2.5px] -ms-[2.5px] bg-muted-foreground/60",
        wait: "size-1.5 -mt-[3px] -ms-[3px] bg-muted-foreground/60 text-muted-foreground/60",
      },
      glow: {
        true: "after:content-[''] after:absolute after:-inset-1 after:rounded-full after:bg-current after:opacity-35 after:motion-safe:animate-ping after:[animation-duration:1.6s]",
        false: "",
      },
    },
    compoundVariants: [
      {
        kind: "del",
        glow: true,
        className: "after:[animation-delay:400ms]",
      },
    ],
    defaultVariants: {
      glow: false,
    },
  },
);

const pinVariants = cva(
  "absolute -bottom-[2.5px] size-[5px] -ms-[2.5px] rounded-full pointer-events-none shadow-[0_0_0_2px_var(--card)] motion-safe:animate-[fade-in_200ms_ease_both] motion-reduce:animate-none",
  {
    variants: {
      kind: {
        add: "bg-success",
        del: "bg-destructive",
        bin: "bg-muted-foreground/60",
      },
    },
  },
);

const diffCodeVariants = cva(
  "block overflow-hidden pe-2 ps-0 font-inherit whitespace-pre text-ellipsis",
  {
    variants: {
      kind: {
        add: "bg-success-soft text-foreground",
        del: "bg-destructive-soft text-foreground",
        ctx: "",
      },
    },
  },
);

const PAGE =
  "M3.3 1h3.9L10 3.8v6.4c0 .72-.58 1.3-1.3 1.3H3.3c-.72 0-1.3-.58-1.3-1.3V2.3C2 1.58 2.58 1 3.3 1Z";
const CORNER = "M7.2 1v1.8c0 .55.45 1 1 1H10Z";
function FileGlyph({ file }: { file: string }) {
  const type = typeOf(file);
  return (
    <svg
      data-slot="diff-timeline-glyph"
      className={glyphVariants({ type })}
      data-type={type}
      width="14"
      height="14"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      {type === "folder" ? (
        <>
          <path
            d="M1.4 3.1c0-.72.58-1.3 1.3-1.3h1.72c.38 0 .73.19.94.5l.6.9h3.34c.72 0 1.3.58 1.3 1.3V6H1.4Z"
            fill="currentColor"
          />
          <path
            d="M1 6.95C.86 6.3 1.36 5.7 2.02 5.7h7.96c.66 0 1.16.6 1.02 1.25l-.5 2.4a1.3 1.3 0 0 1-1.27 1.05H2.77A1.3 1.3 0 0 1 1.5 9.35Z"
            fill="currentColor"
            opacity="0.45"
          />
        </>
      ) : (
        <>
          <path d={PAGE} fill="currentColor" opacity="0.45" />
          <path d={CORNER} fill="currentColor" />
          {type === "sheet" ? (
            <>
              <rect x="3.4" y="5.6" width="2.3" height="1.6" rx="0.4" fill="currentColor" />
              <rect x="6.3" y="5.6" width="2.3" height="1.6" rx="0.4" fill="currentColor" />
              <rect x="3.4" y="7.8" width="2.3" height="1.6" rx="0.4" fill="currentColor" />
              <rect x="6.3" y="7.8" width="2.3" height="1.6" rx="0.4" fill="currentColor" />
            </>
          ) : (
            <path
              d="M4 6.6h4M4 8.6h2.6"
              stroke="currentColor"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          )}
        </>
      )}
    </svg>
  );
}

const DIR_CLASS =
  "[flex:0_1000_auto] min-w-0 [&:not(:empty)]:min-w-[1.5em] overflow-hidden text-ellipsis whitespace-nowrap text-muted-foreground";
const FILE_CLASS =
  "[flex:0_1_auto] min-w-[2em] overflow-hidden text-ellipsis whitespace-nowrap text-foreground";

export function DiffTimeline({
  agent,
  context,
  edits,
  elapsed,
  live = false,
  duration,
  maxRows = 7,
  className,
}: DiffTimelineProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const all = useMemo(() => [...edits].sort((a, b) => a.at - b.at), [edits]);
  const last = all.length ? all[all.length - 1].at : 0;
  const now = elapsed ?? last;
  const shown = useMemo(() => all.filter((e) => e.at <= now), [all, now]);

  const end = duration ?? Math.max(60, Math.ceil((last * 1.04 + 1) / 60) * 60);
  const ramp = end * 0.03;
  const peak = useMemo(() => {
    let a = 0;
    let r = 0;
    for (const e of all) {
      a += e.added;
      r += e.removed;
    }
    return Math.max(a, r);
  }, [all]);
  const { step, rows } = niceScale(peak);
  const top = step * rows;
  const levels = Array.from({ length: rows + 1 }, (_, k) => rows - k);

  const files = useMemo(() => [...new Set(all.map((e) => e.file))], [all]);

  const fileMax = useMemo(() => {
    const sum = new Map<string, number>();
    for (const e of all) sum.set(e.file, (sum.get(e.file) ?? 0) + e.added + e.removed);
    return Math.max(1, ...sum.values());
  }, [all]);
  const [hoverFile, setHoverFile] = useState<string | null>(null);

  const countCh = useMemo(() => {
    const sum = new Map<string, [number, number]>();
    for (const e of all) {
      const v = sum.get(e.file) ?? [0, 0];
      sum.set(e.file, [v[0] + e.added, v[1] + e.removed]);
    }
    const width = (fmt: typeof signed) =>
      Math.max(
        6,
        ...[...sum.values()].map(([a, r]) =>
          a + r === 0 ? 6 : fmt(a, "+").length + fmt(r, "−").length + 1,
        ),
      );
    return { full: width(signed), brief: width(brief) };
  }, [all]);

  const totals = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const e of shown) {
      added += e.added;
      removed += e.removed;
    }
    return { added, removed, files: new Set(shown.map((e) => e.file)).size };
  }, [shown]);

  const chart = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = chart.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const X = (t: number) => (clamp(t, 0, end) / end) * size.w;
  const Y = (v: number) => size.h * (1 - clamp(v, 0, top) / top);
  const pct = (t: number) => `${(clamp(t, 0, end) / end) * 100}%`;

  const valueAt = (t: number) => {
    let a = 0;
    let r = 0;
    for (const e of shown) {
      if (e.at > t) break;
      const k = smoothstep((t - e.at) / ramp);
      a += e.added * k;
      r += e.removed * k;
    }
    return { a, r };
  };

  const head = clamp(now, 0, end);
  const lines = useMemo(() => {
    if (!size.w) return { add: "", del: "", net: "" };
    const hx = X(head);
    const xs: number[] = [];
    for (let x = 0; x < hx; x += 2) xs.push(x);
    xs.push(hx);
    const add: string[] = [];
    const del: string[] = [];
    const net: string[] = [];
    xs.forEach((x, i) => {
      const { a, r } = valueAt((x / size.w) * end);
      const c = i ? "L" : "M";
      add.push(`${c}${x.toFixed(1)} ${Y(a).toFixed(1)}`);
      del.push(`${c}${x.toFixed(1)} ${Y(r).toFixed(1)}`);
      net.push(`${c}${x.toFixed(1)} ${Y(a - r).toFixed(1)}`);
    });
    return { add: add.join(""), del: del.join(""), net: net.join("") };
  }, [shown, head, size.w, size.h, end, top]);
  const area = (line: string) =>
    line ? `${line}L${X(head).toFixed(1)} ${size.h}L0 ${size.h}Z` : "";
  const atHead = valueAt(head);

  const [active, setActive] = useState<number | null>(null);
  const cur = active !== null && active < shown.length ? active : null;
  const nearest = (clientX: number, box: DOMRect) => {
    if (!shown.length) return null;
    const t = ((clientX - box.left) / box.width) * end;
    let best = 0;
    for (let i = 1; i < shown.length; i++)
      if (Math.abs(shown[i].at - t) < Math.abs(shown[best].at - t)) best = i;
    return best;
  };
  const onPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const box = chart.current?.getBoundingClientRect();
    if (box) setActive(nearest(e.clientX, box));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!shown.length) return;
    const n = shown.length;
    const from = cur ?? n;
    const next =
      e.key === "ArrowRight"
        ? Math.min(n - 1, cur === null ? n - 1 : from + 1)
        : e.key === "ArrowLeft"
          ? Math.max(0, from - 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? n - 1
              : e.key === "Escape"
                ? null
                : undefined;
    if (next === undefined) return;
    e.preventDefault();
    setActive(next);
  };

  const edit = cur !== null ? shown[cur] : null;

  const tAt = edit ? Math.min(edit.at + ramp, head) : 0;
  const vAt = edit ? valueAt(tAt) : null;
  const gx = edit ? X(tAt) : 0;
  const flip = gx > size.w / 2;
  const tipLeft = edit
    ? clamp(flip ? gx - 14 - TIP_W : gx + 14, -36, Math.max(-36, size.w - TIP_W))
    : 0;

  const lastEdit = shown[shown.length - 1];
  const editing = live && lastEdit ? split(lastEdit.file) : null;
  const editingIndex = live && lastEdit ? files.indexOf(lastEdit.file) : -1;
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    if (!el || editingIndex < 0 || el.scrollHeight <= el.clientHeight) return;
    const row = el.querySelector("li")?.offsetHeight ?? 30;
    const rowTop = editingIndex * row;
    if (rowTop < el.scrollTop || rowTop + row > el.scrollTop + el.clientHeight) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollTo({
        top: rowTop - el.clientHeight / 2 + row / 2,
        behavior: reduced ? "auto" : "smooth",
      });
    }
  }, [editingIndex]);
  const tick = timeStep(end);
  const ticks = Array.from({ length: Math.floor(end / tick) + 1 }, (_, k) => k * tick);
  const net = totals.added - totals.removed;

  return (
    <section
      data-slot="diff-timeline"
      className={cn(
        "@container box-border w-full min-w-0 rounded-lg border border-border/70 bg-card text-foreground shadow-card font-sans text-[13px] leading-5 tabular-nums antialiased [--dtlc-scale:40px] [--dtlc-row:30px] @max-[440px]:[--dtlc-scale:34px] forced-colors:border-[CanvasText]",
        className,
      )}
      data-live={live ? "" : undefined}
    >
      <header
        data-slot="diff-timeline-head"
        className="flex items-center gap-2.5 px-4 pt-3.5 @max-[440px]:flex-wrap"
      >
        <span className="grid flex-none place-items-center w-4 h-8">
          <AgentMark id={agent.id} busy={live} />
        </span>
        <div className="flex-1 min-w-0">
          <h2
            className="m-0 p-0 truncate text-[13px] font-medium leading-[18px]"
            title={context ? `${agent.name} · ${context}` : agent.name}
          >
            <span className="text-foreground">{agent.name}</span>
            {context && <span className="font-normal text-muted-foreground"> · {context}</span>}
          </h2>
          <p
            className="m-0 p-0 flex min-w-0 overflow-hidden text-[12px] leading-4 text-muted-foreground whitespace-nowrap text-ellipsis"
            aria-live="polite"
          >
            {editing ? (
              <>
                <span className="flex-none me-[0.3em]">Editing</span>
                <span className={DIR_CLASS}>{editing.dir}</span>
                <span className={FILE_CLASS}>{editing.name}</span>
              </>
            ) : !shown.length ? (
              live ? (
                "Waiting for the first edit…"
              ) : (
                "No edits"
              )
            ) : (
              `Done · ${shown.length} ${shown.length === 1 ? "edit" : "edits"} in ${clock(now)}`
            )}
          </p>
        </div>
        <p className="m-0 p-0 flex flex-none items-center gap-1.5 text-[12px] leading-4 text-muted-foreground whitespace-nowrap @max-[440px]:order-3 @max-[440px]:w-full @max-[440px]:ps-[26px]">
          <span className="inline-flex items-center h-5 px-1.5 rounded-sm bg-success-soft text-success font-medium">
            {signed(totals.added, "+")}
          </span>
          <span className="inline-flex items-center h-5 px-1.5 rounded-sm bg-destructive-soft text-destructive font-medium">
            {signed(totals.removed, "−")}
          </span>
          <span className="ms-0.5 @max-[440px]:hidden">
            across {totals.files} {totals.files === 1 ? "file" : "files"}
          </span>
        </p>
      </header>

      <div
        data-slot="diff-timeline-body"
        className="grid grid-cols-[var(--dtlc-scale)_minmax(0,1fr)] pt-[22px] pe-4 pb-1.5 ps-0"
      >
        <div data-slot="diff-timeline-scale" className="relative h-[156px]" aria-hidden="true">
          {levels.map((k) => (
            <span
              key={k}
              className="absolute end-2.5 -mt-2 text-[11px] leading-4 text-muted-foreground"
              style={{ top: `${((rows - k) / rows) * 100}%` }}
            >
              {top >= 10_000 ? short(k * step, true) : short(k * step)}
            </span>
          ))}
        </div>

        <div
          data-slot="diff-timeline-main"
          className="relative min-w-0 rounded-[4px] outline-none cursor-crosshair touch-pan-y focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          tabIndex={0}
          role="group"
          aria-label={`${agent.name} – lines added and removed over time; use the arrow keys to step through the edits`}
          aria-describedby={`${uid}-tip`}
          data-hover={edit ? "" : undefined}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => setActive(null)}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible") && shown.length)
              setActive(shown.length - 1);
          }}
          onBlur={() => setActive(null)}
          onKeyDown={onKey}
        >
          <div ref={chart} data-slot="diff-timeline-chart" className="relative h-[156px]">
            <svg
              className="absolute inset-0 overflow-visible"
              width={size.w}
              height={size.h}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`${uid}-add`} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0"
                    className="[stop-color:color-mix(in_srgb,var(--success)_22%,transparent)]"
                  />
                  <stop
                    offset="1"
                    className="[stop-color:color-mix(in_srgb,var(--success)_22%,transparent)]"
                    stopOpacity="0"
                  />
                </linearGradient>
                <linearGradient id={`${uid}-del`} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0"
                    className="[stop-color:color-mix(in_srgb,var(--destructive)_16%,transparent)]"
                  />
                  <stop
                    offset="1"
                    className="[stop-color:color-mix(in_srgb,var(--destructive)_16%,transparent)]"
                    stopOpacity="0"
                  />
                </linearGradient>
              </defs>
              {levels.filter(Boolean).map((k) => {
                const y = Math.round(Y(k * step)) + 0.5;
                return (
                  <line
                    key={k}
                    className="stroke-border [stroke-width:1] [stroke-dasharray:2_4]"
                    x1="0"
                    x2={size.w}
                    y1={y}
                    y2={y}
                  />
                );
              })}
              <line
                className="stroke-input [stroke-width:1]"
                x1="0"
                x2={size.w}
                y1={size.h - 0.5}
                y2={size.h - 0.5}
              />
              <path d={area(lines.add)} fill={`url(#${uid}-add)`} />
              <path d={area(lines.del)} fill={`url(#${uid}-del)`} />
              <path
                className="fill-none stroke-muted-foreground/55 [stroke-width:1] [stroke-dasharray:3_3] [stroke-linecap:round] [stroke-linejoin:round]"
                data-kind="net"
                d={lines.net}
              />
              <path
                className="fill-none stroke-destructive [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round]"
                data-kind="del"
                d={lines.del}
              />
              <path
                className="fill-none stroke-success [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round]"
                data-kind="add"
                d={lines.add}
              />
              {live && shown.length > 0 && (
                <line
                  className="stroke-input [stroke-width:1] [stroke-dasharray:2_3]"
                  x1={X(head)}
                  x2={X(head)}
                  y1="0"
                  y2={size.h}
                />
              )}
            </svg>

            {shown.length > 0 && size.w > 0 && !edit && (
              <>
                <span
                  className={dotVariants({ kind: "net" })}
                  data-kind="net"
                  style={{ left: X(head), top: Y(atHead.a - atHead.r) } as CSSProperties}
                  aria-hidden="true"
                />
                <span
                  className={dotVariants({ kind: "del", glow: live })}
                  data-kind="del"
                  data-glow={live ? "" : undefined}
                  style={{ left: X(head), top: Y(atHead.r) } as CSSProperties}
                  aria-hidden="true"
                />
                <span
                  className={dotVariants({ kind: "add", glow: live })}
                  data-kind="add"
                  data-glow={live ? "" : undefined}
                  style={{ left: X(head), top: Y(atHead.a) } as CSSProperties}
                  aria-hidden="true"
                />
              </>
            )}
            {!shown.length && live && (
              <span
                className={dotVariants({ kind: "wait", glow: true })}
                data-kind="wait"
                data-glow=""
                style={{ left: 0, top: size.h } as CSSProperties}
                aria-hidden="true"
              />
            )}

            {hoverFile &&
              shown
                .filter((e) => e.file === hoverFile)
                .map((e, i) => {
                  const k = kindOf(e);
                  return (
                    <span
                      key={i}
                      className={pinVariants({ kind: k })}
                      data-kind={k}
                      style={{ left: X(e.at) } as CSSProperties}
                      aria-hidden="true"
                    />
                  );
                })}

            {edit && vAt && (
              <>
                <span
                  className={dotVariants({ kind: "del" })}
                  data-kind="del"
                  style={{ left: gx, top: Y(vAt.r) } as CSSProperties}
                  aria-hidden="true"
                />
                <span
                  className={dotVariants({ kind: "add" })}
                  data-kind="add"
                  style={{ left: gx, top: Y(vAt.a) } as CSSProperties}
                  aria-hidden="true"
                />
              </>
            )}
          </div>

          <div data-slot="diff-timeline-axis" className="relative h-6" aria-hidden="true">
            {ticks.map((t) => (
              <span
                key={t}
                className={cn(
                  "absolute top-1.5 text-[11px] leading-4 text-muted-foreground",
                  t === 0 ? "translate-x-0" : t >= end ? "-translate-x-full" : "-translate-x-1/2",
                )}
                style={{ left: pct(t) }}
                data-edge={t === 0 ? "start" : t >= end ? "end" : undefined}
              >
                {clock(t)}
              </span>
            ))}
          </div>

          {edit && (
            <span
              className="absolute top-0 bottom-6 w-0 -ms-[0.5px] border-s border-input pointer-events-none transition-[left] duration-[90ms] ease-out motion-reduce:transition-none"
              style={{ left: gx }}
              aria-hidden="true"
            />
          )}

          <div
            id={`${uid}-tip`}
            data-slot="diff-timeline-tip"
            className={cn(
              "absolute -top-2.5 z-3 w-[236px] max-w-[calc(100cqw-16px)] px-2.5 pt-2 pb-2.5 rounded-lg border border-border/70 bg-popover text-popover-foreground shadow-float pointer-events-none origin-top transition-[left,opacity,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none forced-colors:border-[CanvasText]",
              edit ? "opacity-100 scale-100" : "opacity-0 scale-[0.98]",
            )}
            data-open={edit ? "" : undefined}
            style={{ left: tipLeft } as CSSProperties}
            role="status"
            aria-live="polite"
          >
            {edit && vAt && (
              <>
                <p className="m-0 p-0 flex items-baseline gap-2 text-[12px] leading-[18px]">
                  <span className="flex flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis font-medium">
                    <span className={DIR_CLASS}>{split(edit.file).dir}</span>
                    <span className={FILE_CLASS}>{split(edit.file).name}</span>
                  </span>
                  <span className="flex-none text-muted-foreground">{clock(edit.at)}</span>
                </p>
                <dl className="m-0 p-0 grid gap-1 mt-1.5 pt-1.5 border-t border-border/70">
                  <div
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 ps-[9px] shadow-[inset_2px_0_0_var(--success)] [&:dir(rtl)]:shadow-[inset_-2px_0_0_var(--success)]"
                    data-kind="add"
                  >
                    <dt className="text-[12px] leading-[18px] text-muted-foreground">Added</dt>
                    <dd className="m-0 p-0 contents">
                      <b className="row-start-2 text-[13px] font-medium leading-[18px] text-foreground">
                        {Math.round(vAt.a).toLocaleString("en-US")}
                      </b>
                      <span className="col-start-2 row-start-2 text-[12px] font-medium leading-[18px] text-success">
                        {signed(edit.added, "+")}
                      </span>
                    </dd>
                  </div>
                  <div
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 ps-[9px] shadow-[inset_2px_0_0_var(--destructive)] [&:dir(rtl)]:shadow-[inset_-2px_0_0_var(--destructive)]"
                    data-kind="del"
                  >
                    <dt className="text-[12px] leading-[18px] text-muted-foreground">Removed</dt>
                    <dd className="m-0 p-0 contents">
                      <b className="row-start-2 text-[13px] font-medium leading-[18px] text-foreground">
                        {Math.round(vAt.r).toLocaleString("en-US")}
                      </b>
                      <span className="col-start-2 row-start-2 text-[12px] font-medium leading-[18px] text-destructive">
                        {signed(edit.removed, "−")}
                      </span>
                    </dd>
                  </div>
                </dl>
                {edit.added + edit.removed === 0 ? (
                  <p className="m-0 p-0 mt-2 text-[11.5px] leading-4 text-muted-foreground">
                    Binary file changed
                  </p>
                ) : (
                  edit.diff &&
                  edit.diff.length > 0 && (
                    <pre
                      className="m-0 p-0 grid mt-2 overflow-hidden rounded-sm bg-muted/65 ring-1 ring-inset ring-border/70 font-mono text-[10.5px] leading-[18px] text-muted-foreground"
                      aria-label="Changed lines"
                    >
                      {edit.diff.slice(0, 4).map((l, i) => (
                        <code
                          key={i}
                          className={diffCodeVariants({ kind: l.kind })}
                          data-kind={l.kind}
                        >
                          <span
                            className={cn(
                              "inline-block w-[18px] text-center",
                              l.kind === "add"
                                ? "text-success"
                                : l.kind === "del"
                                  ? "text-destructive"
                                  : "text-muted-foreground",
                            )}
                            aria-hidden="true"
                          >
                            {l.kind === "add" ? "+" : l.kind === "del" ? "−" : " "}
                          </span>
                          {l.text}
                        </code>
                      ))}
                    </pre>
                  )
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <div
        data-slot="diff-timeline-files"
        className="relative mx-2 mt-0.5 mb-2"
        data-hover={edit || hoverFile ? "" : undefined}
        style={
          {
            "--dtlc-rows": Math.max(1, Math.min(files.length, maxRows)),
            "--dtlc-count": `${countCh.full}ch`,
            "--dtlc-count-brief": `${countCh.brief}ch`,
          } as CSSProperties
        }
      >
        <div
          ref={scroller}
          data-slot="diff-timeline-scroll"
          className={cn(
            "relative overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:thin] rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            files.length > maxRows
              ? "max-h-[calc(var(--dtlc-row)*var(--dtlc-rows)-4px)] pb-3 [mask-image:linear-gradient(#000_calc(100%-20px),transparent)] [-webkit-mask-image:linear-gradient(#000_calc(100%-20px),transparent)]"
              : "max-h-[calc(var(--dtlc-row)*var(--dtlc-rows))]",
          )}
          data-more={files.length > maxRows ? "" : undefined}
          tabIndex={files.length > maxRows ? 0 : undefined}
          role={files.length > maxRows ? "region" : undefined}
          aria-label={files.length > maxRows ? `Files, ${files.length}` : undefined}
        >
          {editingIndex >= 0 && (
            <span
              className="absolute top-0 inset-x-0 h-[var(--dtlc-row)] rounded-md bg-muted/70 transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:animate-[fade-in_300ms_ease_both] motion-reduce:transition-none motion-reduce:animate-none"
              style={{ transform: `translateY(${editingIndex * 100}%)` }}
              aria-hidden="true"
            />
          )}
          {files.length === 0 && (
            <p className="m-0 p-0 flex items-center h-[var(--dtlc-row)] px-2.5 text-[12.5px] text-muted-foreground">
              {live ? "Files show up here as the agent edits them" : "No files changed"}
            </p>
          )}
          <ul
            className="m-0 p-0 relative grid auto-rows-[var(--dtlc-row)] min-h-[calc(var(--dtlc-row)*var(--dtlc-rows))] list-none"
            aria-label="Files"
          >
            {files.map((f) => {
              const mine = shown.filter((e) => e.file === f);
              if (!mine.length)
                return (
                  <li
                    key={f}
                    data-slot="diff-timeline-row"
                    className="grid grid-cols-[16px_minmax(0,0.9fr)_minmax(0,1fr)_var(--dtlc-count,72px)] items-center gap-x-2 px-2 rounded-md @max-[440px]:grid-cols-[16px_minmax(0,1fr)_minmax(0,0.7fr)_var(--dtlc-count-brief,64px)]"
                    aria-hidden="true"
                  />
                );
              const add = mine.reduce((n, e) => n + e.added, 0);
              const del = mine.reduce((n, e) => n + e.removed, 0);
              const { dir, name } = split(f);
              const on = (edit && edit.file === f) || hoverFile === f;
              const hasActiveEdit = on && !!edit && mine.includes(edit);
              return (
                <li
                  key={f}
                  data-slot="diff-timeline-row"
                  className={cn(
                    "grid grid-cols-[16px_minmax(0,0.9fr)_minmax(0,1fr)_var(--dtlc-count,72px)] items-center gap-x-2 px-2 rounded-md transition-opacity duration-200 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-backwards motion-reduce:transition-none motion-reduce:animate-none @max-[440px]:grid-cols-[16px_minmax(0,1fr)_minmax(0,0.7fr)_var(--dtlc-count-brief,64px)]",
                    (edit || hoverFile) && !on && "opacity-40",
                  )}
                  data-in=""
                  data-on={on ? "" : undefined}
                  data-now={live && lastEdit?.file === f ? "" : undefined}
                  onPointerEnter={() => setHoverFile(f)}
                  onPointerLeave={() => setHoverFile(null)}
                >
                  <FileGlyph file={f} />
                  <span
                    className="flex min-w-0 overflow-hidden text-[12.5px] leading-[18px] whitespace-nowrap text-ellipsis"
                    title={f}
                  >
                    <span className={cn(DIR_CLASS, "@max-[440px]:hidden")}>{dir}</span>
                    <span className={FILE_CLASS}>{name}</span>
                  </span>
                  <span className="flex items-center h-full min-w-0" aria-hidden="true">
                    <span
                      className="flex gap-0.5 h-1.5 min-w-1.5 origin-left transition-[width] duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:animate-[clip-reveal_700ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:transition-none motion-reduce:animate-none"
                      style={{ width: `${(Math.max(add + del, 1) / fileMax) * 100}%` }}
                    >
                      {mine.map((e, i) =>
                        e.added + e.removed === 0 ? (
                          <i
                            key={i}
                            className={cn(
                              "block flex-none w-1.5 h-full rounded-[2px] bg-muted-foreground/60 motion-safe:animate-[fade-in_400ms_ease_both] motion-reduce:animate-none",
                              hasActiveEdit && edit !== e && "opacity-30",
                            )}
                            data-kind="bin"
                            data-on={edit === e ? "" : undefined}
                            style={{ flexGrow: 0 }}
                          />
                        ) : (
                          <span
                            key={i}
                            className={cn(
                              "flex min-w-[3px] overflow-hidden rounded-[2px] transition-[flex-grow,opacity] duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:animate-[fade-in_600ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:transition-none motion-reduce:animate-none",
                              hasActiveEdit && edit !== e && "opacity-30",
                            )}
                            data-on={edit === e ? "" : undefined}
                            style={{ flexGrow: e.added + e.removed }}
                          >
                            {e.added > 0 && (
                              <i
                                className="block min-w-px h-full bg-success/75"
                                data-kind="add"
                                style={{ flexGrow: e.added }}
                              />
                            )}
                            {e.removed > 0 && (
                              <i
                                className="block min-w-px h-full bg-destructive/75"
                                data-kind="del"
                                style={{ flexGrow: e.removed }}
                              />
                            )}
                          </span>
                        ),
                      )}
                    </span>
                  </span>
                  <span className="flex justify-end gap-1.5 text-[12px] leading-4 font-medium whitespace-nowrap">
                    {add + del === 0 ? (
                      <span className="font-normal text-muted-foreground">binary</span>
                    ) : (
                      <>
                        <span
                          className={add ? "text-success" : "text-muted-foreground"}
                          data-kind="add"
                          data-zero={add ? undefined : ""}
                        >
                          <span className="@max-[440px]:hidden">{signed(add, "+")}</span>
                          <span className="hidden @max-[440px]:inline">{brief(add, "+")}</span>
                        </span>
                        <span
                          className={del ? "text-destructive" : "text-muted-foreground"}
                          data-kind="del"
                          data-zero={del ? undefined : ""}
                        >
                          <span className="@max-[440px]:hidden">{signed(del, "−")}</span>
                          <span className="hidden @max-[440px]:inline">{brief(del, "−")}</span>
                        </span>
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <footer
        data-slot="diff-timeline-foot"
        className="flex items-center gap-4 px-4 pt-1.5 pb-3.5 text-[12px] leading-4 text-muted-foreground @max-[440px]:gap-3"
      >
        <span
          className="inline-flex items-center gap-1.5 whitespace-nowrap before:content-[''] before:w-3 before:h-0.5 before:rounded-[1px] before:bg-success"
          data-kind="add"
        >
          Added
        </span>
        <span
          className="inline-flex items-center gap-1.5 whitespace-nowrap before:content-[''] before:w-3 before:h-0.5 before:rounded-[1px] before:bg-destructive"
          data-kind="del"
        >
          Removed
        </span>
        <span
          className="inline-flex items-center gap-1.5 whitespace-nowrap before:content-[''] before:w-3 before:h-0 before:border-t before:border-dashed before:border-muted-foreground/60"
          data-kind="net"
        >
          Net{" "}
          <b className="font-medium text-foreground">
            {net >= 0 ? signed(net, "+") : signed(-net, "−")}
          </b>
        </span>
      </footer>
    </section>
  );
}
