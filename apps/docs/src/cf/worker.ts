import { handleMcpRequest } from "./mcp";
import { handleCustomThemeRegistry, handleThemesApi } from "./themes";
import type { CloudflareWorkerEnv } from "./types";

export default {
  async fetch(request: Request, env: CloudflareWorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/healthz" && (request.method === "GET" || request.method === "HEAD")) {
      const headers = new Headers({
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      });
      if (__VOIDMIX_REVISION__) headers.set("x-voidmix-ui-revision", __VOIDMIX_REVISION__);
      return new Response(request.method === "HEAD" ? null : "ok", { headers });
    }

    if (url.pathname === "/mcp") {
      return handleMcpRequest(request, env);
    }

    if (url.pathname === "/api/themes" || url.pathname.startsWith("/api/themes/")) {
      return handleThemesApi(request, env);
    }

    if (url.pathname.startsWith("/r/theme/")) {
      const customTheme = await handleCustomThemeRegistry(request, env);
      if (customTheme) return customTheme;
    }

    if (url.pathname.startsWith("/r/") || url.pathname.startsWith("/llms/")) {
      return new Response("Not found\n", {
        status: 404,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status !== 404) return assetResponse;
    const fallback = await env.ASSETS.fetch(new Request(new URL("/index.html", url), request));
    return new Response(fallback.body, {
      status: 404,
      headers: fallback.headers,
    });
  },
};
