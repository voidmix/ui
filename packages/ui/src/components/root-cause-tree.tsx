"use client";

import { formatClock as clock } from "../internal/duration";
import { SmallSpinner as Spinner } from "../internal/inline-icons";
import { cva } from "class-variance-authority";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type CauseStatus = "open" | "checking" | "ruled-out" | "confirmed";

export type Evidence = {
  kind: string;
  source?: string;
  content: string;
};

export type Cause = {
  id: string;
  title: string;
  gate?: "and" | "or";
  status?: CauseStatus;
  verdict?: string;
  evidence?: Evidence;
  icon?: ReactNode;
  files?: string[];
  at?: number;
  children?: Cause[];
};

export type RootCauseTreeProps = {
  failure: Cause & { detail?: string };
  onAction?: (cause: Cause, action: "fix" | "retry") => void;
  formatTime?: (ms: number) => string;
  title?: string;
  className?: string;
};

const NODE_H = 84;
const GAP = 12;
const LEVEL = 44;
const RADIUS = 8;

const CARD_MIN = 150;
const CARD_MAX = 184;
// Leave room for the failure count between the status badges at system-font widths.
const ROOT_MIN = 220;

const TITLE_MAX = 232;
const ROOT_MAX = 300;

const CHROME = 10 + 18 + 7 + 10 + 2;

const hypotheses = (n: number) => `${n} ${n === 1 ? "hypothesis" : "hypotheses"}`;

const summary = (n: number, ruled: number, short: boolean) =>
  !n
    ? "No hypotheses yet"
    : short
      ? `${ruled}/${n} ruled out`
      : `${hypotheses(n)} · ${ruled} ruled out`;

type Placed = {
  c: Cause;
  depth: number;
  cx: number;
  y: number;
  w: number;
  parent?: Placed;
  kids: Placed[];
  path: boolean;
};

const widths = new Map<string, number>();
let ctx: CanvasRenderingContext2D | null | undefined;
const textWidth = (text: string, root: boolean) => {
  const key = `${root ? 1 : 0}${text}`;
  const known = widths.get(key);
  if (known !== undefined) return known;
  if (ctx === undefined)
    ctx =
      typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  let w = text.length * 7.4;
  if (ctx) {
    ctx.font = `500 13px Geist, Inter, system-ui, sans-serif`;
    w = ctx.measureText(text).width;
  }
  widths.set(key, w);
  return w;
};

function layout(root: Cause, fill = 0) {
  const rows: number[] = [];
  const measure = (c: Cause, depth: number) => {
    const need = Math.min(
      depth === 0 ? ROOT_MAX : TITLE_MAX,
      Math.ceil(textWidth(c.title, depth === 0) + (c.icon ? CHROME : CHROME - 25)),
    );
    rows[depth] = Math.max(rows[depth] ?? 0, need, depth === 0 ? ROOT_MIN : CARD_MIN);
    for (const k of c.children ?? []) measure(k, depth + 1);
  };
  measure(root, 0);

  const need = Math.max(...rows.slice(1));
  const card = fill ? Math.max(CARD_MIN, Math.min(fill, Math.max(CARD_MAX, need))) : need;
  for (let d = 1; d < rows.length; d++) rows[d] = card;

  const span = new Map<Cause, number>();
  const size = (c: Cause, depth: number): number => {
    const kids = c.children ?? [];
    const under =
      kids.reduce((n, k) => n + size(k, depth + 1), 0) + Math.max(0, kids.length - 1) * GAP;
    const w = Math.max(rows[depth], under);
    span.set(c, w);
    return w;
  };
  const width = size(root, 0);
  const all: Placed[] = [];
  const place = (c: Cause, depth: number, left: number, parent?: Placed): Placed => {
    const box = span.get(c)!;
    const p: Placed = {
      c,
      depth,
      cx: left + box / 2,
      y: depth * (NODE_H + LEVEL),
      w: rows[depth],
      parent,
      kids: [],
      path: false,
    };
    all.push(p);
    const kids = c.children ?? [];
    const under = kids.reduce((n, k) => n + span.get(k)!, 0) + Math.max(0, kids.length - 1) * GAP;
    let x = left + (box - under) / 2;
    for (const k of kids) {
      p.kids.push(place(k, depth + 1, x, p));
      x += span.get(k)! + GAP;
    }
    return p;
  };
  const top = place(root, 0, 0);

  for (const p of all) {
    if ((p.c.status ?? "open") !== "confirmed" || p.depth === 0) continue;
    for (let q: Placed | undefined = p; q; q = q.parent) q.path = true;
  }
  return { all, top, width, height: rows.length * (NODE_H + LEVEL) - LEVEL };
}

