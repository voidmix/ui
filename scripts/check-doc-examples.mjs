import { catalogDocPath, catalogExportName, catalogGroups } from "./catalog-identity.ts";
import { catalogMetadata } from "./catalog-metadata.ts";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseSync } from "vite";
import { createScreenSourceCatalog } from "../apps/docs/screen-source-catalog.ts";

const root = process.cwd();
const docsApp = join(root, "apps/docs");
const docsContent = join(docsApp, "content");
const nativePkg = join(root, "packages/ui-native");
const scratch = mkdtempSync(join(docsApp, "node_modules", ".doc-examples-"));
const nativeScratch = mkdtempSync(join(nativePkg, "node_modules", ".doc-native-examples-"));
try {
  const descriptions = JSON.parse(
    readFileSync(join(root, "scripts/preview-descriptions.json"), "utf8"),
  );
  const seen = new Set();
  const registryNames = new Set(["index", "registry", "theme"]);

  for (const [section, pages] of Object.entries(descriptions)) {
    const grouped = Object.values(catalogGroups[section]).flat().sort();
    const files = readdirSync(join(docsContent, section), { recursive: true })
      .filter((file) => !/(^|[\\/])index\.mdx$/.test(file) && file.endsWith(".mdx"))
      .map((file) => `${section}/${file.replaceAll("\\", "/").slice(0, -4)}`)
      .sort();
    const expectedDocs = Object.keys(pages)
      .map((slug) => catalogDocPath(section, slug))
      .sort();
    const sourceDir =
      section === "screens" ? join(docsApp, "src/screens") : join(root, "packages/ui/src", section);
    const sources = readdirSync(sourceDir)
      .filter((file) => file.endsWith(".tsx"))
      .map((file) => file.slice(0, -4))
      .sort();
    if (
      JSON.stringify(grouped) !== JSON.stringify(sources) ||
      JSON.stringify(Object.keys(pages).sort()) !== JSON.stringify(sources) ||
      JSON.stringify(files) !== JSON.stringify(expectedDocs)
    ) {
      throw new Error(
        "Catalog source filenames, docs, groups and metadata must agree in " + section,
      );
    }

    for (const [slug, description] of Object.entries(pages)) {
      const file = join(docsContent, catalogDocPath(section, slug) + ".mdx");
      const frontmatter = readFileSync(file, "utf8").split("---", 2)[1];
      const { title } = catalogMetadata(section, slug);
      if (!description.trim() || seen.has(description))
        throw new Error("Missing or duplicate preview description in " + file);
      if (!(frontmatter ?? "").split("\n").includes("description: " + JSON.stringify(description)))
        throw new Error(
          "Preview description differs from scripts/preview-descriptions.json in " + file,
        );
      if (!(frontmatter ?? "").split("\n").includes("title: " + JSON.stringify(title)))
        throw new Error("Preview title differs from catalog metadata in " + file);
      const id = section + "/" + slug;
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        throw new Error("Invalid catalog slug " + id);
      }
      const sourceFile = join(sourceDir, slug + ".tsx");
      const exportName = catalogExportName(section, slug);
      const { errors, program } = parseSync(sourceFile, readFileSync(sourceFile, "utf8"));
      if (errors.length) throw new Error("Cannot parse " + sourceFile);
      const hasExport = program.body.some(({ type, declaration }) => {
        if (type !== "ExportNamedDeclaration") return false;
        if (declaration?.type === "FunctionDeclaration") return declaration.id?.name === exportName;
        return (
          declaration?.type === "VariableDeclaration" &&
          declaration.declarations.some(
            ({ id }) => id.type === "Identifier" && id.name === exportName,
          )
        );
      });
      if (!hasExport)
        throw new Error("Missing canonical component export " + exportName + " in " + id);
      if (registryNames.has(slug)) throw new Error("Conflicting registry slug " + slug);
      registryNames.add(slug);
      seen.add(description);
    }
  }
  console.log(
    "Checked titles, descriptions, groups, and slugs for " + seen.size + " catalog entries.",
  );
  let count = 0;
  let usageCount = 0;
  let nativeCount = 0;
  for (const file of readdirSync(docsContent, { recursive: true })) {
    if (!file.endsWith(".mdx")) continue;
    const mdx = readFileSync(join(docsContent, file), "utf8");
    for (const [, include] of mdx.matchAll(
      /<include\b[^>]*>\s*(src\/examples\/[^<\s]+)\s*<\/include>/g,
    )) {
      if (!existsSync(join(docsApp, include))) throw new Error("Missing example " + include);
    }
    for (const [, body] of mdx.matchAll(
      /<ComponentPreview\b[^>]*>([\s\S]*?)<\/ComponentPreview>/g,
    )) {
      for (const [, code] of body.matchAll(/^```tsx[^\n]*\n([\s\S]*?)^```/gm)) {
        count++;
        writeFileSync(join(scratch, file.replace(/[\\/]/g, "--") + "-" + count + ".tsx"), code);
      }
    }
    for (const [, code] of mdx.matchAll(/^```tsx title="usage\/[^"\n]+"[^\n]*\n([\s\S]*?)^```/gm)) {
      usageCount++;
      writeFileSync(join(scratch, "usage-" + usageCount + ".tsx"), code);
    }
    for (const [, code] of mdx.matchAll(/^```tsx title="native\/[^"\n]+"\n([\s\S]*?)^```/gm)) {
      nativeCount++;
      writeFileSync(
        join(nativeScratch, file.replace(/[\\/]/g, "--") + "-" + nativeCount + ".tsx"),
        code,
      );
    }
  }
  const { filesByScreen, sources } = await createScreenSourceCatalog(docsApp);
  for (const [name, code] of sources) {
    const destination = join(scratch, name);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, code);
  }
  const config = join(scratch, "tsconfig.json");
  writeFileSync(
    config,
    JSON.stringify({ extends: resolve("tsconfig.json"), include: ["**/*.ts", "**/*.tsx"] }),
  );
  const run = spawnSync(
    process.execPath,
    [resolve("node_modules/typescript/bin/tsc"), "-p", config],
    { stdio: "inherit" },
  );
  if (run.error) throw run.error;

  const nativeConfig = join(nativeScratch, "tsconfig.json");
  writeFileSync(
    nativeConfig,
    JSON.stringify({
      extends: resolve("packages/ui-native/tsconfig.json"),
      compilerOptions: {
        paths: {
          "@voidmix/ui-native": [resolve("packages/ui-native/src/index.ts")],
          "@voidmix/ui-native/*": [resolve("packages/ui-native/src/*")],
        },
      },
      include: ["**/*.ts", "**/*.tsx", resolve("packages/ui-native/src/uniwind.d.ts")],
    }),
  );
  const nativeRun =
    nativeCount > 0
      ? spawnSync(
          process.execPath,
          [resolve("node_modules/typescript/bin/tsc"), "-p", nativeConfig],
          { stdio: "inherit" },
        )
      : { status: 0 };
  if (nativeRun.error) throw nativeRun.error;

  if (run.status !== 0 || nativeRun.status !== 0) {
    process.exitCode = run.status || nativeRun.status || 1;
  } else {
    console.log(
      `Checked ${count} inline preview examples, ${usageCount} usage examples, ${nativeCount} native examples and ${Object.keys(filesByScreen).length} generated screens.`,
    );
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
  rmSync(nativeScratch, { recursive: true, force: true });
}
