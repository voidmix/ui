import { workflowNames } from "../../../../scripts/workflow-plans";
import { normalizeSearchText, searchAliases } from "../docs/search-aliases";
import { buildThemeLinks, canonicalOrigin, saveCustomTheme } from "./themes";
import type { CloudflareWorkerEnv } from "./types";

const PROTOCOL_VERSION = "2025-03-26";
const SERVER_INFO = {
  name: "voidmix-ui",
  version: "1.0.0",
};

const MCP_CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, mcp-protocol-version, mcp-session-id",
};

interface RegistryIndexItem {
  name: string;
  section: string;
  categories?: string[];
  type: string;
  title: string;
  description: string;
  dependencies: string[];
  files: Array<{ path: string; type: string }>;
}

interface DocsManifestPage {
  path: string;
  slugs: string[];
  url: string;
  title: string;
  description?: string;
}

interface DocsManifest {
  pages: Record<string, DocsManifestPage>;
}

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const TOOLS = [
  {
    name: "plan_workflow",
    description:
      "Recommend compatible components, state ownership and a typed example for a React app or agent workflow.",
    inputSchema: {
      type: "object",
      required: ["scenario"],
      properties: {
        scenario: { type: "string", enum: workflowNames },
      },
    },
  },
  {
    name: "list_catalog",
    description:
      "List available Voidmix UI catalog items for Web (@voidmix/ui) and/or React Native (@voidmix/ui-native).",
    inputSchema: {
      type: "object",
      properties: {
        platform: {
          type: "string",
          enum: ["all", "web", "native"],
          description: "Filter by platform (default: all).",
        },
        section: {
          type: "string",
          description:
            "Optional Web section (components, blocks, screens, illustrations, motion, theme) or native.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 400,
          description: "Maximum number of items to return (default: 100).",
        },
      },
    },
  },
  {
    name: "search_components",
    description:
      "Search Voidmix UI Web components, blocks, screens, illustrations, motion primitives, and React Native (@voidmix/ui-native) components by keyword or alias.",
    inputSchema: {
      type: "object",
      required: ["query"],
      properties: {
        query: {
          type: "string",
          description:
            'Search terms such as "approval", "command palette", "bottom sheet", "toast".',
        },
        platform: {
          type: "string",
          enum: ["all", "web", "native"],
          description: "Filter by platform (default: all).",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          description: "Maximum number of matches to return (default: 12).",
        },
      },
    },
  },
  {
    name: "get_component",
    description:
      "Inspect a specific Voidmix UI Web or React Native component: returns its documentation Markdown, install command, dependencies, and optionally full source files.",
    inputSchema: {
      type: "object",
      required: ["slug"],
      properties: {
        slug: {
          type: "string",
          description:
            'Component slug, e.g. "approval-card", "button", "action-history", "bottom-sheet".',
        },
        platform: {
          type: "string",
          enum: ["web", "native"],
          description:
            "Target platform (default: web; automatically falls back to native if only present there).",
        },
        includeSource: {
          type: "boolean",
          description:
            "Include full source file contents from the shadcn registry for Web items (default: false).",
        },
      },
    },
  },
  {
    name: "get_install_command",
    description:
      "Generate ready-to-run installation commands for Voidmix UI Web (shadcn registry or npm) or React Native (@voidmix/ui-native), optionally including a custom theme ID.",
    inputSchema: {
      type: "object",
      required: ["items"],
      properties: {
        items: {
          type: "array",
          items: { type: "string" },
          description: 'Item slugs to install, e.g. ["theme", "approval-card"].',
        },
        platform: {
          type: "string",
          enum: ["web", "native"],
          description: "Target platform (default: web).",
        },
        packageManager: {
          type: "string",
          enum: ["bun", "npx", "pnpm", "npm"],
          description: "Package manager / runner to format commands for (default: bun).",
        },
        themeId: {
          type: "string",
          description:
            "Optional 12-character custom theme ID created via create_custom_theme or the Theme Builder.",
        },
      },
    },
  },
  {
    name: "get_doc",
    description:
      'Read any Voidmix UI documentation page in Markdown (e.g. "installation", "theming", "mcp", "native/tokens", "components/button", "native/components/approval-card").',
    inputSchema: {
      type: "object",
      required: ["path"],
      properties: {
        path: {
          type: "string",
          description: "Documentation path relative to /docs or /llms (with or without .md).",
        },
      },
    },
  },
  {
    name: "create_custom_theme",
    description:
      "Create and publish a custom Voidmix UI theme to the dynamic shadcn registry (/r/theme/<id>.json) and return its shareable preview URL and install commands.",
    inputSchema: {
      type: "object",
      required: ["name", "primaryLight", "primaryDark", "backgroundLight", "backgroundDark"],
      properties: {
        name: { type: "string", description: 'Human-readable theme name (e.g. "Acme Emerald").' },
        base: {
          type: "string",
          enum: ["studio", "lagoon", "iris"],
          description: "Base preset style (default: studio).",
        },
        primaryLight: {
          type: "string",
          description: '6-digit hex color for light primary (e.g. "#047857").',
        },
        primaryDark: {
          type: "string",
          description: '6-digit hex color for dark primary (e.g. "#34d399").',
        },
        backgroundLight: {
          type: "string",
          description: '6-digit hex color for light background (e.g. "#f7fbf9").',
        },
        backgroundDark: {
          type: "string",
          description: '6-digit hex color for dark background (e.g. "#0e1714").',
        },
        radius: {
          type: "string",
          enum: ["none", "sm", "md", "lg", "full"],
          description: "Corner radius scale (default: md).",
        },
        density: {
          type: "string",
          enum: ["compact", "default", "comfortable"],
          description: "Control sizing density (default: default).",
        },
        font: {
          type: "string",
          enum: ["geist", "inter", "mono", "system"],
          description: "Font family preset (default: geist).",
        },
        shadow: {
          type: "string",
          enum: ["flat", "soft", "elevated"],
          description: "Surface shadow elevation preset (default: soft).",
        },
      },
    },
  },
] as const;

