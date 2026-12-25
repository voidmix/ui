import { Tabs } from "@base-ui/react/tabs";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import CodeIcon from "@hugeicons/core-free-icons/CodeIcon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import File01Icon from "@hugeicons/core-free-icons/File01Icon";
import Folder01Icon from "@hugeicons/core-free-icons/Folder01Icon";
import Tick01Icon from "@hugeicons/core-free-icons/Tick01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { CodeBlock } from "@voidmix/ui/components/code-block";
import { focus } from "@voidmix/ui/ui/control-styles";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

const exampleTab = "example";

type TreeNode =
  | { kind: "dir"; name: string; path: string; children: TreeNode[] }
  | { kind: "file"; name: string; path: string };

function buildFileTree(paths: readonly string[]): TreeNode[] {
  const root: TreeNode[] = [];
  const dirMap = new Map<string, Extract<TreeNode, { kind: "dir" }>>();

  for (const fullPath of paths) {
    const parts = fullPath.split("/");
    let currentList = root;
    let prefix = "";

    for (let i = 0; i < parts.length - 1; i++) {
      const segment = parts[i];
      prefix = prefix ? `${prefix}/${segment}` : segment;
      let dir = dirMap.get(prefix);
      if (!dir) {
        dir = { kind: "dir", name: segment, path: prefix, children: [] };
        dirMap.set(prefix, dir);
        currentList.push(dir);
      }
      currentList = dir.children;
    }

    currentList.push({
      kind: "file",
      name: parts[parts.length - 1],
      path: fullPath,
    });
  }

  function groupFilesBeforeDirs(nodes: TreeNode[]): TreeNode[] {
    const files: TreeNode[] = [];
    const dirs: TreeNode[] = [];
    for (const node of nodes) {
      if (node.kind === "dir") {
        dirs.push({ ...node, children: groupFilesBeforeDirs(node.children) });
      } else {
        files.push(node);
      }
    }
    return [...files, ...dirs];
  }

  return groupFilesBeforeDirs(root);
}

