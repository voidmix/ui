import { SetupGuide, type SetupGroup } from "@voidmix/ui/components/setup-guide";
const GROUPS: SetupGroup[] = [
  {
    id: "workspace",
    title: "Set up your workspace",
    tasks: [
      { id: "name", label: "Choose a workspace name", done: true },
      { id: "invite", label: "Invite your teammates to collaborate" },
      { id: "calendar", label: "Connect your calendar" },
    ],
  },
  {
    id: "billing",
    title: "Set up billing",
    tasks: [
      { id: "plan", label: "Pick a monthly or annual plan" },
      { id: "card", label: "Add a payment method" },
    ],
  },
  {
    id: "verify",
    title: "Verify your account",
    tasks: [{ id: "domain", label: "Verify your organization domain" }],
  },
];

export default function Example() {
  return (
    <div className="mx-auto flex w-full max-w-[340px] justify-center">
      <SetupGuide
        title="Setup guide"
        groups={GROUPS}
        onEdit={() => console.log("Editing setup guide")}
        onChange={(done) => console.log(`${done.length}/6 setup tasks done`)}
      />
    </div>
  );
}
