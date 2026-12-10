import { cva } from "class-variance-authority";
import { Platform, Text as RNText, type TextProps as RNTextProps } from "react-native";
import { cn } from "../lib/utils";
import type { TypographyVariant } from "../tokens";

export type TextTone =
  | "default"
  | "muted"
  | "primary"
  | "primaryForeground"
  | "accent"
  | "info"
  | "success"
  | "warning"
  | "destructive";

export type TextProps = RNTextProps & {
  variant?: TypographyVariant;
  tone?: TextTone;
  tabular?: boolean;
};

const textVariants = cva("include-font-padding-false", {
  variants: {
    variant: {
      display: "text-[28px] leading-[34px] font-bold tracking-[-0.5px]",
      title: "text-[21px] leading-[28px] font-bold tracking-[-0.3px]",
      heading: "text-[16px] leading-[22px] font-semibold tracking-[-0.15px]",
      body: "text-[14px] leading-[20px] font-normal",
      label: "text-[13px] leading-[18px] font-medium",
      caption: "text-[12px] leading-[16px] font-normal",
      micro: "text-[11px] leading-[14px] font-medium",
      mono: "text-[12px] leading-[18px] font-normal",
    },
    tone: {
      default: "text-foreground",
      muted: "text-muted-foreground",
      primary: "text-primary",
      primaryForeground: "text-primary-foreground",
      accent: "text-accent-foreground",
      info: "text-info",
      success: "text-success",
      warning: "text-warning",
      destructive: "text-destructive",
    },
  },
  defaultVariants: {
    variant: "body",
    tone: "default",
  },
});

const MONO_FONT = Platform.OS === "ios" ? "Menlo" : "monospace";

export function Text({
  variant = "body",
  tone = "default",
  tabular = false,
  className,
  style,
  ...props
}: TextProps) {
  return (
    <RNText
      {...props}
      className={cn(textVariants({ variant, tone }), className)}
      style={[
        variant === "mono" ? { fontFamily: MONO_FONT } : undefined,
        tabular ? { fontVariant: ["tabular-nums"] } : undefined,
        style,
      ]}
    />
  );
}
