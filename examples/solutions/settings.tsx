import { requireEditor } from "./service";
import { useState } from "react";
import { AccountSettings, type Account } from "../blocks/settings-account";
import { Nav, type Route } from "./core";
const account: Account = {
  workspace: "Orbit",
  slug: "orbit",
  description: "Design studio",
  timezone: "UTC",
  name: "Mina Chen",
  email: "mina@example.org",
  alerts: true,
  digest: true,
};
export function Settings({
  page,
  go,
  scope = "studio",
  save,
  onIdentity,
  onDirty,
}: Route & { save?: (value: Account) => Promise<void> }) {
  const key = scope + ".account";
  const [initial, set] = useState<Account>(
    () =>
      JSON.parse(localStorage.getItem(key) ?? "null") ?? {
        ...account,
        workspace: localStorage.getItem(scope + ".demo-auth.org") ?? account.workspace,
      },
  );
  const [dirty, mark] = useState(false);
  return (
    <>
      <Nav
        page={page || "profile"}
        go={(next) => {
          if (!dirty || confirm("Discard unsaved changes?")) {
            onDirty?.(false);
            mark(false);
            go(next);
          }
        }}
        pages={{ profile: "Profile", workspace: "Organization", notifications: "Notifications" }}
      />
      <AccountSettings
        key={page}
        initial={initial}
        onDirty={(isDirty) => {
          mark(isDirty);
          onDirty?.(isDirty);
        }}
        page={page === "workspace" || page === "notifications" ? page : "profile"}
        checkSlug={async (slug) => slug !== "admin"}
        save={async (value) => {
          if (save) await save(value);
          else {
            requireEditor(scope);
            localStorage.setItem(key, JSON.stringify(value));
          }
          onIdentity?.(value.workspace);
          onDirty?.(false);
          set(value);
          mark(false);
        }}
      />
    </>
  );
}
