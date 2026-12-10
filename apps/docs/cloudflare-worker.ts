import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { build as viteBuild } from "vite";

function stripJsonComments(input: string): string {
  return input.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

export async function writeCloudflareWorkerOutput(
  appDir: string,
  outputDir: string,
  publicDir: string,
  revision: string,
) {
  const cfDir = join(outputDir, "cf");
  mkdirSync(cfDir, { recursive: true });

  await viteBuild({
    configFile: false,
    logLevel: "warn",
    define: {
      __VOIDMIX_REVISION__: JSON.stringify(revision),
    },
    build: {
      outDir: cfDir,
      emptyOutDir: true,
      minify: true,
      target: "es2022",
      rollupOptions: {
        input: resolve(appDir, "src/cf/worker.ts"),
        preserveEntrySignatures: "exports-only",
        output: {
          format: "es",
          entryFileNames: "worker.mjs",
          codeSplitting: false,
        },
      },
    },
  });

  const userConfigRaw = readFileSync(join(appDir, "wrangler.jsonc"), "utf8");
  const userConfig = JSON.parse(stripJsonComments(userConfigRaw)) as Record<string, unknown>;
  const userAssets =
    userConfig.assets && typeof userConfig.assets === "object"
      ? (userConfig.assets as Record<string, unknown>)
      : {};

  const wranglerConfig = {
    ...userConfig,
    main: "worker.mjs",
    assets: {
      ...userAssets,
      binding: "ASSETS",
      directory: relative(cfDir, publicDir).replaceAll("\\", "/"),
    },
    no_bundle: true,
    rules: [{ type: "ESModule", globs: ["worker.mjs"] }],
  };

  const generatedConfigPath = join(cfDir, "wrangler.json");
  writeFileSync(generatedConfigPath, JSON.stringify(wranglerConfig, null, 2) + "\n");

  const deployRedirectPath = join(appDir, ".wrangler/deploy/config.json");
  mkdirSync(dirname(deployRedirectPath), { recursive: true });
  writeFileSync(
    deployRedirectPath,
    JSON.stringify({
      configPath: relative(dirname(deployRedirectPath), generatedConfigPath).replaceAll("\\", "/"),
    }) + "\n",
  );
}
