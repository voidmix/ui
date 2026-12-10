"use client";

import { firstInitial as initial } from "../internal/identity";
import { cva } from "class-variance-authority";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type CursorAgent = {
  id: string;
  name: string;
  color?: string;
  avatar?: ReactNode;
  tint?: string;
  cost?: number;
};

export type DocBlock = {
  id: string;
  kind?: "title" | "heading" | "paragraph" | "item" | "code" | "image" | "table";
  text?: string;
  width?: number;
  ratio?: number;
  float?: "left" | "right";
  loading?: boolean;
  src?: string;
  alt?: string;
  rows?: DocBlock[][];
  addRow?: boolean;
  tone?: "gray" | "blue" | "green" | "amber";
};

export type DocTab = { id: string; label: string };

export type DocSuggestion = {
  id: string;
  agent: string;
  block: string;
  at: number;
  remove?: number;
  insert?: string;
  note?: string;
};

export type DocComment = {
  id: string;
  agent: string;
  block: string;
  at?: number;
  x?: number;
  y?: number;
  text: string;
  open?: boolean;
};

export type AgentCursor = {
  block: string;
  at?: number;
  in?: string;
  select?: number;
  point?: "center" | "corner";
  doing?: string;
  typing?: boolean;
  press?: boolean;
};

export type AgentCursorsProps = {
  agents: CursorAgent[];
  blocks: DocBlock[];
  suggestions?: DocSuggestion[];
  comments?: DocComment[];
  onResolveComment?: (comment: DocComment) => void;
  onReply?: (comment: DocComment, text: string) => void;
  cursors: Record<string, AgentCursor | null | undefined>;
  onAccept?: (suggestion: DocSuggestion) => void;
  onReject?: (suggestion: DocSuggestion) => void;
  onAcceptAll?: () => void;
  following?: string | null;
  onFollowingChange?: (agent: string | null) => void;
  height?: number;
  formatCost?: (amount: number) => string;
  tabs?: DocTab[];
  tab?: string;
  onTabChange?: (tab: string) => void;
  title?: string;
  className?: string;
};

export function acceptSuggestion(blocks: DocBlock[], suggestions: DocSuggestion[], id: string) {
  const s = suggestions.find((x) => x.id === id);
  if (!s) return { blocks, suggestions };
  const remove = s.remove ?? 0;
  const insert = s.insert ?? "";
  const shift = insert.length - remove;
  return {
    blocks: blocks.map(function write(b: DocBlock): DocBlock {
      if (b.id === s.block)
        return {
          ...b,
          text: (b.text ?? "").slice(0, s.at) + insert + (b.text ?? "").slice(s.at + remove),
        };
      return b.rows ? { ...b, rows: b.rows.map((row) => row.map(write)) } : b;
    }),
    suggestions: suggestions
      .filter((x) => x.id !== id)
      .map((x) => (x.block === s.block && x.at >= s.at + remove ? { ...x, at: x.at + shift } : x)),
  };
}

type Point = { x: number; y: number; h: number; free?: boolean };
type Box = { x: number; y: number; w: number; h: number };

const textOf = (el: Element | null) => {
  const n = el?.firstChild;
  return n && n.nodeType === 3 ? (n as Text) : null;
};

function locate(block: HTMLElement, at: number, inSuggestion?: string): [Text, number] | null {
  if (inSuggestion) {
    const el = block.querySelector(`[data-ins="${CSS.escape(inSuggestion)}"]`);
    if (el) {
      const t = textOf(el);
      if (t) return [t, Math.max(0, Math.min(at, t.length))];

      let before = el.previousElementSibling;
      if (before?.tagName === "WBR") before = before.previousElementSibling;
      const prev = textOf(before);
      if (prev) return [prev, prev.length];
      const next = textOf(el.nextElementSibling);
      if (next) return [next, 0];
    }
  }
  let best: [Text, number] | null = null;
  for (const seg of block.querySelectorAll<HTMLElement>("[data-from]")) {
    const t = textOf(seg);
    if (!t) continue;
    const from = Number(seg.dataset.from);
    if (at >= from && at <= from + t.length) {
      best = [t, at - from];
      if (at < from + t.length) break;
    }
  }
  return best;
}

function caret(node: Text, offset: number): DOMRect | null {
  const r = document.createRange();
  if (!node.length) return null;
  if (offset < node.length) {
    r.setStart(node, offset);
    r.setEnd(node, offset + 1);
    return r.getClientRects()[0] ?? null;
  }
  r.setStart(node, offset - 1);
  r.setEnd(node, offset);
  const rects = r.getClientRects();
  const b = rects[rects.length - 1];
  return b ? new DOMRect(b.right, b.top, 0, b.height) : null;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

const dollars = (n: number) =>
  n !== 0 && Math.abs(n) < 0.005 ? `${n < 0 ? "-" : ""}<$0.01` : usd.format(n);

const finite = (n?: number) => (typeof n === "number" && Number.isFinite(n) ? n : undefined);

const MAX_FACES = 6;

const EMPTY = "\u200B";

const pillVariants = cva(
  "inline-flex items-center h-5 px-[7px] rounded-[5px] text-[11.5px] font-medium @max-[480px]/agc:inline-block @max-[480px]/agc:h-auto @max-[480px]/agc:min-h-[18px] @max-[480px]/agc:py-[1px] @max-[480px]/agc:px-1.5 @max-[480px]/agc:text-[10.5px] @max-[480px]/agc:leading-4 @max-[480px]/agc:whitespace-normal forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      tone: {
        gray: "bg-muted text-muted-foreground",
        blue: "bg-info-soft text-info",
        green: "bg-success-soft text-success",
        amber: "bg-warning-soft text-warning",
      },
    },
    defaultVariants: {
      tone: "gray",
    },
  },
);

const popBtnVariants = cva(
  "inline-flex items-center h-7 px-2.5 m-0 border-0 rounded-sm font-sans text-[13px] font-medium cursor-pointer transition-[background-color,opacity] duration-[160ms] [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:px-3.5 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]",
  {
    variants: {
      primary: {
        true: "bg-primary text-primary-foreground shadow-none hover:opacity-[0.86]",
        false: "bg-card text-foreground shadow-xs hover:bg-muted",
      },
    },
    defaultVariants: {
      primary: false,
    },
  },
);

const handleVariants = cva(
  "absolute size-2 rounded-[2px] bg-card shadow-[0_0_0_1px_var(--agcc-c),0_1px_2px_rgba(0,0,0,0.16)] motion-safe:animate-[fade-in_160ms_ease_both]",
  {
    variants: {
      at: {
        tl: "-top-1 -left-1",
        tr: "-top-1 -right-1",
        bl: "-bottom-1 -left-1",
        br: "-right-1 -bottom-1",
      },
    },
  },
);

