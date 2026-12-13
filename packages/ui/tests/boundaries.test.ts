import { expect, test } from "bun:test";
import { dirname, join, normalize } from "node:path";

// Scan runtime edges so a type-only reference cannot pull a feature into a consumer bundle.
test("shared UI stays independent of agent workflows, blocks and optional integrations", async () => {
  const root = join(import.meta.dir, "../src");
  const parsers = {
    tsx: new Bun.Transpiler({ loader: "tsx" }),
    ts: new Bun.Transpiler({ loader: "ts" }),
  };
  const violations: string[] = [];
  for (const file of new Bun.Glob("**/*.{ts,tsx}").scanSync(root)) {
    const layer = file.split("/")[0];
    const parser = parsers[file.endsWith(".tsx") ? "tsx" : "ts"];
    const { imports } = parser.scan(await Bun.file(join(root, file)).text());
    for (const { path } of imports) {
      if (layer !== "integrations" && path.startsWith("@tanstack/"))
        violations.push(file + " -> " + path);
      const target = path.startsWith(".")
        ? normalize(join(dirname(file), path))
        : path.replace(/^@voidmix\/ui\//, "");
      const dependency = target.split("/")[0];
      if (
        ["hooks", "lib", "internal", "ui", "components", "i18n"].includes(layer) &&
        ["blocks", "agent", "integrations"].includes(dependency)
      )
        violations.push(file + " -> " + path);
    }
  }
  expect(violations).toEqual([]);
});
