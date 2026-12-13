"use client";

import {
  memo,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { useSmoothHeight } from "../internal/use-smooth-height";

export type DataColumn = {
  key: string;
  label: string;
  icon?: ReactNode;
  type?: "title" | "tag" | "link" | "number" | "text";
  width?: string;
  editable?: boolean;
  options?: string[];
  format?: (value: number) => string;
};

export type DataRow = {
  id: string;
  logo?: ReactNode;
  [key: string]: ReactNode;
};

export type TagTone = "blue" | "violet" | "pink" | "green" | "amber" | "gray";

export type DataTableProps = {
  title: string;
  icon?: ReactNode;
  columns: DataColumn[];
  rows: DataRow[];
  tagTones?: Record<string, TagTone>;
  editable?: boolean;
  onRowsChange?: (rows: DataRow[]) => void;
  onSelectionChange?: (ids: string[]) => void;
  className?: string;
};

type CellEdit = { cell: Cell; value: string };
type CellRange = { r1: number; r2: number; c1: number; c2: number };
function fillRange(range: CellRange, value = "") {
  return Array.from({ length: range.r2 - range.r1 + 1 }, () =>
    Array<string>(range.c2 - range.c1 + 1).fill(value),
  );
}
type Cell = { r: number; c: number };
type Sort = { key: string; dir: "asc" | "desc" } | null;

const text = (v: ReactNode) =>
  typeof v === "string" ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : "";

const short = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const full = new Intl.NumberFormat("en-US", { maximumFractionDigits: 10 });
const minus = (s: string) => s.replace(/^-/, "\u2212");
const formatNumber = (n: number) => minus((Math.abs(n) >= 1000 ? whole : short).format(n));
const letter = (c: number) => String.fromCharCode(65 + (c % 26));
const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

function parse(value: string, column: DataColumn): string | number {
  const v = value.trim();
  if (column.type !== "number") return v;
  if (v === "") return "";
  const signed = v
    .replace(/\u2212/g, "-")
    .replace(/^\((.+)\)$/, "-$1")
    .replace(/^([+-]?)\p{Sc}\s*/u, "$1")
    .replace(/\s*[\p{Sc}%]$/u, "");
  if (!/^[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(signed))
    return v;
  const n = Number(signed.replace(/,/g, ""));
  return Number.isFinite(n) ? n : v;
}

const NO_TONES: Record<string, TagTone> = {};

const TAG_TONE_CLASSES: Record<TagTone, string> = {
  blue: "bg-info-soft text-info",
  violet: "bg-[color-mix(in_srgb,var(--ui-violet)_12%,transparent)] text-[var(--ui-violet)]",
  pink: "bg-[color-mix(in_srgb,var(--ui-pink)_12%,transparent)] text-[var(--ui-pink)]",
  green: "bg-success-soft text-success",
  amber: "bg-warning-soft text-warning",
  gray: "bg-muted text-muted-foreground",
};

const TAG_BASE_CLASS =
  "inline-block h-5 max-w-full truncate rounded-[5px] px-1.5 align-middle text-[12px] leading-5 font-medium forced-colors:border forced-colors:border-[CanvasText]";

const FOOT_BTN_BASE =
  "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent font-medium whitespace-nowrap [font:inherit] transition-[background-color,color] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(hover:none)_and_(pointer:coarse)]:h-9 motion-reduce:transition-none [&_svg]:block [&_svg]:flex-none";

const FOOT_BTN_NEUTRAL = cn(
  FOOT_BTN_BASE,
  "pe-2.5 ps-2 text-muted-foreground hover:bg-muted/60 hover:text-foreground [&_svg]:text-muted-foreground/80 [&_svg]:transition-colors [&_svg]:duration-150 hover:[&_svg]:text-foreground motion-reduce:[&_svg]:transition-none",
);

const FOOT_BTN_DANGER = cn(
  FOOT_BTN_BASE,
  "pe-2.5 ps-2 text-destructive hover:bg-destructive-soft hover:text-destructive [&_svg]:text-destructive",
);

export function DataTable({
  title,
  icon,
  columns,
  rows: initialRows,
  tagTones = NO_TONES,
  editable = true,
  onRowsChange,
  onSelectionChange,
  className,
}: DataTableProps) {
  const gridId = useId();

  const [rows, setRowsState] = useState(initialRows);
  const history = useRef<{ past: DataRow[][]; future: DataRow[][] }>({ past: [], future: [] });
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<Sort>(null);
  const { active, anchor, sel, setActive, setAnchor } = useGridSelection();
  const [editing, setEditing] = useState<CellEdit | null>(null);
  const [dragging, setDragging] = useState(false);
  const [, force] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);
  const morphRef = useSmoothHeight(gridRef);
  const added = useRef(0);

  const view = useMemo(() => {
    if (!sort || !columns.some((c) => c.key === sort.key)) return rows;
    const col = columns.find((c) => c.key === sort.key);
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = a[sort.key];
      const y = b[sort.key];
      if (text(x) === "" || text(y) === "") return Number(text(x) === "") - Number(text(y) === "");
      if (col?.type === "number") {
        const a = Number(parse(text(x), col));
        const b = Number(parse(text(y), col));
        if (Number.isFinite(a) && Number.isFinite(b)) return (a - b) * dir;
        if (Number.isFinite(a) !== Number.isFinite(b)) return Number.isFinite(a) ? -1 : 1;
      }
      return text(x).localeCompare(text(y), undefined, { numeric: true }) * dir;
    });
  }, [rows, sort, columns]);

  const canEdit = (c: number) => editable && !!columns[c] && columns[c].editable !== false;
  const source = useRef(initialRows);
  const previousColumns = useRef(columns);
  useLayoutEffect(() => {
    const externalChange = source.current !== initialRows && initialRows !== rows;
    source.current = initialRows;
    if (externalChange) {
      setRowsState(initialRows);
      history.current = { past: [], future: [] };
      const ids = new Set(initialRows.map((row) => row.id));
      setChecked((selected) => new Set([...selected].filter((id) => ids.has(id))));
    }
    const previous = previousColumns.current;
    const changedColumns =
      previous !== columns &&
      (previous.length !== columns.length ||
        columns.some((column, i) => column.key !== previous[i]?.key));
    if (externalChange || changedColumns) {
      setActive(null);
      setAnchor(null);
      setEditing(null);
      setDragging(false);
    }
    previousColumns.current = columns;
  }, [initialRows, rows, columns]);

  const { commitRows, undo, redo } = rowHistoryActions({
    onRowsChange,
    rows,
    setRowsState,
    history,
  });

  const range = useMemo(() => {
    if (!active || !view[active.r] || !columns[active.c]) return null;
    const a = anchor && view[anchor.r] && columns[anchor.c] ? anchor : active;
    return {
      r1: Math.min(a.r, active.r),
      r2: Math.max(a.r, active.r),
      c1: Math.min(a.c, active.c),
      c2: Math.max(a.c, active.c),
    };
  }, [active, anchor, view, columns]);

  const writeBlock = (start: Cell, matrix: string[][]) => {
    const updates = new Map<string, Record<string, string | number>>();
    matrix.forEach((line, dr) =>
      line.forEach((value, dc) => {
        const row = view[start.r + dr];
        const c = start.c + dc;
        const col = columns[c];
        if (!row || !col || !canEdit(c)) return;
        updates.set(row.id, { ...updates.get(row.id), [col.key]: parse(value, col) });
      }),
    );
    if (updates.size)
      commitRows(
        rows.map((row) => (updates.has(row.id) ? { ...row, ...updates.get(row.id) } : row)),
      );
  };

  const select = (cell: Cell, extend = false) => {
    if (!view.length || !columns.length) return;
    const r = Math.max(0, Math.min(view.length - 1, cell.r));
    const c = Math.max(0, Math.min(columns.length - 1, cell.c));
    if (!extend) setAnchor(null);
    else if (!sel.current.anchor) setAnchor(sel.current.active ?? { r, c });
    setActive({ r, c });
  };

  const { startEdit, restoreFocus, finishEdit } = useCellEditor({
    columns,
    editing,
    setEditing,
    gridRef,
    view,
    canEdit,
    writeBlock,
    select,
  });

  useEffect(() => {
    if (!active) return;
    gridRef.current
      ?.querySelector(`[data-cell="${active.r}-${active.c}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  useEffect(() => {
    if (!dragging) return;
    const stop = () => setDragging(false);
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, [dragging]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (
      editing ||
      e.nativeEvent.isComposing ||
      getEventTarget(e.nativeEvent) !== e.currentTarget ||
      !view.length ||
      !columns.length
    )
      return;
    const mod = isMac() ? e.metaKey : e.ctrlKey;
    if (mod && e.key.toLowerCase() === "z") {
      e.preventDefault();
      return e.shiftKey ? redo() : undo();
    }
    if (mod && e.key.toLowerCase() === "y") {
      e.preventDefault();
      return redo();
    }
    if (mod && e.key.toLowerCase() === "a") {
      e.preventDefault();
      setAnchor({ r: 0, c: 0 });
      setActive({ r: view.length - 1, c: columns.length - 1 });
      return;
    }
    const current = sel.current.active;
    if (!current) {
      if (e.key.startsWith("Arrow") || e.key === "Enter") {
        e.preventDefault();
        select({ r: 0, c: 0 });
      }
      return;
    }
    const { r, c } = current;
    const jump = mod;
    const moves: Record<string, Cell> = {
      ArrowUp: { r: jump ? 0 : r - 1, c },
      ArrowDown: { r: jump ? view.length - 1 : r + 1, c },
      ArrowLeft: { r, c: jump ? 0 : c - 1 },
      ArrowRight: { r, c: jump ? columns.length - 1 : c + 1 },
      Home: { r: mod ? 0 : r, c: 0 },
      End: { r: mod ? view.length - 1 : r, c: columns.length - 1 },
    };
    if (moves[e.key]) {
      e.preventDefault();
      return select(moves[e.key], e.shiftKey);
    }
    if (e.key === "Tab") {
      const next = c + (e.shiftKey ? -1 : 1);
      if (!columns[next]) return;
      e.preventDefault();
      return select({ r, c: next });
    }
    if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault();
      return startEdit(current);
    }
    if (e.key === "Escape" && active) {
      e.preventDefault();
      e.stopPropagation();
      setActive(null);
      return setAnchor(null);
    }
    if ((e.key === "Delete" || e.key === "Backspace") && range) {
      e.preventDefault();
      const blank = fillRange(range);
      return writeBlock({ r: range.r1, c: range.c1 }, blank);
    }
    if (e.key.length === 1 && !mod && !e.altKey && columns[c].type !== "tag") {
      e.preventDefault();
      startEdit(current, e.key);
    }
  };

  const { onCopy, onCut, onPaste } = gridClipboard({
    columns,
    active,
    editing,
    view,
    range,
    writeBlock,
  });

  const toggleSort = (key: string) =>
    setSort((s) =>
      s?.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : null,
    );

  const updateChecked = (next: Set<string>) => {
    setChecked(next);
    onSelectionChange?.(rows.filter((r) => next.has(r.id)).map((r) => r.id));
  };
  const all = view.length > 0 && checked.size === view.length;
  const some = checked.size > 0 && !all;

  const addRow = () => {
    if (!columns.length) return;
    do {
      added.current += 1;
    } while (rows.some((r) => r.id === "new-" + added.current));
    const key = columns.find((c) => c.type === "title")?.key ?? columns[0].key;
    const row: DataRow = { id: `new-${added.current}`, [key]: "" };
    commitRows([...rows, row]);
    setSort(null);
    const cell = {
      r: rows.length,
      c: Math.max(
        0,
        columns.findIndex((c) => c.key === key),
      ),
    };
    setActive(cell);
    setAnchor(null);
    setEditing({ cell, value: "" });
  };

  const deleteChecked = () => {
    commitRows(rows.filter((r) => !checked.has(r.id)));
    updateChecked(new Set());
    setActive(null);
    setAnchor(null);
  };

  const tagOptions = (col: DataColumn) =>
    col.options ?? [...new Set(rows.map((r) => text(r[col.key])).filter(Boolean))];

  const summary = summarizeSelection({ columns, active, view, range });

  const api = useRef<RowApi>(null!);
  api.current = {
    down: (e, r, c, isEditing) => {
      if (isEditing || e.button !== 0) return;
      const target = getEventTarget(e.nativeEvent);
      if (target instanceof Element && target.closest("a")) return;
      e.preventDefault();
      gridRef.current?.focus({ preventScroll: true });
      select({ r, c }, e.shiftKey);
      setDragging(true);
    },
    enter: (r, c) => {
      if (!dragging) return;
      if (!sel.current.anchor) setAnchor(sel.current.active);
      setActive({ r, c });
    },
    edit: (r, c) => startEdit({ r, c }),
    toggle: (id) => {
      const next = new Set(checked);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      updateChecked(next);
    },
    change: (value) => editing && setEditing({ cell: editing.cell, value }),
    done: (r, c, save, move, picked) => {
      restoreFocus.current = move !== "blur";
      finishEdit(
        save,
        move && move !== "blur"
          ? {
              r: r + (move === "down" ? 1 : 0),
              c: c + (move === "right" ? 1 : move === "left" ? -1 : 0),
            }
          : undefined,
        picked,
      );
    },
    options: tagOptions,
  };
  const activeId = active && !editing ? [gridId, active.r, active.c].join("-") : undefined;
  const mod = isMac() ? "⌘" : "Ctrl";

  return (
    <section
      data-slot="data-table"
      className={cn(
        "box-border w-full min-w-0 overflow-hidden rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground antialiased shadow-xs forced-colors:border-[CanvasText] [&_svg]:block [&_svg]:flex-none",
        className,
      )}
      aria-label={title}
    >
      <header
        data-slot="data-table-head"
        className="flex min-h-[52px] items-center gap-2 py-3 pe-3 ps-4 max-[480px]:ps-3.5"
      >
        {icon && (
          <span
            data-slot="data-table-title-icon"
            className="grid flex-none [&_svg]:h-[18px] [&_svg]:w-[18px]"
          >
            {icon}
          </span>
        )}
        <h3
          data-slot="data-table-title"
          className="m-0 min-w-0 wrap-anywhere text-[15px] leading-6 font-medium text-foreground"
          title={title}
        >
          {title}
        </h3>
        {editable && (
          <div data-slot="data-table-tools" className="ms-auto flex flex-none gap-0.5">
            <button
              type="button"
              data-slot="data-table-tool"
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color,opacity] duration-150 ease-out enabled:hover:bg-muted/60 enabled:hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default disabled:opacity-40 [@media(hover:none)_and_(pointer:coarse)]:h-9 [@media(hover:none)_and_(pointer:coarse)]:w-9 motion-reduce:transition-none"
              aria-label={`Undo (${mod} Z)`}
              title={`Undo · ${mod} Z`}
              disabled={!history.current.past.length}
              onClick={() => {
                undo();
                force((n) => n + 1);
              }}
            >
              <UndoIcon />
            </button>
            <button
              type="button"
              data-slot="data-table-tool"
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color,opacity] duration-150 ease-out enabled:hover:bg-muted/60 enabled:hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default disabled:opacity-40 [@media(hover:none)_and_(pointer:coarse)]:h-9 [@media(hover:none)_and_(pointer:coarse)]:w-9 motion-reduce:transition-none"
              aria-label={`Redo (${mod} Shift Z)`}
              title={`Redo · ${mod} ⇧ Z`}
              disabled={!history.current.future.length}
              onClick={() => {
                redo();
                force((n) => n + 1);
              }}
            >
              <RedoIcon />
            </button>
          </div>
        )}
      </header>

      <div data-slot="data-table-body">
        <div
          data-slot="data-table-morph"
          className="overflow-hidden data-[smooth]:[transition:height_380ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          ref={morphRef}
        >
          <div
            ref={gridRef}
            data-slot="data-table-scroll"
            className="group/grid overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [scrollbar-width:thin] data-[dragging]:cursor-cell data-[dragging]:select-none"
            role="grid"
            aria-activedescendant={activeId}
            aria-label={title}
            aria-rowcount={view.length + 1}
            aria-multiselectable="true"
            tabIndex={0}
            onKeyDown={onKeyDown}
            onCopy={onCopy}
            onCut={onCut}
            onPaste={onPaste}
            data-dragging={dragging || undefined}
          >
            <table
              data-slot="data-table-table"
              className="w-full min-w-[600px] table-fixed border-collapse text-[13px] leading-5"
              role="presentation"
            >
              <colgroup>
                <col style={{ width: 40 }} />
                {columns.map((c) => (
                  <col key={c.key} style={c.width ? { width: c.width } : undefined} />
                ))}
              </colgroup>
              <thead>
                <tr role="row">
                  <th
                    className="relative h-9 border-t border-border/70 p-0 text-center align-middle whitespace-nowrap"
                    role="columnheader"
                  >
                    <Checkbox
                      checked={all}
                      mixed={some}
                      label="Select all rows"
                      onChange={() =>
                        updateChecked(all ? new Set() : new Set(view.map((r) => r.id)))
                      }
                    />
                  </th>
                  {columns.map((col, c) => {
                    const dir = sort?.key === col.key ? sort.dir : null;
                    return (
                      <th
                        key={col.key}
                        role="columnheader"
                        aria-sort={
                          dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"
                        }
                        data-type={col.type}
                        data-col-active={(range && c >= range.c1 && c <= range.c2) || undefined}
                        className="relative h-9 overflow-hidden border-t border-border/70 px-1.5 text-start align-middle text-[12px] leading-4 font-medium text-ellipsis whitespace-nowrap text-muted-foreground transition-colors duration-150 ease-out data-[col-active]:text-foreground motion-reduce:transition-none"
                      >
                        <button
                          type="button"
                          className="group/th flex h-7 w-full cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent px-1.5 text-start [font:inherit] text-inherit transition-[background-color,color] duration-150 ease-out hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                          onClick={() => toggleSort(col.key)}
                        >
                          {col.icon && (
                            <span className="grid flex-none text-muted-foreground/80">
                              {col.icon}
                            </span>
                          )}
                          <span className="truncate" title={col.label}>
                            {col.label}
                          </span>
                          <span
                            className="ms-auto grid flex-none text-muted-foreground/80 opacity-0 [transition:opacity_140ms_ease,transform_220ms_cubic-bezier(0.22,1,0.36,1)] group-hover/th:opacity-100 data-[dir]:opacity-100 data-[dir]:text-info data-[dir=asc]:rotate-180 motion-reduce:transition-none"
                            data-dir={dir ?? undefined}
                            aria-hidden="true"
                          >
                            <SortIcon />
                          </span>
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {view.map((row, r) => {
                  const inRows = !!range && r >= range.r1 && r <= range.r2;
                  const editsHere = editing?.cell.r === r;
                  return (
                    <Row
                      key={row.id}
                      row={row}
                      r={r}
                      columns={columns}
                      tones={tagTones}
                      editable={editable}
                      checked={checked.has(row.id)}
                      activeId={active?.r === r ? activeId : undefined}
                      activeC={active?.r === r ? active.c : -1}
                      c1={inRows ? range.c1 : -1}
                      c2={inRows ? range.c2 : -1}
                      editC={editsHere ? editing.cell.c : -1}
                      editValue={editsHere ? editing.value : ""}
                      api={api}
                    />
                  );
                })}
              </tbody>
            </table>
            {view.length === 0 && (
              <p
                data-slot="data-table-empty"
                className="m-0 border-t border-border/70 p-6 text-center text-muted-foreground"
              >
                No rows yet
              </p>
            )}
          </div>
        </div>
      </div>

      <footer
        data-slot="data-table-foot"
        className="flex min-h-11 items-center justify-between gap-3 border-t border-border/70 py-2 pe-4 ps-2 max-[480px]:pe-3.5"
      >
        {checked.size > 0 ? (
          <div
            data-slot="data-table-bulk"
            className="flex min-w-0 items-center gap-0.5 ps-2"
            role="status"
          >
            <span className="me-2 font-medium whitespace-nowrap text-foreground">
              {checked.size.toLocaleString("en-US")} selected
            </span>
            {editable && (
              <button
                type="button"
                data-slot="data-table-add"
                className={FOOT_BTN_DANGER}
                onClick={deleteChecked}
              >
                <TrashIcon />
                Delete
              </button>
            )}
            <button
              type="button"
              data-slot="data-table-add"
              className={cn(FOOT_BTN_NEUTRAL, "px-2.5")}
              onClick={() => updateChecked(new Set())}
            >
              Clear
            </button>
          </div>
        ) : editable ? (
          <button
            type="button"
            data-slot="data-table-add"
            className={FOOT_BTN_NEUTRAL}
            disabled={!columns.length}
            onClick={addRow}
          >
            <PlusIcon />
            Add row
          </button>
        ) : (
          <span />
        )}
        <span
          data-slot="data-table-summary"
          className="min-w-0 truncate text-[12px] leading-4 tabular-nums text-muted-foreground"
          aria-live="polite"
        >
          {summary ?? (editable ? "Double-click a cell to edit" : "")}
        </span>
      </footer>
    </section>
  );
}

type EditExit = "down" | "right" | "left" | "blur";

type RowApi = {
  down: (e: ReactPointerEvent, r: number, c: number, isEditing: boolean) => void;
  enter: (r: number, c: number) => void;
  edit: (r: number, c: number) => void;
  toggle: (id: string) => void;
  change: (value: string) => void;
  done: (r: number, c: number, save: boolean, move?: EditExit, picked?: string) => void;
  options: (col: DataColumn) => string[];
};

const Row = memo(function Row({
  row,
  r,
  columns,
  tones,
  editable,
  checked,
  activeId,
  activeC,
  c1,
  c2,
  editC,
  editValue,
  api,
}: {
  row: DataRow;
  r: number;
  columns: DataColumn[];
  tones: Record<string, TagTone>;
  editable: boolean;
  checked: boolean;
  activeId?: string;
  activeC: number;
  c1: number;
  c2: number;
  editC: number;
  editValue: string;
  api: RefObject<RowApi>;
}) {
  const titleKey = columns.find((x) => x.type === "title")?.key ?? columns[0]?.key;
  return (
    <tr
      role="row"
      data-selected={checked || undefined}
      className="transition-colors duration-150 ease-out hover:bg-muted/35 data-[selected]:bg-info/10 motion-reduce:transition-none"
    >
      <td
        className="relative h-10 border-t border-border/70 p-0 text-center align-middle whitespace-nowrap [@media(hover:none)_and_(pointer:coarse)]:h-11"
        role="gridcell"
      >
        <Checkbox
          checked={checked}
          label={`Select ${(titleKey && text(row[titleKey])) || "row"}`}
          onChange={() => api.current.toggle(row.id)}
        />
      </td>
      {columns.map((col, c) => {
        const isActive = activeC === c;
        const isEditing = editC === c;
        const inRange = c >= c1 && c <= c2;
        return (
          <td
            key={col.key}
            role="gridcell"
            id={isActive ? activeId : undefined}
            data-cell={`${r}-${c}`}
            data-type={col.type}
            data-active={isActive || undefined}
            data-in-range={(inRange && !isActive) || undefined}
            data-editing={isEditing || undefined}
            aria-selected={inRange}
            aria-readonly={!(editable && col.editable !== false) || undefined}
            className="relative h-10 cursor-cell overflow-hidden border-t border-border/70 px-3 text-start align-middle text-ellipsis whitespace-nowrap [@media(hover:none)_and_(pointer:coarse)]:h-11 data-[in-range]:bg-info/10 data-[editing]:overflow-visible data-[editing]:bg-card data-[editing]:p-0 data-[active]:after:pointer-events-none data-[active]:after:absolute data-[active]:after:inset-[1px] data-[active]:after:rounded-[4px] data-[active]:after:content-[''] data-[active]:after:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--info)_45%,transparent)] group-focus-within/grid:data-[active]:after:shadow-[inset_0_0_0_1.5px_var(--info)] forced-colors:data-[active]:after:outline-2 forced-colors:data-[active]:after:outline-[Highlight]"
            onPointerDown={(e) => api.current.down(e, r, c, isEditing)}
            onPointerEnter={() => api.current.enter(r, c)}
            onDoubleClick={() => api.current.edit(r, c)}
          >
            {isEditing ? (
              <Editor
                column={col}
                value={editValue}
                options={col.type === "tag" ? api.current.options(col) : undefined}
                tones={tones}
                onChange={(value) => api.current.change(value)}
                onDone={(save, move, picked) => api.current.done(r, c, save, move, picked)}
              />
            ) : (
              <Value column={col} row={row} tone={tones} />
            )}
          </td>
        );
      })}
    </tr>
  );
});

function Value({
  column,
  row,
  tone,
}: {
  column: DataColumn;
  row: DataRow;
  tone: Record<string, TagTone>;
}) {
  const value = row[column.key];
  if (column.type === "title") {
    return (
      <span className="flex min-w-0 items-center gap-2">
        {row.logo ? (
          <span className="grid h-4 w-4 flex-none place-items-center [&_svg]:h-full [&_svg]:w-full">
            {row.logo}
          </span>
        ) : (
          <span className="grid h-4 w-4 flex-none place-items-center rounded-[4px] bg-muted" />
        )}
        <span
          className="truncate font-medium text-foreground data-[empty]:font-normal data-[empty]:text-muted-foreground/60"
          data-empty={text(value) === "" || undefined}
          dir="auto"
          title={text(value) || undefined}
        >
          {text(value) || "Untitled"}
        </span>
      </span>
    );
  }
  if (text(value) === "") return null;
  if (column.type === "tag") {
    const toneKey = tone[text(value)] ?? "blue";
    return (
      <span
        className={cn(TAG_BASE_CLASS, TAG_TONE_CLASSES[toneKey])}
        data-tone={toneKey}
        dir="auto"
        title={text(value)}
      >
        {value}
      </span>
    );
  }
  if (column.type === "link") {
    const href = /^https?:\/\//.test(text(value)) ? text(value) : `https://${text(value)}`;
    return (
      <a
        className="text-muted-foreground underline decoration-border decoration-1 underline-offset-[3px] transition-[text-decoration-color,color] duration-150 ease-out hover:text-foreground hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none"
        href={href}
        target="_blank"
        rel="noreferrer"
        tabIndex={-1}
        title={href}
      >
        {text(value).replace(/^https?:\/\//, "")}
      </a>
    );
  }
  if (column.type === "number" && typeof value === "number") {
    let n: string;
    try {
      n = column.format ? String(column.format(value)) : formatNumber(value);
    } catch {
      n = formatNumber(value);
    }
    return (
      <span className="tabular-nums text-muted-foreground" title={minus(full.format(value))}>
        {n}
      </span>
    );
  }
  return (
    <span
      className="tabular-nums text-muted-foreground"
      dir="auto"
      title={text(value) || undefined}
    >
      {value}
    </span>
  );
}

function Editor({
  column,
  value,
  options,
  tones = {},
  onChange,
  onDone,
}: {
  column: DataColumn;
  value: string;
  options?: string[];
  tones?: Record<string, TagTone>;
  onChange: (value: string) => void;
  onDone: (save: boolean, move?: EditExit, picked?: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const end = el.value.length;
    el.setSelectionRange(end, end);
  }, []);

  if (options)
    return (
      <TagPicker
        label={column.label}
        value={value}
        options={options}
        tones={tones}
        onChange={onChange}
        onDone={onDone}
      />
    );

  return (
    <input
      ref={ref}
      className={cn(
        "h-full w-full border-0 bg-transparent px-3 [font:inherit] text-foreground caret-info outline-none focus-visible:outline-none",
        column.type === "number" && "tabular-nums",
      )}
      value={value}
      inputMode={column.type === "number" ? "decimal" : undefined}
      aria-label={column.label}
      onChange={(e) => onChange(e.currentTarget.value)}
      onBlur={() => onDone(true, "blur")}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Enter") {
          e.preventDefault();
          onDone(true, "down");
        } else if (e.key === "Tab") {
          e.preventDefault();
          onDone(true, e.shiftKey ? "left" : "right");
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onDone(false);
        }
      }}
    />
  );
}

