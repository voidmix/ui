import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  formatApprovalRemaining,
  formatBadgeCount,
  formatElapsedSeconds,
  resolveEffectiveMode,
} from "../../packages/ui-native/src/lib/format";
import { cn } from "../../packages/ui-native/src/lib/utils";
import {
  AGENT_RISK_TOKENS,
  AGENT_RUN_STATUS_TOKENS,
  VOIDMIX_DARK_COLORS,
  VOIDMIX_DENSITY,
  VOIDMIX_INTERACTION,
  VOIDMIX_LIGHT_COLORS,
  VOIDMIX_MOTION,
  VOIDMIX_RADIUS,
  resolveColors,
  resolveElevation,
  resolveUiTheme,
  resolveUniwindThemeName,
} from "../../packages/ui-native/src/tokens";

const root = resolve(import.meta.dir, "../..");
const nativePkgDir = join(root, "packages/ui-native");

describe("@voidmix/ui-native tokens", () => {
  it("resolves default light and dark themes with complete surfaces, tones, and elevation", () => {
    const light = resolveUiTheme({ mode: "light" });
    const dark = resolveUiTheme({ mode: "dark" });

    expect(light.dark).toBe(false);
    expect(light.uniwindTheme).toBe("light");
    expect(light.colors).toEqual(VOIDMIX_LIGHT_COLORS);
    expect(light.surfaces.canvas).toBe("#ffffff");
    expect(light.tones.destructive.solid).toBe("#c81e1e");
    expect(light.tones.destructive.soft).toBe("#fee2e2");

    expect(dark.dark).toBe(true);
    expect(dark.uniwindTheme).toBe("dark");
    expect(dark.colors).toEqual(VOIDMIX_DARK_COLORS);
    expect(dark.surfaces.canvas).toBe("#141416");
    expect(dark.surfaces.card).toBe("#1d1d21");
    expect(dark.surfaces.overlay).toBe("#26262c");
    expect(dark.elevation.float.borderColor).toBe(VOIDMIX_DARK_COLORS.input);
  });

  it("resolves Lagoon and Iris palettes in both light and dark modes", () => {
    const lagoonLight = resolveUiTheme({ mode: "light", palette: "lagoon" });
    const lagoonDark = resolveUiTheme({ mode: "dark", palette: "lagoon" });
    const irisLight = resolveUiTheme({ mode: "light", palette: "iris" });
    const irisDark = resolveUiTheme({ mode: "dark", palette: "iris" });

    expect(lagoonLight.uniwindTheme).toBe("lagoon-light");
    expect(lagoonLight.colors.primary).toBe("#09685f");
    expect(lagoonDark.uniwindTheme).toBe("lagoon-dark");
    expect(lagoonDark.colors.primary).toBe("#89ddcf");

    expect(irisLight.uniwindTheme).toBe("iris-light");
    expect(irisLight.colors.primary).toBe("#6945a7");
    expect(irisDark.uniwindTheme).toBe("iris-dark");
    expect(irisDark.colors.primary).toBe("#d6b6fa");

    expect(resolveUniwindThemeName("light", "default")).toBe("light");
    expect(resolveUniwindThemeName("dark", "iris")).toBe("iris-dark");
  });

  it("encodes Voidmix geometry, touch vs compact density, interaction, motion, and agent recipes", () => {
    expect(VOIDMIX_RADIUS.badge).toBeLessThan(VOIDMIX_RADIUS.control);
    expect(VOIDMIX_RADIUS.control).toBeLessThan(VOIDMIX_RADIUS.panel);
    expect(VOIDMIX_RADIUS.panel).toBeLessThan(VOIDMIX_RADIUS.sheet);

    expect(VOIDMIX_DENSITY.touch.controlHeight.md).toBeGreaterThan(
      VOIDMIX_DENSITY.compact.controlHeight.md,
    );
    expect(VOIDMIX_INTERACTION.pressScale.control).toBeLessThan(1);
    expect(VOIDMIX_MOTION.easing.out).toEqual([0.22, 1, 0.36, 1]);
    expect(AGENT_RISK_TOKENS.high.tone).toBe("danger");
    expect(AGENT_RISK_TOKENS.high.haptic).toBe("destructive");
    expect(AGENT_RUN_STATUS_TOKENS.running.live).toBe(true);
    expect(AGENT_RUN_STATUS_TOKENS.succeeded.live).toBe(false);

    const cardElevation = resolveElevation(resolveColors("light"), "light").card;
    expect(cardElevation.borderWidth).toBe(1);
    expect(cardElevation.borderColor).toBe(VOIDMIX_LIGHT_COLORS.border);
  });

  it("merges Tailwind classes cleanly via cn()", () => {
    expect(cn("px-2 py-1 bg-card", "px-4 bg-muted")).toBe("py-1 px-4 bg-muted");
  });

  it("formats badge counts, approval countdowns, and system theme resolution", () => {
    expect(formatBadgeCount(7)).toBe("7");
    expect(formatBadgeCount(120, 99)).toBe("99+");
    expect(formatBadgeCount(-120, 99)).toBe("-99+");

    expect(formatApprovalRemaining(0)).toBe("0s");
    expect(formatApprovalRemaining(8.2)).toBe("9s");
    expect(formatApprovalRemaining(65)).toBe("1m 05s");

    expect(formatElapsedSeconds(12)).toBe("12s");
    expect(formatElapsedSeconds(75)).toBe("1m 15s");
    expect(formatElapsedSeconds(3665)).toBe("1h 01m");

    expect(resolveEffectiveMode("system", "dark")).toBe("dark");
    expect(resolveEffectiveMode("system", "light")).toBe("light");
    expect(resolveEffectiveMode("system", null)).toBe("light");
    expect(resolveEffectiveMode("dark", "light")).toBe("dark");
    expect(resolveEffectiveMode("light", "dark")).toBe("light");
  });

  it("keeps palettes.css variants in exact sync with resolveColors()", () => {
    const css = readFileSync(join(nativePkgDir, "src/styles/palettes.css"), "utf8");
    const variants: Array<["lagoon" | "iris", "light" | "dark"]> = [
      ["lagoon", "light"],
      ["lagoon", "dark"],
      ["iris", "light"],
      ["iris", "dark"],
    ];
    for (const [palette, mode] of variants) {
      const variantName = `${palette}-${mode}`;
      const start = css.indexOf(`@variant ${variantName}`);
      expect(start).toBeGreaterThan(-1);
      const open = css.indexOf("{", start);
      const close = css.indexOf("}", open);
      const block = css.slice(open + 1, close);
      const resolved = resolveColors(mode, palette);
      for (const [key, expectedHex] of Object.entries(resolved)) {
        const kebab = key.replace(/([A-Z0-9])/g, "-$1").toLowerCase();
        expect(block).toContain(`--color-${kebab}: ${expectedHex};`);
      }
    }
  });
});

