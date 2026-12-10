import type { ComponentProps, ComponentType } from "react";
import {
  ActivityIndicator as RNWActivityIndicator,
  Animated as RNWAnimated,
  Easing,
  Image as RNWImage,
  Modal as RNWModal,
  Platform,
  Pressable as RNWPressable,
  ScrollView as RNWScrollView,
  StyleSheet,
  Text as RNWText,
  TextInput as RNWTextInput,
  View as RNWView,
  useColorScheme,
} from "react-native-web";

type ClassNameProps = { className?: string; style?: unknown };

function toRnwClassName(className?: string) {
  return className ? { $$css: true, tailwind: className } : undefined;
}

function withClassName<T extends ComponentType<any>>(Component: T) {
  function Wrapped({ className, style, ...props }: ComponentProps<T> & ClassNameProps) {
    const mergedStyle =
      typeof style === "function"
        ? (state: unknown) => [toRnwClassName(className), style(state)]
        : [toRnwClassName(className), style];
    return <Component {...(props as any)} style={mergedStyle} />;
  }
  Wrapped.displayName = `RnwBridge(${Component.displayName ?? Component.name ?? "Component"})`;
  return Wrapped;
}

export const View = withClassName(RNWView);
export const Text = withClassName(RNWText);
export const Pressable = withClassName(RNWPressable);
export const TextInput = withClassName(RNWTextInput);
export const ScrollView = withClassName(RNWScrollView);
export const ActivityIndicator = withClassName(RNWActivityIndicator);
export const Image = withClassName(RNWImage);
export const Modal = RNWModal;

export const Animated = {
  ...RNWAnimated,
  View: withClassName(RNWAnimated.View),
  Text: withClassName(RNWAnimated.Text),
  ScrollView: withClassName(RNWAnimated.ScrollView),
};

export { Easing, Platform, StyleSheet, useColorScheme };
