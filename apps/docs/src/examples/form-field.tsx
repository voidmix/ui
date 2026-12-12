import { useState } from "react";
import { Form, FormField, FormSubmit } from "@voidmix/ui/components/form";
import { Select } from "@voidmix/ui/components/select";
import { TextField } from "@voidmix/ui/components/text-field";

const roles = [
  { label: "Viewer", value: "viewer", description: "Can read shared projects." },
  { label: "Editor", value: "editor", description: "Can edit shared projects." },
];

export default function Example() {
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");

  return (
    <Form
      className="mx-auto grid w-full max-w-sm gap-4"
      validate={(member) => ({
        name: String(member.get("name") ?? "").trim() ? undefined : "Enter a full name.",
        role: member.get("role") ? undefined : "Choose a workspace role.",
      })}
      onChange={() => setStatus("")}
      onSubmitData={(member) => {
        const name = String(member.get("name")).trim();
        setStatus(`Draft ready for ${name} as ${member.get("role")}.`);
      }}
    >
      <FormField label="Full name" name="name" required>
        <TextField autoComplete="name" maxLength={60} defaultValue="Alex Morgan" clearable />
      </FormField>
      <FormField label="Workspace role" name="role" required hint="You can change this later.">
        <Select placeholder="Choose a role" options={roles} onChange={() => setStatus("")} />
      </FormField>
      <FormField label="Welcome note" optional counter={`${note.length}/160`}>
        <textarea
          name="note"
          rows={2}
          className="w-full rounded-control border border-input bg-card px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring"
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
          maxLength={160}
        />
      </FormField>
      <div className="flex flex-wrap items-center gap-3">
        <FormSubmit>Prepare invite</FormSubmit>
        <output className="min-w-0 flex-1 text-xs wrap-anywhere text-muted-foreground">
          {status}
        </output>
      </div>
    </Form>
  );
}
