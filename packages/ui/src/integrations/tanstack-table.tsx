"use client";
import { isChineseLocale } from "../internal/locale";

import {
  flexRender,
  getCoreRowModel,
  getGroupedRowModel,
  getExpandedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type Table,
  type TableOptions,
  type TableState,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "../components/button";
import { Checkbox } from "../components/checkbox";
import { TextField } from "../components/text-field";
import { useVoidmix } from "../ui/voidmix-provider";
import { Popover } from "../components/popover";

export type DataTableOptions<T> = Omit<TableOptions<T>, "getCoreRowModel"> & { paginate?: boolean };
export function useDataTable<T>({ paginate = true, ...options }: DataTableOptions<T>): Table<T> {
  return useReactTable({
    getCoreRowModel: getCoreRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    getGroupedRowModel: getGroupedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: paginate ? getPaginationRowModel() : undefined,
    columnResizeMode: "onChange",
    ...options,
  });
}

export type TableView = Pick<
  TableState,
  "pagination" | "globalFilter" | "sorting" | "columnVisibility" | "columnPinning" | "columnSizing"
> &
  Partial<Pick<TableState, "columnOrder" | "grouping">>;
export function getTableView<T>(table: Table<T>): TableView {
  const {
    pagination,
    globalFilter = "",
    sorting,
    columnVisibility,
    columnPinning,
    columnSizing,
    columnOrder,
    grouping,
  } = table.getState();
  return {
    pagination,
    globalFilter,
    sorting,
    columnVisibility,
    columnPinning,
    columnSizing,
    columnOrder,
    grouping,
  };
}

export function applyTableView<T>(table: Table<T>, view: TableView) {
  const cols = table.getAllLeafColumns();
  const ids = new Map(cols.map((c) => [c.id, c]));
  const pin = (side: "left" | "right") =>
    [...new Set(view.columnPinning[side] ?? [])].filter((id) => ids.get(id)?.getCanPin());
  const left = pin("left");
  const columnVisibility = Object.fromEntries(
    cols.filter((c) => c.getCanHide()).map((c) => [c.id, view.columnVisibility[c.id] !== false]),
  );
  if (cols.every((c) => columnVisibility[c.id] === false)) return;
  table.setState((old) => ({
    ...old,
    globalFilter: typeof view.globalFilter === "string" ? view.globalFilter : "",
    sorting: view.sorting.filter((s) => ids.get(s.id)?.getCanSort() && typeof s.desc === "boolean"),
    columnVisibility,
    ...(Array.isArray(view.columnOrder)
      ? { columnOrder: [...new Set(view.columnOrder)].filter((id) => ids.has(id)) }
      : {}),
    ...(Array.isArray(view.grouping)
      ? { grouping: [...new Set(view.grouping)].filter((id) => ids.get(id)?.getCanGroup()) }
      : {}),
    columnPinning: { left, right: pin("right").filter((id) => !left.includes(id)) },
    columnSizing: Object.fromEntries(
      Object.entries(view.columnSizing).filter(
        ([key, n]) => ids.has(key) && Number.isFinite(n) && n > 0,
      ),
    ),
    pagination: {
      pageIndex: Math.max(0, Math.trunc(view.pagination.pageIndex) || 0),
      pageSize: Math.max(1, Math.trunc(view.pagination.pageSize) || 10),
    },
  }));
}

/** Synchronize the filter, first sort and page only. Keep row data out of URLs. */
export function useTableUrl<T>(table: Table<T>, prefix = "table") {
  const [ready, setReady] = useState(false);
  const { pagination, sorting, globalFilter } = table.getState();
  useEffect(() => {
    function restore() {
      const params = new URLSearchParams(window.location.search);
      const col = params.get(prefix + ".sort");
      const n = Number(params.get(prefix + ".page"));
      const sort = table.getAllLeafColumns().find((c) => c.id === col && c.getCanSort());
      table.setState((old) => ({
        ...old,
        globalFilter: params.get(prefix + ".q") ?? "",
        sorting: sort ? [{ id: sort.id, desc: params.get(prefix + ".desc") === "1" }] : [],
        pagination: { ...old.pagination, pageIndex: Number.isSafeInteger(n) && n > 0 ? n - 1 : 0 },
      }));
    }
    restore();
    setReady(true);
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [prefix, table]);
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    for (const [k, v] of Object.entries({
      page: pagination.pageIndex ? String(pagination.pageIndex + 1) : "",
      sort: sorting[0]?.id,
      desc: sorting[0]?.desc ? "1" : "",
      q: String(globalFilter ?? ""),
    })) {
      if (v) url.searchParams.set(prefix + "." + k, v);
      else url.searchParams.delete(prefix + "." + k);
    }
    if (url.href !== window.location.href)
      window.history.replaceState(window.history.state, "", url);
  }, [ready, prefix, pagination.pageIndex, sorting, globalFilter]);
  return ready;
}

