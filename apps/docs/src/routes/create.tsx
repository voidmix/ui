import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

const CreateStudio = lazy(() => import("../docs/create-studio"));

export const Route = createFileRoute("/create")({
  head: () => ({
    meta: [
      { title: "Create Theme · Voidmix UI Studio" },
      {
        name: "description",
        content:
          "Customize Voidmix UI colors, typography, radius, density, and elevation across Web and React Native, then publish a shadcn registry URL.",
      },
    ],
  }),
  component: CreateRoutePage,
});

function CreateRoutePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-background text-sm text-muted-foreground">
          Loading Theme Studio…
        </div>
      }
    >
      <CreateStudio />
    </Suspense>
  );
}
