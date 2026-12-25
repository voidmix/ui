import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import FileImportIcon from "@hugeicons/core-free-icons/FileImportIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import { Button } from "@voidmix/ui/components/button";
import { Dialog } from "@voidmix/ui/components/dialog";
import { focus } from "@voidmix/ui/ui/control-styles";
import { useMemo, useState } from "react";
import { evaluateContrastPairs, parseCssThemeImport } from "./create-studio-utils";
import { deriveThemeModeTokens, type CustomThemeInput } from "./custom-theme";

export function ContrastCheckerDialog({
  open,
  onOpenChange,
  config,
  mode,
  onModeChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: CustomThemeInput;
  mode: "light" | "dark";
  onModeChange: (next: "light" | "dark") => void;
}) {
  const pairs = useMemo(
    () => evaluateContrastPairs(deriveThemeModeTokens(config, mode)),
    [config, mode],
  );
  const aaPassCount = pairs.filter((p) => p.passAA).length;

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      width={620}
      title="WCAG Contrast Checker"
      description={`Auditing ${pairs.length} semantic foreground/background pairs in ${mode} mode (${aaPassCount}/${pairs.length} pass AA ≥ 4.5:1).`}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            AA requires 4.5:1 for normal text · AAA requires 7.0:1
          </span>
          <div
            role="group"
            aria-label="Audit color mode"
            className="flex items-center rounded-control border border-border bg-muted/60 p-0.5"
          >
            {(["light", "dark"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => onModeChange(m)}
                className={`cursor-pointer rounded-control px-2.5 py-1 text-xs font-medium capitalize transition-colors aria-pressed:bg-card aria-pressed:text-foreground text-muted-foreground hover:text-foreground ${focus}`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2" style={{ maxHeight: 420, overflowY: "auto" }}>
          {pairs.map((pair) => (
            <div
              key={pair.id}
              className="space-y-2 rounded-control border border-border bg-background p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">{pair.label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                    pair.passAA
                      ? "bg-success-soft text-success"
                      : "bg-destructive-soft text-destructive"
                  }`}
                >
                  {pair.ratio.toFixed(2)}:1 {pair.passAAA ? "AAA" : pair.passAA ? "AA" : "Fail"}
                </span>
              </div>
              <div
                className="flex items-center justify-between rounded-control border border-border px-3 py-2"
                style={{ backgroundColor: pair.bg, color: pair.fg }}
              >
                <span className="text-sm font-semibold">Aa Sample Text</span>
                <span className="font-mono text-[10px]" style={{ opacity: 0.8 }}>
                  {pair.fg}
                </span>
              </div>
              <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                <span>{pair.fgToken}</span>
                <span>on {pair.bgToken}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

const SAMPLE_CSS_PLACEHOLDER = `:root {
  --background: oklch(0.99 0.005 80);
  --primary: oklch(0.55 0.16 38);
  --card: #ffffff;
  --border: hsl(30 12% 88%);
  --radius: 0.625rem;
}

.dark {
  --background: #141416;
  --primary: #fb923c;
}`;

export function ImportCssDialog({
  open,
  onOpenChange,
  config,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: CustomThemeInput;
  onApply: (next: CustomThemeInput, summary: string) => void;
}) {
  const [cssText, setCssText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => {
    if (!cssText.trim()) return null;
    return parseCssThemeImport(cssText, config);
  }, [cssText, config]);

  function handleImport() {
    const parsed = parseCssThemeImport(cssText, config);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    onApply(parsed.next, `Imported ${parsed.importedCount} variables (${parsed.modesDetected})`);
    setCssText("");
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setError(null);
        onOpenChange(nextOpen);
      }}
      width={560}
      title="Import CSS Theme"
      description="Paste :root and .dark CSS variables from globals.css, shadcn/ui, tweakcn, or shadcnstudio. Supports Hex, HSL, RGB, and OKLCH."
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleImport} icon={<HugeiconsIcon icon={FileImportIcon} />}>
            Apply CSS
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <textarea
          aria-label="CSS theme variables"
          rows={11}
          value={cssText}
          onChange={(event) => {
            setCssText(event.target.value);
            setError(null);
          }}
          placeholder={SAMPLE_CSS_PLACEHOLDER}
          spellCheck={false}
          className={`w-full rounded-control border border-border bg-background p-3 font-mono text-xs text-foreground outline-none ${focus}`}
          style={{ resize: "vertical" }}
        />

        {preview?.ok && (
          <div className="flex items-center gap-2 rounded-control bg-success-soft px-3 py-2 text-xs text-success">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} aria-hidden="true" />
            Ready to import {preview.importedCount} variables ({preview.modesDetected})
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="m-0 rounded-control bg-destructive-soft px-3 py-2 text-xs text-destructive"
          >
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
