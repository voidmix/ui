import { operate, seed, resolveRoute } from "./operations";
const retry = { type: "retry", key: "run-42" } as const;
const next = operate(seed, retry, true);
if (next.runs[0].parent !== "run-42" || next.runs.length !== seed.runs.length + 1)
  throw Error("Missing retry");
function rejects(run: () => unknown) {
  try {
    run();
  } catch {
    return;
  }
  throw Error("Invalid operation accepted");
}
rejects(() => operate(seed, retry, false));
rejects(() => operate(next, retry, true));
rejects(() => operate(seed, retry, true, false));
rejects(() => operate(seed, { type: "route", key: "Nova,Nova" }, true));
const disabled = operate(seed, { type: "provider", key: "Orbit" }, true);
if (operate(disabled, retry, true).runs[0].model !== "Nova") throw Error("No fallback");
const rollout = operate(seed, { type: "rollout", key: "80" }, true);
if (operate(rollout, { type: "rollback", key: "" }, true).rollout !== seed.rollout)
  throw Error("Rollback failed");

const conditional = operate(seed, { type: "route", key: "Nova,Orbit", value: "Finance" }, true);
const retried = operate(conditional, retry, true);
if (
  retried.runs[0].matched !== "Finance" ||
  retried.runs[0].model !== "Nova" ||
  !retried.audit[0].includes("Finance → Nova")
)
  throw Error("Missing rule trace");
if (
  resolveRoute(conditional, "Finance", "Nova").model !== "Orbit" ||
  resolveRoute(conditional, "Research").rule !== "Default"
)
  throw Error("Incorrect project fallback");
