import { test, expect } from "bun:test";
import { THEME_PRESETS, designTokens, brandScale } from "../../../apps/docs/src/docs/custom-theme";
test("theme modes preserve primary colors and export dimensions", () => {
  for (const { config } of THEME_PRESETS) {
    const json = designTokens(config, "light");
    expect(json.primary.$value.hex.toLowerCase()).toBe(config.primaryLight.toLowerCase());
    expect(json["spacing-control-md"].$value.unit).toBe("px");
    expect(designTokens(config, "dark").primary.$value.hex.toLowerCase()).toBe(
      config.primaryDark.toLowerCase(),
    );
    expect(Object.keys(brandScale(config.primaryLight))).toHaveLength(11);
  }
});
