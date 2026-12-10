"use client";

import {
  memo,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { getActiveElement } from "../lib/dom";
import { cn } from "../lib/utils";
import { useRolling } from "../internal/use-rolling";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type Memory = {
  id: string;

  text: string;

  category: string;

  source?: string;

  date?: string;

  paused?: boolean;
};

export type MemoryPanelProps = {
  memories: Memory[];

  onChange?: (memories: Memory[]) => void;

  onAdd?: (memory: Memory) => void;
  onEdit?: (id: string, text: string) => void;
  onPause?: (id: string, paused: boolean) => void;
  onForget?: (id: string) => void;

  onRestore?: (memory: Memory) => void;

  enabled?: boolean;
  defaultEnabled?: boolean;
  onEnabledChange?: (enabled: boolean) => void;

  categories?: string[];
  title?: string;

  maxHeight?: number;

  undoFor?: number;

  addedSource?: string;

  action?: { label: string; onClick: () => void };
  className?: string;
};

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1";

const foldClass = (open: boolean, leaving = false) =>
  cn(
    "grid motion-reduce:transition-none",
    open
      ? "grid-rows-[1fr] opacity-100 [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms_ease_80ms]"
      : "grid-rows-[0fr] opacity-0 [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease]",
    leaving &&
      "blur-[2px] [transition:grid-template-rows_320ms_cubic-bezier(0.22,1,0.36,1),opacity_200ms_ease,filter_200ms_ease]",
  );

const iconBtnClass = cn(
  "m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color,opacity] duration-90 hover:bg-muted hover:text-foreground pointer-coarse:size-[34px] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
  FOCUS_RING,
);

const textBtnClass = cn(
  "m-0 inline-flex h-7 flex-none cursor-pointer items-center rounded-sm border-0 bg-transparent px-2.5 font-[inherit] text-[13px] leading-5 font-medium whitespace-nowrap text-muted-foreground transition-[background-color,color,opacity] duration-90 hover:bg-muted hover:text-foreground disabled:cursor-default disabled:opacity-30 pointer-coarse:h-[34px] motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
  FOCUS_RING,
);

const textBtnMainClass = cn(
  "m-0 inline-flex h-7 flex-none cursor-pointer items-center rounded-sm border-0 bg-primary px-2.5 font-[inherit] text-[13px] leading-5 font-medium whitespace-nowrap text-primary-foreground transition-[background-color,color,opacity] duration-90 hover:opacity-[0.88] disabled:cursor-default disabled:opacity-30 pointer-coarse:h-[34px] motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent]",
  FOCUS_RING,
);

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const today = () => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });

