import Plug01Icon from "@hugeicons/core-free-icons/Plug01Icon";
import RepeatIcon from "@hugeicons/core-free-icons/RepeatIcon";
import SentIcon from "@hugeicons/core-free-icons/SentIcon";
import ViewIcon from "@hugeicons/core-free-icons/ViewIcon";
import type { IconSvgElement } from "@hugeicons/react";

/* ---------- Types ---------- */

export type ArStatus = "idle" | "queued" | "running" | "blocked" | "failed" | "done" | "stopped";
export type ArStepState = "running" | "done" | "skipped" | "failed";
export type ArStep = { id: string; text: string; state: ArStepState };
/** What an agent is stuck on, with the ways out – the same buttons show in the chat and on its card */
export type ArBlock = {
  id: string;
  /** "error": something went wrong – red; else it waits for you – amber */ tone?: "wait" | "error";
  title: string;
  text: string;
  actions: {
    id: string;
    label: string;
    /** A shorter word for the card under the agent, e.g. "Connect" */ short?: string;
    icon?: IconSvgElement;
    primary?: boolean;
  }[];
};
export type ArAgent = {
  id: string;
  name: string;
  role: string;
  model: string;
  parent?: string;
  /** Its color – its mark, its line and the light on it */ color?: string;
  status: ArStatus;
  steps: ArStep[];
  block?: ArBlock;
};
export type ArMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  block?: string;
  resolved?: string;
  file?: string;
  suggestions?: string[];
};

/* ---------- The sample run – replace with your own events ---------- */

const TEAM: Omit<ArAgent, "status" | "steps">[] = [
  { id: "orch", name: "Coordinator", role: "Routes the work", model: "Opus" },
  {
    id: "research",
    name: "Records",
    role: "Checks inventory",
    model: "Sonnet",
    parent: "orch",
    color: "#0190fe",
  },
  {
    id: "analyst",
    name: "Routes",
    role: "Plans delivery routes",
    model: "Sonnet",
    parent: "orch",
    color: "#8b5cf6",
  },
  {
    id: "writer",
    name: "Briefing",
    role: "Writes packing notes",
    model: "Sonnet",
    parent: "orch",
    color: "#10a37f",
  },
  {
    id: "publisher",
    name: "Reviewer",
    role: "Checks releases",
    model: "Haiku",
    parent: "orch",
    color: "#e8458b",
  },
];
export const SAMPLE_PROMPT =
  "Build the weekend reading-kit plan for 12 library branches and queue it for review";

/** One beat of the run: an agent starts a step, finishes it, gets stuck, or the assistant says something */
export type Beat =
  | { at: number; agent: string; step: string; text: string }
  | { at: number; agent: string; done: string }
  | { at: number; agent: string; status: ArStatus }
  | { at: number; agent: string; block: ArBlock; say: string }
  | { at: number; say: string; file?: string; suggestions?: string[] };

const BRANCH_DIRECTORY: ArBlock = {
  id: "b-hubspot",
  title: "Branch directory is disconnected",
  text: "The pickup desk needs current receiving hours",
  actions: [
    { id: "connect", label: "Open directory", short: "Connect", icon: Plug01Icon, primary: true },
    { id: "skip", label: "Use the saved schedule", short: "Skip" },
  ],
};
const RATE: ArBlock = {
  id: "b-rate",
  tone: "error",
  title: "Route service timed out",
  text: "The allocation is saved. Travel times still need checking.",
  actions: [
    { id: "retry", label: "Retry now", short: "Retry", icon: RepeatIcon, primary: true },
    { id: "skip", label: "Use manual routes", short: "Skip" },
  ],
};
const SEND: ArBlock = {
  id: "b-send",
  title: "Release the allocation to dispatch?",
  text: "Weekend reading-kit plan.pdf · 12 branch allocations",
  actions: [
    { id: "send", label: "Approve release", short: "Send", icon: SentIcon, primary: true },
    { id: "review", label: "Review first", short: "Review", icon: ViewIcon },
  ],
};

