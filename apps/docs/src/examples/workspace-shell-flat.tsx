import { WorkspaceShellFlatScreen } from "../screens/workspace-shell-flat";

export default function Example() {
  return (
    <WorkspaceShellFlatScreen
      workspace="Release engineering"
      header={{ title: "Preview checks" }}
      active="Runs"
    >
      <section className="max-w-lg px-6 py-8">
        <h2 className="text-xl font-semibold">Release checklist</h2>
        <p className="mt-2">
          Review the release notes, run the browser checks, and share the result with the team.
        </p>
      </section>
    </WorkspaceShellFlatScreen>
  );
}
