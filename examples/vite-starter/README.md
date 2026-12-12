# Voidmix UI Vite Starter

This example uses React 19, Vite, TypeScript, Tailwind CSS v4, `@voidmix/themes`, and `@voidmix/ui`. The starter archive includes `voidmix-ui.tgz`, which npm installs from this directory.

## Run the app

Use Node.js 22.12 or later. Extract the starter archive, then run these commands in the extracted directory.

```bash
npm install
npm run dev
```

Open the address printed by Vite. Edit the workspace name, switch between system, light and dark themes and choose a color palette. Reload to check the saved preferences. The name and palette live in browser storage.

Run `npm run build` to type-check and build the app for production. Run `npm run preview` to view the build.

## Adapt the example

- `src/main.tsx` mounts `@voidmix/themes` (`ThemeProvider` + `useTheme`) and renders the starter settings page with `OverlayContainer`. Replace `loadPreference` and `savePreference` to connect your own store. If a save fails, the dialog keeps the draft for another attempt.
- `src/styles.css` imports Tailwind CSS v4 and `@voidmix/ui/theme.css`.
- `vite.config.ts` registers `voidmix()` from `@voidmix/ui/vite` alongside the React and Tailwind CSS plugins so `@voidmix/ui/theme.css` automatically scans only the Voidmix UI components you import.

From a checkout of the Voidmix UI repository, run `bun run pack:starter` at the repository root to generate the archive in `dist/`.
