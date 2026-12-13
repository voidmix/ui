import { useState } from "react";
import { Developer as Editor } from "../screens/developer";
import { AccessKeys, type KeyInfo } from "../blocks/settings-keys";
import { Button } from "@voidmix/ui/components/button";
import { Panel, Nav, field, type Route } from "./core";
export function Developer({ page, go, scope = "studio" }: Route) {
  const key = scope + ".keys";
  const [keys, set] = useState<KeyInfo[]>(() => JSON.parse(localStorage.getItem(key) ?? "[]"));
  const [url, edit] = useState("https://example.org/webhook"),
    [logs, log] = useState<string[]>([]);
  function save(next: KeyInfo[]) {
    localStorage.setItem(key, JSON.stringify(next));
    set(next);
  }
  return (
    <>
      <Nav
        page={page || "editor"}
        go={go}
        pages={{ editor: "Playground", keys: "API keys", webhooks: "Webhooks" }}
      />
      {page === "keys" ? (
        <AccessKeys
          keys={keys}
          issue={async (label) => {
            const id = crypto.randomUUID();
            save([...keys, { label, id, created: Date.now() }]);
            return "demo_" + id;
          }}
          revoke={async (id) => save(keys.filter((k) => k.id !== id))}
        />
      ) : page === "webhooks" ? (
        <Panel title="Simulated deliveries">
          <label>
            Webhook URL
            <input
              type="url"
              className={field}
              value={url}
              onChange={(e) => edit(e.currentTarget.value)}
            />
          </label>
          <Button disabled={!URL.canParse(url)} onClick={() => log(["503 · " + url, ...logs])}>
            Simulate failure
          </Button>
          <p>{logs.length} delivery attempts</p>
          {logs.map((line, i) => (
            <div key={i} className="break-all">
              {line}{" "}
              {line.startsWith("503") && (
                <Button variant="outline" onClick={() => log(["200 · " + line.slice(6), ...logs])}>
                  Replay
                </Button>
              )}
            </div>
          ))}
        </Panel>
      ) : (
        <Editor />
      )}
    </>
  );
}
