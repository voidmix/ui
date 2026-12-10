import { Copy01Icon, Download01Icon, Tick01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { focus } from "@voidmix/ui/ui/control-styles";
import { useEffect, useMemo, useRef, useState } from "react";
import { filesByScreen, loadSource } from "virtual:voidmix-screen-sources";
import { createZipBlob } from "./mini-zip";

export default function ScreenBulkActions({
  slug,
  cliCommand,
  title,
}: {
  slug: string;
  cliCommand: string;
  title: string;
}) {
  const files = useMemo(() => filesByScreen[slug] ?? [], [slug]);
  const [copyAllState, setCopyAllState] = useState<"idle" | "busy" | "done">("idle");
  const [zipBusy, setZipBusy] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function loadAllScreenFiles() {
    return Promise.all(
      files.map(async (path) => ({
        path,
        content: await loadSource[path](),
      })),
    );
  }

  async function handleCopyAll() {
    if (copyAllState === "busy" || files.length === 0) return;
    setCopyAllState("busy");
    try {
      const loaded = await loadAllScreenFiles();
      const bundle = [
        `# ${title}`,
        "",
        `Install automatically with: \`${cliCommand}\``,
        "",
        "Or place the following files in your `screens/` directory (requires `@voidmix/ui`):",
        "",
        ...loaded.flatMap(({ path, content }) => {
          const ext = path.split(".").at(-1) ?? "tsx";
          return [`## screens/${path}`, "", `\`\`\`${ext}`, content.trimEnd(), "```", ""];
        }),
      ].join("\n");
      await navigator.clipboard?.writeText(bundle);
      if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
      setCopyAllState("done");
      timerRef.current = window.setTimeout(() => setCopyAllState("idle"), 2000);
    } catch {
      setCopyAllState("idle");
    }
  }

  async function handleDownloadZip() {
    if (zipBusy || files.length === 0) return;
    setZipBusy(true);
    try {
      const loaded = await loadAllScreenFiles();
      const blob = createZipBlob(
        loaded.map(({ path, content }) => ({
          path: `screens/${path}`,
          content,
        })),
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${slug}.zip`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setZipBusy(false);
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        onClick={handleCopyAll}
        disabled={copyAllState === "busy" || files.length === 0}
        title={`Copy all ${files.length} files as Markdown for AI editors`}
        className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-55 ${focus}`}
      >
        <HugeiconsIcon
          icon={copyAllState === "done" ? Tick01Icon : Copy01Icon}
          size={13}
          aria-hidden="true"
        />
        <span>
          {copyAllState === "done"
            ? "Copied all"
            : copyAllState === "busy"
              ? "Copying…"
              : `Copy all (${files.length})`}
        </span>
      </button>
      <button
        type="button"
        onClick={handleDownloadZip}
        disabled={zipBusy || files.length === 0}
        title={`Download ${slug}.zip with screens/ folder structure`}
        className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-55 ${focus}`}
      >
        <HugeiconsIcon icon={Download01Icon} size={13} aria-hidden="true" />
        <span>{zipBusy ? "Zipping…" : ".zip"}</span>
      </button>
    </div>
  );
}
