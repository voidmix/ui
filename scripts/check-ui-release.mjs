import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function checkRelease({ ref, sha, tag, run }) {
  if (ref !== "refs/heads/canary" && ref !== "refs/tags/" + tag)
    throw Error("Expected canary or the exact UI package tag");
  if (!/^@voidmix\/ui@\d+\.\d+\.\d+$/.test(tag)) throw Error("Expected a stable UI version");
  run("merge-base", "--is-ancestor", sha, "refs/remotes/origin/canary");
  const existing = run("tag", "--list", tag).trim();
  if (existing && run("rev-parse", "refs/tags/" + tag + "^{commit}").trim() !== sha)
    throw Error("Existing UI tag points to another commit");
}

export function notes(text, version) {
  const section = text.split(/^## /m).find((part) => part.startsWith(version + "\n"));
  return section?.slice(version.length).trim() ?? "";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { name, version } = JSON.parse(readFileSync("packages/ui/package.json", "utf8"));
  checkRelease({
    ref: process.env.GITHUB_REF,
    sha: process.env.GITHUB_SHA,
    tag: name + "@" + version,
    run: (...args) => execFileSync("git", args, { encoding: "utf8" }),
  });
  console.log(notes(readFileSync("packages/ui/CHANGELOG.md", "utf8"), version));
}