let cachedRegistry: Promise<RegistryIndexItem[]> | undefined;
let cachedManifest: Promise<DocsManifest> | undefined;

async function fetchAssetJson<T>(
  env: CloudflareWorkerEnv,
  origin: string,
  path: string,
): Promise<T> {
  const res = await env.ASSETS.fetch(new Request(new URL(path, origin)));
  if (!res.ok) throw new Error(`Failed to read static asset ${path} (${res.status})`);
  return (await res.json()) as T;
}

async function fetchAssetText(
  env: CloudflareWorkerEnv,
  origin: string,
  path: string,
): Promise<string | null> {
  const res = await env.ASSETS.fetch(new Request(new URL(path, origin)));
  if (!res.ok) return null;
  return res.text();
}

function getRegistryIndex(env: CloudflareWorkerEnv, origin: string): Promise<RegistryIndexItem[]> {
  cachedRegistry ??= fetchAssetJson<{ items: RegistryIndexItem[] }>(env, origin, "/r/index.json")
    .then((data) => data.items ?? [])
    .catch((err) => {
      cachedRegistry = undefined;
      throw err;
    });
  return cachedRegistry;
}

function getDocsManifest(env: CloudflareWorkerEnv, origin: string): Promise<DocsManifest> {
  cachedManifest ??= fetchAssetJson<DocsManifest>(env, origin, "/docs-manifest.json").catch(
    (err) => {
      cachedManifest = undefined;
      throw err;
    },
  );
  return cachedManifest;
}

function getNativePages(manifest: DocsManifest): DocsManifestPage[] {
  return Object.values(manifest.pages)
    .filter((page) => page.slugs[0] === "native" && page.slugs.length >= 2)
    .sort((a, b) => a.url.localeCompare(b.url));
}

function findWebDocPath(manifest: DocsManifest, section: string, slug: string): string | null {
  const directKey = `${section}/${slug}`;
  if (manifest.pages[directKey]) return directKey;
  for (const [key, page] of Object.entries(manifest.pages)) {
    if (page.slugs[0] === section && page.slugs.at(-1) === slug) {
      return key;
    }
  }
  return null;
}

