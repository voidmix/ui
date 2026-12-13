export type Decision = "approve" | "reject";
export type Approval = {
  id: string;
  title: string;
  policy: string;
  before: string;
  after: string;
  expires?: number;
  decision?: Decision;
  reason?: string;
};
export type Vote = { id: string; decision: Decision; reason: string };
export const requests: Approval[] = [
  {
    id: "run-42",
    title: "Retry report export",
    policy: "External delivery · Reviewer required",
    before: "Export paused after timeout",
    after: "Retry generation and send to Finance",
  },
  {
    id: "run-43",
    title: "Increase project limit",
    policy: "Spend review · Finance required",
    before: "$120 per month",
    after: "$240 per month",
  },
  {
    id: "run-44",
    title: "Archive old logs",
    policy: "Retention · Expired",
    before: "Keep 90 days",
    after: "Keep 30 days",
    expires: 1,
  },
];
export function decide(rows: Approval[], vote: Vote, canReview = true, now = Date.now()) {
  const row = rows.find((r) => r.id === vote.id);
  if (!canReview) throw Error("Review permission required");
  if (!row || row.decision || (row.expires ?? Infinity) <= now)
    throw Error("Request no longer available");
  if (!["approve", "reject"].includes(vote.decision) || !vote.reason.trim())
    throw Error("Choose a decision and provide a reason");
  return rows.map((r) =>
    r === row ? { ...r, decision: vote.decision, reason: vote.reason.trim() } : r,
  );
}
