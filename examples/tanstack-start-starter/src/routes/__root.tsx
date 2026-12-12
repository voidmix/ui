import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { getHtmlThemeProps, resolveRequestTheme } from "@voidmix/themes/server";
import { ThemeProvider } from "@voidmix/themes/tanstack";
import "../styles.css";

const getInitialTheme = createServerFn({ method: "GET" }).handler(
  () => resolveRequestTheme(getRequest()).theme ?? "system",
);

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Approval inbox · Voidmix" },
    ],
  }),
  headers: () => ({ "Cache-Control": "private, no-store" }),
  loader: () => getInitialTheme(),
  component: RootDocument,
});

function RootDocument() {
  const theme = Route.useLoaderData();
  const htmlProps = getHtmlThemeProps(theme, { attribute: "data-theme" });

  return (
    <html lang="en" {...htmlProps} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <ThemeProvider initialTheme={theme} storage="cookie" attribute="data-theme">
          <Outlet />
        </ThemeProvider>
        <Scripts />
      </body>
    </html>
  );
}