function TagPicker({
  label,
  value,
  options,
  tones,
  onChange,
  onDone,
}: {
  label: string;
  value: string;
  options: string[];
  tones: Record<string, TagTone>;
  onChange: (value: string) => void;
  onDone: (save: boolean, move?: EditExit, picked?: string) => void;
}) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const originRef = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const place = () => {
      const cell = anchorRef.current?.closest("td");
      const menu = menuRef.current;
      if (!cell || !menu) return;
      const box = cell.getBoundingClientRect();
      const height = menu.offsetHeight;
      const below = window.innerHeight - box.top - 4;
      const top = below >= height + 8 ? box.top + 4 : Math.max(8, box.bottom - 4 - height);
      const origin = originRef.current?.getBoundingClientRect() ?? { left: 0, top: 0 };
      setPos({
        left: box.left + 6 - origin.left,
        top: top - origin.top,
        width: Math.max(box.width - 12, 160),
      });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, []);

  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!menuRef.current?.contains(getEventTarget(e) as Node)) onDone(false, "blur");
    };
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [onDone]);

  return (
    <span ref={anchorRef} className="block">
      <span
        ref={originRef}
        className="pointer-events-none fixed top-0 left-0 h-0 w-0"
        aria-hidden="true"
      />
      <div
        ref={menuRef}
        data-slot="data-table-picker"
        className="fixed z-50 grid gap-0.5 rounded-lg border border-border/80 bg-popover p-1 shadow-float animate-in fade-in-0 slide-in-from-top-1 zoom-in-95 duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both forced-colors:border-[CanvasText] motion-reduce:animate-none"
        role="listbox"
        aria-label={label}
        style={
          pos ? { left: pos.left, top: pos.top, minWidth: pos.width } : { visibility: "hidden" }
        }
      >
        {options.map((o) => {
          const selected = o === value;
          const toneKey = tones[o] ?? "blue";
          return (
            <button
              key={o}
              type="button"
              role="option"
              aria-selected={selected}
              className="flex h-8 cursor-pointer items-center justify-between gap-3 rounded-sm border-0 bg-transparent px-1.5 text-start [font:inherit] hover:bg-muted focus-visible:bg-muted focus-visible:outline-none [@media(hover:none)_and_(pointer:coarse)]:h-10"
              autoFocus={selected || (!value && o === options[0])}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                onChange(o);
                onDone(true, undefined, o);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  onDone(false);
                }
                const items = [
                  ...(e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                    "button",
                  ) ?? []),
                ];
                const i = items.indexOf(e.currentTarget);
                if (e.key === "ArrowDown") items[Math.min(items.length - 1, i + 1)]?.focus();
                if (e.key === "ArrowUp") items[Math.max(0, i - 1)]?.focus();
                if (e.key.startsWith("Arrow")) e.preventDefault();
              }}
            >
              <span className={cn(TAG_BASE_CLASS, TAG_TONE_CLASSES[toneKey])} data-tone={toneKey}>
                {o}
              </span>
              <svg
                viewBox="0 0 16 16"
                className={cn(
                  "h-4 w-4 flex-none fill-none stroke-info stroke-[1.5] [stroke-linecap:round] [stroke-linejoin:round]",
                  selected ? "opacity-100" : "opacity-0",
                )}
                aria-hidden="true"
              >
                <path d="m4 8.25 2.6 2.6L12 5.25" />
              </svg>
            </button>
          );
        })}
      </div>
    </span>
  );
}

