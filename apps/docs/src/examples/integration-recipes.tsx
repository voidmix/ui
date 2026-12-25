import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import DeliveryBox01Icon from "@hugeicons/core-free-icons/DeliveryBox01Icon";
import GithubIcon from "@hugeicons/core-free-icons/GithubIcon";
import GoogleDriveIcon from "@hugeicons/core-free-icons/GoogleDriveIcon";
import Notion01Icon from "@hugeicons/core-free-icons/Notion01Icon";
import SlackIcon from "@hugeicons/core-free-icons/SlackIcon";
import Tick01Icon from "@hugeicons/core-free-icons/Tick01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { IntegrationRecipes, type IntegrationRecipe } from "@voidmix/ui/blocks/integration-recipes";

const recipes: IntegrationRecipe[] = [
  {
    id: "returns",
    label: "Returns review",
    title: "Send a refund draft to Finance",
    description:
      "Use the captured payment, delivery evidence, and refund policy to decide what a reviewer needs to see.",
    steps: [
      {
        id: "receipt",
        tool: "Google Drive",
        action: "Read delivery evidence",
        description: "Match the packing slip and damage photo to each request.",
        icon: <HugeiconsIcon icon={GoogleDriveIcon} />,
      },
      {
        id: "policy",
        tool: "Notion",
        action: "Apply refund policy",
        description: "Hold requests above the Finance review limit.",
        icon: <HugeiconsIcon icon={Notion01Icon} />,
      },
      {
        id: "review",
        tool: "Slack",
        action: "Share the draft",
        description: "Send the cleared records and the exception to the reviewer.",
        icon: <HugeiconsIcon icon={SlackIcon} />,
      },
    ],
    result: "The reviewer receives a draft with the evidence attached.",
  },
  {
    id: "dispatch",
    label: "Shift handover",
    title: "Prepare a handover for the incoming crew",
    description: "Collect the work still waiting at the loading bay and give every item an owner.",
    steps: [
      {
        id: "scan",
        tool: "Warehouse feed",
        action: "Collect open consignments",
        description: "Pull the queue that will still be open at shift change.",
        icon: <HugeiconsIcon icon={DeliveryBox01Icon} />,
      },
      {
        id: "handover",
        tool: "Notion",
        action: "Record the handover",
        description: "Sort open work by bay, owner, and next action.",
        icon: <HugeiconsIcon icon={Notion01Icon} />,
      },
      {
        id: "notify",
        tool: "Slack",
        action: "Notify the next crew",
        description: "Send the checklist with links to the source records.",
        icon: <HugeiconsIcon icon={SlackIcon} />,
      },
    ],
    result: "The next shift can open its checklist from one handover message.",
  },
  {
    id: "release",
    label: "Release readiness",
    title: "Collect the evidence for a release decision",
    description:
      "Gather the results from a single release candidate before asking a maintainer to decide.",
    steps: [
      {
        id: "diff",
        tool: "GitHub",
        action: "Check the release candidate",
        description: "Read the changes and collect failed checks.",
        icon: <HugeiconsIcon icon={GithubIcon} />,
      },
      {
        id: "checklist",
        tool: "Release checklist",
        action: "Identify blockers",
        description: "Mark which checks still need an owner or a decision.",
        icon: <HugeiconsIcon icon={Tick01Icon} />,
      },
      {
        id: "window",
        tool: "Maintenance calendar",
        action: "Find the next rollout window",
        description: "Include the next window that has an assigned operator.",
        icon: <HugeiconsIcon icon={Calendar03Icon} />,
      },
      {
        id: "share",
        tool: "Slack",
        action: "Send the review link",
        description: "Attach the run results for the maintainer.",
        icon: <HugeiconsIcon icon={SlackIcon} />,
      },
    ],
    result: "The maintainer sees blockers, the rollout window, and links to source checks.",
  },
];

export default function Example() {
  return (
    <IntegrationRecipes
      title="See how the tools work together"
      description="Explore where a workflow gets its data and where it delivers the result."
      recipes={recipes}
    />
  );
}
