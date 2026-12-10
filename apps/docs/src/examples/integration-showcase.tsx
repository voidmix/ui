import {
  FigmaIcon,
  GithubIcon,
  GoogleDriveIcon,
  Notion01Icon,
  SlackIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  IntegrationShowcase,
  type ShowcaseIntegrationGroup,
} from "@voidmix/ui/blocks/integration-showcase";

const groups: ShowcaseIntegrationGroup[] = [
  {
    id: "knowledge",
    label: "Knowledge",
    integrations: [
      {
        id: "notion",
        name: "Notion",
        description: "Read team runbooks",
        logo: <HugeiconsIcon icon={Notion01Icon} />,
      },
      {
        id: "drive",
        name: "Google Drive",
        description: "Find source documents",
        logo: <HugeiconsIcon icon={GoogleDriveIcon} />,
      },
    ],
  },
  {
    id: "production",
    label: "Production",
    integrations: [
      {
        id: "github",
        name: "GitHub",
        description: "Inspect changes and checks",
        logo: <HugeiconsIcon icon={GithubIcon} />,
      },
      {
        id: "figma",
        name: "Figma",
        description: "Review designs in context",
        logo: <HugeiconsIcon icon={FigmaIcon} />,
      },
    ],
  },
  {
    id: "handoff",
    label: "Handoffs",
    integrations: [
      {
        id: "slack",
        name: "Slack",
        description: "Send a draft for review",
        logo: <HugeiconsIcon icon={SlackIcon} />,
      },
    ],
  },
];

export default function Example() {
  return (
    <IntegrationShowcase
      title="Bring your team’s tools into the workflow"
      description="Give agents the same sources your team uses to make decisions and send their work back for review."
      groups={groups}
      browse={{ label: "Browse integrations", href: "/docs/blocks/integration-directory" }}
    />
  );
}
