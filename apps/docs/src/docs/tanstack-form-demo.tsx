"use client";

import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { AppForm, useAppForm } from "@voidmix/ui/integrations/tanstack-form";

export function TanStackFormDemo() {
  const [saved, setSaved] = useState("");
  const form = useAppForm({
    defaultValues: { email: "", confirm: "" },
    onSubmit: async ({ value, formApi }) => {
      // Replace this local delay with your save request.
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (formApi.state.values === value) setSaved(value.email);
    },
  });

  return (
    <AppForm
      form={form}
      className="not-prose grid max-w-md gap-4 rounded-xl border border-border bg-card p-4 text-card-foreground"
      onChange={() => setSaved("")}
      onReset={() => setSaved("")}
    >
      <form.AppField
        name="email"
        validators={{
          onChange: ({ value }) =>
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? undefined : "Enter a valid email address.",
        }}
      >
        {(field) => <field.TextField label="Contact email" type="email" autoComplete="email" />}
      </form.AppField>
      <form.AppField
        name="confirm"
        validators={{
          onChangeListenTo: ["email"],
          onChange: ({ value, fieldApi }) =>
            value && value === fieldApi.form.getFieldValue("email")
              ? undefined
              : "The addresses must match.",
        }}
      >
        {(field) => <field.TextField label="Confirm email" type="email" autoComplete="off" />}
      </form.AppField>
      <div className="flex flex-wrap gap-2">
        <form.SubmitButton matchField>Save contact</form.SubmitButton>
        <Button type="reset" variant="outline" matchField>
          Reset
        </Button>
      </div>
      {saved && <output className="wrap-anywhere text-sm">Saved {saved}.</output>}
    </AppForm>
  );
}