export function AgentCursors({
  agents,
  blocks,
  suggestions = [],
  comments = [],
  onResolveComment,
  onReply,
  cursors,
  onAccept,
  onReject,
  onAcceptAll,
  following: followingProp,
  onFollowingChange,
  height,
  tabs,
  tab,
  onTabChange,
  formatCost = dollars,
  title = "Untitled",
  className,
}: AgentCursorsProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [points, setPoints] = useState<Record<string, Point>>({});
  const [marks, setMarks] = useState<Record<string, Box[]>>({});
  const [notes, setNotes] = useState<Record<string, { x: number; y: number }>>({});

  const [pinH, setPinH] = useState<Record<string, number>>({});

  const [fit, setFit] = useState<Record<string, { w: number; h: number }>>({});

  const [pinOpen, setPinOpen] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const pinTimer = useRef(0);
  const [width, setWidth] = useState(0);
  const [sheetW, setSheetW] = useState(0);
  const [stageH, setStageH] = useState(0);

  const [clipR, setClipR] = useState(Infinity);
  const flags = useRef(new Map<string, HTMLElement>());
  const [flagW, setFlagW] = useState<Record<string, number>>({});
  const [innerFollow, setInnerFollow] = useState<string | null>(null);
  const following = followingProp !== undefined ? followingProp : innerFollow;
  const follow = (id: string | null) => {
    if (followingProp === undefined) setInnerFollow(id);
    onFollowingChange?.(id);
  };

  const [open, setOpen] = useState<{ id: string; box: Box } | null>(null);
  const closeTimer = useRef(0);

  const measure = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const outer = stage.getBoundingClientRect();
    const scale = stage.offsetWidth ? outer.width / stage.offsetWidth : 1;
    const rel = (b: DOMRect | DOMRectReadOnly): Box => ({
      x: (b.left - outer.left) / scale,
      y: (b.top - outer.top) / scale,
      w: b.width / scale,
      h: b.height / scale,
    });
    const r10 = (n: number) => Math.round(n * 10) / 10;
    const nextPoints: Record<string, Point> = {};
    const nextMarks: Record<string, Box[]> = {};
    for (const a of agents) {
      const c = cursors[a.id];
      if (!c) continue;
      const block = stage.querySelector<HTMLElement>(`[data-block="${CSS.escape(c.block)}"]`);
      if (!block) continue;

      const img =
        block.dataset.kind === "image"
          ? block.querySelector<HTMLElement>('[data-slot="agent-cursors-img"]')
          : null;
      if (img) {
        const b = rel(img.getBoundingClientRect());

        const at =
          c.point === "corner"
            ? { x: r10(b.x + b.w), y: r10(b.y + b.h), h: 0, free: true }
            : { x: r10(b.x + b.w * 0.55), y: r10(b.y + b.h * 0.5), h: 0, free: true };
        nextPoints[a.id] = at;

        if (c.point === "corner" && c.select) {
          const el = stage.querySelector<HTMLElement>(`[data-agent="${CSS.escape(a.id)}"]`);
          if (el) el.style.transform = `translate(${at.x}px, ${at.y}px)`;
        }
        continue;
      }
      const spot = locate(block, c.at ?? 0, c.in);
      const box = spot ? caret(...spot) : null;
      if (box) {
        const b = rel(box);
        nextPoints[a.id] = { x: r10(b.x), y: r10(b.y), h: r10(b.h) };
      }
      if (c.select && !c.in) {
        const from = locate(block, c.at ?? 0);
        const to = locate(block, (c.at ?? 0) + c.select);
        if (from && to) {
          const r = document.createRange();
          r.setStart(...from);
          r.setEnd(...to);

          const lines: Box[] = [];
          for (const rect of r.getClientRects()) {
            if (rect.width < 0.5) continue;
            const b = rel(rect);
            const line = lines.find((l) => Math.abs(l.y - b.y) < 3);
            if (line) {
              const right = Math.max(line.x + line.w, b.x + b.w);
              line.x = Math.min(line.x, b.x);
              line.w = right - line.x;
            } else lines.push({ ...b });
          }
          nextMarks[a.id] = lines.map((l) => ({
            x: Math.round(l.x),
            y: Math.round(l.y),
            w: Math.round(l.w),
            h: Math.round(l.h),
          }));
        }
      }
    }

    const sheetBox = sheetRef.current
      ? rel(sheetRef.current.getBoundingClientRect())
      : { x: 0, w: stage.offsetWidth };
    const nextNotes: Record<string, { x: number; y: number }> = {};
    for (const cm of comments) {
      const block = stage.querySelector<HTMLElement>(`[data-block="${CSS.escape(cm.block)}"]`);
      if (!block) continue;

      const spot = cm.at !== undefined ? locate(block, cm.at) : null;
      const letter = spot ? caret(...spot) : null;
      if (letter) {
        const l = rel(letter);
        nextNotes[cm.id] = { x: Math.round(l.x), y: Math.round(l.y + 3 + (cm.y ?? 0)) };
        continue;
      }
      const b = rel(block.getBoundingClientRect());
      nextNotes[cm.id] = {
        x: Math.round(sheetBox.x + sheetBox.w * Math.max(0, Math.min(1, cm.x ?? 0.9))),
        y: Math.round(b.y + (cm.y ?? 0)),
      };
    }
    const nextFit: Record<string, { w: number; h: number }> = {};
    for (const fig of stage.querySelectorAll<HTMLElement>("figure[data-fit]")) {
      if (getComputedStyle(fig).float === "none") continue;
      const beside = fig.nextElementSibling as HTMLElement | null;

      if (beside) {
        const r = document.createRange();
        r.selectNodeContents(beside);
        const first = r.getClientRects()[0];
        if (first && first.top >= fig.getBoundingClientRect().bottom - 1) continue;
      }
      if (beside && fig.dataset.block)
        nextFit[fig.dataset.block] = {
          w: Math.round(fig.offsetWidth),
          h: Math.max(48, Math.round(beside.offsetHeight)),
        };
    }
    const nextPinH: Record<string, number> = {};
    for (const cm of comments) {
      const body = stage.querySelector<HTMLElement>(
        `[data-comment="${CSS.escape(cm.id)}"] [data-slot="agent-cursors-pin-body"]`,
      );
      if (body) nextPinH[cm.id] = body.offsetHeight;
    }
    const same = <T,>(prev: T, next: T) =>
      JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
    setPoints((prev) => same(prev, nextPoints));
    setMarks((prev) => same(prev, nextMarks));
    setNotes((prev) => same(prev, nextNotes));
    setPinH((prev) => same(prev, nextPinH));
    setFit((prev) => same(prev, nextFit));
    setWidth(stage.offsetWidth);
    setSheetW(sheetRef.current?.offsetWidth ?? stage.offsetWidth);
    setStageH(stage.offsetHeight);
    let clip: HTMLElement | null = stage.parentElement;
    while (clip && clip !== document.body && getComputedStyle(clip).overflowX === "visible")
      clip = clip.parentElement;
    const right =
      clip && clip !== document.body ? clip.getBoundingClientRect().right : window.innerWidth;
    setClipR(Math.round((right - outer.left) / scale));
    const nextW: Record<string, number> = {};
    for (const [id, el] of flags.current) nextW[id] = el.offsetWidth;
    setFlagW((prev) => (JSON.stringify(prev) === JSON.stringify(nextW) ? prev : nextW));
  };
  const latest = useRef(measure);
  latest.current = measure;

  useLayoutEffect(() => {
    for (const card of stageRef.current?.querySelectorAll<HTMLElement>(
      '[data-slot="agent-cursors-table-card"]',
    ) ?? []) {
      const table = card.firstElementChild as HTMLElement | null;
      if (!table) continue;
      const h = `${table.offsetHeight}px`;
      if (card.style.height === h) continue;
      if (!card.style.height) {
        card.style.transition = "none";
        card.style.height = h;
        void card.offsetHeight;
        card.style.transition = "";
      } else card.style.height = h;
    }
  });

  useLayoutEffect(() => latest.current());
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const ro = new ResizeObserver(() => latest.current());
    ro.observe(stage);
    document.fonts?.ready.then(() => latest.current());
    let raf = 0;
    let until = 0;
    const loop = () => {
      latest.current();
      raf = performance.now() < until ? requestAnimationFrame(loop) : 0;
    };
    const onRun = (e: TransitionEvent) => {
      const el = e.target as HTMLElement;
      const slot = el.dataset?.slot;
      if (slot !== "agent-cursors-figure" && slot !== "agent-cursors-table-card") return;
      until = performance.now() + 900;
      if (!raf) raf = requestAnimationFrame(loop);
    };
    stage.addEventListener("transitionrun", onRun);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      stage.removeEventListener("transitionrun", onRun);
    };
  }, []);

  const present = agents.filter((a) => cursors[a.id] && points[a.id]).map((a) => a.id);
  const seen = useRef(new Set<string>());
  const [, rerender] = useState(0);
  const arriving = present.filter((id) => !seen.current.has(id));
  useEffect(() => {
    if (!arriving.length) {
      for (const id of [...seen.current]) if (!present.includes(id)) seen.current.delete(id);
      return;
    }
    const t = window.setTimeout(() => {
      arriving.forEach((id) => seen.current.add(id));
      rerender((n) => n + 1);
    }, 40);
    return () => window.clearTimeout(t);
  });

  const last = useRef<Record<string, Point>>({});
  Object.assign(last.current, points);

  const [announce, setAnnounce] = useState("");
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    const ids = new Set([...suggestions.map((s) => s.id), ...comments.map((c) => c.id)]);
    if (known.current) {
      const fresh = suggestions.find((s) => !known.current!.has(s.id));
      const note = comments.find((c) => !known.current!.has(c.id));
      const who = (id?: string) => agents.find((a) => a.id === id)?.name;
      if (fresh && who(fresh.agent))
        setAnnounce(`${who(fresh.agent)} suggests a change${fresh.note ? `: ${fresh.note}` : ""}`);
      else if (note && who(note.agent)) setAnnounce(`${who(note.agent)} is writing a comment`);
    }
    known.current = ids;
  }, [suggestions, comments, agents]);

  const show = (id: string, el: HTMLElement) => {
    window.clearTimeout(closeTimer.current);
    const stage = stageRef.current;
    if (!stage) return;
    const outer = stage.getBoundingClientRect();
    const scale = stage.offsetWidth ? outer.width / stage.offsetWidth : 1;
    const rects = el.getClientRects();
    const b = rects[rects.length - 1] ?? el.getBoundingClientRect();
    setOpen({
      id,
      box: {
        x: (b.left - outer.left) / scale,
        y: (b.top - outer.top) / scale,
        w: b.width / scale,
        h: b.height / scale,
      },
    });
  };
  const hide = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(null), 140);
  };
  const openSug = open ? suggestions.find((s) => s.id === open.id) : undefined;

  const popW = sheetW > 0 ? Math.min(260, sheetW) : 260;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(
    () => () => {
      window.clearTimeout(closeTimer.current);
      window.clearTimeout(pinTimer.current);
    },
    [],
  );

  const agentOf = (id: string) => agents.find((a) => a.id === id);
  const colorOf = (id: string) => agentOf(id)?.color;
  const nameOf = (id: string) => agentOf(id)?.name ?? "Agent";
  const mark = (a?: CursorAgent) =>
    a?.avatar ?? (
      <span className="text-[10px] font-medium leading-none text-[var(--agcc-c)]">
        {initial(a?.name ?? "?")}
      </span>
    );

  const textParts = (b: DocBlock) => {
    const text = b.text ?? "";
    const list = suggestions.filter((s) => s.block === b.id).sort((x, y) => x.at - y.at);
    const parts: ReactNode[] = [];
    let pos = 0;
    for (const s of list) {
      const at = Math.max(pos, Math.min(s.at, text.length));
      if (at > pos)
        parts.push(
          <span key={`t${pos}`} data-from={pos}>
            {text.slice(pos, at)}
          </span>,
        );
      const remove = Math.min(s.remove ?? 0, text.length - at);
      const style = { ["--agcc-c" as string]: colorOf(s.agent) } as CSSProperties;
      const events = {
        tabIndex: 0,
        onMouseEnter: (e: React.MouseEvent<HTMLElement>) => show(s.id, e.currentTarget),
        onMouseLeave: hide,
        onFocus: (e: React.FocusEvent<HTMLElement>) => show(s.id, e.currentTarget),
        onBlur: hide,
        "data-open": open?.id === s.id ? "" : undefined,
      };
      if (remove) {
        parts.push(
          <del
            key={`d${s.id}`}
            data-slot="agent-cursors-del"
            className="rounded-[3px] outline-none cursor-pointer text-muted-foreground/60 [text-decoration:line-through_1px_var(--agcc-c)] transition-colors duration-[160ms] [-webkit-box-decoration-break:clone] [box-decoration-break:clone] hover:bg-[color-mix(in_srgb,var(--agcc-c)_10%,transparent)] data-[open]:bg-[color-mix(in_srgb,var(--agcc-c)_10%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--agcc-c)_10%,transparent)] motion-reduce:transition-none"
            data-from={at}
            data-sug={s.id}
            style={style}
            {...events}
            aria-label={`${nameOf(s.agent)} suggests removing: ${text.slice(at, at + remove)}`}
          >
            {text.slice(at, at + remove)}
          </del>,
        );
      }

      if (remove && s.insert !== undefined) parts.push(<wbr key={`b${s.id}`} />);
      if (s.insert !== undefined) {
        parts.push(
          <ins
            key={`i${s.id}`}
            data-slot="agent-cursors-ins"
            className="py-px rounded-[3px] outline-none cursor-pointer bg-[color-mix(in_srgb,var(--agcc-c)_10%,transparent)] text-foreground [text-decoration:underline_1px_var(--agcc-c)] underline-offset-4 transition-colors duration-[160ms] [-webkit-box-decoration-break:clone] [box-decoration-break:clone] hover:bg-[color-mix(in_srgb,var(--agcc-c)_22%,transparent)] data-[open]:bg-[color-mix(in_srgb,var(--agcc-c)_22%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--agcc-c)_22%,transparent)] motion-safe:animate-[fade-in_300ms_ease_both] motion-reduce:transition-none"
            data-ins={s.id}
            data-sug={s.id}
            style={style}
            {...events}
            aria-label={`${nameOf(s.agent)} suggests adding: ${s.insert}`}
          >
            {s.insert}
          </ins>,
        );
      }
      pos = at + remove;
    }

    if (pos < text.length || !parts.length)
      parts.push(
        <span key={`t${pos}`} data-from={pos}>
          {text.slice(pos) || EMPTY}
        </span>,
      );
    return parts;
  };

  const holder = (blockId: string) =>
    agents.find((a) => cursors[a.id]?.block === blockId && cursors[a.id]?.select);

  const renderBlock = (b: DocBlock) => {
    const kind = b.kind ?? "paragraph";
    if (kind === "image") {
      const w = Math.max(0.2, Math.min(1, finite(b.width) ?? 1));
      const given = finite(b.ratio);
      const ratio = given && given > 0 ? given : 16 / 9;
      const fits = !!b.float && !(given && given > 0);
      const box = fits ? fit[b.id] : undefined;
      const by = holder(b.id);
      return (
        <figure
          key={b.id}
          data-slot="agent-cursors-figure"
          className={cn(
            "m-0 max-w-full transition-[width] duration-[620ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
            b.float === "left" &&
              "float-left mt-[var(--agcc-gap)] mr-6 mb-2 ml-0 @max-[480px]/sheet:float-none @max-[480px]/sheet:m-0 @max-[480px]/sheet:mb-3",
            b.float === "right" &&
              "float-right mt-[var(--agcc-gap)] mr-0 mb-2 ml-6 @max-[480px]/sheet:float-none @max-[480px]/sheet:m-0 @max-[480px]/sheet:mb-3",
          )}
          data-block={b.id}
          data-kind="image"
          data-float={b.float}
          data-fit={fits ? "" : undefined}
          style={{ width: `${w * 100}%` }}
        >
          <div
            data-slot="agent-cursors-img"
            className="relative grid w-full rounded-md bg-muted/65 transition-shadow duration-200 data-[held]:shadow-[0_0_0_1.5px_var(--agcc-c)] motion-reduce:transition-none [&_img]:size-full [&_img]:rounded-[inherit] [&_img]:object-cover motion-safe:[&_img]:animate-[fade-in_500ms_ease_both]"
            data-loading={b.loading ? "" : undefined}
            data-held={by ? "" : undefined}
            style={
              {
                ...(fits && box ? { height: box.h } : { aspectRatio: String(ratio) }),
                ["--agcc-c" as string]: by?.color,
              } as CSSProperties
            }
            role="img"
            aria-label={b.loading ? "Image loading" : b.alt || b.text || "Image"}
          >
            {b.loading || !b.src ? (
              <span
                className="block size-full rounded-[inherit] bg-[linear-gradient(100deg,color-mix(in_srgb,var(--foreground)_4%,transparent)_35%,color-mix(in_srgb,var(--foreground)_1.5%,transparent)_50%,color-mix(in_srgb,var(--foreground)_4%,transparent)_65%)] dark:bg-[linear-gradient(100deg,color-mix(in_srgb,var(--foreground)_5%,transparent)_35%,color-mix(in_srgb,var(--foreground)_10%,transparent)_50%,color-mix(in_srgb,var(--foreground)_5%,transparent)_65%)] bg-[length:300%_100%] motion-safe:animate-[shimmer_1600ms_linear_infinite]"
                aria-hidden="true"
              />
            ) : (
              <img src={b.src} alt="" draggable={false} />
            )}
            {by && (
              <>
                {(["tl", "tr", "bl", "br"] as const).map((h) => (
                  <span
                    key={h}
                    data-slot="agent-cursors-handle"
                    className={handleVariants({ at: h })}
                    data-at={h}
                    aria-hidden="true"
                  />
                ))}
                <span
                  data-slot="agent-cursors-size"
                  className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-[7px] rounded-[4px] bg-[var(--agcc-c)] text-[11px] font-medium leading-[18px] text-white whitespace-nowrap tabular-nums motion-safe:animate-[fade-in_160ms_ease_both]"
                  aria-hidden="true"
                >
                  {box
                    ? `${box.w * 2} × ${box.h * 2}`
                    : `${Math.round(1200 * w)} × ${Math.round((1200 * w) / ratio)}`}
                </span>
              </>
            )}
          </div>
          {b.text && (
            <figcaption
              className="mt-2 text-start text-[12px] leading-4 text-muted-foreground"
              dir="auto"
            >
              {b.text}
            </figcaption>
          )}
        </figure>
      );
    }
    if (kind === "table") {
      const [head, ...body] = b.rows ?? [];
      const cell = (c: DocBlock) =>
        c.tone ? (
          <span
            data-slot="agent-cursors-pill"
            className={pillVariants({ tone: c.tone })}
            data-tone={c.tone}
            data-block={c.id}
          >
            {textParts(c)}
          </span>
        ) : (
          <span data-slot="agent-cursors-cell" data-block={c.id}>
            {textParts(c)}
          </span>
        );
      return (
        <div
          key={b.id}
          data-slot="agent-cursors-table-card"
          className="overflow-hidden rounded-lg bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_0_rgb(0_0_0/0.4)] transition-[height] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
        >
          <table
            data-slot="agent-cursors-table"
            className="w-full border-collapse table-fixed text-[13px] leading-5 @max-[480px]/agc:text-[11.5px] @max-[480px]/agc:leading-4 @max-[340px]/agc:text-[11px]"
          >
            {head && (
              <thead>
                <tr>
                  {head.map((c, idx) => (
                    <th
                      key={c.id}
                      className={cn(
                        "h-10 px-3 border-t-0 border-l-0 text-start align-middle text-[12px] font-normal text-muted-foreground whitespace-nowrap overflow-hidden text-ellipsis @max-[480px]/agc:h-auto @max-[480px]/agc:py-2 @max-[480px]/agc:px-[5px] @max-[480px]/agc:text-[11px] @max-[480px]/agc:whitespace-normal @max-[480px]/agc:text-clip",
                        idx === 0 &&
                          "w-[38%] @max-[480px]/agc:w-[30%] @max-[480px]/agc:ps-[9px] @max-[340px]/agc:w-[28%]",
                      )}
                      title={c.text || undefined}
                    >
                      {cell(c)}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {body.map((row, i) => (
                <tr
                  key={row[0]?.id ?? i}
                  className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards"
                >
                  {row.map((c, idx) => (
                    <td
                      key={c.id}
                      className={cn(
                        "h-10 px-3 border-t-[0.5px] border-border border-l-0 text-start align-middle text-foreground whitespace-nowrap overflow-hidden text-ellipsis @max-[480px]/agc:h-auto @max-[480px]/agc:py-2 @max-[480px]/agc:px-[5px] @max-[480px]/agc:whitespace-normal @max-[480px]/agc:text-clip",
                        idx === 0 && "@max-[480px]/agc:ps-[9px]",
                      )}
                      title={c.text || undefined}
                    >
                      {cell(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {b.addRow && (
              <tfoot>
                <tr>
                  <td
                    colSpan={head?.length ?? 1}
                    className="h-10 px-1.5 border-t-[0.5px] border-border text-start align-middle"
                  >
                    <span
                      data-slot="agent-cursors-add"
                      className="inline-flex items-center gap-2 h-7 px-2 rounded-sm text-[13px] font-medium text-muted-foreground transition-[background-color,color,transform] duration-[140ms] data-[hover]:bg-muted/70 data-[hover]:text-foreground data-[pressed]:bg-muted data-[pressed]:scale-[0.97] motion-reduce:transition-none"
                      data-block={`${b.id}:add`}
                      data-hover={
                        agents.some((a) => cursors[a.id]?.block === `${b.id}:add`) ? "" : undefined
                      }
                      data-pressed={
                        agents.some(
                          (a) => cursors[a.id]?.block === `${b.id}:add` && cursors[a.id]?.press,
                        )
                          ? ""
                          : undefined
                      }
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <path d="M12 5v14M5 12h14" />
                      </svg>
                      <span data-from={0}>Add row</span>
                    </span>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      );
    }
    if (kind === "code") {
      return (
        <pre
          key={b.id}
          data-slot="agent-cursors-code"
          className="clear-both m-0 py-3 px-3.5 overflow-hidden rounded-md bg-muted/45 shadow-[inset_0_0_0_0.5px_var(--border)] font-mono text-[12px] leading-[19px] tracking-normal text-foreground whitespace-pre-wrap wrap-anywhere [&_code]:font-[inherit] forced-colors:border forced-colors:border-[CanvasText]"
          data-block={b.id}
        >
          <code>{textParts(b)}</code>
        </pre>
      );
    }
    const Tag = kind === "title" ? "h2" : kind === "heading" ? "h3" : kind === "item" ? "li" : "p";
    return (
      <Tag
        key={b.id}
        data-slot="agent-cursors-block"
        data-kind={kind}
        className={cn(
          "m-0 text-start whitespace-pre-line",
          kind === "title" &&
            "text-[20px] font-medium leading-7 tracking-[-0.01em] text-foreground max-[520px]:text-[19px] max-[520px]:leading-[26px]",
          kind === "heading" &&
            "clear-both text-[14.5px] font-medium leading-[22px] tracking-[-0.01em] text-foreground",
          kind === "item" && "marker:text-muted-foreground/60",
        )}
        data-block={b.id}
        dir="auto"
      >
        {textParts(b)}
      </Tag>
    );
  };

  const body: ReactNode[] = [];
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i].kind === "item") {
      const items: DocBlock[] = [];
      while (i < blocks.length && blocks[i].kind === "item") items.push(blocks[i++]);
      i--;
      body.push(
        <ul
          key={`l${items[0].id}`}
          data-slot="agent-cursors-list"
          className="clear-both m-0 ps-5 list-disc [&>li+li]:mt-1"
        >
          {items.map(renderBlock)}
        </ul>,
      );
    } else body.push(renderBlock(blocks[i]));
  }

  const here = agents.filter((a) => cursors[a.id]);
  const spent = agents.some((a) => finite(a.cost) !== undefined)
    ? agents.reduce((sum, a) => sum + (finite(a.cost) ?? 0), 0)
    : null;

  const maxFaces = width > 0 && width < 480 ? 3 : MAX_FACES;
  const lead = agents.slice(0, maxFaces - 1);
  const faces =
    agents.length <= maxFaces
      ? agents
      : following && !lead.some((a) => a.id === following)
        ? [...lead.slice(0, -1), ...agents.filter((a) => a.id === following)]
        : lead;
  const rest = agents.filter((a) => !faces.includes(a));

  const noteIds = new Set(comments.map((cm) => cm.id));
  const typing = here.filter((a) => cursors[a.id]?.typing).length;

  return (
    <div
      data-slot="agent-cursors"
      className={cn(
        "@container/agc relative box-border w-full font-sans text-[13px] font-normal leading-5 text-start text-foreground/75 antialiased [--agcc-gap:16px] [--agcc-c:var(--foreground)] [&_svg]:block [&_svg]:flex-none",
        className,
      )}
      data-following={following ?? undefined}
      data-fade={height ? "" : undefined}
      style={height ? ({ ["--agcc-height" as string]: `${height}px` } as CSSProperties) : undefined}
    >
      {tabs && tabs.length > 0 && (
        <div
          data-slot="agent-cursors-tabs"
          className="flex flex-wrap gap-1.5 mb-1.5"
          role="tablist"
          aria-label="Views"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              data-slot="agent-cursors-tab"
              className="max-w-full h-7 px-2.5 m-0 border-0 rounded-sm bg-muted font-sans text-[13px] font-medium text-muted-foreground whitespace-nowrap overflow-hidden text-ellipsis cursor-pointer transition-[background-color,color,box-shadow] duration-[160ms] [-webkit-tap-highlight-color:transparent] hover:text-foreground aria-selected:bg-card aria-selected:text-foreground aria-selected:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]"
              aria-selected={t.id === (tab ?? tabs[0].id)}
              onClick={() => onTabChange?.(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      <div data-slot="agent-cursors-stage" className="relative" ref={stageRef}>
        <div
          data-slot="agent-cursors-shade"
          className={cn(
            "pointer-events-none absolute inset-x-0 -inset-y-10",
            height &&
              "bottom-auto h-[calc(var(--agcc-height)+80px)] [mask:linear-gradient(#000_0,#000_calc(40px+var(--agcc-height)*0.5),transparent_calc(40px+var(--agcc-height)*0.97))] [-webkit-mask:linear-gradient(#000_0,#000_calc(40px+var(--agcc-height)*0.5),transparent_calc(40px+var(--agcc-height)*0.97))] [mask-clip:no-clip]",
          )}
          aria-hidden="true"
        >
          <span className="absolute inset-x-0 inset-y-10 rounded-[12px] shadow-[0_0_0_1px_var(--border),0_1px_2px_rgba(0,0,0,0.045),0_2px_10px_rgba(0,0,0,0.05)]" />
        </div>
        <div
          data-slot="agent-cursors-sheet"
          className={cn(
            "@container/sheet relative overflow-hidden rounded-[12px] bg-card forced-colors:border forced-colors:border-[CanvasText]",
            height &&
              "h-[var(--agcc-height)] [mask:linear-gradient(#000_0,#000_calc(var(--agcc-height)*0.5),transparent_calc(var(--agcc-height)*0.97))] [-webkit-mask:linear-gradient(#000_0,#000_calc(var(--agcc-height)*0.5),transparent_calc(var(--agcc-height)*0.97))]",
          )}
          ref={sheetRef}
        >
          <header
            data-slot="agent-cursors-bar"
            className="relative z-3 flex items-center gap-2 min-w-0 h-11 ps-3.5 pe-2.5 border-b-[0.5px] border-border @max-[480px]/agc:gap-1.5 @max-[480px]/agc:ps-3 @max-[480px]/agc:pe-2"
          >
            <span
              className="grid flex-none place-items-center text-muted-foreground @max-[480px]/agc:me-auto"
              aria-hidden="true"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2.5H7.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V7z" />
                <path d="M14 2.5V7h4.5M9 12.5h6M9 16h4" />
              </svg>
            </span>
            <span
              className="flex-1 min-w-0 overflow-hidden text-[13px] font-medium text-muted-foreground whitespace-nowrap text-ellipsis @max-[480px]/agc:hidden"
              title={title}
            >
              {title}
            </span>

            <div
              className="flex flex-none items-center"
              role="group"
              aria-label="Agents in this document"
            >
              {faces.map((a) => {
                const c = cursors[a.id];
                const isOn = following === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    data-slot="agent-cursors-face"
                    className={cn(
                      "group/face relative grid place-items-center size-6 ms-[3px] first:ms-0 p-0 border-0 rounded-full bg-card shadow-[0_0_0_1.5px_var(--card),inset_0_0_0_1px_var(--border)] cursor-pointer [-webkit-tap-highlight-color:transparent] transition-[transform,opacity,box-shadow] duration-[220ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] hover:z-1 hover:-translate-y-px aria-pressed:z-1 aria-pressed:-translate-y-px aria-pressed:bg-[var(--agcc-tint,color-mix(in_srgb,var(--agcc-c)_16%,var(--card)))] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring @max-[480px]/agc:ms-0.5 [@media(pointer:coarse)]:size-8 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]",
                      !c && "opacity-40",
                      c &&
                        "before:content-[''] before:absolute before:inset-0 before:rounded-full before:bg-[conic-gradient(from_0deg,transparent_0deg,transparent_60deg,var(--agcc-c)_360deg)] before:[-webkit-mask:radial-gradient(farthest-side,transparent_calc(100%-1.5px),#000_calc(100%-1px))] before:[mask:radial-gradient(farthest-side,transparent_calc(100%-1.5px),#000_calc(100%-1px))] motion-safe:before:animate-[spin_850ms_linear_infinite]",
                    )}
                    data-here={c ? "" : undefined}
                    data-typing={c?.typing ? "" : undefined}
                    aria-pressed={isOn}
                    aria-label={`${isOn ? "Stop following" : "Follow"} ${a.name}${c?.doing ? ` – ${c.doing}` : c ? "" : " (not in the document)"}`}
                    style={
                      {
                        ["--agcc-c" as string]: a.color,
                        ["--agcc-tint" as string]: a.tint,
                      } as CSSProperties
                    }
                    onClick={() => follow(isOn ? null : a.id)}
                  >
                    <span className="grid place-items-center size-3 [&_svg]:size-3">{mark(a)}</span>
                    <span
                      className="pointer-events-none absolute top-[calc(100%+8px)] -end-1.5 z-4 grid grid-cols-[minmax(0,1fr)] gap-px max-w-[240px] py-1 px-2 rounded-sm bg-primary text-start text-[12px] leading-4 text-primary-foreground whitespace-nowrap opacity-0 -translate-y-0.5 transition-[opacity,transform] duration-[140ms] group-hover/face:opacity-100 group-hover/face:translate-y-0 group-focus-visible/face:opacity-100 group-focus-visible/face:translate-y-0 motion-reduce:transition-none [&>*]:overflow-hidden [&>*]:text-ellipsis forced-colors:border forced-colors:border-[CanvasText]"
                      aria-hidden="true"
                    >
                      <b className="font-medium">{a.name}</b>
                      <span className="opacity-75">
                        {c?.doing ?? (c ? "In the document" : "Away")}
                      </span>
                    </span>
                  </button>
                );
              })}
              {rest.length > 0 && (
                <span
                  className="relative grid flex-none place-items-center w-auto min-w-6 h-6 ms-[3px] px-[5px] rounded-full bg-card shadow-[0_0_0_1.5px_var(--card),inset_0_0_0_1px_var(--border)] text-[10.5px] font-semibold leading-none text-muted-foreground tabular-nums cursor-default @max-[480px]/agc:ms-0.5"
                  title={rest.map((a) => a.name).join(", ")}
                  aria-label={`${rest.length} more: ${rest.map((a) => a.name).join(", ")}`}
                >
                  +{rest.length.toLocaleString("en-US")}
                </span>
              )}
            </div>

            <span className="flex-none text-[12px] leading-4 text-muted-foreground tabular-nums max-[520px]:hidden">
              {suggestions.length > 0
                ? `${suggestions.length.toLocaleString("en-US")} suggestion${suggestions.length === 1 ? "" : "s"}`
                : typing
                  ? `${typing.toLocaleString("en-US")} typing`
                  : `${here.length.toLocaleString("en-US")} here`}
              {spent !== null && (
                <b
                  className="ms-2 font-medium text-foreground transition-opacity duration-200 data-[zero]:opacity-35 motion-reduce:transition-none"
                  data-zero={spent === 0 ? "" : undefined}
                >
                  {formatCost(spent)}
                </b>
              )}
            </span>
            {onAcceptAll && (
              <button
                type="button"
                data-slot="agent-cursors-all"
                className="flex-none h-7 px-2.5 m-0 border-0 rounded-sm bg-primary font-sans text-[13px] font-medium text-primary-foreground cursor-pointer transition-opacity duration-[160ms] [-webkit-tap-highlight-color:transparent] hover:enabled:opacity-[0.86] disabled:opacity-20 disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring @max-[480px]/agc:px-[9px] @max-[480px]/agc:text-[12px] motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]"
                disabled={suggestions.length === 0}
                onClick={onAcceptAll}
              >
                Accept all
              </button>
            )}
          </header>

          <div className="absolute inset-0 z-0 pointer-events-none" aria-hidden="true">
            {agents.map((a) =>
              (marks[a.id] ?? []).map((m, i) => (
                <span
                  key={`${a.id}-${i}`}
                  data-slot="agent-cursors-mark"
                  className="absolute rounded-[3px] bg-[color-mix(in_srgb,var(--agcc-c)_16%,transparent)] transition-opacity duration-[220ms] data-[dim]:opacity-25 motion-safe:animate-[fade-in_220ms_ease_both] motion-reduce:transition-none"
                  data-dim={following && following !== a.id ? "" : undefined}
                  style={
                    {
                      left: m.x - 1,
                      top: m.y,
                      width: m.w + 2,
                      height: m.h,
                      ["--agcc-c" as string]: a.color,
                    } as CSSProperties
                  }
                />
              )),
            )}
          </div>
          <div
            data-slot="agent-cursors-text"
            className="relative z-1 pt-8 px-11 pb-11 text-[13.5px] leading-[22px] text-foreground/75 wrap-anywhere after:content-[''] after:block after:clear-both [&>*+*]:mt-[var(--agcc-gap)] [&>[data-kind=title]+*]:mt-3 [&>[data-kind=heading]:not(:first-child)]:mt-[calc(var(--agcc-gap)+10px)] [&>[data-kind=heading]+*]:mt-2 max-[520px]:pt-6 max-[520px]:px-5 max-[520px]:pb-8 @max-[480px]/agc:pt-[22px] @max-[480px]/agc:px-[18px] @max-[480px]/agc:pb-[30px] @max-[340px]/agc:px-3 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-2 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards"
            key={tab}
            onAnimationEnd={() => latest.current()}
          >
            {body}
          </div>
        </div>

        <div data-slot="agent-cursors-notes" className="absolute inset-0 z-4 pointer-events-none">
          {comments.map((cm) => {
            const a = agentOf(cm.agent);
            const at = notes[cm.id];
            if (!at) return null;
            const isOpen = !!cm.open || pinOpen === cm.id;

            const cardW = Math.min(248, Math.max(160, width - 16));
            const slide = isOpen ? Math.max(8 - at.x, Math.min(0, width - 8 - (at.x + cardW))) : 0;

            const up = stageH > 0 && at.y + 190 > stageH;
            const keep = () => window.clearTimeout(pinTimer.current);
            const close = () => {
              window.clearTimeout(pinTimer.current);
              pinTimer.current = window.setTimeout(
                () => setPinOpen((o) => (o === cm.id ? null : o)),
                160,
              );
            };
            return (
              <div
                key={cm.id}
                data-slot="agent-cursors-pin"
                className={cn(
                  "absolute size-0 pointer-events-auto [--agcc-pin:28px] motion-safe:animate-[fade-in_260ms_ease_both]",
                  isOpen && "z-1",
                )}
                data-comment={cm.id}
                data-open={isOpen ? "" : undefined}
                data-up={up ? "" : undefined}
                style={
                  {
                    left: at.x,
                    top: at.y,
                    ["--agcc-c" as string]: a?.color,
                    ["--agcc-pin-h" as string]: `${pinH[cm.id] ?? 120}px`,
                    ["--agcc-pin-w" as string]: `${cardW}px`,
                    ["--agcc-pin-x" as string]: `${slide}px`,
                  } as CSSProperties
                }
                onMouseEnter={() => {
                  keep();
                  setPinOpen(cm.id);
                }}
                onMouseLeave={close}
                onFocus={() => {
                  keep();
                  setPinOpen(cm.id);
                }}
                onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && close()}
              >
                <div
                  data-slot="agent-cursors-pin-box"
                  className={cn(
                    "absolute left-[var(--agcc-pin-x,0px)] overflow-hidden bg-primary text-primary-foreground [transition:left_340ms_cubic-bezier(0.32,0.72,0.24,1),width_340ms_cubic-bezier(0.32,0.72,0.24,1),height_340ms_cubic-bezier(0.32,0.72,0.24,1),border-radius_340ms_cubic-bezier(0.32,0.72,0.24,1),box-shadow_340ms_ease] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                    up ? "top-auto bottom-0" : "top-[calc(var(--agcc-pin)*-1)]",
                    isOpen
                      ? "w-[var(--agcc-pin-w,248px)] h-[var(--agcc-pin-h)] rounded-lg shadow-[0_0_0_1px_color-mix(in_srgb,var(--primary-foreground)_14%,transparent),0_16px_32px_-14px_rgba(0,0,0,0.4)]"
                      : "w-[var(--agcc-pin)] h-[var(--agcc-pin)] rounded-[14px_14px_14px_3px] shadow-[0_0_0_1px_color-mix(in_srgb,var(--primary-foreground)_14%,transparent),0_8px_20px_-8px_rgba(0,0,0,0.45)]",
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none absolute z-1 grid place-items-center [--ui-ink:var(--primary-foreground)] [transition:top_340ms_cubic-bezier(0.32,0.72,0.24,1),left_340ms_cubic-bezier(0.32,0.72,0.24,1),width_340ms_cubic-bezier(0.32,0.72,0.24,1),height_340ms_cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none [&_svg]:size-full",
                      isOpen ? "top-2.5 left-[11px] size-3" : "top-[7px] left-[7px] size-3.5",
                    )}
                  >
                    {mark(a)}
                  </span>
                  <button
                    type="button"
                    className={cn(
                      "absolute inset-0 z-2 m-0 p-0 border-0 rounded-[inherit] bg-transparent cursor-pointer [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                      isOpen && "pointer-events-none",
                    )}
                    aria-expanded={isOpen}
                    aria-label={`Comment from ${a?.name ?? "an agent"}: ${cm.text}`}
                    tabIndex={isOpen ? -1 : 0}
                  />
                  <div
                    data-slot="agent-cursors-pin-body"
                    className={cn(
                      "absolute left-0 grid grid-cols-[minmax(0,1fr)] gap-0.5 w-[var(--agcc-pin-w,248px)] py-[9px] ps-[11px] pe-[9px] motion-reduce:transition-none",
                      up ? "top-auto bottom-0" : "top-0",
                      isOpen
                        ? "opacity-100 transition-opacity duration-200 delay-[140ms]"
                        : "opacity-0 transition-opacity duration-[120ms]",
                    )}
                    role="group"
                    aria-label={`Comment from ${a?.name ?? "an agent"}`}
                    aria-hidden={!isOpen}
                  >
                    <div className="flex items-center gap-1.5 ps-[19px] text-[12px] leading-4 text-primary-foreground/50">
                      <b
                        className="min-w-0 overflow-hidden font-medium text-primary-foreground whitespace-nowrap text-ellipsis"
                        title={a?.name}
                      >
                        {a?.name}
                      </b>
                      <span className="flex-none ms-auto">now</span>
                    </div>
                    <p
                      className="m-0 text-start text-[13px] leading-5 text-primary-foreground/85 whitespace-pre-line wrap-anywhere"
                      data-block={cm.id}
                      dir="auto"
                    >
                      <span data-from={0}>{cm.text || EMPTY}</span>
                    </p>
                    {(onReply || onResolveComment) && (
                      <div className="flex gap-1.5 mt-1.5">
                        {onReply ? (
                          <input
                            className="flex-1 min-w-0 h-7 px-[9px] border-0 rounded-sm bg-primary-foreground/15 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--primary-foreground)_14%,transparent)] font-sans text-[13px] text-primary-foreground placeholder:text-primary-foreground/45 outline-none focus-visible:shadow-[0_0_0_1px_var(--ring),0_0_0_3px_color-mix(in_srgb,var(--ring)_40%,transparent)]"
                            value={pinOpen === cm.id ? reply : ""}
                            placeholder="Reply"
                            aria-label={`Reply to ${a?.name ?? "the agent"}`}
                            tabIndex={isOpen ? 0 : -1}
                            onChange={(e) => setReply(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && reply.trim()) {
                                onReply(cm, reply.trim());
                                setReply("");
                              }
                              if (e.key === "Escape") setPinOpen(null);
                            }}
                          />
                        ) : (
                          <span
                            className="flex-1 min-w-0 h-7 rounded-sm bg-primary-foreground/15"
                            aria-hidden="true"
                          />
                        )}
                        {onResolveComment && (
                          <button
                            type="button"
                            className="grid flex-none place-items-center size-7 m-0 p-0 border-0 rounded-sm bg-primary-foreground text-primary cursor-pointer transition-opacity duration-[160ms] [-webkit-tap-highlight-color:transparent] hover:opacity-[0.86] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none"
                            aria-label="Resolve"
                            title="Resolve"
                            tabIndex={isOpen ? 0 : -1}
                            onClick={() => {
                              setPinOpen(null);
                              onResolveComment(cm);
                            }}
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M5 12.5l4.5 4.5L19 7.5" />
                            </svg>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div
          data-slot="agent-cursors-layer"
          className="absolute inset-0 z-3 pointer-events-none"
          aria-hidden="true"
        >
          {agents.map((a) => {
            const c = cursors[a.id];
            const p = (c && points[a.id]) || last.current[a.id];
            if (!p) return null;
            const gone = !c || !points[a.id];
            const isArrive = !gone && arriving.includes(a.id);
            const isDrag = c?.point === "corner" && !!c.select;
            const isDim = !!(following && following !== a.id);
            const isInNote = !!(c && noteIds.has(c.block));
            const cost = finite(a.cost);
            const tags = cost !== undefined ? [formatCost(cost)] : [];

            const shift = Math.max(
              Math.min(0, 8 - (p.x + 16)),
              Math.min(0, clipR - 8 - (p.x + 16 + (flagW[a.id] ?? 0))),
            );

            const fade = height
              ? Math.max(0, Math.min(1, (height * 0.97 - p.y) / (height * 0.47)))
              : 1;
            return (
              <div
                key={a.id}
                data-slot="agent-cursors-cursor"
                className={cn(
                  "absolute top-0 left-0 will-change-transform motion-reduce:transition-none",
                  isArrive
                    ? "transition-none opacity-0"
                    : isDrag
                      ? "transition-opacity duration-[260ms]"
                      : c?.typing
                        ? "[transition:transform_110ms_linear,opacity_260ms_ease]"
                        : "[transition:transform_560ms_cubic-bezier(0.32,0.72,0.24,1),opacity_260ms_ease]",
                  gone ? "opacity-0" : isDim ? "opacity-[0.22]" : undefined,
                )}
                data-agent={a.id}
                data-gone={gone ? "" : undefined}
                data-arrive={isArrive ? "" : undefined}
                data-typing={c?.typing ? "" : undefined}
                data-free={p.free ? "" : undefined}
                data-in-note={isInNote ? "" : undefined}
                data-press={c?.press ? "" : undefined}
                data-drag={isDrag ? "" : undefined}
                data-dim={isDim ? "" : undefined}
                style={
                  {
                    transform: `translate(${p.x}px, ${p.y}px)`,
                    ["--agcc-c" as string]: a.color,
                    ["--agcc-h" as string]: `${p.h}px`,
                    ["--agcc-shift" as string]: `${shift}px`,
                  } as CSSProperties
                }
              >
                <div
                  className={cn(
                    "transition-opacity duration-[260ms] motion-reduce:transition-none",
                    !gone &&
                      !isArrive &&
                      "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards",
                  )}
                  style={fade < 1 ? { opacity: fade } : undefined}
                >
                  <span
                    className={cn(
                      "absolute top-0 -left-[0.75px] w-[1.5px] h-[var(--agcc-h,18px)] rounded-[1px] bg-[var(--agcc-c)]",
                      p.free && "hidden",
                      !c?.typing && "motion-safe:animate-[blink_1100ms_steps(1,end)_infinite]",
                    )}
                  />
                  <svg
                    className={cn(
                      "absolute z-1 w-[17px] h-[21px] overflow-visible origin-[2px_1px] [filter:drop-shadow(0_1px_3px_rgba(0,0,0,0.2))] transition-transform duration-[140ms] motion-reduce:transition-none [&_path]:fill-[var(--agcc-c)] [&_path]:stroke-card [&_path]:[stroke-width:1.4] [&_path]:[paint-order:stroke]",
                      p.free
                        ? "top-[-0.55px] left-[-2.05px]"
                        : "top-[calc(var(--agcc-h,18px)-6px)] left-0",
                      c?.press && "scale-[0.82]",
                    )}
                    viewBox="-2.186 -0.256 18.514 22.277"
                  >
                    <path
                      transform="rotate(21.37)"
                      d="M13.92 4.07c1.69.66 3.03 1.18 3.94 1.68.46.25.87.53 1.16.86.31.35.51.79.48 1.29-.03.51-.27.92-.62 1.23-.33.3-.77.53-1.25.74-.96.4-2.36.78-4.12 1.26-.56.15-.98.27-1.26.37-.26.1-.38.18-.47.27-.09.09-.17.21-.27.47-.1.28-.22.7-.37 1.26-.48 1.76-.86 3.16-1.26 4.12-.2.49-.44.93-.74 1.25-.32.35-.72.6-1.23.62-.51.03-.94-.17-1.29-.48-.33-.29-.61-.7-.86-1.16-.5-.91-1.02-2.25-1.68-3.94L1.66 7.76C.96 5.99.41 4.59.16 3.51-.09 2.44-.12 1.39.63.63 1.39-.12 2.44-.09 3.51.16c1.08.25 2.48.8 4.25 1.5l6.16 2.41Z"
                    />
                  </svg>
                  <span
                    data-slot="agent-cursors-flag"
                    className={cn(
                      "absolute grid grid-cols-[minmax(0,1fr)] w-max max-w-[min(260px,calc(100cqw-16px))] py-[5px] px-[9px] border-b border-transparent rounded-md [background:linear-gradient(var(--primary),var(--primary))_padding-box,linear-gradient(90deg,var(--ui-pink),var(--ui-violet)_55%,var(--info))_border-box] shadow-[0_8px_18px_-8px_color-mix(in_srgb,var(--ui-pink)_50%,transparent),6px_8px_18px_-8px_color-mix(in_srgb,var(--info)_50%,transparent),0_2px_6px_-2px_rgba(0,0,0,0.3)] text-[12px] font-medium leading-4 text-primary-foreground whitespace-nowrap @max-[480px]/agc:py-[3px] @max-[480px]/agc:px-[7px] @max-[480px]/agc:rounded-[7px] @max-[480px]/agc:text-[11px] @max-[480px]/agc:leading-[14px] forced-colors:border forced-colors:border-[CanvasText]",
                      p.free
                        ? "top-[19px] left-[calc(13px+var(--agcc-shift,0px))]"
                        : "top-[calc(var(--agcc-h,18px)+13px)] left-[calc(15px+var(--agcc-shift,0px))]",
                      isInNote && "opacity-0",
                    )}
                    ref={(el) => {
                      if (el) flags.current.set(a.id, el);
                      else flags.current.delete(a.id);
                    }}
                  >
                    <span className="flex items-center gap-3 min-w-0 @max-[480px]/agc:gap-2">
                      <span className="min-w-0 overflow-hidden text-ellipsis" dir="auto">
                        {a.name}
                      </span>
                      {tags.length > 0 && (
                        <span className="flex flex-none gap-1 ms-auto">
                          {tags.map((t, i) => (
                            <span
                              key={i}
                              className="px-[5px] rounded-[4px] bg-primary-foreground/15 text-[10.5px] font-medium leading-4 tabular-nums @max-[480px]/agc:px-1 @max-[480px]/agc:text-[10px] @max-[480px]/agc:leading-[14px]"
                            >
                              {t}
                            </span>
                          ))}
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        "block overflow-hidden [transition:max-height_320ms_cubic-bezier(0.32,0.72,0.24,1),opacity_200ms_ease,margin-top_320ms_cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                        c?.doing && !isDim
                          ? "max-h-[18px] mt-px opacity-[0.88]"
                          : "max-h-0 opacity-0",
                      )}
                      data-on={c?.doing ? "" : undefined}
                    >
                      <span className="block w-max max-w-full overflow-hidden text-ellipsis text-[11.5px] font-normal whitespace-nowrap @max-[480px]/agc:text-[10.5px]">
                        {c?.doing ?? ""}
                      </span>
                    </span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {open && openSug && (
          <div
            data-slot="agent-cursors-pop"
            className="absolute z-5 grid gap-1 w-[260px] p-2.5 rounded-lg border-0 bg-popover shadow-[0_0_0_0.5px_var(--border),0_12px_28px_-10px_rgb(0_0_0/0.18),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards forced-colors:border forced-colors:border-[CanvasText]"
            role="dialog"
            aria-label={`Suggestion from ${nameOf(openSug.agent)}`}
            style={
              {
                left: Math.max(0, Math.min(open.box.x, sheetW - popW)),
                top: open.box.y + open.box.h + 6,
                width: popW,
                ["--agcc-c" as string]: colorOf(openSug.agent),
              } as CSSProperties
            }
            onMouseEnter={() => window.clearTimeout(closeTimer.current)}
            onMouseLeave={hide}
            onFocus={() => window.clearTimeout(closeTimer.current)}
            onBlur={hide}
          >
            <div className="flex items-center gap-1.5 text-[12px] leading-4 text-muted-foreground">
              <span className="grid flex-none place-items-center size-3 [&_svg]:size-full">
                {mark(agentOf(openSug.agent))}
              </span>
              <b
                className="min-w-0 overflow-hidden font-medium text-popover-foreground whitespace-nowrap text-ellipsis"
                title={nameOf(openSug.agent)}
              >
                {nameOf(openSug.agent)}
              </b>
              <span className="flex-none">
                {openSug.remove && openSug.insert
                  ? "suggests a rewrite"
                  : openSug.remove
                    ? "suggests removing"
                    : "suggests adding"}
              </span>
            </div>
            {openSug.note && (
              <p
                className="m-0 text-start text-[13px] leading-5 text-muted-foreground wrap-anywhere"
                dir="auto"
              >
                {openSug.note}
              </p>
            )}
            <div className="flex justify-end gap-1.5 mt-0.5">
              {onReject && (
                <button
                  type="button"
                  className={popBtnVariants({ primary: false })}
                  onClick={() => {
                    setOpen(null);
                    onReject(openSug);
                  }}
                >
                  Reject
                </button>
              )}
              {onAccept && (
                <button
                  type="button"
                  className={popBtnVariants({ primary: true })}
                  onClick={() => {
                    setOpen(null);
                    onAccept(openSug);
                  }}
                >
                  Accept
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}
