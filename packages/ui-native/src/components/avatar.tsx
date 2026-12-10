import { Children, useState, type ReactNode } from "react";
import { Image, View, type ViewProps } from "react-native";
import { cn } from "../lib/utils";
import { useVoidmixTheme } from "../theme";
import { Text } from "./text";

export type AvatarSize = 20 | 24 | 32 | 40;
export type AvatarStatus = "online" | "away" | "busy";

export type AvatarProps = Omit<ViewProps, "children"> & {
  name?: string;
  src?: string;
  size?: AvatarSize;
  shape?: "circle" | "square";
  status?: AvatarStatus;
  kind?: "person" | "agent";
};

const LIGHT_HUES = [
  { bg: "#dbeafe", fg: "#1e40af" },
  { bg: "#dcfce7", fg: "#166534" },
  { bg: "#fef3c7", fg: "#92400e" },
  { bg: "#ffedd5", fg: "#9a3412" },
  { bg: "#fce7f3", fg: "#9d174d" },
  { bg: "#ede9fe", fg: "#5b21b6" },
] as const;

const DARK_HUES = [
  { bg: "#1e3a5f", fg: "#93c5fd" },
  { bg: "#143825", fg: "#86efac" },
  { bg: "#3b2c10", fg: "#fcd34d" },
  { bg: "#3b2214", fg: "#fdba74" },
  { bg: "#3d1a2e", fg: "#f9a8d4" },
  { bg: "#2e1f4d", fg: "#c4b5fd" },
] as const;

const SQUARE_RADIUS: Record<AvatarSize, number> = {
  20: 5,
  24: 6,
  32: 8,
  40: 10,
};

const FONT_SIZE: Record<AvatarSize, number> = {
  20: 9,
  24: 10,
  32: 12,
  40: 14,
};

const DOT_SIZE: Record<AvatarSize, number> = {
  20: 6,
  24: 7,
  32: 9,
  40: 10,
};

export function getAvatarInitials(name?: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function hashName(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function Avatar({
  name,
  src,
  size = 32,
  shape,
  status,
  kind = "person",
  className,
  style,
  ...props
}: AvatarProps) {
  const theme = useVoidmixTheme();
  const [imageError, setImageError] = useState(false);

  const resolvedShape = shape ?? (kind === "agent" ? "square" : "circle");
  const radius = resolvedShape === "circle" ? size / 2 : SQUARE_RADIUS[size];
  const palette = theme.dark ? DARK_HUES : LIGHT_HUES;
  const hue = palette[hashName(name ?? kind) % palette.length];
  const showImage = Boolean(src) && !imageError;

  const statusColor =
    status === "online"
      ? theme.colors.success
      : status === "away"
        ? theme.colors.warning
        : status === "busy"
          ? theme.colors.destructive
          : undefined;

  const dotSize = DOT_SIZE[size];

  return (
    <View
      {...props}
      accessibilityRole="image"
      accessibilityLabel={name ?? (kind === "agent" ? "Agent avatar" : "User avatar")}
      className={cn("relative shrink-0 items-center justify-center", className)}
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: showImage ? theme.colors.muted : hue.bg,
        },
        style,
      ]}
    >
      {showImage ? (
        <Image
          source={{ uri: src }}
          onError={() => setImageError(true)}
          style={{ width: size, height: size, borderRadius: radius }}
        />
      ) : (
        <Text
          className="font-semibold"
          style={{
            color: hue.fg,
            fontSize: FONT_SIZE[size],
            lineHeight: FONT_SIZE[size] + 2,
          }}
        >
          {kind === "agent" && !name ? "AI" : getAvatarInitials(name)}
        </Text>
      )}

      {statusColor && (
        <View
          className="absolute -right-0.5 -bottom-0.5 rounded-full"
          style={{
            width: dotSize,
            height: dotSize,
            backgroundColor: statusColor,
            borderWidth: 1.5,
            borderColor: theme.colors.card,
          }}
        />
      )}
    </View>
  );
}

export type AvatarGroupProps = ViewProps & {
  max?: number;
  size?: AvatarSize;
  children?: ReactNode;
};

export function AvatarGroup({
  max = 4,
  size = 32,
  className,
  children,
  ...props
}: AvatarGroupProps) {
  const theme = useVoidmixTheme();
  const items = Children.toArray(children).filter(Boolean);
  const visible = items.slice(0, max);
  const overflow = items.length - visible.length;
  const overlap = Math.round(size * 0.25);

  return (
    <View {...props} className={cn("flex-row items-center", className)}>
      {visible.map((child, idx) => (
        <View
          key={idx}
          style={{
            marginLeft: idx === 0 ? 0 : -overlap,
            borderRadius: size / 2,
            borderWidth: 2,
            borderColor: theme.colors.card,
          }}
        >
          {child}
        </View>
      ))}
      {overflow > 0 && (
        <View
          className="items-center justify-center rounded-full bg-muted"
          style={{
            width: size,
            height: size,
            marginLeft: -overlap,
            borderWidth: 2,
            borderColor: theme.colors.card,
          }}
        >
          <Text
            tabular
            className="font-medium text-muted-foreground"
            style={{ fontSize: FONT_SIZE[size], lineHeight: FONT_SIZE[size] + 2 }}
          >
            +{overflow}
          </Text>
        </View>
      )}
    </View>
  );
}
