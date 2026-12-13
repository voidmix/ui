import { useState } from "react";
import { z } from "zod";
import { useVoidmix } from "@voidmix/ui/ui/voidmix-provider";
import { Sheet } from "@voidmix/ui/integrations/sheet";
import { DataView } from "@voidmix/ui/data-view";
import { SchemaForm } from "@voidmix/ui/integrations/tanstack-form/schema";
import { Editable, SearchInput } from "@voidmix/ui/controls";
import { Select } from "@voidmix/ui/components/select";
import { Button } from "@voidmix/ui/components/button";
import { SettingsPage } from "@voidmix/ui/settings";
import { parseCSV, toCSV } from "@voidmix/ui/lib/csv";
export type Task = {
  comments?: string[];
  attachments?: string[];
  owner?: string;
  id: string;
  name: string;
  status: string;
  date: string;
};
const stages = ["todo", "doing", "done"];
function localDate(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function Projects({
  save,
  initial,
  storageKey = "demo.tasks",
}: {
  initial?: Task[];
  storageKey?: string;
  save: (rows: Task[]) => Promise<void>;
}) {
  const zh = useVoidmix().locale.startsWith("zh"),
    t = (en: string, cn: string) => (zh ? cn : en);
  const now = localDate(new Date());
  const [tasks, set] = useState<Task[]>(() => {
    if (initial) return initial;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = z
          .array(
            z.object({
              id: z.string(),
              name: z.string(),
              date: z.union([z.literal(""), z.iso.date()]),
              status: z.enum(["todo", "doing", "done"]),
              owner: z.string().optional(),
            }),
          )
          .safeParse(JSON.parse(saved));
        if (parsed.success) return parsed.data;
      }
    } catch {}
    return [
      t("Prepare design review", "准备设计评审"),
      t("Test keyboard navigation", "测试键盘导航"),
      t("Publish changelog", "发布更新日志"),
    ].map((name, i) => ({ id: String(i + 1), name, date: now, status: stages[i] }));
  });
  const [search, find] = useState(""),
    [filter, choose] = useState("all"),
    [bulk, toggle] = useState(false),
    [adding, create] = useState(false),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  const labels = zh ? ["待办", "进行中", "已完成"] : ["Planned", "In progress", "Done"];
  const options = stages.map((value, i) => ({ value, label: labels[i] }));
  const status = (r: Task) => labels[stages.indexOf(r.status)];
  const rows = tasks.filter(
    (r) =>
      r.name.toLowerCase().includes(search.toLowerCase()) &&
      (filter === "all" || r.status === filter),
  );
  const name = t("Task name", "任务名称"),
    due = t("Due date", "截止日期"),
    phase = t("Status", "状态");
  const schema = z
    .object({
      name: z.string().trim().min(1, t("Enter a task name", "请输入任务名称")),
      status: z.string().refine((v) => stages.includes(v)),
      scheduled: z.boolean(),
      date: z.string(),
    })
    .refine((v) => !v.scheduled || z.iso.date().safeParse(v.date).success, {
      path: ["date"],
      message: t("Choose a date", "请选择日期"),
    });
  async function commit(next: Task[]) {
    if (busy) return false;
    lock(true);
    warn("");
    set(next);
    try {
      await save(next);
      return true;
    } catch {
      set(tasks);
      warn(t("Changes were not saved. Try again.", "保存失败，请重试。"));
      return false;
    } finally {
      lock(false);
    }
  }
  function title(r: Task) {
    return (
      <Editable
        disabled={busy}
        label={name}
        value={r.name}
        onSave={async (value) => {
          if (
            !value.trim() ||
            !(await commit(tasks.map((a) => (a === r ? { ...a, name: value.trim() } : a))))
          )
            throw Error();
        }}
      />
    );
  }
  function change(r: Task) {
    return (
      <Select
        size="sm"
        disabled={busy}
        className="min-w-32"
        aria-label={phase + " " + r.name}
        options={options}
        value={r.status}
        onChange={(value) => void commit(tasks.map((a) => (r === a ? { ...a, status: value } : a)))}
      />
    );
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob(
        [toCSV([["name", "status", "date"], ...rows.map((r) => [r.name, r.status, r.date])])],
        { type: "text/csv" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "tasks.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function upload(file: File) {
    try {
      if (file.size > 1000000) throw Error();
      const [headers, ...body] = parseCSV(await file.text(), { maxRows: 5001, maxColumns: 3 });
      if (headers?.join(",") !== "name,status,date" || !body.length) throw Error();
      const imported = body.map(([name, status, date]) => {
        const task = schema.parse({ name, status, date, scheduled: !!date });
        return { id: crypto.randomUUID(), name: task.name, status, date };
      });
      await commit([...tasks, ...imported]);
    } catch {
      warn(
        t(
          "Use a CSV with name, status and date columns.",
          "请使用包含 name、status 和 date 列的 CSV。",
        ),
      );
    }
  }
  return (
    <SettingsPage
      title={t("Projects", "项目")}
      description={t(
        "Plan work, assign dates and track progress.",
        "安排任务、设置日期并跟踪进度。",
      )}
    >
      <div className="flex flex-wrap items-center gap-2 pt-4">
        <SearchInput
          size="sm"
          className="min-w-0 flex-1 basis-full sm:basis-44"
          placeholder={t("Find a task", "查找任务")}
          value={search}
          onChange={(e) => find(e.currentTarget.value)}
        />
        <Select
          aria-label={phase}
          size="sm"
          options={[{ label: t("All statuses", "全部状态"), value: "all" }, ...options]}
          value={filter}
          onChange={choose}
        />
        <Button disabled={busy} onClick={() => create(!adding)}>
          {adding ? t("Cancel", "取消") : t("New task", "新建任务")}
        </Button>
      </div>
      {adding && (
        <SchemaForm
          defaultValues={{ name: "", scheduled: true, date: now, status: "todo" }}
          schema={schema}
          draft={{
            key: storageKey === "demo.tasks" ? "task.draft" : storageKey + ".draft",
            fields: ["name", "scheduled", "date", "status"],
          }}
          steps={[t("Details", "详情"), t("Schedule", "安排")]}
          fields={[
            { name: "name", label: name },
            { name: "status", label: phase, component: "select", options },
            {
              name: "scheduled",
              label: t("Set a due date", "设置截止日期"),
              component: "checkbox",
              step: 1,
            },
            { name: "date", label: due, component: "date", step: 1, when: (v) => v.scheduled },
          ]}
          onSubmit={async (data) => {
            if (
              !(await commit([
                ...tasks,
                {
                  id: crypto.randomUUID(),
                  name: data.name,
                  status: data.status,
                  date: data.scheduled ? data.date : "",
                },
              ]))
            )
              throw Error();
          }}
          onSuccess={() => {
            create(false);
            find("");
            choose("all");
          }}
        />
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {bulk ? (
        <div className="grid gap-3 py-4">
          <p className="text-sm text-muted-foreground">
            {t(
              "Enter to edit or save. Escape cancels. Paste names and ISO dates from a spreadsheet.",
              "按回车编辑或保存，Esc 取消。可以粘贴名称和 ISO 格式日期。",
            )}
          </p>
          <Sheet
            label={t("Bulk edit", "批量编辑")}
            rows={rows}
            getId={(r) => r.id}
            columns={[
              {
                id: "name",
                label: name,
                read: (r) => r.name,
                validate: (v) => (v.trim() ? undefined : t("Enter a task name", "请输入任务名称")),
              },
              {
                id: "date",
                label: due,
                read: (r) => r.date,
                validate: (v) =>
                  !v || z.iso.date().safeParse(v).success
                    ? undefined
                    : t("Use YYYY-MM-DD", "请使用 YYYY-MM-DD"),
              },
              { id: "status", label: phase, read: status, readOnly: true },
            ]}
            save={async (changes) => {
              const patch = new Map<string, Partial<Task>>();
              for (const { row, column, value } of changes)
                patch.set(row, { ...patch.get(row), [column]: value.trim() });
              if (!(await commit(tasks.map((r) => ({ ...r, ...patch.get(r.id) }))))) throw Error();
            }}
          />
        </div>
      ) : (
        <DataView
          label={t("Task views", "任务视图")}
          data={rows}
          getId={(r) => r.id}
          groupBy={status}
          date={(r) => (r.date ? new Date(r.date + "T12:00:00") : null)}
          columns={[
            { id: "name", label: name, cell: title },
            { id: "status", label: phase, cell: change },
            {
              id: "owner",
              label: t("Owner", "负责人"),
              cell: (r) => (
                <Editable
                  label={t("Owner", "负责人")}
                  disabled={busy}
                  value={r.owner || t("Unassigned", "未分配")}
                  onSave={async (owner) => {
                    if (!(await commit(tasks.map((a) => (a === r ? { ...a, owner } : a)))))
                      throw Error();
                  }}
                />
              ),
            },
            {
              id: "date",
              label: due,
              cell: (r) => (
                <time className="whitespace-nowrap tabular-nums" dateTime={r.date}>
                  {r.date
                    ? new Intl.DateTimeFormat(zh ? "zh-CN" : "en-US", {
                        month: "short",
                        day: "numeric",
                        year: r.date.startsWith(now.slice(0, 4)) ? undefined : "numeric",
                      }).format(new Date(r.date + "T12:00:00"))
                    : "—"}
                </time>
              ),
            },
          ]}
          renderItem={(r) => (
            <div className="grid gap-1">
              {title(r)}
              <span className="text-xs text-muted-foreground">
                {status(r)} · {r.date || t("Unscheduled", "未安排")}
              </span>
            </div>
          )}
          onReorder={busy || search || filter !== "all" ? undefined : (next) => void commit(next)}
        />
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button variant="outline" disabled={busy} onClick={() => toggle(!bulk)}>
          {bulk ? t("Exit bulk edit", "退出批量编辑") : t("Bulk edit", "批量编辑")}
        </Button>
        <Button variant="outline" onClick={download}>
          {t("Export CSV", "导出 CSV")}
        </Button>
        <label className="cursor-pointer rounded-control px-2 py-1 text-sm font-medium focus-within:outline">
          {t("Import CSV", "导入 CSV")}
          <input
            className="sr-only"
            type="file"
            disabled={busy}
            accept=".csv"
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              if (file) void upload(file);
            }}
          />
        </label>
      </div>
    </SettingsPage>
  );
}
