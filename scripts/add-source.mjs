// Included in source downloads. Only copy files enumerated in the bundle manifest.
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const [directory, flag, ...rest] = process.argv.slice(2);
if (!directory || directory.startsWith("-") || (flag && flag !== "--write") || rest.length) {
  throw new Error("Usage: node add-source.mjs <existing-src-directory> [--write]");
}
const target = resolve(directory);
if (!lstatSync(target).isDirectory()) throw new Error("Choose a real directory as the target.");
const { files, dependencies } = JSON.parse(
  readFileSync(join(import.meta.dirname, "source.json"), "utf8"),
);
const additions = new Map();
const conflicts = [];
for (const name of files) {
  if (!/^(blocks|screens|internal|ui)\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.tsx?$/.test(name)) {
    throw new Error("Unexpected source path " + name);
  }
  const parts = name.split("/");
  for (const root of [import.meta.dirname, target]) {
    let parent = root;
    for (const part of parts.slice(0, -1)) {
      parent = join(parent, part);
      const stat = lstatSync(parent, { throwIfNoEntry: false });
      if (stat && !stat.isDirectory()) throw new Error("Expected a directory at " + parent);
    }
  }
  const source = join(import.meta.dirname, name);
  if (!lstatSync(source).isFile()) throw new Error("Expected a regular file at " + source);
  const bytes = readFileSync(source);
  const output = join(target, name);
  const current = lstatSync(output, { throwIfNoEntry: false });
  if (!current) additions.set(output, bytes);
  else if (!current.isFile() || !bytes.equals(readFileSync(output))) conflicts.push(name);
}
if (conflicts.length) {
  console.error(
    "Local changes detected. No files written. Compare these files manually:",
    ...conflicts,
  );
  process.exitCode = 1;
} else {
  console.log(
    "Required packages:",
    ...Object.entries(dependencies).map(([pkg, version]) => pkg + "@" + version),
  );
  for (const [output, bytes] of additions) {
    console.log(flag ? "Adding" : "Would add", output);
    if (flag) {
      mkdirSync(dirname(output), { recursive: true });
      writeFileSync(output, bytes, { flag: "wx" });
    }
  }
  console.log(
    files.length - additions.size,
    "unchanged. " + (flag ? "Done." : "Preview only. Pass --write to copy."),
  );
}
