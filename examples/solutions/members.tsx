import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { Panel, Actions, Nav, field, useRecord, type Route } from "./core";
import type { Service } from "./service";
type Team = { people: { email: string; role: string }[]; events: string[] };
type Change = { email: string; role: string };
const team: Team = { people: [{ email: "ana@example.org", role: "Editor" }], events: [] };
export function changeRole(state: Team, { email, role }: Change) {
  if (!["Editor", "Viewer", "Invited", "Revoked"].includes(role)) throw Error("Invalid role");
  const member = state.people.find((m) => m.email === email);
  if (role === "Invited" && member) throw Error("Already invited");
  if (role !== "Invited" && !member) throw Error("Unknown member");
  const people = member
    ? state.people.map((m) => (m === member ? { email, role } : m))
    : [...state.people, { email, role }];
  return { people, events: [email + " → " + role, ...state.events] };
}
export function Members({
  scope = "studio",
  page,
  go,
  service,
}: Route & { service?: Service<Team, Change> }) {
  const { value, status, submit, busy } = useRecord(scope + ".team", team, changeRole, service);
  const [email, set] = useState("");
  const [actor, as] = useState(() => sessionStorage.getItem(scope + ".actor") ?? "");
  function preview(email: string) {
    if (email) sessionStorage.setItem(scope + ".actor", email);
    else sessionStorage.removeItem(scope + ".actor");
    as(email);
    window.dispatchEvent(new Event("voidmix-actor"));
  }
  if (!value) return status;
  return (
    <>
      <Nav page={page || "team"} go={go} pages={{ team: "Members", audit: "Audit trail" }} />
      {status}
      {actor && (
        <Actions>
          Previewing {actor} · {value.people.find((p) => p.email === actor)?.role ?? "Revoked"}
          <Button onClick={() => preview("")}>Exit preview</Button>
        </Actions>
      )}
      {page === "audit" ? (
        <Panel title="Role history">
          {value.events.length
            ? value.events.map((line, i) => <p key={i}>{line}</p>)
            : "No changes"}
        </Panel>
      ) : (
        <Panel title="Members">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await submit({ email: email.trim().toLowerCase(), role: "Invited" })) set("");
            }}
          >
            <input
              className={field}
              type="email"
              required
              placeholder="Invite by email"
              aria-label="Invite by email"
              value={email}
              onChange={(e) => set(e.currentTarget.value)}
            />
            <Button disabled={busy} type="submit">
              Invite
            </Button>
          </form>
          {value.people.map((m) => (
            <Actions key={m.email}>
              <span className="grow break-all">
                {m.email} · {m.role}
              </span>
              {!actor && m.role === "Editor" && value.events.length > 0 && (
                <Button variant="ghost" onClick={() => preview(m.email)}>
                  Preview as {m.email}
                </Button>
              )}
              {(m.role === "Invited" ? ["Viewer"] : ["Editor", "Viewer", "Revoked"])
                .filter((r) => m.role !== r)
                .map((role) => (
                  <Button
                    key={role}
                    disabled={busy}
                    variant="outline"
                    onClick={() => void submit({ email: m.email, role })}
                  >
                    {m.role === "Invited" ? "Accept invitation" : role}
                  </Button>
                ))}
            </Actions>
          ))}
        </Panel>
      )}
    </>
  );
}
