import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowTurnBackwardIcon from "@hugeicons/core-free-icons/ArrowTurnBackwardIcon";
import ArrowTurnForwardIcon from "@hugeicons/core-free-icons/ArrowTurnForwardIcon";
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import ContrastIcon from "@hugeicons/core-free-icons/ContrastIcon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import FileImportIcon from "@hugeicons/core-free-icons/FileImportIcon";
import Link01Icon from "@hugeicons/core-free-icons/Link01Icon";
import Moon02Icon from "@hugeicons/core-free-icons/Moon02Icon";
import PaintBoardIcon from "@hugeicons/core-free-icons/PaintBoardIcon";
import RefreshIcon from "@hugeicons/core-free-icons/RefreshIcon";
import ShuffleIcon from "@hugeicons/core-free-icons/ShuffleIcon";
import SlidersHorizontalIcon from "@hugeicons/core-free-icons/SlidersHorizontalIcon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import Sun01Icon from "@hugeicons/core-free-icons/Sun01Icon";
import TextFontIcon from "@hugeicons/core-free-icons/TextFontIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { Button } from "@voidmix/ui/components/button";
import { Popover } from "@voidmix/ui/components/popover";
import { focus } from "@voidmix/ui/ui/control-styles";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CreateStudioCanvas, type StudioCanvasView } from "./create-studio-canvas";
import {
  ColorsInspectorTab,
  OtherInspectorTab,
  TypographyInspectorTab,
} from "./create-studio-controls";
import { ContrastCheckerDialog, ImportCssDialog } from "./create-studio-modals";
import { evaluateContrastPairs, STUDIO_PRESETS } from "./create-studio-utils";
import {
  buildCustomThemeCssSnippet,
  brandScale,
  designTokens,
  buildCustomThemePreviewStyle,
  buildNativeThemeSnippet,
  deriveThemeModeTokens,
  type ColorExportFormat,
  type CustomThemeDensity,
  type CustomThemeFont,
  type CustomThemeInput,
  type CustomThemeRadius,
  type CustomThemeShadow,
  type OverrideTokenKey,
} from "./custom-theme";
import { BrandMark } from "./layout.shared";

interface PublishedThemeResult {
  id: string;
  registryUrl: string;
  shareUrl: string;
  installCommands: {
    bun: string;
    npx: string;
    pnpm: string;
  };
}

type RunnerKey = "bun" | "npx" | "pnpm";
type ExportTab = "shadcn" | "css" | "native" | "tokens";
type InspectorTab = "colors" | "typography" | "other";

const DEFAULT_CONFIG: CustomThemeInput = STUDIO_PRESETS[3].config;
const MAX_HISTORY = 40;

interface HistoryState {
  past: CustomThemeInput[];
  present: CustomThemeInput;
  future: CustomThemeInput[];
}

