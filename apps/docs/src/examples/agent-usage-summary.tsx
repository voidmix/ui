import { useState } from "react";
import {
  AgentUsageSummary,
  type AgentUsageSummaryProps,
} from "@voidmix/ui/blocks/agent-usage-summary";
import { budgetLimit, budgetModels, budgetRuns } from "./agent-budget";

const tools = [
  { id: "files", name: "Read files" },
  { id: "terminal", name: "Terminal" },
  { id: "browser", name: "Browser" },
  { id: "memory", name: "Memory" },
];

const examples = {
  activity: {
    tools,
    days: [
      [4, 2, 0, 0],
      [7, 4, 0, 3],
      [3, 3, 2, 4],
      [3, 5, 6, 0],
      [0, 5, 2, 1],
      [6, 1, 0, 4],
      [9, 6, 3, 2],
      [8, 0, 5, 2],
      [4, 7, 2, 5],
      [3, 5, 6, 0],
      [10, 8, 4, 3],
      [7, 3, 4, 0],
    ].map((counts, index) => ({
      label: String(index + 3).padStart(2, "0"),
      counts: Object.fromEntries(tools.map((tool, row) => [tool.id, counts[row]])),
    })),
  },
  timeSplit: {
    slices: [
      { id: "work", label: "Working", ms: 65_700_000 },
      { id: "review", label: "Waiting for review", ms: 15_600_000 },
      { id: "idle", label: "Idle", ms: 8_100_000 },
      { id: "setup", label: "Setup", ms: 4_200_000 },
    ],
    live: true,
  },
  budget: { models: budgetModels, runs: budgetRuns, limit: budgetLimit },
  latency: {
    points: [
      1280, 1450, 1270, 1560, 1420, 3900, 1980, 1740, 2200, 1900, 1460, 1610, 1670, 2160,
    ].map((p95, index) => ({
      label: String(index + 3).padStart(2, "0"),
      p50: 510 + index * 23,
      p95,
      runs: 78 + index * 6,
    })),
    target: 1800,
  },
  transit: {
    from: { code: "Postgres", label: "Source database" },
    to: { code: "S3", label: "Archive storage" },
    progress: 0.62,
    eta: 42_000,
    agent: { id: "relay", name: "Relay" },
  },
} satisfies AgentUsageSummaryProps;

export default function Example() {
  const [[start, end], setWindow] = useState([570, 645]);
  const props: AgentUsageSummaryProps = {
    title: "Relay",
    subtitle: "This week",
    activity: { ...examples.activity, onAction: () => console.log("Opened Tool Activity") },
    timeSplit: { ...examples.timeSplit, onAction: () => console.log("Opened Agent Time Split") },
    budget: { ...examples.budget, onAction: () => console.log("Opened Token Budget") },
    latency: { ...examples.latency, onAction: () => console.log("Opened Latency Range") },
    transit: { ...examples.transit, onAction: () => console.log("Opened Run Transit") },
    window: {
      range: [510, 690],
      start,
      end,
      now: 600,
      label: "Nightly reindex",
      agent: examples.transit.agent,
      onChange: (nextStart, nextEnd) => setWindow([nextStart, nextEnd]),
      onAction: () => console.log("Opened Run Window"),
    },
  };

  return (
    <div className="mx-auto w-full max-w-[62rem] min-w-0">
      <AgentUsageSummary {...props} />
    </div>
  );
}