export function selectionColumn<T>(label: string): ColumnDef<T> {
  return {
    id: "selection",
    size: 46,
    enableSorting: false,
    enableResizing: false,
    enableHiding: false,
    enablePinning: false,
    header: ({ table }) => (
      <Checkbox
        aria-label={label}
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={table.getIsSomePageRowsSelected()}
        onChange={(e) => table.toggleAllPageRowsSelected(e.currentTarget.checked)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={label + " " + row.id}
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onChange={(e) => row.toggleSelected(e.currentTarget.checked)}
      />
    ),
  };
}

function pinStyle<T>(column: Column<T>, dir: "ltr" | "rtl", scale: number) {
  const pin = column.getIsPinned();
  return {
    width: column.getSize() * scale,
    ...(pin
      ? {
          position: "sticky" as const,
          zIndex: 1,
          [pin === "left" ? (dir === "rtl" ? "right" : "left") : dir === "rtl" ? "left" : "right"]:
            scale * (pin === "left" ? column.getStart("left") : column.getAfter("right")),
        }
      : {}),
  };
}

export function DataGrid<T>({
  table,
  label,
  virtual = false,
  height = 460,
  rowHeight = 48,
  empty,
  loading = false,
}: {
  table: Table<T>;
  label: string;
  virtual?: boolean;
  height?: number;
  rowHeight?: number;
  empty?: ReactNode;
  loading?: boolean;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const { locale, dir } = useVoidmix();
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = scroll.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setWidth(node.clientWidth));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const scale = Math.max(1, width / Math.max(1, table.getTotalSize()));
  const rows = table.getRowModel().rows;
  const list = useVirtualizer({
    enabled: virtual,
    count: rows.length,
    getScrollElement: () => scroll.current,
    estimateSize: () => rowHeight,
    overscan: 6,
    getItemKey: (i) => rows[i]!.id,
  });
  const windowRows = list.getVirtualItems();
  const head = table.getHeaderGroups();
  const total = table.getVisibleLeafColumns().length;
  const pad = (n: number) =>
    n > 0 ? (
      <tr aria-hidden="true">
        <td colSpan={total} style={{ height: n }} />
      </tr>
    ) : null;
  const visible = virtual ? windowRows.map((item) => rows[item.index]!) : rows;
  return (
    <div
      ref={scroll}
      data-slot="data-grid"
      tabIndex={0}
      role="group"
      aria-label={label}
      dir={dir}
      className="isolate overflow-auto rounded-panel border border-border bg-card focus-visible:outline-ring"
      style={{ maxHeight: height }}
    >
      <table
        aria-label={label}
        aria-busy={loading}
        aria-rowcount={rows.length + head.length}
        style={{ width: table.getTotalSize() * scale }}
        className="table-fixed border-separate border-spacing-0 text-start text-sm tabular-nums"
      >
        <thead className="sticky top-0 z-10 bg-muted">
          {head.map((group) => (
            <tr key={group.id}>
              {group.headers.map((h) => {
                const col = h.column,
                  sort = col.getIsSorted();
                const title = flexRender(col.columnDef.header, h.getContext());
                return (
                  <th
                    key={h.id}
                    colSpan={h.colSpan}
                    scope={h.colSpan > 1 ? "colgroup" : "col"}
                    aria-sort={sort ? (sort === "desc" ? "descending" : "ascending") : undefined}
                    className="relative border-b border-border bg-muted px-3 py-2.5 text-start text-xs font-medium text-muted-foreground"
                    style={{ ...pinStyle(col, dir, scale), width: h.getSize() * scale }}
                  >
                    {!h.isPlaceholder &&
                      (col.getCanSort() ? (
                        <button
                          className="flex w-full cursor-pointer items-center gap-2 text-start"
                          type="button"
                          onClick={col.getToggleSortingHandler()}
                        >
                          {title}
                          <span aria-hidden>
                            {sort === "asc" ? "↑" : sort === "desc" ? "↓" : "↕"}
                          </span>
                        </button>
                      ) : (
                        title
                      ))}
                    {col.getCanResize() && !h.subHeaders.length && (
                      <span
                        role="separator"
                        aria-label={col.id}
                        tabIndex={0}
                        aria-orientation="vertical"
                        aria-valuenow={col.getSize()}
                        aria-valuemin={col.columnDef.minSize ?? 20}
                        aria-valuemax={col.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER}
                        className="absolute inset-y-1 end-0 w-1.5 touch-none cursor-col-resize border-e border-border hover:bg-ring focus-visible:bg-ring"
                        onDoubleClick={() => col.resetSize()}
                        onMouseDown={h.getResizeHandler()}
                        onTouchStart={h.getResizeHandler()}
                        onKeyDown={(e) => {
                          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                            e.preventDefault();
                            table.setColumnSizing((old) => ({
                              ...old,
                              [col.id]:
                                col.getSize() +
                                (e.key === "ArrowRight" ? 10 : -10) * (dir === "rtl" ? -1 : 1),
                            }));
                          }
                        }}
                      />
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {virtual && pad(windowRows[0]?.start ?? 0)}
          {visible.map((row, i) => {
            const index = virtual ? windowRows[i]!.index : i;
            return (
              <tr
                key={row.id}
                data-index={index}
                ref={virtual ? list.measureElement : undefined}
                aria-rowindex={head.length + index + 1}
                data-selected={row.getIsSelected() || undefined}
                className="group bg-card hover:bg-muted data-selected:bg-accent"
              >
                {row.getVisibleCells().map((cell) => (
                  <td
                    key={cell.id}
                    className="truncate border-b border-border bg-inherit px-3 py-2 group-last:border-b-0"
                    style={{ ...pinStyle(cell.column, dir, scale), height: rowHeight }}
                  >
                    {cell.getIsGrouped() ? (
                      <Button
                        variant="ghost"
                        aria-expanded={row.getIsExpanded()}
                        onClick={row.getToggleExpandedHandler()}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())} (
                        {row.subRows.length})
                      </Button>
                    ) : cell.getIsPlaceholder() ? null : cell.getIsAggregated() ? (
                      flexRender(
                        cell.column.columnDef.aggregatedCell ?? cell.column.columnDef.cell,
                        cell.getContext(),
                      )
                    ) : (
                      <>
                        {row.originalSubRows &&
                          cell.column.id ===
                            row.getVisibleCells().find((c) => c.column.id !== "selection")?.column
                              .id &&
                          row.getCanExpand() && (
                            <Button
                              variant="ghost"
                              aria-expanded={row.getIsExpanded()}
                              style={{ marginInlineStart: row.depth * 12 }}
                              onClick={row.getToggleExpandedHandler()}
                            >
                              {row.getIsExpanded()
                                ? isChineseLocale(locale)
                                  ? "收起"
                                  : "Collapse"
                                : isChineseLocale(locale)
                                  ? "展开"
                                  : "Expand"}
                            </Button>
                          )}
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </>
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
          {virtual && windowRows.length > 0 && pad(list.getTotalSize() - windowRows.at(-1)!.end)}
          {!rows.length && (
            <tr>
              <td colSpan={total} className="p-6 text-start text-muted-foreground">
                {loading
                  ? isChineseLocale(locale)
                    ? "加载中…"
                    : "Loading…"
                  : (empty ?? (isChineseLocale(locale) ? "没有结果" : "No results"))}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function TableControls<T>({ table, children }: { table: Table<T>; children?: ReactNode }) {
  const { locale } = useVoidmix(),
    zh = isChineseLocale(locale);
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const search = zh ? "搜索" : "Search";
  const ordered = table.getAllLeafColumns().filter((c) => c.getCanHide() || c.getCanPin());
  function move(from: string, to: string) {
    if (from === to || !ordered.some((c) => c.id === from) || !ordered.some((c) => c.id === to))
      return;
    const ids = table.getAllLeafColumns().map((c) => c.id);
    const position = ids.indexOf(to);
    ids.splice(ids.indexOf(from), 1);
    ids.splice(position, 0, from);
    table.setColumnOrder(ids);
  }
  return (
    <div className="my-4 flex flex-wrap items-center gap-2">
      <TextField
        className="min-w-0 flex-1 basis-48"
        size="sm"
        type="search"
        aria-label={search}
        placeholder={search}
        value={table.getState().globalFilter ?? ""}
        onChange={(e) => {
          table.setGlobalFilter(e.currentTarget.value);
          table.setPageIndex(0);
        }}
      />
      <Button
        ref={anchor}
        variant="outline"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {zh ? "列设置" : "Columns"}
      </Button>
      <Popover
        open={open}
        anchor={anchor}
        onClose={() => setOpen(false)}
        width={240}
        title={zh ? "列设置" : "Columns"}
      >
        <div className="grid gap-2">
          {ordered.map((c, index) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-1"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                move(e.dataTransfer.getData("application/x-voidmix-column"), c.id);
              }}
            >
              <button
                type="button"
                draggable
                aria-label={(zh ? "移动列 " : "Move column ") + c.id}
                title={zh ? "拖动或用上下方向键移动" : "Drag or use up and down arrows"}
                aria-keyshortcuts="ArrowUp ArrowDown"
                className="cursor-grab rounded-control px-1 focus-visible:outline-ring"
                onDragStart={(e) => e.dataTransfer.setData("application/x-voidmix-column", c.id)}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                  e.preventDefault();
                  const target = ordered[index + (e.key === "ArrowUp" ? -1 : 1)];
                  if (target) move(c.id, target.id);
                }}
              >
                ⠿
              </button>
              <Checkbox
                label={typeof c.columnDef.header === "string" ? c.columnDef.header : c.id}
                disabled={
                  !c.getCanHide() ||
                  (c.getIsVisible() &&
                    table.getVisibleLeafColumns().filter((v) => v.getCanHide()).length === 1)
                }
                checked={c.getIsVisible()}
                onChange={(e) => c.toggleVisibility(e.currentTarget.checked)}
              />
              {c.getCanPin() && (
                <Button
                  size="sm"
                  variant="ghost"
                  aria-pressed={!!c.getIsPinned()}
                  onClick={() => c.pin(c.getIsPinned() ? false : "left")}
                >
                  {c.getIsPinned() ? (zh ? "取消固定" : "Unpin") : zh ? "固定" : "Pin"}
                </Button>
              )}
            </div>
          ))}
        </div>
      </Popover>
      {children}
    </div>
  );
}

export function TablePager<T>({ table }: { table: Table<T> }) {
  const { locale, formatNumber } = useVoidmix(),
    zh = isChineseLocale(locale);
  const { pageIndex } = table.getState().pagination;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-end gap-2 text-sm">
      <span role="status" className="me-auto tabular-nums">
        {formatNumber(table.getRowCount())} {zh ? "条" : "rows"} · {formatNumber(pageIndex + 1)} /{" "}
        {formatNumber(Math.max(1, table.getPageCount()))}
      </span>
      <Button
        variant="outline"
        disabled={!table.getCanPreviousPage()}
        onClick={() => table.previousPage()}
      >
        {zh ? "上一页" : "Previous"}
      </Button>
      <Button variant="outline" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
        {zh ? "下一页" : "Next"}
      </Button>
    </div>
  );
}
