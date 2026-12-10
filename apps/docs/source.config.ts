import { rehypeCodeDefaultOptions } from "fumadocs-core/mdx-plugins";
import { defineConfig, defineDocs } from "fumadocs-mdx/config";
import { transformerTwoslash } from "fumadocs-twoslash";
import { createFileSystemTypesCache } from "fumadocs-twoslash/cache-fs";

export const docs = defineDocs({
  dir: "content",
  docs: {
    postprocess: {
      includeProcessedMarkdown: true,
    },
  },
});

export default defineConfig({
  mdxOptions: {
    rehypeCodeOptions: {
      ...rehypeCodeDefaultOptions,
      transformers: [
        ...(rehypeCodeDefaultOptions.transformers ?? []),
        transformerTwoslash({
          typesCache: createFileSystemTypesCache({
            dir: "node_modules/.cache/twoslash",
          }),
          twoslashOptions: {
            compilerOptions: {
              jsx: "react-jsx",
              module: "esnext",
              moduleResolution: "bundler",
              customConditions: ["source"],
              target: "es2022",
              strict: true,
              skipLibCheck: true,
              noEmit: true,
            },
          },
        }),
      ],
    },
  },
});
