export const refundBatch = {
  id: "RB-2417",
  title: "Review a refund batch",
  workspace: "Harborline",
  lead: "Refund reviewer",
  model: "Sonnet",
  startedAt: Date.UTC(2026, 10, 12, 14, 8),
  limit: 150,
  seconds: 38.6,
};

export const refundRequests = [
  { id: "RF-6138", reason: "Duplicate charge", amount: 48, outcome: "Ready" },
  { id: "RF-6141", reason: "Missing item", amount: 72, outcome: "Ready" },
  { id: "RF-6144", reason: "Damaged delivery", amount: 180, outcome: "Finance review" },
] as const;

export const readyRefundTotal = refundRequests
  .filter((request) => request.outcome === "Ready")
  .reduce((total, request) => total + request.amount, 0);

export const formatDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
}).format;

export const refundReviewers = [
  { id: "payments", name: "Payments", tone: "teal", start: 4, end: 15.2 },
  { id: "evidence", name: "Evidence", tone: "purple", start: 4, end: 24.4 },
  { id: "policy", name: "Policy", tone: "orange", start: 4, end: 17.5 },
] as const;

type RefundReviewEvent = {
  id: string;
  owner: "lead" | (typeof refundReviewers)[number]["id"];
  label: string;
  kind: "llm" | "tool" | "agent";
  app?: string;
  start: number;
  duration: number;
  failed?: boolean;
  error?: string;
  tokens?: { in: number; out: number };
  cost?: number;
  input: string;
  output?: string;
};

export const refundEvents: RefundReviewEvent[] = [
  {
    id: "intake",
    owner: "lead",
    label: "Read the three requests",
    kind: "llm",
    start: 0,
    duration: 4,
    tokens: { in: 2180, out: 311 },
    cost: 0.012,
    input: "Review the refund requests in " + refundBatch.id + " and prepare a draft for Finance.",
    output:
      "Sent charge reconciliation, evidence collection, and policy checks to separate reviewers.",
  },
  {
    id: "charge-match",
    owner: "payments",
    label: "Match requests to captured charges",
    kind: "tool",
    app: "Payments",
    start: 4,
    duration: 11.2,
    input: refundRequests.map((request) => request.id).join(", "),
    output: "Three captured charges found. RF-6138 is a duplicate and the refund record is clear.",
  },
  {
    id: "evidence",
    owner: "evidence",
    label: "Read the delivery notes",
    kind: "tool",
    app: "Support",
    start: 4,
    duration: 8,
    input: "Delivery notes linked from RF-6141 and RF-6144.",
    output: "The packing slip confirms a missing item. Damage photos are attached to RF-6144.",
  },
  {
    id: "policy",
    owner: "policy",
    label: "Apply the Finance review threshold",
    kind: "agent",
    app: "Refund policy",
    start: 4.3,
    duration: 13.2,
    tokens: { in: 3250, out: 462 },
    cost: 0.018,
    input: "Amounts above " + formatDollars(refundBatch.limit) + " require Finance review.",
    output: "RF-6144 exceeds the threshold. Keep it out of the draft and assign it to Finance.",
  },
  {
    id: "receipt",
    owner: "evidence",
    label: "Open the receipt for RF-6141",
    kind: "tool",
    app: "Evidence store",
    start: 12,
    duration: 3.2,
    failed: true,
    error: "The attachment link expired before the receipt could be retrieved.",
    input: "Receipt attachment linked from support case RF-6141.",
  },
  {
    id: "receipt-retry",
    owner: "evidence",
    label: "Resolve the receipt from its order record",
    kind: "tool",
    app: "Evidence store",
    start: 16.5,
    duration: 7.9,
    input: "Find the receipt by the order reference attached to RF-6141.",
    output: "Receipt recovered. The missing item matches the amount requested.",
  },
  {
    id: "write",
    owner: "lead",
    label: "Prepare the refund draft",
    kind: "llm",
    start: 24.4,
    duration: 8.8,
    tokens: { in: 5196, out: 670 },
    cost: 0.031,
    input: "Combine the charge, evidence, and policy results for " + refundBatch.id + ".",
    output:
      "RF-6138 and RF-6141 total " +
      formatDollars(readyRefundTotal) +
      ". Hold RF-6144 for Finance.",
  },
  {
    id: "save",
    owner: "lead",
    label: "Save the draft for Finance",
    kind: "tool",
    app: "Review queue",
    start: 33.2,
    duration: 5.4,
    input: "Save two ready requests and link the remaining exception to the batch.",
    output: refundBatch.id + " saved. One request awaits Finance review. No payment was issued.",
  },
];
