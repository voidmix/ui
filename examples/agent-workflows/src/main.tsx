import { createRoot } from "react-dom/client";
import { Workspace, type Workflow } from "./workspace";
import { createStore } from "./workflow";
import "./styles.css";

const http: Workflow = async (command) => {
  const response = await fetch("/api/tasks", {
    method: command ? "POST" : "GET",
    headers: command ? { "Content-Type": "application/json" } : {},
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok && response.status !== 409) throw new Error("Request failed");
  const snapshot = await response.json();
  if (!Number.isSafeInteger(snapshot?.revision) || !Array.isArray(snapshot.requests))
    throw new Error("Unexpected task response");
  return { snapshot, conflict: response.status === 409 };
};

const store = createStore();
const local: Workflow = async (command) => {
  await new Promise((resolve) => setTimeout(resolve, 250));
  return store(command);
};

const remote = import.meta.env.MODE === "api";
createRoot(document.getElementById("root")!).render(
  <Workspace
    workflow={remote ? http : local}
    contextLabel={remote ? "Shared local server" : "This tab only"}
  />,
);
