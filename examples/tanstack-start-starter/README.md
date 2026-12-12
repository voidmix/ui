# Voidmix UI with TanStack Start

This standalone React 19 example renders an approval inbox on the server. It installs Voidmix UI from npm and can run outside this repository.

## Start the app

Use Node.js 22.22 or later. Run these commands in this directory.

```bash
npm install
npm run dev
```

Open the URL printed by Vite. Approve one request and deny the other, then choose **Reset demo** to review them again. The requests are sample data. Decisions only update local React state and never trigger external actions.

Choose **Dark** and reload the page. The choice persists in a cookie. Choose **System** to follow your device settings.

## Production

```bash
npm run build
npm start
```

Vite generates `src/routeTree.gen.ts` during development and builds. The build checks application types after route generation. Nitro serves the production app from `.output/server/index.mjs` on port 3000 by default. Set `NITRO_PORT` to change the port.

## Adapt the starter

- [vite.config.ts](./vite.config.ts) registers the Voidmix scanner, Tailwind CSS v4, TanStack Start, React and the Nitro Node server preset.
- [src/styles.css](./src/styles.css) loads Tailwind and the Voidmix theme once. The scanner follows static component imports.
- [src/routes/__root.tsx](./src/routes/__root.tsx) reads the request cookie in a server function and passes the theme to both the HTML element and the TanStack theme provider. The page response is private because the markup depends on the cookie.
- [src/routes/index.tsx](./src/routes/index.tsx) loads two requests and controls each `ApprovalCard` by request ID. For live data, replace the sample loader and persist decisions on the server before updating the card.

From the repository root, `bun run test:tanstack-start` builds a temporary copy against the local UI package and checks SSR, browser interactions and theme persistence with Playwright Chromium.
