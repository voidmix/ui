import PlayIcon from "@hugeicons/core-free-icons/PlayIcon";
import type { WfBlock, WfGroup, WfStep, WfTable } from "../conversation-to-workflow";

/* ---------- The sample workflow – replace with your own ---------- */

export const GROUPS: WfGroup[] = [
  { id: "ingest", label: "Ingest", tone: "blue" },
  { id: "followup", label: "Follow-up", tone: "pink" },
  { id: "generate", label: "Draft", tone: "violet" },
  { id: "schedule", label: "Queue", tone: "green" },
  { id: "review", label: "Review", tone: "amber" },
];
export const STEPS: WfStep[] = [
  {
    id: "trigger",
    group: "ingest",
    title: "Every Thursday · 08:30",
    sub: "Schedule",
    task: "Starts before weekend staffing closes",
    mark: "clock",
  },
  {
    id: "read",
    group: "ingest",
    title: "Read shift requests",
    sub: "Google Sheets",
    task: "Reads open requests in the staffing roster",
    mark: "sheets",
  },
  {
    id: "write",
    group: "generate",
    title: "Draft shift notice",
    sub: "Sonnet 5.5",
    task: "A notice with role, time, and location",
    mark: "agent",
  },
  {
    id: "check",
    group: "generate",
    title: "Validate notice",
    sub: "Code",
    task: "Requires role, time, and location",
    mark: "code",
  },
  {
    id: "save",
    group: "schedule",
    title: "Queue approved notices",
    sub: "Google Sheets",
    task: "Writes the notices and updates the roster",
    mark: "sheets",
  },
  {
    id: "review",
    group: "review",
    title: "Flag for review",
    sub: "Slack",
    task: "Routes invalid notices to #volunteers",
    mark: "slack",
  },
  {
    id: "ask",
    group: "followup",
    title: "Ask for shift details",
    sub: "Gmail",
    task: "Asks the coordinator for missing fields",
    mark: "gmail",
  },
];
export const ORDER = STEPS.map((s) => s.id);
/** Where each step sits: its column and row – Validate notice branches into Queue (passed) and Review (failed) */
export const PLACE: Record<string, { col: number; row: number }> = {
  trigger: { col: 0, row: 0 },
  read: { col: 1, row: 0 },
  write: { col: 2, row: 0 },
  check: { col: 3, row: 0 },
  save: { col: 4, row: 0 },
  review: { col: 4, row: 1 },
  ask: { col: 2, row: 1 },
};
/** Narrow screens stack the steps in this order; a branch that skips cards runs down a lane on the left (0 inner, 1 outer) */
export const NARROW = ["trigger", "read", "write", "check", "save", "review", "ask"];
export const LANES: Record<string, number> = { "check-review": 0, "read-ask": 1 };
/** The lines between steps; a branch carries its name until data runs through it */
export const EDGES: { id: string; from: string; to: string; branch?: string }[] = [
  { id: "trigger-read", from: "trigger", to: "read" },
  { id: "read-write", from: "read", to: "write", branch: "with details" },
  { id: "read-ask", from: "read", to: "ask", branch: "missing details" },
  { id: "write-check", from: "write", to: "check" },
  { id: "check-save", from: "check", to: "save", branch: "passed" },
  { id: "check-review", from: "check", to: "review", branch: "failed" },
];
/** What a step got – its input in the logs */
export const PARENT: Record<string, string | undefined> = Object.fromEntries(
  EDGES.map((e) => [e.to, e.from]),
);
export const SAMPLE_PROMPT =
  "Every Thursday, prepare notices for open weekend shifts, check that they have a role, time, and location, and update the staffing roster";
export const TITLE = "Weekend shift notices";

/** How long each step takes in the demo (ms on screen) and what the logs say it took */
export const DUR: Record<string, number> = {
  trigger: 400,
  read: 900,
  write: 1900,
  check: 600,
  save: 900,
  review: 700,
  ask: 800,
};
export const TOOK: Record<string, string> = {
  trigger: "8ms",
  read: "412ms",
  write: "2.1s",
  check: "6ms",
  save: "384ms",
  review: "236ms",
  ask: "190ms",
};
/** The first test flags both notices. Both pass after the field mapping is fixed. */
export const edgeCount = (fixed: boolean): Record<string, string> => ({
  "trigger-read": "1 item",
  "read-write": "2 with details",
  "read-ask": "1 without",
  "write-check": "2 items",
  ...(fixed ? { "check-save": "2 passed" } : { "check-review": "2 failed" }),
});

