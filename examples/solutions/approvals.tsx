import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { Nav, Panel, Actions, useRecord, field, type Route } from "./core";
import type { Service } from "./service";
import { requests, decide, type Vote, type Approval } from "./decisions";
export function Approvals({
  page,
  go,
  scope = "studio",
  service,
  readOnly = false,
}: Route & { service?: Service<Approval[], Vote>; readOnly?: boolean }) {
  const { value, status, busy, submit } = useRecord(
    scope + ".approvals",
    requests,
    decide,
    service,
  );
  const [notes, edit] = useState<Record<string, string>>({});
  if (!value) return status;
  const [view, id] = page.split("/");
  const row = value.find((r) => r.id === id);
  const available = (r: Approval) => !r.decision && (r.expires ?? Infinity) > Date.now();
  const inbox = value.filter(available);
  const list = view === "history" ? value.filter((r) => !available(r)) : inbox;
  async function review(id: string, decision: Vote["decision"]) {
    if (!readOnly && (await submit({ id, decision, reason: notes[id] ?? "" }))) {
      edit((old) => ({ ...old, [id]: "" }));
      go("history");
    }
  }
  return (
    <>
      <Nav
        page={page || "inbox"}
        go={go}
        pages={{ inbox: "Inbox (" + inbox.length + ")", history: "History" }}
      />
      {status}
      {view === "review" ? (
        row ? (
          <Panel title={row.title}>
            <p>{row.policy}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg bg-muted p-4">
                Before<p>{row.before}</p>
              </div>
              <div className="rounded-lg bg-muted p-4">
                After<p>{row.after}</p>
              </div>
            </div>
            {available(row) ? (
              readOnly ? (
                <p>Review permission required</p>
              ) : (
                <>
                  <label>
                    Decision reason
                    <textarea
                      className={field}
                      value={notes[row.id] ?? ""}
                      onChange={(e) => {
                        const text = e.currentTarget.value;
                        edit((old) => ({ ...old, [row.id]: text }));
                      }}
                    />
                  </label>
                  <Actions>
                    {(["approve", "reject"] as const).map((d) => (
                      <Button
                        variant={d === "approve" ? "primary" : "outline"}
                        key={d}
                        disabled={busy || !notes[row.id]?.trim()}
                        onClick={() => void review(row.id, d)}
                      >
                        {d === "approve" ? "Approve" : "Reject"}
                      </Button>
                    ))}
                  </Actions>
                </>
              )
            ) : (
              <p role="status">
                {row.decision ?? "Expired"} · {row.reason}
              </p>
            )}
          </Panel>
        ) : (
          <p role="alert">Request not found</p>
        )
      ) : (
        <Panel title={view === "history" ? "Decision history" : "Awaiting review"}>
          {!list.length && <p>No requests</p>}
          {list.map((r) => (
            <button
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-3 text-start hover:underline"
              onClick={() => go("review/" + r.id)}
            >
              <span>{r.title}</span>
              <span className="text-sm text-muted-foreground">
                {r.decision ?? (available(r) ? "Review →" : "Expired")}
              </span>
            </button>
          ))}
        </Panel>
      )}
    </>
  );
}
