import assert from "node:assert/strict";
const origin = process.argv[2];
async function call(name, args) {
  const response = await fetch(new URL("/mcp", origin), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    }),
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(response.status, 200);
  const { result, error } = await response.json();
  assert.ifError(error);
  assert.ok(!result.isError, result.content[0].text.slice(0, 240));
  return JSON.parse(result.content[0].text);
}
const web = await call("get_component", { slug: "approval-card" });
assert.ok(web.contract.events.includes("onDeny"));
assert.deepEqual(web.contract.controls, ["status"]);
const native = await call("get_component", { platform: "native", slug: "button" });
assert.equal(native.contract.name, "Button");
for (const scenario of ["chat", "approval", "dashboard", "workspace"]) {
  const plan = await call("plan_workflow", { scenario });
  assert.equal(plan.scenario, scenario);
  assert.ok(plan.components.length >= 2);
  assert.match(plan.example, /export function Workspace/);
}
console.log("MCP verified Web and Native contracts and four workflow plans.");
