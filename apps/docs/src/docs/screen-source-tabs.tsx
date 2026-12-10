import { useCallback, useMemo, type ReactNode } from "react";
import { filesByScreen, loadSource } from "virtual:voidmix-screen-sources";
import { IdeFileExplorer } from "./ide-file-explorer";

export default function ScreenSourceTabs({
  slug,
  example,
  showLineNumbers,
  wordWrap,
}: {
  slug: string;
  example: ReactNode;
  showLineNumbers?: boolean;
  wordWrap?: boolean;
}) {
  const files = useMemo(() => filesByScreen[slug] ?? [], [slug]);
  const loadFile = useCallback((path: string) => loadSource[path](), []);

  return (
    <IdeFileExplorer
      files={files}
      loadFile={loadFile}
      example={example}
      showLineNumbers={showLineNumbers}
      wordWrap={wordWrap}
    />
  );
}
