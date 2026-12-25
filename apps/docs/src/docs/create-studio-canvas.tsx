import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import GitBranchIcon from "@hugeicons/core-free-icons/GitBranchIcon";
import SmartPhone01Icon from "@hugeicons/core-free-icons/SmartPhone01Icon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import { AreaChart } from "@voidmix/charts";
import { ApprovalCard, type ApprovalStatus } from "@voidmix/ui/components/approval-card";
import { Badge } from "@voidmix/ui/components/badge";
import { Button } from "@voidmix/ui/components/button";
import { Dialog } from "@voidmix/ui/components/dialog";
import { Switch } from "@voidmix/ui/components/switch";
import { focus } from "@voidmix/ui/ui/control-styles";
import { useState, useEffect, useRef } from "react";
import { evaluateContrastPairs } from "./create-studio-utils";
import {
  buildCustomThemePreviewStyle,
  DENSITY_SCALE,
  deriveThemeModeTokens,
  FONT_SCALE,
  formatColorValue,
  MONO_FONT_SCALE,
  resolveRadiusMetrics,
  SERIF_FONT_SCALE,
  SHADOW_SCALE,
  type ColorExportFormat,
  type CustomThemeInput,
} from "./custom-theme";

export type StudioCanvasView = "workspace" | "console" | "components" | "dual" | "palette";

const CHART_DATA = [
  { day: "Mon", approved: 42, automated: 28, escalated: 12 },
  { day: "Tue", approved: 56, automated: 34, escalated: 16 },
  { day: "Wed", approved: 51, automated: 39, escalated: 11 },
  { day: "Thu", approved: 68, automated: 45, escalated: 14 },
  { day: "Fri", approved: 74, automated: 52, escalated: 10 },
  { day: "Sat", approved: 65, automated: 48, escalated: 9 },
  { day: "Sun", approved: 84, automated: 61, escalated: 8 },
];

