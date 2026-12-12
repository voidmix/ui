import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "../docs/home-page";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Voidmix UI · React components for apps and agents" },
      {
        name: "description",
        content:
          "React controls, editable blocks and screens for settings, conversations and approvals. Start with a working Vite project.",
      },
    ],
  }),
  component: HomePage,
});
