import { defineConfig, type Connect } from "vite";
import { voidmix } from "@voidmix/ui/vite";
import tailwindcss from "@tailwindcss/vite";
import { apply, type Snapshot } from "./src/features/service.ts";
import { decide, type Approval, type Vote } from "./src/features/decisions.ts";
function desk({ middlewares }: { middlewares: Connect.Server }) {
  let state: Snapshot<Approval[]> = {
    revision: 0,
    receipts: [],
    value: [
      {
        id: "hotel",
        title: "Lyon hotel reimbursement",
        before: "Standard room · €110",
        after: "Accessible room · €132",
        policy: "Manager review required",
      },
      {
        id: "rail",
        title: "Paris rail ticket",
        before: "Second class · €80",
        after: "Flexible fare · €99",
        policy: "Schedule conflict",
      },
    ],
  };
  middlewares.use("/api/travel", async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    try {
      if (req.method === "POST") {
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 16000) throw Error("Large request");
        }
        const request = JSON.parse(body);
        if (
          typeof request.id !== "string" ||
          !request.id ||
          typeof request.command?.reason !== "string"
        )
          throw Error("Invalid request");
        if (request.command.reason === "deny-access") {
          res.statusCode = 403;
          res.end("{}");
          return;
        }
        state = apply<Approval[], Vote>(state, request, decide);
        if (request.command.reason === "lost-response") {
          res.statusCode = 503;
          res.end("{}");
          return;
        }
      } else if (req.method !== "GET") {
        res.statusCode = 405;
        res.end("{}");
        return;
      }
      res.end(JSON.stringify(state));
    } catch {
      res.statusCode = 409;
      res.end("{}");
    }
  });
}
export default defineConfig({
  plugins: [
    voidmix(),
    tailwindcss(),
    { name: "travel-demo", configureServer: desk, configurePreviewServer: desk },
  ],
});