function NativePhoneMockup({ config, mode }: { config: CustomThemeInput; mode: "light" | "dark" }) {
  const t = deriveThemeModeTokens(config, mode);
  const radiusMetrics = resolveRadiusMetrics(config);
  const radiusPx = Math.round(radiusMetrics.rem * 16);
  const btnHeight = config.density === "compact" ? 32 : config.density === "comfortable" ? 44 : 38;
  const [nativeDecision, setNativeDecision] = useState<"pending" | "approved" | "denied">(
    "pending",
  );

  return (
    <div className="flex flex-col items-center">
      <div
        className="w-full overflow-hidden border-2 shadow-card"
        style={{
          maxWidth: 320,
          borderRadius: "2rem",
          backgroundColor: t.background,
          borderColor: t.border,
          color: t.foreground,
        }}
      >
        {/* Status bar */}
        <div
          className="flex items-center justify-between px-5 pt-3 pb-2 text-[11px] font-medium"
          style={{ color: t["muted-foreground"] }}
        >
          <span>9:41</span>
          <span
            className="h-1 w-14 rounded-full"
            style={{ backgroundColor: t.border }}
            aria-hidden="true"
          />
          <span>5G</span>
        </div>

        {/* App header */}
        <div
          className="flex items-center justify-between border-b px-4 py-2.5"
          style={{ borderColor: t.border }}
        >
          <div>
            <div className="text-xs font-semibold" style={{ color: t.foreground }}>
              Agent Queue
            </div>
            <div className="text-[10px]" style={{ color: t["muted-foreground"] }}>
              @voidmix/ui-native · {config.density === "compact" ? "compact" : "touch"}
            </div>
          </div>
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-medium"
            style={{ backgroundColor: t.accent, color: t["accent-foreground"] }}
          >
            1 pending
          </span>
        </div>

        {/* Approval card */}
        <div className="space-y-3 p-3.5">
          <div
            className="space-y-3 border p-3.5"
            style={{
              backgroundColor: t.card,
              borderColor: t.border,
              borderRadius: `${radiusPx}px`,
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div
                  className="text-[10px] font-semibold tracking-wider uppercase"
                  style={{ color: t["muted-foreground"] }}
                >
                  Production action
                </div>
                <div className="mt-0.5 text-sm font-semibold" style={{ color: t.foreground }}>
                  Merge release #418
                </div>
              </div>
              <span
                className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium"
                style={{
                  backgroundColor: t["warning-soft"],
                  color: t.warning,
                }}
              >
                Medium risk
              </span>
            </div>

            <div
              className="space-y-1 border p-2.5 text-[11px]"
              style={{
                backgroundColor: t.muted,
                borderColor: t.border,
                borderRadius: `${Math.max(2, radiusPx - 4)}px`,
              }}
            >
              <div className="flex justify-between">
                <span style={{ color: t["muted-foreground"] }}>Repository</span>
                <span className="font-mono font-medium">voidmix/ui</span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: t["muted-foreground"] }}>Checks</span>
                <span className="font-mono font-medium" style={{ color: t.success }}>
                  24 / 24 passed
                </span>
              </div>
            </div>

            {nativeDecision === "pending" ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNativeDecision("denied")}
                  className="cursor-pointer border text-xs font-medium transition-opacity hover:opacity-85"
                  style={{
                    height: `${btnHeight}px`,
                    borderRadius: `${Math.max(2, radiusPx - 3)}px`,
                    backgroundColor: t["destructive-soft"],
                    borderColor: "transparent",
                    color: t.destructive,
                  }}
                >
                  Deny
                </button>
                <button
                  type="button"
                  onClick={() => setNativeDecision("approved")}
                  className="cursor-pointer text-xs font-medium transition-opacity hover:opacity-90"
                  style={{
                    height: `${btnHeight}px`,
                    borderRadius: `${Math.max(2, radiusPx - 3)}px`,
                    backgroundColor: t.primary,
                    color: t["primary-foreground"],
                  }}
                >
                  Approve
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className="font-medium"
                  style={{
                    color: nativeDecision === "approved" ? t.success : t.destructive,
                  }}
                >
                  {nativeDecision === "approved" ? "Approved on device" : "Denied on device"}
                </span>
                <button
                  type="button"
                  onClick={() => setNativeDecision("pending")}
                  className="cursor-pointer underline underline-offset-2"
                  style={{ color: t["muted-foreground"] }}
                >
                  Reset
                </button>
              </div>
            )}
          </div>

          <div
            className="flex items-center justify-between border px-3 py-2 text-[11px]"
            style={{
              backgroundColor: t.card,
              borderColor: t.border,
              borderRadius: `${Math.max(2, radiusPx - 2)}px`,
            }}
          >
            <span style={{ color: t["muted-foreground"] }}>Haptic feedback</span>
            <span className="font-mono font-medium" style={{ color: t.primary }}>
              confirm · active
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ColorPaletteView({
  config,
  mode,
  colorFormat,
}: {
  config: CustomThemeInput;
  mode: "light" | "dark";
  colorFormat: ColorExportFormat;
}) {
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const tokens = deriveThemeModeTokens(config, mode);
  const pairs = evaluateContrastPairs(tokens);
  const aaPassCount = pairs.filter((p) => p.passAA).length;
  const radius = resolveRadiusMetrics(config);

  const sections = [
    {
      title: "Core & Brand",
      items: [
        { key: "background", label: "Background", fgKey: "foreground" },
        { key: "foreground", label: "Foreground", fgKey: "background" },
        { key: "primary", label: "Primary", fgKey: "primary-foreground" },
        { key: "secondary", label: "Secondary", fgKey: "secondary-foreground" },
        { key: "accent", label: "Accent", fgKey: "accent-foreground" },
        { key: "destructive", label: "Destructive", fgKey: "destructive-foreground" },
      ],
    },
    {
      title: "Surfaces & Chrome",
      items: [
        { key: "card", label: "Card", fgKey: "card-foreground" },
        { key: "popover", label: "Popover", fgKey: "popover-foreground" },
        { key: "muted", label: "Muted", fgKey: "muted-foreground" },
        { key: "border", label: "Border", fgKey: "foreground" },
        { key: "input", label: "Input", fgKey: "foreground" },
        { key: "sidebar", label: "Sidebar", fgKey: "sidebar-foreground" },
      ],
    },
    {
      title: "Status & Charts",
      items: [
        { key: "info", label: "Info", fgKey: "info-foreground" },
        { key: "success", label: "Success", fgKey: "success-foreground" },
        { key: "warning", label: "Warning", fgKey: "warning-foreground" },
        { key: "chart-1", label: "Chart 1", fgKey: "primary-foreground" },
        { key: "chart-2", label: "Chart 2", fgKey: "primary-foreground" },
        { key: "chart-3", label: "Chart 3", fgKey: "primary-foreground" },
        { key: "chart-4", label: "Chart 4", fgKey: "primary-foreground" },
        { key: "chart-5", label: "Chart 5", fgKey: "primary-foreground" },
      ],
    },
  ];

  async function copyColor(key: string, formatted: string) {
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedToken(key);
      window.setTimeout(() => {
        setCopiedToken((c) => (c === key ? null : c));
      }, 1500);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border bg-card px-5 py-4 shadow-card">
        <div>
          <h2 className="m-0 text-base font-semibold text-card-foreground">
            {config.name || "Custom Voidmix Theme"} · {mode} palette
          </h2>
          <p className="m-0 text-xs text-muted-foreground">
            Click any swatch to copy its {colorFormat.toUpperCase()} value · {aaPassCount}/
            {pairs.length} semantic pairs pass WCAG AA
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={aaPassCount === pairs.length ? "success" : "warning"}>
            {aaPassCount}/{pairs.length} AA
          </Badge>
          <Badge>{radius.radius} radius</Badge>
        </div>
      </div>

      {sections.map((section) => (
        <div key={section.title} className="space-y-2.5">
          <h3 className="m-0 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {section.title}
          </h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {section.items.map((item) => {
              const rawHex = tokens[item.key];
              const formatted = formatColorValue(rawHex, colorFormat);
              const isCopied = copiedToken === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => copyColor(item.key, formatted)}
                  className={`flex cursor-pointer flex-col overflow-hidden rounded-control border border-border bg-card text-left shadow-xs transition-colors hover:border-input ${focus}`}
                >
                  <div
                    className="flex items-center justify-between px-3 py-2"
                    style={{
                      height: 52,
                      backgroundColor: rawHex,
                      color: tokens[item.fgKey] ?? tokens.foreground,
                    }}
                  >
                    <span className="text-xs font-semibold">{item.label}</span>
                    <HugeiconsIcon
                      icon={isCopied ? CheckmarkCircle02Icon : Copy01Icon}
                      size={13}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="space-y-0.5 px-2.5 py-2">
                    <div className="font-mono text-[11px] font-medium text-foreground">
                      --{item.key}
                    </div>
                    <div className="truncate font-mono text-[10px] text-muted-foreground">
                      {isCopied ? "Copied!" : formatted}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {/* Typography & Elevation Specimen */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-panel border border-border bg-card p-5 shadow-card">
          <div className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Typography specimen
          </div>
          <div className="space-y-2">
            <div>
              <div className="text-[10px] font-mono text-muted-foreground">
                --font-sans · {FONT_SCALE[config.font ?? "geist"].label}
              </div>
              <div className="text-lg font-semibold text-card-foreground">
                Build agent workflows people can review.
              </div>
            </div>
            <div>
              <div className="text-[10px] font-mono text-muted-foreground">
                --font-serif · {SERIF_FONT_SCALE[config.serifFont ?? "georgia"].label}
              </div>
              <div
                className="text-base text-card-foreground"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                Editorial notes, citations, and long-form summaries stay clear and calm.
              </div>
            </div>
            <div>
              <div className="text-[10px] font-mono text-muted-foreground">
                --font-mono · {MONO_FONT_SCALE[config.monoFont ?? "ibm"].label}
              </div>
              <div className="font-mono text-xs text-muted-foreground">
                bunx shadcn@latest add https://ui.voidmix.com/r/theme/custom.json
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-panel border border-border bg-card p-5 shadow-card">
          <div className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Elevation & radius specimen
          </div>
          <div className="grid grid-cols-3 gap-3 pt-1">
            {(
              [
                ["XS", "shadow-xs", "var(--radius-control)"],
                ["Card", "shadow-card", "var(--radius-panel)"],
                ["Float", "shadow-float", "var(--radius-panel)"],
              ] as const
            ).map(([label, shadowCls, rad]) => (
              <div
                key={label}
                className={`flex flex-col items-center justify-center border border-border bg-background p-3 text-center ${shadowCls}`}
                style={{ height: 84, borderRadius: rad }}
              >
                <span className="text-xs font-semibold text-foreground">{label}</span>
                <span className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                  {shadowCls}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function WorkspacePreview({ config, mode }: { config: CustomThemeInput; mode: "light" | "dark" }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const element = frame.current;
    function sync() {
      const html = element?.contentDocument?.documentElement;
      if (!html) return;
      html.dataset.theme = mode;
      const style = buildCustomThemePreviewStyle(config, mode);
      Object.assign(html.style, {
        fontFamily: style.fontFamily,
        letterSpacing: style.letterSpacing,
      });
      for (const key of ["--radius-button", "--radius-field", "--radius-card"])
        if (!(key in style)) html.style.removeProperty(key);
      for (const [key, value] of Object.entries(style))
        if (key.startsWith("--")) html.style.setProperty(key, value);
    }
    sync();
    element?.addEventListener("load", sync);
    return () => element?.removeEventListener("load", sync);
  }, [config, mode]);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <a href="/workspace/" target="_blank" rel="noreferrer" className="underline">
          Open workspace
        </a>
        <a href="/downloads/workspace.zip" download className="underline">
          Download workspace ZIP
        </a>
      </div>
      <iframe
        title="Workspace preview"
        ref={frame}
        src="/workspace/?studio=1"
        className="h-[76dvh] min-h-96 w-full rounded-panel border border-border"
      />
    </div>
  );
}

export function CreateStudioCanvas({
  view,
  config,
  mode,
  colorFormat,
}: {
  view: StudioCanvasView;
  config: CustomThemeInput;
  mode: "light" | "dark";
  colorFormat: ColorExportFormat;
}) {
  const [decision, setDecision] = useState<ApprovalStatus>("pending");
  const [autoMerge, setAutoMerge] = useState(true);
  const [requireReview, setRequireReview] = useState(true);
  const radiusMetrics = resolveRadiusMetrics(config);

  if (view === "workspace") return <WorkspacePreview config={config} mode={mode} />;
  if (view === "palette") {
    return <ColorPaletteView config={config} mode={mode} colorFormat={colorFormat} />;
  }

  if (view === "dual") {
    return (
      <div className="mx-auto grid w-full max-w-5xl items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_340px]">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="m-0 text-sm font-semibold text-foreground">Web · @voidmix/ui</h2>
              <p className="m-0 text-xs text-muted-foreground">
                Base UI + Tailwind v4 semantic tokens
              </p>
            </div>
            <Badge tone="info">shadcn registry</Badge>
          </div>

          <div className="rounded-panel border border-border bg-card p-5 shadow-card">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="text-base font-semibold text-card-foreground">
                  {config.name || "Custom Voidmix Theme"}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <HugeiconsIcon icon={GitBranchIcon} size={13} aria-hidden="true" />
                  <span className="font-mono">release/v0.2.0</span>
                </div>
              </div>
              <Badge tone="success">24 checks passed</Badge>
            </div>

            <ApprovalCard
              title="Merge release #418 to production?"
              description="All verification gates passed. Approving deploys static assets and edge worker."
              details={[
                { label: "Repository", value: "voidmix/ui" },
                { label: "Font", value: FONT_SCALE[config.font ?? "geist"].label },
                {
                  label: "Geometry",
                  value: `${radiusMetrics.radius} · ${DENSITY_SCALE[config.density].label}`,
                },
              ]}
              status={decision}
              allowAlways={false}
              shortcuts={false}
              approveLabel="Approve & deploy"
              denyLabel="Request changes"
              onApprove={() => setDecision("approved")}
              onDeny={() => setDecision("denied")}
            />
            {decision !== "pending" && (
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                onClick={() => setDecision("pending")}
              >
                Reset decision
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="m-0 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <HugeiconsIcon icon={SmartPhone01Icon} size={15} aria-hidden="true" />
                React Native · @voidmix/ui-native
              </h2>
              <p className="m-0 text-xs text-muted-foreground">
                Parity light/dark palette for iOS & Android
              </p>
            </div>
          </div>
          <NativePhoneMockup config={config} mode={mode} />
        </div>
      </div>
    );
  }

  if (view === "components") {
    return (
      <div className="mx-auto grid w-full max-w-5xl gap-5 md:grid-cols-2">
        <div className="space-y-4 rounded-panel border border-border bg-card p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="m-0 text-sm font-semibold text-card-foreground">Buttons & density</h2>
            <span className="font-mono text-[11px] text-muted-foreground">
              {DENSITY_SCALE[config.density].label}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button icon={<HugeiconsIcon icon={SparklesIcon} />}>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Button matchField size="sm">
              Small
            </Button>
            <Button matchField size="md" variant="secondary">
              Medium
            </Button>
            <Button matchField size="lg" variant="secondary">
              Large
            </Button>
          </div>
        </div>

        <div className="space-y-4 rounded-panel border border-border bg-card p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="m-0 text-sm font-semibold text-card-foreground">Status & badges</h2>
            <span className="font-mono text-[11px] text-muted-foreground">
              {radiusMetrics.radius}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>Neutral</Badge>
            <Badge tone="info">Running</Badge>
            <Badge tone="success">Verified</Badge>
            <Badge tone="warning">Needs review</Badge>
            <Badge tone="danger">Blocked</Badge>
          </div>
          <div className="space-y-2.5 border-t border-border pt-3">
            <Switch
              label="Auto-approve low-risk runs"
              description="Skip manual confirmation for read-only tool calls."
              checked={autoMerge}
              onChange={(event) => setAutoMerge(event.target.checked)}
            />
            <Switch
              label="Require diff evidence"
              checked={requireReview}
              onChange={(event) => setRequireReview(event.target.checked)}
            />
          </div>
        </div>

        <div className="space-y-3 rounded-panel border border-border bg-card p-5 shadow-card md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="m-0 text-sm font-semibold text-card-foreground">
                Semantic token strip
              </h2>
              <p className="m-0 text-xs text-muted-foreground">
                Elevation:{" "}
                {config.shadowConfig ? "Custom" : SHADOW_SCALE[config.shadow ?? "soft"].label} ·
                Font: {FONT_SCALE[config.font ?? "geist"].label}
              </p>
            </div>
            <Dialog
              title="Scoped overlay preview"
              description="Dialogs and menus automatically inherit your custom theme variables."
              trigger={
                <Button variant="secondary" size="sm">
                  Open dialog
                </Button>
              }
            >
              <div className="space-y-2 text-sm text-popover-foreground">
                <p className="m-0 text-muted-foreground">
                  Surface, border, focus ring, and radius tokens stay synchronized across portals.
                </p>
                <div className="flex items-center gap-2 text-xs text-success">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} aria-hidden="true" />
                  WCAG foreground contrast checked automatically
                </div>
              </div>
            </Dialog>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            {(
              [
                ["Background", "bg-background text-foreground"],
                ["Card", "bg-card text-card-foreground"],
                ["Primary", "bg-primary text-primary-foreground"],
                ["Accent", "bg-accent text-accent-foreground"],
                ["Muted", "bg-muted text-muted-foreground"],
                ["Sidebar", "bg-sidebar text-sidebar-foreground"],
              ] as const
            ).map(([label, cls]) => (
              <div
                key={label}
                className={`flex h-16 flex-col justify-between rounded-control border border-border p-2.5 text-xs font-medium ${cls}`}
              >
                <span>{label}</span>
                <span className="font-mono text-[10px] opacity-75">--{label.toLowerCase()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Default: "console" (Agent Console multi-component canvas + live Chart tokens preview)
  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      {/* Top workspace bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border bg-card px-5 py-4 shadow-card">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="m-0 text-base font-semibold tracking-tight text-card-foreground">
              {config.name || "Custom Voidmix Theme"}
            </h2>
            <Badge tone="success">Healthy</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-mono">
              <HugeiconsIcon icon={GitBranchIcon} size={13} aria-hidden="true" />
              canary · #418
            </span>
            <span>·</span>
            <span>{FONT_SCALE[config.font ?? "geist"].label}</span>
            <span>·</span>
            <span>{radiusMetrics.radius} radius</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Dialog
            title="Verification trace"
            description="Automated checks executed before deployment."
            trigger={<Button variant="secondary">Inspect trace</Button>}
          >
            <ul className="m-0 grid list-none gap-2 p-0 text-sm text-popover-foreground">
              {[
                "Typecheck & catalog metadata (307 entries)",
                "Web + React Native token parity (47 light / 47 dark)",
                "Edge Worker bundle & smoke check",
              ].map((step) => (
                <li key={step} className="flex items-center gap-2">
                  <HugeiconsIcon
                    icon={CheckmarkCircle02Icon}
                    size={16}
                    className="shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </Dialog>
          <Button icon={<HugeiconsIcon icon={SparklesIcon} />}>Run workflow</Button>
        </div>
      </div>

      {/* Main grid: Approval flow + Metrics & Controls */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)]">
        <div className="space-y-4 rounded-panel border border-border bg-card p-5 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Human-in-the-loop gate
            </span>
            <Badge
              tone={
                decision === "approved" ? "success" : decision === "denied" ? "danger" : "warning"
              }
            >
              {decision === "approved"
                ? "Approved"
                : decision === "denied"
                  ? "Changes requested"
                  : "Awaiting review"}
            </Badge>
          </div>

          <ApprovalCard
            title="Publish edge deployment to ui.voidmix.com?"
            description="Bundle verified with zero regressions across all 307 catalog entries."
            details={[
              { label: "Target", value: "Cloudflare Workers" },
              { label: "Static assets", value: "3,821 files" },
              { label: "Checks", value: "4 / 4 suites passed" },
            ]}
            status={decision}
            allowAlways={false}
            shortcuts={false}
            approveLabel="Approve deployment"
            denyLabel="Hold release"
            onApprove={() => setDecision("approved")}
            onDeny={() => setDecision("denied")}
          />

          {decision !== "pending" && (
            <Button variant="ghost" size="sm" onClick={() => setDecision("pending")}>
              Reset example
            </Button>
          )}
        </div>

        <div className="space-y-5">
          {/* Metrics row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-panel border border-border bg-card p-4 shadow-xs">
              <div className="text-xs text-muted-foreground">Pass rate</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight text-card-foreground">
                99.4%
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full w-[94%] rounded-full bg-primary" />
              </div>
            </div>
            <div className="rounded-panel border border-border bg-card p-4 shadow-xs">
              <div className="text-xs text-muted-foreground">Edge TTFB</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight text-card-foreground">
                28 ms
              </div>
              <div className="mt-2 text-[11px] font-medium text-accent-foreground">
                <span className="rounded bg-accent px-1.5 py-0.5">-14% vs last week</span>
              </div>
            </div>
          </div>

          {/* Policy controls */}
          <div className="space-y-3.5 rounded-panel border border-border bg-card p-4 shadow-card">
            <div className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Guardrails
            </div>
            <Switch
              label="Auto-merge verified PRs"
              description="Merge automatically once all checks stay green."
              checked={autoMerge}
              onChange={(event) => setAutoMerge(event.target.checked)}
            />
            <Switch
              label="Require human approval"
              description="Pause production deploys until an owner confirms."
              checked={requireReview}
              onChange={(event) => setRequireReview(event.target.checked)}
            />
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
              <Button size="sm" variant="secondary">
                Save policy
              </Button>
              <Button size="sm" variant="ghost">
                View audit log
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Chart Tokens card */}
      <div className="space-y-3 rounded-panel border border-border bg-card p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="m-0 text-sm font-semibold text-card-foreground">
              Agent throughput (7 days)
            </h3>
            <p className="m-0 text-xs text-muted-foreground">
              Live preview bound to --chart-1 through --chart-5
            </p>
          </div>
          <div className="flex items-center gap-1.5" aria-label="Chart palette strip">
            {([1, 2, 3, 4, 5] as const).map((n) => (
              <span
                key={n}
                title={`--chart-${n}`}
                className="rounded-full border border-border"
                style={{ width: 12, height: 12, backgroundColor: `var(--chart-${n})` }}
              />
            ))}
          </div>
        </div>
        <AreaChart
          data={CHART_DATA}
          index="day"
          series={["approved", "automated", "escalated"]}
          config={{
            approved: { label: "Approved", color: "var(--chart-1)" },
            automated: { label: "Automated", color: "var(--chart-2)" },
            escalated: { label: "Escalated", color: "var(--chart-3)" },
          }}
          height={180}
          showYAxis
        />
      </div>
    </div>
  );
}
