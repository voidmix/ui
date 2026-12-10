import { useState } from "react";
import { TextArea } from "@voidmix/ui/components/text-area";

export default function Example() {
  const [note, setNote] = useState("");
  const [sent, setSent] = useState("");
  return (
    <div className="mx-auto grid w-full max-w-[400px] gap-5">
      <TextArea
        label="Company context"
        defaultValue="Acme makes scheduling software for clinics in Germany and Austria. Our team of 40 works in English and German. Keep replies short and use local time for appointments."
        hint="Included in every workspace chat."
        counter
        maxLength={2000}
        expandable
        minRows={3}
        maxRows={5}
      />
      <TextArea
        label="Note for the reviewer"
        optional
        placeholder="What should they look at first?"
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.currentTarget.value)}
        hint="⌘ / Ctrl + Enter to add a note"
        onKeyDown={(e) => {
          if (
            (e.metaKey || e.ctrlKey) &&
            e.key === "Enter" &&
            note.trim() &&
            !e.nativeEvent.isComposing
          ) {
            e.preventDefault();
            setSent(note.trim());
            setNote("");
          }
        }}
      />
      {sent && (
        <p role="status" className="break-words text-xs text-muted-foreground">
          Reviewer note added · {sent}
        </p>
      )}
    </div>
  );
}
