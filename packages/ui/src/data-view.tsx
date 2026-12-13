"use client";
import { isChineseLocale } from "./internal/locale";
import { useState, type ReactNode } from "react";
import { Tabs } from "./controls";
import { Calendar } from "./calendar";
import { Sortable } from "./layout";
import { useVoidmix } from "./ui/voidmix-provider";
import { useControllableState } from "./hooks/use-controllable-state";
export type View = "table" | "list" | "kanban" | "calendar";
export type DataViewProps<T> = {
  data: readonly T[];
  getId: (row: T) => string;
  label: string;
  renderItem: (row: T) => ReactNode;
  groupBy?: (row: T) => string;
  date?: (row: T) => Date | null;
  columns?: readonly { id: string; label: string; cell: (row: T) => ReactNode }[];
  renderTable?: (rows: readonly T[]) => ReactNode;
  onReorder?: (rows: T[]) => void;
  views?: readonly View[];
  view?: View;
  defaultView?: View;
  onViewChange?: (view: View) => void;
  empty?: ReactNode;
  today?: Date;
};
export function DataView<T>({
  data,
  getId,
  label,
  renderItem,
  groupBy,
  date,
  columns,
  renderTable,
  onReorder,
  views,
  view,
  defaultView,
  onViewChange,
  empty,
  today = new Date(),
}: DataViewProps<T>) {
  const { locale } = useVoidmix(),
    zh = isChineseLocale(locale);
  const names = zh
    ? { table: "表格", list: "列表", kanban: "看板", calendar: "日历" }
    : { table: "Table", list: "List", kanban: "Board", calendar: "Calendar" };
  const modes = (views ?? (["table", "list", "kanban", "calendar"] as const)).filter((v) =>
    v === "table"
      ? !!(columns?.length || renderTable)
      : v === "kanban"
        ? !!groupBy
        : v === "calendar"
          ? !!date
          : true,
  );
  const [active, set] = useControllableState<View>({
    value: view,
    defaultValue: defaultView ?? modes[0],
    onChange: onViewChange,
  });
  const [selected, select] = useState(today);
  const blank = (
    <p className="p-4 text-sm text-muted-foreground">{empty ?? (zh ? "暂无记录" : "No records")}</p>
  );
  function list(rows: readonly T[]) {
    return rows.length ? (
      <ul className="min-w-0 divide-y divide-border">
        {rows.map((r) => (
          <li className="py-2 text-sm" key={getId(r)}>
            {renderItem(r)}
          </li>
        ))}
      </ul>
    ) : (
      blank
    );
  }
  function content(mode: View) {
    if (mode === "calendar" && date) {
      const byDate = new Map<number, T[]>();
      for (const r of data) {
        const d = date(r);
        if (!d) continue;
        const key = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
        if (!byDate.has(key)) byDate.set(key, []);
        byDate.get(key)!.push(r);
      }
      const key = new Date(selected.getFullYear(), selected.getMonth(), selected.getDate());
      return (
        <div className="grid gap-5 md:grid-cols-2">
          <Calendar
            today={today}
            value={selected}
            onChange={select}
            renderDay={(d) =>
              byDate.has(+d) ? (
                <span className="mx-auto block size-1 rounded-full bg-current" />
              ) : null
            }
          />
          <section aria-live="polite">
            <h3 className="font-medium">
              {new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(key)}
            </h3>
            {list(byDate.get(+key) ?? [])}
          </section>
        </div>
      );
    }
    if (!data.length) return blank;
    if (mode === "kanban" && groupBy) {
      const groups = new Map<string, T[]>();
      for (const row of data) {
        const key = groupBy(row);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(row);
      }
      return (
        <div className="flex gap-4 overflow-x-auto pb-3">
          {[...groups].map(([name, rows]) => (
            <section key={name} className="min-w-56 flex-1 rounded-panel bg-muted p-3">
              <h3 className="mb-2 text-sm font-medium">
                {name} · {rows.length}
              </h3>
              {list(rows)}
            </section>
          ))}
        </div>
      );
    }
    if (mode === "table")
      return renderTable ? (
        renderTable(data)
      ) : (
        <div className="overflow-auto">
          <table className="w-full text-sm" aria-label={label}>
            <thead>
              <tr>
                {columns?.map((c) => (
                  <th
                    className="px-2 py-2 text-start font-medium text-muted-foreground"
                    key={c.id}
                    scope="col"
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr className="border-t border-border" key={getId(row)}>
                  {columns?.map((c) => (
                    <td className="px-2 py-2" key={c.id}>
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    return onReorder ? (
      <Sortable items={data} label={getId} getId={getId} onChange={onReorder}>
        {renderItem}
      </Sortable>
    ) : (
      list(data)
    );
  }
  const current = modes.includes(active) ? active : modes[0];
  return modes.length ? (
    <Tabs
      label={label}
      value={current}
      onValueChange={(v) => set(v as View)}
      items={modes.map((id) => ({
        id,
        label: names[id],
        content: current === id ? content(id) : null,
      }))}
    />
  ) : (
    blank
  );
}
