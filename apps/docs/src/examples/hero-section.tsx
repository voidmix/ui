import { useState, type CSSProperties } from "react";
import { HeroSection } from "@voidmix/ui/blocks/hero-section";
import { FeatureBento } from "@voidmix/ui/blocks/feature-bento";
import { Button } from "@voidmix/ui/components/button";

const palettes = [
  { name: "Orchard", colors: ["#fff9ea", "#f7dfab", "#fa945d", "#a63722", "#3c211b"] },
  { name: "Harbor", colors: ["#f0f8ff", "#c6e2fe", "#74b6ef", "#2448ac", "#14274d"] },
  { name: "Grove", colors: ["#f8faea", "#dfedbb", "#a4cc70", "#216039", "#142f23"] },
  { name: "Iris", colors: ["#fcf5ff", "#ead6fc", "#c792f0", "#78339e", "#36194e"] },
] as const;

function luminance(hex: string) {
  const linear = (offset: number) => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
}

export default function ProductPage() {
  const [index, setIndex] = useState(0);
  const [dark, setDark] = useState(false);
  const { name, colors } = palettes[index]!;
  const [paper, tint, accent, ink, deep] = colors;
  const tokens = {
    "--background": dark ? deep : paper,
    "--foreground": dark ? paper : deep,
    "--muted": dark ? ink : tint,
    "--muted-foreground": dark ? tint : ink,
    "--primary": dark ? accent : ink,
    "--primary-foreground": dark ? deep : paper,
    "--ring": dark ? tint : ink,
  };
  const foreground = luminance(tokens["--primary-foreground"]);
  const background = luminance(tokens["--primary"]);
  const contrast =
    (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  const css = Object.entries(tokens)
    .map(([key, value]) => "  " + key + ": " + value + ";")
    .join("\n");
  function download() {
    const link = document.createElement("a");
    link.href = "data:text/css;charset=utf-8," + encodeURIComponent(".palette {\n" + css + "\n}\n");
    link.download = name.toLowerCase() + (dark ? "-dark" : "-light") + ".css";
    link.click();
  }
  return (
    <div className="mx-auto grid max-w-[960px] grid-cols-1 gap-10">
      <HeroSection
        badge=""
        title="A color palette for your next app"
        description="Try a set of five colors, check the contrast in light and dark modes, then take the CSS with you."
        installCommand=""
        primaryLabel="Download CSS"
        secondaryLabel="Next palette"
        onPrimaryClick={download}
        onSecondaryClick={() => setIndex((index + 1) % palettes.length)}
        className="shadow-none"
        preview={
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4">
              <p role="status" className="text-sm font-medium">
                {name} · {dark ? "Dark" : "Light"}
              </p>
              <Button variant="secondary" onClick={() => setDark(!dark)}>
                Switch to {dark ? "light" : "dark"}
              </Button>
            </div>
            <ul
              aria-label="Palette colors"
              className={
                dark
                  ? "flex flex-row-reverse border-t border-border"
                  : "flex border-t border-border"
              }
            >
              {colors.map((color, i) => (
                <li
                  key={color}
                  style={{ backgroundColor: color, color: i < 3 ? deep : paper }}
                  className="flex h-36 min-w-0 flex-1 flex-col items-center justify-between py-4 motion-safe:transition-colors @min-[540px]/hero:h-48 @min-[540px]/hero:py-6"
                >
                  <span
                    aria-hidden="true"
                    className="font-serif text-3xl tracking-tight @min-[540px]/hero:text-6xl"
                  >
                    Aa
                  </span>
                  <code className="text-[11px] uppercase @max-[440px]/hero:[writing-mode:vertical-rl]">
                    {color}
                  </code>
                </li>
              ))}
            </ul>
          </div>
        }
      />
      <FeatureBento
        eyebrow=""
        title="See the colors in use"
        subtitle=""
        items={[
          {
            id: "sample",
            eyebrow: "",
            span: "wide",
            title: "Live preview",
            description: "The preview uses the same variables as your download.",
            visual: (
              <div
                style={tokens as CSSProperties}
                className="mt-5 rounded-lg bg-background p-5 text-foreground"
              >
                <p className="font-serif text-3xl tracking-tight">{name}</p>
                <p className="mt-1 mb-5 text-sm text-muted-foreground">
                  Button contrast {contrast.toFixed(2)}∶1
                </p>
                <Button onClick={download}>Download {name} CSS</Button>
              </div>
            ),
          },
          {
            id: "css",
            eyebrow: "",
            title: "CSS variables",
            description: "Add the .palette class to the container you want to theme.",
            visual: <pre className="mt-4 overflow-x-auto font-mono text-xs leading-5">{css}</pre>,
          },
        ]}
      />
    </div>
  );
}
