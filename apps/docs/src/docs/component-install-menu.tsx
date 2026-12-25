import Download01Icon from "@hugeicons/core-free-icons/Download01Icon";
import BookOpen01Icon from "@hugeicons/core-free-icons/BookOpen01Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import Tick01Icon from "@hugeicons/core-free-icons/Tick01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { focus } from "@voidmix/ui/ui/control-styles";
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Entry } from "./entries";

const emptySubscribe = () => () => {};
const ScreenBulkActions = import.meta.env.SSR
  ? (_props: { slug: string; title: string; cliCommand: string }) => null
  : lazy(() => import("./screen-bulk-actions"));

type InstallMethod = "shadcn" | "npm";
type PackageManager = "bun" | "npm" | "pnpm";

function useSiteOrigin() {
  return useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => "",
  );
}

const pillClass = `h-6 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2 font-mono text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground data-[active]:bg-card data-[active]:text-foreground data-[active]:shadow-xs ${focus}`;
const actionClass = `inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card px-2.5 text-xs font-medium text-foreground no-underline shadow-xs transition-colors hover:bg-muted ${focus}`;

export function ComponentInstallMenu({
  entry,
}: {
  entry: Pick<Entry, "section" | "slug" | "title" | "docsPath">;
}) {
  const { section, slug, title, docsPath } = entry;
  const isScreen = section === "screens";
  const origin = useSiteOrigin();
  const [method, setMethod] = useState<InstallMethod>("shadcn");
  const [pm, setPm] = useState<PackageManager>("bun");
  const [copyStatus, setCopyStatus] = useState<"command" | "prompt" | "error" | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    };
  }, []);

  const baseOrigin = origin || "https://ui.voidmix.com";
  const activeMethod: InstallMethod = isScreen ? "shadcn" : method;
  const registryPath = isScreen ? `/r/screens/${slug}.json` : `/r/${slug}.json`;
  const registryUrl = `${baseOrigin}${registryPath}`;
  const runnerPrefix = pm === "bun" ? "bunx" : pm === "pnpm" ? "pnpm dlx" : "npx";
  const shadcnCommand = `${runnerPrefix} shadcn@latest add ${registryUrl}`;
  const command =
    activeMethod === "shadcn"
      ? shadcnCommand
      : pm === "bun"
        ? "bun add @voidmix/ui"
        : pm === "pnpm"
          ? "pnpm add @voidmix/ui"
          : "npm install @voidmix/ui";

  async function copyText(value: string, target: "command" | "prompt") {
    let result: "command" | "prompt" | "error" = target;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      result = "error";
    }
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    setCopyStatus(result);
    if (result !== "error") {
      timerRef.current = window.setTimeout(() => setCopyStatus(null), 1800);
    }
  }

  function handleCopyPrompt() {
    const promptText = isScreen
      ? [
          `Install and integrate the "${title}" screen from Voidmix UI:`,
          `1. Run \`${shadcnCommand}\` (installs files under \`components/screens/\` and adds \`@voidmix/ui\`).`,
          `2. Import from \`@/components/screens/${slug}\`.`,
          `Reference docs: ${baseOrigin}/llms/${docsPath}.md`,
        ].join("\n")
      : [
          `Install and integrate "${title}" from Voidmix UI:`,
          `1. If Voidmix theme tokens are not installed yet, run \`${runnerPrefix} shadcn@latest add ${baseOrigin}/r/theme.json\`.`,
          `2. Run \`${shadcnCommand}\` (installs files under \`components/voidmix/\` without overwriting \`components/ui/\`).`,
          `3. Import from \`@/components/voidmix/${section}/${slug}\`.`,
          `Reference docs: ${baseOrigin}/llms/${docsPath}.md`,
        ].join("\n");
    return copyText(promptText, "prompt");
  }

  return (
    <div
      role="region"
      aria-label={`Install ${title}`}
      className="not-prose flex flex-wrap items-center gap-2 rounded-panel border border-border bg-card px-2.5 py-2 shadow-xs"
    >
      {!isScreen && (
        <div
          role="group"
          aria-label="Install method"
          className="inline-flex h-7 shrink-0 items-center rounded-control bg-muted p-0.5"
        >
          {(["shadcn", "npm"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setMethod(option)}
              data-active={method === option || undefined}
              aria-pressed={method === option}
              className={pillClass}
            >
              {option}
            </button>
          ))}
        </div>
      )}
      <div
        role="group"
        aria-label="Package manager"
        className="inline-flex h-7 shrink-0 items-center rounded-control bg-muted p-0.5"
      >
        {(["bun", "npm", "pnpm"] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setPm(option)}
            data-active={pm === option || undefined}
            aria-pressed={pm === option}
            className={pillClass}
          >
            {activeMethod === "shadcn" && option === "npm" ? "npx" : option}
          </button>
        ))}
      </div>

      <div className="flex h-7 min-w-[14rem] flex-1 items-center gap-1.5 rounded-control border border-border bg-muted/35 ps-2.5 pe-1">
        <code className="min-w-0 flex-1 truncate font-mono text-xs text-foreground" title={command}>
          {command}
        </code>
        <button
          type="button"
          aria-label="Copy install command"
          title="Copy install command"
          onClick={() => copyText(command, "command")}
          className={`inline-flex h-5.5 shrink-0 cursor-pointer items-center gap-1 rounded-[calc(var(--radius-control)-2px)] px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground ${focus}`}
        >
          <HugeiconsIcon
            icon={copyStatus === "command" ? Tick01Icon : Copy01Icon}
            size={12}
            aria-hidden
          />
          <span>{copyStatus === "command" ? "Copied" : "Copy"}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-label="Copy AI install prompt"
          title="Copy AI install prompt"
          onClick={handleCopyPrompt}
          className={actionClass}
        >
          <HugeiconsIcon
            icon={copyStatus === "prompt" ? Tick01Icon : SparklesIcon}
            size={13}
            aria-hidden
          />
          <span>{copyStatus === "prompt" ? "Copied" : "Prompt"}</span>
        </button>
        <Link
          to="/docs/$"
          params={{ _splat: "mcp" }}
          aria-label="MCP guide"
          title="MCP guide"
          className={actionClass}
        >
          <HugeiconsIcon icon={BookOpen01Icon} size={13} aria-hidden />
          <span>MCP</span>
        </Link>
        {(isScreen || section === "blocks") && (
          <a className={actionClass} href={`/downloads/${section}/${slug}.zip`} download>
            <HugeiconsIcon icon={Download01Icon} size={13} aria-hidden />
            Source ZIP
          </a>
        )}
        {isScreen && (
          <Suspense fallback={null}>
            <ScreenBulkActions slug={slug} title={title} cliCommand={command} />
          </Suspense>
        )}
      </div>

      <span
        className={copyStatus === "error" ? "w-full text-xs text-destructive" : "sr-only"}
        role="status"
      >
        {copyStatus === "error"
          ? "Couldn’t copy to the clipboard."
          : copyStatus === "command"
            ? "Install command copied."
            : copyStatus === "prompt"
              ? "AI install prompt copied."
              : ""}
      </span>
    </div>
  );
}
