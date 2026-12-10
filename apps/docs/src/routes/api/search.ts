import { createFileRoute } from "@tanstack/react-router";
import { searchDocs } from "../../docs/search-ranking";

export const Route = createFileRoute("/api/search")({
  server: { handlers: { GET: ({ request }) => searchDocs(request) } },
});