function Checkbox({
  checked,
  mixed,
  label,
  onChange,
}: {
  checked: boolean;
  mixed?: boolean;
  label: string;
  onChange: () => void;
}) {
  const on = Boolean(checked || mixed);
  return (
    <button
      type="button"
      role="checkbox"
      data-slot="data-table-checkbox"
      aria-checked={mixed ? "mixed" : checked}
      aria-label={label}
      className={cn(
        "mx-auto grid h-3.5 w-3.5 flex-none cursor-pointer place-items-center rounded-[4px] border-0 p-0 transition-[background-color,box-shadow] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(hover:none)_and_(pointer:coarse)]:relative [@media(hover:none)_and_(pointer:coarse)]:after:absolute [@media(hover:none)_and_(pointer:coarse)]:after:-inset-3 [@media(hover:none)_and_(pointer:coarse)]:after:content-[''] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
        on
          ? "bg-primary shadow-none"
          : "bg-card shadow-[inset_0_0_0_0.5px_var(--input),0_1px_1px_0_rgb(0_0_0/0.04)] hover:shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--foreground)_45%,transparent),0_1px_1px_0_rgb(0_0_0/0.04)] dark:shadow-[inset_0_0_0_0.5px_var(--input)]",
      )}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onChange}
    >
      <svg
        viewBox="0 0 16 16"
        className={cn(
          "h-3 w-3 flex-none fill-none stroke-primary-foreground stroke-[1.6] [stroke-linecap:round] [stroke-linejoin:round] [transition:opacity_140ms_ease,transform_220ms_cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none",
          on ? "scale-100 opacity-100" : "scale-60 opacity-0",
        )}
        aria-hidden="true"
      >
        {mixed ? <path d="M5 8h6" /> : <path d="m4.5 8.25 2.25 2.25L11.5 5.75" />}
      </svg>
    </button>
  );
}

