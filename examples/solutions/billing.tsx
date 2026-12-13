import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { Panel, Actions, Nav, useRecord, type Route } from "./core";
import type { Service } from "./service";
type Account = { plan: string; invoices: string[] };
const initial: Account = { plan: "Personal", invoices: [] };
function change(s: Account, plan: string) {
  if (plan === "declined") throw Error("Payment declined. Choose a different payment method.");
  if (plan === s.plan) return s;
  return { plan, invoices: [plan + " · " + (plan === "Team" ? "$24" : "$0"), ...s.invoices] };
}
export function Billing({
  page,
  go,
  scope = "studio",
  service,
}: Route & { service?: Service<Account, string> }) {
  const { value, status, submit, busy } = useRecord(scope + ".billing", initial, change, service);
  const [decline, set] = useState(false);
  if (!value) return status;
  const [section, query] = page.split("?");
  const params = new URLSearchParams(query);
  const cents = Number(params.get("cents"));
  const hasSnapshot = params.has("cents") && Number.isSafeInteger(cents) && cents >= 0;
  function show(next: string) {
    go(next + (hasSnapshot && next !== "plan" ? "?" + params : ""));
  }
  const next = value.plan === "Team" ? "Personal" : "Team";
  return (
    <>
      <Nav
        page={section || "plan"}
        go={show}
        pages={{ plan: "Plans", usage: "Usage", invoices: "Invoices" }}
      />
      {status}
      <Panel title={value.plan + " · simulated billing"}>
        {hasSnapshot && (section === "usage" || section === "invoices") && (
          <p>
            Cost snapshot · {params.get("project")} / {params.get("model")} · {params.get("days")}{" "}
            days · {params.get("runs")} runs · ${(cents / 100).toFixed(2)}
          </p>
        )}
        {section === "invoices" ? (
          value.invoices.length ? (
            value.invoices.map((line, i) => (
              <p key={i}>
                #{value.invoices.length - i} · {line}
              </p>
            ))
          ) : (
            <p>No invoices</p>
          )
        ) : section === "usage" ? (
          <>
            <p>12 of {value.plan === "Team" ? 200 : 20} runs used</p>
            <Button onClick={() => show("invoices")}>View invoices</Button>
          </>
        ) : (
          <Actions>
            <label>
              <input
                type="checkbox"
                checked={decline}
                onChange={(e) => set(e.currentTarget.checked)}
              />{" "}
              Simulate decline
            </label>
            <Button
              disabled={busy}
              onClick={async () => {
                if (await submit(decline ? "declined" : next)) go("usage");
              }}
            >
              Switch to {next}
            </Button>
          </Actions>
        )}
      </Panel>
    </>
  );
}
