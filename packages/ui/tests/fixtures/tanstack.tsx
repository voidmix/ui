import { useRef, useState } from "react";
import { AppForm, useAppForm } from "../../src/integrations/tanstack-form";

export function TanStackFixture() {
  const finish = useRef<() => void>(undefined);
  const [result, setResult] = useState("");
  const form = useAppForm({
    defaultValues: { name: "", note: "", role: null as string | null, notify: true },
    onSubmit: async ({ value }) => {
      if (value.name === "reject") throw new Error("Offline");
      await new Promise<void>((resolve) => {
        finish.current = resolve;
      });
      setResult(JSON.stringify(value));
    },
  });
  return (
    <main className="max-w-sm p-4">
      <AppForm form={form} className="grid gap-4" submitError="Save failed">
        <form.AppField
          name="role"
          validators={{ onBlur: ({ value }) => (value ? undefined : "Choose a role") }}
        >
          {(field) => (
            <field.Select label="Role" options={[{ value: "editor", label: "Editor" }]} />
          )}
        </form.AppField>
        <form.AppField
          name="name"
          validators={{
            onChange: ({ value }) => (value.trim() ? undefined : { message: "Enter a name" }),
          }}
        >
          {(field) => <field.TextField label="Name" />}
        </form.AppField>
        <form.AppField name="note">{(field) => <field.TextArea label="Note" />}</form.AppField>
        <form.AppField name="notify">{(field) => <field.Checkbox label="Notify" />}</form.AppField>
        <form.SubmitButton>Save</form.SubmitButton>
        <button type="reset">Reset</button>
      </AppForm>
      <button onClick={() => finish.current?.()}>Resolve</button>
      <output>{result}</output>
    </main>
  );
}
