"use client";

import { showFull } from "../internal/layout";
import { cva } from "class-variance-authority";
import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { cn } from "../lib/utils";

export type TaskStatus = { id: string; label: string; icon: ReactNode };
export type TaskLabel = { id: string; label: string; color: string };
export type TaskPerson = { id: string; name: string; avatar?: string };

export type Task = {
  id: string;

  key: string;
  title: string;
  status: string;

  priority: 0 | 1 | 2 | 3 | 4;
  estimate?: "XS" | "S" | "M" | "L" | "XL";
  labels: string[];
  assignee?: string;

  dueIn?: number;
  subtasks?: [done: number, total: number];
  pullRequest?: number;
  created: string;
};

export type TaskBoardBlockProps = {
  tasks: Task[];
  statuses: TaskStatus[];
  labels: TaskLabel[];
  people: TaskPerson[];

  path?: string[];

  onChange?: (tasks: Task[]) => void;
  className?: string;
};

const priorityNames = ["No priority", "Low", "Medium", "High", "Urgent"];

const MAX_LABELS = 3;

const PAGE = 50;

const formatCount = new Intl.NumberFormat("en-US").format;

const shortCount = (n: number) => (n > 999 ? "999+" : formatCount(n));

const onRadioKey = (e: React.KeyboardEvent<HTMLElement>) => {
  if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"].includes(e.key)) return;
  const radios = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
  const n = radios.length;
  const i = radios.indexOf(getActiveElement() as HTMLElement);
  const next =
    e.key === "Home"
      ? 0
      : e.key === "End"
        ? n - 1
        : e.key === "ArrowRight" || e.key === "ArrowDown"
          ? (i + 1) % n
          : (i - 1 + n) % n;
  e.preventDefault();
  radios[next]?.focus();
  radios[next]?.click();
};

const moveInMenu = (e: React.KeyboardEvent<HTMLElement>) => {
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
  const n = items.length;
  if (!n) return false;
  const i = items.indexOf(getActiveElement() as HTMLElement);
  const next =
    e.key === "ArrowDown"
      ? (i + 1) % n
      : e.key === "ArrowUp"
        ? (i - 1 + n) % n
        : e.key === "Home"
          ? 0
          : e.key === "End"
            ? n - 1
            : -1;
  if (next < 0) return false;
  e.preventDefault();
  items[next].focus();
  return true;
};

const focusables = (root: HTMLElement) =>
  [
    ...root.querySelectorAll<HTMLElement>("button, textarea, input, select, a[href], [tabindex]"),
  ].filter((el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled);

const initial = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);

  const text = words.find((w) => /^\p{L}/u.test(w)) ?? words[0];
  if (!text) return "?";
  const first =
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter().segment(text)[Symbol.iterator]().next().value?.segment
      : Array.from(text)[0];
  return (first ?? "?").toUpperCase();
};

const ICON_BTN_CLASS =
  "m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 font-inherit text-muted-foreground transition-[background-color,color] duration-[140ms] hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:size-9";

const TOOL_BTN_CLASS =
  "m-0 inline-flex h-[30px] flex-none cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent px-2.5 font-inherit text-[13px] whitespace-nowrap text-muted-foreground transition-[background-color,color] duration-[140ms] hover:bg-muted hover:text-foreground aria-[expanded=true]:bg-muted aria-[expanded=true]:text-foreground data-[active]:text-foreground aria-[pressed=true]:bg-muted aria-[pressed=true]:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg]:flex-none motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:h-9 forced-colors:aria-[pressed=true]:border forced-colors:aria-[pressed=true]:border-[Highlight]";

const MENU_ITEM_CLASS =
  "m-0 flex min-h-8 w-full min-w-0 cursor-pointer items-center gap-[9px] rounded-md border-0 bg-transparent px-2.5 font-inherit text-[13px] whitespace-nowrap text-start text-muted-foreground transition-[background-color,color] duration-120 hover:bg-muted hover:text-foreground aria-[checked=true]:font-medium aria-[checked=true]:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:min-h-10";

const CHOICE_BTN_CLASS =
  "m-0 inline-flex h-[30px] max-w-full cursor-pointer items-center gap-[7px] rounded-md border-0 bg-transparent px-2 font-inherit text-[13px] whitespace-nowrap text-muted-foreground transition-[background-color,color] duration-[140ms] hover:bg-muted hover:text-foreground aria-[pressed=true]:bg-muted aria-[pressed=true]:font-medium aria-[pressed=true]:text-foreground aria-[checked=true]:bg-muted aria-[checked=true]:font-medium aria-[checked=true]:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:h-9 forced-colors:aria-[pressed=true]:border forced-colors:aria-[pressed=true]:border-[Highlight] forced-colors:aria-[checked=true]:border forced-colors:aria-[checked=true]:border-[Highlight]";

const dueVariants = cva("inline-flex items-center gap-1", {
  variants: {
    tone: {
      default: "",
      soon: "-mx-0.5 h-[18px] rounded-sm bg-warning-soft px-1.5 font-medium text-warning forced-colors:border forced-colors:border-[CanvasText]",
      late: "-mx-0.5 h-[18px] rounded-sm bg-destructive-soft px-1.5 font-medium text-destructive forced-colors:border forced-colors:border-[CanvasText]",
    },
  },
  defaultVariants: {
    tone: "default",
  },
});

const CLIP_CLASS = "min-w-0 overflow-hidden text-ellipsis whitespace-nowrap";

const STATUS_ICON_CLASS =
  "grid size-[15px] flex-none place-items-center text-muted-foreground [&>svg]:size-[15px]";

