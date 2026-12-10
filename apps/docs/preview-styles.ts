import { resolve } from "node:path";
import { normalizePath, type Plugin } from "vite";

const moduleName = "virtual:voidmix-preview-styles";
const virtualId = `\0${moduleName}`;

export function previewStylesPlugin(appDir: string): Plugin {
  const docsSrcDir = `${normalizePath(resolve(appDir, "src"))}/`;
  const uiDir = `${normalizePath(resolve(appDir, "../../packages/ui/src"))}/`;
  const screenCommandsId = normalizePath(resolve(appDir, "src/docs/screen-commands.tsx"));
  const styles: Record<string, string[]> = {};

  return {
    name: "voidmix:preview-styles",
    resolveId(id) {
      if (id === moduleName) return virtualId;
    },
    load(id) {
      if (id === virtualId) {
        return `export default ${JSON.stringify(this.environment.name === "ssr" ? styles : {})}`;
      }
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        if (this.environment.name !== "client") return;
        const base = this.environment.config.base;
        const chunks = Object.values(bundle).filter((item) => item.type === "chunk");
        const appStyles = chunks
          .filter((chunk) => chunk.isEntry)
          .flatMap((chunk) =>
            Array.from(chunk.viteMetadata?.importedCss ?? [], (asset) => `${base}${asset}`),
          );

        function collectStyles(file: string, visited: Set<string>, urls: Set<string>) {
          if (visited.has(file)) return;
          visited.add(file);
          const chunk = bundle[file];
          if (chunk?.type !== "chunk") return;

          for (const dependency of chunk.imports) collectStyles(dependency, visited, urls);
          if (!chunk.isEntry) {
            for (const asset of chunk.viteMetadata?.importedCss ?? []) urls.add(`${base}${asset}`);
          }
        }

        // The SSR build follows the client build. Use the generated CSS chunks,
        // including shared imports such as WorkspaceShellScreen, for each prerendered demo.
        for (const chunk of chunks) {
          const urls = new Set<string>();
          collectStyles(chunk.fileName, new Set(), urls);
          if (!urls.size) continue;
          // React deduplicates the root stylesheet. Listing it first keeps its
          // Tailwind cascade layer order ahead of styles from dynamic chunks.
          const hrefs = [...appStyles, ...urls];

          for (const id of chunk.moduleIds) {
            if (!id.endsWith(".tsx")) continue;
            if (id === screenCommandsId) styles["screen-commands"] = hrefs;
            else if (
              id.startsWith(`${docsSrcDir}examples/`) ||
              id.startsWith(`${docsSrcDir}screens/`)
            )
              styles[id.slice(docsSrcDir.length, -4)] = hrefs;
            else if (id.startsWith(uiDir)) styles[id.slice(uiDir.length, -4)] = hrefs;
          }
        }
      },
    },
  };
}
