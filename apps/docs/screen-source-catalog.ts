import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, posix, relative, resolve } from "node:path";
import { normalizePath, parseSync } from "vite";
import { catalogExportName } from "../../scripts/catalog-identity.ts";
import {
  createShellSource,
  mergeSourceFiles,
  withPlaceholderStyle,
  withScreenStyles,
  type WatchFile,
} from "./screen-source-files.ts";
import { readImportSpecifiers, resolveLocalFile } from "./source-imports.ts";

// Screens whose sub-components are also mounted directly by other screens.
const styledSubcomponents = new Map<string, readonly string[]>([
  ["new-conversation.tsx", ["ChatMessages", "Composer"]],
  ["model-settings.tsx", ["ModelPick", "AutoExplainer"]],
]);

export async function createScreenSourceCatalog(appDir: string, watch: WatchFile = () => {}) {
  const sourceDir = join(appDir, "src");
  const screenDir = join(sourceDir, "screens");
  const libraryDir = resolve(appDir, "../../packages/ui/src");
  const roots = readdirSync(screenDir)
    .filter((file) => file.endsWith(".tsx"))
    .sort();

  const groups = new Map([
    [
      "internal/screen-utils.ts",
      [
        ...["accessibility", "format", "is-typing", "canvas", "recent-chats"].map((name) =>
          join(screenDir, "internal", name + ".ts"),
        ),
        ...["pixel-pattern", "reduced-motion", "use-page-visibility", "use-now"].map((name) =>
          join(libraryDir, "internal", name + ".ts"),
        ),
      ],
    ],
    [
      "internal/onboarding.tsx",
      [
        join(screenDir, "internal/onboarding.tsx"),
        join(screenDir, "internal/onboarding-preview.tsx"),
      ],
    ],
    [
      "internal/agent-run-chat.tsx",
      [
        join(screenDir, "internal/agent-run-chat-fixture.ts"),
        join(screenDir, "internal/agent-run-chat-viewport.ts"),
        join(screenDir, "internal/agent-run-chat-diagram.tsx"),
      ],
    ],
    [
      "search-prompt-research.tsx",
      [
        join(screenDir, "search-prompt-research.tsx"),
        join(screenDir, "internal/prompt-explorer-data.ts"),
        join(screenDir, "internal/prompt-explorer-results.tsx"),
      ],
    ],
  ]);
  const outputBySource = new Map<string, string>([
    [join(screenDir, "internal/app-shell-support.tsx"), "workspace-shell.tsx"],
    ...Array.from(groups).flatMap(([name, files]) => files.map((file) => [file, name] as const)),
  ]);
  const filesByOutput = new Map<string, string>();
  const inlinedStyles = new Map([
    ...roots.flatMap((file) => {
      const css = join(screenDir, file.replace(/\.tsx$/, ".css"));
      return existsSync(css) ? [[file, css] as const] : [];
    }),
    ["internal/onboarding.tsx", join(screenDir, "internal/onboarding-frame.css")],
    ["internal/settings-shared.tsx", join(screenDir, "internal/settings-shared.css")],
  ]);

  function localFile(file: string, specifier: string) {
    const base = specifier.startsWith("@/")
      ? join(sourceDir, specifier.slice(2))
      : specifier.startsWith(".")
        ? resolve(dirname(file), specifier)
        : undefined;
    if (!base) return;
    const target = resolveLocalFile(base);
    if (!target) throw new Error("Cannot resolve " + specifier + " in " + file);
    return target;
  }

  function outputPath(file: string) {
    const existing = outputBySource.get(file);
    if (existing) return existing;
    const libraryPath = normalizePath(relative(libraryDir, file));
    const screenPath = normalizePath(relative(screenDir, file));
    let output;
    if (!screenPath.startsWith("../")) {
      output = screenPath;
    } else if (libraryPath.startsWith("internal/")) {
      output = libraryPath;
    } else if (/^(components|lib)\//.test(libraryPath)) {
      return "@voidmix/ui/" + libraryPath.replace(/\.tsx?$/, "");
    } else {
      throw new Error("Unsupported Screen source " + file);
    }
    const previous = filesByOutput.get(output);
    if (previous && previous !== file) throw new Error("Conflicting screen source path " + output);
    filesByOutput.set(output, file);
    return output;
  }

  for (const root of roots) {
    const file = join(screenDir, root);
    if (!groups.has(root)) outputPath(file);
  }

  async function render(output: string) {
    const dependencies = new Set<string>();
    if (output === "workspace-shell.tsx" || output === "workspace-shell-flat.tsx") {
      const slug = output === "workspace-shell.tsx" ? "workspace-shell" : "workspace-shell-flat";
      return { code: await createShellSource(appDir, slug, watch), dependencies };
    }
    const css = inlinedStyles.get(output);
    function mapImport(file: string, specifier: string) {
      const imported = localFile(file, specifier);
      if (!imported) return specifier;
      if (imported === css) return;
      const path = outputPath(imported);
      if (path === output) return;
      if (path.startsWith("@voidmix/ui/")) return path;
      dependencies.add(path);
      const rel = posix.relative(posix.dirname(output), path).replace(/\.tsx?$/, "");
      return rel.startsWith(".") ? rel : "./" + rel;
    }

    const group = groups.get(output);
    const file = group?.[0] ?? filesByOutput.get(output);
    if (!file) throw new Error("Unknown Screen source " + output);
    watch(file);
    let code = readFileSync(file, "utf8");
    if (output.endsWith(".css")) return { code, dependencies };
    const { errors, program } = parseSync(file, code);
    if (errors.length) throw new Error("Cannot parse " + file);

    if (group) {
      const { sections, importCode, client } = mergeSourceFiles(group, mapImport, watch);
      code = [client ? '"use client";' : "", importCode, ...sections].filter(Boolean).join("\n\n");
    } else {
      for (const node of [...program.body].reverse()) {
        if (
          (node.type === "ImportDeclaration" ||
            node.type === "ExportNamedDeclaration" ||
            node.type === "ExportAllDeclaration") &&
          node.source
        ) {
          const specifier = mapImport(file, node.source.value);
          if (specifier === undefined) {
            code = code.slice(0, node.start) + code.slice(node.end).trimStart();
          } else if (specifier !== node.source.value) {
            code =
              code.slice(0, node.source.start) +
              JSON.stringify(specifier) +
              code.slice(node.source.end);
          }
        }
      }
    }

    if (css) {
      if (output === "internal/settings-shared.tsx") {
        code = await withPlaceholderStyle(code, "SkeletonStyle", css, watch);
      } else {
        const component =
          output === "internal/onboarding.tsx"
            ? "OnboardingFrame"
            : catalogExportName("screens", output.slice(0, -4));
        const subcomponents = styledSubcomponents.get(output);
        code = await withScreenStyles(
          code,
          subcomponents ? [component, ...subcomponents] : component,
          css,
          watch,
        );
      }
    }
    return { code: code.trimEnd() + "\n", dependencies };
  }

  const rendered = new Map<string, ReturnType<typeof render>>();
  const filesByScreen: Record<string, string[]> = Object.fromEntries(
    await Promise.all(
      roots.map(async (root) => {
        const slug = root.slice(0, -4);
        const files = new Set([root]);
        const example = resolveLocalFile(join(sourceDir, "examples", slug));
        if (example) {
          watch(example);
          for (const specifier of readImportSpecifiers(readFileSync(example, "utf8"))) {
            const imported = localFile(example, specifier);
            if (!imported) continue;
            const path = outputPath(imported);
            if (!path.startsWith("@voidmix/ui/")) files.add(path);
          }
        }

        for (const file of files) {
          let pending = rendered.get(file);
          if (!pending) {
            pending = render(file);
            rendered.set(file, pending);
          }
          for (const dependency of (await pending).dependencies) files.add(dependency);
        }
        return [slug, [...files]] as [string, string[]];
      }),
    ),
  );
  const sources = new Map(
    await Promise.all(
      [...rendered]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(async ([name, pending]) => [name, (await pending).code] as const),
    ),
  );
  return { filesByScreen, sources };
}
