---
name: voidmix-ui
description: Use when building React 19 + Tailwind CSS v4 interfaces with @voidmix/ui components, blocks, illustrations, motion primitives, and animated icons.
---

# Voidmix UI

`@voidmix/ui` provides React 19 UI components, blocks, illustrations, motion primitives, and animated icons built on Base UI, Tailwind CSS v4, `@voidmix/themes`, `base-cmdk`, and Motion.

## Setup

1. Install `@voidmix/ui` in a React 19 + Tailwind CSS v4 app.
2. Import the theme stylesheet once in your root CSS after Tailwind:

```css
@import "tailwindcss";
@import "@voidmix/ui/theme.css";
```

3. For theme switching (`light` / `dark` / `system`), use `@voidmix/themes`.

## Importing

Prefer subpath imports so bundlers tree-shake unused sections:

- Components: `@voidmix/ui/components/<slug>` (for example `button`, `dialog`, `select`, `combobox`, `command-menu`, `data-table`, `approval-card`, `tree-view`, `drawer`)
- Blocks: `@voidmix/ui/blocks/<slug>`
- Full-page examples live under `apps/docs/src/screens` in the repository. Copy their source, styles, and local dependencies to use them in an app.
- Illustrations: `@voidmix/ui/illustrations/<slug>`
- Motion primitives: `@voidmix/ui/motion/<slug>`
- Animated icons: `@voidmix/ui/icons`
- Shared wrappers: `MotionRoot`, `OverlayContainer`, `OnboardingProvider` from `@voidmix/ui`

## Key Rules

- **Scoped themes and Shadow DOM overlays**: Portaled overlays (`Dialog`, `Popover`, `Select`, `DropdownMenu`, `CommandMenuDialog`, `Tooltip`, `Drawer`, `DatePicker`) mount on `document.body` by default. Wrap any themed subtree or Shadow DOM preview with `<OverlayContainer value={containerRef}>` so overlays stay inside the same theme scope and ShadowRoot.
- **No raw HTML `<select>`**: Always use `@voidmix/ui/components/select`, `combobox`, or `dropdown-menu`.
- **Motion accessibility**: Wrap animated surfaces in `<MotionRoot>` so `prefers-reduced-motion` is respected consistently.
- **Tailwind v4 dark mode**: Scoped themes work via `.dark`, `.light`, `data-theme="dark"`, and `data-theme="light"`. Never write bare `@media (prefers-color-scheme: dark)` overrides that break nested light scopes.

## Reference Discovery

When connected to the Voidmix UI docs site:

- Fetch `/llms.txt` for the complete index of all components, blocks, screens, illustrations, and motion primitives.
- Fetch `/llms/<section>/<slug>.md` (for example `/llms/components/dialog.md`) for full usage code and props tables.
