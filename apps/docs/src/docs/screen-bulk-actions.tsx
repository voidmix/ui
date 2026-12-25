import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import Tick01Icon from "@hugeicons/core-free-icons/Tick01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { focus } from "@voidmix/ui/ui/control-styles";
import { useEffect, useMemo, useRef, useState } from "react";
import { filesByScreen, loadSource } from "virtual:voidmix-screen-sources";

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
    </div>
  );
}
