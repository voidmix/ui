"use client";
import { useSchedule } from "../internal/use-schedule";

import { useEffect, useMemo, useRef, useState } from "react";
import { getEventTarget } from "../lib/dom";
import { cn } from "../lib/utils";
import { useSmoothHeight } from "../internal/use-smooth-height";

export type CommentAuthor = { name: string; avatar?: string };

export type PanelComment = {
  id: string;
  author: CommentAuthor;
  createdAt: Date | number;
  text: string;
};

export type CommentsPanelProps = {
  comments: PanelComment[];
  currentUser: CommentAuthor;
  title?: string;
  onRunEdit?: (comment: PanelComment) => Promise<void> | void;
  onAdd?: (comment: PanelComment) => void;
  onClose?: () => void;
  className?: string;
};

type Tab = "all" | "questions" | "edits";
type EditState = "idle" | "running" | "done";

const isEdit = (c: PanelComment) => /^\/edit\b\s*\S/i.test(c.text.trim());
const isQuestion = (c: PanelComment) => !isEdit(c) && c.text.trim().endsWith("?");

function ago(time: number, now: number) {
  const s = Math.max(0, Math.round((now - time) / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  if (d < 365) return `${Math.round(d / 30)}mo ago`;
  return `${Math.round(d / 365)}y ago`;
}

const count = new Intl.NumberFormat("en");

const ICON_BTN =
  "grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground/75 transition-colors duration-150 hover:bg-muted/45 hover:text-foreground aria-expanded:bg-muted/45 aria-expanded:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-9 [-webkit-tap-highlight-color:transparent]";

export function CommentsPanel({
  comments: initial,
  currentUser,
  title = "Comments",
  onRunEdit,
  onAdd,
  onClose,
  className,
}: CommentsPanelProps) {
  const schedule = useSchedule();

  const [comments, setComments] = useState(initial);
  const [tab, setTab] = useState<Tab>("all");
  const [newest, setNewest] = useState(true);
  const [menu, setMenu] = useState(false);
  const [edits, setEdits] = useState<Record<string, EditState>>({});
  const [resolved, setResolved] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const menuRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const morphRef = useSmoothHeight(listRef);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent) =>
      !menuRef.current?.contains(getEventTarget(e) as Node) && setMenu(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const open = comments.filter((c) => !resolved.has(c.id));
  const pendingEdits = open.filter((c) => isEdit(c) && edits[c.id] !== "done").length;
  const counts = {
    all: open.length,
    questions: open.filter(isQuestion).length,
    edits: pendingEdits,
  };

  const shown = useMemo(() => {
    const list = comments.filter(
      (c) => tab === "all" || (tab === "questions" ? isQuestion(c) : isEdit(c)),
    );
    return [...list].sort((a, b) => (+b.createdAt - +a.createdAt) * (newest ? 1 : -1));
  }, [comments, tab, newest]);

  const run = async (c: PanelComment) => {
    setEdits((e) => ({ ...e, [c.id]: "running" }));
    try {
      await (onRunEdit ? onRunEdit(c) : new Promise<void>((r) => schedule.delay(r, 1100)));
      setEdits((e) => ({ ...e, [c.id]: "done" }));
    } catch {
      setEdits((e) => ({ ...e, [c.id]: "idle" }));
    }
  };

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    const comment: PanelComment = {
      id: `c-${Date.now()}`,
      author: currentUser,
      createdAt: Date.now(),
      text,
    };
    setComments((list) => [comment, ...list]);
    setDraft("");
    setTab("all");
    setNewest(true);
    setNow(Date.now());
    onAdd?.(comment);
    schedule.frame(() => listRef.current?.scrollTo({ top: 0, behavior: "smooth" }));
  };

  return (
    <section
      data-slot="comments-panel"
      aria-label={title}
      className={cn(
        "@container relative box-border flex w-full max-w-[400px] flex-col rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground antialiased shadow-xs [-webkit-tap-highlight-color:transparent] forced-colors:border-[CanvasText]",
        className,
      )}
    >
      <header
        data-slot="comments-panel-head"
        className="flex items-center justify-between gap-3 pt-3 pe-3 pb-0 ps-4 @max-[360px]:ps-3.5"
      >
        <h3
          data-slot="comments-panel-title"
          className="m-0 min-w-0 wrap-anywhere text-[15px] leading-6 font-medium text-foreground"
          title={title}
          dir="auto"
        >
          {title}
        </h3>
        {onClose && (
          <button
            type="button"
            data-slot="comments-panel-close"
            className={ICON_BTN}
            aria-label={`Close ${title.toLowerCase()}`}
            onClick={onClose}
          >
            <Icon d={icons.close} />
          </button>
        )}
      </header>

      <div
        data-slot="comments-panel-bar"
        className="flex items-center justify-between gap-2 border-b border-border/70 pt-2.5 pe-3 pb-3 ps-4 @max-[360px]:pe-2.5 @max-[360px]:ps-3.5"
      >
        <div
          data-slot="comments-panel-tabs"
          className="flex min-w-0 gap-2 @max-[360px]:gap-1"
          role="tablist"
          aria-label="Filter comments"
        >
          {(["all", "questions", "edits"] as Tab[]).map((t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                role="tab"
                data-slot="comments-panel-tab"
                aria-selected={active}
                className="inline-flex flex-none cursor-pointer items-center gap-1.5 rounded-sm border border-border/70 bg-transparent px-2.5 py-1 text-[13px] leading-5 font-medium whitespace-nowrap text-muted-foreground transition-colors duration-100 hover:bg-muted/45 aria-selected:bg-muted aria-selected:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[360px]:px-2 [@media(hover:none)_and_(pointer:coarse)]:px-3 [@media(hover:none)_and_(pointer:coarse)]:py-1.5 [-webkit-tap-highlight-color:transparent] forced-colors:aria-selected:border-[Highlight]"
                onClick={() => setTab(t)}
              >
                {{ all: "All", questions: "Questions", edits: "Edits" }[t]}
                {t === "edits" && counts.edits > 0 && (
                  <span
                    key={counts.edits}
                    data-slot="comments-panel-count"
                    className={cn(
                      "-me-1 inline-grid h-4 min-w-4 place-items-center rounded-[5px] px-1 text-[11px] leading-4 font-medium tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[220ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
                      active
                        ? "bg-card text-foreground ring-1 ring-border/70"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {count.format(counts.edits)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div data-slot="comments-panel-sort" className="relative flex-none" ref={menuRef}>
          <button
            type="button"
            data-slot="comments-panel-sort-trigger"
            className={ICON_BTN}
            aria-label="Sort comments"
            aria-haspopup="menu"
            aria-expanded={menu}
            onClick={() => setMenu((m) => !m)}
          >
            <Icon d={icons.sort} />
          </button>
          {menu && (
            <div
              data-slot="comments-panel-menu"
              role="menu"
              className="absolute end-0 top-[calc(100%+6px)] z-10 grid min-w-[160px] origin-top-right [&:dir(rtl)]:origin-top-left gap-0.5 rounded-lg border border-border/80 bg-popover p-1 shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[180ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText]"
            >
              {[
                { label: "Newest first", value: true },
                { label: "Oldest first", value: false },
              ].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  role="menuitemradio"
                  data-slot="comments-panel-menu-item"
                  aria-checked={newest === o.value}
                  className="flex h-7 cursor-pointer items-center justify-between gap-3 rounded-sm border-0 bg-transparent pe-2 ps-2.5 text-start text-[13px] leading-5 text-popover-foreground transition-colors duration-100 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9"
                  onClick={() => {
                    setNewest(o.value);
                    setMenu(false);
                  }}
                >
                  {o.label}
                  {newest === o.value && (
                    <Icon d={icons.check} className="text-info [stroke-width:1.4]" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div
        data-slot="comments-panel-morph"
        ref={morphRef}
        className="overflow-hidden data-[smooth]:transition-[height] data-[smooth]:duration-[380ms] data-[smooth]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:data-[smooth]:transition-none"
      >
        <ul
          data-slot="comments-panel-list"
          ref={listRef}
          aria-live="polite"
          className="m-0 max-h-[var(--ui-cpc-max-height,360px)] list-none overflow-y-auto p-0 [scrollbar-width:thin]"
        >
          {shown.length === 0 && (
            <li
              data-slot="comments-panel-empty"
              className="px-4 py-7 text-center text-[13px] leading-5 text-muted-foreground"
            >
              {tab === "questions"
                ? "No open questions."
                : tab === "edits"
                  ? "No edits to run."
                  : "No comments yet."}
            </li>
          )}
          {shown.map((c) => {
            const edit = isEdit(c);
            const state = edits[c.id] ?? "idle";
            const isResolved = resolved.has(c.id);
            return (
              <li
                key={c.id}
                data-slot="comments-panel-item"
                data-resolved={isResolved || undefined}
                className="group/item border-t border-border/70 px-4 pt-3 pb-3.5 transition-opacity duration-[220ms] ease-out first:border-t-0 data-[resolved]:opacity-50 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both motion-reduce:transition-none @max-[360px]:px-3.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Avatar author={c.author} />
                  <span
                    className="min-w-0 truncate text-[13px] leading-5 font-medium text-foreground"
                    title={c.author.name}
                    dir="auto"
                  >
                    {c.author.name}
                  </span>
                  <time
                    className="ms-auto flex-none text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums"
                    dateTime={new Date(c.createdAt).toISOString()}
                  >
                    {ago(+c.createdAt, now)}
                  </time>
                  <button
                    type="button"
                    data-slot="comments-panel-resolve"
                    className="grid size-6 -my-0.5 -me-1 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground/75 opacity-0 transition-[opacity,background-color,color] duration-150 group-hover/item:opacity-100 hover:bg-muted/45 hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-pressed:bg-success-soft aria-pressed:text-success aria-pressed:opacity-100 motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:-my-1.5 [@media(hover:none)_and_(pointer:coarse)]:-me-1.5 [@media(hover:none)_and_(pointer:coarse)]:size-8 [@media(hover:none)_and_(pointer:coarse)]:opacity-100 [-webkit-tap-highlight-color:transparent]"
                    aria-pressed={isResolved}
                    aria-label={isResolved ? "Reopen comment" : "Resolve comment"}
                    title={isResolved ? "Reopen" : "Resolve"}
                    onClick={() =>
                      setResolved((r) => {
                        const next = new Set(r);
                        if (next.has(c.id)) next.delete(c.id);
                        else next.add(c.id);
                        return next;
                      })
                    }
                  >
                    <Icon d={icons.resolve} />
                  </button>
                </div>

                <p
                  data-slot="comments-panel-text"
                  className={cn(
                    "ms-7 mt-1.5 mb-0 text-start text-[13px] leading-5 whitespace-pre-line text-foreground/90 [overflow-wrap:anywhere] @max-[300px]:ms-0",
                    isResolved && "line-through decoration-muted-foreground/45",
                  )}
                  dir="auto"
                >
                  {edit ? (
                    <>
                      <span className="font-medium text-muted-foreground">/Edit</span>{" "}
                      {c.text.trim().replace(/^\/edit\s*/i, "")}
                    </>
                  ) : (
                    c.text
                  )}
                </p>

                {edit && !isResolved && (
                  <div
                    data-slot="comments-panel-actions"
                    className="ms-7 mt-2.5 flex items-center gap-2.5 @max-[300px]:ms-0"
                  >
                    {state === "done" ? (
                      <>
                        <span
                          data-slot="comments-panel-done"
                          role="status"
                          className="inline-flex h-7 items-center gap-1.5 rounded-sm bg-success-soft pe-2.5 ps-2 text-[13px] leading-5 font-medium text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[300ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both [@media(hover:none)_and_(pointer:coarse)]:h-[34px] forced-colors:border forced-colors:border-[CanvasText]"
                        >
                          <Icon d={icons.checkSolid} solid />
                          Edit applied
                        </span>
                        <button
                          type="button"
                          data-slot="comments-panel-undo"
                          className="h-7 cursor-pointer rounded-sm border-0 bg-transparent px-1 text-[13px] leading-5 text-muted-foreground transition-colors duration-150 hover:bg-muted/45 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-[34px]"
                          onClick={() => setEdits((e) => ({ ...e, [c.id]: "idle" }))}
                        >
                          Undo
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        data-slot="comments-panel-run"
                        className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm border border-border/80 bg-card pe-2.5 ps-2 text-[13px] leading-5 font-medium text-foreground shadow-xs transition-colors duration-150 enabled:hover:bg-muted/40 disabled:cursor-progress disabled:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-[34px] forced-colors:border-[ButtonText]"
                        disabled={state === "running"}
                        onClick={() => run(c)}
                      >
                        {state === "running" ? (
                          <>
                            <span
                              className="mx-0.5 size-3 flex-none rounded-full border-[1.2px] border-border border-t-info motion-safe:animate-[spin_700ms_linear_infinite]"
                              aria-hidden="true"
                            />
                            <span className="relative inline-block">
                              Running…
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 whitespace-nowrap bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.82)_50%,transparent_62%)] bg-[length:300%_100%] bg-no-repeat bg-clip-text text-transparent dark:bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.95)_50%,transparent_62%)] motion-safe:animate-[shimmer_1.3s_linear_infinite] motion-reduce:hidden"
                              >
                                Running…
                              </span>
                            </span>
                          </>
                        ) : (
                          <>
                            <Icon d={icons.play} solid className="text-muted-foreground/75" />
                            Run edit
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <form
        data-slot="comments-panel-composer"
        className="m-0 flex items-center gap-2 border-t border-border/70 py-2 pe-2 ps-4 @max-[360px]:ps-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Avatar author={currentUser} />
        <input
          data-slot="comments-panel-input"
          className="m-0 h-7 min-w-0 flex-1 border-0 bg-transparent p-0 font-sans text-[13px] leading-5 text-foreground caret-info outline-none placeholder:text-muted-foreground/60 placeholder:opacity-100 focus-visible:outline-none [@media(hover:none)_and_(pointer:coarse)]:h-9"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a comment or /edit…"
          aria-label="Add a comment"
        />
        <button
          type="submit"
          data-slot="comments-panel-send"
          className="grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-primary p-0 text-primary-foreground transition-[opacity,transform] duration-150 enabled:active:scale-[0.94] disabled:cursor-default disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-9 forced-colors:border forced-colors:border-[ButtonText]"
          aria-label="Send comment"
          disabled={!draft.trim()}
        >
          <Icon d={icons.up} className="[stroke-width:1.5]" />
        </button>
      </form>
    </section>
  );
}

function Avatar({ author }: { author: CommentAuthor }) {
  const [broken, setBroken] = useState(false);
  const initials = author.name
    .trim()
    .split(/\s+/)
    .map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return author.avatar && !broken ? (
    <img
      data-slot="comments-panel-avatar"
      className="size-5 flex-none rounded-full object-cover ring-1 ring-border/80"
      src={author.avatar}
      alt=""
      width={20}
      height={20}
      loading="lazy"
      onError={() => setBroken(true)}
    />
  ) : (
    <span
      data-slot="comments-panel-avatar"
      className="grid size-5 flex-none place-items-center rounded-full bg-muted text-[9px] leading-none font-medium text-muted-foreground ring-1 ring-border/80"
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

const icons = {
  close: "M4.5 4.5l7 7M11.5 4.5l-7 7",
  sort: "M2.5 4.5h11M4.5 8h7M6.5 11.5h3",
  check: "m3.5 8.5 3 3 6-7",
  resolve: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM5.5 8.2l1.7 1.7 3.3-3.8",
  checkSolid:
    "M1.5 8a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0Zm8.9-1.2a.5.5 0 0 0-.8-.6L7.44 9.23 6.35 8.15a.5.5 0 1 0-.7.7l1.5 1.5a.5.5 0 0 0 .76-.06l2.5-3.5Z",
  play: "M5 3.6a.8.8 0 0 1 1.2-.7l6.3 3.9a1.4 1.4 0 0 1 0 2.4l-6.3 3.9a.8.8 0 0 1-1.2-.7V3.6Z",
  up: "M8 12.5v-9M4 7.5l4-4 4 4",
};

const Icon = ({ d, solid, className }: { d: string; solid?: boolean; className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    className={cn(
      "block size-4 flex-none [stroke-linecap:round] [stroke-linejoin:round]",
      solid ? "fill-current stroke-none" : "fill-none stroke-current [stroke-width:1.1]",
      className,
    )}
    data-solid={solid || undefined}
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