function LanguageFileIcon({ filename }: { filename: string }) {
  const ext = filename.split(".").at(-1)?.toLowerCase();
  if (ext === "tsx" || ext === "jsx") {
    return (
      <svg
        viewBox="0 0 16 16"
        width="14"
        height="14"
        fill="none"
        aria-hidden="true"
        className="shrink-0 text-[var(--ui-cyan)]"
      >
        <circle cx="8" cy="8" r="1.35" fill="currentColor" />
        <ellipse cx="8" cy="8" rx="6.2" ry="2.45" stroke="currentColor" strokeWidth="1.1" />
        <ellipse
          cx="8"
          cy="8"
          rx="6.2"
          ry="2.45"
          stroke="currentColor"
          strokeWidth="1.1"
          transform="rotate(60 8 8)"
        />
        <ellipse
          cx="8"
          cy="8"
          rx="6.2"
          ry="2.45"
          stroke="currentColor"
          strokeWidth="1.1"
          transform="rotate(120 8 8)"
        />
      </svg>
    );
  }
  if (ext === "ts" || ext === "mts") {
    return (
      <svg
        viewBox="0 0 16 16"
        width="14"
        height="14"
        fill="none"
        aria-hidden="true"
        className="shrink-0 text-info"
      >
        <rect
          x="1.5"
          y="2"
          width="13"
          height="12"
          rx="2.5"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M4.2 6.2h3.4M5.9 6.2v4.6M11.6 6.7c-.4-.4-.9-.6-1.5-.6-.9 0-1.5.5-1.5 1.2 0 .7.5 1 1.4 1.2.9.2 1.6.5 1.6 1.3 0 .8-.7 1.3-1.7 1.3-.8 0-1.4-.3-1.8-.8"
          stroke="currentColor"
          strokeWidth="1.15"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (ext === "css") {
    return (
      <svg
        viewBox="0 0 16 16"
        width="14"
        height="14"
        fill="none"
        aria-hidden="true"
        className="shrink-0 text-[var(--ui-violet)]"
      >
        <path
          d="M5.75 3.25 4.25 12.75M11.75 3.25l-1.5 9.5M3 6h10.25M2.75 10H13"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <HugeiconsIcon
      icon={File01Icon}
      size={13}
      aria-hidden="true"
      className="shrink-0 text-muted-foreground"
    />
  );
}

function SourceFile({
  path,
  loadFile,
  showLineNumbers,
  wordWrap,
}: {
  path: string;
  loadFile: (path: string) => Promise<string>;
  showLineNumbers: boolean;
  wordWrap: boolean;
}) {
  const [source, setSource] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void loadFile(path).then(
      (code) => {
        if (active) setSource(code);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [path, loadFile]);

  if (failed) {
    return (
      <div className="not-prose flex flex-wrap items-center gap-2 px-4 py-3 text-sm">
        <span role="status" className="text-muted-foreground">
          Could not load {path.split("/").at(-1)}.
        </span>
        <button
          type="button"
          className={`cursor-pointer rounded-control text-accent-foreground underline ${focus}`}
          onClick={() => window.location.reload()}
        >
          Reload page
        </button>
      </div>
    );
  }

  if (source === undefined) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex h-9.5 items-center border-b border-border bg-card px-4 text-xs font-medium text-muted-foreground">
          {path}
        </div>
        <p role="status" className="not-prose m-0 px-4 py-3 text-sm text-muted-foreground">
          Loading {path.split("/").at(-1)}…
        </p>
      </div>
    );
  }

  return (
    <CodeBlock
      className="not-prose rounded-none border-0 shadow-none"
      code={source}
      language={path.split(".").at(-1)}
      filename={path}
      showLineNumbers={showLineNumbers}
      wrap={wordWrap}
      maxHeight={520}
    />
  );
}

const tabClass = `flex w-auto md:w-full min-w-0 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-control px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground data-[active]:bg-muted data-[active]:font-medium data-[active]:text-foreground md:pr-7 ${focus}`;

function TreeBranch({
  nodes,
  collapsed,
  copiedPath,
  onToggleDir,
  onQuickCopy,
}: {
  nodes: readonly TreeNode[];
  collapsed: Record<string, boolean>;
  copiedPath: string | null;
  onToggleDir: (dirPath: string) => void;
  onQuickCopy: (path: string) => void;
}) {
  return (
    <>
      {nodes.map((node) => {
        if (node.kind === "file") {
          const isCopied = copiedPath === node.path;
          return (
            <div
              key={node.path}
              className="group/file relative flex shrink-0 items-center md:w-full"
            >
              <Tabs.Tab value={node.path} title={node.path} className={tabClass}>
                <LanguageFileIcon filename={node.name} />
                <span className="truncate">{node.name}</span>
              </Tabs.Tab>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onQuickCopy(node.path);
                }}
                aria-label={`Copy ${node.name}`}
                title={`Copy ${node.path}`}
                className={`absolute right-1 hidden size-5 cursor-pointer items-center justify-center rounded-[calc(var(--radius-control)-2px)] text-muted-foreground transition-opacity hover:bg-card hover:text-foreground focus-visible:opacity-100 md:inline-flex ${isCopied ? "opacity-100 text-foreground" : "opacity-0 group-hover/file:opacity-100"} ${focus}`}
              >
                <HugeiconsIcon
                  icon={isCopied ? Tick01Icon : Copy01Icon}
                  size={12}
                  aria-hidden="true"
                />
              </button>
            </div>
          );
        }

        const isCollapsed = collapsed[node.path] === true;
        return (
          <div
            key={node.path}
            className="flex shrink-0 items-center gap-1 md:flex-col md:items-stretch md:gap-0.5"
          >
            <button
              type="button"
              onClick={() => onToggleDir(node.path)}
              aria-expanded={!isCollapsed}
              className={`hidden w-full cursor-pointer items-center gap-1.5 rounded-control px-2 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground md:flex ${focus}`}
            >
              <HugeiconsIcon
                icon={ArrowDown01Icon}
                size={12}
                aria-hidden="true"
                className={`shrink-0 opacity-70 transition-transform ${isCollapsed ? "-rotate-90" : ""}`}
              />
              <HugeiconsIcon
                icon={Folder01Icon}
                size={13}
                aria-hidden="true"
                className="shrink-0 opacity-75"
              />
              <span className="truncate">{node.name}</span>
            </button>
            <div
              className={`flex items-center gap-1 md:ml-3 md:flex-col md:items-stretch md:gap-0.5 md:border-l md:border-border/70 md:pl-2 ${isCollapsed ? "md:hidden" : ""}`}
            >
              <TreeBranch
                nodes={node.children}
                collapsed={collapsed}
                copiedPath={copiedPath}
                onToggleDir={onToggleDir}
                onQuickCopy={onQuickCopy}
              />
            </div>
          </div>
        );
      })}
    </>
  );
}

