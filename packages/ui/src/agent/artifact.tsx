"use client";
import { isChineseLocale } from "../internal/locale";
import { useState, useEffect } from "react";
import { CodeBlock } from "../components/code-block";
import { useVoidmix } from "../ui/voidmix-provider";
export { ArtifactPreview } from "../components/artifact-preview";
export { Dropzone } from "../components/dropzone";
export function HtmlPreview({ source, title }: { source: string; title: string }) {
  return (
    <iframe
      title={title}
      sandbox=""
      referrerPolicy="no-referrer"
      className="h-80 w-full rounded-control border border-border bg-white"
      srcDoc={
        "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'\">" +
        source
      }
    />
  );
}
export function FilePreview({ file, maxBytes = 5_000_000 }: { file: File; maxBytes?: number }) {
  const [preview, set] = useState<{ file: File; url?: string; text?: string; failed?: boolean }>();
  const zh = isChineseLocale(useVoidmix().locale);
  useEffect(() => {
    if (file.size > maxBytes) return;
    if (/^image\/(png|jpeg|gif|webp|avif)$/.test(file.type)) {
      const url = URL.createObjectURL(file);
      set({ file, url });
      return () => URL.revokeObjectURL(url);
    }
    if (!file.type.startsWith("text/") && !/\.(js|tsx?|json|md|css|html|txt)$/i.test(file.name)) {
      set({ file, failed: true });
      return;
    }
    let live = true;
    file.text().then(
      (text) => {
        if (live) set({ file, text });
      },
      () => {
        if (live) set({ file, failed: true });
      },
    );
    return () => {
      live = false;
    };
  }, [file, maxBytes]);
  if (file.size > maxBytes || (preview?.file === file && preview.failed))
    return (
      <p role="status">
        {zh ? "无法预览此文件" : "Preview unavailable"} · {file.name}
      </p>
    );
  if (preview?.file !== file) return <span role="status">{zh ? "加载中…" : "Loading…"}</span>;
  return preview.url ? (
    <img alt={file.name} src={preview.url} className="max-h-96 max-w-full object-contain" />
  ) : (
    <CodeBlock code={preview.text ?? ""} filename={file.name} wrap />
  );
}
