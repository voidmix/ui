import { chromium } from "playwright";
import { preview } from "vite";
const server = await preview({ preview: { port: 0, host: "127.0.0.1" } });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(8000);
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByPlaceholder("Request a task").fill("Review changes");
  await page.getByRole("button", { name: "Send message" }).click();
  await page.locator('[data-slot="agent-inbox-card-main"]').waitFor();
  await page
    .locator('[data-slot="approval-card"]')
    .getByRole("button", { name: /^Approve/ })
    .click();
  await page.getByText("No pending approvals").waitFor();
  await page.locator('[data-slot="agent-inbox-card-main"]').waitFor({ state: "detached" });
} finally {
  await browser.close();
  await server.close();
}
