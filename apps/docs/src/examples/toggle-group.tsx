import { ToggleGroup } from "@voidmix/ui/components/toggle-group";

export default function Example() {
  return (
    <div className="mx-auto grid w-full max-w-[440px] justify-items-start gap-2 text-[13px]">
      Show runs
      <ToggleGroup
        aria-label="Show runs"
        size="sm"
        defaultValue={["running", "waiting"]}
        className="max-w-full flex-wrap"
        items={[
          { value: "running", label: "Running" },
          { value: "waiting", label: "Needs you" },
          { value: "done", label: "Done" },
          { value: "failed", label: "Failed" },
        ]}
      />
      <span className="mt-3">Prompt formatting</span>
      <ToggleGroup
        aria-label="Prompt formatting"
        variant="buttons"
        items={[
          { value: "bold", ariaLabel: "Bold", label: <b>B</b> },
          { value: "italic", ariaLabel: "Italic", label: <i>I</i> },
          { value: "underline", ariaLabel: "Underline", label: <u>U</u> },
          { value: "code", ariaLabel: "Code", label: <code>{"<>"}</code> },
        ]}
      />
      <span className="mt-3">Group by · press again to clear</span>
      <ToggleGroup
        type="single"
        aria-label="Group by"
        defaultValue="agent"
        items={[
          { value: "agent", label: "Agent" },
          { value: "model", label: "Model" },
          { value: "day", label: "Day" },
        ]}
      />
    </div>
  );
}