const line = (d: string, size = 16) => (
  <svg
    viewBox="0 0 16 16"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
const PlusIcon = () => line("M8 3.5v9M3.5 8h9");
const TrashIcon = () => line("M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5");
const UndoIcon = () => line("M5.5 3.5 2.5 6.5l3 3M2.5 6.5h7a3.5 3.5 0 0 1 0 7H7");
const RedoIcon = () => line("m10.5 3.5 3 3-3 3M13.5 6.5h-7a3.5 3.5 0 0 0 0 7H9");
const SortIcon = () => line("M8 3.5v9M5 9.5l3 3 3-3", 12);

const col = (d: string) => line(d, 14);
export const TextColumnIcon = () => col("M3 4h10M3 7h10M3 10h10M3 13h6");
export const TagColumnIcon = () => col("M3 3h4v4H3zM9 3h4v4H9zM3 9h4v4H3zM9 9h4v4H9z");
export const LinkColumnIcon = () =>
  col(
    "M6.5 9.5l3-3M7.25 4.75l1-1a2.5 2.5 0 0 1 3.5 3.5l-1 1M8.75 11.25l-1 1a2.5 2.5 0 0 1-3.5-3.5l1-1",
  );
export const NumberColumnIcon = () => col("M6 2.5 4.5 13.5M11.5 2.5 10 13.5M2.5 6h11M2 10.5h11");
export const DateColumnIcon = () => col("M3 4.5h10v9H3zM3 7.5h10M6 2.5v3M10 2.5v3");

function useGridSelection() {
  const [active, setActiveState] = useState<Cell | null>(null);
  const [anchor, setAnchorState] = useState<Cell | null>(null);

  const sel = useRef<{ active: Cell | null; anchor: Cell | null }>({ active: null, anchor: null });
  const setActive = (cell: Cell | null) => {
    sel.current.active = cell;
    setActiveState(cell);
  };
  const setAnchor = (cell: Cell | null) => {
    sel.current.anchor = cell;
    setAnchorState(cell);
  };
  return { active, anchor, sel, setActive, setAnchor };
}

function rowHistoryActions({
  onRowsChange,
  rows,
  setRowsState,
  history,
}: {
  onRowsChange: ((rows: DataRow[]) => void) | undefined;
  rows: DataRow[];
  setRowsState: React.Dispatch<React.SetStateAction<DataRow[]>>;
  history: React.RefObject<{ past: DataRow[][]; future: DataRow[][] }>;
}) {
  const commitRows = (next: DataRow[]) => {
    history.current.past.push(rows);
    if (history.current.past.length > 100) history.current.past.shift();
    history.current.future = [];
    setRowsState(next);
    onRowsChange?.(next);
  };
  const undo = () => {
    const prev = history.current.past.pop();
    if (!prev) return;
    history.current.future.push(rows);
    setRowsState(prev);
    onRowsChange?.(prev);
  };
  const redo = () => {
    const next = history.current.future.pop();
    if (!next) return;
    history.current.past.push(rows);
    setRowsState(next);
    onRowsChange?.(next);
  };
  return { commitRows, undo, redo };
}

function useCellEditor({
  columns,
  editing,
  setEditing,
  gridRef,
  view,
  canEdit,
  writeBlock,
  select,
}: {
  columns: DataColumn[];
  editing: CellEdit | null;
  setEditing: React.Dispatch<React.SetStateAction<CellEdit | null>>;
  gridRef: React.RefObject<HTMLDivElement | null>;
  view: DataRow[];
  canEdit: (c: number) => boolean;
  writeBlock: (start: Cell, matrix: string[][]) => void;
  select: (cell: Cell, extend?: boolean) => void;
}) {
  const startEdit = (cell: Cell, initial?: string) => {
    if (!canEdit(cell.c) || !view[cell.r]) return;
    setEditing({ cell, value: initial ?? text(view[cell.r][columns[cell.c].key]) });
  };
  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false;
      gridRef.current?.focus({ preventScroll: true });
    }
  }, [editing]);

  const finishEdit = (save: boolean, move?: Cell, picked?: string) => {
    if (editing && save && canEdit(editing.cell.c) && view[editing.cell.r]) {
      const value = picked ?? editing.value;
      const current = text(view[editing.cell.r]?.[columns[editing.cell.c].key]);
      if (value !== current) writeBlock(editing.cell, [[value]]);
    }
    setEditing(null);
    if (move) select(move);
  };
  return { startEdit, restoreFocus, finishEdit };
}