export function IdeFileExplorer({
  files,
  loadFile,
  example,
  loadingFiles = false,
  showLineNumbers = true,
  wordWrap = false,
}: {
  files: readonly string[];
  loadFile: (path: string) => Promise<string>;
  example?: ReactNode;
  loadingFiles?: boolean;
  showLineNumbers?: boolean;
  wordWrap?: boolean;
}) {
  const tree = useMemo(() => buildFileTree(files), [files]);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const copyTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== undefined) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  function toggleDir(dirPath: string) {
    setCollapsed((prev) => ({ ...prev, [dirPath]: !prev[dirPath] }));
  }

  function handleQuickCopy(path: string) {
    void loadFile(path)
      .then((code) => navigator.clipboard?.writeText(code))
      .then(() => {
        if (copyTimerRef.current !== undefined) window.clearTimeout(copyTimerRef.current);
        setCopiedPath(path);
        copyTimerRef.current = window.setTimeout(() => setCopiedPath(null), 1500);
      })
      .catch(() => {
        // Ignore clipboard errors in restricted environments.
      });
  }

  const totalCount = files.length + (example != null ? 1 : 0);

  return (
    <div
      data-wrap={wordWrap || undefined}
      className="ide-code-explorer not-prose flex min-w-0 flex-col overflow-hidden rounded-b-panel"
    >
      <Tabs.Root
        defaultValue={example == null ? files[0] : exampleTab}
        className="grid min-w-0 grid-cols-1 md:h-[520px] md:grid-cols-[232px_minmax(0,1fr)]"
      >
        <div className="flex min-h-0 min-w-0 flex-col border-b border-border bg-muted/20 md:border-r md:border-b-0">
          <div className="hidden h-9.5 shrink-0 items-center justify-between border-b border-border bg-card px-3.5 text-xs font-medium text-muted-foreground md:flex">
            <span>Files</span>
            {totalCount > 0 && (
              <span className="font-mono text-[11px] tabular-nums opacity-75">{totalCount}</span>
            )}
          </div>
          <Tabs.List
            aria-label="Source files"
            className="flex min-h-0 min-w-0 flex-1 gap-1 overflow-x-auto overscroll-x-contain p-2 md:flex-col md:gap-0.5 md:overflow-x-hidden md:overflow-y-auto"
          >
            {example != null && (
              <Tabs.Tab value={exampleTab} className={tabClass}>
                <HugeiconsIcon
                  icon={CodeIcon}
                  size={13}
                  aria-hidden="true"
                  className="shrink-0 opacity-75"
                />
                Example
              </Tabs.Tab>
            )}
            <TreeBranch
              nodes={tree}
              collapsed={collapsed}
              copiedPath={copiedPath}
              onToggleDir={toggleDir}
              onQuickCopy={handleQuickCopy}
            />
            {loadingFiles && files.length === 0 && (
              <span role="status" className="px-2.5 py-1.5 text-[11px] text-muted-foreground/75">
                Loading files…
              </span>
            )}
          </Tabs.List>
        </div>

        <div className="min-h-0 min-w-0 overflow-hidden bg-card">
          {example != null && (
            <Tabs.Panel value={exampleTab} className="h-full min-h-0">
              {example}
            </Tabs.Panel>
          )}
          {files.map((path) => (
            <Tabs.Panel key={path} value={path} className="h-full min-h-0">
              <SourceFile
                path={path}
                loadFile={loadFile}
                showLineNumbers={showLineNumbers}
                wordWrap={wordWrap}
              />
            </Tabs.Panel>
          ))}
        </div>
      </Tabs.Root>
    </div>
  );
}
