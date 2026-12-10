import { PetriNet, type PetriPlace, type PetriTransition } from "@voidmix/ui/components/petri-net";
const PLACES: PetriPlace[] = [
  { id: "api-todo", label: "API to build", col: 0, row: 0, tokens: 1 },
  { id: "ui-todo", label: "UI to build", col: 0, row: 1, tokens: 1 },
  { id: "docs-todo", label: "Docs to write", col: 0, row: 2, tokens: 1 },
  { id: "api-ready", label: "API ready", col: 2, row: 0 },
  { id: "ui-ready", label: "UI ready", col: 2, row: 1 },
  { id: "docs-draft", label: "Docs drafted", col: 2, row: 2 },
  { id: "tests-pass", label: "Tests pass", col: 4, row: 0.5 },
  { id: "docs-ok", label: "Docs approved", col: 4, row: 2 },
  { id: "shipped", label: "Shipped", col: 6, row: 1.25, kind: "end" },
];

const TRANSITIONS: PetriTransition[] = [
  {
    id: "api",
    label: "Build API",
    col: 1,
    row: 0,
    inputs: ["api-todo"],
    outputs: ["api-ready"],
    agent: { id: "backend", name: "Backend agent" },
  },
  {
    id: "ui",
    label: "Build UI",
    col: 1,
    row: 1,
    inputs: ["ui-todo"],
    outputs: ["ui-ready"],
    agent: { id: "frontend", name: "Frontend agent" },
  },
  {
    id: "docs",
    label: "Write docs",
    col: 1,
    row: 2,
    inputs: ["docs-todo"],
    outputs: ["docs-draft"],
    agent: { id: "docs", name: "Docs agent" },
  },
  {
    id: "integrate",
    label: "Integrate",
    col: 3,
    row: 0.5,
    inputs: ["api-ready", "ui-ready"],
    outputs: ["tests-pass"],
    agent: { id: "qa", name: "QA agent" },
  },
  {
    id: "review-docs",
    label: "Review docs",
    col: 3,
    row: 2,
    inputs: ["docs-draft"],
    outputs: ["docs-ok"],
    agent: { id: "reviewer", name: "Review agent" },
  },
  {
    id: "release",
    label: "Release",
    col: 5,
    row: 1.25,
    inputs: ["tests-pass", "docs-ok"],
    outputs: ["shipped"],
    agent: { id: "release", name: "Release agent" },
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[780px]">
      <PetriNet
        name="Ship v2.4"
        places={PLACES}
        transitions={TRANSITIONS}
        run={[["api", "ui", "docs"], ["integrate", "review-docs"], "release"]}
      />
    </div>
  );
}
