import type { HapticIntent } from "./interaction";

export type ApprovalRisk = "low" | "medium" | "high";
export type AgentRunStatus =
  | "queued"
  | "running"
  | "waitingApproval"
  | "succeeded"
  | "failed"
  | "cancelled";

export type SemanticBadgeTone = "neutral" | "info" | "success" | "warning" | "danger" | "purple";

export interface RiskToken {
  label: string;
  tone: SemanticBadgeTone;
  haptic: HapticIntent;
}

export interface RunStatusToken {
  label: string;
  tone: SemanticBadgeTone;
  live: boolean;
}

export const AGENT_RISK_TOKENS: Record<ApprovalRisk, RiskToken> = {
  low: { label: "Low", tone: "neutral", haptic: "confirm" },
  medium: { label: "Medium", tone: "warning", haptic: "approve" },
  high: { label: "High", tone: "danger", haptic: "destructive" },
};

export const AGENT_RUN_STATUS_TOKENS: Record<AgentRunStatus, RunStatusToken> = {
  queued: { label: "Queued", tone: "neutral", live: false },
  running: { label: "Running", tone: "info", live: true },
  waitingApproval: { label: "Needs approval", tone: "warning", live: true },
  succeeded: { label: "Succeeded", tone: "success", live: false },
  failed: { label: "Failed", tone: "danger", live: false },
  cancelled: { label: "Cancelled", tone: "neutral", live: false },
};
