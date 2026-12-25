import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import Link01Icon from "@hugeicons/core-free-icons/Link01Icon";
import RefreshIcon from "@hugeicons/core-free-icons/RefreshIcon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import { Badge } from "@voidmix/ui/components/badge";
import { TextField } from "@voidmix/ui/components/text-field";
import { Button } from "@voidmix/ui/components/button";
import { focus } from "@voidmix/ui/ui/control-styles";
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import {
  buildCustomThemeCssSnippet,
  buildCustomThemePreviewStyle,
  contrastRatio,
  DENSITY_SCALE,
  normalizeHex,
  RADIUS_SCALE,
  resolveRadiusMetrics,
  THEME_PRESETS,
  type CustomThemeDensity,
  type CustomThemeInput,
  type CustomThemeRadius,
} from "./custom-theme";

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

const DEFAULT_CONFIG: CustomThemeInput = THEME_PRESETS[3].config;

function ColorControl({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const displayed = draft ?? value;

  return (
    <label htmlFor={id} className="flex flex-col gap-1.5 text-xs">
      <span className="font-medium text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2 rounded-control border border-border bg-background px-2 py-1.5">
        <input
          type="color"
          aria-label={`${label} color picker`}
          value={value}
          onChange={(event) => {
            setDraft(null);
            onChange(event.target.value.toLowerCase());
          }}
          className="size-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        <input
          id={id}
          type="text"
          value={displayed}
          spellCheck={false}
          onChange={(event) => {
            const raw = event.target.value;
            setDraft(raw);
            const normalized = normalizeHex(raw);
            if (normalized) onChange(normalized);
          }}
          onBlur={() => setDraft(null)}
          className={`w-full min-w-0 bg-transparent font-mono text-xs text-foreground outline-none ${focus}`}
        />
      </div>
    </label>
  );
}

const samples = [
  ["primary", "Primary"],
  ["secondary", "Secondary"],
  ["accent", "Accent"],
  ["card", "Card"],
] as const;

export function ThemeBuilder() {
  const [sample, setSample] = useState<(typeof samples)[number][0]>("primary");
  const [config, setConfig] = useState<CustomThemeInput>(DEFAULT_CONFIG);
  const [previewMode, setPreviewMode] = useState<"light" | "dark">("light");
  const [runner, setRunner] = useState<RunnerKey>("bun");
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState<PublishedThemeResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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
          setConfig(data.theme);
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
    () => buildCustomThemePreviewStyle(config, previewMode),
    [config, previewMode],
  );

  const color = previewStyle["--" + sample];
  const foreground = previewStyle["--" + sample + "-foreground"];
  const ratio = contrastRatio(color, foreground);
  const radiusLabel =
    config.radiusRem == null
      ? RADIUS_SCALE[config.radius].label
      : resolveRadiusMetrics(config).radius;
  const copyKey = sample + color;
  const cssSnippet = useMemo(() => buildCustomThemeCssSnippet(config), [config]);

  const updateConfig = (patch: Partial<CustomThemeInput>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
    setPublished(null);
    setError(null);
  };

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
          : "Theme registry publishing is available on the deployed Cloudflare site.",
      );
    } finally {
      setPublishing(false);
    }
  }

  const activeCommand = published?.installCommands[runner];

  return (
    <section
      aria-label="Custom theme builder"
      className="not-prose my-6 overflow-hidden rounded-panel border border-border bg-card text-foreground"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Theme presets"
        >
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              aria-pressed={config === preset.config}
              onClick={() => {
                setConfig(preset.config);
                setPublished(null);
                setError(null);
              }}
              className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-background px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:border-primary aria-pressed:text-foreground ${focus}`}
            >
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full border border-current/35"
                style={{ backgroundColor: preset.swatch }}
              />
              {preset.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setConfig(DEFAULT_CONFIG);
            setPublished(null);
            setError(null);
          }}
          className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-control px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground ${focus}`}
        >
          <HugeiconsIcon icon={RefreshIcon} size={14} aria-hidden="true" />
          Reset
        </button>
      </div>

      <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="space-y-4">
          <label htmlFor="voidmix-theme-name" className="flex flex-col gap-1.5 text-xs">
            <span className="font-medium text-muted-foreground">Theme name</span>
            <input
              id="voidmix-theme-name"
              type="text"
              maxLength={48}
              value={config.name}
              onChange={(event) => updateConfig({ name: event.target.value })}
              placeholder="Acme Emerald"
              className={`h-9 rounded-control border border-border bg-background px-3 text-sm text-foreground outline-none ${focus}`}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <ColorControl
              id="voidmix-primary-light"
              label="Primary (Light)"
              value={config.primaryLight}
              onChange={(primaryLight) => updateConfig({ primaryLight })}
            />
            <ColorControl
              id="voidmix-primary-dark"
              label="Primary (Dark)"
              value={config.primaryDark}
              onChange={(primaryDark) => updateConfig({ primaryDark })}
            />
            <ColorControl
              id="voidmix-bg-light"
              label="Background (Light)"
              value={config.backgroundLight}
              onChange={(backgroundLight) => updateConfig({ backgroundLight })}
            />
            <ColorControl
              id="voidmix-bg-dark"
              label="Background (Dark)"
              value={config.backgroundDark}
              onChange={(backgroundDark) => updateConfig({ backgroundDark })}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-muted-foreground">Radius</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Corner radius">
              {(Object.keys(RADIUS_SCALE) as CustomThemeRadius[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={config.radiusRem == null && config.radius === key}
                  onClick={() => updateConfig({ radius: key, radiusRem: undefined })}
                  className={`inline-flex h-8 cursor-pointer items-center rounded-control border px-2.5 text-xs font-medium transition-colors aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground border-border bg-background text-muted-foreground hover:text-foreground ${focus}`}
                >
                  {RADIUS_SCALE[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-muted-foreground">Control density</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Control density">
              {(Object.keys(DENSITY_SCALE) as CustomThemeDensity[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={config.density === key}
                  onClick={() => updateConfig({ density: key })}
                  className={`inline-flex h-8 cursor-pointer items-center rounded-control border px-2.5 text-xs font-medium transition-colors aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground border-border bg-background text-muted-foreground hover:text-foreground ${focus}`}
                >
                  {DENSITY_SCALE[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              onClick={handlePublish}
              loading={publishing}
              icon={<HugeiconsIcon icon={SparklesIcon} />}
            >
              {publishing ? "Publishing…" : "Publish registry URL"}
            </Button>
            <Button
              variant="secondary"
              icon={
                <HugeiconsIcon icon={copiedKey === "css" ? CheckmarkCircle02Icon : Copy01Icon} />
              }
              onClick={() => copyText("css", cssSnippet)}
            >
              {copiedKey === "css" ? "Copied CSS" : "Copy CSS"}
            </Button>
          </div>
          {error && (
            <p role="alert" className="m-0 text-xs text-destructive">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-col overflow-hidden rounded-panel border border-border">
          <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-2 text-xs">
            <span className="font-medium text-muted-foreground">Live preview</span>
            <div className="flex items-center gap-1" role="group" aria-label="Preview color mode">
              {(["light", "dark"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={previewMode === mode}
                  onClick={() => setPreviewMode(mode)}
                  className={`cursor-pointer rounded-control px-2 py-1 text-xs font-medium capitalize transition-colors aria-pressed:bg-card aria-pressed:text-foreground text-muted-foreground hover:text-foreground ${focus}`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div
            data-theme={previewMode}
            style={previewStyle as CSSProperties}
            className="flex flex-1 flex-col justify-center gap-4 bg-background p-2 text-foreground transition-colors sm:p-4"
          >
            <div className="space-y-4 rounded-panel border border-border bg-card p-2 text-card-foreground shadow-xs sm:p-4">
              <div>
                <div className="text-sm font-semibold wrap-anywhere">
                  {config.name || "Custom Voidmix Theme"}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {radiusLabel} corners · {DENSITY_SCALE[config.density].label} density
                </div>
              </div>
              <div
                role="group"
                aria-label="Inspect theme color"
                className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6rem),1fr))] gap-2"
              >
                {samples.map(([key, label]) => (
                  <Button
                    key={key}
                    size="sm"
                    matchField
                    variant={sample === key ? "secondary" : "outline"}
                    className="justify-start px-1.5 sm:px-2"
                    aria-pressed={sample === key}
                    onClick={() => setSample(key)}
                    icon={
                      <span
                        aria-hidden="true"
                        className="size-3 rounded-full border border-current/35"
                        style={{ backgroundColor: previewStyle["--" + key] }}
                      />
                    }
                  >
                    {label}
                  </Button>
                ))}
              </div>
              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-control p-3"
                style={{ backgroundColor: color, color: foreground }}
              >
                <span className="font-mono text-xs">--{sample}</span>
                <span className="text-sm font-medium">Aa 123</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <TextField
                  aria-label="Selected color"
                  className="min-w-28 flex-1"
                  inputClassName="font-mono"
                  readOnly
                  value={color}
                />
                <Button matchField onClick={() => copyText(copyKey, color)}>
                  {copiedKey === copyKey ? "Copied" : "Copy HEX"}
                </Button>
              </div>
              <div
                className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
                role="status"
              >
                <Badge tone={ratio >= 4.5 ? "success" : "warning"}>{ratio.toFixed(2)}:1</Badge>
                Text contrast · {ratio >= 4.5 ? "Meets 4.5:1" : "Below 4.5:1"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {published && activeCommand && (
        <div className="space-y-3 border-t border-border bg-muted/35 px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                size={15}
                className="text-success"
                aria-hidden="true"
              />
              Published custom registry theme
              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                {published.id}
              </span>
            </div>
            <div className="flex items-center gap-1" role="group" aria-label="Install runner">
              {(["bun", "npx", "pnpm"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={runner === key}
                  onClick={() => setRunner(key)}
                  className={`cursor-pointer rounded-control px-2 py-0.5 text-xs font-medium transition-colors aria-pressed:bg-card aria-pressed:text-foreground text-muted-foreground hover:text-foreground ${focus}`}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-control border border-border bg-background px-3 py-2">
            <code className="min-w-0 flex-1 overflow-x-auto font-mono text-xs text-foreground">
              {activeCommand}
            </code>
            <Button
              size="sm"
              variant="secondary"
              icon={
                <HugeiconsIcon icon={copiedKey === "cmd" ? CheckmarkCircle02Icon : Copy01Icon} />
              }
              onClick={() => copyText("cmd", activeCommand)}
            >
              {copiedKey === "cmd" ? "Copied" : "Copy"}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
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
              View /r/theme/{published.id}.json
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
