import { useState } from "react";
import { PromptHistory, type PromptTurn } from "@voidmix/ui/components/prompt-history";
import { DemoGlyph } from "./demo-glyph";
const INITIAL_TURNS: PromptTurn[] = [
  {
    id: "t1",
    prompt: "Draft a launch email for our new pricing",
    files: ["Pricing launch/", "launch-email.docx", "pricing.xlsx"],
    cost: 0.04,
  },
  {
    id: "t2",
    parent: "t1",
    prompt: "Make it shorter and lead with the annual discount",
    files: ["launch-email.docx"],
    cost: 0.02,
  },
  {
    id: "t3",
    parent: "t1",
    prompt: "Make it warmer and highlight self-serve migration",
    files: ["launch-email.docx"],
    cost: 0.03,
  },
  {
    id: "t4",
    parent: "t3",
    prompt: "Add a 2-line FAQ for existing Pro customers",
    files: ["launch-email.docx", "faq.md"],
    status: "writing",
  },
];

export default function Example() {
  const [turns, setTurns] = useState<PromptTurn[]>(INITIAL_TURNS);
  const [head, setHead] = useState("t4");

  const handleEdit = (turn: PromptTurn, nextPrompt: string) => {
    const id = `t${turns.length + 1}`;
    setTurns((prev) => [
      ...prev.map((t) =>
        t.status === "writing" ? { ...t, status: undefined, cost: t.cost ?? 0.02 } : t,
      ),
      {
        id,
        parent: turn.parent,
        prompt: nextPrompt || `${turn.prompt} (revised)`,
        files: turn.files,
        status: "writing",
      },
    ]);
    setHead(id);
    console.log(`Branched revision from ${turn.id}`);
  };

  return (
    <PromptHistory
      turns={turns}
      head={head}
      chat="Launch email"
      agent={{ id: "writer", name: "Writer" }}
      fileIcon={() => <DemoGlyph name="Folder" />}
      onEdit={handleEdit}
      onOpen={(turn: PromptTurn) => {
        setHead(turn.id);
        console.log(`Switched to ${turn.id}`);
      }}
    />
  );
}
