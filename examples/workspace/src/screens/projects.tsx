import { useState } from "react";
import { z } from "zod";
import { useVoidmix } from "@voidmix/ui/ui/voidmix-provider";
import { DataView } from "@voidmix/ui/data-view";
import { SchemaForm } from "@voidmix/ui/integrations/tanstack-form/schema";
import { Editable, SearchInput } from "@voidmix/ui/controls";
import { Select } from "@voidmix/ui/components/select";
import { Button } from "@voidmix/ui/components/button";
import { SettingsPage } from "@voidmix/ui/settings";
import { parseCSV, toCSV } from "@voidmix/ui/lib/csv";
type Task = { id: string; name: string; status: string; date: string };
const stages = ["todo", "doing", "done"];
function localDate(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function Projects({ save }: { save: (rows: Task[]) => Promise<void> }) {
  const zh = useVoidmix().locale.startsWith("zh"),
    t = (en: string, cn: string) => (zh ? cn : en);
  const now = localDate(new Date());
  const [tasks, set] = useState<Task[]>(() => {
    try {
      const saved = localStorage.getItem("demo.tasks");
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      t("Prepare design review", "准备设计评审"),
      t("Test keyboard navigation", "测试键盘导航"),
      t("Publish changelog", "发布更新日志"),
    ].map((name, i) => ({ id: String(i + 1), name, date: now, status: stages[i] }));
  });
  const [search, find] = useState(""),
    [filter, choose] = useState("all"),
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
          draft={{ key: "task.draft", fields: ["name", "scheduled", "date", "status"] }}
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
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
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
