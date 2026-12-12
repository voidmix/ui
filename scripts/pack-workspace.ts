import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { workspaceArchive } from "../apps/docs/workspace-preview";
mkdirSync("dist/downloads", { recursive: true });
writeFileSync("dist/downloads/workspace.zip", await workspaceArchive(resolve("apps/docs")));
console.log("Created dist/downloads/workspace.zip");
