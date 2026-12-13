import { useCallback, useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { Select } from "@voidmix/ui/components/select";
import { Actions, Panel, Nav, field, useRecord, type Route } from "./core";
import { Approvals } from "./approvals";
import { requests, decide, type Approval, type Vote } from "./decisions";
import { resolveRoute, operate, seed, type Ops, type Operation } from "./operations";
import type { Service } from "./service";

const tabs = {
  overview: "Overview",
  runs: "Runs",
  failures: "Failures",
  approvals: "Approvals",
  tools: "Tools",
  memory: "Memory",
  providers: "Providers",
  routing: "Routing",
  evals: "Evals",
  costs: "Costs",
  flags: "Flags",
};
function Edit({
  label,
  initial = "",
  action,
  save,
}: {
  label: string;
  initial?: string;
  action: string;
  save: (text: string) => Promise<boolean>;
}) {
  const [draft, set] = useState<{ base: string; text: string }>();
  const conflict = draft && draft.base !== initial && draft.text !== initial;
  const text = draft?.text ?? initial;
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (conflict) return;
        void save(text).then((ok) => {
          if (ok) set((current) => (current === draft ? undefined : current));
        });
      }}
    >
      <label className="min-w-0 grow text-sm">
        {label}
        <input
          className={field}
          required
          value={text}
          onChange={(e) => set({ base: draft?.base ?? initial, text: e.currentTarget.value })}
        />
      </label>
      <Button type="submit" disabled={!!conflict}>
        {action}
      </Button>
      {conflict && (
        <div className="w-full space-y-2 break-words">
          <p role="alert">Changed elsewhere. Latest value: {initial}</p>
          <Actions>
            <Button type="button" variant="outline" onClick={() => set(undefined)}>
              Use latest
            </Button>
            <Button type="button" variant="outline" onClick={() => set({ base: initial, text })}>
              Keep my draft
            </Button>
          </Actions>
        </div>
      )}
    </form>
  );
}
const options = (names: string[]) => names.map((value) => ({ label: value, value }));
function Evaluation({ go }: { go: Route["go"] }) {
  const [left, base] = useState("v1"),
    [right, compare] = useState("v2"),
    [sample, selectSample] = useState("All");
  const data: Record<string, Record<string, number | null>> = {
    "run-42": { v1: 93, v2: 0, v3: 96 },
    "run-41": { v1: 82, v2: 94, v3: 90 },
    "run-40": { v1: null, v2: 89, v3: 91 },
  };
  const samples = Object.entries(data).filter(([key]) => sample === "All" || key === sample);
  function average(v: string) {
    const values = samples.flatMap(([, r]) => (r[v] == null ? [] : [r[v]]));
    return values.length
      ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)
      : "Missing";
  }
  const versions = options(["v1", "v2", "v3"]);
  return (
    <Panel title="Evaluation">
      <Actions>
        <Select aria-label="Baseline" options={versions} value={left} onChange={base} />
        <Select aria-label="Candidate" options={versions} value={right} onChange={compare} />
      </Actions>
      <Select
        aria-label="Sample"
        value={sample}
        options={options(["All", ...Object.keys(data)])}
        onChange={selectSample}
      />
      <p>
        Average · {average(left)} → {average(right)}
      </p>
      {samples.map(([id, result]) => {
        const before = result[left],
          after = result[right];
        return (
          <Button key={id} variant="outline" onClick={() => go("runs/" + id)}>
            {id} · {before ?? "Missing"} → {after ?? "Missing"}{" "}
            {before != null && after != null && after < before ? "Regression" : ""}
          </Button>
        );
      })}
    </Panel>
  );
}
function Trace({
  id,
  steps,
  go,
  selected,
}: {
  id: string;
  steps: string[];
  go: Route["go"];
  selected: string;
}) {
  const index = Number(selected);
  const count =
    Number.isInteger(index) && index >= 1 && index <= steps.length ? index : steps.length;
  return (
    <>
      <ol>
        {steps.slice(0, count).map((step, i) => (
          <li key={i}>
            {i + 1} · {step}
          </li>
        ))}
      </ol>
      <label>
        Replay recorded steps
        <input
          aria-label="Replay recorded steps"
          type="range"
          className="w-full"
          min={1}
          max={steps.length}
          value={count}
          onChange={(e) => go("runs/" + id + "/" + e.currentTarget.value)}
        />
      </label>
    </>
  );
}
export function AgentOps({
  page,
  go,
  navigate,
  scope = "studio",
  service,
  reviewService,
  canEdit = true,
}: Route & {
  service?: Service<Ops, Operation>;
  reviewService?: Service<Approval[], Vote>;
  canEdit?: boolean;
}) {
  const [view, id] = (page || "overview").split("/");
  const [project, filter] = useState("All"),
    [model, pick] = useState("All"),
    [days, range] = useState("30"),
    [group, change] = useState("Finance"),
    [test, check] = useState(""),
    [search, find] = useState(""),
    [condition, chooseRule] = useState("Default"),
    [offline, simulate] = useState(false),
    [failConnection, simulateConnection] = useState(false),
    [cause, filterCause] = useState("All");
  const key = scope + ".approvals";
  const approval = useRecord(key, requests, decide, reviewService);
  const remoteApprovals = reviewService ? approval.value : undefined;
  const reduce = useCallback(
    (state: Ops, a: Operation) => {
      const raw = reviewService ? null : localStorage.getItem("voidmix.demo." + key);
      const votes: Approval[] = reviewService
        ? (remoteApprovals ?? [])
        : raw
          ? JSON.parse(raw).value
          : requests;
      return operate(
        state,
        a,
        votes.some((r) => r.id === a.key && r.decision === "approve"),
        canEdit,
      );
    },
    [canEdit, key, reviewService, remoteApprovals],
  );
  const { value: s, status, busy, submit } = useRecord(scope + ".ops", seed, reduce, service);
  if (!s) return status;
  const rows = s.runs.filter(
    (r) =>
      (project === "All" || r.project === project) &&
      (model === "All" || r.model === model) &&
      r.days < Number(days),
  );
  const failed = rows.filter((r) => r.failed && !s.runs.some((n) => n.parent === r.id));
  const total = rows.reduce((v, r) => v + r.cents, 0);
  const row = s.runs.find((r) => r.id === id);
  const note = s.memory[group];
  const chain = s.rules?.[condition] ?? s.route;
  const { model: routed, rule } = resolveRoute(s, condition, offline ? chain[0] : undefined);
  const groups = [...new Set(failed.map((r) => r.cause ?? "Other"))];
  const failures = failed.filter((r) => cause === "All" || cause === (r.cause ?? "Other"));
  return (
    <>
      <Nav pages={tabs} page={view} go={go} />
      {status}
      {view === "runs" && approval.status}
      {["overview", "runs", "failures", "costs"].includes(view) && (
        <Actions>
          <Select
            aria-label="Project"
            options={[{ label: "All projects", value: "All" }, ...options(["Finance", "Research"])]}
            value={project}
            onChange={filter}
          />
          <Select
            aria-label="Model"
            options={[
              { label: "All models", value: "All" },
              ...options([...new Set(s.runs.map((r) => r.model))]),
            ]}
            value={model}
            onChange={pick}
          />
          <Select
            aria-label="Days"
            options={["1", "7", "30"].map((value) => ({ value, label: value + " days" }))}
            value={days}
            onChange={range}
          />
        </Actions>
      )}
      {view === "overview" && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ["runs", "Total runs", String(rows.length)],
              ["failures", "Open failures", String(failed.length)],
              ["costs", "Usage", "$" + (total / 100).toFixed(2)],
            ].map(([target, label, metric]) => (
              <button
                key={target}
                onClick={() => go(target)}
                className="grid gap-3 rounded-xl border border-border p-5 text-start hover:bg-muted"
              >
                <span className="flex justify-between text-sm text-muted-foreground">
                  {label}
                  <span aria-hidden="true">↗</span>
                </span>
                <span className="text-3xl font-semibold tracking-tight tabular-nums">{metric}</span>
              </button>
            ))}
          </div>
          <Panel title="Spend by model">
            {model === "All" && !rows.length && <p>No usage for this date range</p>}
            {[...new Set(rows.map((r) => r.model))].map((name, i) => {
              const cost = rows
                .filter((r) => r.model === name)
                .reduce((sum, r) => sum + r.cents, 0);
              return (
                <button
                  key={name}
                  className="grid gap-2 text-start"
                  onClick={() => {
                    pick(name);
                    go("costs");
                  }}
                >
                  <span className="flex justify-between text-sm">
                    {name}
                    <strong>{"$" + (cost / 100).toFixed(2)}</strong>
                  </span>
                  <span className="h-2 rounded-full bg-muted">
                    <span
                      className={
                        "block h-full rounded-full " +
                        (i % 2 ? "bg-foreground/50" : "bg-foreground")
                      }
                      style={{ width: (100 * cost) / (total || 1) + "%" }}
                    />
                  </span>
                </button>
              );
            })}
          </Panel>
          {failed.map((r) => (
            <Panel key={r.id} title={"Export timed out · " + r.id}>
              <Actions>
                <span className="grow text-sm text-muted-foreground">
                  {r.project} · {r.model} · {r.owner || "Unassigned"}
                </span>
                <Button onClick={() => go("runs/" + r.id)}>Inspect run</Button>
              </Actions>
            </Panel>
          ))}
        </>
      )}
      {(view === "runs" || view === "failures" || view === "costs") && (
        <Panel
          title={
            view === "costs"
              ? "Usage · $" + (total / 100).toFixed(2)
              : view === "runs"
                ? "Run explorer"
                : cause !== "All"
                  ? cause
                  : groups.length === 1
                    ? groups[0]
                    : "All failures"
          }
        >
          {view === "failures" && (
            <Select
              aria-label="Failure cause"
              options={options(["All", ...groups])}
              value={cause}
              onChange={filterCause}
            />
          )}
          {!(view === "failures" ? failures : rows).length && <p>No matching runs</p>}
          {(view === "failures" ? failures : rows).map((r) => (
            <div className="grid gap-2 border-b border-border pb-3" key={r.id}>
              <Actions>
                <Button variant="outline" onClick={() => go("runs/" + r.id)}>
                  {r.id}
                </Button>
                <span>
                  {r.project} · {r.model} · {r.failed ? "Timed out" : "Complete"} ·{" "}
                  {r.owner || "Unassigned"} · {"$" + (r.cents / 100).toFixed(2)}
                </span>
              </Actions>
              {view === "failures" && (
                <Actions>
                  {r.cause ?? "Other"}
                  <Button
                    disabled={!canEdit || busy}
                    onClick={() => void submit({ type: "flag", key: r.id })}
                  >
                    {r.flagged ? "Unmark" : "Mark for review"}
                  </Button>
                </Actions>
              )}
              {view === "failures" && (
                <Edit
                  initial={r.owner}
                  label="Owner"
                  action="Assign"
                  save={(value) => submit({ type: "assign", key: r.id, value })}
                />
              )}
            </div>
          ))}
          {view === "costs" && (
            <>
              {total > s.budget && <p role="alert">Over budget</p>}
              <Edit
                initial={String(s.budget)}
                label="Budget (cents)"
                action="Save budget"
                save={(key) => submit({ type: "budget", key })}
              />
              <a
                download="costs.csv"
                href={
                  "data:text/csv;charset=utf-8," +
                  encodeURIComponent(
                    [
                      "run,model,cents",
                      ...rows.map((r) => [r.id, r.model, r.cents].join(",")),
                    ].join("\n"),
                  )
                }
              >
                Export CSV
              </a>
              {navigate && (
                <Button
                  variant="outline"
                  onClick={() => {
                    const snapshot = new URLSearchParams({
                      project,
                      model,
                      days,
                      cents: String(total),
                      runs: String(rows.length),
                    });
                    navigate("billing/usage?" + snapshot);
                  }}
                >
                  View billing usage
                </Button>
              )}
            </>
          )}
        </Panel>
      )}
      {view === "runs" && row && (
        <Panel title={"Trace · " + row.id}>
          <Trace
            id={row.id}
            steps={
              row.events?.map((event) => event.name) ?? [
                "Load " + row.project + " context",
                row.model + " · Generate report",
                "Export · " + (row.failed ? "Timeout (30s)" : "Delivered"),
              ]
            }
            go={go}
            selected={page.split("/")[2] ?? ""}
          />
          <details>
            <summary>Logs and evidence</summary>
            {row.events?.map((event) => (
              <p key={event.at}>
                {event.at} · {event.detail}
              </p>
            ))}
            {row.matched && (
              <p>
                Matched rule · {row.matched} → {row.model}
              </p>
            )}
            <p>
              {row.id} · {row.project} · {row.cents} cents
            </p>
          </details>
          {row.parent && <Button onClick={() => go("runs/" + row.parent)}>Original run</Button>}
          {row.failed && (
            <Actions>
              <Button variant="outline" onClick={() => go("approvals/review/" + row.id)}>
                Review approval
              </Button>
              {s.runs.some((r) => r.parent === row.id) ? (
                <Button onClick={() => go("runs/" + row.id + "-retry")}>View retry</Button>
              ) : (
                <Button
                  disabled={
                    busy ||
                    !canEdit ||
                    !approval.value?.some((r) => r.id === row.id && r.decision === "approve")
                  }
                  onClick={async () => {
                    if (await submit({ type: "retry", key: row.id }))
                      go("runs/" + row.id + "-retry");
                  }}
                >
                  Retry run
                </Button>
              )}
            </Actions>
          )}
        </Panel>
      )}
      {view === "approvals" && (
        <Approvals
          service={reviewService}
          scope={scope}
          page={page.split("/").slice(1).join("/")}
          go={(next) => go("approvals/" + next)}
          readOnly={!canEdit}
        />
      )}
      {view === "tools" && (
        <Panel title="Permission matrix">
          {Object.entries(s.tools).map(([key, val]) => (
            <label key={key}>
              <input
                type="checkbox"
                aria-label={key}
                checked={val}
                disabled={busy || !canEdit}
                onChange={() => void submit({ type: "permission", key })}
              />{" "}
              {key}
              <span className="block text-sm text-muted-foreground">
                {val ? "Disable" : "Allow"} {key.split(" / ")[1]} for {key.split(" / ")[0]} ·{" "}
                {key === "Reviewer / Export" ? failed.length + " retries affected" : "Future calls"}
              </span>
            </label>
          ))}
          <p>Disabling reviewer export blocks retries.</p>
        </Panel>
      )}
      {view === "memory" && (
        <Panel title="Project memory">
          <Select
            aria-label="Scope"
            value={group}
            options={options(Object.keys(s.memory))}
            onChange={change}
          />
          <input
            className={field}
            placeholder="Search notes"
            aria-label="Search notes"
            value={search}
            onChange={(e) => find(e.currentTarget.value)}
          />
          {!note.deleted && note.text.toLowerCase().includes(search.toLowerCase()) && (
            <Edit
              key={group}
              initial={note.text}
              label="Note"
              action="Save"
              save={(value) => submit({ type: "memory", key: group, value })}
            />
          )}
          <Button variant="outline" onClick={() => void submit({ type: "delete", key: group })}>
            {note.deleted ? "Restore" : "Delete"}
          </Button>
        </Panel>
      )}
      {view === "providers" && (
        <Panel title="Model connections">
          <Edit
            label="Demo provider name"
            action="Add or toggle"
            save={(key) => submit({ type: "provider", key })}
          />
          <label>
            <input
              type="checkbox"
              checked={failConnection}
              onChange={(e) => simulateConnection(e.currentTarget.checked)}
            />{" "}
            Simulate connection failure
          </label>
          {[...new Set([...s.providers, ...s.route, ...Object.values(s.rules ?? {}).flat()])].map(
            (key) => (
              <Actions key={key}>
                {key} · Credential •••• · Routes{" "}
                {Object.entries({ Default: s.route, ...s.rules })
                  .filter(([, list]) => list.includes(key))
                  .map(([name]) => name)
                  .join(", ") || "None"}
                <Button
                  variant="outline"
                  onClick={() =>
                    check(
                      key +
                        (failConnection
                          ? " failed. Retry the connection."
                          : s.providers.includes(key)
                            ? " connected"
                            : " unavailable"),
                    )
                  }
                >
                  Test
                </Button>
                <Button onClick={() => void submit({ type: "provider", key })}>
                  {s.providers.includes(key) ? "Disable" : "Enable"}
                </Button>
              </Actions>
            ),
          )}
          <p role="status">{test}</p>
        </Panel>
      )}
      {view === "routing" && (
        <Panel title="First available provider">
          <Edit
            key={condition}
            label="Priority, separated by commas"
            initial={chain.join(", ")}
            action="Save route"
            save={(key) => submit({ type: "route", key, value: condition })}
          />
          <Select
            aria-label="Route condition"
            options={options(["Default", ...Object.keys(s.memory)])}
            value={condition}
            onChange={chooseRule}
          />
          <label>
            <input
              type="checkbox"
              checked={offline}
              onChange={(e) => simulate(e.currentTarget.checked)}
            />{" "}
            Simulate primary outage
          </label>
          <p>Matched rule · {rule}</p>
          <p>Current provider · {routed ?? "None available"}</p>
          <p>
            Fallback ·{" "}
            {chain.find(
              (m) => m !== routed && s.providers.includes(m) && (!offline || m !== chain[0]),
            ) ?? "None"}
          </p>
        </Panel>
      )}
      {view === "evals" && <Evaluation go={go} />}
      {view === "flags" && (
        <Panel title="New report renderer">
          <p>{s.rollout} of every 100 accounts</p>
          <Edit
            label="Rollout (%)"
            initial={String(s.rollout)}
            action="Apply"
            save={(key) => submit({ type: "rollout", key })}
          />
          <Button
            variant="outline"
            onClick={() => void submit({ type: "rollback", key: String(s.previous) })}
          >
            Roll back to {s.previous}%
          </Button>
        </Panel>
      )}
      {!!s.audit.length && (
        <Panel title="Change history">
          <ol>
            {s.audit.map((event, i) => (
              <li key={i}>{event}</li>
            ))}
          </ol>
        </Panel>
      )}
    </>
  );
}
