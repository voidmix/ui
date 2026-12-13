import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import * as symbols from "../src/symbols";
import * as icons from "../src/icons";

test("legacy animated names keep their aliases and distinct data exports", () => {
  const aliases = {
    Check: "Tick02Icon",
    Copy01: "Copy01Icon",
    Delete02: "Delete02Icon",
    Download01: "Download01Icon",
    Key01: "Key01Icon",
    Moon02: "Moon02Icon",
    Notification01: "Notification01Icon",
    PanelLeftClose: "PanelLeftCloseIcon",
    PanelLeftOpen: "PanelLeftOpenIcon",
    Refresh: "RefreshIcon",
    Search01: "Search01Icon",
    Send: "SendIcon",
    Settings02: "Settings02Icon",
    Shield01: "Shield01Icon",
    Sparkles: "SparklesIcon",
    Sun03: "Sun03Icon",
    Terminal: "TerminalIcon",
    Zap: "ZapIcon",
  } as const;
  const catalog = icons as Record<string, unknown>;
  for (const [name, alias] of Object.entries(aliases)) {
    expect(catalog[name]).toBeDefined();
    expect(catalog[name]).toBe(catalog[alias]);
  }
  for (const key of ["Search01", "Delete02", "Tick02"]) {
    expect(Array.isArray(catalog[key + "IconData"])).toBe(true);
  }
});
test("each symbol supports four distinct styles, decorative and named rendering and controlled motion", () => {
  expect(Object.keys(symbols)).toHaveLength(8);
  const shapes = new Set<string>();
  for (const [name, Icon] of Object.entries(symbols)) {
    const variants = (["outline", "filled", "solid", "duotone"] as const).map((variant) =>
      renderToStaticMarkup(<Icon variant={variant} />),
    );
    expect(new Set(variants).size).toBe(4);
    expect(variants[0]).toContain('aria-hidden="true"');
    shapes.add(variants[0]!);
    const named = renderToStaticMarkup(<Icon aria-label={name} animate />);
    expect(named).toContain('role="img"');
    expect(named).not.toContain("aria-hidden");
    expect(named).toContain("motion-safe:animate-pulse");
    expect(renderToStaticMarkup(<Icon animate={false} />)).not.toContain("animate-pulse");
    expect(renderToStaticMarkup(<Icon animate="hover" />)).toContain("motion-safe:hover:");
    expect(renderToStaticMarkup(<Icon animate="press" />)).toContain("motion-safe:active:");
  }
  expect(shapes.size).toBe(8);
});