/** The first part of the run, up to the first time it needs you */
export const partOne: Beat[] = [
  { at: 300, agent: "orch", status: "running" },
  { at: 300, agent: "orch", step: "o1", text: "Reading the request" },
  { at: 1100, agent: "orch", done: "o1" },
  {
    at: 1100,
    agent: "orch",
    step: "o2",
    text: "Assigning four workers as pickup windows are checked",
  },
  { at: 1900, agent: "orch", done: "o2" },
  {
    at: 1900,
    say: "Records checks inventory and branch hours. Routes allocates the vans, Briefing prepares the manifests, and Reviewer holds release for your approval.",
  },
  { at: 1900, agent: "orch", step: "o3", text: "Watching inventory and pickup windows" },
  { at: 2100, agent: "research", status: "running" },
  { at: 2100, agent: "research", step: "r1", text: "Counting 288 kits in staging" },
  { at: 2100, agent: "analyst", status: "queued" },
  { at: 2100, agent: "writer", status: "queued" },
  { at: 2100, agent: "publisher", status: "queued" },
  { at: 3300, agent: "research", done: "r1" },
  { at: 3300, agent: "research", step: "r2", text: "Checking the branch receiving directory" },
  {
    at: 4100,
    agent: "research",
    block: BRANCH_DIRECTORY,
    say: "Records needs the latest receiving hours. Open the branch directory or use the saved schedule.",
  },
];
/** The inventory check yields to route planning, which can time out. */
export const partTwo = (connected: boolean): Beat[] => [
  ...(connected
    ? [
        { at: 900, agent: "research", done: "r2" },
        {
          at: 900,
          agent: "research",
          step: "r3",
          text: "Matching temporary hours to three branches",
        },
        { at: 1900, agent: "research", done: "r3" },
      ]
    : []),
  { at: connected ? 1900 : 300, agent: "research", status: "done" },
  { at: connected ? 2100 : 500, agent: "analyst", status: "running" },
  {
    at: connected ? 2100 : 500,
    agent: "analyst",
    step: "a1",
    text: "Calculate drive times between branches",
  },
  {
    at: connected ? 3300 : 1700,
    agent: "analyst",
    block: RATE,
    say: "The route service timed out. Retry the travel-time check or use the manual route templates.",
  },
];
/** After the failure is answered – retried or skipped – up to the send */
export const partTwoB = (connected: boolean, retry: boolean): Beat[] => {
  const t = retry ? 1100 : 200;
  const a3 = connected ? t + 1000 : t;
  const w = a3 + 900;
  return [
    ...(retry ? [{ at: t, agent: "analyst", done: "a1" }] : []),
    ...(connected
      ? [
          {
            at: t,
            agent: "analyst",
            step: "a2",
            text: "Place the three early-closing branches first",
          },
          { at: t + 1000, agent: "analyst", done: "a2" },
        ]
      : []),
    { at: a3, agent: "analyst", step: "a3", text: "Assign 24 kits per branch" },
    { at: a3 + 800, agent: "analyst", done: "a3" },
    { at: a3 + 800, agent: "analyst", status: "done" },
    { at: w, agent: "writer", status: "running" },
    { at: w, agent: "writer", step: "w1", text: "Creating manifests for the twelve branches" },
    { at: w + 1500, agent: "writer", done: "w1" },
    {
      at: w + 1500,
      agent: "writer",
      step: "w2",
      text: "Noting closed loading bays and pickup windows",
    },
    { at: w + 2400, agent: "writer", done: "w2" },
    { at: w + 2400, agent: "writer", status: "done" },
    { at: w + 2500, agent: "publisher", status: "running" },
    {
      at: w + 2500,
      agent: "publisher",
      step: "p1",
      text: "Verifying manifests against the inventory count",
    },
    { at: w + 3700, agent: "publisher", done: "p1" },
    { at: w + 3700, agent: "publisher", step: "p2", text: "Releasing the manifests to dispatch" },
    {
      at: w + 4300,
      agent: "publisher",
      block: SEND,
      say: "The plan accounts for 288 kits across twelve branches. Reviewer is waiting for your approval before dispatch receives it.",
    },
  ];
};
export const partThree = (send: boolean): Beat[] => [
  { at: 700, agent: "publisher", done: "p2" },
  { at: 700, agent: "publisher", status: "done" },
  { at: 900, agent: "orch", done: "o3" },
  { at: 900, agent: "orch", status: "done" },
  {
    at: 1000,
    say: send
      ? "The plan was released in this demo. The twelve manifests are ready for dispatch."
      : "The plan is still a draft. Check the manifests and pickup windows before releasing it.",
    file: "Weekend reading-kit plan.pdf",
    suggestions: send
      ? ["Show the three early closures", "Check the Sunday returns"]
      : ["Flag the longest route", "Review the release"],
  },
];

export function freshAgents(): ArAgent[] {
  return TEAM.map((agent) => ({ ...agent, status: "idle", steps: [] }));
}
