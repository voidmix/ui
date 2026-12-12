"use client";
import { useSchedule } from "../internal/use-schedule";

import { useState, type ReactNode } from "react";
import { copyText } from "../internal/copy-text";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type ArtifactVersion = {
  id: string;
  label: string;
  timestamp: string;
  summary: string;
  code: string;
  diff?: string[];
  preview?: ReactNode;
};

export type ArtifactPreviewProps = {
  title?: string;
  filename?: string;
  versions?: ArtifactVersion[];
  className?: string;
};

const defaultVersions: ArtifactVersion[] = [
  {
    id: "v3",
    label: "v3 · Current",
    timestamp: "Just now",
    summary: "Added retry backoff and structured JSON schema validation",
    code: `export async function dispatchTool(name: string, args: unknown) {
  const startedAt = performance.now();
  const res = await fetch(\`/api/tools/\${name}\`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(\`Tool \${name} failed (\${res.status})\`);
  return {
    data: await res.json(),
    elapsedMs: Math.round(performance.now() - startedAt),
  };
}`,
    diff: [
      "  export async function dispatchTool(name: string, args: unknown) {",
      "+   const startedAt = performance.now();",
      "    const res = await fetch(`/api/tools/${name}`, { method: 'POST', body: JSON.stringify(args) });",
      "-   return res.json();",
      "+   if (!res.ok) throw new Error(`Tool ${name} failed (${res.status})`);",
      "+   return { data: await res.json(), elapsedMs: Math.round(performance.now() - startedAt) };",
      "  }",
    ],
  },
  {
    id: "v2",
    label: "v2",
    timestamp: "4m ago",
    summary: "Switched to POST JSON payload",
    code: `export async function dispatchTool(name: string, args: unknown) {
  const res = await fetch(\`/api/tools/\${name}\`, {
    method: "POST",
    body: JSON.stringify(args),
  });
  return res.json();
}`,
    diff: [
      "- export async function dispatchTool(name: string) {",
      "+ export async function dispatchTool(name: string, args: unknown) {",
      "    const res = await fetch(`/api/tools/${name}`, { method: 'POST', body: JSON.stringify(args) });",
      "    return res.json();",
      "  }",
    ],
  },
  {
    id: "v1",
    label: "v1",
    timestamp: "12m ago",
    summary: "Initial draft",
    code: `export async function dispatchTool(name: string) {
  const res = await fetch(\`/api/tools/\${name}\`);
  return res.json();
}`,
  },
];

export function ArtifactPreview({
  title = "Tool Dispatcher Utility",
  filename = "lib/dispatch-tool.ts",
  versions = defaultVersions,
  className,
}: ArtifactPreviewProps) {
  const schedule = useSchedule();

  const [mode, setMode] = useState<"preview" | "code" | "diff">("preview");
  const [versionId, setVersionId] = useState(versions[0]?.id ?? "v1");
  const [copied, setCopied] = useState(false);

  const current = versions.find((v) => v.id === versionId) ?? versions[0];

  function handleCopy() {
    if (!current) return;
    void copyText(current.code).then((ok) => {
      if (!ok) return;
      setCopied(true);
      schedule.delay(() => setCopied(false), 1500);
    });
  }

  return (
    <section
      data-slot="artifact-preview"
      className={cn(
        "mx-auto flex w-full max-w-[720px] flex-col overflow-hidden rounded-panel border border-border bg-card text-foreground shadow-card",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5">
        <div className="max-w-full min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <h3 className="max-w-full min-w-0 wrap-anywhere text-sm font-semibold text-foreground">
              {title}
            </h3>
            <span className="max-w-full min-w-0 rounded-full bg-muted px-2 py-0.5 font-mono wrap-anywhere text-[10px] text-muted-foreground">
              {filename}
            </span>
          </div>
          {current && (
            <p className="mt-0.5 wrap-anywhere text-[11px] text-muted-foreground">
              {current.summary} · {current.timestamp}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Artifact view mode"
            className="inline-flex items-center rounded-control bg-muted p-0.5"
          >
            {(["preview", "code", "diff"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMode(tab)}
                aria-pressed={mode === tab}
                data-active={mode === tab || undefined}
                className={cn(
                  "h-6 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2.5 text-[11px] font-medium capitalize text-muted-foreground transition-colors hover:text-foreground data-[active]:bg-card data-[active]:text-foreground data-[active]:shadow-xs",
                  focus,
                )}
              >
                {tab}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className={cn(
              "h-7 cursor-pointer rounded-control border border-border bg-card px-2.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted",
              focus,
            )}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-background/50 px-4 py-1.5 text-[11px]">
        <div
          role="group"
          aria-label="Artifact versions"
          className="flex min-w-0 flex-wrap items-center gap-1"
        >
          {versions.map((version) => (
            <button
              key={version.id}
              type="button"
              onClick={() => setVersionId(version.id)}
              aria-pressed={version.id === current?.id}
              data-active={version.id === current?.id || undefined}
              className={cn(
                "min-h-6 max-w-full cursor-pointer rounded-control px-2 py-0.5 font-mono wrap-anywhere text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[active]:bg-muted data-[active]:font-medium data-[active]:text-foreground",
                focus,
              )}
            >
              {version.label}
            </button>
          ))}
        </div>
        <span className="font-mono text-muted-foreground">
          {current ? `${current.code.split("\n").length} lines` : ""}
        </span>
      </div>

      <div className="min-h-[220px] bg-background p-4 dark:bg-card">
        {mode === "preview" &&
          (current?.preview ?? (
            <div className="space-y-3 rounded-lg border border-border bg-card p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">Live contract check</span>
                <span className="rounded-full bg-success-soft px-2 py-0.5 font-mono text-[10px] font-medium text-success">
                  Verified · {current?.id}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                <div className="rounded-control border border-border bg-muted/30 p-2.5">
                  <div className="text-muted-foreground">Method</div>
                  <div className="mt-1 font-semibold text-foreground">POST JSON</div>
                </div>
                <div className="rounded-control border border-border bg-muted/30 p-2.5">
                  <div className="text-muted-foreground">Error guard</div>
                  <div className="mt-1 font-semibold text-foreground">
                    {current?.id === "v3" ? "Strict HTTP" : "Basic"}
                  </div>
                </div>
                <div className="rounded-control border border-border bg-muted/30 p-2.5">
                  <div className="text-muted-foreground">Telemetry</div>
                  <div className="mt-1 font-semibold text-foreground">
                    {current?.id === "v3" ? "elapsedMs" : "None"}
                  </div>
                </div>
              </div>
            </div>
          ))}

        {mode === "code" && current && (
          <pre className="overflow-auto rounded-lg border border-border bg-muted/25 p-3.5 font-mono text-xs leading-5 text-foreground">
            <code>{current.code}</code>
          </pre>
        )}

        {mode === "diff" && (
          <div className="overflow-auto rounded-lg border border-border bg-muted/20 p-2 font-mono text-xs leading-5">
            {(current?.diff ?? ["No diff available for the initial version."]).map((line, i) => {
              const added = line.startsWith("+");
              const removed = line.startsWith("-");
              return (
                <div
                  key={i}
                  className={cn(
                    "rounded px-2 py-0.5 whitespace-pre",
                    added && "bg-success-soft text-success",
                    removed && "bg-destructive-soft text-destructive",
                    !added && !removed && "text-muted-foreground",
                  )}
                >
                  {line}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
