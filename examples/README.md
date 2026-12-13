# Voidmix UI examples

Pick one project and edit it in place. Each folder in `voidmix-examples.zip` contains the source, its own `package.json` and a matching copy of `@voidmix/ui`. Use sample data only.

## Run an example

Extract the archive and open a terminal in the folder containing this guide. With Bun installed, run the following commands. Replace `review-desk` with any folder below.

```sh
cd review-desk
bun install
bun run dev
```

Open the local URL printed by Vite. Keep `voidmix-ui.tgz` next to `package.json` when moving the project. The dependency points to that file.

## Choose a workflow

| Folder          | First task                                          | What to check                                                                  |
| --------------- | --------------------------------------------------- | ------------------------------------------------------------------------------ |
| `review-desk`   | Review the Lyon hotel reimbursement in two tabs.    | Compare permission errors with a lost response using the steps below.          |
| `agent-console` | Open a failed run, approve the request and retry.   | Compare the original run with the new one.                                     |
| `chat`          | Start a draft, switch conversations, then return.   | Check that the draft survived. Send it and compare reply versions.             |
| `admin`         | Invite a member and accept the invitation.          | Find the change in the audit log.                                              |
| `saas`          | Create a workspace with the demo verification code. | Simulate a payment failure and try again.                                      |
| `projects`      | Assign a task and add a comment.                    | Check the task timeline.                                                       |
| `developer`     | Validate a JSON payload.                            | Inspect the API key and webhook examples.                                      |
| `marketing`     | Switch languages and select a plan.                 | Try the access form with `dev@fail.test`, then retry with a different address. |

## Recover a decision after a network error

1. In `review-desk`, enter `deny-access` as the reason and submit. The service refuses the request and the decision stays open.
2. Change the reason to `lost-response` and submit again. The service records the decision, but the client receives an error.
3. Refresh the history in the second tab. Confirm that the decision appears once. Restart Vite to reset the in-memory records.

The other projects use local demo data. Before deploying, connect your own services, authenticate users and enforce permissions on the server.

## Build the archive from a checkout

From the Voidmix UI repository root, run `bun install --frozen-lockfile`, `bun run build` and `bun run pack:starters`. Extract `dist/examples/voidmix-examples.zip` to follow this guide. The folders in the archive are assembled from shared source files during the build.
