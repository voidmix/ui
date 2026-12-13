# Orbit workspace · Voidmix UI preview

Use Node.js 22.22 or later. This starter includes a local `voidmix-ui.tgz` with the preview APIs. Keep that file alongside `package.json`. From the extracted directory run `npm install` and `npm run dev`. Run `npm run build` for a production build.

If you are reading this in the Voidmix checkout, run `bun run voidmix create orbit --write` from the repository root. Use the generated folder. The source template alone has no package archive.

The preset in `src/preset.ts` selects the starting page and sidebar entries. Set it to `"workspace"` to show all pages. The SaaS sign-in and subscription flows use local sample data.

- Try **admin** as the workspace address, then save a different address. Add two HTTPS endpoints under **MCP servers**, remove one and save.
- Under **Members**, choose a name, edit it and press Enter. Try selecting several rows, changing roles, pinning a column and saving a view. Search terms are reflected in the URL. Disable `useTableUrl` for sensitive data.
- Under **Approval inbox**, submit a task containing `/retry` to simulate one interrupted connection. Retry and approve. The transport is a simulation. No tasks run outside this tab.
- In **Projects**, add a task, close the form to test draft recovery, then save and switch between the table, list, board and calendar. Try pasting tab-separated cells in **Bulk edit**.
- In **Conversations**, regenerate an answer and switch branches. Run a test under **Workflows** to replay the recorded steps. **Developer tools** includes a Markdown preview, a rich text editor and a code editor.
- **Appearance** changes the palette, corners, density and reading direction. The language and light/dark controls are in the header.

## Replace the demo data

Start in `src/demo.ts`. Replace the local persistence, address check, paged member source and async event transport with your services. Keep the AbortSignal and stable member IDs. Check access and deduplicate decision IDs on the server. The API key page generates fake examples and stores only demo metadata. Never enter real credentials. Local preferences are shared across tabs on this origin.

The source files under `src/blocks` and `src/screens` are editable. From a Voidmix checkout run `bun run voidmix diff --cwd /path/to/project` to compare them. Keep `voidmix.json` and `voidmix.lock.json` under version control. The starter does not require the CLI at runtime.
