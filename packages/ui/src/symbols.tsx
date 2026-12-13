import type { SVGProps } from "react";
export type SymbolVariant = "outline" | "filled" | "solid" | "duotone";
export type SymbolProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  size?: number;
  variant?: SymbolVariant;
  animate?: "hover" | "press" | boolean;
};
function symbol(shape: string, detail: string) {
  return function SymbolIcon({
    size = 20,
    variant = "outline",
    animate,
    className,
    strokeWidth = 1.75,
    ...props
  }: SymbolProps) {
    const solid = variant === "solid";
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        aria-hidden={props["aria-label"] ? undefined : true}
        role={props["aria-label"] ? "img" : undefined}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={[
          className,
          animate === true
            ? "motion-safe:animate-pulse"
            : animate === "hover"
              ? "motion-safe:transition-transform motion-safe:hover:scale-110"
              : animate === "press"
                ? "motion-safe:transition-transform motion-safe:active:scale-90"
                : "",
        ]
          .filter(Boolean)
          .join(" ")}
        {...props}
      >
        <path
          d={shape}
          fill={variant === "outline" ? "none" : "currentColor"}
          fillOpacity={variant === "duotone" ? 0.18 : variant === "filled" ? 0.55 : 1}
        />
        <path d={detail} stroke={solid ? "var(--background, white)" : "currentColor"} />
      </svg>
    );
  };
}
export const SearchSymbol = /* @__PURE__ */ symbol(
  "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  "M6.5 10a3.5 3.5 0 0 1 3.5-3.5",
);
export const ChatSymbol = /* @__PURE__ */ symbol(
  "M7 4h10q4 0 4 4v6q0 4-4 4H9l-5 3 1-4q-2-1-2-4V8q0-4 4-4Z",
  "M8 9h8m-8 4h5",
);
export const FileSymbol = /* @__PURE__ */ symbol("M5 3h9l5 5v13H5Z", "M14 4v5h4M9 13h6m-6 4h4");
export const CheckSymbol = /* @__PURE__ */ symbol(
  "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0",
  "m8 12 3 3 5-6",
);
export const SettingsSymbol = /* @__PURE__ */ symbol(
  "M12 2 21 7v10l-9 5-9-5V7Z",
  "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
);
export const ProjectSymbol = /* @__PURE__ */ symbol("M3 5h7l2 3h9v12H3Z", "M7 13h10m-10 3h6");
export const KeySymbol = /* @__PURE__ */ symbol(
  "M14 4a6 6 0 1 1-2 11l-2 2H8v2H6v2H3v-4l6-6a6 6 0 0 1 5-7Z",
  "M16 8h.1",
);
export const HomeSymbol = /* @__PURE__ */ symbol("M3 10l9-7 9 7v11H3Z", "M10 20v-6h4v6");