async function executeTool(
  name: string,
  args: Record<string, unknown>,
  env: CloudflareWorkerEnv,
  origin: string,
): Promise<{ text: string; isError?: boolean }> {
  if (name === "list_catalog") {
    const platform = (typeof args.platform === "string" ? args.platform : "all") as
      | "all"
      | "web"
      | "native";
    const sectionFilter = typeof args.section === "string" ? args.section.toLowerCase() : undefined;
    const limit = Math.max(1, Math.min(400, Number(args.limit ?? 100) || 100));

    const [registry, manifest] = await Promise.all([
      getRegistryIndex(env, origin),
      getDocsManifest(env, origin),
    ]);

    const results: Array<Record<string, unknown>> = [];
    if (platform === "all" || platform === "web") {
      for (const item of registry) {
        if (sectionFilter && item.section !== sectionFilter) continue;
        results.push({
          platform: "web",
          name: item.name,
          section: item.section,
          title: item.title,
          description: item.description,
          registryUrl: `${origin}/r/${item.name}.json`,
        });
      }
    }
    if (platform === "all" || platform === "native") {
      if (!sectionFilter || sectionFilter === "native" || sectionFilter === "components") {
        for (const page of getNativePages(manifest)) {
          const isComponent = page.slugs[1] === "components" && page.slugs.length > 2;
          if (sectionFilter === "components" && !isComponent) continue;
          results.push({
            platform: "native",
            name: page.slugs.at(-1),
            section: isComponent ? "native/components" : "native/guide",
            title: page.title,
            description: page.description ?? "",
            docUrl: `${origin}${page.url}`,
            markdownUrl: `${origin}/llms/${page.slugs.join("/")}.md`,
          });
        }
      }
    }

    return {
      text: JSON.stringify(
        {
          total: results.length,
          returned: Math.min(results.length, limit),
          items: results.slice(0, limit),
        },
        null,
        2,
      ),
    };
  }

  if (name === "search_components") {
    const rawQuery = typeof args.query === "string" ? args.query.trim() : "";
    if (!rawQuery) {
      return { text: "Missing required parameter: query", isError: true };
    }
    const platform = (typeof args.platform === "string" ? args.platform : "all") as
      | "all"
      | "web"
      | "native";
    const limit = Math.max(1, Math.min(50, Number(args.limit ?? 12) || 12));
    const q = normalizeSearchText(rawQuery);
    const terms = q.split(" ").filter(Boolean);

    const [registry, manifest] = await Promise.all([
      getRegistryIndex(env, origin),
      getDocsManifest(env, origin),
    ]);

    type Scored = { score: number; item: Record<string, unknown> };
    const scored: Scored[] = [];

    const scoreCandidate = (title: string, slug: string, desc: string, url: string) => {
      const nTitle = normalizeSearchText(title);
      const nSlug = normalizeSearchText(slug);
      const nDesc = normalizeSearchText(desc);
      const aliasList = (searchAliases[url] ?? []).map(normalizeSearchText);
      let score = 0;
      if (nTitle === q || nSlug === q) score += 100;
      else if (aliasList.includes(q)) score += 90;
      else if (nTitle.startsWith(q) || nSlug.startsWith(q)) score += 70;
      else if (aliasList.some((a) => a.includes(q))) score += 60;
      else if (nTitle.includes(q) || nSlug.includes(q)) score += 50;
      else if (nDesc.includes(q)) score += 25;

      if (terms.length > 1) {
        const haystack = `${nTitle} ${nSlug} ${nDesc} ${aliasList.join(" ")}`;
        const hits = terms.filter((t) => haystack.includes(t)).length;
        if (hits === terms.length) score += 35;
        else if (hits > 0) score += hits * 8;
      }
      return score;
    };

    if (platform === "all" || platform === "web") {
      for (const item of registry) {
        const docKey = findWebDocPath(manifest, item.section, item.name);
        const docUrl = docKey ? `/docs/${docKey}` : `/docs/${item.section}/${item.name}`;
        const score = scoreCandidate(item.title, item.name, item.description, docUrl);
        if (score > 0) {
          scored.push({
            score,
            item: {
              platform: "web",
              slug: item.name,
              section: item.section,
              title: item.title,
              description: item.description,
              docUrl: `${origin}${docUrl}`,
              registryUrl: `${origin}/r/${item.name}.json`,
              markdownUrl: docKey ? `${origin}/llms/${docKey}.md` : undefined,
            },
          });
        }
      }
    }

    if (platform === "all" || platform === "native") {
      for (const page of getNativePages(manifest)) {
        const slug = page.slugs.at(-1) ?? "";
        const score = scoreCandidate(page.title, slug, page.description ?? "", page.url);
        if (score > 0) {
          scored.push({
            score,
            item: {
              platform: "native",
              slug,
              section: page.slugs[1] === "components" ? "native/components" : "native/guide",
              title: page.title,
              description: page.description ?? "",
              package: "@voidmix/ui-native",
              docUrl: `${origin}${page.url}`,
              markdownUrl: `${origin}/llms/${page.slugs.join("/")}.md`,
            },
          });
        }
      }
    }

    scored.sort(
      (a, b) => b.score - a.score || String(a.item.title).localeCompare(String(b.item.title)),
    );
    return {
      text: JSON.stringify(
        {
          query: rawQuery,
          totalMatches: scored.length,
          results: scored.slice(0, limit).map((s) => s.item),
        },
        null,
        2,
      ),
    };
  }

  if (name === "plan_workflow") {
    const scenario = args.scenario;
    if (typeof scenario !== "string" || !workflowNames.some((name) => name === scenario))
      return { text: "Unknown workflow.", isError: true };
    return {
      text: JSON.stringify(
        await fetchAssetJson(env, origin, "/r/contracts/workflow-" + scenario + ".json"),
      ),
    };
  }
  if (name === "get_component") {
    const rawSlug =
      typeof args.slug === "string" ? args.slug.trim().replace(/^@voidmix\//, "") : "";
    if (!rawSlug || !/^[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(rawSlug)) {
      return { text: "Invalid component slug.", isError: true };
    }
    const requestedPlatform = args.platform === "native" ? "native" : "web";
    const includeSource = args.includeSource === true;
    const manifest = await getDocsManifest(env, origin);

    const tryNative = async (slug: string) => {
      const leaf = slug.split("/").at(-1) ?? slug;
      const mdPath = `/llms/native/components/${leaf}.md`;
      const markdown = await fetchAssetText(env, origin, mdPath);
      if (!markdown) return null;
      return {
        platform: "native",
        contract: await fetchAssetJson(env, origin, "/r/contracts/native/" + leaf + ".json"),
        slug: leaf,
        package: "@voidmix/ui-native",
        importPath: `@voidmix/ui-native/components/${leaf}`,
        installCommand: "bun add @voidmix/ui-native",
        docUrl: `${origin}/docs/native/components/${leaf}`,
        markdownUrl: `${origin}${mdPath}`,
        markdown,
      };
    };

    const tryWeb = async (slug: string) => {
      const itemRaw = await fetchAssetText(env, origin, `/r/${slug}.json`);
      if (!itemRaw) return null;
      const item = JSON.parse(itemRaw) as {
        name: string;
        type: string;
        title: string;
        description: string;
        categories?: string[];
        dependencies?: string[];
        files?: Array<{ path: string; type: string; target?: string; content?: string }>;
      };
      const section = item.categories?.[0] ?? "components";
      const docKey = findWebDocPath(manifest, section, item.name);
      const markdown = docKey ? await fetchAssetText(env, origin, `/llms/${docKey}.md`) : null;
      return {
        platform: "web",
        slug: item.name,
        section,
        type: item.type,
        title: item.title,
        description: item.description,
        dependencies: item.dependencies ?? [],
        contract: ["components", "blocks"].includes(section)
          ? await fetchAssetJson(env, origin, "/r/contracts/" + item.name + ".json")
          : undefined,
        registryUrl: `${origin}/r/${item.name}.json`,
        shadcnInstallCommand: `bunx shadcn@latest add ${origin}/r/${item.name}.json`,
        npmImportPath:
          section === "screens"
            ? `apps/docs/src/screens/${item.name}.tsx`
            : `@voidmix/ui/${section}/${item.name}`,
        docUrl: docKey ? `${origin}/docs/${docKey}` : undefined,
        files: (item.files ?? []).map((f) =>
          includeSource ? f : { path: f.path, type: f.type, target: f.target },
        ),
        markdown,
      };
    };

    const payload =
      requestedPlatform === "native"
        ? ((await tryNative(rawSlug)) ?? (await tryWeb(rawSlug)))
        : ((await tryWeb(rawSlug)) ?? (await tryNative(rawSlug)));

    if (!payload) {
      return {
        text: `Component "${rawSlug}" not found. Try calling search_components to find the exact slug.`,
        isError: true,
      };
    }

    return { text: JSON.stringify(payload, null, 2) };
  }

  if (name === "get_install_command") {
    const rawItems = Array.isArray(args.items)
      ? args.items.filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      : [];
    const platform = args.platform === "native" ? "native" : "web";
    const pm =
      args.packageManager === "npx" ||
      args.packageManager === "pnpm" ||
      args.packageManager === "npm"
        ? args.packageManager
        : "bun";
    const themeId = typeof args.themeId === "string" ? args.themeId.trim() : "";

    if (platform === "native") {
      const addCmd =
        pm === "pnpm"
          ? "pnpm add @voidmix/ui-native"
          : pm === "npm" || pm === "npx"
            ? "npm install @voidmix/ui-native"
            : "bun add @voidmix/ui-native";
      return {
        text: JSON.stringify(
          {
            platform: "native",
            command: addCmd,
            imports: rawItems.map(
              (slug) =>
                `import { ... } from "@voidmix/ui-native/components/${slug.replace(/^@voidmix\//, "")}";`,
            ),
            docs: `${origin}/docs/native/installation`,
          },
          null,
          2,
        ),
      };
    }

    const runner = pm === "pnpm" ? "pnpm dlx" : pm === "npm" || pm === "npx" ? "npx" : "bunx";
    const urls = rawItems.map((item) => {
      const clean = item
        .trim()
        .replace(/^@voidmix\//, "")
        .replace(/\.json$/, "");
      return `${origin}/r/${clean}.json`;
    });
    if (themeId && /^[a-f0-9]{12}$/.test(themeId)) {
      urls.unshift(buildThemeLinks(origin, themeId).registryUrl);
    }
    if (urls.length === 0) {
      return { text: "Provide at least one item slug or a valid themeId.", isError: true };
    }
    const npmAdd =
      pm === "pnpm"
        ? "pnpm add @voidmix/ui"
        : pm === "npm" || pm === "npx"
          ? "npm install @voidmix/ui"
          : "bun add @voidmix/ui";

    return {
      text: JSON.stringify(
        {
          platform: "web",
          shadcnCommand: `${runner} shadcn@latest add ${urls.join(" ")}`,
          npmAlternative: npmAdd,
          registryUrls: urls,
        },
        null,
        2,
      ),
    };
  }

  if (name === "get_doc") {
    const rawPath = typeof args.path === "string" ? args.path.trim() : "";
    const normalized = rawPath
      .replace(/^https?:\/\/[^/]+/, "")
      .replace(/^\/?(?:docs|llms)\/?/, "")
      .replace(/^\/+|\/+$/g, "")
      .replace(/\.md$/i, "");
    const target = normalized ? `/llms/${normalized}.md` : "/llms/index.md";
    if (!/^\/llms\/[a-z0-9/_-]+\.md$/i.test(target)) {
      return { text: "Invalid documentation path.", isError: true };
    }
    const markdown = await fetchAssetText(env, origin, target);
    if (!markdown) {
      return {
        text: `Documentation page not found at ${target}. Try calling list_catalog or search_components.`,
        isError: true,
      };
    }
    return { text: markdown };
  }

  if (name === "create_custom_theme") {
    const result = await saveCustomTheme(env, origin, args);
    if (!result.ok) {
      return { text: result.error, isError: true };
    }
    return {
      text: JSON.stringify(
        {
          id: result.id,
          theme: result.theme,
          registryUrl: result.registryUrl,
          shareUrl: result.shareUrl,
          installCommands: result.installCommands,
        },
        null,
        2,
      ),
    };
  }

  return { text: `Unknown tool: ${name}`, isError: true };
}

async function handleRpcMessage(
  msg: JsonRpcRequest,
  env: CloudflareWorkerEnv,
  origin: string,
): Promise<Record<string, unknown> | null> {
  const id = msg.id ?? null;
  const method = msg.method;

  if (!method) {
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32600, message: "Invalid Request: missing method" },
    };
  }

  if (method === "notifications/initialized" || method.startsWith("notifications/")) {
    return null;
  }

  if (method === "initialize") {
    const requestedVersion =
      typeof msg.params?.protocolVersion === "string"
        ? msg.params.protocolVersion
        : PROTOCOL_VERSION;
    const version =
      requestedVersion === "2024-11-05" || requestedVersion === "2025-03-26"
        ? requestedVersion
        : PROTOCOL_VERSION;
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: version,
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: SERVER_INFO,
        instructions:
          "Voidmix UI remote MCP server for React 19 (@voidmix/ui) and React Native (@voidmix/ui-native). Use plan_workflow for composition, search_components to find components/blocks/screens, get_component or get_doc for props and examples, get_install_command for CLI commands, and create_custom_theme to publish custom shadcn theme registries.",
      },
    };
  }

  if (method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: { tools: TOOLS },
    };
  }

  if (method === "tools/call") {
    const toolName = typeof msg.params?.name === "string" ? msg.params.name : "";
    const toolArgs =
      msg.params?.arguments && typeof msg.params.arguments === "object"
        ? (msg.params.arguments as Record<string, unknown>)
        : {};
    try {
      const outcome = await executeTool(toolName, toolArgs, env, origin);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: outcome.text }],
          ...(outcome.isError ? { isError: true } : {}),
        },
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: `Tool execution failed: ${message}` }],
          isError: true,
        },
      };
    }
  }

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export async function handleMcpRequest(
  request: Request,
  env: CloudflareWorkerEnv,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: MCP_CORS_HEADERS });
  }

  const url = new URL(request.url);
  const publicOrigin = canonicalOrigin(url);
  if (request.method === "GET") {
    return new Response(
      JSON.stringify(
        {
          name: SERVER_INFO.name,
          version: SERVER_INFO.version,
          protocolVersion: PROTOCOL_VERSION,
          transport: "streamable-http",
          endpoint: `${publicOrigin}/mcp`,
          docs: `${publicOrigin}/docs/mcp`,
          tools: TOOLS.map((t) => ({ name: t.name, description: t.description })),
        },
        null,
        2,
      ) + "\n",
      {
        status: 200,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "public, max-age=300",
          ...MCP_CORS_HEADERS,
        },
      },
    );
  }

  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "content-type": "application/json; charset=utf-8", ...MCP_CORS_HEADERS },
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: invalid JSON" },
      }),
      {
        status: 400,
        headers: { "content-type": "application/json; charset=utf-8", ...MCP_CORS_HEADERS },
      },
    );
  }

  const headers = {
    "content-type": "application/json; charset=utf-8",
    "mcp-protocol-version": PROTOCOL_VERSION,
    "cache-control": "no-store",
    ...MCP_CORS_HEADERS,
  };

  if (Array.isArray(body)) {
    const responses = (
      await Promise.all(
        body.map((item) => handleRpcMessage((item ?? {}) as JsonRpcRequest, env, publicOrigin)),
      )
    ).filter((r): r is Record<string, unknown> => r !== null);

    if (responses.length === 0) {
      return new Response(null, { status: 202, headers: MCP_CORS_HEADERS });
    }
    return new Response(JSON.stringify(responses), { status: 200, headers });
  }

  const response = await handleRpcMessage((body ?? {}) as JsonRpcRequest, env, publicOrigin);
  if (response === null) {
    return new Response(null, { status: 202, headers: MCP_CORS_HEADERS });
  }
  return new Response(JSON.stringify(response), { status: 200, headers });
}
