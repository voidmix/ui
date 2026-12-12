import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";

async function getFreePort() {
  const srv = createServer();
  await new Promise((resolve, reject) => {
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", resolve);
  });
  const addr = srv.address();
  const port = typeof addr === "object" && addr ? addr.port : 3000;
  await new Promise((resolve) => srv.close(resolve));
  return port;
}

const port = await getFreePort();
const origin = `http://127.0.0.1:${port}`;
const revision = process.env.VOIDMIX_GIT_COMMIT_SHA || "";

const server = spawn(
  "bunx",
  ["--no-install", "wrangler", "dev", "--ip", "127.0.0.1", "--port", String(port)],
  {
    cwd: "apps/docs",
    stdio: ["ignore", "pipe", "pipe"],
  },
);

try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("wrangler dev did not start within 30 seconds")),
      30_000,
    );
    let output = "";
    const onChunk = (chunk) => {
      const text = chunk.toString();
      output += text;
      if (output.includes(`Ready on ${origin}`)) {
        clearTimeout(timer);
        resolve();
      }
    };
    server.stdout.on("data", onChunk);
    server.stderr.on("data", onChunk);
    server.once("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    server.once("exit", (code, signal) => {
      clearTimeout(timer);
      reject(new Error(`wrangler dev exited before startup (${code ?? signal}):\n${output}`));
    });
  });

  const smokeArgs = revision ? [origin, revision] : [origin];
  for (const [file, ...args] of [
    ["tests/smoke/site.mjs", ...smokeArgs],
    ["tests/smoke/mcp.mjs", origin],
    ["tests/ui/first-paint.mjs", origin],
    ["tests/ui/docs.mjs", origin],
    ["tests/ui/accessibility.mjs", origin],
    ["tests/ui/preview.mjs", origin],
  ]) {
    const child = spawn(process.execPath, [file, ...args], { stdio: "inherit" });
    const [code, signal] = await once(child, "exit");
    if (code !== 0) throw new Error(`${file} failed (${code ?? signal})`);
  }
} finally {
  server.kill("SIGTERM");
}
