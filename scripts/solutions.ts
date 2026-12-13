import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

export type Solution = {
  name: string;
  title: string;
  tags: string[];
  routes: string[];
  requires?: string[];
  extra?: string[];
  packages?: string[];
  screen?: string;
  block?: string;
};
export const catalog: Record<string, Solution> = {
  auth: {
    name: "Auth",
    title: "Sign in",
    tags: ["登录", "signup", "OTP"],
    routes: ["login", "verify", "workspace"],
  },
  members: {
    name: "Members",
    title: "Members",
    tags: ["成员", "invite", "roles"],
    routes: ["team", "audit"],
  },
  settings: {
    name: "Settings",
    title: "Settings",
    tags: ["设置", "profile", "preferences"],
    routes: ["profile", "workspace", "notifications"],
    block: "settings-account",
    packages: ["@tanstack/react-form", "zod"],
  },
  "data-workspace": {
    name: "DataWorkspace",
    title: "Directory",
    tags: ["数据", "filters", "table"],
    routes: ["directory"],
    screen: "team-directory",
    extra: ["directory.ts"],
    packages: ["@tanstack/react-table", "@tanstack/react-virtual"],
  },
  files: {
    name: "Files",
    title: "Files",
    tags: ["文件", "upload"],
    routes: ["library", "archive", "detail/:id", "upload"],
  },
  chat: {
    name: "Chat",
    title: "Conversations",
    tags: ["聊天", "artifact", "AI"],
    routes: [":id", ":id/artifact/:message"],
    requires: ["files"],
    packages: ["react-markdown"],
  },
  projects: {
    name: "Projects",
    title: "Projects",
    tags: ["项目", "tasks", "board"],
    routes: ["board", "task/:id", "timeline"],
    requires: ["files"],
    screen: "projects",
    packages: ["@tanstack/react-form", "zod"],
  },
  billing: {
    name: "Billing",
    title: "Billing",
    tags: ["账单", "usage", "invoices"],
    routes: ["plan", "usage", "invoices"],
  },
  "agent-ops": {
    name: "AgentOps",
    title: "Agent Console",
    tags: ["智能体", "runs", "failures", "ops"],
    routes: [
      "overview",
      "runs",
      "failures",
      "approvals",
      "tools",
      "memory",
      "providers",
      "routing",
      "evals",
      "costs",
      "flags",
    ],
    requires: ["approvals"],
    extra: ["operations.ts", "operations.test.ts"],
  },
  approvals: {
    name: "Approvals",
    title: "Approvals",
    tags: ["审批", "review", "decision"],
    routes: ["inbox", "review/:id", "history"],
    extra: ["decisions.ts", "approvals.test.ts"],
  },
};
export const auxiliary: Record<string, Solution> = {
  inbox: {
    name: "Inbox",
    title: "Run task",
    tags: ["agent"],
    routes: ["inbox"],
    screen: "agent-inbox",
    extra: ["reviewer.ts"],
  },
  developer: {
    name: "Developer",
    title: "Developer",
    tags: ["webhooks"],
    routes: ["editor", "keys", "webhooks"],
    screen: "developer",
    block: "settings-keys",
    packages: [
      "@codemirror/lang-javascript",
      "@uiw/react-codemirror",
      "@tiptap/react",
      "@tiptap/starter-kit",
      "react-markdown",
    ],
  },
};
export const hash = (body: string) => createHash("sha256").update(body).digest("hex");
export function solutions(root: string, version: string, includeAuxiliary = false) {
  const pkg = JSON.parse(readFileSync(join(root, "examples/workspace/package.json"), "utf8"));
  return new Map(
    Object.entries(includeAuxiliary ? { ...catalog, ...auxiliary } : catalog).map(
      ([slug, spec]) => {
        const id = "solution/" + slug;
        return [
          id,
          () => {
            const files = ["service.ts", "core.tsx", slug + ".tsx", ...(spec.extra ?? [])].map(
              (file) => ({
                path: "features/" + file,
                content: readFileSync(join(root, "examples/solutions", file), "utf8"),
              }),
            );
            if (spec.block)
              files.push({
                path: "blocks/" + spec.block + ".tsx",
                content: readFileSync(
                  join(root, "examples/workspace/src/blocks", spec.block + ".tsx"),
                  "utf8",
                ),
              });
            if (spec.screen)
              files.push({
                path: "screens/" + spec.screen + ".tsx",
                content: readFileSync(
                  join(root, "examples/workspace/src/screens", spec.screen + ".tsx"),
                  "utf8",
                ),
              });
            const dependencies: Record<string, string> = { "@voidmix/ui": version };
            for (const name of spec.packages ?? []) {
              if (!pkg.dependencies[name]) throw Error("Missing version " + name);
              dependencies[name] = pkg.dependencies[name];
            }
            const requires = (spec.requires ?? []).map((name) => "solution/" + name);
            const paths = files.map((f) => f.path);
            const digests = Object.fromEntries(files.map((f) => [f.path, hash(f.content)]));
            const meta = {
              id,
              schemaVersion: 1,
              kind: "solution",
              title: spec.title,
              tags: spec.tags,
              routes: spec.routes,
              requires,
              dependencies,
              files: paths,
              digests,
              revision: hash(JSON.stringify([digests, dependencies, requires])).slice(0, 16),
              entry: "features/" + slug + ".tsx",
            };
            return [
              ...files,
              { path: "source.json", content: JSON.stringify(meta, null, 2) + "\n" },
            ];
          },
        ] as const;
      },
    ),
  );
}