describe("@voidmix/ui-native package manifest", () => {
  it("exports valid entrypoints and Uniwind stylesheets", () => {
    const manifest = JSON.parse(readFileSync(join(nativePkgDir, "package.json"), "utf8"));
    expect(manifest.name).toBe("@voidmix/ui-native");
    expect(manifest.peerDependencies.uniwind).toBeDefined();
    expect(manifest.peerDependencies["react-native"]).toBeDefined();
    expect(manifest.exports["./styles.css"]).toBe("./src/styles/index.css");
    expect(manifest.exports["./theme.css"]).toBe("./src/styles/theme.css");
    expect(manifest.exports["./palettes.css"]).toBe("./src/styles/palettes.css");

    for (const target of Object.values(manifest.exports)) {
      if (typeof target !== "string" || target.includes("*")) continue;
      expect(existsSync(join(nativePkgDir, target))).toBe(true);
    }

    const indexSource = readFileSync(join(nativePkgDir, "src/index.ts"), "utf8");
    const components = readdirSync(join(nativePkgDir, "src/components"))
      .filter((file) => file.endsWith(".tsx"))
      .map((file) => file.slice(0, -4));
    expect(components.length).toBeGreaterThanOrEqual(21);
    for (const slug of components) {
      expect(indexSource).toContain(`./components/${slug}`);
      expect(existsSync(join(root, "apps/docs/content/native/components", `${slug}.mdx`))).toBe(
        true,
      );
    }
  });
});
