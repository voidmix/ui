import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import { parseSync } from "vite";
import { catalogExportName } from "../../scripts/catalog-identity.ts";
import { resolveLocalFile } from "./source-imports.ts";

const require = createRequire(import.meta.url);
const tailwindRequire = createRequire(require.resolve("@tailwindcss/vite"));
const { compile } = tailwindRequire("@tailwindcss/node") as {
  compile: (
    css: string,
    options: { base: string; onDependency: (file: string) => void },
  ) => Promise<{ build: (candidates: string[]) => string }>;
};

export type WatchFile = (file: string) => void;

async function compileStyles(file: string, watch: WatchFile) {
  watch(file);
  const styles = (
    await compile(readFileSync(file, "utf8"), { base: dirname(file), onDependency: watch })
  ).build([]);
  return styles.replace(/\\|`|\$\{/g, (token) => `\\${token}`);
}

export async function withScreenStyles(
  source: string,
  component: string | readonly string[],
  cssFile: string,
  watch: WatchFile,
) {
  const css = await compileStyles(cssFile, watch);
  const styleId = `voidmix-${basename(cssFile, ".css")}`;

  if (typeof component === "string") {
    const implementation = source.replace(`export function ${component}(`, "function Screen(");
    if (implementation === source) throw new Error(`The ${component} export changed`);
    return `${implementation.trimEnd()}

export function ${component}(props: Parameters<typeof Screen>[0]) {
  return (
    <>
      <style href="${styleId}" precedence="default">{screenStyles}</style>
      <Screen {...props} />
    </>
  );
}

// Compiled screen styles. Tailwind utilities still come from your app stylesheet.
const screenStyles = \`
${css}
\`;
`;
  }

  let implementation = source;
  const wrappers: string[] = [];
  for (const name of component) {
    const baseName = `${name}Base`;
    const next = implementation.replace(`export function ${name}(`, `function ${baseName}(`);
    if (next === implementation) throw new Error(`The ${name} export changed`);
    implementation = next;
    wrappers.push(`export function ${name}(props: Parameters<typeof ${baseName}>[0]) {
  return (
    <>
      <style href="${styleId}" precedence="default">{screenStyles}</style>
      <${baseName} {...props} />
    </>
  );
}`);
  }

  return `${implementation.trimEnd()}

${wrappers.join("\n\n")}

// Compiled screen styles. Tailwind utilities still come from your app stylesheet.
const screenStyles = \`
${css}
\`;
`;
}

export async function withPlaceholderStyle(
  source: string,
  placeholder: string,
  cssFile: string,
  watch: WatchFile,
) {
  const css = await compileStyles(cssFile, watch);
  const styleId = `voidmix-${basename(cssFile, ".css")}`;
  const replaced = source.replace(
    `const ${placeholder} = () => null;`,
    `const ${placeholder} = () => (\n  <style href="${styleId}" precedence="default">\n    {screenStyles}\n  </style>\n);`,
  );
  if (replaced === source) throw new Error(`Missing ${placeholder} placeholder`);
  return `${replaced.trimEnd()}

// Compiled screen styles. Tailwind utilities still come from your app stylesheet.
const screenStyles = \`
${css}
\`;
`;
}

export function mergeSourceFiles(
  files: readonly string[],
  mapImport: (file: string, specifier: string) => string | undefined,
  watch: WatchFile,
) {
  const imports = new Map<string, { module: string; member: string; typeOnly: boolean }>();

  const sideEffects = new Set<string>();
  let client = false;

  const sections = files.map((file) => {
    watch(file);
    const source = readFileSync(file, "utf8");
    const { errors, program } = parseSync(file, source);
    if (errors.length) throw new Error(`Cannot parse ${file} for the single-file source`);
    const removed: Array<[number, number]> = [];

    for (const node of program.body) {
      if (node.type === "ExpressionStatement" && node.directive === "use client") {
        client = true;
        removed.push([node.start, node.end]);
      } else if (node.type === "ImportDeclaration") {
        const module = mapImport(file, node.source.value);
        if (module !== undefined) {
          if (!node.specifiers.length) sideEffects.add(module);
          for (const specifier of node.specifiers) {
            if (
              specifier.type !== "ImportSpecifier" &&
              specifier.type !== "ImportDefaultSpecifier"
            ) {
              throw new Error(`Expected a named or default import from ${module} in ${file}`);
            }
            const local = specifier.local.name;
            const member =
              specifier.type === "ImportDefaultSpecifier"
                ? "default"
                : specifier.imported.type === "Identifier"
                  ? specifier.imported.name
                  : String(specifier.imported.value);
            const typeOnly =
              node.importKind === "type" ||
              (specifier.type === "ImportSpecifier" && specifier.importKind === "type");
            const previous = imports.get(local);
            if (previous && (previous.module !== module || previous.member !== member)) {
              throw new Error(`Conflicting binding ${local} in ${file}`);
            }
            imports.set(local, {
              module,
              member,
              typeOnly: typeOnly && previous?.typeOnly !== false,
            });
          }
        }
        removed.push([node.start, node.end]);
      } else if (node.type === "ExportNamedDeclaration" && node.source) {
        const specifier = node.source.value;
        if (mapImport(file, specifier) !== undefined) {
          throw new Error(`Expected an inline re-export from ${specifier} in ${file}`);
        }
        if (
          node.specifiers.some(
            ({ local, exported }) =>
              local.type !== "Identifier" ||
              exported.type !== "Identifier" ||
              local.name !== exported.name,
          )
        ) {
          throw new Error(`Expected an unaliased re-export from ${specifier} in ${file}`);
        }
        removed.push([node.start, node.end]);
      }
    }

    let body = source;
    for (const [start, end] of removed.reverse()) body = body.slice(0, start) + body.slice(end);
    return body.trim();
  });

  const defaultImports: string[] = [];
  const groups = new Map<string, string[]>();
  for (const [name, { module, member, typeOnly }] of imports) {
    if (member === "default") {
      defaultImports.push(
        `import ${typeOnly ? "type " : ""}${name} from ${JSON.stringify(module)};`,
      );
      continue;
    }
    const entries = groups.get(module) ?? [];
    entries.push(`${typeOnly ? "type " : ""}${member}${name === member ? "" : ` as ${name}`}`);
    groups.set(module, entries);
  }
  const namedImports = Array.from(
    groups,
    ([module, names]) => `import {\n  ${names.join(",\n  ")},\n} from ${JSON.stringify(module)};`,
  ).join("\n");

  return {
    sections,
    importCode: [
      ...Array.from(sideEffects, (module) => `import ${JSON.stringify(module)};`),
      ...defaultImports,
      namedImports,
    ]
      .filter(Boolean)
      .join("\n"),
    client,
  };
}

export async function createShellSource(
  appDir: string,
  slug: "workspace-shell" | "workspace-shell-flat",
  watch: WatchFile,
) {
  const flat = slug === "workspace-shell-flat";
  const title = flat ? "Workspace Shell · Flat" : "Workspace Shell";
  const component = catalogExportName("screens", slug);
  const files = [
    `src/examples/${slug}.tsx`,
    "src/screens/internal/app-shell-support.tsx",
    "src/screens/internal/workspace-search.tsx",
    "src/screens/workspace-shell.tsx",
    ...(flat ? ["src/screens/workspace-shell-flat.tsx"] : []),
  ].map((path) => join(appDir, path));
  const cssFile = join(appDir, "src/screens/workspace-shell.css");
  const included = new Set([...files, cssFile]);
  const { sections, importCode } = mergeSourceFiles(
    files,
    (file, specifier) => {
      if (!specifier.startsWith(".")) return specifier;
      const target = resolveLocalFile(resolve(dirname(file), specifier));
      if (!target || !included.has(target)) {
        throw new Error(`The single-file ${title} source needs ${specifier} from ${file}`);
      }
    },
    watch,
  );
  const css = await compileStyles(cssFile, watch);

  // Keep the example at the top, where consumers can see the slots and props to customize.
  const [example, ...shell] = sections;
  const original = shell.pop()!;
  const implementation = original.replace(`export function ${component}(`, "function Shell(");
  if (implementation === original) throw new Error(`The ${title} export changed`);

  return `"use client";

// ${title} · generated from the Voidmix UI docs.
// Use with React 19, Tailwind CSS v4 and the Voidmix UI theme.
${importCode}

${example}

export function ${component}(props: WorkspaceShellScreenProps) {
  return (
    <>
      <style href="voidmix-app-shell" precedence="default">{appShellStyles}</style>
      <Shell {...props} />
    </>
  );
}

${[...shell, implementation].join("\n\n")}

// Compiled screen styles. Tailwind utilities still come from your app stylesheet.
const appShellStyles = \`
${css}
\`;
`;
}
