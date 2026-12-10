import { useEffect, useRef, useState } from "react";
import {
  AgentBoard,
  type AgentBoardAgent,
  type AgentBoardApproval,
  type AgentBoardProject,
} from "@voidmix/ui/components/agent-board";
import { Badge } from "@voidmix/ui/components/badge";
import { Button } from "@voidmix/ui/components/button";
import { Dialog } from "@voidmix/ui/components/dialog";

const agents: AgentBoardAgent[] = [
  { id: "atlas", name: "Atlas", status: "working", color: "#ea8c44" },
  { id: "sable", name: "Sable", status: "waiting", color: "#4b9cf5" },
  { id: "mica", name: "Mica", status: "idle", color: "#a855f7" },
];

const billingIcon = (
  <span className="grid size-full place-items-center bg-[#18181b] text-white dark:bg-white dark:text-[#18181b]">
    <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor" aria-hidden="true">
      <path d="M8 .6a7.4 7.4 0 0 0-2.34 14.42c.37.07.5-.16.5-.36v-1.27c-2.05.45-2.48-.99-2.48-.99-.33-.85-.82-1.08-.82-1.08-.67-.46.05-.45.05-.45.74.05 1.13.76 1.13.76.66 1.13 1.73.8 2.15.61.07-.48.26-.8.47-.99-1.64-.19-3.36-.82-3.36-3.64 0-.8.29-1.46.76-1.97-.08-.19-.33-.94.07-1.95 0 0 .62-.2 2.04.76a7.1 7.1 0 0 1 3.7 0c1.42-.96 2.04-.76 2.04-.76.4 1.01.15 1.76.07 1.95.47.51.76 1.17.76 1.97 0 2.83-1.72 3.45-3.37 3.63.26.23.5.68.5 1.37v2.03c0 .2.13.43.51.36A7.4 7.4 0 0 0 8 .6Z" />
    </svg>
  </span>
);

const onboardingIcon = (
  <span className="grid size-full place-items-center bg-[#5e6ad2] text-white">
    <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor" aria-hidden="true">
      <path d="M2.2 10.1a6 6 0 0 0 3.7 3.7L2.2 10.1Zm-.45-1.9 6.05 6.05c.54-.04 1.07-.15 1.56-.34L2.09 6.64c-.19.49-.3 1.02-.34 1.56Zm1.1-3.03 7.98 7.98c.38-.25.74-.54 1.06-.86L3.71 4.11c-.32.32-.61.68-.86 1.06Zm1.9-1.96 8.04 8.04a6 6 0 0 0-8.04-8.04Z" />
    </svg>
  </span>
);

const supportIcon = (
  <span className="grid size-full place-items-center bg-[#2563eb] text-white">
    <svg
      viewBox="0 0 16 16"
      className="size-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4.25 4.75v4.5M6.75 3.75v6M9.25 3.75v6M11.75 4.75v4.5M4.5 11.75c2.2 1.35 4.8 1.35 7 0" />
    </svg>
  </span>
);

const initialProjects: AgentBoardProject[] = [
  {
    id: "billing",
    name: "Billing migration",
    source: "GitHub",
    description: "Move invoice retries to the new queue.",
    icon: billingIcon,
    summary: "Wrote the Stripe v2 retry migration",
    summaryAgentId: "atlas",
    outputs: [
      {
        id: "retry",
        title: "Retry failed invoice deliveries",
        kind: "Pull request",
        reference: "#184",
        agentId: "atlas",
      },
      {
        id: "replay",
        title: "Invoice replay results",
        kind: "Report",
        reference: "QA-28",
        agentId: "sable",
      },
    ],
    approvals: [
      {
        id: "merge",
        title: "Merge invoice retry changes",
        description: "The replay passed on a sample of failed invoices.",
        outputId: "retry",
      },
    ],
  },
  {
    id: "onboarding",
    name: "Merchant onboarding",
    source: "Linear",
    description: "Prepare the launch kit for the pilot team.",
    icon: onboardingIcon,
    summary: "Rewrote the pilot launch checklist",
    summaryAgentId: "mica",
    outputs: [
      {
        id: "checklist",
        title: "Pilot launch checklist",
        kind: "Document",
        reference: "OPS-42",
        agentId: "mica",
      },
    ],
    approvals: [
      {
        id: "publish",
        title: "Share the pilot checklist",
        description: "Send the final checklist to the pilot team.",
        agentId: "sable",
        outputId: "checklist",
      },
    ],
  },
  {
    id: "support",
    name: "Support triage",
    source: "Intercom",
    description: "Audit the rules used to route refund requests.",
    icon: supportIcon,
    summary: "Audited refund routing across 14 billing rules",
    summaryAgentId: "sable",
    outputs: [
      {
        id: "routing",
        title: "Refund routing audit",
        kind: "Report",
        reference: "QA-31",
        agentId: "sable",
      },
    ],
  },
];

export default function Example() {
  const [projects, setProjects] = useState(initialProjects);
  const [review, setReview] = useState<{
    approval: AgentBoardApproval;
    project: AgentBoardProject;
  }>();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [decision, setDecision] = useState("");
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  const reviewedOutput = review?.project.outputs?.find(
    (output) => output.id === review.approval.outputId,
  );

  useEffect(() => {
    if (decision) feedbackRef.current?.focus();
  }, [decision]);

  function decide(outcome: "Approved" | "Changes requested") {
    if (!review) return;
    const { approval, project } = review;
    setReviewOpen(false);
    setProjects((current) =>
      current.map((item) =>
        item.id === project.id
          ? { ...item, approvals: item.approvals?.filter((request) => request.id !== approval.id) }
          : item,
      ),
    );
    setDecision(`${outcome} · ${approval.title}`);
  }

  return (
    <div className="relative isolate mx-auto w-full max-w-[900px]">
      <AgentBoard
        agents={agents}
        projects={projects}
        onReview={(approval, project) => {
          setReview({ approval, project });
          setReviewOpen(true);
        }}
      />
      <p
        ref={feedbackRef}
        role="status"
        tabIndex={-1}
        className={decision ? "mt-2 mb-0 text-xs wrap-anywhere text-muted-foreground" : "sr-only"}
      >
        {decision}
      </p>
      <Dialog
        contained
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        title={review?.approval.title ?? "Review request"}
        description={review?.approval.description}
        footer={
          <>
            <Button variant="ghost" onClick={() => decide("Changes requested")}>
              Request changes
            </Button>
            <Button onClick={() => decide("Approved")}>Approve</Button>
          </>
        }
      >
        {review && (
          <div className="grid gap-2 text-sm">
            <p className="m-0 font-medium">{review.project.name}</p>
            {reviewedOutput && (
              <p className="m-0 flex flex-wrap items-center gap-2 text-muted-foreground">
                <span>{reviewedOutput.title}</span>
                <Badge>{reviewedOutput.reference}</Badge>
              </p>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
