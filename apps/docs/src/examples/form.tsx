import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { Form, FormField, FormSubmit } from "@voidmix/ui/components/form";
import { TextField } from "@voidmix/ui/components/text-field";

export default function Example() {
  const [saved, setSaved] = useState("");
  return (
    <Form
      className="mx-auto grid w-full max-w-sm gap-4"
      onChange={() => setSaved("")}
      onReset={() => setSaved("")}
      validate={(data) => ({
        title: String(data.get("title")).trim() ? undefined : "Enter a workspace name.",
        slug: /^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(data.get("slug")))
          ? undefined
          : "Use lowercase letters, digits and single hyphens.",
      })}
      onSubmitData={async (data, signal) => {
        // Simulate a name check. No workspace is created.
        await new Promise((resolve) => setTimeout(resolve, 500));
        if (signal.aborted) return;
        const slug = String(data.get("slug"));
        if (slug === "studio") return { slug: "That address is taken. Try studio-team." };
        setSaved(`Draft saved for /${slug}.`);
      }}
    >
      <FormField name="title" label="Workspace name" required>
        <TextField defaultValue="Studio team" maxLength={60} clearable />
      </FormField>
      <FormField
        label="Workspace address"
        name="slug"
        required
        hint="Try saving “studio” to see a conflict."
      >
        <TextField
          prefix="/"
          defaultValue="studio"
          maxLength={48}
          autoCapitalize="none"
          spellCheck={false}
        />
      </FormField>
      <div className="flex flex-wrap items-center gap-2">
        <FormSubmit matchField>Save draft</FormSubmit>
        <Button type="reset" matchField variant="outline">
          Reset
        </Button>
      </div>
      <output className="min-h-5 text-sm wrap-anywhere text-muted-foreground">{saved}</output>
    </Form>
  );
}
