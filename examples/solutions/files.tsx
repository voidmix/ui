import { useEffect, useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { requireEditor } from "./service";
import { FileUpload, type UploadHandler } from "@voidmix/ui/upload";
import { Actions, Nav, Panel, type Route } from "./core";
export type StoredFile = { id: string; name: string; url: string; folder: string };
export function readFiles(scope: string): StoredFile[] {
  return JSON.parse(localStorage.getItem(scope + ".files") ?? "[]");
}
function read(file: File, signal: AbortSignal) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.onabort = () => reject(Error("Canceled"));
    signal.addEventListener("abort", () => reader.abort(), { once: true });
    reader.readAsDataURL(file);
  });
}
export function Files({
  page,
  go,
  scope = "studio",
  onPick,
  upload,
}: Route & { onPick?: (file: StoredFile) => void; upload?: UploadHandler }) {
  const [rows, set] = useState(() => readFiles(scope)),
    [error, warn] = useState("");
  const storageKey = scope + ".files";
  useEffect(() => {
    function refresh(event: StorageEvent) {
      if (!event.key || event.key === storageKey) set(readFiles(scope));
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [scope, storageKey]);
  async function save(change: (latest: StoredFile[]) => StoredFile[]) {
    const commit = () => {
      requireEditor(scope);
      const next = change(readFiles(scope));
      localStorage.setItem(storageKey, JSON.stringify(next));
      set(next);
      warn("");
    };
    if (navigator.locks) await navigator.locks.request(storageKey, commit);
    else commit();
  }
  async function modify(file: StoredFile, action: "move" | "delete") {
    const origin = location.href;
    try {
      await save((latest) => {
        if (!latest.some((r) => r.id === file.id && r.folder === file.folder))
          throw Error("File changed in another tab. Review the latest version.");
        if (action === "delete") return latest.filter((r) => r.id !== file.id);
        return latest.map((r) =>
          r.id === file.id
            ? { ...r, folder: file.folder === "library" ? "archive" : "library" }
            : r,
        );
      });
      if (location.href === origin) go("library");
    } catch (err) {
      set(readFiles(scope));
      warn(err instanceof Error ? err.message : "Could not save file.");
    }
  }
  const [view, id] = page.split("/");
  const selected = rows.find((r) => r.id === id);
  const list = rows.filter((r) => r.folder === (view === "archive" ? "archive" : "library"));
  return (
    <>
      <Nav
        page={view || "library"}
        go={go}
        pages={{ library: "Files", upload: "Upload", archive: "Archive" }}
      />
      {error && <p role="alert">{error}</p>}
      {view === "upload" ? (
        <Panel title="Upload files">
          <FileUpload
            label="Drop images or text here · 500 KB each"
            maxBytes={500000}
            accept="image/png,image/jpeg,text/plain"
            upload={async (file, context) => {
              const url = upload ? await upload(file, context) : await read(file, context.signal);
              await save((latest) => {
                context.signal.throwIfAborted();
                return [
                  { id: context.id, name: file.name, url, folder: "library" },
                  ...latest.filter((f) => f.id !== context.id),
                ];
              });
              return url;
            }}
          />
        </Panel>
      ) : view === "detail" ? (
        selected ? (
          <Panel title={selected.name}>
            {selected.url.startsWith("data:image/") ? (
              <img className="max-h-80 max-w-full" src={selected.url} alt={selected.name} />
            ) : (
              <a href={selected.url} download={selected.name}>
                Download text
              </a>
            )}
            <Actions>
              {onPick && <Button onClick={() => onPick(selected)}>Attach</Button>}
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.href);
                  } catch {
                    warn("Copy the address from the browser.");
                  }
                }}
              >
                Copy local link
              </Button>
              <Button variant="outline" onClick={() => void modify(selected, "move")}>
                Move to {selected.folder === "library" ? "archive" : "library"}
              </Button>
              <Button variant="destructive" onClick={() => void modify(selected, "delete")}>
                Delete
              </Button>
            </Actions>
          </Panel>
        ) : (
          <p role="alert">File unavailable</p>
        )
      ) : (
        <Panel title="File library">
          {list.length ? (
            list.map((file) => (
              <button
                className="break-all text-start hover:underline"
                key={file.id}
                onClick={() => go("detail/" + file.id)}
              >
                {file.name}
              </button>
            ))
          ) : (
            <Button variant="outline" onClick={() => go("upload")}>
              Upload your first file
            </Button>
          )}
        </Panel>
      )}
    </>
  );
}