function gridClipboard({
  columns,
  active,
  editing,
  view,
  range,
  writeBlock,
}: {
  columns: DataColumn[];
  active: Cell | null;
  editing: CellEdit | null;
  view: DataRow[];
  range: CellRange | null;
  writeBlock: (start: Cell, matrix: string[][]) => void;
}) {
  const rangeText = () => {
    if (!range) return "";
    return view
      .slice(range.r1, range.r2 + 1)
      .map((row) =>
        columns
          .slice(range.c1, range.c2 + 1)
          .map((col) => text(row[col.key]).replace(/[\t\n]/g, " "))
          .join("\t"),
      )
      .join("\n");
  };
  const onCopy = (e: ClipboardEvent) => {
    if (editing || !range) return;
    e.preventDefault();
    e.clipboardData.setData("text/plain", rangeText());
  };
  const onCut = (e: ClipboardEvent) => {
    if (editing || !range) return;
    onCopy(e);
    const blank = fillRange(range);
    writeBlock({ r: range.r1, c: range.c1 }, blank);
  };
  const onPaste = (e: ClipboardEvent) => {
    if (editing || !active) return;
    e.preventDefault();
    const raw = e.clipboardData.getData("text/plain").replace(/\r/g, "").replace(/\n$/, "");
    if (!raw) return;
    const matrix = raw.split("\n").map((line) => line.split("\t"));
    if (matrix.length === 1 && matrix[0].length === 1 && range) {
      const fill = fillRange(range, matrix[0][0]);
      return writeBlock({ r: range.r1, c: range.c1 }, fill);
    }
    writeBlock(range ? { r: range.r1, c: range.c1 } : active, matrix);
  };
  return { onCopy, onCut, onPaste };
}

function summarizeSelection({
  columns,
  active,
  view,
  range,
}: {
  columns: DataColumn[];
  active: Cell | null;
  view: DataRow[];
  range: CellRange | null;
}) {
  if (!range || !active) return null;
  const cells = (range.r2 - range.r1 + 1) * (range.c2 - range.c1 + 1);
  if (cells === 1) return `${letter(active.c)}${active.r + 1}`;
  let filled = 0;
  let sum = 0;
  let numeric = false;
  for (let r = range.r1; r <= range.r2; r++)
    for (let c = range.c1; c <= range.c2; c++) {
      const v = view[r]?.[columns[c].key];
      if (text(v) !== "") filled++;
      if (columns[c].type === "number" && typeof v === "number") {
        numeric = true;
        sum += v;
      }
    }
  return `${filled.toLocaleString("en-US")} ${filled === 1 ? "value" : "values"}${numeric ? ` · Sum ${formatNumber(sum)}` : ""}`;
}
