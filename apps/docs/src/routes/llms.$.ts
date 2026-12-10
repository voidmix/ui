import { createFileRoute } from "@tanstack/react-router";
import { buildPageMarkdown } from "../docs/llms";

export const Route = createFileRoute("/llms/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const markdown = await buildPageMarkdown(params._splat ?? "");
        if (!markdown) {
          return new Response("Not found\n", {
            status: 404,
            headers: { "content-type": "text/plain; charset=utf-8" },
          });
        }
        return new Response(markdown, {
          headers: { "content-type": "text/markdown; charset=utf-8" },
        });
      },
    },
  },
});
