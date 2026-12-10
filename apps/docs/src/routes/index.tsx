import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "../docs/home-page";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Voidmix UI · Build agent workflows people can review" },
      {
        name: "description",
        content:
          "Working React examples for reviewing runs, approving actions, and building agent workspaces.",
      },
    ],
  }),
  component: HomePage,
});
