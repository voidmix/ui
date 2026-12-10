# `@voidmix/ui-native`

React Native UI components and AI agent workflows built with **Uniwind** and **Tailwind CSS v4**, sharing the Voidmix design language and token system with `@voidmix/ui`.

Browse live interactive docs and previews at [ui.voidmix.com/docs/native](https://ui.voidmix.com/docs/native).

## Install

```bash
bun add @voidmix/ui-native uniwind tailwindcss
# or
npm install @voidmix/ui-native uniwind tailwindcss
```

## Setup (Expo / Metro + Uniwind)

### 1. Configure `metro.config.js`

```js
const { getDefaultConfig } = require("expo/metro-config");
const { withUniwindConfig } = require("uniwind/metro");

const config = getDefaultConfig(__dirname);

module.exports = withUniwindConfig(config, {
  cssEntryFile: "./src/global.css",
  dtsFile: "./src/uniwind-types.d.ts",
  // Optional: enable Lagoon and Iris palettes
  extraThemes: ["lagoon-light", "lagoon-dark", "iris-light", "iris-dark"],
});
```

### 2. Import `@voidmix/ui-native/styles.css` in `src/global.css`

```css
@import "tailwindcss";
@import "uniwind";
@import "@voidmix/ui-native/styles.css";

/* Optional palettes */
@import "@voidmix/ui-native/palettes.css";
```

Import `./global.css` once inside your root layout (for example `src/app/_layout.tsx` in Expo Router).

### 3. Render components

Components work with zero provider via `useColorScheme()`. Wrap your app in `VoidmixNativeProvider` when you want controlled theme switching, palette presets (`default | lagoon | iris`), density modes (`touch | compact`), or a haptics adapter:

```tsx
import "./global.css";
import * as Haptics from "expo-haptics";
import { ApprovalCard, VoidmixNativeProvider } from "@voidmix/ui-native";

export function App() {
  return (
    <VoidmixNativeProvider
      defaultMode="system"
      defaultPalette="default"
      onHaptic={(intent) => {
        if (intent === "selection" || intent === "toggle") {
          void Haptics.selectionAsync();
        } else if (intent === "destructive") {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } else {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      }}
    >
      <ApprovalCard
        title="Deploy release v0.2"
        description="All checks and size budgets passed."
        risk="medium"
        details={[
          { label: "Target", value: "production" },
          { label: "Commit", value: "8f4c1a2" },
        ]}
        onApprove={() => {}}
        onDeny={() => {}}
      />
    </VoidmixNativeProvider>
  );
}
```

## Included Exports

- **Components (21)**: `ApprovalCard`, `Avatar` (`AvatarGroup`), `Badge`, `BottomSheet`, `Button`, `Card` (`CardHeader`, `CardContent`, `CardFooter`), `ChangeSummary`, `ChatComposer`, `Checkbox`, `EmptyState`, `ListRow` (`ListGroup`), `ProgressTracker`, `SegmentedControl`, `Separator`, `Skeleton`, `Spinner`, `Switch`, `Text`, `TextField`, `ThinkingLoader`, `Toast`
- **Theme**: `VoidmixNativeProvider`, `useVoidmixTheme`, `useVoidmixThemeControls`, `useHaptics`
- **Tokens**: `resolveUiTheme`, `resolveColors`, `resolveTones`, `resolveSurfaces`, `resolveElevation`, `VOIDMIX_LIGHT_COLORS`, `VOIDMIX_DARK_COLORS`, `VOIDMIX_RADIUS`, `VOIDMIX_DENSITY`, `VOIDMIX_TYPOGRAPHY`, `VOIDMIX_INTERACTION`, `VOIDMIX_MOTION`, `AGENT_RISK_TOKENS`, `AGENT_RUN_STATUS_TOKENS`
- **Styles**: `@voidmix/ui-native/styles.css`, `@voidmix/ui-native/theme.css`, `@voidmix/ui-native/palettes.css`

## Related Packages

- [`@voidmix/ui`](https://www.npmjs.com/package/@voidmix/ui) — React 19 Web UI components on Base UI & Tailwind CSS v4
- [`@voidmix/charts`](https://www.npmjs.com/package/@voidmix/charts) — Composable Recharts v3 charts styled with Voidmix semantic tokens

## License

[Apache-2.0](./LICENSE)
