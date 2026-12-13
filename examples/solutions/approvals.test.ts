import { apply, type Snapshot } from "./service";
import { requests, decide, type Approval, type Vote } from "./decisions";
const initial: Snapshot<Approval[]> = { revision: 0, value: requests, receipts: [] };
const command: Vote = { id: "run-42", decision: "approve", reason: "Verified" };
const request = { command, revision: 0, id: "req-1" };
const next = apply(initial, request, decide);
if (
  next.value[0].decision !== "approve" ||
  apply(next, request, decide) !== next ||
  initial.value[0].decision
)
  throw Error("Lost idempotency or mutated input");
function rejects(run: () => unknown) {
  try {
    run();
  } catch {
    return;
  }
  throw Error("Expected failure");
}
rejects(() => apply(next, { ...request, id: "other" }, decide));
rejects(() => decide(next.value, command));
rejects(() => decide(requests, command, false));
rejects(() => decide(requests, { ...command, id: "run-44" }));
rejects(() => decide(requests, { ...command, reason: " " }));
