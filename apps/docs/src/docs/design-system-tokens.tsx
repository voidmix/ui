import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import Tick01Icon from "@hugeicons/core-free-icons/Tick01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { Button } from "@voidmix/ui/components/button";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";
import { useState, type CSSProperties } from "react";
import { useDesignSystemTheme } from "./design-system-theme";

const sampleStyles = {
  color: { property: "backgroundColor", className: "h-5 w-full rounded-sm border border-border" },
  font: { property: "fontFamily", className: "text-lg leading-6" },
  height: { property: "height", className: "w-1/2 rounded-sm bg-muted" },
  radius: { property: "borderRadius", className: "size-8 border border-input bg-muted" },
  shadow: { property: "boxShadow", className: "size-7 rounded-control bg-card" },
  focus: {
    property: "outlineColor",
    className: "size-6 rounded-control outline-2 outline-offset-2",
  },
} as const;

type Token = readonly [name: string, use: string, kind: keyof typeof sampleStyles];

const tokenGroups = {
  color: [
    ["--background", "Workspace canvas", "color"],
    ["--foreground", "Primary interface text", "color"],
    ["--card", "Panels and cards", "color"],
    ["--popover", "Menus and dialogs", "color"],
    ["--muted-foreground", "Secondary text and labels", "color"],
    ["--primary", "Primary action", "color"],
    ["--primary-foreground", "Text on a primary action", "color"],
    ["--secondary", "Secondary action", "color"],
    ["--secondary-foreground", "Text on a secondary action", "color"],
    ["--input", "Field and outline button borders", "color"],
    ["--accent", "Selected and highlighted surfaces", "color"],
    ["--border", "Dividers and panel edges", "color"],
  ],
  status: [
    ["--info", "Informational text and icons", "color"],
    ["--info-soft", "Informational background", "color"],
    ["--success", "Passed and approved", "color"],
    ["--success-soft", "Success background", "color"],
    ["--warning", "Needs attention or review", "color"],
    ["--warning-soft", "Warning background", "color"],
    ["--destructive", "Failed or destructive", "color"],
    ["--destructive-soft", "Error background", "color"],
  ],
  type: [
    ["--font-sans", "Interface text and headings", "font"],
    ["--font-mono", "Code, paths, and identifiers", "font"],
    ["--spacing-control-sm", "Compact control height", "height"],
    ["--spacing-control-md", "Default control height", "height"],
    ["--spacing-control-lg", "Large control height", "height"],
  ],
  surfaces: [
    ["--radius-control", "Buttons, inputs, and small controls", "radius"],
    ["--radius-panel", "Cards, dialogs, and panels", "radius"],
    ["--shadow-xs", "Light elevation for small controls", "shadow"],
    ["--shadow-card", "Elevation for a panel", "shadow"],
    ["--shadow-float", "Elevation for a floating surface", "shadow"],
    ["--ring", "Visible keyboard focus", "focus"],
  ],
} satisfies Record<string, Token[]>;

type TokenGroup = keyof typeof tokenGroups;

function TokenSample({ name, kind }: { name: string; kind: Token[2] }) {
  const { property, className } = sampleStyles[kind];
  return (
    <span aria-hidden className="grid min-h-8 place-items-center">
      <span className={className} style={{ [property]: `var(${name})` } as CSSProperties}>
        {kind === "font" ? "Aa" : null}
      </span>
    </span>
  );
}

export function DesignSystemTokens() {
  const { appearance, palette } = useDesignSystemTheme();
  const [group, setGroup] = useState<TokenGroup>("color");
  const [copy, setCopy] = useState<{ name: string; ok: boolean }>();

  async function copyToken(name: string) {
    try {
      await navigator.clipboard.writeText(name);
      setCopy({ name, ok: true });
    } catch {
      setCopy({ name, ok: false });
    }
  }

  return (
    <section aria-label="Token reference">
      <div className="mb-3">
        <SegmentedControl
          size="sm"
          aria-label="Token group"
          className="max-sm:[&_[data-slot=segment-option]]:px-1.5 max-sm:[&_[data-slot=segment-option]]:text-xs"
          options={[
            { value: "color", label: "Color" },
            { value: "status", label: "Status" },
            { value: "type", label: "Type & size" },
            { value: "surfaces", label: "Surfaces" },
          ]}
          value={group}
          onChange={setGroup}
        />
      </div>
      <ul
        aria-label="Theme tokens"
        data-theme={appearance}
        data-palette={palette}
        className="divide-y divide-border rounded-panel border border-border bg-card text-card-foreground"
      >
        {tokenGroups[group].map(([name, use, kind]) => {
          const copied = copy?.ok && copy.name === name;
          return (
            <li
              key={name}
              className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-2 sm:grid-cols-[3rem_minmax(10rem,1fr)_minmax(0,1fr)_auto] sm:gap-x-4 sm:px-4"
            >
              <span className="row-span-2 sm:row-span-1">
                <TokenSample name={name} kind={kind} />
              </span>
              <code className="min-w-0 font-mono text-xs font-medium wrap-anywhere">{name}</code>
              <span className="col-start-2 row-start-2 text-xs leading-4 text-muted-foreground sm:col-start-auto sm:row-start-auto sm:text-sm">
                {use}
              </span>
              <Button
                aria-label={`Copy ${name}`}
                title={`Copy ${name}`}
                className="col-start-3 row-span-2 row-start-1 sm:col-start-auto sm:row-span-1"
                variant="ghost"
                size="sm"
                icon={<HugeiconsIcon icon={copied ? Tick01Icon : Copy01Icon} size={15} />}
                onClick={() => void copyToken(name)}
              />
            </li>
          );
        })}
      </ul>
      <p role="status" className={copy?.ok === false ? "mt-2 text-sm text-destructive" : "sr-only"}>
        {copy?.ok === false
          ? "Clipboard unavailable. Select and copy the variable name from the list."
          : copy
            ? `Copied ${copy.name}`
            : ""}
      </p>
    </section>
  );
}
