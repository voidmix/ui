export const screenWorkflows = [
  {
    group: "Conversations and Reviews",
    title: "Work through a conversation",
    question: "Show the work that happens between a request and its result.",
    screen: "conversation-run-status",
    components: ["chat-composer", "tool-call-card", "artifact-preview"],
  },
  {
    group: "Execution and Automation",
    title: "Inspect and replay a run",
    question: "Follow events, find the first failure, and open the evidence for a step.",
    screen: "run-replay",
    components: ["run-branch-timeline", "trace-waterfall", "action-audit-log"],
  },
  {
    group: "Approvals and Governance",
    title: "Review a pending action",
    question: "Find what needs a person and give them enough context to decide.",
    screen: "triage-board",
    components: ["approval-card", "permission-request", "decision-queue"],
  },
  {
    group: "Cost, Quality and Reporting",
    title: "Measure cost and quality",
    question: "Compare usage, review costs, and trace measurements back to individual runs.",
    screen: "workspace-usage-costs",
    components: ["model-usage", "cost-waterfall", "experiment-card"],
  },
  {
    group: "Workspace and Setup",
    title: "Set up a workspace",
    question: "Start with navigation, onboarding, permissions, and team settings.",
    screen: "workspace-setup",
    components: ["setup-guide", "integration-picker", "command-menu"],
  },
] as const;

export const screenFamilies = [
  {
    title: "Workspace shell",
    screens: [
      { slug: "workspace-shell", label: "Inset" },
      { slug: "workspace-shell-flat", label: "Flat" },
    ],
  },
  {
    title: "Assistant setup",
    screens: [
      { slug: "assistant-setup-domains", label: "Domains" },
      { slug: "assistant-setup-brand", label: "Brand" },
      { slug: "assistant-setup-behavior", label: "Behavior" },
      { slug: "assistant-setup-review", label: "Review" },
    ],
  },
  {
    title: "Workspace settings",
    screens: [
      { slug: "workspace-settings", label: "General" },
      { slug: "member-management", label: "Members" },
      { slug: "model-settings", label: "Models" },
      { slug: "notification-preferences", label: "Notifications" },
      { slug: "personal-preferences", label: "Preferences" },
      { slug: "workspace-privacy", label: "Privacy" },
      { slug: "account-profile", label: "Profile" },
      { slug: "account-security", label: "Security" },
      { slug: "workspace-billing", label: "Billing" },
    ],
  },
] as const;
