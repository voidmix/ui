import { AgentTeamScene } from "@voidmix/ui/illustrations/agent-team-scene";
const avatarSvg = (bg: string, fg: string, initials: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="${bg}"/><circle cx="40" cy="31" r="13" fill="${fg}" opacity="0.22"/><path d="M18 68c4-13 13-19 22-19s18 6 22 19" fill="${fg}" opacity="0.22"/><text x="40" y="47" text-anchor="middle" font-family="system-ui,sans-serif" font-size="24" font-weight="600" fill="${fg}">${initials}</text></svg>`,
  )}`;

export default function Example() {
  return (
    <AgentTeamScene
      prompt="Build a team to work my inbound pipeline"
      members={[
        {
          role: "Lead Researcher",
          avatar: avatarSvg("#DBEAFE", "#1D4ED8", "ML"),
          tools: ["linkedin", "hubspot"],
        },
        {
          role: "Outbound Writer",
          avatar: avatarSvg("#EDE9FE", "#6D28D9", "JW"),
          tools: ["gmail", "slack"],
        },
        {
          role: "CRM Coordinator",
          avatar: avatarSvg("#D1FAE5", "#047857", "PN"),
          tools: ["salesforce", "slack"],
        },
      ]}
    />
  );
}
