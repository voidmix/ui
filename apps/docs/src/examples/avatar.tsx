import { Avatar, AvatarGroup } from "@voidmix/ui/components/avatar";
const MEMBERS = [
  { name: "Mara Lindqvist", role: "Design lead", status: "online" as const },
  { name: "Jonas Weber", role: "Reviewing PR #482", status: "away" as const },
  { name: "Priya Raman", role: "In a call until 15:30", status: "busy" as const },
  { name: "Christopher Montgomery III", role: "Joined yesterday" },
  {
    name: "Triage agent",
    role: "Writing the summary for 14 tickets",
    kind: "agent" as const,
    working: true,
  },
  { name: "Northwind", role: "Workspace · 24 members", shape: "square" as const },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[360px]">
      <div className="rounded-xl border border-border/70 bg-card p-4 shadow-xs">
        <div className="mb-3.5 flex items-center justify-between gap-3">
          <span className="text-[13px] font-medium text-foreground">Release 4.2</span>
          <AvatarGroup size={24} max={4} total={9}>
            <Avatar name="Mara Lindqvist" />
            <Avatar name="Triage agent" kind="agent" />
            <Avatar name="Jonas Weber" />
            <Avatar name="Priya Raman" />
          </AvatarGroup>
        </div>
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {MEMBERS.map((m) => (
            <li key={m.name} className="flex items-center gap-3">
              <Avatar
                name={m.name}
                size={32}
                status={m.status}
                kind={m.kind}
                working={m.working}
                shape={m.shape}
              />
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium text-foreground">{m.name}</div>
                <div className="truncate text-xs text-muted-foreground">{m.role}</div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
