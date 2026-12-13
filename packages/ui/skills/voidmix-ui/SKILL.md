---
name: voidmix-ui
description: Use when building React 19 + Tailwind CSS v4 interfaces with @voidmix/ui components, blocks, illustrations, motion primitives, and animated icons.
---

# Voidmix UI

`@voidmix/ui` provides React 19 UI components, blocks, illustrations, motion primitives, and animated icons built on Base UI, Tailwind CSS v4, `@voidmix/themes`, `base-cmdk`, and Motion.

## Setup

1. Install `@voidmix/ui` in a React 19 + Tailwind CSS v4 app.
2. In Vite, register `voidmix()` from `@voidmix/ui/vite` alongside `@tailwindcss/vite`. Import the theme once after Tailwind.

```css
@import "tailwindcss";
@import "@voidmix/ui/theme.css";
```

3. Without the Vite plugin, add `@import "@voidmix/ui/source.css";` after the theme to generate component utilities. For computed module paths, use the full scan.
4. For theme switching (`light` / `dark` / `system`), use `@voidmix/themes`.

## Importing

Prefer subpath imports so bundlers tree-shake unused sections:

- Components: `@voidmix/ui/components/<slug>` (for example `button`, `dialog`, `select`, `combobox`, `command-menu`, `data-table`, `approval-card`, `tree-view`, `drawer`)
- Use `@voidmix/ui/components/form` for native FormData. For typed fields, install `@tanstack/react-form@^1.33.6` and import `AppForm` and `useAppForm` from `@voidmix/ui/integrations/tanstack-form`. Render `<AppForm form={form}>` around `form.AppField` and `form.SubmitButton`. See [TanStack Form](https://ui.voidmix.com/docs/tanstack-form).
- For a complete settings app, TanStack Table v8 or streamed approvals, see [Workspace starter](https://ui.voidmix.com/docs/workspace). Check installed subpaths before using the preview APIs. The editable ZIP includes a local package archive.
- Blocks: `@voidmix/ui/blocks/<slug>`
- Editable blocks and screens are available at `https://ui.voidmix.com/downloads/blocks/<slug>.zip` and `https://ui.voidmix.com/downloads/screens/<slug>.zip`. Extract separately, inspect source.json, review dependencies, and preview with `node add-source.mjs <src-directory>`. Use `--write` to add missing files. Preserve local edits on conflict.
- For standalone projects see [React UI](https://ui.voidmix.com/docs/react) and [Agent UI](https://ui.voidmix.com/docs/agent). Both use `@voidmix/ui`. For a general React project, call `plan_workflow` with `settings` or `product-page`. The product demo uses the local HeroSection preview slot, which is unavailable in `@voidmix/ui@0.2.0`.
- Illustrations: `@voidmix/ui/illustrations/<slug>`
- Motion primitives: `@voidmix/ui/motion/<slug>`
- Animated icons: `@voidmix/ui/icons`
- Shared wrappers: `MotionRoot`, `OverlayContainer`, `OnboardingProvider` from `@voidmix/ui`

## Key Rules

- For production data, supply `onUpload` to Dropzone, `messages` and `onSend` to QuickChat, and `turns` and `onAsk` to RevenueConversationPanel. ApiKeyManager creates local demo records only.

- **Scoped themes and Shadow DOM overlays**: Portaled overlays (`Dialog`, `Popover`, `Select`, `DropdownMenu`, `CommandMenuDialog`, `Tooltip`, `Drawer`, `DatePicker`) mount on `document.body` by default. Wrap any themed subtree or Shadow DOM preview with `<OverlayContainer value={containerRef}>` so overlays stay inside the same theme scope and ShadowRoot.
- **No raw HTML `<select>`**: Always use `@voidmix/ui/components/select`, `combobox`, or `dropdown-menu`.
- **Motion accessibility**: Wrap animated surfaces in `<MotionRoot>` so `prefers-reduced-motion` is respected consistently.
- **Tailwind v4 dark mode**: Scoped themes work via `.dark`, `.light`, `data-theme="dark"`, and `data-theme="light"`. Never write bare `@media (prefers-color-scheme: dark)` overrides that break nested light scopes.

## Reference Discovery

When connected to the Voidmix UI docs site:

- Fetch `/llms.txt` for the complete index of all components, blocks, screens, illustrations, and motion primitives.
- Fetch `/llms/<section>/<slug>.md` (for example `/llms/components/dialog.md`) for full usage code and props tables.

## Application workflows

- Check the installed package exports first. The workspace preview adds controls, layout, calendar, data-view, integrations/sheet and integrations/tanstack-form/schema.
- Use agent/conversation for message branches, agent/transport for SSE or WebSocket clients, agent/workflow for event replay and agent/queue for bounded parallel tasks. Keep decisions and credentials in the host.
- Read /llms/workspace.md for template downloads and optional peers. With the Voidmix stdio MCP server, request list_sources and get_source to inspect a source item before installation. Keep local changes in version control, preview updates, and review any merge conflict manually.
