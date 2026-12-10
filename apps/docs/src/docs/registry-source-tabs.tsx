import { useCallback, useEffect, useState, type ReactNode } from "react";
import { IdeFileExplorer } from "./ide-file-explorer";

interface RegistryItemResponse {
  files?: Array<{ path: string; content: string }>;
}

const registryCache = new Map<string, Promise<Map<string, string>>>();

function fetchRegistryFiles(slug: string): Promise<Map<string, string>> {
  let pending = registryCache.get(slug);
  if (!pending) {
    pending = fetch(`/r/${slug}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`Registry request failed (${res.status})`);
        return res.json() as Promise<RegistryItemResponse>;
      })
      .then((data) => {
        const map = new Map<string, string>();
        for (const file of data.files ?? []) {
          const displayPath = file.path.replace(/^voidmix\//, "");
          map.set(displayPath, file.content);
        }
        return map;
      })
      .catch((error) => {
        registryCache.delete(slug);
        throw error;
      });
    registryCache.set(slug, pending);
  }
  return pending;
}

export default function RegistrySourceTabs({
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
  const [fileMap, setFileMap] = useState<Map<string, string> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void fetchRegistryFiles(slug)
      .then((map) => {
        if (active) {
          setFileMap(map);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const files = fileMap ? [...fileMap.keys()] : [];
  const loadFile = useCallback(
    async (path: string) => {
      const map = fileMap ?? (await fetchRegistryFiles(slug));
      const content = map.get(path);
      if (content === undefined) throw new Error(`Missing source for ${path}`);
      return content;
    },
    [fileMap, slug],
  );

  return (
    <IdeFileExplorer
      files={files}
      loadFile={loadFile}
      example={example}
      loadingFiles={loading}
      showLineNumbers={showLineNumbers}
      wordWrap={wordWrap}
    />
  );
}
