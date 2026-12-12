"use client";

import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { AppForm, useAppForm } from "@voidmix/ui/integrations/tanstack-form/extended";

type Settings = {
  workspace: string;
  weeklyDigest: boolean;
  teams: string[];
  firstDelivery: Date | null;
};

const teams = [
  { value: "design", label: "Design" },
  { value: "engineering", label: "Engineering" },
  { value: "support", label: "Support" },
];

export function WorkspaceSettingsForm() {
  const [saved, setSaved] = useState<Settings>({
    workspace: "Studio",
    weeklyDigest: true,
    teams: ["design"],
    firstDelivery: null,
  });
  const [notice, setNotice] = useState("");
  const form = useAppForm({
    defaultValues: saved,
    onSubmit: async ({ value, formApi }) => {
      // Simulate a save. Ignore a response if the draft changed meanwhile.
      await new Promise((resolve) => setTimeout(resolve, 400));
      if (formApi.state.values !== value) return;
      setSaved(value);
      formApi.reset(value);
      setNotice(
        value.weeklyDigest
          ? `Saved for ${value.workspace}. First delivery on ${value.firstDelivery?.toLocaleDateString("en-US")}.`
          : `Saved for ${value.workspace}. Weekly digest is off.`,
      );
    },
  });

  return (
    <AppForm
      form={form}
      aria-label="Workspace settings"
      className="not-prose grid max-w-md gap-4 rounded-xl border border-border bg-card p-4 text-card-foreground"
      onReset={() => setNotice("")}
    >
      <form.AppField
        name="workspace"
        validators={{
          onChange: ({ value }) => (value.trim() ? undefined : "Enter a workspace name."),
        }}
      >
        {(field) => <field.TextField label="Workspace name" />}
      </form.AppField>
      <form.AppField name="weeklyDigest">
        {(field) => (
          <field.Switch
            placement="end"
            label="Weekly digest"
            description="Send teams a recap of workspace activity."
          />
        )}
      </form.AppField>
      <form.Subscribe selector={(state) => state.values.weeklyDigest}>
        {(enabled) =>
          enabled && (
            <>
              <form.AppField
                name="teams"
                validators={{
                  onChange: ({ value }) => (value.length ? undefined : "Choose at least one team."),
                }}
              >
                {(field) => (
                  <field.Combobox
                    label="Recipient teams"
                    placeholder="Find a team"
                    options={teams}
                  />
                )}
              </form.AppField>
              <form.AppField
                name="firstDelivery"
                validators={{
                  onChange: ({ value }) => (value ? undefined : "Choose a first delivery date."),
                }}
              >
                {(field) => (
                  <field.DatePicker label="First delivery" min={new Date()} locale="en-US" />
                )}
              </form.AppField>
            </>
          )
        }
      </form.Subscribe>
      <div className="flex flex-wrap gap-2">
        <form.SubmitButton matchField>Save settings</form.SubmitButton>
        <Button type="reset" variant="outline" matchField>
          Discard changes
        </Button>
      </div>
      <form.Subscribe selector={(state) => state.isDirty}>
        {(dirty) => !dirty && notice && <output className="wrap-anywhere text-sm">{notice}</output>}
      </form.Subscribe>
    </AppForm>
  );
}