export const SHIFT_REQUESTS = [
  {
    row: "2",
    topic: "Saturday help desk",
    brief: "Sat 10:00–12:30 · South hall · check in workshop visitors",
  },
  {
    row: "3",
    topic: "Sunday tool kit return",
    brief: "Sun 15:00–16:00 · Tool library · count kits and restock supplies",
  },
];
/** This request leaves the main path because its details are missing. */
export const MISSING_DETAILS = { row: "6", topic: "Event photography" };
export const SHIFT_NOTICES = [
  "Help desk · Saturday 10:00–12:30 · South hall. Check in visitors and show them the two repair stations.",
  "Kit return · Sunday 15:00–16:00 · Tool library. Count the kits and restock needles, patches, and spare buckles.",
];
export const PLACEHOLDER =
  "Shift details are missing. Supply a role, time, and location to draft a notice.";

/** Step output before and after the field mapping fix. */
export function outputOf(id: string, fixed: boolean): WfTable | null {
  switch (id) {
    case "trigger":
      return {
        cols: ["timestamp", "day", "timezone"],
        rows: [["2026-09-17T08:30:00", "Thursday", "Europe/London"]],
      };
    case "read":
      return {
        cols: ["row_number", "topic", "team", "details", "status"],
        rows: [
          ...SHIFT_REQUESTS.map((i) => [i.row, i.topic, "Volunteers", i.brief, "Open"]),
          [MISSING_DETAILS.row, MISSING_DETAILS.topic, "Volunteers", "", "Open"],
        ],
      };
    case "write":
      return {
        cols: ["row_number", "topic", "notice"],
        rows: SHIFT_REQUESTS.map((i, k) => [
          i.row,
          i.topic,
          fixed ? SHIFT_NOTICES[k] : PLACEHOLDER,
        ]),
      };
    case "check":
      return {
        cols: ["row_number", "chars", "fields_present", "result"],
        rows: SHIFT_REQUESTS.map((i, k) => [
          i.row,
          fixed ? String(SHIFT_NOTICES[k].length) : String(PLACEHOLDER.length),
          fixed ? "3" : "0",
          fixed ? "Ready" : "Missing fields",
        ]),
      };
    case "save":
      return {
        cols: ["row_number", "notice", "status", "queued_at"],
        rows: SHIFT_REQUESTS.map((i, k) => [i.row, SHIFT_NOTICES[k], "Queued", "2026-09-17 08:45"]),
      };
    case "ask":
      return {
        cols: ["row_number", "topic", "sent_to", "subject"],
        rows: [
          [
            MISSING_DETAILS.row,
            MISSING_DETAILS.topic,
            "June (coordinator)",
            `Details needed: ${MISSING_DETAILS.topic}`,
          ],
        ],
      };
    case "review":
      return {
        cols: ["row_number", "topic", "reason", "sent_to"],
        rows: SHIFT_REQUESTS.map((i) => [i.row, i.topic, "Required fields missing", "#volunteers"]),
      };
  }
  return null;
}

/** What a step got: its parent's output – after Read, only the rows its branch takes */
export function inputOf(id: string, parent: string, fixed: boolean): WfTable | null {
  const t = outputOf(parent, fixed);
  if (!t || parent !== "read") return t;
  const c = t.cols.indexOf("details");
  return { ...t, rows: t.rows.filter((r) => (id === "ask" ? !r[c] : !!r[c])) };
}

export const LIVE: WfBlock = {
  id: "live",
  title: "Apply these notices to the sample roster?",
  text: "Adds two notices and updates their queue status",
  actions: [
    { id: "live", label: "Update sample roster", icon: PlayIcon, primary: true },
    { id: "later", label: "Not yet" },
  ],
};
