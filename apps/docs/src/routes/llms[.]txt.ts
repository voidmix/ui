import { createFileRoute } from "@tanstack/react-router";
import { buildLlmsTxt } from "../docs/llms";

export const Route = createFileRoute("/llms.txt")({
  server: {
    handlers: {
      GET: () =>
        new Response(buildLlmsTxt(), {
          headers: { "content-type": "text/plain; charset=utf-8" },
        }),
    },
  },
});