const STAT_CELL_CLASS =
  "inline-flex items-center gap-1 px-2 last:pe-0 not-first:border-s-[0.5px] not-first:border-border [&>svg]:flex-none";

const FIELD_ROW_CLASS =
  "grid min-h-[34px] grid-cols-[72px_minmax(0,1fr)] items-start gap-3 py-0.5 ps-2";

const FIELD_LABEL_CLASS =
  "text-[13px] leading-[30px] text-muted-foreground [@media(pointer:coarse)]:leading-9";

export function TaskBoardBlock({
  tasks: initialTasks,
  statuses,
  labels,
  people,
  path = ["Northwind", "Launch", "Sprint 12"],
  onChange,
  className,
}: TaskBoardBlockProps) {
  const [tasks, setTasksState] = useState(initialTasks);
  const [previousTasks, setPreviousTasks] = useState(initialTasks);
  if (previousTasks !== initialTasks) {
    setPreviousTasks(initialTasks);
    setTasksState(initialTasks);
  }
  const [query, setQuery] = useState("");
  const [labelFilter, setLabelFilter] = useState<Set<string>>(new Set());
  const [compact, setCompact] = useState(false);
  const [menu, setMenu] = useState<"filter" | null>(null);
  const [starred, setStarred] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [drag, setDrag] = useState<{ id: string; over?: string; index?: number } | null>(null);
  const counter = useRef(initialTasks.length + 300);
  const menuRef = useRef<HTMLDivElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  const addingNow = useRef<string | null>(null);

  const pendingFocus = useRef<(() => HTMLElement | null | undefined) | null>(null);
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    const el = target();

    el?.focus({ preventScroll: !!el.closest('[data-slot="task-board-panel"]') });
  });
  const find = (selector: string) => rootRef.current?.querySelector<HTMLElement>(selector);
  const cardEl = (id: string) => find(`[data-card="${CSS.escape(id)}"]`);
  const addButton = (status: string) => find(`[data-add="${CSS.escape(status)}"]`);

  const setTasks = (next: Task[]) => {
    setTasksState(next);
    onChange?.(next);
  };
  const update = (id: string, patch: Partial<Task>) =>
    setTasks(tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent) =>
      !menuRef.current?.contains(getEventTarget(e) as Node) && setMenu(null);
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [menu]);

  const openCard = (id: string) => {
    setOpenId(id);
    pendingFocus.current = () => panelRef.current;
  };
  const closePanel = () => {
    const id = openId;
    setOpenId(null);

    if (id) pendingFocus.current = () => cardEl(id) ?? find("[data-card]") ?? find("input");
  };
  const removeTask = (id: string) => {
    const el = cardEl(id);
    const column = el?.closest<HTMLElement>("[data-column]");
    const list = column ? [...column.querySelectorAll<HTMLElement>("[data-card]")] : [];
    const at = el ? list.indexOf(el) : -1;
    const nextId = (list[at + 1] ?? list[at - 1])?.dataset.card;
    const status = column?.dataset.column;
    setTasks(tasks.filter((t) => t.id !== id));
    setOpenId(null);
    pendingFocus.current = () =>
      (nextId && cardEl(nextId)) || (status && addButton(status)) || find("[data-card]");
  };
  const trapFocus = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Tab") return;
    const items = focusables(e.currentTarget);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = getActiveElement();
    if (e.shiftKey && (active === first || active === e.currentTarget)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  useEffect(() => {
    if (!openId) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && closePanel();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  });

  const openMenu = (at: "first" | "last" = "first") => {
    setMenu("filter");
    pendingFocus.current = () => {
      const items = menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]');
      return items?.[at === "first" ? 0 : items.length - 1];
    };
  };
  const closeMenu = (refocus = true) => {
    setMenu(null);
    if (refocus) filterButton.current?.focus();
  };

  const [shownPer, setShownPer] = useState<Record<string, number>>({});
  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      tasks.filter(
        (t) =>
          (!q || `${t.key} ${t.title}`.toLowerCase().includes(q)) &&
          (labelFilter.size === 0 || t.labels.some((l) => labelFilter.has(l))),
      ),
    [tasks, q, labelFilter],
  );

  const person = (id?: string) => people.find((p) => p.id === id);
  const label = (id: string) => labels.find((l) => l.id === id);
  const open = tasks.find((t) => t.id === openId) ?? null;

  const onDragOver = (e: DragEvent, status: string) => {
    if (!drag) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";

    const cards = [
      ...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("[data-card]"),
    ].filter((c) => c.dataset.card !== drag.id);
    let index = cards.length;
    for (let i = 0; i < cards.length; i++) {
      const box = cards[i].getBoundingClientRect();
      if (e.clientY < box.top + box.height / 2) {
        index = i;
        break;
      }
    }
    if (drag.over !== status || drag.index !== index) setDrag({ ...drag, over: status, index });
  };
  const onDrop = (status: string) => {
    if (!drag) return;
    const moving = tasks.find((t) => t.id === drag.id);
    if (!moving) return setDrag(null);
    const rest = tasks.filter((t) => t.id !== drag.id);
    const column = rest.filter((t) => t.status === status && visible.some((v) => v.id === t.id));
    const before = column[drag.index ?? column.length];
    const moved = { ...moving, status };
    const at = before ? rest.indexOf(before) : rest.length;
    setTasks([...rest.slice(0, at), moved, ...rest.slice(at)]);
    setDrag(null);
  };

  const startAdding = (status: string) => {
    addingNow.current = status;
    setAdding(status);
    setDraft("");
  };

  const add = (status: string, focusNew = false) => {
    if (addingNow.current !== status) return;
    addingNow.current = null;
    const title = draft.trim();
    setAdding(null);
    setDraft("");
    if (!title) {
      if (focusNew) pendingFocus.current = () => addButton(status);
      return;
    }
    do {
      counter.current += 1;
    } while (
      tasks.some(
        (task) => task.id === "t-" + counter.current || task.key === "NW-" + counter.current,
      )
    );
    const task: Task = {
      id: `t-${counter.current}`,
      key: `NW-${counter.current}`,
      title,
      status,
      priority: 0,
      labels: [],
      created: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    };
    setTasks([task, ...tasks]);
    if (focusNew) pendingFocus.current = () => cardEl(task.id);
  };

  const cancelAdding = (status: string) => {
    addingNow.current = null;
    setAdding(null);
    setDraft("");
    pendingFocus.current = () => addButton(status);
  };

  return (
    <section
      ref={rootRef}
      data-slot="task-board"
      className={cn(
        "@container relative box-border w-full min-w-0 overflow-hidden rounded-[12px] bg-card font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground shadow-card ring-1 ring-border/70 antialiased forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      aria-label={path.join(" / ")}
      data-compact={compact || undefined}
    >
      <header
        data-slot="task-board-bar"
        className="flex h-auto flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-2.5 pe-2 pb-2 ps-3 @[601px]:h-[52px] @[601px]:flex-nowrap @[601px]:py-0 @[601px]:pe-3 @[601px]:ps-5"
      >
        <nav
          data-slot="task-board-path"
          className="flex min-w-0 items-center gap-2 text-[13px] whitespace-nowrap text-muted-foreground"
          aria-label="Breadcrumb"
        >
          {path.map((p, i) => {
            const isCurrent = i === path.length - 1;
            const hideOnTiny = i < path.length - 2;
            return (
              <span
                key={i}
                className={cn(
                  "inline-flex min-w-0 items-center gap-2",
                  hideOnTiny && "hidden @[421px]:inline-flex",
                  isCurrent && "max-w-[60%] shrink-0 font-medium text-foreground",
                )}
                aria-current={isCurrent ? "page" : undefined}
              >
                {i > 0 && (
                  <i className="flex-none not-italic text-muted-foreground/50" aria-hidden="true">
                    /
                  </i>
                )}
                <span className={CLIP_CLASS} onPointerEnter={showFull}>
                  {p}
                </span>
              </span>
            );
          })}
          <button
            type="button"
            className={cn(
              ICON_BTN_CLASS,
              "size-[26px] aria-[pressed=true]:text-chart-4 aria-[pressed=true]:[&_path]:fill-current [@media(pointer:coarse)]:size-9",
            )}
            aria-pressed={starred}
            aria-label={starred ? "Remove from favorites" : "Add to favorites"}
            onClick={() => setStarred((s) => !s)}
          >
            <StarIcon />
          </button>
        </nav>
        <div
          data-slot="task-board-tools"
          className="flex w-full min-w-0 flex-none items-center gap-1 @[601px]:w-auto"
        >
          <span className="me-1 hidden text-[12px] whitespace-nowrap tabular-nums text-muted-foreground/70 @[421px]:inline">
            {formatCount(visible.length)} {visible.length === 1 ? "task" : "tasks"}
            {visible.length !== tasks.length && <> of {formatCount(tasks.length)}</>}
          </span>
          <label
            data-slot="task-board-search"
            className="me-0.5 flex h-[30px] flex-1 items-center gap-1.5 rounded-md px-2.5 text-muted-foreground shadow-[inset_0_0_0_0.5px_var(--border)] transition-[box-shadow] duration-[140ms] focus-within:shadow-[inset_0_0_0_1px_var(--input)] @[601px]:w-[clamp(96px,24cqw,200px)] @[601px]:flex-none [&>svg]:flex-none motion-reduce:transition-none [@media(pointer:coarse)]:h-9 forced-colors:border forced-colors:border-[CanvasText]"
          >
            <SearchIcon />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              aria-label="Search tasks"
              className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 font-inherit text-[13px] text-foreground outline-none placeholder:text-muted-foreground/65 focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden [@media(pointer:coarse)]:text-[16px]"
            />
          </label>
          <div className="relative flex-none" ref={menuRef}>
            <button
              type="button"
              className={TOOL_BTN_CLASS}
              aria-label="Filter by label"
              aria-haspopup="menu"
              aria-expanded={menu === "filter"}
              data-active={labelFilter.size > 0 || undefined}
              ref={filterButton}
              onClick={() => (menu ? closeMenu() : openMenu())}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  openMenu(e.key === "ArrowDown" ? "first" : "last");
                }
              }}
            >
              <FilterIcon />
              <span>Filter</span>
              {labelFilter.size > 0 && (
                <span className="grid h-4 min-w-4 place-items-center rounded-full bg-muted px-1 text-[11px] leading-none tabular-nums text-foreground">
                  {labelFilter.size}
                </span>
              )}
            </button>
            {menu === "filter" && (
              <div
                data-slot="task-board-menu"
                className="absolute end-0 top-[calc(100%+6px)] z-30 grid max-h-[320px] min-w-[208px] max-w-[min(260px,calc(100cqw-24px))] gap-px overflow-y-auto rounded-[12px] bg-popover p-1 shadow-float ring-1 ring-border origin-top-right [&:dir(rtl)]:origin-top-left motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:duration-[220ms] motion-safe:ease-[var(--ui-ease)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                role="menu"
                aria-label="Filter by label"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    e.stopPropagation();
                    closeMenu();
                  } else if (e.key === "Tab") closeMenu(false);
                  else moveInMenu(e);
                }}
              >
                <p
                  className="m-0 block px-2.5 pt-1.5 pb-1 text-[12px] font-medium leading-5 text-muted-foreground/70"
                  aria-hidden="true"
                >
                  Labels
                </p>
                {labels.length === 0 && (
                  <p className="m-0 px-2 py-1.5 text-[13px] text-muted-foreground/70">
                    No labels yet
                  </p>
                )}
                {labels.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="menuitemcheckbox"
                    tabIndex={-1}
                    aria-checked={labelFilter.has(l.id)}
                    className={MENU_ITEM_CLASS}
                    onClick={() =>
                      setLabelFilter((f) => {
                        const next = new Set(f);
                        if (next.has(l.id)) next.delete(l.id);
                        else next.add(l.id);
                        return next;
                      })
                    }
                  >
                    <span className="grid size-4 flex-none place-items-center text-muted-foreground">
                      <span
                        className="size-2 flex-none rounded-full"
                        style={{ background: l.color }}
                      />
                    </span>
                    <span className={CLIP_CLASS} onPointerEnter={showFull}>
                      {l.label}
                    </span>
                    <span className="ms-auto grid size-4 flex-none place-items-center text-foreground">
                      {labelFilter.has(l.id) && <TickIcon />}
                    </span>
                  </button>
                ))}
                {labelFilter.size > 0 && (
                  <button
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    className={cn(MENU_ITEM_CLASS, "mt-[3px] shadow-[0_-0.5px_0_var(--border)]")}
                    onClick={() => {
                      setLabelFilter(new Set());

                      pendingFocus.current = () =>
                        menuRef.current?.querySelector<HTMLElement>('[role^="menuitem"]');
                    }}
                  >
                    <span className="grid size-4 flex-none place-items-center text-muted-foreground">
                      <CloseIcon size={14} />
                    </span>
                    <span className={CLIP_CLASS}>Clear filter</span>
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            className={TOOL_BTN_CLASS}
            aria-pressed={compact}
            aria-label="Compact cards"
            title="Compact cards"
            onClick={() => setCompact((c) => !c)}
          >
            <CompactIcon />
            <span className="hidden @[421px]:inline">Compact</span>
          </button>
        </div>
      </header>

      {statuses.length === 0 && (
        <p className="m-0 px-4 pt-10 pb-12 text-center text-[13px] text-muted-foreground/70">
          No columns yet
        </p>
      )}
      <div
        data-slot="task-board-columns"
        className="flex gap-2.5 overflow-x-auto overscroll-x-contain px-2 pb-2 [scrollbar-width:thin] @[601px]:px-3 @[601px]:pb-3"
      >
        {statuses.map((status, ci) => {
          const cards = visible.filter((t) => t.status === status.id);

          const limit = shownPer[status.id] ?? PAGE;
          const more = cards.length - limit;
          const isOver = drag?.over === status.id;
          return (
            <div
              key={status.id}
              data-slot="task-board-column"
              className="group/col flex min-h-[300px] min-w-0 max-w-[340px] flex-[0_0_248px] flex-col rounded-panel bg-muted/50 p-1 transition-colors duration-150 data-[over]:bg-muted dark:bg-muted/40 @[601px]:flex-[0_0_264px] @[901px]:flex-[1_0_272px] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:animation-duration-[420ms] motion-safe:ease-[var(--ui-ease)] motion-safe:fill-mode-both motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
              data-column={status.id}
              style={{ animationDelay: `${ci * 35}ms` }}
              data-over={isOver || undefined}
              onDragOver={(e) => onDragOver(e, status.id)}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node) && drag)
                  setDrag({ id: drag.id });
              }}
              onDrop={(e) => {
                e.preventDefault();
                onDrop(status.id);
              }}
            >
              <div
                data-slot="task-board-col-head"
                className="grid h-9 grid-cols-[minmax(24px,auto)_minmax(0,1fr)_minmax(24px,auto)] items-center px-1.5 [@media(pointer:coarse)]:h-12"
              >
                <span className={STATUS_ICON_CLASS}>{status.icon}</span>
                <span
                  className={cn(
                    CLIP_CLASS,
                    "text-center text-[11px] font-medium leading-4 tracking-[0.08em] uppercase text-muted-foreground",
                  )}
                  onPointerEnter={showFull}
                >
                  {status.label}
                </span>
                <span
                  className="min-w-5 justify-self-end rounded-sm bg-foreground/[0.04] px-[5px] text-center text-[11.5px] leading-[18px] tabular-nums text-muted-foreground dark:bg-foreground/[0.06]"
                  title={cards.length > 999 ? formatCount(cards.length) : undefined}
                >
                  {shortCount(cards.length)}
                </span>
              </div>

              <div
                data-slot="task-board-cards"
                className="mx-[-4px] mb-[-4px] flex min-w-0 flex-1 flex-col gap-1.5 px-1 pt-0.5 pb-2"
              >
                {cards.slice(0, limit).map((t, i) => {
                  const who = person(t.assignee);
                  const due =
                    typeof t.dueIn === "number" && Number.isFinite(t.dueIn)
                      ? Math.round(t.dueIn)
                      : undefined;
                  const [done = 0, total = 0] = t.subtasks ?? [];
                  const tags = t.labels.map(label).filter((l): l is TaskLabel => !!l);
                  const title = t.title.trim();
                  const shownTags = tags.slice(
                    0,
                    tags.length > MAX_LABELS ? MAX_LABELS - 1 : MAX_LABELS,
                  );
                  const hasCounts =
                    due !== undefined || total > 0 || (!!t.pullRequest && t.pullRequest > 0);
                  const dueTone =
                    due !== undefined
                      ? due < 0
                        ? "late"
                        : due <= 2
                          ? "soon"
                          : "default"
                      : "default";
                  return (
                    <div key={t.id} className="contents">
                      {isOver && drag?.index === i && (
                        <span className="-my-1 mx-1.5 block h-0.5 flex-none rounded-[1px] bg-info" />
                      )}
                      <article
                        data-slot="task-board-card"
                        className="flex min-w-0 flex-none cursor-grab flex-col gap-1.5 rounded-lg bg-card px-3.5 pt-3 pb-2.5 shadow-card ring-1 ring-border/70 transition-[box-shadow,opacity] duration-150 hover:shadow-card hover:ring-input active:cursor-grabbing focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[dragging]:opacity-40 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:animation-duration-[420ms] motion-safe:ease-[var(--ui-ease)] motion-safe:fill-mode-both motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                        style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }}
                        data-card={t.id}
                        data-dragging={drag?.id === t.id || undefined}
                        draggable
                        tabIndex={0}
                        aria-label={`${t.key} ${title || "Untitled"}`}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", t.id);
                          e.dataTransfer.effectAllowed = "move";
                          setDrag({ id: t.id });
                        }}
                        onDragEnd={() => setDrag(null)}
                        aria-haspopup="dialog"
                        onClick={() => openCard(t.id)}
                        onKeyDown={(e) => {
                          if (
                            e.target === e.currentTarget &&
                            (e.key === "Enter" || e.key === " ")
                          ) {
                            e.preventDefault();
                            openCard(t.id);
                          }
                        }}
                      >
                        <b className="flex min-w-0 items-start gap-2 text-[13px] font-medium leading-5 text-foreground">
                          <span className="mt-0.5 grid flex-none" title={priorityNames[t.priority]}>
                            <PriorityIcon level={t.priority} />
                          </span>
                          <span
                            className={cn(
                              "line-clamp-2 min-h-10 min-w-0 overflow-hidden wrap-anywhere",
                              !title && "font-normal text-muted-foreground/60",
                            )}
                            data-untitled={!title || undefined}
                            onPointerEnter={showFull}
                          >
                            {title || "Untitled"}
                          </span>
                        </b>
                        <p
                          data-slot="task-board-card-text"
                          className={cn(
                            "m-0 ms-6 grid h-[38px] text-[12.5px] leading-[19px] text-muted-foreground",
                            compact && "hidden",
                          )}
                        >
                          <span
                            className="block min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                            onPointerEnter={showFull}
                          >
                            <span className="tabular-nums">{t.key}</span>
                            {t.estimate && <> · Estimate {t.estimate}</>}
                            {t.created && <> · Created {t.created}</>}
                          </span>
                          <span
                            className={cn(
                              "flex min-w-0 items-center gap-2.5 overflow-hidden whitespace-nowrap text-ellipsis",
                              tags.length === 0 && "text-muted-foreground/60",
                            )}
                            data-empty={tags.length === 0 || undefined}
                          >
                            {tags.length === 0 && "No labels"}
                            {shownTags.map((l) => (
                              <span
                                key={l.id}
                                className="inline-flex min-w-0 flex-[0_1_auto] items-center gap-1.5"
                              >
                                <span
                                  className="size-2 flex-none rounded-full"
                                  style={{ background: l.color }}
                                />
                                <span className={CLIP_CLASS} onPointerEnter={showFull}>
                                  {l.label}
                                </span>
                              </span>
                            ))}
                            {tags.length > MAX_LABELS && (
                              <span
                                className="flex-none tabular-nums text-muted-foreground/65"
                                title={tags
                                  .slice(MAX_LABELS - 1)
                                  .map((l) => l.label)
                                  .join(", ")}
                              >
                                +{tags.length - MAX_LABELS + 1}
                              </span>
                            )}
                          </span>
                        </p>
                        <span className="ms-6 mt-0.5 flex min-h-6 flex-wrap items-center justify-between gap-x-2.5 gap-y-1 text-[12.5px] text-muted-foreground">
                          <span className="inline-flex min-w-0 flex-1 items-center gap-[7px] whitespace-nowrap">
                            <span className="grid size-[13px] flex-none place-items-center text-muted-foreground [&>svg]:size-[13px]">
                              {status.icon}
                            </span>
                            <span className={CLIP_CLASS}>{status.label}</span>
                          </span>
                          <span className="ms-auto inline-flex max-w-full flex-none flex-wrap items-center justify-end gap-y-1 text-[12px] whitespace-nowrap tabular-nums text-muted-foreground/70">
                            {due !== undefined && (
                              <span className={STAT_CELL_CLASS} title={due < 0 ? "Overdue" : "Due"}>
                                <span
                                  className={dueVariants({ tone: dueTone })}
                                  data-tone={dueTone === "default" ? undefined : dueTone}
                                >
                                  <ClockIcon />
                                  {due < 0
                                    ? `${formatCount(-due)}d late`
                                    : due === 0
                                      ? "Today"
                                      : `${formatCount(due)}d`}
                                </span>
                              </span>
                            )}
                            {total > 0 && (
                              <span className={STAT_CELL_CLASS} title="Subtasks">
                                <Ring done={done} total={total} />
                                {formatCount(Math.min(done, total))}/{formatCount(total)}
                              </span>
                            )}
                            {!!t.pullRequest && t.pullRequest > 0 && (
                              <span className={STAT_CELL_CLASS} title="Pull request">
                                <PullRequestIcon />#{t.pullRequest}
                              </span>
                            )}
                          </span>
                          {who && (
                            <Avatar
                              person={who}
                              size={20}
                              className={hasCounts ? "ms-0.5" : undefined}
                            />
                          )}
                        </span>
                      </article>
                    </div>
                  );
                })}
                {more > 0 && (
                  <button
                    type="button"
                    className="m-0 flex h-[30px] flex-none cursor-pointer items-center justify-center gap-1.5 rounded-md border-0 bg-transparent p-0 font-inherit text-[12.5px] font-medium text-muted-foreground transition-[background-color,color] duration-[140ms] hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:h-10"
                    onClick={() => {
                      setShownPer({ ...shownPer, [status.id]: limit + PAGE });

                      pendingFocus.current = () =>
                        find(
                          `[data-column="${CSS.escape(status.id)}"]`,
                        )?.querySelectorAll<HTMLElement>("[data-card]")[limit];
                    }}
                  >
                    Show {formatCount(Math.min(PAGE, more))} more
                    <span className="font-normal tabular-nums text-muted-foreground/65">
                      {formatCount(more)} left
                    </span>
                  </button>
                )}
                {isOver && drag?.index === cards.length && (
                  <span className="-my-1 mx-1.5 block h-0.5 flex-none rounded-[1px] bg-info" />
                )}
                {cards.length === 0 && adding !== status.id && (
                  <p className="mx-2 my-1.5 text-[12.5px] leading-[19px] text-muted-foreground/65">
                    {q || labelFilter.size > 0 ? "No matching tasks" : "Drop tasks here"}
                  </p>
                )}
                {adding === status.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      add(status.id, true);
                    }}
                  >
                    <input
                      autoFocus
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => add(status.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          cancelAdding(status.id);
                        }
                      }}
                      placeholder="Task title, then Enter"
                      aria-label={`New task in ${status.label}`}
                      className="block h-11 w-full rounded-lg border-0 bg-card px-3.5 font-inherit text-[13px] text-foreground shadow-[inset_0_0_0_1px_var(--input)] outline-none placeholder:text-muted-foreground/65 focus-visible:outline-none [@media(pointer:coarse)]:text-[16px]"
                    />
                  </form>
                ) : (
                  !drag && (
                    <button
                      type="button"
                      className="m-0 grid h-[26px] flex-none cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 font-inherit text-muted-foreground opacity-0 transition-[opacity,background-color,color] duration-[140ms] group-hover/col:opacity-100 group-focus-within/col:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(hover:none)]:opacity-100 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:opacity-100"
                      aria-label={`Add task to ${status.label}`}
                      data-add={status.id}
                      onClick={() => startAdding(status.id)}
                    >
                      <PlusIcon />
                    </button>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div
        data-slot="task-board-scrim"
        className={cn(
          "absolute inset-0 z-[39] bg-foreground/[0.04] transition-opacity duration-[240ms] dark:bg-black/35 motion-reduce:transition-none",
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
        data-open={open ? true : undefined}
        onClick={closePanel}
        aria-hidden="true"
      />
      <aside
        ref={panelRef}
        data-slot="task-board-panel"
        className={cn(
          "absolute top-2 end-2 bottom-2 z-40 flex w-[min(360px,calc(100%-16px))] flex-col overflow-y-auto rounded-panel bg-popover px-2 pt-3.5 pb-3 shadow-float ring-1 ring-border transition-transform duration-[380ms] ease-[var(--ui-ease)] focus-visible:outline-none motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
          open
            ? "translate-x-0"
            : "translate-x-[calc(100%+24px)] [&:dir(rtl)]:-translate-x-[calc(100%+24px)]",
        )}
        data-open={open ? true : undefined}
        role="dialog"
        aria-modal={open ? true : undefined}
        aria-label={open ? `Task details: ${open.key}` : "Task details"}
        tabIndex={-1}
        inert={!open}
        onKeyDown={trapFocus}
      >
        {open && (
          <>
            <div className="flex min-h-7 items-center justify-between gap-2 ps-2">
              <span className="text-[12px] tabular-nums text-muted-foreground/70">{open.key}</span>
              <button
                type="button"
                className={cn(ICON_BTN_CLASS, "[@media(pointer:coarse)]:-me-1")}
                aria-label="Close details"
                onClick={closePanel}
              >
                <CloseIcon />
              </button>
            </div>
            <textarea
              className="mx-2 mt-1.5 block min-h-8 w-[calc(100%-16px)] resize-none overflow-hidden wrap-anywhere border-0 bg-transparent p-0 font-inherit text-[24px] font-medium leading-8 tracking-[-0.24px] text-foreground outline-none focus-visible:outline-none [field-sizing:content]"
              value={open.title}
              rows={1}
              onChange={(e) => update(open.id, { title: e.target.value })}
              aria-label="Title"
            />
            <span className="mx-2 mt-5 block border-t border-border pt-3.5 pb-2 text-[12px] font-medium leading-4 text-muted-foreground">
              Details
            </span>
            <dl className="m-0 mb-4 grid grid-cols-[minmax(0,1fr)] gap-0.5">
              <div className={FIELD_ROW_CLASS}>
                <dt className={FIELD_LABEL_CLASS}>Status</dt>
                <dd className="m-0 min-w-0">
                  <div
                    className="flex flex-wrap gap-x-1 gap-y-0.5"
                    role="radiogroup"
                    aria-label="Status"
                    onKeyDown={onRadioKey}
                  >
                    {statuses.map((s, i) => (
                      <button
                        key={s.id}
                        type="button"
                        className={CHOICE_BTN_CLASS}
                        role="radio"
                        aria-checked={open.status === s.id}
                        tabIndex={
                          open.status === s.id ||
                          (i === 0 && !statuses.some((x) => x.id === open.status))
                            ? 0
                            : -1
                        }
                        onClick={() => update(open.id, { status: s.id })}
                      >
                        <span className={STATUS_ICON_CLASS}>{s.icon}</span>
                        <span className={CLIP_CLASS} onPointerEnter={showFull}>
                          {s.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </dd>
              </div>
              <div className={FIELD_ROW_CLASS}>
                <dt className={FIELD_LABEL_CLASS}>Priority</dt>
                <dd className="m-0 min-w-0">
                  <div
                    className="flex flex-wrap gap-x-1 gap-y-0.5"
                    role="radiogroup"
                    aria-label="Priority"
                    onKeyDown={onRadioKey}
                  >
                    {[4, 3, 2, 1, 0].map((p) => (
                      <button
                        key={p}
                        type="button"
                        className={CHOICE_BTN_CLASS}
                        role="radio"
                        aria-checked={open.priority === p}
                        tabIndex={open.priority === p ? 0 : -1}
                        onClick={() => update(open.id, { priority: p as Task["priority"] })}
                      >
                        <PriorityIcon level={p} />
                        {priorityNames[p]}
                      </button>
                    ))}
                  </div>
                </dd>
              </div>
              {labels.length > 0 && (
                <div className={FIELD_ROW_CLASS}>
                  <dt className={FIELD_LABEL_CLASS}>Labels</dt>
                  <dd className="m-0 flex min-w-0 flex-wrap gap-x-1 gap-y-0.5">
                    {labels.map((l) => {
                      const on = open.labels.includes(l.id);
                      return (
                        <button
                          key={l.id}
                          type="button"
                          className={CHOICE_BTN_CLASS}
                          aria-pressed={on}
                          onClick={() =>
                            update(open.id, {
                              labels: on
                                ? open.labels.filter((x) => x !== l.id)
                                : [...open.labels, l.id],
                            })
                          }
                        >
                          <span className="grid size-[15px] flex-none place-items-center">
                            <span
                              className="size-2 flex-none rounded-full"
                              style={{ background: l.color }}
                            />
                          </span>
                          <span className={CLIP_CLASS} onPointerEnter={showFull}>
                            {l.label}
                          </span>
                        </button>
                      );
                    })}
                  </dd>
                </div>
              )}
              {people.length > 0 && (
                <div className={FIELD_ROW_CLASS}>
                  <dt className={FIELD_LABEL_CLASS}>Assignee</dt>
                  <dd className="m-0 flex min-w-0 flex-wrap gap-x-1 gap-y-0.5">
                    {people.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className={CHOICE_BTN_CLASS}
                        aria-pressed={open.assignee === p.id}
                        onClick={() =>
                          update(open.id, { assignee: open.assignee === p.id ? undefined : p.id })
                        }
                      >
                        <Avatar person={p} size={20} />
                        <span className={CLIP_CLASS} onPointerEnter={showFull}>
                          {p.name.trim().split(/\s+/)[0] || "No name"}
                        </span>
                      </button>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
            <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-2.5 ps-2 text-[12px] leading-4 tabular-nums text-muted-foreground/70">
              <span>{open.created && `Created ${open.created}`}</span>
              <button
                type="button"
                className="m-0 inline-flex h-[30px] flex-none cursor-pointer items-center rounded-md border-0 bg-transparent px-2.5 font-inherit text-[13px] text-destructive transition-colors duration-[140ms] hover:bg-destructive-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:h-9"
                onClick={() => removeTask(open.id)}
              >
                Delete task
              </button>
            </div>
          </>
        )}
      </aside>
    </section>
  );
}

function Avatar({
  person,
  size,
  className,
}: {
  person: TaskPerson;
  size: number;
  className?: string;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  return person.avatar && broken !== person.avatar ? (
    <img
      className={cn(
        "flex-none rounded-full object-cover shadow-[0_0_0_0.5px_rgba(0,0,0,0.08)] dark:shadow-[0_0_0_0.5px_rgba(255,255,255,0.1)]",
        className,
      )}
      src={person.avatar}
      alt={person.name}
      title={person.name}
      width={size}
      height={size}
      loading="lazy"
      onError={() => setBroken(person.avatar ?? null)}
    />
  ) : (
    <span
      className={cn(
        "grid flex-none place-items-center rounded-full bg-info-soft text-[8.5px] font-semibold leading-none text-info",
        className,
      )}
      style={{ width: size, height: size }}
      title={person.name}
      role="img"
      aria-label={person.name}
    >
      {initial(person.name)}
    </span>
  );
}

function PriorityIcon({ level }: { level: number }) {
  if (level === 4) {
    return (
      <svg className="size-[15px] flex-none" data-level={4} viewBox="0 0 16 16" aria-hidden="true">
        <rect className="fill-destructive" x="2" y="2" width="12" height="12" rx="3" />
        <path
          className="stroke-card"
          d="M8 4.8v3.6M8 10.9v.3"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  const activeFill =
    level === 1
      ? "fill-info"
      : level === 2
        ? "fill-chart-4"
        : level === 3
          ? "fill-destructive"
          : "fill-input/60";
  return (
    <svg
      className="size-[15px] flex-none"
      data-level={level}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      {[0, 1, 2].map((i) => {
        const on = i < level;
        return (
          <rect
            key={i}
            x={2.5 + i * 4}
            y={10 - i * 3}
            width="3"
            height={3.5 + i * 3}
            rx="1"
            data-on={on || undefined}
            className={on ? activeFill : "fill-input/60"}
          />
        );
      })}
    </svg>
  );
}

function Ring({ done, total }: { done: number; total: number }) {
  const c = 2 * Math.PI * 5;
  return (
    <svg viewBox="0 0 14 14" width="12" height="12" aria-hidden="true">
      <circle className="stroke-input/60" cx="7" cy="7" r="5" fill="none" strokeWidth="2" />
      <circle
        cx="7"
        cy="7"
        r="5"
        fill="none"
        className="stroke-muted-foreground"
        strokeWidth="2"
        strokeDasharray={`${(Math.min(Math.max(0, done), total) / Math.max(1, total)) * c} ${c}`}
        transform="rotate(-90 7 7)"
      />
    </svg>
  );
}

const Hi = ({ size = 15, children }: { size?: number; children: ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);
const StarIcon = () => (
  <Hi>
    <path d="M13.7276 3.44418L15.4874 6.99288C15.7274 7.48687 16.3673 7.9607 16.9073 8.05143L20.0969 8.58575C22.1367 8.92853 22.6167 10.4206 21.1468 11.8925L18.6671 14.3927C18.2471 14.8161 18.0172 15.6327 18.1471 16.2175L18.8571 19.3125C19.417 21.7623 18.1271 22.71 15.9774 21.4296L12.9877 19.6452C12.4478 19.3226 11.5579 19.3226 11.0079 19.6452L8.01827 21.4296C5.8785 22.71 4.57865 21.7522 5.13859 19.3125L5.84851 16.2175C5.97849 15.6327 5.74852 14.8161 5.32856 14.3927L2.84884 11.8925C1.389 10.4206 1.85895 8.92853 3.89872 8.58575L7.08837 8.05143C7.61831 7.9607 8.25824 7.48687 8.49821 6.99288L10.258 3.44418C11.2179 1.51861 12.7777 1.51861 13.7276 3.44418Z" />
  </Hi>
);
const SearchIcon = () => (
  <Hi size={14}>
    <path d="M17 17L21 21" />
    <path d="M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z" />
  </Hi>
);
const FilterIcon = () => (
  <Hi>
    <path d="M8.85746 12.5061C6.36901 10.6456 4.59564 8.59915 3.62734 7.44867C3.3276 7.09253 3.22938 6.8319 3.17033 6.3728C2.96811 4.8008 2.86701 4.0148 3.32795 3.5074C3.7889 3 4.60404 3 6.23433 3H17.7657C19.396 3 20.2111 3 20.672 3.5074C21.133 4.0148 21.0319 4.8008 20.8297 6.37281C20.7706 6.83191 20.6724 7.09254 20.3726 7.44867C19.403 8.60062 17.6261 10.6507 15.1326 12.5135C14.907 12.6821 14.7583 12.9567 14.7307 13.2614C14.4837 15.992 14.2559 17.4876 14.1141 18.2442C13.8853 19.4657 12.1532 20.2006 11.226 20.8563C10.6741 21.2466 10.0043 20.782 9.93278 20.1778C9.79643 19.0261 9.53961 16.6864 9.25927 13.2614C9.23409 12.9539 9.08486 12.6761 8.85746 12.5061Z" />
  </Hi>
);

const CompactIcon = () => (
  <Hi>
    <path d="M20.1088 3.89124C21.5 5.28249 21.5 7.52166 21.5 12C21.5 16.4783 21.5 18.7175 20.1088 20.1088C18.7175 21.5 16.4783 21.5 12 21.5C7.52166 21.5 5.28249 21.5 3.89124 20.1088C2.5 18.7175 2.5 16.4783 2.5 12C2.5 7.52166 2.5 5.28249 3.89124 3.89124C5.28249 2.5 7.52166 2.5 12 2.5C16.4783 2.5 18.7175 2.5 20.1088 3.89124Z" />
    <path d="M21.5 12L2.50078 12" />
  </Hi>
);
const PlusIcon = () => (
  <Hi>
    <path d="M12 4V20M20 12H4" />
  </Hi>
);
const CloseIcon = ({ size = 15 }: { size?: number }) => (
  <Hi size={size}>
    <path d="M18 6L6.00081 17.9992M17.9992 18L6 6.00085" />
  </Hi>
);
const TickIcon = () => (
  <Hi size={14}>
    <path d="M5 14L8.5 17.5L19 6.5" />
  </Hi>
);
const ClockIcon = () => (
  <Hi size={13}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 8V12L14 14" />
  </Hi>
);
const PullRequestIcon = () => (
  <Hi size={13}>
    <path d="M6 8L6 16" />
    <path d="M18 16V12C18 9.17156 18 7.75735 17.1213 6.87867C16.2426 5.99999 14.8284 5.99999 12 5.99999L11 5.99999M11 5.99999C11 5.29976 12.9943 3.99152 13.5 3.49999M11 5.99999C11 6.70022 12.9943 8.00846 13.5 8.49999" />
    <circle cx="6" cy="18" r="2" />
    <circle cx="6" cy="6" r="2" />
    <circle cx="18" cy="18" r="2" />
  </Hi>
);
