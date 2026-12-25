import GithubIcon from "@hugeicons/core-free-icons/GithubIcon";
import GoogleDriveIcon from "@hugeicons/core-free-icons/GoogleDriveIcon";
import Notion01Icon from "@hugeicons/core-free-icons/Notion01Icon";
import SlackIcon from "@hugeicons/core-free-icons/SlackIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import { ConnectionMonitor, type MonitorConnection } from "@voidmix/ui/blocks/connection-monitor";
import { useEffect, useState } from "react";

type DemoConnection = MonitorConnection & { finishesAt?: number };

const initial: DemoConnection[] = [
  {
    id: "drive",
    name: "Google Drive",
    account: "Returns evidence",
    state: "failed",
    detail: "The last sync timed out.",
    logo: <HugeiconsIcon icon={GoogleDriveIcon} />,
  },
  {
    id: "slack",
    name: "Slack",
    account: "Harborline Operations",
    state: "connected",
    detail: "Synced 4 minutes ago.",
    logo: <HugeiconsIcon icon={SlackIcon} />,
  },
  {
    id: "github",
    name: "GitHub",
    account: "Harborline · Manifests",
    state: "connected",
    detail: "Synced 11 minutes ago.",
    logo: <HugeiconsIcon icon={GithubIcon} />,
  },
  {
    id: "notion",
    name: "Notion",
    account: "Dispatch runbooks",
    state: "paused",
    detail: "Paused during the handover.",
    logo: <HugeiconsIcon icon={Notion01Icon} />,
  },
];

export default function Example() {
  const [connections, setConnections] = useState(initial);

  useEffect(() => {
    const pending = connections.flatMap(({ finishesAt }) =>
      finishesAt == null ? [] : [finishesAt],
    );
    if (pending.length === 0) return;

    const timer = window.setTimeout(
      () => {
        const now = Date.now();
        setConnections((previous) =>
          previous.map((item) =>
            item.finishesAt != null && item.finishesAt <= now
              ? { ...item, state: "connected", detail: "Synced just now.", finishesAt: undefined }
              : item,
          ),
        );
      },
      Math.max(0, Math.min(...pending) - Date.now()),
    );

    return () => window.clearTimeout(timer);
  }, [connections]);

  return (
    <ConnectionMonitor
      title="Workspace connections"
      description="Check which sources are current and retry a failed sync."
      connections={connections}
      onSync={({ id }) => {
        const finishesAt = Date.now() + 700;
        setConnections((previous) =>
          previous.map((item) =>
            item.id === id
              ? { ...item, state: "syncing", detail: "Checking for changes…", finishesAt }
              : item,
          ),
        );
      }}
    />
  );
}