const num = new Intl.NumberFormat("en");
const newId = () => `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const grow = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
};

function useMore(ref: RefObject<HTMLElement | null>) {
  const [more, setMore] = useState(false);
  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    const check = () => setMore(row.scrollLeft + row.clientWidth < row.scrollWidth - 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(row);
    const mo = new MutationObserver(check);
    mo.observe(row, { childList: true, subtree: true, characterData: true });
    row.addEventListener("scroll", check, { passive: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
      row.removeEventListener("scroll", check);
    };
  }, [ref]);
  return more;
}

function Swap({ id, children }: { id: string; children: ReactNode }) {
  type Line = { id: string; node: ReactNode };
  const last = useRef<Line>({ id, node: children });
  const [shownId, setShownId] = useState(id);
  const [out, setOut] = useState<Line | null>(null);
  if (shownId !== id) {
    setShownId(id);
    setOut(last.current);
  }
  last.current = { id, node: children };
  useEffect(() => {
    if (!out) return;
    const timer = window.setTimeout(() => setOut(null), 260);
    return () => window.clearTimeout(timer);
  }, [out]);
  return (
    <span className="grid min-w-0">
      {out && (
        <span
          key={`out-${out.id}`}
          className="[grid-area:1/1] min-w-0 overflow-hidden text-ellipsis motion-safe:animate-out motion-safe:fade-out-0 motion-safe:blur-out-2 motion-safe:duration-200 motion-safe:fill-mode-both"
          data-out=""
          aria-hidden="true"
        >
          {out.node}
        </span>
      )}
      <span
        key={id}
        className="[grid-area:1/1] min-w-0 overflow-hidden text-ellipsis motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-2 motion-safe:duration-300 motion-safe:fill-mode-both"
      >
        {children}
      </span>
    </span>
  );
}

const Glyph = ({ d, solid, className }: { d: string; solid?: boolean; className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    className={cn(
      "block size-4 flex-none",
      solid
        ? "fill-current stroke-none"
        : "fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1]",
      className,
    )}
    data-solid={solid || undefined}
    aria-hidden="true"
  >
    <path d={d} fillRule="evenodd" />
  </svg>
);
const EditIcon = () => (
  <Glyph d="M9.8 3.7l2.5 2.5M3 13l.6-3 6.9-6.9a1.4 1.4 0 0 1 2 0l.4.4a1.4 1.4 0 0 1 0 2L6 12.4 3 13Z" />
);
const PauseIcon = () => (
  <Glyph
    solid
    d="M4.5 3.5a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-9Zm4 0a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-9Z"
  />
);
const PlayIcon = () => (
  <Glyph
    solid
    d="M4.5 3.4v9.2a.9.9 0 0 0 1.37.77l7.4-4.6a.9.9 0 0 0 0-1.54l-7.4-4.6a.9.9 0 0 0-1.37.77Z"
  />
);
const ForgetIcon = () => (
  <Glyph d="M2.5 4.5h11M6.5 4.5V3.2a.7.7 0 0 1 .7-.7h1.6a.7.7 0 0 1 .7.7v1.3M4 4.5l.6 8a1.1 1.1 0 0 0 1.1 1h4.6a1.1 1.1 0 0 0 1.1-1l.6-8M6.8 7.2v3.6M9.2 7.2v3.6" />
);
const UndoIcon = () => <Glyph d="M5.5 3.5 3 6l2.5 2.5M3.2 6h6.3a3.5 3.5 0 0 1 0 7H7" />;
const PlusIcon = ({ className }: { className?: string }) => (
  <Glyph d="M8 3.5v9M3.5 8h9" className={className} />
);
const SearchIcon = () => (
  <Glyph d="M7.2 11.9a4.7 4.7 0 1 0 0-9.4 4.7 4.7 0 0 0 0 9.4ZM10.6 10.6l2.9 2.9" />
);
const CloseIcon = () => <Glyph d="m4.5 4.5 7 7m0-7-7 7" />;
const InfoIcon = ({ className }: { className?: string }) => (
  <Glyph
    solid
    d="M8 1.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Zm0 5.4a.6.6 0 0 0-.6.6v3.6a.6.6 0 0 0 1.2 0V7.5a.6.6 0 0 0-.6-.6Zm0-2.3a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6Z"
    className={className}
  />
);
const ArrowIcon = ({ className }: { className?: string }) => (
  <Glyph d="M3.5 8h9M9 4.5 12.5 8 9 11.5" className={className} />
);

type RowActions = {
  setHot: (id: string | null) => void;
  setDraft: (text: string) => void;
  startEdit: (m: Memory) => void;
  saveEdit: () => void;
  cancelEdit: () => void;
  togglePause: (m: Memory) => void;
  forget: (m: Memory) => void;
};

const Row = memo(function Row({
  m,
  open,
  leaving,
  hot,
  editing,
  draft,
  act,
}: {
  m: Memory;
  open: boolean;
  leaving: boolean;
  hot: boolean;
  editing: boolean;
  draft: string;
  act: { current: RowActions };
}) {
  return (
    <li
      className={foldClass(open, leaving)}
      data-open={open ? "" : undefined}
      data-leaving={leaving ? "" : undefined}
      inert={!open}
    >
      <div className="min-h-0 overflow-hidden">
        <div
          data-slot="memory-panel-item"
          className={cn(
            "group/item rounded-md px-2.5 pt-2 transition-[background-color,opacity] duration-150 motion-reduce:transition-none",
            editing
              ? "bg-foreground/[0.03] pb-2 dark:bg-foreground/[0.05]"
              : hot
                ? "bg-foreground/[0.03] pb-[7px] dark:bg-foreground/[0.05]"
                : "pb-[7px]",
          )}
          data-memory={m.id}
          data-paused={m.paused ? "" : undefined}
          data-hot={hot ? "" : undefined}
          data-editing={editing ? "" : undefined}
          onPointerEnter={(e) => e.pointerType === "mouse" && act.current.setHot(m.id)}
          onFocus={() => act.current.setHot(m.id)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) act.current.setHot(null);
          }}
        >
          {editing ? (
            <textarea
              className="m-0 block min-h-5 w-full resize-none overflow-hidden border-0 bg-transparent p-0 font-[inherit] text-foreground caret-info outline-none placeholder:text-muted-foreground/60 placeholder:opacity-100 focus-visible:outline-none"
              value={draft}
              rows={1}
              dir="auto"
              aria-label="Edit memory"
              ref={(el) => {
                grow(el);
                if (el && !el.dataset.focused) {
                  el.dataset.focused = "1";
                  el.focus({ preventScroll: true });
                  el.setSelectionRange(el.value.length, el.value.length);
                }
              }}
              onChange={(e) => {
                act.current.setDraft(e.target.value);
                grow(e.target);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  act.current.saveEdit();
                } else if (e.key === "Escape") {
                  e.stopPropagation();
                  act.current.cancelEdit();
                }
              }}
            />
          ) : (
            <p
              className={cn(
                "m-0 p-0 text-start whitespace-pre-line [overflow-wrap:anywhere] transition-colors duration-240 motion-reduce:transition-none",
                m.paused ? "text-muted-foreground" : "text-foreground",
              )}
              dir="auto"
            >
              {m.text}
            </p>
          )}
          <div className="mt-0.5 flex min-h-5 items-center gap-1.5 text-[12px] leading-4 text-muted-foreground">
            <span className="flex min-w-0 overflow-hidden whitespace-nowrap text-ellipsis">
              {m.source && (
                <span className="min-w-0 overflow-hidden text-ellipsis" dir="auto" title={m.source}>
                  {m.source}
                </span>
              )}
              {m.source && m.date && (
                <span className="flex-none whitespace-pre text-muted-foreground/50"> · </span>
              )}
              {m.date && <span className="flex-none whitespace-pre">{m.date}</span>}
            </span>
            <span
              className={cn(
                "inline-flex h-[18px] flex-none items-center rounded-[5px] bg-warning-soft px-1.5 text-[11px] leading-4 font-medium text-warning transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                m.paused
                  ? "scale-100 opacity-100 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-280 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
                  : "pointer-events-none invisible absolute scale-90 opacity-0",
              )}
              data-on={m.paused ? "" : undefined}
              aria-hidden={!m.paused}
            >
              Paused
            </span>
            {editing ? (
              <span className="ms-auto mt-1 -me-0.5 mb-0 inline-flex flex-none items-center gap-1 opacity-100">
                <button
                  type="button"
                  className={textBtnClass}
                  onClick={() => act.current.cancelEdit()}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className={textBtnMainClass}
                  onClick={() => act.current.saveEdit()}
                >
                  Save
                </button>
              </span>
            ) : (
              <span
                className={cn(
                  "ms-auto -my-1 -me-1.5 inline-flex flex-none items-center gap-0.5 transition-opacity duration-120 group-focus-within/item:opacity-100 pointer-coarse:-my-[7px] pointer-coarse:opacity-100 motion-reduce:transition-none",
                  hot ? "opacity-100" : "opacity-0",
                )}
              >
                <button
                  type="button"
                  className={iconBtnClass}
                  data-act="edit"
                  aria-label={`Edit “${m.text}”`}
                  title="Edit"
                  onClick={() => act.current.startEdit(m)}
                >
                  <EditIcon />
                </button>
                <button
                  type="button"
                  className={iconBtnClass}
                  data-act="pause"
                  aria-label={`${m.paused ? "Resume" : "Pause"} “${m.text}”`}
                  title={m.paused ? "Resume" : "Pause"}
                  onClick={() => act.current.togglePause(m)}
                >
                  <span
                    className="grid motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:duration-250 motion-safe:fill-mode-both"
                    key={m.paused ? "play" : "pause"}
                  >
                    {m.paused ? <PlayIcon /> : <PauseIcon />}
                  </span>
                </button>
                <button
                  type="button"
                  className={cn(iconBtnClass, "hover:bg-destructive-soft hover:text-destructive")}
                  data-act="forget"
                  aria-label={`Forget “${m.text}”`}
                  title="Forget"
                  onClick={() => act.current.forget(m)}
                >
                  <ForgetIcon />
                </button>
              </span>
            )}
          </div>
        </div>
      </div>
    </li>
  );
});

export function MemoryPanel({
  memories,
  onChange,
  onAdd,
  onEdit,
  onPause,
  onForget,
  onRestore,
  enabled,
  defaultEnabled = true,
  onEnabledChange,
  categories,
  title = "Memory",
  maxHeight = 360,
  undoFor = 5000,
  addedSource = "You added",
  action,
  className,
}: MemoryPanelProps) {
  const uid = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const catsRef = useRef<HTMLDivElement>(null);

  const chipsMore = useMore(chipsRef);
  const catsMore = useMore(catsRef);

  const [inner, setInner] = useState(memories);
  const list = onChange ? memories : inner;
  const latest = useRef(list);
  latest.current = list;
  const commit = (next: Memory[]) => {
    latest.current = next;
    if (!onChange) setInner(next);
    onChange?.(next);
  };

  const [innerOn, setInnerOn] = useState(defaultEnabled);
  const on = enabled ?? innerOn;
  const setOn = (next: boolean) => {
    setInnerOn(next);
    onEnabledChange?.(next);
  };

  const [leaving, setLeaving] = useState<Record<string, true>>({});
  const [born, setBorn] = useState<Record<string, true>>({});
  const [filter, setFilter] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [hot, setHot] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [newText, setNewText] = useState("");
  const [newCat, setNewCat] = useState<string | null>(null);
  const [forgot, setForgot] = useState<{ memory: Memory; index: number; key: number } | null>(null);
  const reveal = useRef<string | null>(null);

  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!Object.keys(born).length) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setBorn({}));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [born]);
  useEffect(() => {
    if (Object.keys(born).length || !reveal.current) return;
    const id = reveal.current;
    reveal.current = null;
    const timer = window.setTimeout(() => {
      const box = listRef.current;
      const row = box?.querySelector<HTMLElement>(`[data-memory="${CSS.escape(id)}"]`);
      if (!box || !row) return;
      const top = row.offsetTop - box.offsetTop;
      if (top < box.scrollTop || top + row.offsetHeight > box.scrollTop + box.clientHeight)
        box.scrollTo({ top: top - 8, behavior: reduced() ? "auto" : "smooth" });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [born]);

  useEffect(() => {
    if (!forgot) return;
    const timer = window.setTimeout(() => setForgot(null), undoFor);
    return () => window.clearTimeout(timer);
  }, [forgot, undoFor]);

  const groups = [...(categories ?? [])];
  for (const m of list) if (!groups.includes(m.category)) groups.push(m.category);
  const present = list.filter((m) => !leaving[m.id]);
  const pausedCount = present.filter((m) => m.paused).length;
  const q = query.trim().toLowerCase();
  const shows = (m: Memory) =>
    (filter === null || m.category === filter) &&
    (!q || m.text.toLowerCase().includes(q) || m.category.toLowerCase().includes(q));
  const visible = (m: Memory) => shows(m) && !leaving[m.id] && !born[m.id];
  const anyVisible = list.some((m) => shows(m) && !leaving[m.id]);
  const hotMemory = list.find((m) => m.id === hot) ?? null;

  const shown = useRolling({ total: present.length, paused: pausedCount }, 520);
  const total = Math.round(shown.total ?? present.length);
  const paused = Math.round(shown.paused ?? pausedCount);

  const forget = async (m: Memory) => {
    if (leaving[m.id]) return;
    if (editing === m.id) setEditing(null);
    setHot(null);
    setLeaving((l) => ({ ...l, [m.id]: true }));
    if (!reduced()) await wait(320);
    if (!alive.current) return;
    const index = latest.current.findIndex((x) => x.id === m.id);
    commit(latest.current.filter((x) => x.id !== m.id));
    onForget?.(m.id);
    setLeaving(({ [m.id]: _gone, ...rest }) => rest);
    setForgot({ memory: m, index, key: Date.now() });
  };

  const undo = () => {
    if (!forgot) return;
    const { memory, index } = forgot;
    const next = [...latest.current];
    next.splice(Math.max(0, Math.min(index, next.length)), 0, memory);
    setBorn({ [memory.id]: true });
    reveal.current = memory.id;
    if (filter !== null && filter !== memory.category) setFilter(null);
    commit(next);
    onRestore?.(memory);
    setForgot(null);
  };

  const togglePause = (m: Memory) => {
    commit(latest.current.map((x) => (x.id === m.id ? { ...x, paused: !x.paused } : x)));
    onPause?.(m.id, !m.paused);
  };

  const startEdit = (m: Memory) => {
    setAdding(false);
    setDraft(m.text);
    setEditing(m.id);
  };
  const saveEdit = () => {
    const id = editing;
    const text = draft.trim().replace(/\s+/g, " ");
    setEditing(null);
    if (!id) return;
    const before = latest.current.find((x) => x.id === id);
    if (!before || !text || text === before.text) return;
    commit(latest.current.map((x) => (x.id === id ? { ...x, text } : x)));
    onEdit?.(id, text);

    window.requestAnimationFrame(() =>
      rootRef.current
        ?.querySelector<HTMLElement>(`[data-memory="${CSS.escape(id)}"] [data-act="edit"]`)
        ?.focus({ preventScroll: true }),
    );
  };
  const cancelEdit = () => {
    const id = editing;
    setEditing(null);
    if (id)
      window.requestAnimationFrame(() =>
        rootRef.current
          ?.querySelector<HTMLElement>(`[data-memory="${CSS.escape(id)}"] [data-act="edit"]`)
          ?.focus({ preventScroll: true }),
      );
  };

  const addCategory = newCat ?? filter ?? groups[0] ?? "General";
  const openAdd = () => {
    setEditing(null);
    setNewText("");
    setNewCat(filter ?? groups[0] ?? "General");
    setAdding(true);
  };
  const closeAdd = () => {
    setAdding(false);
    window.requestAnimationFrame(() =>
      rootRef.current
        ?.querySelector<HTMLElement>('[data-slot="memory-panel-add"]')
        ?.focus({ preventScroll: true }),
    );
  };
  const saveAdd = () => {
    const text = newText.trim().replace(/\s+/g, " ");
    if (!text) return;
    const memory: Memory = {
      id: newId(),
      text,
      category: addCategory,
      source: addedSource,
      date: today(),
    };
    setBorn({ [memory.id]: true });
    reveal.current = memory.id;
    if (filter !== null && filter !== memory.category) setFilter(null);
    if (q) setQuery("");
    commit([...latest.current, memory]);
    onAdd?.(memory);
    setNewText("");
    closeAdd();
  };

  const closeSearch = () => {
    setSearching(false);
    setQuery("");
    window.requestAnimationFrame(() =>
      rootRef.current
        ?.querySelector<HTMLElement>('[data-slot="memory-panel-search-open"]')
        ?.focus({ preventScroll: true }),
    );
  };

  const act = useRef<RowActions>(null!);
  act.current = { setHot, setDraft, startEdit, saveEdit, cancelEdit, togglePause, forget };

  const chips = [null, ...groups.filter((g) => list.some((m) => m.category === g))];
  const onChipsKey = (e: KeyboardEvent) => {
    const keys = ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const at = chips.indexOf(filter);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? chips.length - 1
          : (at + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) + chips.length) %
            chips.length;
    setFilter(chips[next]);
    const buttons = (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(
      "[role='radio']",
    );
    buttons[next]?.focus();
    buttons[next]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  let caption: ReactNode = (
    <>
      <b>{num.format(total)}</b> {total === 1 ? "memory" : "memories"}
      {(paused > 0 || pausedCount > 0) && <> · {num.format(paused)} paused</>}
    </>
  );
  let captionKey = "rest";
  if (forgot) {
    caption = (
      <span className="flex min-w-0">
        <span className="flex-none whitespace-pre">Forgot “</span>
        <b className="min-w-0 overflow-hidden text-ellipsis">{forgot.memory.text}</b>
        <span className="flex-none whitespace-pre">”</span>
      </span>
    );
    captionKey = `forgot-${forgot.key}`;
  } else if (editing) {
    caption = "Enter to save · Esc to cancel";
    captionKey = "editing";
  } else if (adding) {
    caption = "Pick a category · Enter to save";
    captionKey = "adding";
  } else if (hotMemory) {
    caption = (
      <>
        <b>{hotMemory.category || "Other"}</b> ·{" "}
        {!on
          ? "memory is off"
          : hotMemory.paused
            ? "paused, not used in answers"
            : "used in answers"}
      </>
    );
    captionKey = `hot-${hotMemory.id}-${hotMemory.paused ? 1 : 0}-${on ? 1 : 0}`;
  } else if (!on) {
    caption = "Memory is off";
    captionKey = "off";
  }

  return (
    <div
      ref={rootRef}
      data-slot="memory-panel"
      className={cn(
        "@container/mpc box-border w-full max-w-[400px] min-w-0 font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased [&_b]:font-medium [&_b]:text-foreground",
        className,
      )}
      role="group"
      aria-labelledby={`${uid}-title`}
      data-off={on ? undefined : ""}
      style={{ "--mpc-max": `${maxHeight}px` } as CSSProperties}
    >
      <div
        data-slot="memory-panel-card"
        className="rounded-lg bg-card shadow-card forced-colors:border forced-colors:border-[CanvasText]"
      >
        <div
          data-slot="memory-panel-head"
          className="flex items-center gap-2 pe-2.5 ps-4 pt-3 @max-[360px]/mpc:ps-3.5"
        >
          <span
            id={`${uid}-title`}
            className="min-w-0 truncate text-[15px] leading-6 font-medium text-foreground"
            title={title}
          >
            {title}
          </span>
          <span
            className="h-[18px] min-w-5 flex-none rounded-[5px] bg-muted px-[5px] text-center text-[11px] leading-[18px] font-medium text-muted-foreground tabular-nums"
            aria-hidden="true"
          >
            {num.format(total)}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-controls={`${uid}-note`}
            className={cn(
              "m-0 ms-auto inline-flex h-7 flex-none cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent pe-1.5 ps-2 font-[inherit] text-muted-foreground transition-[background-color,color] duration-90 hover:bg-foreground/[0.03] hover:text-foreground dark:hover:bg-foreground/[0.05] @max-[320px]/mpc:px-1.5 pointer-coarse:h-9 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
              FOCUS_RING,
            )}
            onClick={() => setOn(!on)}
          >
            <span className="@max-[320px]/mpc:hidden">Use memory</span>
            <span
              className={cn(
                "relative h-4 w-[26px] rounded-[5px] transition-colors duration-220 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]",
                on ? "bg-info" : "bg-foreground/10 dark:bg-foreground/15",
              )}
              aria-hidden="true"
            >
              <span
                className={cn(
                  "absolute top-0.5 start-0.5 size-3 rounded-[3.5px] shadow-[0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.16)] transition-transform duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                  on
                    ? "translate-x-2.5 bg-white [&:dir(rtl)]:-translate-x-2.5"
                    : "translate-x-0 bg-white dark:bg-white/55",
                )}
              />
            </span>
          </button>
        </div>

        <div
          id={`${uid}-note`}
          className={foldClass(!on)}
          data-open={on ? undefined : ""}
          inert={on}
        >
          <div className="min-h-0 overflow-hidden">
            <p className="m-0 ms-4 me-3 mt-2.5 flex gap-2 rounded-md bg-muted px-2.5 py-2 text-[12px] leading-4 text-muted-foreground @max-[360px]/mpc:ms-3.5">
              <InfoIcon className="text-muted-foreground/75" />
              <span>
                The assistant won't use or save memories in new chats. Nothing here is deleted.
              </span>
            </p>
          </div>
        </div>

        <div
          data-slot="memory-panel-filters"
          className={cn(
            "relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b-[0.5px] border-border pe-2.5 ps-4 py-3 transition-opacity duration-300 @max-[360px]/mpc:ps-3.5 motion-reduce:transition-none",
            !on && "opacity-50",
          )}
          data-searching={searching ? "" : undefined}
        >
          <div
            ref={chipsRef}
            className={cn(
              "[grid-area:1/1] -m-[3px] flex min-w-0 gap-1 overflow-x-auto p-[3px] no-scrollbar transition-[opacity,filter] duration-220 motion-reduce:transition-none",
              chipsMore &&
                "[mask-image:linear-gradient(90deg,#000_calc(100%-24px),transparent)] [&:dir(rtl)]:[mask-image:linear-gradient(270deg,#000_calc(100%-24px),transparent)]",
              searching && "opacity-0 blur-[2px]",
            )}
            data-more={chipsMore ? "" : undefined}
            role="radiogroup"
            aria-label="Category"
            inert={searching}
            onKeyDown={onChipsKey}
          >
            {chips.map((c) => {
              const count = present.filter((m) => c === null || m.category === c).length;
              const checked = filter === c;
              const linked = c !== null && hotMemory?.category === c;
              return (
                <button
                  key={c ?? "#all"}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={checked ? 0 : -1}
                  className={cn(
                    "m-0 inline-flex flex-none cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent px-2.5 py-1 font-[inherit] text-[13px] leading-5 font-medium whitespace-nowrap shadow-[inset_0_0_0_0.5px_var(--border)] transition-[background-color,color] duration-90 hover:bg-foreground/[0.03] dark:hover:bg-foreground/[0.05] @max-[320px]/mpc:px-2 pointer-coarse:px-3 pointer-coarse:py-1.5 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent]",
                    checked
                      ? "bg-muted text-foreground"
                      : linked
                        ? "text-foreground"
                        : "text-muted-foreground",
                    FOCUS_RING,
                  )}
                  data-linked={linked ? "" : undefined}
                  onClick={() => setFilter(c)}
                >
                  {c === null ? "All" : c || "Other"}
                  <span
                    className={cn(
                      "text-[12px] font-normal tabular-nums @max-[360px]/mpc:hidden",
                      checked ? "text-foreground/70" : "text-muted-foreground",
                    )}
                  >
                    {num.format(count)}
                  </span>
                </button>
              );
            })}
          </div>
          <div
            className={cn(
              "flex h-7 items-center gap-1.5 rounded-sm bg-muted/60 pe-0.5 ps-2 text-muted-foreground shadow-[inset_0_0_0_0.5px_var(--border)] transition-[opacity,filter] duration-220 pointer-coarse:h-[34px] motion-reduce:transition-none",
              searching
                ? "[grid-area:1/1/2/3] visible opacity-100"
                : "[grid-area:1/1] invisible opacity-0",
            )}
            inert={!searching}
          >
            <SearchIcon />
            <input
              className="m-0 h-7 min-w-0 flex-1 border-0 bg-transparent p-0 font-[inherit] text-[13px] text-foreground caret-info outline-none placeholder:text-muted-foreground/60 placeholder:opacity-100 pointer-coarse:h-[34px] focus-visible:outline-none"
              type="text"
              value={query}
              placeholder="Search memories"
              aria-label="Search memories"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  closeSearch();
                }
              }}
              ref={(el) => {
                if (el && searching && getActiveElement() !== el && !el.dataset.focused) {
                  el.dataset.focused = "1";
                  el.focus({ preventScroll: true });
                }
                if (el && !searching) delete el.dataset.focused;
              }}
            />
            <button
              type="button"
              className={cn(iconBtnClass, "size-6 pointer-coarse:size-7")}
              aria-label="Close search"
              onClick={closeSearch}
            >
              <CloseIcon />
            </button>
          </div>
          <button
            type="button"
            data-slot="memory-panel-search-open"
            className={cn(
              iconBtnClass,
              "[grid-area:1/2] transition-[opacity,background-color,color] duration-200 hover:bg-foreground/[0.04]",
              searching && "invisible opacity-0",
            )}
            aria-label="Search memories"
            aria-expanded={searching}
            inert={searching}
            onClick={() => {
              setFilter(null);
              setSearching(true);
            }}
          >
            <SearchIcon />
          </button>
        </div>

        <div
          ref={listRef}
          data-slot="memory-panel-list"
          className={cn(
            "max-h-[var(--mpc-max)] overflow-y-auto overscroll-contain px-1.5 pt-0.5 pb-1.5 [scrollbar-width:thin] [scrollbar-color:var(--input)_transparent] transition-opacity duration-300 motion-reduce:transition-none",
            !on && "opacity-50 hover:opacity-85 focus-within:opacity-85",
          )}
          onPointerLeave={() => setHot(null)}
        >
          {groups.map((g) => {
            const items = list.filter((m) => m.category === g);
            if (!items.length) return null;
            const open = items.some((m) => shows(m) && !leaving[m.id]);
            return (
              <section
                key={g}
                className={foldClass(open)}
                data-open={open ? "" : undefined}
                inert={!open}
                aria-label={g || "Other"}
              >
                <div className="min-h-0 overflow-hidden">
                  <h3
                    className="m-0 px-2.5 pt-3 pb-1 text-start text-[10px] leading-4 font-medium tracking-[0.5px] uppercase text-muted-foreground [overflow-wrap:anywhere]"
                    dir="auto"
                  >
                    {g || "Other"}
                  </h3>
                  <ul className="m-0 list-none p-0">
                    {items.map((m) => (
                      <Row
                        key={m.id}
                        m={m}
                        open={visible(m)}
                        leaving={!!leaving[m.id]}
                        hot={hot === m.id}
                        editing={editing === m.id}
                        draft={editing === m.id ? draft : ""}
                        act={act}
                      />
                    ))}
                  </ul>
                </div>
              </section>
            );
          })}

          <div
            className={foldClass(!anyVisible)}
            data-open={anyVisible ? undefined : ""}
            inert={anyVisible}
          >
            <div className="min-h-0 overflow-hidden">
              <p
                className="m-0 px-2 pt-5 pb-3.5 text-center text-[13px] text-muted-foreground [overflow-wrap:anywhere]"
                dir="auto"
              >
                {list.length === 0
                  ? "Nothing remembered yet"
                  : q
                    ? `No memory mentions “${query.trim()}”`
                    : "No memories here"}
              </p>
            </div>
          </div>
        </div>

        <div data-slot="memory-panel-bottom" className="border-t-[0.5px] border-border p-1.5">
          <div className={foldClass(!adding)} data-open={adding ? undefined : ""} inert={adding}>
            <div className="min-h-0 overflow-hidden">
              <button
                type="button"
                data-slot="memory-panel-add"
                className={cn(
                  "group/add m-0 flex h-8 w-full cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent px-2.5 text-start font-[inherit] text-muted-foreground transition-[background-color,color] duration-90 hover:bg-foreground/[0.03] hover:text-foreground dark:hover:bg-foreground/[0.05] pointer-coarse:h-9 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
                  FOCUS_RING,
                )}
                aria-expanded={adding}
                aria-controls={`${uid}-new`}
                onClick={openAdd}
              >
                <PlusIcon className="text-muted-foreground/75 transition-colors duration-90 group-hover/add:text-foreground motion-reduce:transition-none" />
                New memory
              </button>
            </div>
          </div>
          <div
            id={`${uid}-new`}
            className={foldClass(adding)}
            data-open={adding ? "" : undefined}
            inert={!adding}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="pe-1 ps-2.5 pt-1.5 pb-0.5">
                <textarea
                  className="m-0 block min-h-5 w-full resize-none overflow-hidden border-0 bg-transparent p-0 font-[inherit] text-foreground caret-info outline-none placeholder:text-muted-foreground/60 placeholder:opacity-100 focus-visible:outline-none"
                  value={newText}
                  rows={1}
                  placeholder="Something the assistant should remember…"
                  dir="auto"
                  aria-label="New memory"
                  ref={(el) => {
                    grow(el);
                    if (el && adding && !el.dataset.focused) {
                      el.dataset.focused = "1";
                      el.focus({ preventScroll: true });
                    }
                    if (el && !adding) delete el.dataset.focused;
                  }}
                  onChange={(e) => {
                    setNewText(e.target.value);
                    grow(e.target);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      saveAdd();
                    } else if (e.key === "Escape") {
                      e.stopPropagation();
                      closeAdd();
                    }
                  }}
                />
                <div className="mt-2.5 flex items-center gap-2">
                  <div
                    ref={catsRef}
                    className={cn(
                      "-m-[3px] flex min-w-0 flex-1 gap-1 overflow-x-auto p-[3px] no-scrollbar",
                      catsMore &&
                        "[mask-image:linear-gradient(90deg,#000_calc(100%-24px),transparent)] [&:dir(rtl)]:[mask-image:linear-gradient(270deg,#000_calc(100%-24px),transparent)]",
                    )}
                    data-more={catsMore ? "" : undefined}
                    role="radiogroup"
                    aria-label="Category of the new memory"
                    onKeyDown={(e) => {
                      const opts = groups.length ? groups : ["General"];
                      const keys = ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"];
                      if (!keys.includes(e.key)) return;
                      e.preventDefault();
                      const at = opts.indexOf(addCategory);
                      const next =
                        (at +
                          (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) +
                          opts.length) %
                        opts.length;
                      setNewCat(opts[next]);
                      (e.currentTarget as HTMLElement)
                        .querySelectorAll<HTMLElement>("[role='radio']")
                        [next]?.focus();
                    }}
                  >
                    {(groups.length ? groups : ["General"]).map((g) => {
                      const activeCat = addCategory === g;
                      return (
                        <button
                          key={g}
                          type="button"
                          role="radio"
                          aria-checked={activeCat}
                          tabIndex={activeCat ? 0 : -1}
                          className={cn(
                            "m-0 inline-flex max-w-full flex-none cursor-pointer items-center rounded-sm border-0 bg-transparent px-2 py-1 font-[inherit] text-[12px] leading-5 font-medium whitespace-nowrap shadow-[inset_0_0_0_0.5px_var(--border)] transition-[background-color,color] duration-90 hover:bg-foreground/[0.03] dark:hover:bg-foreground/[0.05] pointer-coarse:px-2.5 pointer-coarse:py-[5px] motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent]",
                            activeCat ? "bg-muted text-foreground" : "text-muted-foreground",
                            FOCUS_RING,
                          )}
                          title={g || "Other"}
                          onClick={() => setNewCat(g)}
                        >
                          <span className="min-w-0 overflow-hidden text-ellipsis" dir="auto">
                            {g || "Other"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <span className="m-0 ms-auto inline-flex flex-none items-center gap-1 opacity-100">
                    <button type="button" className={textBtnClass} onClick={closeAdd}>
                      Cancel
                    </button>
                    <button
                      type="button"
                      className={textBtnMainClass}
                      disabled={!newText.trim()}
                      onClick={saveAdd}
                    >
                      Save
                    </button>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          data-slot="memory-panel-foot"
          className="flex min-h-11 items-center gap-2 border-t-[0.5px] border-border pe-2 ps-4 @max-[360px]/mpc:ps-3.5 pointer-coarse:min-h-[52px]"
        >
          <span
            className="min-w-0 flex-1 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-muted-foreground tabular-nums"
            aria-live="polite"
          >
            <Swap id={captionKey}>{caption}</Swap>
          </span>
          {forgot ? (
            <button
              key={`undo-${forgot.key}`}
              type="button"
              className={cn(
                "m-0 inline-flex h-7 flex-none cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-card pe-2.5 ps-2 font-[inherit] text-[13px] leading-5 font-medium whitespace-nowrap text-foreground shadow-card transition-[background-color,color] duration-90 hover:bg-muted pointer-coarse:h-[34px] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-2 motion-safe:duration-300 motion-safe:fill-mode-both motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText] [-webkit-tap-highlight-color:transparent]",
                FOCUS_RING,
              )}
              onClick={undo}
            >
              <UndoIcon />
              Undo
            </button>
          ) : (
            action && (
              <button
                key="action"
                type="button"
                className={cn(
                  "group/act m-0 inline-flex h-7 min-w-0 max-w-[60%] flex-[0_1_auto] cursor-pointer items-center gap-1 rounded-sm border-0 bg-transparent pe-1.5 ps-2.5 font-[inherit] text-[13px] leading-5 font-medium whitespace-nowrap text-muted-foreground transition-[background-color,color] duration-90 hover:bg-foreground/[0.03] hover:text-foreground dark:hover:bg-foreground/[0.05] pointer-coarse:h-[34px] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-2 motion-safe:duration-300 motion-safe:fill-mode-both motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]",
                  FOCUS_RING,
                )}
                title={action.label}
                onClick={action.onClick}
              >
                <span className="min-w-0 overflow-hidden text-ellipsis">{action.label}</span>
                <ArrowIcon className="text-muted-foreground/75 transition-[transform,color] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/act:translate-x-0.5 group-hover/act:text-foreground [&:dir(rtl)]:group-hover/act:-translate-x-0.5 motion-reduce:transition-none" />
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
