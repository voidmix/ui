import assert from "node:assert/strict";
import {
  buildCustomThemeCssSnippet,
  buildCustomThemePreviewStyle,
  buildCustomThemeRegistryItem,
  contrastRatio,
  deriveThemeModeTokens,
  THEME_PRESETS,
  type CustomThemeInput,
} from "../../apps/docs/src/docs/custom-theme";
import { parseCssThemeImport } from "../../apps/docs/src/docs/create-studio-utils";

const custom: CustomThemeInput = {
  ...THEME_PRESETS[0].config,
  name: "Demo */ theme",
  density: "comfortable",
  radiusRem: 0.81,
  buttonRadius: 1.25,
  fieldRadius: 0,
  cardRadius: 1,
  letterSpacing: 0.016,
  serifFont: "newsreader",
  primaryLight: "#777777",
  overrides: {
    light: { secondary: "#141416", success: "#eeeeee" },
    dark: { secondary: "#eeeeee", "secondary-foreground": "#121212", info: "#fffaaa" },
  },
};

for (const input of [...THEME_PRESETS.map((p) => p.config), custom]) {
  const css = buildCustomThemeCssSnippet(input);
  assert.ok(!css.includes("Demo */ theme"));
  const registry = buildCustomThemeRegistryItem("test", input).cssVars;
  const imported = parseCssThemeImport(css, THEME_PRESETS[1].config);
  assert.ok(imported.ok);
  for (const mode of ["light", "dark"] as const) {
    const preview = buildCustomThemePreviewStyle(input, mode);
    const restored = buildCustomThemePreviewStyle(imported.next, mode);
    const values: Record<string, string> = { ...registry.theme, ...registry[mode] };
    for (const [key, value] of Object.entries(preview)) {
      if (!key.startsWith("--")) continue;
      const token = key.slice(2);
      assert.equal(values[token], value, "Registry " + key);
      assert.ok(css.includes(key + ": " + value + ";"), "CSS " + key);
      assert.equal(restored[key], value, input.name + " " + mode + " " + key);
    }
    assert.ok(contrastRatio(preview["--primary"], preview["--primary-foreground"]) >= 4.5);
  }
}

for (const format of ["oklch", "hsl"] as const) {
  const css = buildCustomThemeCssSnippet(custom, format);
  assert.ok(css.includes("--success-soft: " + format + "("));
  assert.ok(css.includes("--radius-control: 0.648rem;"));
}
assert.equal(deriveThemeModeTokens(custom, "dark")["secondary-foreground"], "#121212");
console.log(
  "Theme preview, registry, CSS export and import agree for all presets and custom overrides.",
);