const edge = (p: Placed) => {
  const q = p.parent!;
  const x1 = p.cx;
  const y1 = p.y;
  const x2 = q.cx;
  const y2 = q.y + NODE_H;
  const bar = y2 + LEVEL * 0.62;
  if (Math.abs(x1 - x2) < 1) return `M${x1} ${y1}V${y2}`;
  const s = Math.sign(x2 - x1);
  const r = Math.min(RADIUS, Math.abs(x2 - x1) / 2, y1 - bar, bar - y2);
  return `M${x1} ${y1}V${bar + r}Q${x1} ${bar} ${x1 + s * r} ${bar}H${x2 - s * r}Q${x2} ${bar} ${x2} ${bar - r}V${y2}`;
};

const TreeMark = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M8 5.2v2.3M4 10.5V8.6h8v1.9"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.45"
    />
    <rect x="5.4" y="1.6" width="5.2" height="3.6" rx="1.2" fill="currentColor" />
    <circle cx="4" cy="12.4" r="1.9" fill="currentColor" />
    <circle cx="12" cy="12.4" r="1.9" fill="currentColor" />
  </svg>
);

const Glyph = ({ status }: { status: CauseStatus }) => {
  if (status === "checking") return <Spinner />;
  if (status === "ruled-out")
    return (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="block flex-none"
      >
        <path
          d="M18 6L6 18M6 6l12 12"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    );
  if (status === "confirmed")
    return (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="block flex-none"
      >
        <circle cx="12" cy="12" r="7" fill="currentColor" />
      </svg>
    );
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="block flex-none"
    >
      <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="2.4" />
    </svg>
  );
};

const Warning = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block flex-none"
  >
    <path
      d="M13.9248 21H10.0752C5.44476 21 3.12955 21 2.27636 19.4939C1.42317 17.9879 2.60736 15.9914 4.97574 11.9985L6.90057 8.75333C9.17559 4.91778 10.3131 3 12 3C13.6869 3 14.8244 4.91777 17.0994 8.75332L19.0243 11.9985C21.3926 15.9914 22.5768 17.9879 21.7236 19.4939C20.8704 21 18.5552 21 13.9248 21Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
    <path d="M12 9V13" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" />
    <path d="M12 16.8V17" stroke="currentColor" strokeLinecap="round" strokeWidth="2.6" />
  </svg>
);

const FileIcon = () => (
  <svg
    width="11"
    height="11"
    viewBox="0 0 12 12"
    fill="none"
    aria-hidden="true"
    className="block flex-none text-muted-foreground"
  >
    <path
      d="M2.4 1.9c0-.55.45-1 1-1h3.4l2.8 2.8v6.4c0 .55-.45 1-1 1H3.4c-.55 0-1-.45-1-1Z"
      fill="currentColor"
      opacity="0.45"
    />
    <path d="M6.8.9v1.9c0 .5.4.9.9.9h1.9Z" fill="currentColor" />
  </svg>
);

const FILE_CHIP_CLASS =
  "inline-flex items-center gap-1 min-w-0 h-[18px] ps-[5px] pe-1.5 rounded-[5px] bg-muted text-[11px] leading-4 text-foreground/75";

const TILE_CLASS =
  "grid flex-none place-items-center size-[18px] rounded-[5px] border border-border/60 bg-card shadow-xs transition-[filter,opacity] duration-300 motion-reduce:transition-none [&>svg]:block [&>svg]:size-[11px] [&>svg]:flex-none";

