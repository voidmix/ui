import { RootProvider } from "@fumadocs/base-ui/provider/tanstack";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import "../app.css";
import { DocsNotFound } from "../docs/not-found";
import { PaletteProvider } from "../docs/palette-provider";
import { DocsSearchDialog } from "../docs/search";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Voidmix UI · Base UI + Tailwind v4" },
    ],
    links: [{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
  }),
  notFoundComponent: DocsNotFound,
  component: RootDocument,
});

function RootDocument() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="flex min-h-dvh flex-col bg-background text-foreground antialiased">
        <RootProvider
          search={{
            SearchDialog: DocsSearchDialog,
          }}
        >
          <PaletteProvider>
            <Outlet />
          </PaletteProvider>
        </RootProvider>
        <Scripts />
      </body>
    </html>
  );
}
