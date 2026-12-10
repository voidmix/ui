import { TeamInvitationScene } from "@voidmix/ui/illustrations/team-invitation-scene";
const avatarSvg = (bg: string, fg: string, initials: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="${bg}"/><circle cx="48" cy="36" r="15" fill="${fg}" opacity="0.2"/><path d="M22 82c5-16 15-24 26-24s21 8 26 24" fill="${fg}" opacity="0.2"/><text x="48" y="56" text-anchor="middle" font-family="system-ui,sans-serif" font-size="28" font-weight="600" fill="${fg}">${initials}</text></svg>`,
  )}`;

export default function Example() {
  return (
    <TeamInvitationScene
      avatars={[
        { name: "Mara Lindqvist", src: avatarSvg("#DBEAFE", "#1D4ED8", "ML") },
        { name: "Jonas Weber", src: avatarSvg("#FEF3C7", "#B45309", "JW") },
        { name: "Priya Raman", src: avatarSvg("#FCE7F3", "#BE185D", "PR") },
      ]}
    />
  );
}
