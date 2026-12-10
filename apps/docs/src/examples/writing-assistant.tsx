import { WritingAssistant } from "@voidmix/ui/components/writing-assistant";
export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[400px]">
      <WritingAssistant
        name="Quill"
        tagline="Your writing companion."
        greeting="What should we write?"
        suggestions={["Polish my email", "Make it shorter", "Fix the tone", "Draft a reply"]}
        placeholder="Ask anything…"
        speech="simulate"
      />
    </div>
  );
}
