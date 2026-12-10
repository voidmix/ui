import { useState } from "react";
import { CasePlan, type CaseFile } from "@voidmix/ui/components/case-plan";
import { Switch } from "@voidmix/ui/components/switch";
const StripeLogo = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M7.6 5.4c0-.6.5-.9 1.3-.9 1.1 0 2.5.4 3.5 1V2.6c-1.1-.4-2.3-.7-3.5-.7-2.8 0-4.7 1.5-4.7 3.9 0 3.8 5.2 3.2 5.2 4.8 0 .7-.6 1-1.5 1-1.3 0-2.9-.5-4.1-1.2v2.9c1.3.6 2.8.9 4.1.9 2.9 0 4.9-1.4 4.9-3.9 0-4.1-5.2-3.4-5.2-4.9Z"
      fill="#635bff"
    />
  </svg>
);

const ShieldLogo = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M8 2.2l4.8 1.8v3.7c0 3-2 5-4.8 6.1-2.8-1.1-4.8-3.1-4.8-6.1V4L8 2.2Z"
      stroke="#10b981"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

const DocLogo = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path
      d="M4.2 2.4h5.2l2.4 2.4v8.8a1 1 0 0 1-1 1H4.2a1 1 0 0 1-1-1V3.4a1 1 0 0 1 1-1ZM5.6 7.5h4.8M5.6 10.2h3.6"
      stroke="#3b82f6"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const GitHubLogo = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M8 1.6a6.4 6.4 0 0 0-2.02 12.47c.32.06.44-.14.44-.31v-1.1c-1.79.39-2.16-.86-2.16-.86-.29-.74-.72-.94-.72-.94-.59-.4.04-.39.04-.39.65.05 1 .67 1 .67.58 1 1.52.71 1.89.54.06-.42.23-.71.41-.87-1.43-.16-2.93-.71-2.93-3.17 0-.7.25-1.28.66-1.73-.07-.16-.29-.81.06-1.69 0 0 .54-.17 1.77.66a6.1 6.1 0 0 1 3.22 0c1.23-.83 1.77-.66 1.77-.66.35.88.13 1.53.06 1.69.41.45.66 1.03.66 1.73 0 2.47-1.5 3.01-2.94 3.17.23.2.44.59.44 1.19v1.77c0 .17.12.37.44.31A6.4 6.4 0 0 0 8 1.6Z"
    />
  </svg>
);

const RadarLogo = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="5.5" stroke="#f59e0b" strokeWidth="1.4" />
    <path d="M8 8l3.2-3.2" stroke="#f59e0b" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="8" cy="8" r="1.4" fill="#f59e0b" />
  </svg>
);

