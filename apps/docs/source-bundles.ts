import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { parseSync, type Plugin } from "vite";
import { createScreenSourceCatalog } from "./screen-source-catalog.ts";
import { readImportSpecifiers, resolveLocalFile } from "./source-imports.ts";
import { createZipBlob, type ZipEntry } from "./src/docs/mini-zip.ts";

const read = (path: string) => readFileSync(path, "utf8");
const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
const zip = async (files: ZipEntry[]) => Buffer.from(await createZipBlob(files).arrayBuffer());

// Keep business logic and private helpers editable. Import shared controls through
// public exports so the app and the downloaded block use the same providers.
function blockFiles(root: string, slug: string): ZipEntry[] {
  const dir = join(root, "packages/ui/src");
  const pending = new Set(["blocks/" + slug + ".tsx"]);
  const files: ZipEntry[] = [];
  for (const path of pending) {
    if (path === "internal/locale.ts") {
      files.push({
        path,
        content:
          'import { useVoidmix } from "@voidmix/ui/ui/voidmix-provider";\nexport const useMessages = () => useVoidmix().messages;\n',
      });
      continue;
    }
    let content = read(join(dir, path));
    const { errors, program } = parseSync(path, content);
    if (errors.length) throw new Error("Invalid module " + path);
    for (const node of [...program.body].reverse()) {
      if (
        node.type !== "ImportDeclaration" &&
        node.type !== "ExportNamedDeclaration" &&
        node.type !== "ExportAllDeclaration"
      )
        continue;
      const source = node.source;
      if (!source?.value.startsWith(".")) continue;
      const name = posix.join(posix.dirname(path), source.value);
      if (/^(internal|blocks)\//.test(name) || name === "ui/agent-overview") {
        const file = resolveLocalFile(join(dir, name));
        if (!file) throw new Error("Missing dependency " + name);
        pending.add(name + (file.endsWith(".tsx") ? ".tsx" : ".ts"));
      } else {
        if (!/^(components|lib|hooks|ui|icons)\//.test(name))
          throw new Error("Unexpected dependency " + name);
        content =
          content.slice(0, source.start) +
          JSON.stringify("@voidmix/ui/" + name) +
          content.slice(source.end);
      }
    }
    files.push({
      path,
      content: "// Adapted from Voidmix UI for use with the public npm package.\n" + content,
    });
  }
  return files;
}

type Screens = Awaited<ReturnType<typeof createScreenSourceCatalog>>;

// Public ZIPs must install while a newer release is still waiting for npm.
// The CLI passes its own version so workspace and catalog items can be added together.
export function sourceBundles(
  appDir: string,
  screens: Screens,
  uiVersion = process.env.VOIDMIX_PUBLIC_UI_VERSION ?? "0.5.0",
) {
  const root = resolve(appDir, "../..");
  const ui = JSON.parse(read(join(root, "packages/ui/package.json")));
  const versions: Record<string, string> = { ...ui.dependencies, "@voidmix/ui": uiVersion };
  const license = { path: "LICENSE", content: read(join(root, "LICENSE")) };
  const installer = { path: "add-source.mjs", content: read(join(root, "scripts/add-source.mjs")) };
  const bundles = new Map<string, () => ZipEntry[]>();
  function source(name: string, getFiles: () => ZipEntry[]) {
    bundles.set(name, () => {
      const files = getFiles();
      const paths = new Set(files.map((f) => f.path));
      const dependencies: Record<string, string> = { "@voidmix/ui": versions["@voidmix/ui"] };
      for (const { content, path } of files) {
        for (const spec of readImportSpecifiers(content)) {
          if (spec.startsWith(".")) {
            const target = posix.join(posix.dirname(path), spec);
            if (
              ![
                target,
                target + ".ts",
                target + ".tsx",
                target + "/index.ts",
                target + "/index.tsx",
              ].some((p) => paths.has(p))
            ) {
              throw new Error("Unresolved source import " + spec + " from " + path + " in " + name);
            }
            continue;
          }
          if (/^(react|react-dom)(\/|$)/.test(spec)) continue;
          const pkg = spec
            .split("/")
            .slice(0, spec.startsWith("@") ? 2 : 1)
            .join("/");
          if (!versions[pkg])
            throw new Error("Missing dependency version for " + pkg + " in " + name);
          dependencies[pkg] = versions[pkg];
        }
      }
      const command = Object.entries(dependencies)
        .map(([pkg, version]) => pkg + "@" + version)
        .join(" ");
      const guide = [
        "# Voidmix UI · " + name,
        "",
        "Use this source in an existing React 19 and Tailwind CSS v4 project. Extract it into a separate folder.",
        "",
        "1. Review source.json and the files. Run `node add-source.mjs /path/to/project/src` with Node 22.22+ to preview changes.",
        "2. Repeat with `--write` to add missing files. If any existing file differs, compare it manually before retrying.",
        "3. In the project, install any missing dependencies. Tested versions are listed below.",
        "",
        "```sh",
        "npm install " + command,
        "```",
        "",
        "Register voidmix() from @voidmix/ui/vite and import @voidmix/ui/theme.css after Tailwind. Without the plugin, also import @voidmix/ui/source.css.",
        "Start with `" +
          name +
          ".tsx`. Replace sample data and connect your own actions. See [usage and props](https://ui.voidmix.com/docs/" +
          name +
          ").",
        "",
      ].join("\n");
      return [
        ...files,
        installer,
        license,
        { path: "source.json", content: json({ files: files.map((f) => f.path), dependencies }) },
        { path: "README.md", content: guide },
      ];
    });
  }
  for (const filename of readdirSync(join(root, "packages/ui/src/blocks")).filter((n) =>
    n.endsWith(".tsx"),
  )) {
    const slug = filename.slice(0, -4);
    source("blocks/" + slug, () => blockFiles(root, slug));
  }
  for (const [slug, paths] of Object.entries(screens.filesByScreen)) {
    source("screens/" + slug, () =>
      paths.map((path) => ({ path: "screens/" + path, content: screens.sources.get(path)! })),
    );
  }
  for (const id of ["react", "agent-workflows", "product-page"]) {
    const agent = id === "agent-workflows";
    const product = id === "product-page";
    bundles.set(id, () => {
      const vite = join(root, "examples/vite-starter");
      const dir = agent ? join(root, "examples/agent-workflows") : vite;
      const pkg = JSON.parse(read(join(dir, "package.json")));
      pkg.dependencies["@voidmix/ui"] = versions["@voidmix/ui"];
      if (product) {
        pkg.name = "voidmix-product-page";
        delete pkg.dependencies["@voidmix/themes"];
      }
      // Workspace CI owns Playwright. The standalone app only needs its build tools.
      delete pkg.scripts["test:ui"];
      pkg.scripts.build = "tsc --noEmit && vite build";
      const files: ZipEntry[] = [
        license,
        { path: "package.json", content: json(pkg) },
        {
          path: "index.html",
          content: product
            ? read(join(vite, "index.html")).replace("Workspace settings", "Palette picker")
            : read(join(dir, "index.html")),
        },
        ...["vite.config.ts", "tsconfig.json", "src/styles.css"].map((path) => ({
          path,
          content: read(join(vite, path)),
        })),
        {
          path: "src/main.tsx",
          content: product
            ? read(join(appDir, "starters/product-main.tsx.template"))
            : read(join(dir, "src/main.tsx")),
        },
        { path: ".gitignore", content: "node_modules/\ndist/\n.env*\n" },
      ];
      if (product) {
        const page = read(join(appDir, "src/examples/hero-section.tsx")).replaceAll(
          '"@voidmix/ui/blocks/',
          '"./blocks/',
        );
        files.push({ path: "src/product-page.tsx", content: page });
        for (const slug of ["hero-section", "feature-bento"]) {
          for (const file of blockFiles(root, slug)) {
            const path = "src/" + file.path;
            if (!files.some((f) => f.path === path)) files.push({ path, content: file.content });
          }
        }
      }
      if (agent) {
        const workspace = read(join(dir, "src/workspace.tsx")).replace(
          '"@voidmix/ui/blocks/run-operations-panel"',
          '"./blocks/run-operations-panel"',
        );
        files.push(
          { path: "src/workspace.tsx", content: workspace },
          ...["src/workflow.ts", "demo-api.mjs"].map((path) => ({
            path,
            content: read(join(dir, path)),
          })),
          ...blockFiles(root, "run-operations-panel").map((f) => ({ ...f, path: "src/" + f.path })),
        );
      }
      const guide = [
        agent ? "# Agent workspace" : product ? "# Palette picker" : "# Workspace settings",
        "",
        "With Node 22.22+ run `npm install` and `npm run dev`. Run `npm run build` to type-check and build.",
        "",
      ];
      if (agent) {
        const integration = read(join(dir, "README.md"));
        const heading = integration.indexOf("## Try two tabs");
        if (heading === -1) throw new Error("Missing Agent integration guide");
        guide.push(
          "Send a task and approve it in either view. Edit src/workspace.tsx for the page, src/blocks/run-operations-panel.tsx for the dashboard and src/main.tsx for the HTTP adapter.",
          "",
          integration.slice(heading),
        );
      } else if (product) {
        guide.push(
          "Choose Next palette, switch the preview to dark mode and download the CSS. Import the file after your theme and apply the `palette` class to a container.",
          "",
          "Change the colors and actions in `src/product-page.tsx`. The editable HeroSection and FeatureBento sources are in `src/blocks/`. Keep the preview slot for custom content or pass `preview={null}` to remove the showcase.",
          "",
        );
      } else {
        guide.push(
          "Edit the name in the dialog and choose a palette. These preferences use browser storage. Replace loadPreference and savePreference in src/main.tsx with your own data layer.",
          "",
        );
      }
      files.push({ path: "README.md", content: guide.join("\n") });
      return files;
    });
  }
  return bundles;
}

export async function writeSourceBundles(appDir: string, output: string, screens?: Screens) {
  const bundles = sourceBundles(appDir, screens ?? (await createScreenSourceCatalog(appDir)));
  for (const [name, files] of bundles) {
    const dest = join(output, name + ".zip");
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, await zip(files()));
  }
}

export function downloadsPlugin(appDir: string): Plugin {
  return {
    name: "voidmix:downloads",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/downloads", async (req, res, next) => {
        const match = req.url
          ?.split("?")[0]
          ?.match(/^\/((?:(?:blocks|screens)\/)?[a-z0-9-]+)\.zip$/);
        if (!match) return next();
        try {
          const files = sourceBundles(appDir, await createScreenSourceCatalog(appDir)).get(
            match[1]!,
          );
          if (!files) return next();
          res.setHeader("Content-Type", "application/zip");
          res.end(await zip(files()));
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
