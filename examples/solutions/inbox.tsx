import { useMemo } from "react";
import { AgentInbox } from "../screens/agent-inbox";
import { reviewer } from "./reviewer";

export function Inbox() {
  const transport = useMemo(() => reviewer(false), []);
  return <AgentInbox name="Review assistant" transport={transport} />;
}
