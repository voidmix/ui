"use client";
import { isChineseLocale } from "../internal/locale";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useVoidmix } from "../ui/voidmix-provider";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
export type Edit = { row: string; column: string; value: string };
export type SheetColumn<T> = {
  id: string;
  label: string;
  read: (row: T) => string;
  readOnly?: boolean;
  validate?: (value: string, row: T) => string | undefined;
};
export function pasteRange<T>(
  rows: readonly T[],
  columns: readonly SheetColumn<T>[],
  getId: (r: T) => string,
  y: number,
  x: number,
  text: string,
) {
  const changes: Edit[] = [];
  const grid = text.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");
  for (const [dy, line] of grid.entries())
    for (const [dx, value] of line.split("\t").entries()) {
      const row = rows[y + dy],
        col = columns[x + dx];
      if (row === undefined || !col || col.readOnly) throw RangeError("Invalid paste range");
      const error = col.validate?.(value, row);
      if (error) throw Error(error);
      changes.push({ row: getId(row), column: col.id, value });
    }
  return changes;
}
export function Sheet<T>({
  rows,
  columns,
  getId,
  label,
  save,
}: {
  rows: readonly T[];
  columns: readonly SheetColumn<T>[];
  getId: (r: T) => string;
  label: string;
  save: (edits: Edit[], signal: AbortSignal) => Promise<void>;
}) {
  const [cursor, move] = useState([0, 0]),
    [draft, edit] = useState<string | null>(null),
    [error, warn] = useState(""),
    [saving, show] = useState<Edit[]>([]);
  const root = useRef<HTMLTableElement>(null),
    active = useRef<AbortController | null>(null),
    { locale, dir } = useVoidmix(),
    zh = isChineseLocale(locale);
  const y = Math.max(0, Math.min(rows.length - 1, cursor[0])),
    x = Math.max(0, Math.min(columns.length - 1, cursor[1]));
  const row = rows[y],
    column = columns[x],
    identity = row !== undefined && column ? JSON.stringify([getId(row), column.id]) : "";
  useEffect(() => {
    edit(null);
    warn("");
  }, [identity]);
  useEffect(() => () => active.current?.abort(), []);
  function select(a: number, b: number) {
    if (a < 0 || a >= rows.length || b < 0 || b >= columns.length) return;
    move([a, b]);
    edit(null);
    requestAnimationFrame(() => root.current?.tBodies[0]?.rows[a]?.cells[b]?.focus());
  }
  async function commit(text: string, paste = false) {
    if (active.current) return;
    const controller = new AbortController();
    try {
      const changes = pasteRange(rows, columns, getId, y, x, text);
      if (!paste && changes.length !== 1) throw RangeError();
      active.current = controller;
      warn("");
      show(changes);
      edit(null);
      await save(changes, controller.signal);
      if (!controller.signal.aborted) select(y, x);
    } catch (e) {
      if (controller.signal.aborted) return;
      warn(
        e instanceof RangeError
          ? zh
            ? "不能粘贴到此区域"
            : "Cannot paste into this range"
          : active.current
            ? zh
              ? "保存失败，请重试"
              : "Save failed. Try again."
            : String(e instanceof Error ? e.message : e),
      );
      if (!paste) edit(text);
    } finally {
      if (active.current === controller) {
        active.current = null;
        show([]);
      }
    }
  }
  function key(e: KeyboardEvent) {
    if (
      e.nativeEvent.isComposing ||
      active.current ||
      draft !== null ||
      !column ||
      row === undefined
    )
      return;
    const turn = dir === "rtl" ? -1 : 1;
    const dest = {
      ArrowUp: [y - 1, x],
      ArrowDown: [y + 1, x],
      ArrowRight: [y, x + turn],
      ArrowLeft: [y, x - turn],
      Home: [y, 0],
      End: [y, columns.length - 1],
    }[e.key];
    if (dest) {
      e.preventDefault();
      select(dest[0], dest[1]);
    } else if (
      !column.readOnly &&
      (e.key === "Enter" ||
        e.key === "F2" ||
        (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey))
    ) {
      e.preventDefault();
      edit(e.key.length === 1 ? e.key : column.read(row));
    }
  }
  return (
    <div className="overflow-auto">
      <table
        role="grid"
        ref={root}
        aria-label={label}
        dir={dir}
        aria-busy={!!saving.length}
        className="w-full border-collapse text-sm"
        onKeyDown={key}
        onPaste={(e) => {
          if (draft === null) {
            e.preventDefault();
            void commit(e.clipboardData.getData("text/plain"), true);
          }
        }}
      >
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.id}
                scope="col"
                className="border border-border bg-muted p-2 text-start font-medium"
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={getId(r)}>
              {columns.map((c, j) => {
                const selected = y === i && x === j;
                const optimistic = saving.find(
                  (change) => change.row === getId(r) && change.column === c.id,
                );
                return (
                  <td
                    role="gridcell"
                    key={c.id}
                    className={cn(
                      focus,
                      "min-w-28 border border-border p-2 text-start focus-visible:outline-offset-[-2px]",
                      optimistic && "opacity-60",
                    )}
                    tabIndex={selected ? 0 : -1}
                    aria-readonly={!!c.readOnly}
                    onFocus={() => {
                      if (!selected && !active.current) {
                        edit(null);
                        move([i, j]);
                      }
                    }}
                    onDoubleClick={() => {
                      if (!c.readOnly && !active.current) {
                        move([i, j]);
                        edit(c.read(r));
                      }
                    }}
                  >
                    {selected && draft !== null ? (
                      <input
                        className="w-full min-w-0 bg-background text-sm"
                        autoFocus
                        aria-label={c.label + " " + getId(r)}
                        value={draft}
                        onChange={(e) => edit(e.currentTarget.value)}
                        onKeyDown={(e) => {
                          if (e.nativeEvent.isComposing) return;
                          if (e.key === "Escape" || e.key === "Enter") {
                            e.preventDefault();
                            e.stopPropagation();
                            if (e.key === "Escape") select(i, j);
                            else void commit(draft);
                          }
                        }}
                      />
                    ) : (
                      (optimistic?.value ?? c.read(r))
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
