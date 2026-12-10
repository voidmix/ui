import { useState } from "react";
import {
  ModelPicker,
  type ModelEffort,
  type PickerModel,
} from "@voidmix/ui/components/model-picker";
import { DemoGlyph } from "./demo-glyph";
const MODELS: PickerModel[] = [
  {
    id: "opus",
    name: "Opus 5.5",
    description: "Hardest problems",
    icon: <DemoGlyph name="Claude" />,
    speed: 2,
    quality: 5,
    cost: 5,
    latencyMs: 1800,
    pricePerM: 35,
  },
  {
    id: "sonnet",
    name: "Sonnet 5.5",
    description: "Everyday work",
    icon: <DemoGlyph name="Claude" />,
    speed: 4,
    quality: 4,
    cost: 3,
    latencyMs: 900,
    pricePerM: 15,
  },
  {
    id: "haiku",
    name: "Haiku 5.5",
    description: "Quick and light",
    icon: <DemoGlyph name="Claude" />,
    speed: 5,
    quality: 3,
    cost: 1,
    latencyMs: 320,
    pricePerM: 3,
  },
  {
    id: "auto",
    name: "Auto",
    description: "Picks per message",
  },
];

export default function Example() {
  const [model, setModel] = useState("sonnet");
  const [thinking, setThinking] = useState(false);
  const [webSearch, setWebSearch] = useState(false);
  const [effort, setEffort] = useState<ModelEffort>("medium");

  return (
    <div className="mx-auto flex min-h-[380px] w-full max-w-[380px] flex-col items-start justify-start pt-2">
      <ModelPicker
        models={MODELS}
        value={model}
        onChange={setModel}
        thinking={thinking}
        onThinkingChange={setThinking}
        webSearch={webSearch}
        onWebSearchChange={setWebSearch}
        effort={effort}
        onEffortChange={setEffort}
        defaultOpen
      />
    </div>
  );
}
