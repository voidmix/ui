import { RepoMap, type RepoAgent, type RepoFile } from "@voidmix/ui/components/repo-map";
const AGENTS: RepoAgent[] = [
  {
    id: "auth",
    name: "Auth agent",
    file: "src/lib/auth.ts",
    action: "edit",
    task: "Rotate refresh tokens with grace window",
  },
  {
    id: "ui",
    name: "UI agent",
    file: "src/components/LoginForm.tsx",
    action: "edit",
    task: "Handle silent token renewal banner",
  },
  {
    id: "test",
    name: "Test agent",
    file: "src/app/api/route.ts",
    action: "read",
    task: "Verify 401 retry race conditions",
  },
];

const FILES: RepoFile[] = [
  { path: "src/app/layout.tsx", lines: 140 },
  { path: "src/app/page.tsx", lines: 220 },
  { path: "src/app/login/page.tsx", lines: 180, edits: [{ agent: "ui", added: 18, removed: 4 }] },
  { path: "src/app/settings/page.tsx", lines: 260 },
  { path: "src/app/api/route.ts", lines: 120, edits: [{ agent: "auth", added: 14, removed: 6 }] },
  {
    path: "src/components/LoginForm.tsx",
    lines: 240,
    edits: [{ agent: "ui", added: 36, removed: 14 }],
  },
  { path: "src/components/Header.tsx", lines: 150 },
  { path: "src/components/Sidebar.tsx", lines: 190 },
  { path: "src/components/Dialog.tsx", lines: 170 },
  { path: "src/components/Toast.tsx", lines: 95 },
  { path: "src/lib/auth.ts", lines: 320, edits: [{ agent: "auth", added: 52, removed: 18 }] },
  { path: "src/lib/session.ts", lines: 240 },
  { path: "src/lib/api.ts", lines: 280 },
  { path: "src/lib/db.ts", lines: 160 },
  { path: "src/lib/utils.ts", lines: 110 },
  { path: "tests/auth.test.ts", lines: 230, edits: [{ agent: "test", added: 44, removed: 6 }] },
  { path: "tests/session.test.ts", lines: 150 },
  { path: "docs/auth.md", lines: 130 },
  { path: "docs/setup.md", lines: 90 },
  { path: "package.json", lines: 70 },
  { path: "README.md", lines: 110 },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[700px]">
      <RepoMap title="acme/web" branch="feat/token-refresh" files={FILES} agents={AGENTS} />
    </div>
  );
}
