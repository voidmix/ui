import { TipsPanel, type Tip } from "@voidmix/ui/components/tips-panel";
const TIPS: Tip[] = [
  {
    id: "invite",
    title: "Invite your team",
    description: "Work on projects together and keep feedback in one place.",
    action: "Invite",
    doneLabel: "Invited",
  },
  {
    id: "search",
    title: "Quick search",
    description: "Press ⌘K to jump to any page, project or setting.",
    action: "Try it",
    doneLabel: "Tried",
  },
  {
    id: "digest",
    title: "Weekly digest",
    description: "Get a short summary of what changed every Monday morning.",
    action: "Turn on",
    doneLabel: "Enabled",
  },
  {
    id: "slack",
    title: "Connect Slack",
    description: "Post an update to a channel when something needs your attention.",
    action: "Connect",
    doneLabel: "Connected",
  },
  {
    id: "mobile",
    title: "Mobile app",
    description: "Check activity and approve requests while you're on the go.",
    action: "Get the app",
    doneLabel: "Sent link",
  },
  {
    id: "rules",
    title: "Approval rules",
    description: "Auto-approve low-risk runs while gating production writes.",
    action: "Configure",
    doneLabel: "Configured",
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[680px]">
      <TipsPanel
        title="Tips"
        tips={TIPS.map((tip) => ({
          ...tip,
          onAction: () => console.log(`Completed tip: ${tip.title}`),
        }))}
        onClose={() => console.log("Dismissed tips panel")}
      />
    </div>
  );
}
