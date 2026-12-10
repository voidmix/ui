import { existsSync, statSync } from "node:fs";
import { extname, join } from "node:path";

const specifierPatterns = [
  /(?:^|[;\n])\s*import\s+["']([^"']+)["']/g,
  /\bfrom\s+["']([^"']+)["']/g,
  /\bimport\(\s*["']([^"']+)["']\s*\)/g,
];

export function readImportSpecifiers(code: string) {
  return specifierPatterns.flatMap((pattern) =>
    Array.from(code.matchAll(pattern), ([, specifier]) => specifier),
  );
}

export function resolveLocalFile(basePath: string): string | null {
  const candidates = extname(basePath)
    ? [basePath]
    : [
        `${basePath}.tsx`,
        `${basePath}.ts`,
        `${basePath}.css`,
        join(basePath, "index.tsx"),
        join(basePath, "index.ts"),
      ];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}
