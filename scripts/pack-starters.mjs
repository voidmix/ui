import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, relative } from "node:path";
import { createZipBlob } from "../apps/docs/src/docs/mini-zip.ts";
import { templates } from "./starter-files.ts";

// Use the trusted local docs build and run from the same checkout that generated it.
const downloads = resolve(process.argv[2] ?? "apps/docs/.output/public/downloads");
const out = resolve(process.argv[3] ?? "dist/examples");
const stage = mkdtempSync(join(tmpdir(), "voidmix-examples-"));
const desk = join(stage, "review-desk");
function entries(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((file) => file.isFile())
    .map((file) => {
      const path = join(file.parentPath, file.name);
      return { path: relative(dir, path), content: readFileSync(path) };
    });
}
async function archive(name, dir) {
  writeFileSync(
    join(out, name + ".zip"),
    new Uint8Array(await createZipBlob(entries(dir)).arrayBuffer()),
  );
}
try {
  mkdirSync(out, { recursive: true });
  mkdirSync(join(desk, "src"), { recursive: true });
  for (const name of [
    "index.html",
    "package.json",
    "tsconfig.json",
    "vite.config.ts",
    "src/main.tsx",
    "src/styles.css",
  ]) {
    copyFileSync(join("examples/review-desk", name), join(desk, name));
  }
  for (const args of [["init"], ["add", "solution/approvals"]]) {
    execFileSync("bun", ["scripts/voidmix.ts", ...args, "--cwd", desk, "--write"]);
  }
  writeFileSync(
    join(desk, "README.md"),
    "# Travel desk preview\n\nRun `bun install` and `bun run dev` in this folder. The approval sources and UI package are included.\n\n## Try it\n\n" +
      readFileSync("examples/review-desk/README.md", "utf8").split("## Try it")[1].trimStart(),
  );
  for (const name of [...Object.keys(templates), "marketing"]) {
    const file = name === "marketing" ? "product-page.zip" : "templates/" + name + ".zip";
    execFileSync("unzip", ["-q", join(downloads, file), "-d", join(stage, name)]);
  }
  const ui = readFileSync(join(stage, "chat", "voidmix-ui.tgz"));
  for (const name of ["marketing", "review-desk"]) {
    const app = join(stage, name);
    writeFileSync(join(app, "voidmix-ui.tgz"), ui);
    const pkg = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
    pkg.dependencies["@voidmix/ui"] = "file:./voidmix-ui.tgz";
    writeFileSync(join(app, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
  }
  for (const name of Object.keys(templates)) {
    if (!readFileSync(join(stage, name, "voidmix-ui.tgz")).equals(ui))
      throw Error("Different UI versions in " + name);
  }
  copyFileSync("examples/README.md", join(stage, "README.md"));
  await archive("review-desk", desk);
  await archive("voidmix-examples", stage);
  console.log("Wrote review-desk.zip and voidmix-examples.zip to", out);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