export default function CreateStudio() {
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: DEFAULT_CONFIG,
    future: [],
  });
  const config = history.present;

  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("colors");
  const [canvasView, setCanvasView] = useState<StudioCanvasView>("console");
  const [previewMode, setPreviewMode] = useState<"light" | "dark">("light");
  const [exportTab, setExportTab] = useState<ExportTab>("shadcn");
  const [colorFormat, setColorFormat] = useState<ColorExportFormat>("hex");
  const [runner, setRunner] = useState<RunnerKey>("bun");
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState<PublishedThemeResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [contrastOpen, setContrastOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const presetsAnchorRef = useRef<HTMLButtonElement>(null);

  const commitConfig = useCallback(
    (updater: CustomThemeInput | ((prev: CustomThemeInput) => CustomThemeInput)) => {
      setHistory((curr) => {
        const next = typeof updater === "function" ? updater(curr.present) : updater;
        return {
          past: [...curr.past.slice(-(MAX_HISTORY - 1)), curr.present],
          present: next,
          future: [],
        };
      });
      setPublished(null);
      setError(null);
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setHistory((curr) => {
      if (curr.past.length === 0) return curr;
      const previous = curr.past[curr.past.length - 1];
      return {
        past: curr.past.slice(0, -1),
        present: previous,
        future: [curr.present, ...curr.future],
      };
    });
    setPublished(null);
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((curr) => {
      if (curr.future.length === 0) return curr;
      const [next, ...rest] = curr.future;
      return {
        past: [...curr.past, curr.present],
        present: next,
        future: rest,
      };
    });
    setPublished(null);
  }, []);

  // Keyboard shortcuts: Cmd/Ctrl+Z (undo), Cmd/Ctrl+Shift+Z or Ctrl+Y (redo)
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey)) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      } else if ((key === "z" && event.shiftKey) || key === "y") {
        event.preventDefault();
        handleRedo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  // Load shared theme from ?theme=<12-hex-id>
  useEffect(() => {
    if (typeof window === "undefined") return;
    const themeId = new URLSearchParams(window.location.search).get("theme");
    if (!themeId || !/^[a-f0-9]{12}$/.test(themeId)) return;

    let cancelled = false;
    fetch(`/api/themes/${themeId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            id?: string;
            theme?: CustomThemeInput;
            registryUrl?: string;
            shareUrl?: string;
            installCommands?: { bun: string; npx: string; pnpm: string };
          } | null,
        ) => {
          if (cancelled || !data?.theme || !data.id || !data.registryUrl || !data.shareUrl) return;
          setHistory({
            past: [],
            present: {
              font: "geist",
              shadow: "soft",
              ...data.theme,
            },
            future: [],
          });
          if (data.installCommands) {
            setPublished({
              id: data.id,
              registryUrl: data.registryUrl,
              shareUrl: data.shareUrl,
              installCommands: data.installCommands,
            });
          }
        },
      )
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const previewStyle = useMemo(
    () => buildCustomThemePreviewStyle(config, previewMode) as CSSProperties,
    [config, previewMode],
  );
  const cssSnippet = useMemo(
    () => buildCustomThemeCssSnippet(config, colorFormat),
    [config, colorFormat],
  );
  const nativeSnippet = useMemo(() => buildNativeThemeSnippet(config), [config]);

  const tokenJson = useMemo(
    () =>
      exportTab === "tokens" ? JSON.stringify(designTokens(config, previewMode), null, 2) : "",
    [config, previewMode, exportTab],
  );
  const contrastSummary = useMemo(() => {
    const pairs = evaluateContrastPairs(deriveThemeModeTokens(config, previewMode));
    return {
      pass: pairs.filter((p) => p.passAA).length,
      total: pairs.length,
    };
  }, [config, previewMode]);

  const updateConfig = useCallback(
    (patch: Partial<CustomThemeInput>) => {
      commitConfig((prev) => ({ ...prev, ...patch }));
      setNotice(null);
    },
    [commitConfig],
  );

  const handleSetOverride = useCallback(
    (mode: "light" | "dark", key: OverrideTokenKey, value: string | null) => {
      commitConfig((prev) => {
        const currentMode = { ...prev.overrides?.[mode] };
        if (value === null) {
          delete currentMode[key];
        } else {
          currentMode[key] = value;
        }
        const otherModeKey = mode === "light" ? "dark" : "light";
        const otherMode = prev.overrides?.[otherModeKey];
        const nextOverrides = {
          ...(Object.keys(currentMode).length > 0 ? { [mode]: currentMode } : {}),
          ...(otherMode && Object.keys(otherMode).length > 0 ? { [otherModeKey]: otherMode } : {}),
        };
        return {
          ...prev,
          overrides: Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
        };
      });
    },
    [commitConfig],
  );

  const handleClearModeOverrides = useCallback(
    (mode: "light" | "dark") => {
      commitConfig((prev) => {
        const otherModeKey = mode === "light" ? "dark" : "light";
        const otherMode = prev.overrides?.[otherModeKey];
        return {
          ...prev,
          overrides:
            otherMode && Object.keys(otherMode).length > 0
              ? { [otherModeKey]: otherMode }
              : undefined,
        };
      });
    },
    [commitConfig],
  );

  function handleShuffle() {
    const preset = STUDIO_PRESETS[Math.floor(Math.random() * STUDIO_PRESETS.length)];
    const radii: CustomThemeRadius[] = ["sm", "md", "lg", "full"];
    const densities: CustomThemeDensity[] = ["compact", "default", "comfortable"];
    const fonts: CustomThemeFont[] = ["geist", "inter", "system"];
    const shadows: CustomThemeShadow[] = ["flat", "soft", "elevated"];
    commitConfig({
      ...preset.config,
      radius: radii[Math.floor(Math.random() * radii.length)],
      radiusRem: undefined,
      density: densities[Math.floor(Math.random() * densities.length)],
      font: fonts[Math.floor(Math.random() * fonts.length)],
      shadow: shadows[Math.floor(Math.random() * shadows.length)],
      shadowConfig: undefined,
    });
    setNotice(null);
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      setError("Clipboard access was blocked by the browser.");
    }
  }

  async function handlePublish() {
    setPublishing(true);
    setError(null);
    setExportTab("shadcn");
    try {
      const response = await fetch("/api/themes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = (await response.json()) as Partial<PublishedThemeResult> & { error?: string };
      if (
        !response.ok ||
        !data.id ||
        !data.registryUrl ||
        !data.shareUrl ||
        !data.installCommands
      ) {
        throw new Error(data.error ?? `Failed to publish theme (${response.status})`);
      }
      setPublished({
        id: data.id,
        registryUrl: data.registryUrl,
        shareUrl: data.shareUrl,
        installCommands: data.installCommands,
      });
      if (typeof window !== "undefined") {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.set("theme", data.id);
        window.history.replaceState({}, "", nextUrl.toString());
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Theme publishing is available on the deployed Cloudflare site.",
      );
    } finally {
      setPublishing(false);
    }
  }

  const activeCommand = published?.installCommands[runner];
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {/* Studio top bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-4 sm:px-5">
          <div className="flex items-center gap-3">
            <Link to="/" aria-label="Voidmix UI home" className={`rounded-control ${focus}`}>
              <BrandMark />
            </Link>
            <span className="text-border" aria-hidden="true">
              /
            </span>
            <span className="text-sm font-medium text-foreground">Create</span>
            <Link
              to="/docs"
              className="hidden text-xs font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline"
            >
              Docs
            </Link>
            <Link
              to="/docs/$"
              params={{ _splat: "mcp" }}
              className="hidden text-xs font-medium text-muted-foreground transition-colors hover:text-foreground md:inline"
            >
              MCP
            </Link>
          </div>

          {/* Center view switcher */}
          <div
            role="group"
            aria-label="Canvas view"
            className="flex max-w-full flex-wrap items-center rounded-control border border-border bg-muted/60 p-0.5"
          >
            {(
              [
                ["console", "Agent Console"],
                ["workspace", "Workspace"],
                ["components", "Components"],
                ["dual", "Web + Native"],
                ["palette", "Color Palette"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={canvasView === key}
                onClick={() => setCanvasView(key)}
                className={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2.5 py-1 text-xs font-medium transition-colors aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs text-muted-foreground hover:text-foreground ${focus}`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Right studio actions */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              aria-label="Undo theme change"
              title="Undo (⌘Z)"
              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 ${focus}`}
            >
              <HugeiconsIcon icon={ArrowTurnBackwardIcon} size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              aria-label="Redo theme change"
              title="Redo (⇧⌘Z)"
              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 ${focus}`}
            >
              <HugeiconsIcon icon={ArrowTurnForwardIcon} size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setContrastOpen(true)}
              aria-label="Open WCAG contrast checker"
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground ${focus}`}
            >
              <HugeiconsIcon icon={ContrastIcon} size={14} aria-hidden="true" />
              <span
                className={`font-mono text-[10px] ${
                  contrastSummary.pass === contrastSummary.total ? "text-success" : "text-warning"
                }`}
              >
                {contrastSummary.pass}/{contrastSummary.total}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              aria-label="Import CSS theme variables"
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground ${focus}`}
            >
              <HugeiconsIcon icon={FileImportIcon} size={14} aria-hidden="true" />
              <span className="hidden xl:inline">Import</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode((m) => (m === "light" ? "dark" : "light"))}
              aria-label={`Switch preview to ${previewMode === "light" ? "dark" : "light"} mode`}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground ${focus}`}
            >
              <HugeiconsIcon
                icon={previewMode === "light" ? Sun01Icon : Moon02Icon}
                size={14}
                aria-hidden="true"
              />
              <span className="hidden capitalize sm:inline">{previewMode}</span>
            </button>
            <button
              type="button"
              onClick={handleShuffle}
              aria-label="Shuffle theme"
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground ${focus}`}
            >
              <HugeiconsIcon icon={ShuffleIcon} size={14} aria-hidden="true" />
              <span className="hidden xl:inline">Shuffle</span>
            </button>
            <Button
              size="md"
              onClick={handlePublish}
              loading={publishing}
              icon={<HugeiconsIcon icon={SparklesIcon} />}
            >
              {publishing ? "Publishing…" : "Publish"}
            </Button>
          </div>
        </div>
      </header>

      {/* Main split workspace */}
      <div className="grid flex-1 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Left inspector rail */}
        <aside
          aria-label="Theme controls"
          className="border-b border-border bg-card lg:border-r lg:border-b-0"
        >
          <div className="space-y-4 p-4 sm:p-5 lg:sticky lg:top-14 lg:max-h-[calc(100dvh-3.5rem)] lg:overflow-y-auto">
            {/* Presets dropdown + Reset */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  Presets ({STUDIO_PRESETS.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    commitConfig(DEFAULT_CONFIG);
                    setNotice(null);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground ${focus}`}
                >
                  <HugeiconsIcon icon={RefreshIcon} size={12} aria-hidden="true" />
                  Reset
                </button>
              </div>

              <button
                ref={presetsAnchorRef}
                type="button"
                onClick={() => setPresetsOpen((v) => !v)}
                aria-expanded={presetsOpen}
                className={`flex h-9 w-full cursor-pointer items-center justify-between rounded-control border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-input ${focus}`}
              >
                <span className="flex items-center gap-2 truncate">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full border border-border"
                    style={{ backgroundColor: config.primaryLight }}
                  />
                  <span className="truncate">{config.name || "Custom Theme"}</span>
                </span>
                <HugeiconsIcon icon={ArrowDown01Icon} size={14} aria-hidden="true" />
              </button>

              <Popover
                open={presetsOpen}
                onClose={() => setPresetsOpen(false)}
                anchor={presetsAnchorRef}
                side="bottom"
                align="start"
                width={284}
                title="Theme presets"
                description="13 curated starters for Web & Native"
              >
                <div className="grid grid-cols-1 gap-1 overflow-y-auto" style={{ maxHeight: 300 }}>
                  {STUDIO_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        commitConfig(preset.config);
                        setNotice(null);
                        setPresetsOpen(false);
                      }}
                      className={`flex h-8 cursor-pointer items-center justify-between rounded-control px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted ${focus}`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          aria-hidden="true"
                          className="size-2.5 shrink-0 rounded-full border border-border"
                          style={{ backgroundColor: preset.swatch }}
                        />
                        <span className="truncate">{preset.label}</span>
                      </span>
                      <span className="flex items-center gap-1" aria-hidden="true">
                        <span
                          className="rounded-sm border border-border"
                          style={{
                            width: 11,
                            height: 11,
                            backgroundColor: preset.config.backgroundLight,
                          }}
                        />
                        <span
                          className="rounded-sm border border-border"
                          style={{
                            width: 11,
                            height: 11,
                            backgroundColor: preset.config.backgroundDark,
                          }}
                        />
                      </span>
                    </button>
                  ))}
                </div>
              </Popover>

              {/* Theme name */}
              <label htmlFor="studio-theme-name" className="sr-only">
                Theme name
              </label>
              <input
                id="studio-theme-name"
                type="text"
                maxLength={48}
                value={config.name}
                onChange={(event) => updateConfig({ name: event.target.value })}
                placeholder="Theme name (e.g. Acme Emerald)"
                className={`h-8 w-full rounded-control border border-border bg-background px-2.5 text-xs text-foreground outline-none ${focus}`}
              />
            </div>

            {/* 3 Inspector Tabs: Colors / Typography / Other */}
            <div
              role="tablist"
              aria-label="Theme inspector sections"
              className="grid grid-cols-3 rounded-control border border-border bg-muted/60 p-0.5"
            >
              {(
                [
                  ["colors", "Colors", PaintBoardIcon],
                  ["typography", "Type", TextFontIcon],
                  ["other", "Other", SlidersHorizontalIcon],
                ] as const
              ).map(([key, label, icon]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={inspectorTab === key}
                  onClick={() => setInspectorTab(key)}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-[calc(var(--radius-control)-2px)] px-2 py-1.5 text-xs font-medium transition-colors aria-selected:bg-card aria-selected:text-foreground aria-selected:shadow-xs text-muted-foreground hover:text-foreground ${focus}`}
                >
                  <HugeiconsIcon icon={icon} size={13} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>

            {inspectorTab === "colors" && (
              <ColorsInspectorTab
                config={config}
                previewMode={previewMode}
                onUpdate={updateConfig}
                onSetOverride={handleSetOverride}
                onClearModeOverrides={handleClearModeOverrides}
              />
            )}

            {inspectorTab === "typography" && (
              <TypographyInspectorTab config={config} onUpdate={updateConfig} />
            )}

            {inspectorTab === "other" && (
              <OtherInspectorTab config={config} onUpdate={updateConfig} />
            )}

            {notice && (
              <p className="m-0 rounded-control bg-success-soft px-2.5 py-2 text-xs text-success">
                {notice}
              </p>
            )}

            {error && (
              <p
                role="alert"
                className="m-0 rounded-control bg-destructive-soft px-2.5 py-2 text-xs text-destructive"
              >
                {error}
              </p>
            )}
          </div>
        </aside>

        {/* Right live canvas + export dock */}
        <main className="flex min-w-0 flex-col">
          {/* Scoped live canvas */}
          <div
            data-theme={previewMode}
            style={previewStyle}
            className="flex-1 bg-background px-4 py-6 text-foreground transition-colors sm:px-8 sm:py-8"
          >
            <CreateStudioCanvas
              view={canvasView}
              config={config}
              mode={previewMode}
              colorFormat={colorFormat}
            />
          </div>

          {/* Export dock */}
          <section
            aria-label="Export theme"
            className="border-t border-border bg-card px-4 py-4 sm:px-6"
          >
            <div className="mx-auto max-w-5xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="Export format"
                  className="flex flex-wrap items-center gap-1 rounded-control border border-border bg-muted/60 p-0.5"
                >
                  {(
                    [
                      ["shadcn", "shadcn CLI"],
                      ["css", "Web CSS"],
                      ["native", "React Native"],
                      ["tokens", "Figma tokens"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={exportTab === key}
                      onClick={() => setExportTab(key)}
                      className={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2.5 py-1 text-xs font-medium transition-colors aria-selected:bg-card aria-selected:text-foreground aria-selected:shadow-xs text-muted-foreground hover:text-foreground ${focus}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {exportTab === "shadcn" && published && (
                  <div className="flex items-center gap-1" role="group" aria-label="Install runner">
                    {(["bun", "npx", "pnpm"] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={runner === key}
                        onClick={() => setRunner(key)}
                        className={`cursor-pointer rounded-control px-2 py-0.5 text-xs font-medium transition-colors aria-pressed:bg-muted aria-pressed:text-foreground text-muted-foreground hover:text-foreground ${focus}`}
                      >
                        {key}
                      </button>
                    ))}
                  </div>
                )}

                {exportTab === "css" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="CSS color format"
                      className="flex max-w-full flex-wrap items-center rounded-control border border-border bg-muted/60 p-0.5"
                    >
                      {(["hex", "oklch", "hsl"] as const).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          aria-pressed={colorFormat === fmt}
                          onClick={() => setColorFormat(fmt)}
                          className={`cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2 py-0.5 font-mono text-[11px] font-medium uppercase transition-colors aria-pressed:bg-card aria-pressed:text-foreground text-muted-foreground hover:text-foreground ${focus}`}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={
                        <HugeiconsIcon
                          icon={copiedKey === "css" ? CheckmarkCircle02Icon : Copy01Icon}
                        />
                      }
                      onClick={() => copyText("css", cssSnippet)}
                    >
                      {copiedKey === "css" ? "Copied CSS" : "Copy CSS"}
                    </Button>
                  </div>
                )}

                {exportTab === "tokens" && (
                  <a
                    download={"voidmix-" + previewMode + ".tokens.json"}
                    href={"data:application/json;charset=utf-8," + encodeURIComponent(tokenJson)}
                    className="rounded-control bg-primary px-3 py-2 text-sm text-primary-foreground"
                  >
                    Download {previewMode} JSON
                  </a>
                )}
                {exportTab === "native" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={
                      <HugeiconsIcon
                        icon={copiedKey === "native" ? CheckmarkCircle02Icon : Copy01Icon}
                      />
                    }
                    onClick={() => copyText("native", nativeSnippet)}
                  >
                    {copiedKey === "native" ? "Copied Native" : "Copy Native tokens"}
                  </Button>
                )}
              </div>

              {exportTab === "shadcn" && (
                <div>
                  {published && activeCommand ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 rounded-control border border-border bg-background px-3 py-2">
                        <code className="min-w-0 flex-1 overflow-x-auto font-mono text-xs text-foreground">
                          {activeCommand}
                        </code>
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={
                            <HugeiconsIcon
                              icon={copiedKey === "cmd" ? CheckmarkCircle02Icon : Copy01Icon}
                            />
                          }
                          onClick={() => copyText("cmd", activeCommand)}
                        >
                          {copiedKey === "cmd" ? "Copied" : "Copy"}
                        </Button>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs">
                        <button
                          type="button"
                          onClick={() => copyText("share", published.shareUrl)}
                          className={`inline-flex cursor-pointer items-center gap-1.5 font-medium text-muted-foreground hover:text-foreground ${focus}`}
                        >
                          <HugeiconsIcon icon={Link01Icon} size={14} aria-hidden="true" />
                          {copiedKey === "share" ? "Copied share link" : "Copy share link"}
                        </button>
                        <a
                          href={published.registryUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-muted-foreground underline underline-offset-4 hover:text-foreground"
                        >
                          /r/theme/{published.id}.json
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-dashed border-border bg-background px-4 py-3">
                      <p className="m-0 text-xs text-muted-foreground">
                        Publish this theme to get an immutable{" "}
                        <code className="font-mono">/r/theme/&lt;id&gt;.json</code> registry URL and
                        shareable Studio link.
                      </p>
                      <Button
                        size="sm"
                        onClick={handlePublish}
                        loading={publishing}
                        icon={<HugeiconsIcon icon={SparklesIcon} />}
                      >
                        {publishing ? "Publishing…" : "Publish registry URL"}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {exportTab === "css" && (
                <pre className="m-0 max-h-56 overflow-auto rounded-control border border-border bg-background p-3 font-mono text-xs leading-relaxed text-foreground">
                  <code>{cssSnippet}</code>
                </pre>
              )}

              {exportTab === "tokens" && (
                <div className="space-y-2">
                  <p className="text-sm">
                    Switch preview mode to export each palette separately. Includes color and
                    dimension tokens at a 16 px root.
                  </p>
                  <div className="flex overflow-auto">
                    {Object.entries(
                      brandScale(
                        previewMode === "light" ? config.primaryLight : config.primaryDark,
                      ),
                    ).map(([key, color]) => (
                      <button
                        type="button"
                        key={key}
                        aria-label={"Copy " + key + " " + color}
                        title={color}
                        className="flex min-w-12 flex-1 flex-col items-center gap-1 text-xs"
                        onClick={() => copyText(key, color)}
                      >
                        <span className="h-8 w-full" style={{ backgroundColor: color }} />
                        {copiedKey === key ? "Copied" : key.slice(6)}
                      </button>
                    ))}
                  </div>
                  <pre className="max-h-40 overflow-auto rounded-control bg-muted p-3 text-xs">
                    <code>{tokenJson}</code>
                  </pre>
                </div>
              )}
              {exportTab === "native" && (
                <pre className="m-0 max-h-56 overflow-auto rounded-control border border-border bg-background p-3 font-mono text-xs leading-relaxed text-foreground">
                  <code>{nativeSnippet}</code>
                </pre>
              )}
            </div>
          </section>
        </main>
      </div>

      {/* Modals */}
      <ContrastCheckerDialog
        open={contrastOpen}
        onOpenChange={setContrastOpen}
        config={config}
        mode={previewMode}
        onModeChange={setPreviewMode}
      />
      <ImportCssDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        config={config}
        onApply={(next, summary) => {
          commitConfig(next);
          setNotice(summary);
        }}
      />
    </div>
  );
}
