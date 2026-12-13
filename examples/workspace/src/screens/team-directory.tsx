import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ColumnDef, SortingState, PaginationState } from "@tanstack/react-table";
import { Button } from "@voidmix/ui/components/button";
import { TextField } from "@voidmix/ui/components/text-field";
import { SettingsPage } from "@voidmix/ui/settings";
import { useVoidmix } from "@voidmix/ui/ui/voidmix-provider";
import {
  useDataTable,
  selectionColumn,
  TableControls,
  TablePager,
  DataGrid,
  getTableView,
  applyTableView,
  useTableUrl,
} from "@voidmix/ui/integrations/tanstack-table";

export type Member = {
  id: string;
  name: string;
  email: string;
  role: "Editor" | "Viewer";
  joined: number;
};
export type Query = PaginationState & { search: string; sorting: SortingState };
export type MemberSource = {
  list: (q: Query, signal: AbortSignal) => Promise<{ rows: Member[]; total: number }>;
  update: (ids: string[], patch: Partial<Pick<Member, "name" | "role">>) => Promise<void>;
};
const Saving = createContext(false);
function EditableName({ row, save }: { row: Member; save: (name: string) => Promise<boolean> }) {
  const disabled = useContext(Saving);
  const [draft, edit] = useState<string>();
  if (draft === undefined)
    return (
      <button
        className="max-w-full cursor-pointer truncate rounded-control font-medium hover:underline focus-visible:outline-ring"
        type="button"
        disabled={disabled}
        onClick={() => edit(row.name)}
      >
        {row.name}
      </button>
    );
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (draft.trim() && (await save(draft.trim()))) edit(undefined);
      }}
    >
      <TextField
        size="sm"
        autoFocus
        aria-label={row.name}
        value={draft}
        disabled={disabled}
        onChange={(e) => edit(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") edit(undefined);
        }}
      />
    </form>
  );
}
export function TeamDirectory({
  source,
  viewKey = "orbit.members.view",
}: {
  source: MemberSource;
  viewKey?: string;
}) {
  const { locale, formatDate, dir } = useVoidmix();
  const zh = locale.startsWith("zh");
  const t = (en: string, cn: string) => (zh ? cn : en);
  const [page, setPage] = useState<{ rows: Member[]; total: number }>({ rows: [], total: 0 });
  const [loading, busy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [revision, refresh] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [hasView, setHasView] = useState(() => {
    try {
      return !!localStorage.getItem(viewKey);
    } catch {
      return false;
    }
  });
  const [virtual, setVirtual] = useState(false);
  async function update(ids: string[], patch: Parameters<MemberSource["update"]>[1]) {
    setNotice("");
    setSaving(true);
    setError("");
    try {
      await source.update(ids, patch);
      refresh((v) => v + 1);
      setNotice(t("Members updated", "成员已更新"));
      return true;
    } catch (error) {
      if (error instanceof Error && "failed" in error && Array.isArray(error.failed)) {
        const failed: string[] = error.failed;
        if (ids.length > 1)
          table.setRowSelection(Object.fromEntries(failed.map((id) => [id, true])));
        setError(
          t("Changed or deleted. Refresh before retrying: ", "数据已变更或删除，请刷新后重试 ") +
            failed.join(", "),
        );
        return false;
      }
      setError(t("Could not update members. Try again.", "更新失败，请重试。"));
      return false;
    } finally {
      setSaving(false);
    }
  }
  const columns = useMemo<ColumnDef<Member>[]>(
    () => [
      selectionColumn(t("Select", "选择")),
      {
        accessorKey: "name",
        header: t("Name", "姓名"),
        size: 196,
        cell: ({ row }) => (
          <EditableName row={row.original} save={(name) => update([row.id], { name })} />
        ),
      },
      { accessorKey: "email", header: t("Email", "邮箱"), size: 252 },
      {
        accessorKey: "role",
        header: t("Role", "角色"),
        size: 130,
        cell: ({ row }) =>
          row.original.role === "Editor" ? t("Editor", "编辑者") : t("Viewer", "查看者"),
      },
      {
        accessorKey: "joined",
        header: t("Joined", "加入日期"),
        size: 170,
        cell: ({ row }) => formatDate(row.original.joined, { dateStyle: "medium" }),
      },
    ],
    [locale, source, formatDate],
  );
  const table = useDataTable({
    columns,
    data: page.rows,
    rowCount: page.total,
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    enableMultiSort: false,
    columnResizeDirection: dir,
    getRowId: (r) => r.id,
    initialState: { pagination: { pageSize: 12, pageIndex: 0 } },
  });
  const ready = useTableUrl(table, "members");
  const { pagination, sorting, globalFilter, rowSelection } = table.getState();
  const selected = Object.keys(rowSelection).filter((key) => rowSelection[key]);
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    busy(true);
    source
      .list({ ...pagination, search: globalFilter ?? "", sorting }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (pagination.pageIndex > 0 && pagination.pageIndex * pagination.pageSize >= result.total)
          table.setPageIndex(0);
        setError("");
        setPage(result);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError(t("Load failed. Retry to refresh.", "加载失败，请重试。"));
      })
      .finally(() => {
        if (!controller.signal.aborted) busy(false);
      });
    return () => controller.abort();
  }, [pagination, sorting, globalFilter, revision, source, ready, table]);
  function saveView() {
    try {
      localStorage.setItem(viewKey, JSON.stringify(getTableView(table)));
      setHasView(true);
      setNotice(t("View saved", "视图已保存"));
    } catch {
      setError(t("Storage is unavailable.", "存储不可用。"));
    }
  }
  function restore() {
    try {
      const view = JSON.parse(localStorage.getItem(viewKey)!);
      applyTableView(table, view);
      setVirtual(view.pagination.pageSize > 12);
      setNotice(t("View restored", "已恢复视图"));
    } catch {
      setError(t("Save a new view before restoring.", "请先保存新视图。"));
    }
  }
  return (
    <SettingsPage
      className="max-w-5xl"
      title={t("Members", "成员")}
      description={t(
        "Select names to edit. Press Enter to save or Escape to cancel.",
        "点击姓名编辑，按回车保存或 Esc 取消。",
      )}
    >
      <TableControls table={table}>
        <Button variant="outline" onClick={saveView}>
          {t("Save view", "保存视图")}
        </Button>
        <Button variant="outline" disabled={!hasView} onClick={restore}>
          {t("Restore view", "恢复视图")}
        </Button>
        <Button
          variant="outline"
          aria-pressed={virtual}
          onClick={() => {
            table.setPageSize(virtual ? 12 : 500);
            table.setPageIndex(0);
            setVirtual(!virtual);
          }}
        >
          {virtual ? t("Paginate", "分页") : t("Virtual scroll", "虚拟滚动")}
        </Button>
      </TableControls>
      {selected.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          {selected.length} {t("selected", "已选")}
          {(["Editor", "Viewer"] as const).map((role) => (
            <Button
              variant="secondary"
              key={role}
              disabled={saving}
              onClick={async () => {
                if (await update(selected, { role })) table.resetRowSelection();
              }}
            >
              {role === "Editor" ? t("Make editor", "设为编辑者") : t("Make viewer", "设为查看者")}
            </Button>
          ))}
          <Button variant="ghost" onClick={() => table.resetRowSelection()}>
            {t("Clear", "取消选择")}
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}{" "}
          <Button variant="outline" onClick={() => refresh((v) => v + 1)}>
            {t("Refresh", "刷新")}
          </Button>
        </p>
      )}
      <Saving.Provider value={saving}>
        <DataGrid
          table={table}
          label={t("Members", "成员")}
          loading={loading}
          virtual={virtual}
          height={580}
        />
      </Saving.Provider>
      <TablePager table={table} />
      <p role="status" className="mt-3 text-sm text-muted-foreground">
        {loading ? t("Loading…", "加载中…") : notice}
      </p>
    </SettingsPage>
  );
}
