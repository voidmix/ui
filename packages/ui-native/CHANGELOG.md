# @voidmix/ui-native

## 0.0.3

### Patch Changes

- Ship precompiled ESM (`dist/*.js`) and TypeScript declarations (`dist/*.d.ts`) in the published package for zero-config Metro, Expo, and Node.js ESM compatibility.

## 0.0.2

### Minor changes

- Added 10 React Native components: `ChatComposer`, `ThinkingLoader`, `ProgressTracker`, `ChangeSummary`, `SegmentedControl`, `BottomSheet`, `Avatar` (`AvatarGroup`), `EmptyState`, `Skeleton`, and `Toast`.
- Aligned `Button`, `TextField`, `Switch`, and `Checkbox` sizing with `@voidmix/ui` (`touch`: `32/36/40px`, `compact`: `24/28/32px`).

## 0.0.1

### Initial release

- Added `@voidmix/ui-native` React Native component library powered by Uniwind and Tailwind CSS v4.
- Added six-dimension Voidmix UI tokens (`colors`, `surfaces`, `tones`, `geometry`, `density`, `elevation`, `interaction`, `motion`, and `agent` recipes) with exact hex parity against `@voidmix/ui/theme.css`.
- Added Uniwind stylesheets (`@voidmix/ui-native/styles.css`, `@voidmix/ui-native/theme.css`, `@voidmix/ui-native/palettes.css`) supporting `light`, `dark`, `lagoon-light`, `lagoon-dark`, `iris-light`, and `iris-dark`.
- Added `VoidmixNativeProvider`, `useVoidmixTheme`, `useVoidmixThemeControls`, and `useHaptics`.
- Added core primitives and agent workflows: `ApprovalCard`, `Badge`, `Button`, `Card` (`CardHeader`, `CardContent`, `CardFooter`), `Checkbox`, `ListGroup`, `ListRow`, `Separator`, `Spinner`, `Switch`, `Text`, and `TextField`.
