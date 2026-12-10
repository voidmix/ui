import { NotificationStack, type Notice } from "@voidmix/ui/components/notification-stack";
export default function Example() {
  const notices: Notice[] = [
    {
      id: "dark-mode",
      badge: "NEW",
      title: "Dark mode is here",
      text: "Every screen now follows your system theme – or pick one yourself in settings.",
      pattern: "orbit",
      action: { label: "Try it", href: "/docs/screens/personal-preferences" },
    },
    {
      id: "approval-rules",
      badge: "UPDATE",
      title: "Faster approval rules",
      text: "Set dollar thresholds per agent so routine refunds run automatically.",
      pattern: "grid",
      action: { label: "Configure rules", onClick: () => console.log("Opened approval rules") },
    },
    {
      id: "slack-digest",
      badge: "TIP",
      title: "Weekly Slack digest",
      text: "Post a Monday recap of resolved tickets, spend and escalations to #ops.",
      pattern: "rays",
      action: { label: "Connect Slack", onClick: () => console.log("Connected #ops digest") },
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[380px] justify-center py-4">
      <NotificationStack
        notices={notices}
        onDismiss={(n) => console.log(`Dismissed "${n.title}"`)}
      />
    </div>
  );
}
