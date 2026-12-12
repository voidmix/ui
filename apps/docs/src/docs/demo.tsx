import { createElement, lazy, type ComponentType, type ReactNode } from "react";
import { exampleModules, type Entry, type PreviewComponent } from "./entries";

const examplePreviews = new Map(
  Object.entries(exampleModules).map(([filename, loader]) => [
    filename.slice("../examples/".length, -4),
    lazy(loader),
  ]),
);

const compactSlugs = new Set([
  "button",
  "avatar",
  "badge",
  "checkbox",
  "combobox",
  "date-picker",
  "dialog",
  "dropdown-menu",
  "form",
  "form-field",
  "icon-button",
  "kbd",
  "number-input",
  "popover",
  "rating",
  "scroll-area",
  "segmented-control",
  "select",
  "separator",
  "skeleton",
  "spinner",
  "switch",
  "text-area",
  "text-field",
  "time-picker",
  "tooltip",
]);

export function isCompactDemo(slug: string) {
  return compactSlugs.has(slug);
}

export function Demo({
  entry,
  component,
  ScreenCommands,
}: {
  entry: Entry;
  component?: PreviewComponent;
  ScreenCommands?: ComponentType<{ children: ReactNode }>;
}) {
  const slug = entry.slug;
  const Sample = component ?? examplePreviews.get(slug);
  const width =
    entry.section === "screens"
      ? ""
      : entry.section === "blocks"
        ? "max-w-[1040px]"
        : entry.section === "motion" || entry.section === "illustrations"
          ? "max-w-3xl"
          : isCompactDemo(slug)
            ? "max-w-md"
            : "max-w-[820px]";
  const within =
    entry.section === "screens"
      ? "flex min-h-0 w-full flex-1 flex-col [&>.ui-as-app]:flex-1"
      : entry.section === "motion" || entry.section === "illustrations"
        ? "grid min-h-64 grid-cols-1 content-center"
        : "py-3";

  const sample = Sample && createElement(Sample);
  return (
    <div className={`mx-auto min-w-0 ${width} ${within}`}>
      {ScreenCommands ? <ScreenCommands>{sample}</ScreenCommands> : sample}
    </div>
  );
}
