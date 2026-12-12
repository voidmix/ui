// The Worker only needs the allowlist. The build writes each full plan as a static asset.
export const workflowNames = [
  "chat",
  "approval",
  "dashboard",
  "workspace",
  "settings",
  "product-page",
] as const;

const agent = {
  starter: "agent-workflows",
  guide: "/docs/agent",
  source: "examples/agent-workflows/src/workspace.tsx",
};

export const workflows = {
  settings: {
    starter: "react",
    guide: "/docs/react",
    source: "examples/vite-starter/src/main.tsx",
    components: ["dialog", "text-field", "select", "button"],
    steps: [
      "Keep the draft separate from the saved name. Validate before submitting and keep the dialog open on failure.",
      "Replace loadPreference and savePreference with your application store.",
      "Apply data-palette to the themed element and mount overlays inside it.",
    ],
  },
  "product-page": {
    starter: "product-page",
    guide: "/docs/react",
    source: "apps/docs/src/examples/hero-section.tsx",
    components: ["hero-section", "feature-bento", "button"],
    steps: [
      "Start with the product page ZIP. Use its local blocks because @voidmix/ui 0.2.0 predates the preview slot.",
      "Edit the palette data, replace the hero actions and pass your own preview or null.",
      "Pass your own features through items and scope CSS variables to the preview.",
    ],
  },
  chat: {
    ...agent,
    components: ["quick-chat", "chat-composer"],
    steps: [
      "Choose QuickChat for contextual prompts or ChatComposer for a full-page conversation.",
      "Persist the message in onSend before clearing the draft.",
    ],
  },
  dashboard: {
    ...agent,
    components: ["run-operations-panel", "tool-call-network"],
    steps: [
      "Pass a stable agent id and a fresh requestId per decision.",
      "Use the same run clock for the overview and tool timeline.",
    ],
  },
  approval: {
    ...agent,
    components: ["approval-card", "run-review-queue"],
    steps: [
      "Use ApprovalCard for one decision or RunReviewQueue for multiple requests.",
      "Await the server decision and refresh status from the server.",
    ],
  },
  workspace: {
    ...agent,
    components: ["quick-chat", "approval-card", "run-operations-panel"],
    steps: [
      "Create a request on send.",
      "Share requestId and pending state between the approval card and dashboard.",
      "Deduplicate sends by task ID. Return a versioned snapshot on success or conflict.",
      "Run npm run dev:api in the starter to try conflicting decisions in two tabs.",
    ],
  },
} satisfies Record<
  (typeof workflowNames)[number],
  {
    starter: string;
    guide: string;
    source: string;
    components: string[];
    steps: string[];
  }
>;
