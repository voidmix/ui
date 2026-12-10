import {
  buildCustomThemeRegistryItem,
  hashCustomThemeId,
  validateCustomThemeInput,
  type CustomThemeInput,
} from "../docs/custom-theme";
import type { CloudflareWorkerEnv } from "./types";

const THEME_ID_PATTERN = /^[a-f0-9]{12}$/;
const KV_PREFIX = "theme:";
const MAX_BODY_BYTES = 8192;

interface StoredThemeRecord {
  id: string;
  theme: CustomThemeInput;
  createdAt: string;
}

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(body, null, 2) + "\n", {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

export function canonicalOrigin(url: URL): string {
  if (url.hostname === "ui.voidmix.com") return "https://ui.voidmix.com";
  return url.origin;
}

export function buildThemeLinks(origin: string, id: string) {
  const registryUrl = `${origin}/r/theme/${id}.json`;
  const shareUrl = `${origin}/create?theme=${id}`;
  return {
    registryUrl,
    shareUrl,
    installCommands: {
      bun: `bunx shadcn@latest add ${registryUrl}`,
      npx: `npx shadcn@latest add ${registryUrl}`,
      pnpm: `pnpm dlx shadcn@latest add ${registryUrl}`,
    },
  };
}

export async function saveCustomTheme(
  env: CloudflareWorkerEnv,
  origin: string,
  rawInput: unknown,
): Promise<
  | {
      ok: true;
      id: string;
      theme: CustomThemeInput;
      createdAt: string;
      registryUrl: string;
      shareUrl: string;
      installCommands: { bun: string; npx: string; pnpm: string };
    }
  | { ok: false; status: number; error: string }
> {
  if (!env.THEMES_KV) {
    return {
      ok: false,
      status: 503,
      error: "Custom theme storage (THEMES_KV) is not configured on this environment.",
    };
  }

  const parsed = validateCustomThemeInput(rawInput);
  if (!parsed.ok) {
    return { ok: false, status: 400, error: parsed.error };
  }

  const id = await hashCustomThemeId(parsed.value);
  const key = `${KV_PREFIX}${id}`;
  const existingRaw = await env.THEMES_KV.get(key);
  let record: StoredThemeRecord;
  if (existingRaw) {
    record = JSON.parse(existingRaw) as StoredThemeRecord;
  } else {
    record = {
      id,
      theme: parsed.value,
      createdAt: new Date().toISOString(),
    };
    await env.THEMES_KV.put(key, JSON.stringify(record));
  }

  return {
    ok: true,
    ...record,
    ...buildThemeLinks(origin, id),
  };
}

export async function getStoredCustomTheme(
  env: CloudflareWorkerEnv,
  id: string,
): Promise<StoredThemeRecord | null> {
  if (!THEME_ID_PATTERN.test(id) || !env.THEMES_KV) return null;
  const raw = await env.THEMES_KV.get(`${KV_PREFIX}${id}`);
  if (!raw) return null;
  return JSON.parse(raw) as StoredThemeRecord;
}

export async function handleThemesApi(
  request: Request,
  env: CloudflareWorkerEnv,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  if (url.pathname === "/api/themes") {
    if (request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed" }, 405);
    }
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_BODY_BYTES) {
      return jsonResponse({ error: "Payload too large" }, 413);
    }
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
      return jsonResponse({ error: "Payload too large" }, 413);
    }
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return jsonResponse({ error: "Invalid JSON body" }, 400);
    }

    const result = await saveCustomTheme(env, canonicalOrigin(url), body);
    if (!result.ok) {
      return jsonResponse({ error: result.error }, result.status);
    }
    return jsonResponse(
      {
        id: result.id,
        theme: result.theme,
        createdAt: result.createdAt,
        registryUrl: result.registryUrl,
        shareUrl: result.shareUrl,
        installCommands: result.installCommands,
      },
      201,
      { "cache-control": "no-store" },
    );
  }

  const match = url.pathname.match(/^\/api\/themes\/([a-f0-9]{12})$/);
  if (match && (request.method === "GET" || request.method === "HEAD")) {
    const id = match[1];
    const record = await getStoredCustomTheme(env, id);
    if (!record) {
      return jsonResponse({ error: "Theme not found" }, 404, { "cache-control": "no-store" });
    }
    const payload = {
      ...record,
      ...buildThemeLinks(canonicalOrigin(url), id),
    };
    return request.method === "HEAD"
      ? new Response(null, {
          status: 200,
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "public, max-age=31536000, immutable",
            ...CORS_HEADERS,
          },
        })
      : jsonResponse(payload, 200, { "cache-control": "public, max-age=31536000, immutable" });
  }

  return jsonResponse({ error: "Not found" }, 404);
}

export async function handleCustomThemeRegistry(
  request: Request,
  env: CloudflareWorkerEnv,
): Promise<Response | null> {
  const url = new URL(request.url);
  const match = url.pathname.match(/^\/r\/theme\/([a-f0-9]{12})\.json$/);
  if (!match) return null;

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const id = match[1];
  const record = await getStoredCustomTheme(env, id);
  if (!record) {
    return new Response("Not found\n", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", ...CORS_HEADERS },
    });
  }

  const manifest = buildCustomThemeRegistryItem(id, record.theme);
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=31536000, immutable",
    ...CORS_HEADERS,
  };
  if (request.method === "HEAD") {
    return new Response(null, { status: 200, headers });
  }
  return new Response(JSON.stringify(manifest, null, 2) + "\n", { status: 200, headers });
}
