import { createFileRoute } from "@tanstack/react-router";
import { readRegistryItem } from "virtual:voidmix-registry";

export const Route = createFileRoute("/r/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const json = await readRegistryItem(params._splat ?? "");
        if (!json) {
          return new Response("Not found\n", {
            status: 404,
            headers: { "content-type": "text/plain; charset=utf-8" },
          });
        }
        return new Response(json, {
          headers: {
            "content-type": "application/json; charset=utf-8",
            "access-control-allow-origin": "*",
            "cache-control": import.meta.env.DEV ? "no-store" : "public, max-age=300",
          },
        });
      },
    },
  },
});
