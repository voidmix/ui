import { useRef, useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { FormField } from "@voidmix/ui/components/form-field";
import { Select } from "@voidmix/ui/components/select";
import { TextField } from "@voidmix/ui/components/text-field";

const roles = [
  { label: "Viewer", value: "viewer", description: "Can read shared projects." },
  { label: "Editor", value: "editor", description: "Can edit shared projects." },
];

export default function Example() {
  const [name, setName] = useState("Alex Morgan");
  const [role, setRole] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [status, setStatus] = useState("");
  const nameInput = useRef<HTMLInputElement>(null);
  const roleButton = useRef<HTMLButtonElement>(null);

  return (
    <form
      className="mx-auto grid w-full max-w-sm gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (!name.trim()) return nameInput.current?.focus();
        if (!role) return roleButton.current?.focus();
        const member = new FormData(event.currentTarget);
        setStatus(`Draft ready for ${name.trim()} as ${member.get("role")}.`);
      }}
    >
      <FormField
        label="Full name"
        required
        error={submitted && !name.trim() ? "Enter a full name." : undefined}
      >
        <TextField
          ref={nameInput}
          name="name"
          autoComplete="name"
          maxLength={60}
          value={name}
          clearable
          onChange={(event) => {
            setName(event.currentTarget.value);
            setStatus("");
          }}
        />
      </FormField>
      <FormField
        label="Workspace role"
        required
        hint="You can change this later."
        error={submitted && !role ? "Choose a workspace role." : undefined}
      >
        <Select
          ref={roleButton}
          name="role"
          placeholder="Choose a role"
          options={roles}
          value={role}
          onChange={(value) => {
            setRole(value);
            setStatus("");
          }}
        />
      </FormField>
      <FormField label="Welcome note" optional counter={`${note.length}/160`}>
        <textarea
          name="note"
          rows={2}
          className="w-full rounded-control border border-input bg-card px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring"
          value={note}
          onChange={(event) => {
            setNote(event.currentTarget.value);
            setStatus("");
          }}
          maxLength={160}
        />
      </FormField>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit">Prepare invite</Button>
        <output className="min-w-0 flex-1 text-xs wrap-anywhere text-muted-foreground">
          {status}
        </output>
      </div>
    </form>
  );
}
