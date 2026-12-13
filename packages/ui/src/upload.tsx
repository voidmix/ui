"use client";
import { useRef, useState, useEffect } from "react";
import { useVoidmix } from "./ui/voidmix-provider";
export type UploadTask = {
  id: string;
  file: File;
  progress: number;
  status: "pending" | "failed" | "done";
  error?: string;
  url?: string;
};
export type UploadHandler = (
  file: File,
  context: { signal: AbortSignal; progress: (value: number) => void; id: string },
) => Promise<string>;
export function useUploadQueue(upload: UploadHandler) {
  const [tasks, set] = useState<UploadTask[]>([]);
  const jobs = useRef(new Map<string, AbortController>());
  useEffect(
    () => () => {
      for (const controller of jobs.current.values()) controller.abort();
      jobs.current.clear();
    },
    [],
  );
  function start(file: File, id = crypto.randomUUID() as string) {
    jobs.current.get(id)?.abort();
    const controller = new AbortController();
    jobs.current.set(id, controller);
    const patch = (part: Partial<UploadTask>) => {
      if (jobs.current.get(id) === controller)
        set((old) => old.map((row) => (row.id === id ? { ...row, ...part } : row)));
    };
    set((old) => [...old.filter((t) => t.id !== id), { id, file, progress: 0, status: "pending" }]);
    void Promise.resolve()
      .then(() => {
        controller.signal.throwIfAborted();
        return upload(file, {
          id,
          signal: controller.signal,
          progress: (value) => patch({ progress: Math.max(0, Math.min(100, value)) }),
        });
      })
      .then(
        (url) => patch({ url, progress: 100, status: "done" }),
        (e) => patch({ status: "failed", error: e instanceof Error ? e.message : String(e) }),
      )
      .finally(() => {
        if (jobs.current.get(id) === controller) jobs.current.delete(id);
      });
  }
  function remove(id: string) {
    jobs.current.get(id)?.abort();
    jobs.current.delete(id);
    set((old) => old.filter((t) => t.id !== id));
  }
  return {
    tasks,
    start,
    remove,
    ready: tasks.length > 0 && tasks.every((t) => t.status === "done"),
  };
}
export function FileUpload({
  label,
  upload,
  maxBytes = 10_000_000,
  accept = "",
  disabled,
  onChange,
}: {
  label: string;
  upload: UploadHandler;
  maxBytes?: number;
  accept?: string;
  disabled?: boolean;
  onChange?: (tasks: UploadTask[]) => void;
}) {
  const { tasks, start, remove } = useUploadQueue(upload);
  const latest = useRef(onChange);
  latest.current = onChange;
  useEffect(() => latest.current?.(tasks), [tasks]);
  const [invalid, warn] = useState<string[]>([]);
  const zh = useVoidmix().locale.startsWith("zh");
  function add(files: FileList, replace?: string) {
    if (disabled) return;
    const rejected: string[] = [];
    const types = accept
      .toLowerCase()
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const f of Array.from(files)) {
      if (
        f.size > maxBytes ||
        (types.length &&
          !types.some((s) =>
            s.startsWith(".")
              ? f.name.toLowerCase().endsWith(s)
              : s.endsWith("/*")
                ? f.type.startsWith(s.slice(0, -1))
                : f.type === s,
          ))
      )
        rejected.push(f.name);
      else start(f, replace);
    }
    warn(rejected);
  }
  return (
    <fieldset
      disabled={disabled}
      className="grid gap-3"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        add(e.dataTransfer.files);
      }}
      onPaste={(e) => {
        if (e.clipboardData.files.length) {
          e.preventDefault();
          add(e.clipboardData.files);
        }
      }}
    >
      <label className="grid gap-2 rounded-control border border-dashed border-input p-4 text-sm">
        {label}
        <input
          className="min-w-0 max-w-full"
          type="file"
          multiple
          accept={accept}
          onChange={(e) => {
            if (e.currentTarget.files) add(e.currentTarget.files);
            e.currentTarget.value = "";
          }}
        />
      </label>
      {!!invalid.length && (
        <p role="alert">
          {zh ? "类型或大小不符合要求" : "Unsupported type or size"} · {invalid.join(", ")}
        </p>
      )}
      {tasks.map((t) => (
        <div key={t.id} className="flex flex-wrap items-center gap-2 break-all text-sm">
          <span>{t.file.name}</span>
          <progress aria-label={t.file.name} value={t.progress} max={100} />
          {t.status === "failed" && (
            <>
              <span role="alert">{t.error}</span>
              <button type="button" onClick={() => start(t.file, t.id)}>
                {zh ? "重试" : "Retry"}
              </button>
            </>
          )}
          <label className="cursor-pointer rounded-control px-2 py-1 focus-within:outline">
            {zh ? "替换" : "Replace"}
            <input
              type="file"
              className="sr-only"
              accept={accept}
              aria-label={(zh ? "替换 " : "Replace ") + t.file.name}
              onChange={(e) => {
                if (e.currentTarget.files) add(e.currentTarget.files, t.id);
                e.currentTarget.value = "";
              }}
            />
          </label>
          <button type="button" onClick={() => remove(t.id)}>
            {zh ? "移除" : "Remove"}
          </button>
        </div>
      ))}
    </fieldset>
  );
}
