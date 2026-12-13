import { readFileSync } from "node:fs";
import { join } from "node:path";
import { solutions, hash, catalog, auxiliary } from "./solutions.ts";
export const templates: Record<string, { title: string; modules: string[] }> = {
  admin: { title: "Orbit Admin", modules: ["members", "data-workspace", "auth", "settings"] },
  saas: { title: "Orbit Studio", modules: ["auth", "members", "settings", "billing"] },
  chat: { title: "Orbit Chat", modules: ["chat", "files"] },
  "agent-console": {
    title: "Agent Console",
    modules: ["agent-ops", "inbox", "approvals", "billing"],
  },
  projects: { title: "Orbit Projects", modules: ["projects", "files"] },
  developer: { title: "Developer Console", modules: ["developer", "settings"] },
};
export const presets = [...Object.keys(templates), "agent"];
const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
export function starterFiles(root: string, preset: string) {
  const slug = preset === "agent" ? "agent-console" : preset;
  const template =
    preset === "agent"
      ? { ...templates[slug], modules: ["inbox", "agent-ops", "approvals", "billing"] }
      : templates[slug];
  if (!template) throw Error("Unknown template " + preset);
  const read = (path: string) => readFileSync(join(root, path), "utf8");
  const version = JSON.parse(read("packages/ui/package.json")).version;
  const sources = solutions(root, version, true);
  const files = new Map<string, string>();
  const pkg = JSON.parse(read("examples/workspace/package.json"));
  const deps: Record<string, string> = {};
  for (const name of ["@fontsource-variable/geist", "@voidmix/ui", "react", "react-dom"])
    deps[name] = pkg.dependencies[name];
  const items: Record<string, unknown> = {};
  const visited = new Set<string>();
  function add(id: string) {
    if (visited.has(id)) return;
    const entries = sources.get(id)?.();
    if (!entries) throw Error("Unknown source " + id);
    const meta = JSON.parse(entries.find((f) => f.path === "source.json")!.content);
    visited.add(id);
    for (const dep of meta.requires) add(dep);
    const base: Record<string, string> = {};
    for (const f of entries) {
      if (f.path === "source.json") continue;
      const target = "src/" + f.path;
      if (files.has(target) && files.get(target) !== f.content)
        throw Error("Conflicting source " + f.path);
      files.set(target, f.content);
      base[f.path] = f.content;
    }
    for (const [name, ver] of Object.entries<string>(meta.dependencies))
      if (name !== "@voidmix/ui") deps[name] = ver;
    if (catalog[id.slice(9)])
      items[id] = {
        version: hash(json([meta.digests, meta.dependencies])).slice(0, 16),
        base,
        files: meta.digests,
        dependencies: meta.dependencies,
      };
  }
  template.modules.forEach((name) => add("solution/" + name));
  const routes = template.modules.map((name) => {
    const spec = catalog[name] ?? auxiliary[name]!;
    return `{id:${JSON.stringify(name)},label:${JSON.stringify(spec.title)},Component:lazy(()=>import("./features/${name}").then(m=>({default:m.${spec.name}})))}`;
  });
  files.set(
    "src/routes.ts",
    `import {lazy,type ComponentType} from "react"
import type {Route} from "./features/core"
export const title=${JSON.stringify(template.title)}
export const scope=${JSON.stringify("orbit." + slug)}
export const routes:{id:string;label:string;Component:ComponentType<Route&{onReady?:()=>void}>}[]=[
${routes.join(",\n")}
]
`,
  );
  files.set("src/main.tsx", read("examples/solutions/app.tsx"));
  for (const path of ["tsconfig.json", "vite.config.ts", "src/styles.css", "index.html"])
    files.set(path, read("examples/workspace/" + path).replace("Orbit workspace", template.title));
  files.set("voidmix.json", json({ version: 1, source: "src" }));
  files.set("voidmix.lock.json", json({ version: 1, items }));
  files.set("package.json", json({ ...pkg, name: "voidmix-" + slug, dependencies: deps }));
  files.set(
    "README.md",
    `# ${template.title}

Keep voidmix-ui.tgz beside package.json. Run npm install, npm run dev and npm run build.
Open src/routes.ts to change navigation. The editable features are ${template.modules.join(", ")}.
Demo records stay in this browser. Use fictional information only.
Replace feature callbacks or the Service adapter in src/features/service.ts with authenticated API calls. Enforce permissions, revisions and idempotency on your server.
`,
  );
  return files;
}