const GATE_CLASS =
  "h-4 px-[5px] rounded-[4px] border border-border/70 bg-card shadow-xs text-[11px] font-semibold leading-4 tracking-[0.5px] transition-[color,box-shadow,border-color] duration-300 motion-reduce:transition-none forced-colors:border-[CanvasText]";

const badgeVariants = cva(
  "inline-flex flex-none items-center h-4 px-[5px] rounded-[4px] text-[11px] font-medium leading-4 whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      kind: {
        failed: "bg-destructive-soft text-destructive",
        root: "bg-destructive-soft text-destructive motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none",
        found:
          "ms-auto bg-info-soft text-info motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-[260ms] motion-safe:delay-700 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none",
      },
    },
  },
);

const actionBtnVariants = cva(
  "inline-flex items-center h-6 px-2 rounded-sm text-[12px] font-medium cursor-pointer transition-[background-color,opacity,transform] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:active:scale-100 [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:px-2.5 [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[ButtonText]",
  {
    variants: {
      variant: {
        default: "border border-border/70 bg-card text-foreground shadow-xs hover:bg-muted/60",
        primary:
          "border border-transparent bg-primary text-primary-foreground shadow-none hover:opacity-88",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const base = (path: string) => path.split("/").filter(Boolean).pop() ?? path;

function Files({ files }: { files: string[] }) {
  return (
    <>
      <span className={FILE_CHIP_CLASS} title={files.join("\n")}>
        <FileIcon />
        <span className="truncate">{base(files[0])}</span>
      </span>
      {files.length > 1 && (
        <span className="flex-none text-[11px] leading-4 text-muted-foreground tabular-nums">
          +{files.length - 1}
        </span>
      )}
    </>
  );
}

const WORD: Record<CauseStatus, string> = {
  open: "Not checked",
  checking: "Checking",
  "ruled-out": "Ruled out",
  confirmed: "Confirmed",
};

export function RootCauseTree({
  failure,
  onAction,
  formatTime = clock,
  title = "Root cause",
  className,
}: RootCauseTreeProps) {
  const treeRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = treeRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const leaves = (c: Cause): number =>
    c.children?.length ? c.children.reduce((n, k) => n + leaves(k), 0) : 1;
  const columns = Math.max(1, leaves(failure));
  const fill = width ? Math.floor((width - (columns - 1) * GAP) / columns) : 0;
  const { all, top, width: needed, height } = layout(failure, fill);
  const narrow = width > 0 && width < needed;
  const offset = Math.max(0, ((width || needed) - needed) / 2);
  const hyps = all.filter((p) => p.depth > 0);
  const maxDepth = all.reduce((m, q) => Math.max(m, q.depth), 0);
  const status = (p: Placed) => p.c.status ?? "open";
  const ruled = hyps.filter((p) => status(p) === "ruled-out").length;
  const checking = hyps.some((p) => status(p) === "checking");
  const found = hyps.filter((p) => status(p) === "confirmed" && !p.kids.length);

  const solved = top.kids.some((p) => status(p) === "confirmed");
  const isRoot = (p: Placed) => status(p) === "confirmed" && !p.kids.length;

  const [picked, setPicked] = useState<string | null>(null);
  const shown =
    all.find((p) => p.c.id === picked) ??
    hyps.find((p) => status(p) === "checking") ??
    found[0] ??
    top;

  const [stop, setStop] = useState<string | null>(null);
  const current = all.find((p) => p.c.id === stop) ?? top;

  const focusCard = (p: Placed) => {
    setStop(p.c.id);
    treeRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(p.c.id)}"]`)?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const p = current;
    const order = all;
    const i = order.indexOf(p);

    const row = all.filter((q) => q.depth === p.depth).sort((a, b) => a.cx - b.cx);
    const k = row.indexOf(p);
    let to: Placed | undefined;
    if (e.key === "ArrowDown") to = narrow ? order[i + 1] : p.kids[0];
    else if (e.key === "ArrowUp") to = narrow ? order[i - 1] : p.parent;
    else if (e.key === "ArrowRight") to = narrow ? p.kids[0] : row[k + 1];
    else if (e.key === "ArrowLeft") to = narrow ? p.parent : row[k - 1];
    else if (e.key === "Home") to = order[0];
    else if (e.key === "End") to = order[order.length - 1];
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setPicked(picked === p.c.id ? null : p.c.id);
      return;
    } else if (e.key === "Escape" && picked) {
      e.preventDefault();
      setPicked(null);
      return;
    }
    if (!to) return;
    e.preventDefault();
    focusCard(to);
  };

  const card = (p: Placed) => {
    const st = status(p);
    const root = p.depth === 0;
    const isRuledOut = !root && st === "ruled-out";
    const isChecking = !root && st === "checking";
    const isSelected = shown === p;
    const isDim = !!picked && picked !== p.c.id;
    const hasFiles = !!p.c.files?.length;
    const label = root
      ? `${p.c.title}, failed${solved ? ", root cause found" : checking ? ", investigating" : ""}`
      : `${p.c.title}, ${isRoot(p) ? "root cause" : WORD[st].toLowerCase()}${p.kids.length ? `, ${(p.c.gate ?? "or") === "and" ? "all" : "any"} of ${p.kids.length} below` : ""}`;

    return (
      <div
        key={p.c.id}
        data-slot="root-cause-tree-card"
        role="treeitem"
        aria-level={p.depth + 1}
        aria-setsize={p.parent ? p.parent.kids.length : 1}
        aria-posinset={p.parent ? p.parent.kids.indexOf(p) + 1 : 1}
        aria-selected={isSelected}
        aria-description={label}
        tabIndex={current === p ? 0 : -1}
        data-id={p.c.id}
        data-status={root ? "failed" : st}
        data-root={root ? "" : undefined}
        data-path={p.path ? "" : undefined}
        data-dim={isDim ? "" : undefined}
        className={cn(
          "z-1 grid content-between gap-1.5 rounded-lg px-2.5 pt-2.5 pb-[9px] outline-none cursor-pointer transition-[box-shadow,background-color,border-color,opacity] duration-300 motion-reduce:transition-none focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring forced-colors:border forced-colors:border-[CanvasText] forced-colors:focus-visible:outline-[Highlight]",
          narrow
            ? cn(
                "relative h-auto min-h-[52px] py-[9px] ms-[calc(var(--ui-rctc-depth)*18px)]",
                !root &&
                  cn(
                    "grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-2",
                    "before:content-[''] before:absolute before:-top-1.5 before:bottom-1/2 before:-start-2.5 before:w-2 before:border-s-[1.5px] before:border-b-[1.5px] before:rounded-es-[6px]",
                    p.path
                      ? "before:border-[color-mix(in_srgb,var(--info)_55%,var(--card))] dark:before:border-info forced-colors:before:border-[Highlight]"
                      : "before:border-border forced-colors:before:border-[GrayText]",
                  ),
              )
            : "absolute h-[84px]",
          isRuledOut
            ? "border border-border/80 bg-transparent shadow-none"
            : cn(
                "border border-border/70 bg-card shadow-card [@media(hover:hover)]:hover:border-input/80 [@media(hover:hover)]:hover:shadow-md",
                isSelected && "border-input/80 shadow-md",
              ),
          isDim && "opacity-50",
        )}
        style={
          narrow
            ? ({ "--ui-rctc-depth": p.depth } as CSSProperties)
            : { left: offset + p.cx - p.w / 2, top: p.y, width: p.w }
        }
        onFocus={() => setStop(p.c.id)}
        onClick={() => setPicked(picked === p.c.id ? null : p.c.id)}
      >
        <span
          className={cn(
            "relative flex items-center gap-[7px] min-w-0",
            narrow ? "h-auto" : "h-[18px]",
            narrow && !root && "col-span-full",
          )}
        >
          {p.c.icon && (
            <span className={cn(TILE_CLASS, isRuledOut && "grayscale opacity-60")}>{p.c.icon}</span>
          )}
          <span
            className={cn(
              "min-w-0 line-clamp-1 [overflow-wrap:anywhere] text-[13px] font-medium leading-[18px] transition-colors duration-300 motion-reduce:transition-none",
              root
                ? "text-foreground"
                : isRuledOut
                  ? "text-muted-foreground"
                  : isChecking
                    ? "motion-safe:bg-[linear-gradient(90deg,var(--foreground)_0_40%,color-mix(in_srgb,var(--muted-foreground)_45%,transparent)_50%,var(--foreground)_60%_100%)] motion-safe:bg-[length:250%_100%] motion-safe:bg-clip-text motion-safe:text-transparent motion-safe:animate-[shimmer_900ms_linear_infinite] motion-reduce:bg-none motion-reduce:text-foreground forced-colors:bg-none forced-colors:text-[CanvasText]"
                    : "text-foreground/90",
            )}
            dir="auto"
            title={p.c.title}
          >
            {p.c.title}
          </span>
          {narrow && p.kids.length > 0 && (
            <span
              className={cn(
                GATE_CLASS,
                "static flex-none ms-auto",
                p.kids.some((k) => k.path)
                  ? "text-info forced-colors:text-[Highlight]"
                  : "text-muted-foreground",
              )}
            >
              {(p.c.gate ?? "or").toUpperCase()}
            </span>
          )}
        </span>
        <span
          className={cn(
            "flex items-center gap-1 min-w-0 h-[18px]",
            narrow && !hasFiles && "hidden",
          )}
        >
          {hasFiles ? <Files files={p.c.files!} /> : null}
        </span>
        <span
          className={cn(
            "flex items-center gap-[5px] min-w-0 h-[18px]",
            narrow && !root && hasFiles && "justify-end",
          )}
        >
          <span
            className={cn(
              "grid flex-none place-items-center w-2.5 h-4",
              root || st === "confirmed" ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {root ? <Warning /> : <Glyph status={st} />}
          </span>
          {root ? (
            <>
              <span className={badgeVariants({ kind: "failed" })} data-kind="failed">
                Failed
              </span>
              <span
                className="flex-1 min-w-0 truncate text-[11px] leading-4 text-muted-foreground"
                dir="auto"
              >
                {failure.detail}
              </span>
              {solved ? (
                <span className={badgeVariants({ kind: "found" })} data-kind="found" key="found">
                  Cause found
                </span>
              ) : checking ? (
                <span className="ms-auto truncate text-[11px] leading-4 text-muted-foreground tabular-nums">
                  Investigating
                </span>
              ) : null}
            </>
          ) : isRoot(p) ? (
            <span className={badgeVariants({ kind: "root" })} data-kind="root" key="root">
              Root cause
            </span>
          ) : (
            <span
              className="truncate text-[11px] leading-4 tabular-nums text-muted-foreground"
              data-status={st}
            >
              {WORD[st]}
              {st !== "open" &&
                st !== "checking" &&
                p.c.at !== undefined &&
                ` · ${formatTime(p.c.at)}`}
            </span>
          )}
        </span>
      </div>
    );
  };

  const st = status(shown);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelH, setPanelH] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    setPanelH(el.offsetHeight);
    const ro = new ResizeObserver(() => setPanelH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown.c.id]);
  const action = onAction && isRoot(shown);
  const shownDanger = shown === top || st === "confirmed";

  return (
    <div
      data-slot="root-cause-tree"
      className={cn(
        "relative box-border w-full font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased",
        className,
      )}
      data-narrow={narrow ? "" : undefined}
    >
      <header
        data-slot="root-cause-tree-head"
        className="flex items-center gap-2 min-w-0 px-0.5 pb-3.5"
      >
        <span className="grid flex-none place-items-center w-4 text-muted-foreground">
          <TreeMark />
        </span>
        <span className="flex-[0_1_auto] min-w-0 truncate font-medium text-foreground" dir="auto">
          {title}
        </span>
        <span
          data-slot="root-cause-tree-live"
          className={cn(
            "inline-flex flex-none items-center gap-1 h-[18px] ms-auto ps-1 pe-1.5 rounded-[4px] bg-info-soft text-[11px] font-medium leading-4 text-info whitespace-nowrap transition-opacity duration-200 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
            checking ? "opacity-100" : narrow ? "hidden opacity-0" : "opacity-0",
          )}
          data-on={checking ? "" : undefined}
          aria-hidden={checking ? undefined : true}
        >
          <Spinner />
          Investigating
        </span>
        <span
          className={cn(
            "text-[12px] leading-4 text-end text-muted-foreground tabular-nums whitespace-nowrap",
            narrow
              ? cn("flex-[0_1_auto] min-w-0 truncate", !checking && "ms-auto")
              : "flex-none min-w-[156px]",
          )}
          aria-live="polite"
        >
          {summary(hyps.length, ruled, narrow)}
        </span>
      </header>

      <div
        ref={treeRef}
        data-slot="root-cause-tree-canvas"
        className={cn("relative outline-none", narrow && "grid gap-1.5")}
        role="tree"
        aria-label={`Why ${failure.title}`}
        style={narrow ? undefined : { height }}
        onKeyDown={onKey}
      >
        {!narrow && width > 0 && (
          <svg
            data-slot="root-cause-tree-lines"
            className="pointer-events-none absolute top-0 left-0 block flex-none overflow-visible"
            width={width}
            height={height}
            aria-hidden="true"
          >
            {hyps.map((p) => (
              <path
                key={p.c.id}
                className={cn(
                  "fill-none stroke-border [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round] transition-[stroke] duration-300 motion-reduce:transition-none forced-colors:stroke-[GrayText]",
                  status(p) === "ruled-out" && "[stroke-dasharray:2_4]",
                )}
                data-status={status(p)}
                d={edge(p)}
                transform={`translate(${offset} 0)`}
              />
            ))}
            {hyps
              .filter((p) => p.path)
              .map((p) => (
                <path
                  key={`${p.c.id}:path`}
                  className="fill-none stroke-[color-mix(in_srgb,var(--info)_55%,var(--card))] dark:stroke-info [stroke-width:1.5] [stroke-linecap:round] [stroke-linejoin:round] [stroke-dasharray:1] [stroke-dashoffset:0] motion-safe:animate-[stroke-draw_520ms_cubic-bezier(0.32,0.72,0.24,1)_both] motion-reduce:animate-none forced-colors:stroke-[Highlight]"
                  d={edge(p)}
                  pathLength={1}
                  transform={`translate(${offset} 0)`}
                  style={{ animationDelay: `${(maxDepth - p.depth) * 380}ms` }}
                />
              ))}
          </svg>
        )}
        {!narrow &&
          width > 0 &&
          all
            .filter((p) => p.kids.length > 0)
            .map((p) => {
              const onPath = p.kids.some((k) => k.path);
              return (
                <span
                  key={`${p.c.id}:gate`}
                  data-slot="root-cause-tree-gate"
                  className={cn(
                    GATE_CLASS,
                    "absolute z-1 -translate-x-1/2 -translate-y-1/2",
                    onPath ? "text-info forced-colors:text-[Highlight]" : "text-muted-foreground",
                  )}
                  data-path={onPath ? "" : undefined}
                  style={{ left: offset + p.cx, top: p.y + NODE_H + LEVEL * 0.31 }}
                  title={
                    (p.c.gate ?? "or") === "and" ? "All of these together" : "Any one of these"
                  }
                >
                  {(p.c.gate ?? "or").toUpperCase()}
                </span>
              );
            })}
        {(narrow || width > 0) && all.map(card)}
      </div>

      <section
        data-slot="root-cause-tree-panel"
        className="mt-[18px] overflow-hidden rounded-panel border border-border/70 bg-card shadow-card transition-[height] duration-[280ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none forced-colors:border-[CanvasText]"
        aria-label="Evidence"
        aria-live="polite"
        data-status={shown === top ? "failed" : st}
        style={{ height: panelH }}
      >
        <div
          className="grid gap-2 px-3.5 py-3 motion-safe:animate-[fade-in_220ms_ease_both] motion-reduce:animate-none"
          ref={panelRef}
          key={shown.c.id}
        >
          <div className="flex items-start gap-1.5 min-w-0">
            {shown.c.icon ? (
              <span className={cn(TILE_CLASS, "mt-px")}>{shown.c.icon}</span>
            ) : (
              <span
                className={cn(
                  "mt-px grid flex-none place-items-center w-2.5 h-4",
                  shownDanger ? "text-destructive" : "text-muted-foreground",
                )}
              >
                {shown === top ? <Warning /> : <Glyph status={st} />}
              </span>
            )}
            <span
              className="flex-[0_1_auto] min-w-0 font-medium leading-5 text-foreground [overflow-wrap:anywhere]"
              dir="auto"
            >
              {shown.c.title}
            </span>
            {shown !== top && (
              <span className="flex-none ms-auto pt-0.5 text-[12px] leading-4 text-muted-foreground tabular-nums">
                {isRoot(shown) ? "Root cause" : WORD[st]}
                {shown.c.at !== undefined &&
                  st !== "open" &&
                  st !== "checking" &&
                  ` · ${formatTime(shown.c.at)}`}
              </span>
            )}
          </div>
          {shown.c.verdict ? (
            <p
              className="m-0 text-[12.5px] leading-[18px] text-foreground/80 [overflow-wrap:anywhere]"
              dir="auto"
            >
              {shown.c.verdict}
            </p>
          ) : (
            <p className="m-0 text-[12.5px] leading-[18px] text-muted-foreground [overflow-wrap:anywhere]">
              {shown === top
                ? solved
                  ? ""
                  : hyps.length
                    ? `${hypotheses(hyps.length)} to check.`
                    : "No hypotheses yet."
                : st === "checking"
                  ? "Checking this now…"
                  : "Not checked yet."}
            </p>
          )}
          {shown.c.files?.length ? (
            <ul className="flex flex-wrap gap-1 min-w-0 m-0 p-0 list-none" aria-label="Files">
              {shown.c.files.map((f, i) => (
                <li key={`${i}:${f}`} className={cn(FILE_CHIP_CLASS, "max-w-full")} title={f}>
                  <FileIcon />
                  <span className="truncate" dir="auto">
                    {f}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {shown.c.evidence && (
            <div className="grid gap-1 min-w-0">
              <span className="flex gap-1.5 text-[11px] font-medium leading-4 tracking-[0.5px] uppercase text-muted-foreground">
                {shown.c.evidence.kind}
                {shown.c.evidence.source && (
                  <span className="truncate normal-case tracking-normal text-muted-foreground">
                    {shown.c.evidence.source}
                  </span>
                )}
              </span>
              <pre
                data-slot="root-cause-tree-code"
                className="max-h-[112px] m-0 overflow-auto rounded-[7px] border border-border/70 bg-muted/45 px-2.5 py-2 font-mono text-[11.5px] leading-[17px] text-foreground whitespace-pre-wrap [overflow-wrap:anywhere] [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                tabIndex={0}
                aria-label={shown.c.evidence.kind}
              >
                {shown.c.evidence.content}
              </pre>
            </div>
          )}
          {action && (
            <div className="flex justify-end gap-1.5 pt-0.5">
              <button
                type="button"
                data-slot="root-cause-tree-retry"
                className={actionBtnVariants({ variant: "default" })}
                onClick={() => onAction(shown.c, "retry")}
              >
                Retry from here
              </button>
              <button
                type="button"
                data-slot="root-cause-tree-fix"
                className={actionBtnVariants({ variant: "primary" })}
                onClick={() => onAction(shown.c, "fix")}
              >
                Fix it
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
