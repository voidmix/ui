// @ts-expect-error internal react-native-web module patched for CSS cascade layer ordering
import originalCreateOrderedCSSStyleSheet from "react-native-web/dist/exports/StyleSheet/dom/createOrderedCSSStyleSheet.js";

type OrderedSheet = {
  getTextContent: () => string;
  insert: (cssText: string, groupValue: number) => void;
};

/**
 * Places react-native-web's default reset rules (groupValue <= 1) into `@layer rnw`
 * so Tailwind CSS v4 `@layer utilities` classes override RNW defaults, while explicit
 * inline RN `style` props (groupValue > 1) remain unlayered and win over utilities.
 */
export default function createLayeredOrderedCSSStyleSheet(
  sheet: CSSStyleSheet | null,
): OrderedSheet {
  let layerRule: CSSRule | null = null;
  let fakeSheet: CSSStyleSheet | null = null;

  if (sheet !== null) {
    if (
      typeof CSSLayerBlockRule !== "undefined" &&
      sheet.cssRules[0] instanceof CSSLayerBlockRule
    ) {
      layerRule = sheet.cssRules[0];
    } else {
      const layerIndex = sheet.insertRule("@layer rnw {}", 0);
      layerRule = sheet.cssRules[layerIndex];
    }
    fakeSheet = {
      insertRule: (text: string, index?: number) =>
        sheet.insertRule(text, index === undefined ? 1 : index + 1),
      get cssRules() {
        return Array.from(sheet.cssRules).slice(1);
      },
    } as unknown as CSSStyleSheet;
  }

  const layered: OrderedSheet = originalCreateOrderedCSSStyleSheet(layerRule);
  const unlayered: OrderedSheet = originalCreateOrderedCSSStyleSheet(fakeSheet);

  return {
    getTextContent: () =>
      `@layer rnw { ${layered.getTextContent()} }\n${unlayered.getTextContent()}`,
    insert: (cssText: string, groupValue: number) => {
      if (groupValue <= 1) {
        layered.insert(cssText, groupValue);
        return;
      }
      unlayered.insert(cssText, groupValue);
    },
  };
}
