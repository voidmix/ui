import { useState } from "react";
import { TextField } from "@voidmix/ui/components/text-field";

export default function Example() {
  const [email, setEmail] = useState("maya@acme");
  return (
    <div className="mx-auto grid w-full max-w-[360px] gap-4">
      <TextField label="Workspace name" defaultValue="Maya Labs" maxLength={32} clearable counter />
      <TextField
        label="Workspace URL"
        prefix="acme.app/"
        defaultValue="maya-labs"
        hint="Use lowercase letters, numbers and dashes."
      />
      <TextField
        label="Billing email"
        optional
        type="email"
        value={email}
        onChange={(e) => setEmail(e.currentTarget.value)}
        error={
          email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
            ? "Enter a full email, like maya@acme.com."
            : undefined
        }
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="new-password"
        defaultValue="example-password"
      />
      <TextField label="API key" readOnly copyable value="demo_workspace_key_4821" />
    </div>
  );
}
