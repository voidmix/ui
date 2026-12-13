import { KeyValueEditor, type SettingEntry } from "@voidmix/ui/settings-fields";
import { useState, lazy, Suspense } from "react";
import { SettingsPage } from "@voidmix/ui/settings";
const CodeEditor = lazy(() =>
  import("@voidmix/ui/integrations/code-editor").then((m) => ({ default: m.CodeEditor })),
);
const RichTextEditor = lazy(() =>
  import("@voidmix/ui/integrations/rich-text").then((m) => ({ default: m.RichTextEditor })),
);
import { Markdown } from "@voidmix/ui/integrations/markdown";
import { HtmlPreview, FilePreview, Dropzone } from "@voidmix/ui/agent/artifact";
import { TerminalLog, type TerminalLogLine } from "@voidmix/ui/components/terminal-log";
import { Tabs } from "@voidmix/ui/controls";
import { Button } from "@voidmix/ui/components/button";
import { useVoidmix } from "@voidmix/ui/ui/voidmix-provider";
export function Developer({ dark = false }: { dark?: boolean }) {
  const zh = useVoidmix().locale.startsWith("zh"),
    t = (en: string, cn: string) => (zh ? cn : en);
  const [headers, setHeaders] = useState<SettingEntry[]>([]);
  const [code, edit] = useState('{\n  "name": "Orbit",\n  "retries": 3\n}'),
    [logs, log] = useState<TerminalLogLine[]>([]),
    [html, write] = useState("<h1>Orbit</h1>"),
    [markdown, update] = useState("# Orbit\n\n**Version** 1.0"),
    [files, select] = useState<File[]>([]);
  const [tab, open] = useState("config");
  const [notes, showNotes] = useState(false);
  const title = t("Developer tools", "开发工具");
  function validate() {
    let ok = true;
    try {
      JSON.parse(code);
    } catch {
      ok = false;
    }
    log((old) => [
      ...old.slice(-99),
      {
        id: crypto.randomUUID(),
        level: ok ? "success" : "error",
        message: ok ? t("Valid JSON", "JSON 格式正确") : t("Invalid JSON", "JSON 格式错误"),
        time: new Date().toLocaleTimeString(),
      },
    ]);
  }
  return (
    <SettingsPage
      title={title}
      description={t(
        "Edit local drafts and preview files without uploading them.",
        "编辑本地草稿和预览文件，无需上传。",
      )}
    >
      <Suspense fallback={<p role="status">{t("Loading…", "加载中…")}</p>}>
        <Tabs
          label={title}
          value={tab}
          onValueChange={(id) => {
            open(id);
            if (id === "notes") showNotes(true);
          }}
          keepMounted
          items={[
            {
              id: "config",
              label: "JSON",
              content: (
                <div className="grid gap-3">
                  <CodeEditor label="JSON" value={code} onChange={edit} dark={dark} />
                  <Button className="justify-self-start" onClick={validate}>
                    {t("Validate JSON", "校验 JSON")}
                  </Button>
                  <KeyValueEditor
                    label={t("Request headers", "请求头")}
                    value={headers}
                    onChange={setHeaders}
                  />
                  {headers.length > 0 &&
                    headers.every((h) => h.key.trim()) &&
                    new Set(headers.map((h) => h.key.trim().toLowerCase())).size ===
                      headers.length && (
                      <pre className="overflow-x-auto rounded-control bg-muted p-3 text-xs">
                        {JSON.stringify(
                          Object.fromEntries(headers.map((h) => [h.key.trim(), h.value])),
                          null,
                          2,
                        )}
                      </pre>
                    )}
                  <TerminalLog lines={logs} title={t("Validation log", "校验记录")} status="idle" />
                </div>
              ),
            },
            {
              id: "html",
              label: "HTML",
              content: (
                <div className="grid gap-4">
                  <CodeEditor
                    label="HTML"
                    value={html}
                    onChange={write}
                    dark={dark}
                    language="text"
                  />
                  <HtmlPreview source={html} title={t("HTML preview", "HTML 预览")} />
                </div>
              ),
            },
            {
              id: "markdown",
              label: "Markdown",
              content: (
                <div className="grid gap-4">
                  <CodeEditor
                    label="Markdown"
                    value={markdown}
                    onChange={update}
                    dark={dark}
                    language="text"
                  />
                  <Markdown>{markdown}</Markdown>
                </div>
              ),
            },
            {
              id: "notes",
              label: t("Notes", "笔记"),
              content: notes && <RichTextEditor label={t("Notes", "笔记")} />,
            },
            {
              id: "files",
              label: t("Files", "文件"),
              content: (
                <div className="grid gap-3">
                  <Dropzone
                    accept={[".png", ".jpg", ".md", ".txt", ".json"]}
                    onUpload={async (_, progress) => progress(1)}
                    onChange={(items) =>
                      select(items.flatMap((i) => (i.file && i.status === "done" ? [i.file] : [])))
                    }
                  />
                  {files.map((file, i) => (
                    <FilePreview key={i} file={file} />
                  ))}
                </div>
              ),
            },
          ]}
        />
      </Suspense>
    </SettingsPage>
  );
}
