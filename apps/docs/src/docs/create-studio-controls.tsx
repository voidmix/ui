import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import ColorsIcon from "@hugeicons/core-free-icons/ColorsIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import { Popover } from "@voidmix/ui/components/popover";
import { focus } from "@voidmix/ui/ui/control-styles";
import { useRef, useState } from "react";
import {
  COLOR_TOKEN_GROUPS,
  parseAnyCssColor,
  SHADOW_PRESET_PARAMS,
  TAILWIND_COLOR_FAMILIES,
} from "./create-studio-utils";
import {
  DENSITY_SCALE,
  deriveThemeModeTokens,
  FONT_SCALE,
  MONO_FONT_SCALE,
  RADIUS_SCALE,
  resolveRadiusMetrics,
  SERIF_FONT_SCALE,
  SHADOW_SCALE,
  type CustomShadowConfig,
  type CustomThemeDensity,
  type CustomThemeFont,
  type CustomThemeInput,
  type CustomThemeMonoFont,
  type CustomThemeRadius,
  type CustomThemeSerifFont,
  type CustomThemeShadow,
  type OverrideTokenKey,
} from "./custom-theme";

export function TokenColorField({
  id,
  label,
  value,
  isOverridden,
  onChange,
  onReset,
}: {
  id: string;
  label: string;
  value: string;
  isOverridden?: boolean;
  onChange: (next: string) => void;
  onReset?: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [swatchOpen, setSwatchOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const displayed = draft ?? value;

  return (
    <div className="flex flex-col gap-1 text-xs">
      <div className="flex items-center justify-between gap-1">
        <label htmlFor={id} className="truncate text-[11px] font-medium text-muted-foreground">
          {label}
        </label>
        {isOverridden && onReset && (
          <button
            type="button"
            onClick={onReset}
            title="Reset to auto-derived color"
            aria-label={`Reset ${label} override`}
            className={`inline-flex cursor-pointer items-center text-[10px] text-muted-foreground hover:text-foreground ${focus}`}
          >
            <HugeiconsIcon icon={Cancel01Icon} size={11} aria-hidden="true" />
          </button>
        )}
      </div>
      <div
        className="flex items-center gap-1.5 rounded-control border border-border bg-background px-2 py-1"
        style={isOverridden ? { borderColor: "var(--primary)" } : undefined}
      >
        <input
          type="color"
          aria-label={`${label} color picker`}
          value={value}
          onChange={(event) => {
            setDraft(null);
            onChange(event.target.value.toLowerCase());
          }}
          className="size-5 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        <input
          id={id}
          type="text"
          value={displayed}
          spellCheck={false}
          onChange={(event) => {
            const raw = event.target.value;
            setDraft(raw);
            const parsed = parseAnyCssColor(raw);
            if (parsed) onChange(parsed);
          }}
          onBlur={() => setDraft(null)}
          className={`w-full min-w-0 bg-transparent font-mono text-[11px] text-foreground outline-none ${focus}`}
        />
        <button
          ref={anchorRef}
          type="button"
          onClick={() => setSwatchOpen((v) => !v)}
          aria-label={`Tailwind palette for ${label}`}
          title="Pick Tailwind color"
          className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground ${focus}`}
        >
          <HugeiconsIcon icon={ColorsIcon} size={13} aria-hidden="true" />
        </button>
        <Popover
          open={swatchOpen}
          onClose={() => setSwatchOpen(false)}
          anchor={anchorRef}
          side="bottom"
          align="end"
          width={264}
          title="Tailwind colors"
          description={label}
        >
          <div className="space-y-1.5 overflow-y-auto" style={{ maxHeight: 260 }}>
            {TAILWIND_COLOR_FAMILIES.map((family) => (
              <div key={family.name} className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted-foreground" style={{ width: 52 }}>
                  {family.name}
                </span>
                <div className="flex flex-1 items-center justify-between gap-1">
                  {family.stops.map((stop) => (
                    <button
                      key={stop.step}
                      type="button"
                      title={`${family.name.toLowerCase()}-${stop.step} · ${stop.hex}`}
                      aria-label={`${family.name} ${stop.step}`}
                      onClick={() => {
                        setDraft(null);
                        onChange(stop.hex);
                        setSwatchOpen(false);
                      }}
                      className={`cursor-pointer rounded border border-border transition-transform hover:scale-110 ${focus}`}
                      style={{ width: 20, height: 20, backgroundColor: stop.hex }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Popover>
      </div>
    </div>
  );
}

function SliderRow({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-[11px] font-medium text-muted-foreground">
          {label}
        </label>
        <span className="font-mono text-[11px] text-foreground">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full cursor-pointer"
        style={{ accentColor: "var(--primary)", height: 18 }}
      />
    </div>
  );
}

export function ColorsInspectorTab({
  config,
  previewMode,
  onUpdate,
  onSetOverride,
  onClearModeOverrides,
}: {
  config: CustomThemeInput;
  previewMode: "light" | "dark";
  onUpdate: (patch: Partial<CustomThemeInput>) => void;
  onSetOverride: (mode: "light" | "dark", key: OverrideTokenKey, value: string | null) => void;
  onClearModeOverrides: (mode: "light" | "dark") => void;
}) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    brand: false,
    surfaces: false,
    status: false,
    sidebar: false,
    charts: true,
  });

  const derived = deriveThemeModeTokens(config, previewMode);
  const modeOverrides = config.overrides?.[previewMode] ?? {};
  const overrideCount = Object.keys(modeOverrides).length;

  return (
    <div className="space-y-4">
      {/* Core 4 palette inputs */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-foreground">Core Palette</span>
          <span className="text-[11px] text-muted-foreground">Auto-derives full scale</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <TokenColorField
            id="studio-primary-light"
            label="Primary (Light)"
            value={config.primaryLight}
            onChange={(primaryLight) => onUpdate({ primaryLight })}
          />
          <TokenColorField
            id="studio-primary-dark"
            label="Primary (Dark)"
            value={config.primaryDark}
            onChange={(primaryDark) => onUpdate({ primaryDark })}
          />
          <TokenColorField
            id="studio-bg-light"
            label="Surface (Light)"
            value={config.backgroundLight}
            onChange={(backgroundLight) => onUpdate({ backgroundLight })}
          />
          <TokenColorField
            id="studio-bg-dark"
            label="Surface (Dark)"
            value={config.backgroundDark}
            onChange={(backgroundDark) => onUpdate({ backgroundDark })}
          />
        </div>
      </div>

      {/* Fine-grained token accordions for active mode */}
      <div className="space-y-2 border-t border-border pt-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-foreground">
            Token Overrides ({previewMode})
          </span>
          {overrideCount > 0 && (
            <button
              type="button"
              onClick={() => onClearModeOverrides(previewMode)}
              className={`cursor-pointer text-[11px] font-medium text-muted-foreground hover:text-foreground ${focus}`}
            >
              Clear {overrideCount}
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          {COLOR_TOKEN_GROUPS.map((group) => {
            const isOpen = !!openGroups[group.id];
            const groupCount = group.tokens.filter((t) => Boolean(modeOverrides[t.key])).length;
            return (
              <div
                key={group.id}
                className="overflow-hidden rounded-control border border-border bg-background/60"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpenGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))
                  }
                  className={`flex w-full cursor-pointer items-center justify-between px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 ${focus}`}
                >
                  <span className="flex items-center gap-1.5">
                    <HugeiconsIcon
                      icon={isOpen ? ArrowDown01Icon : ArrowRight01Icon}
                      size={13}
                      aria-hidden="true"
                    />
                    {group.label}
                  </span>
                  <span className="flex items-center gap-1.5">
                    {groupCount > 0 && (
                      <span className="rounded bg-accent px-1.5 py-0.5 font-mono text-[10px] text-accent-foreground">
                        {groupCount}
                      </span>
                    )}
                    <span className="flex items-center gap-0.5" aria-hidden="true">
                      {group.tokens.slice(0, 4).map((t) => (
                        <span
                          key={t.key}
                          className="rounded-full border border-border"
                          style={{ width: 9, height: 9, backgroundColor: derived[t.key] }}
                        />
                      ))}
                    </span>
                  </span>
                </button>
                {isOpen && (
                  <div className="grid grid-cols-2 gap-2 border-t border-border p-2.5">
                    {group.tokens.map((tok) => (
                      <TokenColorField
                        key={tok.key}
                        id={`studio-ov-${previewMode}-${tok.key}`}
                        label={tok.label}
                        value={derived[tok.key]}
                        isOverridden={Boolean(modeOverrides[tok.key])}
                        onChange={(hex) => onSetOverride(previewMode, tok.key, hex)}
                        onReset={() => onSetOverride(previewMode, tok.key, null)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function TypographyInspectorTab({
  config,
  onUpdate,
}: {
  config: CustomThemeInput;
  onUpdate: (patch: Partial<CustomThemeInput>) => void;
}) {
  const activeSans = config.font ?? "geist";
  const activeSerif = config.serifFont ?? "georgia";
  const activeMono = config.monoFont ?? "ibm";
  const tracking = config.letterSpacing ?? 0;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <span className="block text-xs font-semibold text-foreground">Sans-Serif (UI)</span>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Sans-serif font">
          {(Object.keys(FONT_SCALE) as CustomThemeFont[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={activeSans === key}
              onClick={() => onUpdate({ font: key })}
              style={{ fontFamily: FONT_SCALE[key].sans }}
              className={`h-8 cursor-pointer rounded-control border border-border bg-background px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground ${focus}`}
            >
              {FONT_SCALE[key].label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-semibold text-foreground">Serif (Editorial)</span>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Serif font">
          {(Object.keys(SERIF_FONT_SCALE) as CustomThemeSerifFont[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={activeSerif === key}
              onClick={() => onUpdate({ serifFont: key })}
              style={{ fontFamily: SERIF_FONT_SCALE[key].serif }}
              className={`h-8 cursor-pointer rounded-control border border-border bg-background px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground ${focus}`}
            >
              {SERIF_FONT_SCALE[key].label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-semibold text-foreground">Monospace (Code)</span>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Monospace font">
          {(Object.keys(MONO_FONT_SCALE) as CustomThemeMonoFont[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={activeMono === key}
              onClick={() => onUpdate({ monoFont: key })}
              style={{ fontFamily: MONO_FONT_SCALE[key].mono }}
              className={`h-8 cursor-pointer rounded-control border border-border bg-background px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground ${focus}`}
            >
              {MONO_FONT_SCALE[key].label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 border-t border-border pt-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-foreground">Tracking</span>
          {tracking !== 0 && (
            <button
              type="button"
              onClick={() => onUpdate({ letterSpacing: 0 })}
              className={`cursor-pointer text-[11px] font-medium text-muted-foreground hover:text-foreground ${focus}`}
            >
              Reset
            </button>
          )}
        </div>
        <SliderRow
          id="studio-letter-spacing"
          label="Letter Spacing"
          value={tracking}
          min={-0.05}
          max={0.1}
          step={0.005}
          display={`${tracking >= 0 ? "+" : ""}${tracking.toFixed(3)}em`}
          onChange={(letterSpacing) => onUpdate({ letterSpacing })}
        />
      </div>
    </div>
  );
}

export function OtherInspectorTab({
  config,
  onUpdate,
}: {
  config: CustomThemeInput;
  onUpdate: (patch: Partial<CustomThemeInput>) => void;
}) {
  const radiusMetrics = resolveRadiusMetrics(config);
  const activeShadowPreset = config.shadow ?? "soft";
  const shadowParams: CustomShadowConfig =
    config.shadowConfig ?? SHADOW_PRESET_PARAMS[activeShadowPreset];

  const updateShadow = (patch: Partial<CustomShadowConfig>) => {
    onUpdate({
      shadowConfig: {
        ...shadowParams,
        ...patch,
      },
    });
  };

  return (
    <div className="space-y-4">
      {/* Density */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold text-foreground">Control Density</span>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Control density">
          {(Object.keys(DENSITY_SCALE) as CustomThemeDensity[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={config.density === key}
              onClick={() => onUpdate({ density: key })}
              className={`h-8 cursor-pointer rounded-control border border-border bg-background px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground ${focus}`}
            >
              {DENSITY_SCALE[key].label}
            </button>
          ))}
        </div>
      </div>

      {/* Continuous Radius */}
      <div className="space-y-2 border-t border-border pt-3">
        <span className="block text-xs font-semibold text-foreground">Corner Radius</span>
        <div className="grid grid-cols-5 gap-1" role="group" aria-label="Corner radius presets">
          {(Object.keys(RADIUS_SCALE) as CustomThemeRadius[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={config.radius === key && config.radiusRem === undefined}
              onClick={() => onUpdate({ radius: key, radiusRem: undefined })}
              className={`h-8 cursor-pointer rounded-control border border-border bg-background px-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground ${focus}`}
            >
              {RADIUS_SCALE[key].label}
            </button>
          ))}
        </div>
        <SliderRow
          id="studio-radius-rem"
          label="Custom Radius"
          value={radiusMetrics.rem}
          min={0}
          max={1.25}
          step={0.025}
          display={`${radiusMetrics.rem.toFixed(3)}rem`}
          onChange={(radiusRem) => onUpdate({ radiusRem })}
        />
      </div>

      <details className="space-y-3 border-t border-border pt-3">
        <summary className="cursor-pointer text-xs font-semibold">Component corners</summary>
        {(
          [
            ["buttonRadius", "Buttons", radiusMetrics.control],
            ["fieldRadius", "Text fields", radiusMetrics.control],
            ["cardRadius", "Cards", radiusMetrics.panel],
          ] as const
        ).map(([key, label, base]) => {
          const value = config[key] ?? parseFloat(base);
          return (
            <SliderRow
              key={key}
              id={"studio-" + key}
              label={label}
              value={value}
              min={0}
              max={2}
              step={0.025}
              display={value.toFixed(3) + "rem"}
              onChange={(next) => onUpdate({ [key]: next })}
            />
          );
        })}
        <button
          type="button"
          className="text-xs underline underline-offset-2"
          onClick={() =>
            onUpdate({ buttonRadius: undefined, fieldRadius: undefined, cardRadius: undefined })
          }
        >
          Use theme defaults
        </button>
      </details>
      {/* Shadow Elevation + 6-param builder */}
      <div className="space-y-2.5 border-t border-border pt-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-foreground">Shadow Builder</span>
          {config.shadowConfig && (
            <button
              type="button"
              onClick={() => onUpdate({ shadowConfig: undefined })}
              className={`cursor-pointer text-[11px] font-medium text-muted-foreground hover:text-foreground ${focus}`}
            >
              Use preset
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Shadow elevation">
          {(Object.keys(SHADOW_SCALE) as CustomThemeShadow[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={activeShadowPreset === key && !config.shadowConfig}
              onClick={() => onUpdate({ shadow: key, shadowConfig: undefined })}
              className={`h-8 cursor-pointer rounded-control border border-border bg-background px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground ${focus}`}
            >
              {SHADOW_SCALE[key].label}
            </button>
          ))}
        </div>

        <TokenColorField
          id="studio-shadow-color"
          label="Shadow Color"
          value={shadowParams.color}
          onChange={(color) => updateShadow({ color })}
        />
        <SliderRow
          id="studio-shadow-opacity"
          label="Opacity"
          value={shadowParams.opacity}
          min={0}
          max={1}
          step={0.02}
          display={`${Math.round(shadowParams.opacity * 100)}%`}
          onChange={(opacity) => updateShadow({ opacity })}
        />
        <SliderRow
          id="studio-shadow-blur"
          label="Blur Radius"
          value={shadowParams.blur}
          min={0}
          max={48}
          step={1}
          display={`${shadowParams.blur}px`}
          onChange={(blur) => updateShadow({ blur })}
        />
        <SliderRow
          id="studio-shadow-spread"
          label="Spread"
          value={shadowParams.spread}
          min={-16}
          max={16}
          step={1}
          display={`${shadowParams.spread}px`}
          onChange={(spread) => updateShadow({ spread })}
        />
        <div className="grid grid-cols-2 gap-2">
          <SliderRow
            id="studio-shadow-x"
            label="Offset X"
            value={shadowParams.offsetX}
            min={-16}
            max={16}
            step={1}
            display={`${shadowParams.offsetX}px`}
            onChange={(offsetX) => updateShadow({ offsetX })}
          />
          <SliderRow
            id="studio-shadow-y"
            label="Offset Y"
            value={shadowParams.offsetY}
            min={-16}
            max={24}
            step={1}
            display={`${shadowParams.offsetY}px`}
            onChange={(offsetY) => updateShadow({ offsetY })}
          />
        </div>
      </div>
    </div>
  );
}
