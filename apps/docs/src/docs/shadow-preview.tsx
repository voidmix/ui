import { useTheme } from "@fumadocs/base-ui/provider/base";
import { OverlayContainer } from "@voidmix/ui/ui/overlay-container";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { getShadowBaseCss, getShadowEntryStyleUrl } from "virtual:voidmix-shadow-styles";
import type { Entry } from "./entries";
import { usePalette, type Palette } from "./palette-provider";

let sharedBaseSheet: CSSStyleSheet | undefined;
const entryCssCache = new Map<string, string>();
const entrySheetCache = new Map<string, CSSStyleSheet>();
const inflightCss = new Map<string, Promise<string>>();

function getBaseSheet(): CSSStyleSheet {
  if (!sharedBaseSheet) {
    sharedBaseSheet = new CSSStyleSheet();
    sharedBaseSheet.replaceSync(getShadowBaseCss());
  }
  return sharedBaseSheet;
}

function getEntrySheet(id: string, css: string): CSSStyleSheet {
  let sheet = entrySheetCache.get(id);
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    entrySheetCache.set(id, sheet);
  }
  return sheet;
}

function applyAdoptedSheets(root: ShadowRoot, id: string, entryCss: string) {
  const sheets = [getBaseSheet()];
  if (entryCss) sheets.push(getEntrySheet(id, entryCss));
  root.adoptedStyleSheets = sheets;
}

function loadEntryStyles(id: string, url: string): Promise<string> {
  const cached = entryCssCache.get(id);
  if (cached !== undefined) return Promise.resolve(cached);
  const existing = inflightCss.get(id);
  if (existing) return existing;
  const promise = fetch(url)
    .then(async (response) => {
      if (!response.ok) throw new Error(`Failed to load preview stylesheet (${response.status})`);
      const css = await response.text();
      entryCssCache.set(id, css);
      return css;
    })
    .finally(() => {
      inflightCss.delete(id);
    });
  inflightCss.set(id, promise);
  return promise;
}

export type ShadowPreviewProps = {
  entry: Pick<Entry, "id" | "section" | "slug">;
  children: ReactNode;
  fallback: ReactNode;
  appearance?: "light" | "dark";
  palette?: Palette;
};

export default function ShadowPreview({
  entry,
  children,
  fallback,
  appearance,
  palette: previewPalette,
}: ShadowPreviewProps) {
  const [shadow, setShadow] = useState<ShadowRoot | null>(null);
  const shadowRef = useRef<ShadowRoot | null>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const { palette } = usePalette();
  const styleUrl = getShadowEntryStyleUrl(entry.id);
  const cachedCss = styleUrl ? entryCssCache.get(entry.id) : "";
  const [loaded, setLoaded] = useState<{ id: string; css: string } | null>(null);
  const [loadError, setLoadError] = useState<{ id: string; error: Error } | null>(null);
  const entryCss = cachedCss ?? (loaded?.id === entry.id ? loaded.css : undefined);
  const stylesReady = entryCss !== undefined;

  useEffect(() => {
    if (!styleUrl || entryCssCache.has(entry.id)) return;
    let active = true;
    loadEntryStyles(entry.id, styleUrl)
      .then((css) => {
        if (!active) return;
        if (shadowRef.current) applyAdoptedSheets(shadowRef.current, entry.id, css);
        setLoaded({ id: entry.id, css });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError({
          id: entry.id,
          error: error instanceof Error ? error : new Error(String(error)),
        });
      });
    return () => {
      active = false;
    };
  }, [entry.id, styleUrl]);

  if (loadError?.id === entry.id) throw loadError.error;

  const attach = useCallback(
    (host: HTMLDivElement | null) => {
      if (!host) {
        shadowRef.current = null;
        return;
      }
      const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
      shadowRef.current = root;
      const cached = styleUrl ? entryCssCache.get(entry.id) : "";
      if (cached !== undefined) applyAdoptedSheets(root, entry.id, cached);
      setShadow(root);
    },
    [entry.id, styleUrl],
  );

  useLayoutEffect(() => {
    if (!shadow || entryCss === undefined) return;
    applyAdoptedSheets(shadow, entry.id, entryCss);
  }, [entry.id, entryCss, shadow]);

  const theme =
    appearance ??
    (resolvedTheme === "dark" || resolvedTheme === "light"
      ? resolvedTheme
      : typeof document !== "undefined" && document.documentElement.classList.contains("dark")
        ? "dark"
        : "light");

  return (
    <div ref={attach} data-shadow-preview="" className="w-full min-w-0">
      {shadow && stylesReady
        ? createPortal(
            <div
              data-theme={theme}
              data-palette={previewPalette ?? palette}
              className="text-foreground"
            >
              <OverlayContainer.Provider value={overlay}>{children}</OverlayContainer.Provider>
              <div ref={overlay} />
            </div>,
            shadow,
          )
        : fallback}
    </div>
  );
}
