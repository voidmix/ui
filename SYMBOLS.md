# Symbols and legacy icons

[Maintainer guides](README.md#maintainer-guides) · [Symbol implementation](packages/ui/src/symbols.tsx) · [Legacy exports](packages/ui/src/icons/index.ts)

Use `@voidmix/ui/symbols` for icons that need all four styles. Existing consumers can keep their imports from `@voidmix/ui/icons`.

## Render a symbol

```tsx
import { SearchSymbol } from "@voidmix/ui/symbols";

<SearchSymbol aria-label="Search" variant="duotone" size={20} strokeWidth={1.75} />;
```

A symbol without an `aria-label` is decorative. If a button already carries the accessible name, leave the icon unlabeled. For a standalone symbol that conveys meaning, supply an accessible label as shown above.

Each symbol uses its own paths and shares the outline and details across variants. The default `outline` uses strokes. `filled` adds a 55% fill, `duotone` adds an 18% fill and `solid` uses an opaque shape with contrasting details. Set color, size and stroke width directly. Use `animate="hover"`, `animate="press"` or a controlled boolean. These eight shapes keep their orientation in RTL.

## Find a symbol

The library indexes names and keywords in English and Chinese. The table lists the English terms by category.

| Category   | Export           | Search terms          |
| ---------- | ---------------- | --------------------- |
| Navigation | `SearchSymbol`   | search, find          |
| Navigation | `HomeSymbol`     | home, navigation      |
| Navigation | `SettingsSymbol` | settings, preferences |
| Workspace  | `FileSymbol`     | file, document        |
| Workspace  | `ProjectSymbol`  | project, folder       |
| Actions    | `ChatSymbol`     | chat, message         |
| Actions    | `CheckSymbol`    | check, done           |
| Actions    | `KeySymbol`      | key, access           |

## Maintain existing imports

The 18 animated exports keep their original strokes, Motion behavior and `@animate-ui/react` controller. The four variants apply only to the symbols above. Choose direction explicitly for legacy icons. `PanelLeftClose` and `PanelLeftOpen` refer to the physical left side. The `Send` paper plane also keeps its orientation in RTL.

| Animated export | Alias              |
| --------------- | ------------------ |
| Check           | Tick02Icon         |
| Copy01          | Copy01Icon         |
| Delete02        | Delete02Icon       |
| Download01      | Download01Icon     |
| Key01           | Key01Icon          |
| Moon02          | Moon02Icon         |
| Notification01  | Notification01Icon |
| PanelLeftClose  | PanelLeftCloseIcon |
| PanelLeftOpen   | PanelLeftOpenIcon  |
| Refresh         | RefreshIcon        |
| Search01        | Search01Icon       |
| Send            | SendIcon           |
| Settings02      | Settings02Icon     |
| Shield01        | Shield01Icon       |
| Sparkles        | SparklesIcon       |
| Sun03           | Sun03Icon          |
| Terminal        | TerminalIcon       |
| Zap             | ZapIcon            |

`StaticIcon` uses `@hugeicons/react` with data from `@hugeicons/core-free-icons`. `Search01IconData`, `Delete02IconData` and `Tick02IconData` are static data exports. Other data retains its original name and style.

## Verify a change

The seven starters have no direct imports of legacy animations in their application code. Shared components choose their own icons. The marketing page keeps the graphics from its Hero and FeatureBento blocks.

Run the [symbol tests](packages/ui/tests/symbols.test.tsx) for aliases, variants and accessible names. Use the [isolated consumer build](packages/ui/tests/web-consumer.mjs) to check the cost of a single import.
