"use client";

import { useId, type ReactNode } from "react";
import { Badge, type BadgeTone } from "../components/badge";
import { Button } from "../components/button";
import { cn } from "../lib/utils";

export type ConnectionState = "connected" | "syncing" | "paused" | "failed";

export type MonitorConnection = {
  id: string;
  name: string;
  account?: string;
  logo?: ReactNode;
  state: ConnectionState;
  detail?: string;
};

export type ConnectionMonitorProps = {
  title?: string;
  description?: string;
  connections: readonly MonitorConnection[];
  onSync?: (connection: MonitorConnection) => void;
  className?: string;
};

const states: Record<ConnectionState, { label: string; tone: BadgeTone }> = {
  connected: { label: "Connected", tone: "success" },
  syncing: { label: "Syncing", tone: "info" },
  paused: { label: "Paused", tone: "neutral" },
  failed: { label: "Sync failed", tone: "danger" },
};

export function ConnectionMonitor({
  title = "Connections",
  description,
  connections,
  onSync,
  className,
}: ConnectionMonitorProps) {
  const titleId = useId();
  const failures = connections.filter(({ state }) => state === "failed").length;

  return (
    <section
      data-slot="connection-monitor"
      aria-labelledby={titleId}
      className={cn(
        "@container w-full min-w-0 overflow-hidden rounded-panel border border-border bg-card text-card-foreground",
        className,
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3 px-5 py-5 @lg:px-7 @lg:py-6">
        <div>
          <h2 id={titleId} className="text-xl font-semibold tracking-tight @lg:text-2xl">
            {title}
          </h2>
          {description && (
            <p className="mt-1.5 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        <div role="status" className={failures > 0 ? "flex min-h-5 items-center" : "sr-only"}>
          {failures > 0 ? (
            <Badge tone="warning">
              {failures} {failures === 1 ? "connection needs" : "connections need"} attention
            </Badge>
          ) : (
            "No failed syncs"
          )}
        </div>
      </header>
      {connections.length === 0 ? (
        <p className="border-t border-border px-5 py-7 text-sm text-muted-foreground @lg:px-7">
          No services are connected. Connected services will appear here.
        </p>
      ) : (
        <ul className="m-0 list-none divide-y divide-border border-t border-border p-0">
          {connections.map((connection) => {
            const { id, state, name, account, logo, detail } = connection;
            const canSync = state !== "paused" && onSync != null;
            const action =
              state === "failed" ? "Retry" : state === "syncing" ? "Syncing" : "Sync now";
            return (
              <li
                key={id}
                data-state={state}
                className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 px-5 py-3.5 @xl:grid-cols-[minmax(0,1fr)_6rem_minmax(0,1fr)_6.5rem] @xl:items-center @xl:gap-x-4 @xl:px-7"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="grid size-9 shrink-0 place-items-center rounded-control border border-border bg-background text-sm font-medium [&>svg]:size-4.5"
                  >
                    {logo ?? name.slice(0, 1)}
                  </span>
                  <span className="grid min-w-0">
                    <span className="text-sm font-medium wrap-anywhere">{name}</span>
                    {account && (
                      <span className="text-xs text-muted-foreground wrap-anywhere">{account}</span>
                    )}
                  </span>
                </div>
                <Badge
                  tone={states[state].tone}
                  className="justify-self-end @xl:justify-self-start"
                  role="status"
                >
                  {states[state].label}
                </Badge>
                {detail && (
                  <p className="col-start-1 row-start-2 m-0 text-xs leading-relaxed text-muted-foreground wrap-anywhere @xl:col-start-3 @xl:row-start-1">
                    {detail}
                  </p>
                )}
                {canSync && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    aria-label={`${action} ${name}`}
                    aria-disabled={state === "syncing" || undefined}
                    onClick={() => {
                      if (state !== "syncing") onSync(connection);
                    }}
                    className="col-start-2 row-start-2 justify-self-end aria-disabled:cursor-wait aria-disabled:opacity-60 @xl:col-start-4 @xl:row-start-1"
                  >
                    {state === "syncing" ? "Syncing…" : action}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
