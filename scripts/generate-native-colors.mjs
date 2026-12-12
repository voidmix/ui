import { readFileSync, writeFileSync } from "node:fs";
import { formatHex, interpolate } from "culori";
import assert from "node:assert/strict";

const web = "packages/ui/src/styles/";
const native = "packages/ui-native/src/";
const read = (file) => readFileSync(file, "utf8");
const theme = read(web + "theme.css");
const palettes = read(web + "palettes.css");
const modes = ["light", "dark"];
const values = Object.fromEntries(
  modes.map((mode, i) => {
    const body = theme
      .split(i ? '.dark:not([data-theme="light"])' : '.light:not([data-theme="dark"])')[1]
      .split("}")[0];
    const colors = Object.fromEntries(
      [...body.matchAll(/--([\w-]+):\s*(#[\da-f]+);/gi)].map(([, name, color]) => [name, color]),
    );
    assert.ok(colors.primary && colors.background);
    return [mode, colors];
  }),
);
const overrides = {};
for (const [, palette, body] of palettes.matchAll(/\[data-palette="(\w+)"\]\s*\{([^}]*)\}/g)) {
  overrides[palette] = {};
  for (const [i, mode] of modes.entries()) {
    const local = { ...values[mode] };
    for (const [, key, light, dark] of body.matchAll(
      /--(palette-[\w-]+): light-dark\((#\w+), (#\w+)\);/g,
    ))
      local[key] = i ? dark : light;
    const output = {};
    for (const [, key, raw] of palettes
      .split(")[data-palette] {")[1]
      .matchAll(/--([\w-]+):\s*([^;]+);/g)) {
      assert.ok(key in local, key);
      const resolved = raw.replace(/var\(--([\w-]+)\)/g, (_, k) => {
        assert.ok(local[k], k);
        return local[k];
      });
      const mix = /^color-mix\(in oklab, (#\w+) (\d+)%, (#\w+)\)$/.exec(resolved);
      const color = mix
        ? formatHex(interpolate([mix[1], mix[3]], "oklab")(1 - Number(mix[2]) / 100))
        : resolved;
      assert.match(color, /^#[\da-f]{6}$/i);
      output[key] = local[key] = color;
    }
    assert.ok(output.primary);
    overrides[palette][mode] = output;
    values[palette + "-" + mode] = { ...values[mode], ...output };
  }
}
assert.ok(Object.keys(overrides).length);
const camel = (k) => k.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
function object(data, indent = "") {
  const entries = Object.entries(data).map(
    ([k, v]) =>
      indent +
      "  " +
      camel(k) +
      ": " +
      (typeof v === "string" ? JSON.stringify(v) : object(v, indent + "  ")) +
      ",",
  );
  return "{\n" + entries.join("\n") + "\n" + indent + "}";
}
function generate(file, fn) {
  const path = native + file;
  const before = read(path);
  const after = fn(before);
  if (before === after) return;
  if (!process.argv.includes("--write"))
    throw Error(path + " is stale. Run bun run tokens:generate");
  writeFileSync(path, after);
}
for (const file of ["theme", "palettes"]) {
  generate("styles/" + file + ".css", (source) => {
    const entries = Object.entries(values).filter(
      ([key]) => modes.includes(key) === (file === "theme"),
    );
    const blocks = entries.map(
      ([variant, colors]) =>
        "    @variant " +
        variant +
        " {\n" +
        Object.entries(colors)
          .map(([key, c]) => "      --color-" + key + ": " + c + ";")
          .join("\n") +
        "\n    }",
    );
    return (
      source.split("@layer theme {")[0] +
      "@layer theme {\n  :root {\n" +
      blocks.join("\n\n") +
      "\n  }\n}\n"
    );
  });
}
generate("tokens/colors.ts", (source) => {
  for (const mode of modes) {
    const marker = "export const VOIDMIX_" + mode.toUpperCase() + "_COLORS: VoidmixColors = ";
    assert.ok(source.includes(marker));
    source = source.replace(new RegExp(marker + "\\{[^}]*\\}"), marker + object(values[mode]));
  }
  return source.replace(
    /(const PALETTE_OVERRIDES:[^=]+ = )\{[\s\S]*?\n\};/,
    (_, prefix) => prefix + object(overrides) + ";",
  );
});
console.log("Verified native colors for " + Object.keys(values).join(", "));
