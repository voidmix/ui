// Local development only. This server stores demo data in memory and never runs tasks.
import { createServer } from "vite";
import { createStore } from "./src/workflow.ts";

export async function startDemo(port = 5173) {
  const store = createStore();
  const server = await createServer({
    root: import.meta.dirname,
    mode: "api",
    server: { host: "127.0.0.1", port },
    plugins: [
      {
        name: "workflow-demo",
        configureServer(vite) {
          vite.middlewares.use("/api/tasks", async (req, res) => {
            res.setHeader("Cache-Control", "no-store");
            res.setHeader("Content-Type", "application/json");
            if (
              req.headers.host !== "127.0.0.1:" + req.socket.localPort ||
              (req.headers.origin && req.headers.origin !== "http://" + req.headers.host)
            )
              return res.writeHead(403).end();
            if (req.method === "GET") return res.end(JSON.stringify(store().snapshot));
            if (req.method !== "POST") return res.writeHead(405).end();
            if (req.headers["content-type"]?.split(";")[0] !== "application/json")
              return res.writeHead(415).end();
            try {
              let body = "";
              req.setEncoding("utf8");
              for await (const chunk of req) {
                body += chunk;
                if (body.length > 32768) return res.writeHead(413).end();
              }
              const { snapshot, conflict } = store(JSON.parse(body));
              res.writeHead(conflict ? 409 : 200).end(JSON.stringify(snapshot));
            } catch {
              res.writeHead(400).end();
            }
          });
        },
      },
    ],
  });
  await server.listen();
  return server;
}

if (import.meta.main) (await startDemo()).printUrls();