const CASES: CaseFile[] = [
  {
    id: "claim-4821",
    name: "Claim #4821",
    detail: "Water damage · Home policy",
    color: "var(--info)",
    stages: [
      { id: "intake", label: "Intake" },
      { id: "assess", label: "Assessment" },
      { id: "settle", label: "Settlement" },
    ],
    items: [
      { id: "form", label: "Claim form" },
      { id: "policy", label: "Policy ledger", at: 1200 },
      { id: "photos", label: "Photos", at: 2800 },
      { id: "quote", label: "Plumber quote", at: 5400 },
    ],
    tasks: [
      {
        id: "read",
        stage: "intake",
        label: "Read the claim",
        kind: "agent",
        by: "Intake agent",
        entry: ["form"],
      },
      {
        id: "coverage",
        stage: "intake",
        label: "Check coverage",
        kind: "tool",
        by: "Policy API",
        logo: <DocLogo />,
        entry: ["read", "policy"],
      },
      {
        id: "damage",
        stage: "assess",
        label: "Assess the damage",
        kind: "agent",
        by: "Vision agent",
        color: "var(--ui-violet)",
        entry: ["coverage", "photos"],
      },
      {
        id: "fraud",
        stage: "assess",
        label: "Fraud screening",
        kind: "tool",
        by: "Risk engine",
        logo: <ShieldLogo />,
        entry: ["coverage"],
        optional: true,
      },
      {
        id: "approve",
        stage: "settle",
        label: "Approve the payout",
        kind: "person",
        by: "Mara Lindqvist",
        entry: ["verified", "quote"],
      },
      {
        id: "payout",
        stage: "settle",
        label: "Send payout",
        kind: "tool",
        by: "Stripe",
        logo: <StripeLogo />,
        entry: ["approve"],
      },
    ],
    milestones: [
      { id: "verified", stage: "assess", label: "Coverage verified", entry: ["damage"] },
      { id: "settled", stage: "settle", label: "Claim settled", entry: ["payout"] },
    ],
  },
  {
    id: "vendor-904",
    name: "Vendor #904",
    detail: "SOC2 & EU DPA review",
    color: "var(--ui-violet)",
    stages: [
      { id: "collect", label: "Intake" },
      { id: "security", label: "Security review" },
      { id: "sign", label: "Sign-off" },
    ],
    items: [
      { id: "soc2", label: "SOC2 Type II" },
      { id: "subs", label: "Subprocessors", at: 2400 },
      { id: "redlines", label: "DPA redlines", at: 5000 },
    ],
    tasks: [
      {
        id: "controls",
        stage: "collect",
        label: "Extract controls",
        kind: "agent",
        by: "Compliance agent",
        entry: ["soc2"],
      },
      {
        id: "subproc",
        stage: "security",
        label: "Audit subprocessors",
        kind: "agent",
        by: "Privacy agent",
        color: "var(--ui-teal)",
        entry: ["controls", "subs"],
      },
      {
        id: "waiver",
        stage: "security",
        label: "Pen-test waiver",
        kind: "person",
        by: "Legal counsel",
        entry: ["controls"],
        optional: true,
      },
      {
        id: "signoff",
        stage: "sign",
        label: "Approve vendor",
        kind: "person",
        by: "Jonah Reyes",
        entry: ["mapped", "redlines"],
      },
      {
        id: "docusign",
        stage: "sign",
        label: "Countersign DPA",
        kind: "tool",
        by: "DocuSign",
        logo: <DocLogo />,
        entry: ["signoff"],
      },
    ],
    milestones: [
      { id: "mapped", stage: "security", label: "Controls mapped", entry: ["subproc"] },
      { id: "onboarded", stage: "sign", label: "Vendor onboarded", entry: ["docusign"] },
    ],
  },
  {
    id: "inc-312",
    name: "Incident #312",
    detail: "EU-west 502 gateway spike",
    color: "var(--ui-teal)",
    stages: [
      { id: "triage", label: "Triage" },
      { id: "mitigate", label: "Mitigation" },
      { id: "close", label: "Postmortem" },
    ],
    items: [
      { id: "alert", label: "Alert payload" },
      { id: "logs", label: "Edge logs", at: 2000 },
      { id: "traces", label: "Trace dump", at: 4200 },
    ],
    tasks: [
      {
        id: "cluster",
        stage: "triage",
        label: "Cluster 502 traces",
        kind: "agent",
        by: "Triage agent",
        entry: ["alert", "logs"],
      },
      {
        id: "diff",
        stage: "triage",
        label: "Inspect deploy diff",
        kind: "tool",
        by: "GitHub",
        logo: <GitHubLogo />,
        entry: ["cluster"],
      },
      {
        id: "rollback",
        stage: "mitigate",
        label: "Rollback canary",
        kind: "person",
        by: "On-call SRE",
        entry: ["diff", "traces"],
      },
      {
        id: "statuspage",
        stage: "mitigate",
        label: "Notify status page",
        kind: "tool",
        by: "Statuspage",
        logo: <RadarLogo />,
        entry: ["diff"],
        optional: true,
      },
      {
        id: "draft-pm",
        stage: "close",
        label: "Draft postmortem",
        kind: "agent",
        by: "Scribe agent",
        color: "var(--chart-1)",
        entry: ["healthy"],
      },
    ],
    milestones: [
      { id: "healthy", stage: "mitigate", label: "Error rate normal", entry: ["rollback"] },
      { id: "closed", stage: "close", label: "Incident closed", entry: ["draft-pm"] },
    ],
  },
];

export default function Example() {
  const [autoApprove, setAutoApprove] = useState(true);

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Switch
          size="sm"
          label="Auto-approve human tasks"
          checked={autoApprove}
          onChange={(e) => setAutoApprove(e.target.checked)}
        />
        <span className="text-xs text-muted-foreground">
          Click folder tabs to switch cases · Click dashed cards to plan optional tasks
        </span>
      </div>
      <CasePlan cases={CASES} autoApprove={autoApprove} />
    </div>
  );
}
