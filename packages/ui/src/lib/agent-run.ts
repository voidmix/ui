export type AgentStatus = "queued" | "running" | "waiting" | "done" | "failed";
export type AgentDecision = "approve" | "reject" | "retry" | "dismiss";
export const decisionStatus = {
  approve: "running",
  reject: "failed",
  retry: "running",
  dismiss: "done",
} as const satisfies Record<AgentDecision, AgentStatus>;

export interface AgentRequest {
  id: string;
  /** Change for each request, even if the same agent repeats identical work. */
  requestId?: string;
  status: AgentStatus;
}

export function requestRevision(request: AgentRequest, ...details: unknown[]) {
  return JSON.stringify([request.requestId, request.status, ...details]);
}
