"use client";

import {
  clamp,
  useCanvasWheel,
  type View,
  gridStep,
  typing,
  trapTab,
  roveRows,
} from "./internal/canvas";
import { took, tokens } from "./internal/format";
import "./tool-call-explorer.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import ArrowDataTransferHorizontalIcon from "@hugeicons/core-free-icons/ArrowDataTransferHorizontalIcon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Book02Icon from "@hugeicons/core-free-icons/Book02Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import FitToScreenIcon from "@hugeicons/core-free-icons/FitToScreenIcon";
import Location01Icon from "@hugeicons/core-free-icons/Location01Icon";
import MinusSignIcon from "@hugeicons/core-free-icons/MinusSignIcon";
import PauseIcon from "@hugeicons/core-free-icons/PauseIcon";
import PlayCircleIcon from "@hugeicons/core-free-icons/PlayCircleIcon";
import PlayIcon from "@hugeicons/core-free-icons/PlayIcon";
import Plug01Icon from "@hugeicons/core-free-icons/Plug01Icon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import RepeatIcon from "@hugeicons/core-free-icons/RepeatIcon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import ToolsIcon from "@hugeicons/core-free-icons/ToolsIcon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import WorkflowSquare01Icon from "@hugeicons/core-free-icons/WorkflowSquare01Icon";
import type { IconSvgElement } from "@hugeicons/react";
import { createPortal } from "react-dom";
import { IntegrationPicker, type Integration } from "@voidmix/ui/components/integration-picker";
import {
  WorkspaceShellScreen,
  Dropdown,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  Spinner,
  rove,
  useToast,
  type WorkspaceShellScreenProps,
  type MenuItem,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";
import { pixelPattern, WAVE } from "../../../../packages/ui/src/internal/pixel-pattern";
import { readReducedMotion as reducedMotion } from "../../../../packages/ui/src/internal/reduced-motion";
import {
  DriveLogo,
  HubSpotLogo,
  GmailLogo,
  LinearLogo,
} from "../../../../packages/ui/src/internal/integration-logos";

export type AtcMaker = "anthropic" | "openai" | "google" | "other";

export type AtcMode = "auto" | "ask" | "off";
export type AtcCallStatus = "running" | "waiting" | "done" | "failed" | "rejected";
export type AtcParam = { name: string; type: string; required?: boolean };
export type AtcTool = {
  id: string;

  name: string;

  fn: string;

  icon?: IconSvgElement;

  logo?: ReactNode;

  source: string;

  description: string;

  features?: string[];
  mode?: AtcMode;
  params?: AtcParam[];
};
export type AtcCall = {
  id: string;

  tool: string;

  at: number;

  ms?: number;
  status: AtcCallStatus;

  input: Record<string, string | number | boolean>;

  output?: string;

  error?: string;

  tokens?: number;

  run?: string;
};
export type AtcAgent = {
  id: string;
  name: string;

  task: string;
  model: string;
  maker?: AtcMaker;
};

export type AtcSelection = {
  kind: "agent" | "tool" | "call";
  id: string;
} | null;

const nav: ShellNavItem[] = [
  { label: "Orchestrations", icon: WorkflowSquare01Icon },
  { label: "Runs", icon: PlayCircleIcon, count: 3 },
  { label: "Agents", icon: UserMultiple02Icon },
  { label: "Traces", icon: Analytics01Icon },
  { label: "Tools", icon: ToolsIcon },
];
const groups: ShellGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Knowledge", icon: Book02Icon },
      { label: "Settings", icon: Settings01Icon },
    ],
  },
];

const sampleAgent: AtcAgent = {
  id: "ops-agent",
  name: "Telemetry analyst",
  task: "Checks station discrepancies and sends verified updates to the harbor desk",
  model: "Sonnet 5.5",
  maker: "anthropic",
};

function ChromeLogo() {
  const sector = (from: number, to: number) => {
    const p = (a: number) =>
      `${24 + 22 * Math.cos((a * Math.PI) / 180)} ${24 + 22 * Math.sin((a * Math.PI) / 180)}`;
    return `M24 24L${p(from)}A22 22 0 0 1 ${p(to)}Z`;
  };
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d={sector(210, 330)} fill="#EA4335" />
      <path d={sector(330, 450)} fill="#FBBC04" />
      <path d={sector(90, 210)} fill="#34A853" />
      <circle cx="24" cy="24" r="10.5" fill="#fff" />
      <circle cx="24" cy="24" r="8.2" fill="#1A73E8" />
    </svg>
  );
}

function FolderLogo() {
  const id = "ui-atc-folder" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg viewBox="0 0 32 26" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3E9FDF" />
          <stop offset="1" stopColor="#2B88D2" />
        </linearGradient>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#74C9F9" />
          <stop offset="1" stopColor="#5BB6EE" />
        </linearGradient>
      </defs>
      <path
        d="M3.2 0h7.6c1.1 0 1.8.3 2.6 1l1.5 1.3c.6.5 1.2.7 2 .7h11.9A3.2 3.2 0 0 1 32 6.2v16.6a3.2 3.2 0 0 1-3.2 3.2H3.2A3.2 3.2 0 0 1 0 22.8V3.2A3.2 3.2 0 0 1 3.2 0Z"
        fill={`url(#${id}b)`}
      />
      <rect y="5" width="32" height="21" rx="3.2" fill={`url(#${id}f)`} />
      <rect x="0.6" y="5.3" width="30.8" height="0.8" rx="0.4" fill="#fff" opacity="0.28" />
      <rect y="21.2" width="32" height="0.7" fill="#fff" opacity="0.22" />
      <rect y="22.8" width="32" height="0.7" fill="#fff" opacity="0.16" />
    </svg>
  );
}

const NotionLogo = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={"ui-atc-mark-ink"}>
    <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" />
  </svg>
);

const SlackLogo = () => (
  <svg viewBox="0 0 49.883 49.877" fill="none" aria-hidden="true">
    <path
      d="M18.3549 10.4784C15.4713 10.4784 13.1157 8.12279 13.1157 5.2392C13.1157 2.35561 15.4713 0 18.3549 0C21.2385 0 23.5941 2.35561 23.5941 5.2392V10.4784H18.3549Z"
      fill="#36C5F0"
    />
    <path
      d="M18.3575 13.12C21.2411 13.12 23.5967 15.4756 23.5967 18.3592C23.5967 21.2428 21.2411 23.5984 18.3575 23.5984H5.2392C2.35561 23.5984 0 21.2428 0 18.3592C0 15.4756 2.35561 13.12 5.2392 13.12H18.3575Z"
      fill="#36C5F0"
    />
    <g transform="translate(26.28 0)">
      <path
        d="M13.1244 18.3592C13.1244 15.4756 15.48 13.12 18.3636 13.12C21.2472 13.12 23.6028 15.4756 23.6028 18.3592C23.6028 21.2428 21.2472 23.5984 18.3636 23.5984H13.1244V18.3592Z"
        fill="#2EB67D"
      />
      <path
        d="M10.4785 18.3575C10.4785 21.2411 8.12286 23.5967 5.23927 23.5967C2.35568 23.5967 7.4362e-05 21.2411 7.4362e-05 18.3575V5.2392C7.4362e-05 2.35561 2.35568 0 5.23927 0C8.12286 0 10.4785 2.35561 10.4785 5.2392V18.3575Z"
        fill="#2EB67D"
      />
    </g>
    <g transform="translate(0 26.28)">
      <path
        d="M10.4784 5.2392C10.4784 8.12279 8.12279 10.4784 5.2392 10.4784C2.35561 10.4784 0 8.12279 0 5.2392C0 2.35561 2.35561 0 5.2392 0H10.4784V5.2392Z"
        fill="#E01E5A"
      />
      <path
        d="M13.1157 5.2392C13.1157 2.35561 15.4713 0 18.3549 0C21.2385 0 23.5941 2.35561 23.5941 5.2392V18.3575C23.5941 21.2411 21.2385 23.5967 18.3549 23.5967C15.4713 23.5967 13.1157 21.2411 13.1157 18.3575V5.2392Z"
        fill="#E01E5A"
      />
    </g>
    <g transform="translate(26.28 26.28)">
      <path
        d="M5.23927 13.1157C8.12286 13.1157 10.4785 15.4713 10.4785 18.3549C10.4785 21.2385 8.12286 23.5941 5.23927 23.5941C2.35568 23.5941 7.4362e-05 21.2385 7.4362e-05 18.3549V13.1157H5.23927Z"
        fill="#ECB22E"
      />
      <path
        d="M5.23927 10.4784C2.35568 10.4784 7.4362e-05 8.12279 7.4362e-05 5.2392C7.4362e-05 2.35561 2.35568 0 5.23927 0H18.3576C21.2412 0 23.5968 2.35561 23.5968 5.2392C23.5968 8.12279 21.2412 10.4784 18.3576 10.4784H5.23927Z"
        fill="#ECB22E"
      />
    </g>
  </svg>
);

const sampleTools: AtcTool[] = [
  {
    id: "web",
    name: "Web",
    fn: "browse",
    logo: <ChromeLogo />,
    source: "Built-in · Browser",
    description: "Searches the web and reads the pages it finds",
    features: ["Search the web", "Read any page as text", "Check status pages"],
    params: [
      { name: "query", type: "string" },
      { name: "url", type: "string" },
    ],
  },
  {
    id: "files",
    name: "Files",
    fn: "read_file",
    logo: <FolderLogo />,
    source: "Workspace",
    description: "Reads and lists the files in the team's workspace",
    features: ["Read files and exports", "List folders", "Find runbooks"],
    params: [{ name: "path", type: "string", required: true }],
  },
  {
    id: "notion",
    name: "Notion",
    fn: "search_docs",
    logo: <NotionLogo />,
    source: "MCP · Notion",
    description: "Searches the observatory handbook and field procedures",
    features: ["Search pages and databases", "Quote articles in answers", "Read runbooks"],
    params: [
      { name: "query", type: "string", required: true },
      { name: "top_k", type: "number" },
    ],
  },
  {
    id: "archive",
    name: "Station archive",
    fn: "read_station",
    logo: <FolderLogo />,
    source: "API · Tideglass",
    description: "Reads paired gauges and prior calibration records",
    features: ["Read paired observations", "Compare timestamps", "Read calibration history"],
    params: [
      { name: "station_id", type: "string", required: true },
      { name: "window", type: "string" },
    ],
  },
  {
    id: "linear",
    name: "Linear",
    fn: "create_issue",
    logo: <LinearLogo />,
    source: "API · Linear",
    description: "Opens an issue for the team that owns the problem",
    features: [
      "Open issues for the right team",
      "Set priority and labels",
      "Link issues to incidents",
    ],
    params: [
      { name: "title", type: "string", required: true },
      { name: "team", type: "string", required: true },
      { name: "priority", type: "string" },
    ],
  },
  {
    id: "slack",
    name: "Slack",
    fn: "post_message",
    logo: <SlackLogo />,
    source: "API · Slack",
    description: "Posts a message to a channel",
    features: ["Post updates to channels", "Mention the people on call", "Reply in threads"],
    mode: "ask",
    params: [
      { name: "channel", type: "string", required: true },
      { name: "text", type: "string", required: true },
    ],
  },
  {
    id: "gmail",
    name: "Gmail",
    fn: "send_email",
    logo: <GmailLogo />,
    source: "API · Gmail",
    description: "Sends an approved bulletin to another field team",
    features: ["Send field bulletins", "Use the notice template", "Keep a copy in the shift log"],
    mode: "off",
    params: [
      { name: "to", type: "string", required: true },
      { name: "subject", type: "string", required: true },
      { name: "body", type: "string", required: true },
    ],
  },
];

const GitHubLogo = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={"ui-atc-mark-ink"}>
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

const sampleCatalog: AtcTool[] = [
  {
    id: "github",
    name: "GitHub",
    fn: "search_code",
    logo: <GitHubLogo />,
    source: "API · GitHub",
    description: "Searches code and reads pull requests and issues",
    features: ["Search code across repos", "Read pull requests", "Comment on issues"],
    params: [{ name: "query", type: "string", required: true }],
  },
  {
    id: "hubspot",
    name: "HubSpot",
    fn: "get_contact",
    logo: <HubSpotLogo />,
    source: "API · HubSpot",
    description: "Looks up customers, their company and their deals",
    features: ["Find contacts and companies", "See open deals", "Log notes on a contact"],
    params: [{ name: "email", type: "string", required: true }],
  },
  {
    id: "drive",
    name: "Google Drive",
    fn: "read_doc",
    logo: <DriveLogo />,
    source: "API · Google",
    description: "Finds and reads docs, sheets and slides",
    features: ["Search the team's drive", "Read docs and sheets", "Quote a sheet's numbers"],
    params: [{ name: "query", type: "string", required: true }],
  },
];

const sampleNow = Date.UTC(2026, 0, 12, 6, 45);
const RUN = "tideglass_p4_617";
const S = 1000;
const M = 60 * S;
const H = 60 * M;
const call = (
  id: string,
  tool: string,
  ago: number,
  status: AtcCallStatus,
  input: AtcCall["input"],
  ms?: number,
  output?: string,
  tokens?: number,
  run = RUN,
  error?: string,
): AtcCall => ({
  id,
  tool,
  at: sampleNow - ago,
  status,
  input,
  ms,
  output,
  tokens,
  run,
  error,
});

const sampleCalls: AtcCall[] = [
  call("c12", "web", 2 * S, "running", { query: "Pier 4 wind and tide updates after 06:00 UTC" }),
  call("c11", "slack", 38 * S, "waiting", {
    channel: "#field-desk",
    text: "Pier 4 gauges disagree by 19 cm. Propose closure until 13:00 UTC. Use Inland Ramp.",
  }),
  call(
    "c10",
    "files",
    52 * S,
    "done",
    { path: "stations/P4/2026-01-12-paired-readings.csv" },
    612,
    "9 paired rows. Median difference 19 cm. Spare gauge last calibrated yesterday.",
    940,
  ),
  call(
    "c09",
    "linear",
    70 * S,
    "done",
    { title: "Inspect the Pier 4 gauge bracket", team: "Field Ops", priority: "High" },
    721,
    "Field incident TG-617 assigned to the duty lead",
    140,
  ),
  call(
    "c08",
    "archive",
    100 * S,
    "done",
    { station_id: "P4", window: "06:00–06:30 UTC" },
    410,
    "The offset began after the bracket replacement. Neighboring gauges agree.",
    385,
  ),
  call(
    "c07",
    "archive",
    125 * S,
    "failed",
    { station_id: "P-4", window: "06:00–06:30 UTC" },
    209,
    undefined,
    50,
    RUN,
    "404 · station alias P-4 is no longer registered",
  ),
  call(
    "c06",
    "notion",
    160 * S,
    "done",
    { query: "paired gauge closure threshold", top_k: 3 },
    750,
    "3 passages · if the difference exceeds 12 cm, ask the duty lead before updating access",
    830,
  ),
  call(
    "c05",
    "files",
    250 * S,
    "done",
    { path: "field-notices/radio-handbook.md" },
    180,
    "Radio gateway accepts up to 160 characters and only dispatches approved drafts",
    240,
  ),
  call(
    "c04",
    "slack",
    22 * M,
    "rejected",
    { channel: "#crew-updates", text: "Outer Buoy T-09 has stopped reporting." },
    undefined,
    undefined,
    undefined,
    "tideglass_t09_relay",
  ),
  call(
    "c03",
    "archive",
    48 * M,
    "done",
    { station_id: "T-09", window: "04:00–05:00 UTC" },
    648,
    "3 missing intervals recovered. Archive clock trails the relay by 4 minutes.",
    615,
    "tideglass_t09_relay",
  ),
  call(
    "c02",
    "archive",
    53 * M,
    "failed",
    { station_id: "T-09", window: "04:00–05:00 UTC" },
    510,
    undefined,
    125,
    "tideglass_t09_relay",
    "429 · the relay is completing another archive request",
  ),
  call(
    "c01",
    "web",
    20 * H + 2 * M,
    "done",
    { query: "harbor observatory tide bulletin" },
    1_522,
    "2 verified regional observers · no change to the 08:00 bulletin",
    655,
    "tideglass_yesterday",
  ),
];

type Plan = { ms: number; output?: string; tokens: number; error?: string };
const samplePlans: Record<string, Plan> = {
  c12: {
    ms: 4_200,
    output: "Both approved weather sources agree on the wind increase at 11:00 UTC.",
    tokens: 1_020,
  },
  c11: { ms: 620, output: "Queued to #field-desk for the morning shift", tokens: 40 },
};
const sampleNext: { tool: string; input: AtcCall["input"]; plan: Plan }[] = [
  {
    tool: "files",
    input: { path: "maps/approach-inland-ramp.geojson" },
    plan: {
      ms: 700,
      output: "Access path avoids barrier P4-03 and remains step-free",
      tokens: 490,
    },
  },
  {
    tool: "notion",
    input: { query: "verify station access routes", top_k: 2 },
    plan: { ms: 1_380, output: "The inland gate hours match the requested window.", tokens: 760 },
  },
  {
    tool: "archive",
    input: { station_id: "P4", window: "06:30–07:00 UTC" },
    plan: { ms: 840, tokens: 70, error: "429 · archive request quota reached. Retry later." },
  },
  {
    tool: "archive",
    input: { station_id: "P4", window: "06:30–07:00 UTC" },
    plan: { ms: 1_340, output: "Latest paired measurements still differ by 19 cm.", tokens: 400 },
  },
  {
    tool: "linear",
    input: { title: "Add spare gauge check to TG-617", team: "Field Ops", priority: "High" },
    plan: { ms: 1_300, output: "TG-617 subtask assigned to Field Ops", tokens: 220 },
  },
  {
    tool: "slack",
    input: {
      channel: "#field-desk",
      text: "Inspection planned for 13:00 UTC. Crews can use the inland gate.",
    },
    plan: { ms: 580, output: "Queued to #field-desk", tokens: 40 },
  },
];

const NEXT_EVERY = 5_000;

const CARD_W = 240;

const CARD_H = 110;

const TAG_H = 26;

const SIDE_GAP = 112;
const ROW_GAP = 20;
const ROW = CARD_H + TAG_H + ROW_GAP;

type Pos = { x: number; y: number };
type Link = { id: string; to: string; d: string; dot: [number, number] };

const AGENT = "@agent";

const GHOST = "@ghost";

const layout = (ids: string[]) => {
  const pos = new Map<string, Pos>();
  const links: Link[] = [];
  const left = ids.length > 1 ? ids.slice(0, Math.ceil(ids.length / 2)) : [];
  const right = ids.length > 1 ? ids.slice(left.length) : ids;
  const colH = (n: number) => (n ? (n - 1) * ROW + CARD_H : 0);
  const h = Math.max(CARD_H, colH(left.length), colH(right.length));
  const ax = left.length ? CARD_W + SIDE_GAP : 0;
  const ay = Math.round((h - CARD_H) / 2);
  pos.set(AGENT, { x: ax, y: ay });
  const mid = ay + CARD_H / 2;
  const place = (col: string[], x: number, side: -1 | 1) => {
    const top = Math.round((h - colH(col.length)) / 2);
    col.forEach((id, i) => {
      const y = top + i * ROW;
      pos.set(id, { x, y });
      const x1 = side > 0 ? ax + CARD_W : ax;
      const x2 = side > 0 ? x : x + CARD_W;
      const y2 = y + CARD_H / 2;
      const bend = Math.abs(x2 - x1) * 0.5;
      links.push({
        id: `${AGENT}>${id}`,
        to: id,
        d: `M${x1} ${mid}C${x1 + side * bend} ${mid} ${x2 - side * bend} ${y2} ${x2} ${y2}`,
        dot: [x1, mid],
      });
    });
  };
  place(left, 0, -1);
  place(right, ax + CARD_W + SIDE_GAP, 1);
  const w = right.length ? ax + 2 * CARD_W + SIDE_GAP : ax + CARD_W;
  return { pos, links, w, h };
};

const number0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const hms = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const hm = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const day = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});
const startOfDay = (t: number) => new Date(new Date(t).setHours(0, 0, 0, 0)).getTime();

const when = (at: number, now: number) =>
  !Number.isFinite(at)
    ? "–"
    : at >= startOfDay(now)
      ? hms.format(at)
      : `${day.format(at)} · ${hm.format(at)}`;

const ago = (at: number, now: number) => {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86_400)}d ago`;
};

const argLine = (input: AtcCall["input"]) =>
  Object.entries(input ?? {})
    .map(
      ([k, v]) =>
        `${k}=${typeof v === "string" ? JSON.stringify(v.replace(/\s+/g, " ")) : String(v)}`,
    )
    .join("  ");
const firstGrapheme = (s: string) => Array.from(s.trim())[0]?.toUpperCase() ?? "";

const lengthOf = (c: AtcCall, now: number) =>
  c.ms !== undefined ? c.ms : c.status === "running" ? Math.max(0, now - c.at) : undefined;

const lasted = (c: AtcCall, now: number) => {
  const len = lengthOf(c, now);
  return len === undefined
    ? "–"
    : c.ms === undefined
      ? took(Math.floor(len / 1000) * 1000).replace(/^0ms$/, "0s")
      : took(len);
};

export type AtcRange = "today" | "7d" | "30d";
const RANGES: { id: AtcRange; label: string; short: string }[] = [
  { id: "today", label: "Today", short: "today" },
  { id: "7d", label: "Last 7 days", short: "in the last 7 days" },
  { id: "30d", label: "Last 30 days", short: "in the last 30 days" },
];
const cutoff = (range: AtcRange, now: number) =>
  range === "today" ? startOfDay(now) : now - (range === "7d" ? 7 : 30) * 24 * H;

type Stats = {
  calls: number;
  failed: number;
  avg?: number;
  tokens: number;
  last?: AtcCall;
  running: boolean;
  waiting: boolean;
};
const statsOf = (list: AtcCall[]): Stats => {
  const timed = list.filter(
    (c) => c.ms !== undefined && (c.status === "done" || c.status === "failed"),
  );
  const last = list.reduce<AtcCall | undefined>((a, c) => (!a || c.at > a.at ? c : a), undefined);
  return {
    calls: list.length,
    failed: list.filter((c) => c.status === "failed").length,
    avg: timed.length ? timed.reduce((n, c) => n + (c.ms ?? 0), 0) / timed.length : undefined,
    tokens: list.reduce((n, c) => n + (c.tokens ?? 0), 0),
    last,
    running: list.some((c) => c.status === "running"),
    waiting: list.some((c) => c.status === "waiting"),
  };
};
const plural = (n: number, one: string, many = `${one}s`) =>
  `${number0.format(n)} ${n === 1 ? one : many}`;

const ToolGlyph = ({ tool, size }: { tool: AtcTool; size: number }) =>
  tool.logo ? (
    <span
      className={"ui-atc-logo inline-grid flex-none place-items-center"}
      style={{ width: size, height: size }}
    >
      {tool.logo}
    </span>
  ) : tool.icon ? (
    <Icon icon={tool.icon} size={size} />
  ) : (
    <Icon icon={ToolsIcon} size={size} />
  );

type ToolState = "running" | "waiting" | "failed" | "idle" | "off";
type AgentState = "running" | "waiting" | "idle" | "paused";
const TOOL_STATE: Record<ToolState, string> = {
  running: "Calling",
  waiting: "Needs you",
  failed: "Failed",
  idle: "Ready",
  off: "Paused",
};
const AGENT_STATE: Record<AgentState, string> = {
  running: "Working",
  waiting: "Needs you",
  idle: "Idle",
  paused: "Paused",
};
const CALL_STATE: Record<AtcCallStatus, string> = {
  running: "Running",
  waiting: "Needs you",
  done: "Done",
  failed: "Failed",
  rejected: "Rejected",
};
const MODE: Record<AtcMode, string> = {
  auto: "Allowed",
  ask: "Ask first",
  off: "Paused",
};
const modeOf = (t: AtcTool): AtcMode => t.mode ?? "auto";

const toolState = (t: AtcTool, s: Stats): ToolState =>
  modeOf(t) === "off"
    ? "off"
    : s.waiting
      ? "waiting"
      : s.running
        ? "running"
        : s.last?.status === "failed"
          ? "failed"
          : "idle";

const Spin = () => <Spinner className={"ui-atc-spin w-3.5 h-3.5"} />;

const Glyph = ({ status }: { status: string }) => {
  if (status === "running") return <Spin />;
  if (status === "done") return <Icon icon={Tick02Icon} size={11} stroke={2.4} />;
  if (status === "failed") return <Icon icon={Alert02Icon} size={11} stroke={2.2} />;
  if (status === "waiting") return <Icon icon={Clock01Icon} size={11} stroke={2.2} />;
  if (status === "off" || status === "rejected" || status === "paused")
    return (
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="6" y="6" width="12" height="12" rx="2.5" stroke="currentColor" strokeWidth="2.4" />
      </svg>
    );
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle
        cx="12"
        cy="12"
        r="8"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeDasharray="3 3.3"
      />
    </svg>
  );
};

const Chip = ({ status, label }: { status: string; label: string }) => (
  <span
    className={
      "ui-atc-chip inline-flex flex-none items-center gap-1 h-5 text-[11px] font-medium leading-4 whitespace-nowrap"
    }
    data-status={status}
  >
    <Glyph status={status} />
    <span className="ui-atc-chip__label">{label}</span>
  </span>
);

function AgentMark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      className={"ui-atc-agent-mark grid flex-none gap-[1.5px] w-4 h-4"}
      data-busy={busy || undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}

function ModelMark({ maker, name }: { maker?: AtcMaker; name: string }) {
  const gid = "ui-atc-g" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  if (maker === "anthropic")
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <g stroke="#D97757" strokeWidth="1.9" strokeLinecap="round">
          {Array.from({ length: 8 }, (_, i) => {
            const t = (i * Math.PI) / 4 + 0.2;
            const l = i % 2 ? 5.6 : 6.6;
            return (
              <path
                key={i}
                d={`M${8 + Math.cos(t) * 1.6} ${8 + Math.sin(t) * 1.6}L${8 + Math.cos(t) * l} ${8 + Math.sin(t) * l}`}
              />
            );
          })}
        </g>
      </svg>
    );
  if (maker === "openai")
    return (
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={"ui-atc-mark-ink"}>
        {[0, 60, 120, 180, 240, 300].map((r) => (
          <rect
            key={r}
            x="6.1"
            y="1.7"
            width="3.8"
            height="7.2"
            rx="1.9"
            stroke="currentColor"
            strokeWidth="1.15"
            transform={`rotate(${r} 8 8)`}
          />
        ))}
      </svg>
    );
  if (maker === "google")
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="24" x2="24" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1C7DFF" />
            <stop offset="0.52" stopColor="#1C69FF" />
            <stop offset="1" stopColor="#B04DFF" />
          </linearGradient>
        </defs>
        <path
          fill={`url(#${gid})`}
          d="M12 0q0 2.49.96 4.68.93 2.19 2.55 3.81a12.3 12.3 0 0 0 3.81 2.58Q21.51 12 24 12q-2.49 0-4.68.96-2.19.93-3.81 2.55t-2.55 3.81Q12 21.51 12 24q0-2.49-.93-4.68a12.3 12.3 0 0 0-2.58-3.81 12.3 12.3 0 0 0-3.81-2.55Q2.49 12 0 12q2.49 0 4.68-.93a12.3 12.3 0 0 0 3.81-2.58 12.3 12.3 0 0 0 2.58-3.81Q12 2.49 12 0"
        />
      </svg>
    );
  return (
    <span className={"ui-atc-mark-text text-[10px] font-medium"}>{firstGrapheme(name) || "A"}</span>
  );
}

export type AtcTab = "Tool calls" | "Failed";

export type ToolCallExplorerScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;

  agent?: AtcAgent;

  tools?: AtcTool[];

  calls?: AtcCall[];

  now?: number;

  live?: boolean;

  defaultRange?: AtcRange;

  onSelect?: (selection: AtcSelection) => void;

  onResolve?: (call: AtcCall, answer: "approve" | "reject") => void;

  onModeChange?: (tool: AtcTool, mode: AtcMode) => void;

  catalog?: AtcTool[];

  onConnect?: (tool: AtcTool) => void;

  onDisconnect?: (tool: AtcTool) => void;
  onAddTool?: () => void;

  onPause?: (paused: boolean) => void;

  loading?: boolean;

  empty?: boolean;

  layout?: "canvas" | "compact" | "org";
};

type Gesture =
  | {
      type: "pan";
      sx: number;
      sy: number;
      view: View;
      moved: boolean;
      card?: string;
    }
  | { type: "pinch"; d: number; mx: number; my: number; view: View };

export function ToolCallExplorerScreen({
  workspace = "Tideglass Observatory",
  agent = sampleAgent,
  tools: toolList = sampleTools,
  calls: callList = sampleCalls,
  now: start = sampleNow,
  live = true,
  defaultRange = "today",
  onSelect,
  onResolve,
  onModeChange,
  onDisconnect,
  onConnect,
  catalog = sampleCatalog,
  onAddTool,
  onPause,
  loading = false,
  empty: emptyProp = false,
  layout: mode = "org",
  ...props
}: ToolCallExplorerScreenProps) {
  const compact = mode !== "canvas";

  const empty = emptyProp && !loading;
  const [tools, setTools] = useState(() => (empty ? [] : toolList));
  const [calls, setCalls] = useState(() => (empty ? [] : callList));
  const [now, setNow] = useState(start);
  const [paused, setPaused] = useState(!live);
  const [range, setRange] = useState<AtcRange>(defaultRange);
  const [view, setView] = useState<View>({ x: 80, y: 80, k: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [size, setSize] = useState({ w: 0, h: 0, root: 0 });
  const [narrow, setNarrow] = useState(false);
  const [panning, setPanning] = useState(false);
  const [follow, setFollow] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
  const [sel, setSel] = useState<AtcSelection>(null);
  const [runH, setRunH] = useState(320);
  const [folded, setFolded] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [tab, setTab] = useState<AtcTab>("Tool calls");
  const [toast, showToast] = useToast();

  const root = useRef<HTMLDivElement>(null);
  const vp = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const engaged = useRef(false);
  const fitted = useRef("");
  const narrowNow = useRef(false);
  const focusPanel = useRef(false);

  const origin = useRef<HTMLElement | null>(null);

  const plans = useRef(
    new Map<string, Plan>(callList === sampleCalls ? Object.entries(samplePlans) : []),
  );
  const nextAt = useRef(start + NEXT_EVERY);
  const nextIndex = useRef(0);
  const seq = useRef(0);
  const callsRef = useRef(calls);
  callsRef.current = calls;
  const toolsRef = useRef(tools);
  toolsRef.current = tools;

  const reset = () => {
    setTools(empty ? [] : toolList);
    setCalls(empty ? [] : callList);
    setNow(start);
    nextAt.current = start + NEXT_EVERY;
    setSel(null);
    setFocused(null);
  };
  const [wasEmpty, setWasEmpty] = useState(empty);
  if (wasEmpty !== empty) {
    setWasEmpty(empty);
    reset();
  }
  const wasLoading = useRef(loading);
  useEffect(() => {
    if (wasLoading.current && !loading) reset();
    wasLoading.current = loading;
  });

  useEffect(() => {
    if (paused || loading || !live) return;
    const t = window.setInterval(() => setNow((n) => n + 1000), 1000);
    return () => window.clearInterval(t);
  }, [paused, loading, live]);

  useEffect(() => {
    if (paused || loading || empty) return;
    const list = callsRef.current;
    let changed = false;
    let next = list.map((c) => {
      const p = plans.current.get(c.id);
      if (c.status !== "running" || !p || now < c.at + p.ms) return c;
      changed = true;
      plans.current.delete(c.id);
      return {
        ...c,
        status: p.error ? ("failed" as const) : ("done" as const),
        ms: p.ms,
        output: p.output,
        error: p.error,
        tokens: p.tokens,
      };
    });
    if (
      callList === sampleCalls &&
      now >= nextAt.current &&
      !next.some((c) => c.status === "running")
    ) {
      nextAt.current = now + NEXT_EVERY;
      const s = sampleNext[nextIndex.current % sampleNext.length];
      nextIndex.current += 1;
      const tool = toolsRef.current.find((t) => t.id === s.tool);
      if (tool && modeOf(tool) !== "off") {
        const id = `live-${++seq.current}`;
        plans.current.set(id, s.plan);
        next = [
          {
            id,
            tool: s.tool,
            at: now,
            status: modeOf(tool) === "ask" ? "waiting" : "running",
            input: s.input,
            run: RUN,
          } as AtcCall,
          ...next,
        ].slice(0, 400);
        changed = true;
      }
    }
    if (changed) setCalls(next);
  }, [now]);

  const shapeTools = loading && !tools.length ? sampleTools : tools;
  const ids = useMemo(() => (empty ? [GHOST] : shapeTools.map((t) => t.id)), [empty, shapeTools]);
  const { pos, links, w: mapW, h: mapH } = useMemo(() => layout(ids), [ids]);
  const toolById = useMemo(() => new Map(tools.map((t) => [t.id, t])), [tools]);
  const inRange = useMemo(() => {
    const from = cutoff(range, now);
    return calls.filter((c) => c.at >= from || c.status === "running" || c.status === "waiting");
  }, [calls, range, now]);
  const statsBy = useMemo(() => {
    const m = new Map<string, Stats>();
    for (const t of tools) m.set(t.id, statsOf(inRange.filter((c) => c.tool === t.id)));
    return m;
  }, [tools, inRange]);
  const all = useMemo(() => statsOf(inRange), [inRange]);
  const agentState: AgentState = paused
    ? "paused"
    : all.waiting
      ? "waiting"
      : all.running
        ? "running"
        : "idle";
  const order = [AGENT, ...(empty ? [] : tools.map((t) => t.id))];

  useLayoutEffect(() => {
    const el = root.current;
    const canvas = vp.current;
    if (!el) return;
    const measure = () => {
      const isNarrow = el.offsetWidth < 640;
      if (isNarrow !== narrowNow.current) {
        narrowNow.current = isNarrow;
        setNarrow(isNarrow);
        if (isNarrow) setRunH((h) => Math.min(h, 240));
      }
      setSize({
        w: canvas?.offsetWidth ?? 0,
        h: canvas?.offsetHeight ?? 0,
        root: el.offsetHeight,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (canvas) ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  const scaleOf = () => {
    const el = vp.current;
    return el ? el.getBoundingClientRect().width / el.offsetWidth || 1 : 1;
  };
  const local = (cx: number, cy: number) => {
    const r = vp.current?.getBoundingClientRect();
    const s = scaleOf();
    return r ? { x: (cx - r.left) / s, y: (cy - r.top) / s } : { x: 0, y: 0 };
  };
  const focusCard = (id: string) =>
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`)
        ?.focus({ preventScroll: true }),
    );

  const PANEL_W = 388;

  const fit = (first = false, withPanel = !!sel) => {
    const w = vp.current?.offsetWidth ?? size.w;
    const h = vp.current?.offsetHeight ?? size.h;
    if (!w || !h || !mapW) return;
    const left = 16;
    const right = !narrow && withPanel ? PANEL_W + 20 : 16;
    const top = 64;
    const bottom = 64;
    const aw = Math.max(80, w - left - right - 32);
    const ah = Math.max(80, h - top - bottom);
    const bw = mapW;
    const bh = mapH + TAG_H;
    const k = clamp(Math.min(aw / bw, ah / bh), first ? (narrow ? 0.45 : 0.6) : 0.25, 1);
    const wide = bw * k > aw;
    const tall = bh * k > ah;

    const a = pos.get(AGENT) ?? { x: 0, y: 0 };
    setView({
      x: wide ? left + 16 + aw / 2 - (a.x + CARD_W / 2) * k : left + 16 + (aw - bw * k) / 2,
      y: tall ? top + ah / 2 - (a.y + CARD_H / 2) * k : top + (ah - bh * k) / 2 + TAG_H * k,
      k,
    });
  };
  useLayoutEffect(() => {
    if (!size.w || !mapW) return;

    const key = `${mapW}x${mapH}`;
    if (fitted.current === key) return;
    fitted.current = key;
    fit(true);
  });

  const zoomAt = (p: { x: number; y: number }, factor: number) =>
    setView((v) => {
      const k = clamp(v.k * factor, 0.25, 2);
      return {
        k,
        x: p.x - (p.x - v.x) * (k / v.k),
        y: p.y - (p.y - v.y) * (k / v.k),
      };
    });
  const zoomBy = (factor: number) => zoomAt({ x: size.w / 2, y: size.h / 2 }, factor);

  useCanvasWheel(vp, engaged, zoomAt, setView);

  const reveal = (id: string, withPanel = !!sel, glide = false) => {
    if (compact) return;
    const p = pos.get(id);
    if (!p) return;
    const v = viewRef.current;
    const sx = p.x * v.k + v.x;
    const sy = (p.y - TAG_H) * v.k + v.y;
    const right = size.w - (!narrow && withPanel ? PANEL_W + 28 : 20);
    let x = v.x;
    let y = v.y;
    if (sx < 20) x += 20 - sx;
    else if (sx + CARD_W * v.k > right) x -= sx + CARD_W * v.k - right;
    if (sy < 60) y += 60 - sy;
    else if (sy + (CARD_H + TAG_H) * v.k > size.h - 64)
      y -= sy + (CARD_H + TAG_H) * v.k - (size.h - 64);
    if (x === v.x && y === v.y) return;
    if (glide) {
      setFollow(true);
      window.setTimeout(() => setFollow(false), 650);
    }
    setView({ ...v, x, y });
  };

  const open = (next: Exclude<AtcSelection, null>, withFocus = false) => {
    const from = getActiveElement();
    if (from instanceof HTMLElement && from !== document.body && !panelRef.current?.contains(from))
      origin.current = from;
    setSel(next);
    const card =
      next.kind === "agent"
        ? AGENT
        : next.kind === "tool"
          ? next.id
          : calls.find((c) => c.id === next.id)?.tool;
    if (card) setFocused(card);

    focusPanel.current = withFocus || narrow;
    onSelect?.(next);
    if (card) reveal(card, true, true);
  };

  const openCard = (id: string, withFocus = false) => {
    if (id === GHOST) return addTool();
    const next: Exclude<AtcSelection, null> =
      id === AGENT ? { kind: "agent", id: agent.id } : { kind: "tool", id };
    if (sel && sel.kind === next.kind && sel.id === next.id) return close();
    open(next, withFocus);
  };
  const close = () => {
    const was = sel;
    const inside = !!panelRef.current?.contains(getActiveElement());
    const back = origin.current;
    origin.current = null;
    setSel(null);
    onSelect?.(null);
    if (!was || !(inside || narrow)) return;
    if (back?.isConnected) requestAnimationFrame(() => back.focus({ preventScroll: true }));
    else focusCard(focused ?? AGENT);
  };
  useEffect(() => {
    if (sel && focusPanel.current) panelRef.current?.focus({ preventScroll: true });
    focusPanel.current = false;
  }, [sel]);

  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        document.querySelector(".ui-as-cmd, .ui-as-popover")
      )
        return;
      if (picking) {
        e.preventDefault();
        closePicker();
        return;
      }
      if (sel) {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });

  const [picking, setPicking] = useState(false);
  const pickerFrom = useRef<HTMLElement | null>(null);
  const addTool = () => {
    onAddTool?.();
    const active = getActiveElement();
    pickerFrom.current = active instanceof HTMLElement ? active : null;
    setPicking(true);
  };
  const closePicker = () => {
    setPicking(false);
    const back = pickerFrom.current;
    if (back?.isConnected) requestAnimationFrame(() => back.focus({ preventScroll: true }));
  };
  const connect = (t: AtcTool) => {
    onConnect?.(t);
    setGone((list) => list.filter((x) => x.id !== t.id));
    setTools((list) =>
      list.some((x) => x.id === t.id)
        ? list
        : [...list, { ...t, mode: t.mode === "off" ? "auto" : t.mode }],
    );
    showToast(`${t.name} connected – ${agent.name} can use it now`);
  };
  const togglePause = () => {
    onPause?.(!paused);
    setPaused((p) => !p);
    showToast(
      paused ? `${agent.name} works again` : `${agent.name} paused – it finishes the call it's on`,
    );
  };
  const resolve = (c: AtcCall, answer: "approve" | "reject") => {
    onResolve?.(c, answer);
    if (answer === "approve" && !plans.current.has(c.id))
      plans.current.set(c.id, { ms: 900, output: "Done", tokens: 40 });
    setCalls((list) =>
      list.map((x) =>
        x.id !== c.id
          ? x
          : answer === "approve"
            ? { ...x, status: "running", at: now }
            : { ...x, status: "rejected" },
      ),
    );
    showToast(
      answer === "approve"
        ? `${toolById.get(c.tool)?.name ?? "The call"} runs`
        : "Call rejected – the agent hears why",
    );
  };

  const retry = (c: AtcCall) => {
    const id = `retry-${++seq.current}`;
    plans.current.set(id, {
      ms: 1_400,
      output: "Went through on the retry",
      tokens: c.tokens || 120,
    });
    setCalls((list) => [
      {
        ...c,
        id,
        at: now,
        status: "running" as const,
        ms: undefined,
        output: undefined,
        error: undefined,
        tokens: undefined,
      },
      ...list,
    ]);
    showToast(`${toolById.get(c.tool)?.name ?? "The call"} runs again`);
  };

  const showAll = () => {
    setFolded(false);
    setTab("Tool calls");
    requestAnimationFrame(() =>
      root.current?.querySelector<HTMLElement>('.ui-atc-table tbody tr[tabindex="0"]')?.focus(),
    );
  };

  const [gone, setGone] = useState<AtcTool[]>([]);
  const disconnect = (t: AtcTool) => {
    onDisconnect?.(t);
    setGone((list) => [...list.filter((x) => x.id !== t.id), t]);
    setTools((list) => list.filter((x) => x.id !== t.id));
    if (sel?.kind === "tool" && sel.id === t.id) {
      setSel(null);
      onSelect?.(null);
    }
    showToast(`${t.name} disconnected – its calls stay in the table`);
  };
  const setMode = (t: AtcTool, mode: AtcMode) => {
    onModeChange?.(t, mode);
    setTools((list) => list.map((x) => (x.id === t.id ? { ...x, mode } : x)));
    showToast(
      mode === "off"
        ? `${agent.name} can't use ${t.name} for now`
        : mode === "ask"
          ? `${t.name} waits for your OK on each call`
          : `${agent.name} may use ${t.name} again`,
    );
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    engaged.current = true;
    const target = e.target as HTMLElement;
    if (target.closest("button, input, textarea")) return;
    const p = local(e.clientX, e.clientY);
    pointers.current.set(e.pointerId, p);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = {
        type: "pinch",
        d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2,
        view: viewRef.current,
      };
      return;
    }
    if (e.button !== 0 && e.button !== 1) return;

    const card = target.closest<HTMLElement>("[data-node]")?.dataset.node;
    gesture.current = {
      type: "pan",
      sx: e.clientX,
      sy: e.clientY,
      view: viewRef.current,
      moved: false,
      card,
    };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (pointers.current.has(e.pointerId))
      pointers.current.set(e.pointerId, local(e.clientX, e.clientY));
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pinch") {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const k = clamp((g.view.k * Math.hypot(a.x - b.x, a.y - b.y)) / g.d, 0.25, 2);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      setView({
        k,
        x: mx - (g.mx - g.view.x) * (k / g.view.k),
        y: my - (g.my - g.view.y) * (k / g.view.k),
      });
      return;
    }
    const s = scaleOf();
    const dx = (e.clientX - g.sx) / s;
    const dy = (e.clientY - g.sy) / s;
    if (!g.moved && Math.hypot(dx, dy) < 4) return;
    g.moved = true;
    setPanning(true);
    setView({ ...g.view, x: g.view.x + dx, y: g.view.y + dy });
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    gesture.current = null;
    setPanning(false);
    if (g?.type === "pinch") {
      const rest = [...pointers.current.entries()][0];
      if (rest) pointers.current.delete(rest[0]);
      return;
    }
    if (!g || g.moved || e.type === "pointercancel") return;
    if (g.card) openCard(g.card);
    else if (sel) close();
  };

  const cards = empty ? [AGENT, GHOST] : order;
  const tabCard = focused && cards.includes(focused) ? focused : AGENT;

  const nearest = (id: string, key: string, map: Map<string, Pos> = pos) => {
    if (key === "Home") return cards[0];
    if (key === "End") return cards[cards.length - 1];
    const p = map.get(id);
    if (!p) return;
    const dir = {
      ArrowDown: [0, 1],
      ArrowUp: [0, -1],
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
    }[key];
    if (!dir) return;
    let best: { id: string; score: number } | null = null;
    for (const [other, q] of map) {
      if (other === id) continue;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const along = dx * dir[0] + dy * dir[1];
      const across = Math.abs(dx * dir[1] + dy * dir[0]);
      if (along <= 4) continue;
      const score = along + across * 2.2;
      if (!best || score < best.score) best = { id: other, score };
    }
    return best?.id;
  };

  const domPos = () => {
    const m = new Map<string, Pos>();
    root.current?.querySelectorAll<HTMLElement>(".ui-atc-compact [data-node]").forEach((n) => {
      const r = n.getBoundingClientRect();
      m.set(n.dataset.node!, { x: r.left, y: r.top });
    });
    return m;
  };
  const onCardKey = (e: KeyboardEvent<HTMLElement>, id: string) => {
    if (e.target !== e.currentTarget || e.altKey) return;
    const k = e.key;
    if (k === "Enter" || k === " ") {
      e.preventDefault();
      openCard(id, true);
    } else if (k.startsWith("Arrow") || k === "Home" || k === "End") {
      e.preventDefault();
      const next = nearest(id, k, compact ? domPos() : pos);
      if (next) {
        setFocused(next);
        focusCard(next);
        if (sel && sel.kind !== "call" && next !== GHOST) openCard(next);
      }
    }
  };
  const shortcuts = (e: KeyboardEvent<HTMLElement>) => {
    if (typing(e.target) || e.metaKey || e.ctrlKey) return;
    if (!vp.current?.contains(e.target as Node)) return;
    const k = e.key;

    const pan = {
      ArrowLeft: [1, 0],
      ArrowRight: [-1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    }[k];
    if (e.altKey) {
      if (!pan) return;
      e.preventDefault();
      const d = e.shiftKey ? 240 : 80;
      setView((v) => ({ ...v, x: v.x + pan[0] * d, y: v.y + pan[1] * d }));
      return;
    }
    if (k === "+" || k === "=") zoomBy(1.2);
    else if (k === "-") zoomBy(1 / 1.2);
    else if (k === "!" || (k === "1" && e.shiftKey)) fit();
    else return;
    e.preventDefault();
  };

  const locate = () => {
    if (loading) return;
    const busy = tools.filter((t) => {
      const s = statsBy.get(t.id);
      return s?.running || s?.waiting;
    });
    if (!busy.length) return showToast("No tool is being called");
    const at = busy.findIndex((t) => t.id === focused);
    const next = busy[(at + 1) % busy.length];
    setFocused(next.id);
    reveal(next.id, !!sel, true);
    focusCard(next.id);
  };

  const openTool = sel?.kind === "tool" ? toolById.get(sel.id) : undefined;
  const openCall = sel?.kind === "call" ? calls.find((c) => c.id === sel.id) : undefined;

  const everyTool = new Map([...gone.map((t) => [t.id, t] as const), ...toolById]);
  const keptTool = openTool?.id ?? openCall?.tool;
  const kept = keptTool ? new Set([AGENT, keptTool]) : null;
  const sheet = narrow && !!sel;

  const runMax = compact
    ? Math.max(180, Math.round(size.root / 2))
    : Math.max(180, size.root - 220);
  const runSpace = folded ? 44 : size.root ? Math.min(runH, runMax) : runH;
  const rangeLabel = RANGES.find((r) => r.id === range)!;

  const rows = useMemo(
    () =>
      inRange
        .filter(
          (c) =>
            (tab === "Failed" ? c.status === "failed" : true) &&
            (!openTool || c.tool === openTool.id),
        )
        .sort((a, b) => b.at - a.at),
    [inRange, tab, openTool],
  );

  return (
    <WorkspaceShellScreen
      active="Agents"
      nav={nav}
      groups={groups}
      workspace={workspace}
      workspaceMeta="Team · 12 members"
      sideCards={false}
      {...props}
    >
      <div
        ref={root}
        className={"ui-atc relative flex flex-col h-full min-h-0 overflow-hidden"}
        data-narrow={narrow || undefined}
        data-resizing={resizing || undefined}
        data-paused={paused || undefined}
        data-layout={mode}
        data-open={(compact && sel && !narrow) || undefined}
        style={{ "--run-h": `${runSpace}px` } as CSSProperties}
        onKeyDown={shortcuts}
      >
        <div
          className={"ui-atc__area relative flex-1 min-h-0 overflow-hidden"}
          data-panel={(sel && !narrow) || undefined}
        >
          <div
            className={
              "ui-atc-top absolute top-2.5 left-2.5 right-2.5 z-8 flex items-center justify-between gap-2 pointer-events-none"
            }
          >
            <PathBar
              agent={agent.name}
              range={range}
              live={!paused && !loading && !empty}
              onRange={setRange}
              onPick={showToast}
            />
            <div
              className={"ui-atc-controls flex gap-2 min-w-0"}
              role="group"
              aria-label="Agent controls"
            >
              <button
                type="button"
                className={
                  "ui-atc-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease]"
                }
                aria-label="Connect tool"
                title="Connect tool"
                onClick={addTool}
              >
                <Icon icon={PlusSignIcon} size={14} />
                <span>Connect tool</span>
              </button>
              {paused ? (
                <button
                  type="button"
                  className={
                    "ui-atc-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-atc-btn--start"
                  }
                  aria-label="Resume"
                  title="Resume"
                  onClick={togglePause}
                >
                  <Icon icon={PlayIcon} size={14} />
                  <span>Resume</span>
                </button>
              ) : (
                <button
                  type="button"
                  className={
                    "ui-atc-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease]"
                  }
                  aria-label="Pause agent"
                  title="Pause agent"
                  onClick={togglePause}
                >
                  <Icon icon={PauseIcon} size={14} />
                  <span>Pause agent</span>
                </button>
              )}
            </div>
          </div>

          {compact ? (
            <CompactMap
              variant={mode === "org" ? "org" : "sides"}
              agent={agent}
              agentState={agentState}
              tools={tools}
              loadingTools={loading ? shapeTools : null}
              statsBy={statsBy}
              all={all}
              rangeLabel={rangeLabel.short}
              empty={empty}
              paused={paused}
              narrow={narrow}
              agentOpen={sel?.kind === "agent"}
              keptTool={keptTool}
              tabCard={tabCard}
              onOpen={(id) => openCard(id)}
              onKey={onCardKey}
              onFocus={setFocused}
            />
          ) : (
            <>
              <div
                ref={vp}
                className={"ui-atc-vp absolute inset-0 overflow-hidden outline-none select-none"}
                tabIndex={-1}
                role="group"
                aria-label={`${agent.name} and its tools`}
                aria-roledescription="canvas"
                data-panning={panning || undefined}
                data-follow={follow || undefined}
                style={
                  {
                    backgroundSize: `${gridStep(view.k)}px ${gridStep(view.k)}px`,
                    backgroundPosition: `${view.x}px ${view.y}px`,
                  } as CSSProperties
                }
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onScroll={(e) => {
                  e.currentTarget.scrollLeft = 0;
                  e.currentTarget.scrollTop = 0;
                }}
              >
                <div
                  className={"ui-atc-world absolute top-0 left-0 w-0 h-0"}
                  style={{
                    transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
                  }}
                >
                  {loading ? (
                    <>
                      <LinkLayer
                        links={links}
                        state={() => "off"}
                        kept={null}
                        paused
                        part="lines"
                        still
                      />
                      <Loading label="Loading the agent's tools" className="ui-atc-cards">
                        {[AGENT, ...ids].map((id, i) => {
                          const p = pos.get(id);
                          return p ? <SkeletonCard key={id} x={p.x} y={p.y} seed={i} /> : null;
                        })}
                      </Loading>
                      <LinkLayer
                        links={links}
                        state={() => "off"}
                        kept={null}
                        paused
                        part="dots"
                        still
                      />
                    </>
                  ) : (
                    <>
                      <LinkLayer
                        links={links}
                        state={(id) =>
                          id === GHOST ? "off" : toolState(toolById.get(id)!, statsBy.get(id)!)
                        }
                        kept={kept}
                        paused={paused}
                        part="lines"
                      />
                      <div role="list" aria-label="Agent and tools" className="ui-atc-cards">
                        <AgentCard
                          agent={agent}
                          state={agentState}
                          tools={tools.length}
                          stats={all}
                          rangeLabel={rangeLabel.short}
                          {...pos.get(AGENT)!}
                          selected={sel?.kind === "agent"}
                          tabStop={tabCard === AGENT}
                          onKeyDown={(e) => onCardKey(e, AGENT)}
                          onFocus={(visible) => {
                            setFocused(AGENT);
                            if (visible) reveal(AGENT);
                          }}
                        />
                        {empty ? (
                          <GhostCard
                            {...pos.get(GHOST)!}
                            tabStop={tabCard === GHOST}
                            onKeyDown={(e) => onCardKey(e, GHOST)}
                            onFocus={() => setFocused(GHOST)}
                          />
                        ) : (
                          tools.map((t, i) => {
                            const p = pos.get(t.id);
                            const s = statsBy.get(t.id);
                            if (!p || !s) return null;
                            return (
                              <ToolCard
                                key={t.id}
                                tool={t}
                                stats={s}
                                state={toolState(t, s)}
                                x={p.x}
                                y={p.y}
                                index={i}
                                count={tools.length}
                                selected={keptTool === t.id}
                                faded={!!kept && !kept.has(t.id)}
                                tabStop={tabCard === t.id}
                                onKeyDown={(e) => onCardKey(e, t.id)}
                                onFocus={(visible) => {
                                  setFocused(t.id);
                                  if (visible) reveal(t.id);
                                }}
                              />
                            );
                          })
                        )}
                      </div>
                      <LinkLayer
                        links={links}
                        state={(id) =>
                          id === GHOST ? "off" : toolState(toolById.get(id)!, statsBy.get(id)!)
                        }
                        kept={kept}
                        paused={paused}
                        part="dots"
                      />
                    </>
                  )}
                </div>
              </div>

              <CanvasToolbar
                zoom={view.k}
                onLocate={locate}
                onFit={() => fit()}
                onZoom={zoomBy}
                onZoomReset={() => zoomAt({ x: size.w / 2, y: size.h / 2 }, 1 / view.k)}
              />
            </>
          )}
          {toast}
        </div>

        <CallsPanel
          height={runSpace}
          folded={folded}
          maxHeight={runMax}
          tab={tab}
          narrow={narrow}
          rows={rows}
          stats={all}
          failed={inRange.filter((c) => c.status === "failed").length}
          tools={everyTool}
          now={now}
          rangeText={rangeLabel.short}
          filter={openTool}
          openId={openCall?.id ?? null}
          loading={loading}
          empty={empty}
          onTab={(t) => {
            setTab(t);
            setFolded(false);
          }}
          onClearFilter={close}
          onFold={() => setFolded((f) => !f)}
          onResize={setRunH}
          onResizing={setResizing}
          onPick={(id) => open({ kind: "call", id })}
          onAddTool={addTool}
        />

        {sheet && (
          <div className={"ui-atc-scrim absolute inset-0 z-6"} aria-hidden="true" onClick={close} />
        )}
        {sel?.kind === "agent" && (
          <AgentPanel
            panelRef={panelRef}
            agent={agent}
            state={agentState}
            stats={all}
            tools={tools}
            statsBy={statsBy}
            rangeText={rangeLabel.short}
            sheet={narrow}
            onPick={(id) => open({ kind: "tool", id }, true)}
            onAddTool={addTool}
            onClose={close}
          />
        )}
        {openTool && (
          <ToolPanel
            key={openTool.id}
            panelRef={panelRef}
            tool={openTool}
            agentName={agent.name}
            stats={statsBy.get(openTool.id)!}
            state={toolState(openTool, statsBy.get(openTool.id)!)}
            calls={inRange
              .filter((c) => c.tool === openTool.id && c.status !== "waiting")
              .sort((a, b) => b.at - a.at)
              .slice(0, 5)}
            waiting={inRange.filter((c) => c.tool === openTool.id && c.status === "waiting")}
            now={now}
            rangeText={rangeLabel.short}
            sheet={narrow}
            onMode={(m) => setMode(openTool, m)}
            onPick={(id) => open({ kind: "call", id }, true)}
            onResolve={resolve}
            onRetry={retry}
            onShowAll={showAll}
            onDisconnect={() => disconnect(openTool)}
            onClose={close}
          />
        )}
        {picking &&
          root.current?.closest(".ui-as-app") &&
          createPortal(
            <ToolPicker
              agent={agent}
              tools={tools}
              catalog={[...tools, ...gone, ...catalog].filter(
                (t, i, all) => all.findIndex((x) => x.id === t.id) === i,
              )}
              onConnect={connect}
              onDisconnect={disconnect}
              onClose={closePicker}
            />,
            root.current.closest(".ui-as-app") as Element,
          )}
        {openCall && (
          <CallPanel
            key={openCall.id}
            panelRef={panelRef}
            call={openCall}
            tool={everyTool.get(openCall.tool)}
            now={now}
            sheet={narrow}
            onTool={(id) => open({ kind: "tool", id }, true)}
            onResolve={resolve}
            onCopy={(text) => {
              navigator.clipboard?.writeText(text).catch(() => {});
              showToast("Copied");
            }}
            onClose={close}
          />
        )}
      </div>
    </WorkspaceShellScreen>
  );
}

function PathBar({
  agent,
  range,
  live,
  onRange,
  onPick,
}: {
  agent: string;
  range: AtcRange;
  live: boolean;
  onRange: (r: AtcRange) => void;
  onPick: (text: string) => void;
}) {
  const crumb =
    (label: ReactNode, title: string, name: string, badge?: ReactNode) =>
    ({ open, toggle }: { open: boolean; toggle: () => void }) => (
      <button
        type="button"
        className={
          "ui-atc-crumb inline-flex items-center gap-1.5 min-w-0 max-w-[260px] h-7 text-[13px] font-medium"
        }
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={name}
        title={title}
        onClick={toggle}
      >
        {label}
        {badge}
        <Icon icon={ArrowDown01Icon} size={12} />
      </button>
    );
  const agentItems: MenuItem[] = [
    {
      label: agent,
      description: live ? "Working now" : "Paused",
      icon: UserMultiple02Icon,
      checked: true,
    },
    {
      label: "Research agent",
      description: "5 tools · idle",
      icon: UserMultiple02Icon,
      onSelect: () => onPick("Open Research agent here"),
    },
    {
      label: "Support agent",
      description: "7 tools · idle",
      icon: UserMultiple02Icon,
      onSelect: () => onPick("Open Support agent here"),
    },
    {
      label: "Agent settings",
      icon: Settings01Icon,
      divider: true,
      onSelect: () => onPick("Open the agent's settings here"),
    },
  ];
  const rangeItems: MenuItem[] = RANGES.map((r) => ({
    label: r.label,
    icon: Calendar03Icon,
    checked: r.id === range,
    onSelect: () => onRange(r.id),
  }));
  const label = RANGES.find((r) => r.id === range)!.label;
  return (
    <nav
      className={"ui-atc-path flex items-center gap-0 min-w-0 h-7"}
      aria-label="Agent and time range"
    >
      <Dropdown
        items={agentItems}
        trigger={crumb(
          <span
            className={"ui-atc-crumb__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"}
            dir="auto"
          >
            {agent}
          </span>,
          agent,
          `Agent ${agent}`,
          live ? <span className="ui-atc-env">Live</span> : undefined,
        )}
      />
      <i aria-hidden="true">/</i>
      <Dropdown
        items={rangeItems}
        trigger={crumb(
          <span
            className={"ui-atc-crumb__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"}
          >
            {label}
          </span>,
          label,
          `Time range ${label}`,
        )}
      />
    </nav>
  );
}

function AgentCard({
  agent: a,
  state,
  tools,
  stats,
  rangeLabel,
  x,
  y,
  selected,
  tabStop,
  onKeyDown,
  onFocus,
}: {
  agent: AtcAgent;
  state: AgentState;
  tools: number;
  stats: Stats;
  rangeLabel: string;
  x: number;
  y: number;
  selected?: boolean;
  tabStop?: boolean;
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void;
  onFocus?: (visible: boolean) => void;
}) {
  return (
    <div
      className={
        "ui-atc-card absolute flex flex-col gap-2 w-[240px] h-[110px] [padding:12px_12px_4px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_160ms_ease,_opacity_240ms_ease] ui-atc-card--agent"
      }
      data-node={AGENT}
      data-status={state}
      data-selected={selected || undefined}
      style={{ left: x, top: y }}
      tabIndex={tabStop ? 0 : -1}
      role="listitem"
      aria-label={`${a.name}, agent, ${AGENT_STATE[state]}, ${plural(tools, "tool")}, ${plural(stats.calls, "call")} ${rangeLabel}`}
      aria-keyshortcuts="Enter ArrowLeft ArrowRight ArrowUp ArrowDown Home End"
      onKeyDown={onKeyDown}
      onFocus={(e) =>
        e.target === e.currentTarget && onFocus?.(e.currentTarget.matches(":focus-visible"))
      }
    >
      <span
        className={
          "ui-atc-card__role absolute [bottom:calc(100%_+_6px)] left-0 max-w-full overflow-hidden text-ellipsis py-0.5 px-1.5 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--ui-shell-chip)] text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--ui-shell-muted)] whitespace-nowrap"
        }
        aria-hidden="true"
      >
        Agent
      </span>
      <span className={"ui-atc-card__head flex items-center gap-2 min-w-0 h-6"}>
        <span
          className={
            "ui-atc-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)]"
          }
          aria-hidden="true"
        >
          <AgentMark id={a.id} busy={state === "running"} />
        </span>
        <b title={a.name} dir="auto">
          {a.name}
        </b>
        <Chip status={state} label={AGENT_STATE[state]} />
      </span>
      <span
        className={
          "ui-atc-card__task flex-none overflow-hidden h-[18px] text-[12.5px] leading-[18px] whitespace-nowrap text-ellipsis [color:var(--ui-shell-text)]"
        }
        title={a.task}
        dir="auto"
      >
        {a.task}
      </span>
      <span className={"ui-atc-card__well flex flex-none items-center gap-2 min-w-0 h-9"}>
        <span
          className={
            "ui-atc-tool grid flex-none place-items-center w-5 h-5 rounded-[5px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)]"
          }
          aria-hidden="true"
        >
          <ModelMark maker={a.maker} name={a.model} />
        </span>
        <span
          className={
            "ui-atc-card__model flex-1 min-w-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis [color:var(--ui-shell-muted)]"
          }
          title={`Model: ${a.model}`}
        >
          {a.model}
        </span>
        <span
          className={
            "ui-atc-card__cost flex-none text-[12px] font-medium leading-4 whitespace-nowrap"
          }
        >
          <span className={"ui-atc-num tabular-nums"}>{plural(stats.calls, "call")}</span>
        </span>
      </span>
    </div>
  );
}

function ToolCard({
  tool: t,
  stats: s,
  state,
  x,
  y,
  index,
  count,
  selected,
  faded,
  tabStop,
  onKeyDown,
  onFocus,
}: {
  tool: AtcTool;
  stats: Stats;
  state: ToolState;
  x: number;
  y: number;
  index: number;
  count: number;
  selected?: boolean;
  faded?: boolean;
  tabStop?: boolean;
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void;
  onFocus?: (visible: boolean) => void;
}) {
  const mode = modeOf(t);
  return (
    <div
      className={
        "ui-atc-card absolute flex flex-col gap-2 w-[240px] h-[110px] [padding:12px_12px_4px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_160ms_ease,_opacity_240ms_ease]"
      }
      data-node={t.id}
      data-status={state}
      data-selected={selected || undefined}
      data-faded={faded || undefined}
      style={{ left: x, top: y }}
      tabIndex={tabStop ? 0 : -1}
      role="listitem"
      aria-setsize={count + 1}
      aria-posinset={index + 2}
      aria-label={`${t.name}, ${t.source}, ${TOOL_STATE[state]}, ${MODE[mode]}, ${plural(s.calls, "call")}${s.avg !== undefined ? `, ${took(s.avg)} on average` : ""}`}
      aria-keyshortcuts="Enter ArrowLeft ArrowRight ArrowUp ArrowDown Home End"
      onKeyDown={onKeyDown}
      onFocus={(e) =>
        e.target === e.currentTarget && onFocus?.(e.currentTarget.matches(":focus-visible"))
      }
    >
      <span
        className={
          "ui-atc-card__role absolute [bottom:calc(100%_+_6px)] left-0 max-w-full overflow-hidden text-ellipsis py-0.5 px-1.5 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--ui-shell-chip)] text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--ui-shell-muted)] whitespace-nowrap"
        }
        aria-hidden="true"
        title={t.source}
        dir="auto"
      >
        {t.source}
      </span>
      <span className={"ui-atc-card__head flex items-center gap-2 min-w-0 h-6"}>
        <span
          className={
            "ui-atc-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)]"
          }
          aria-hidden="true"
        >
          <ToolGlyph tool={t} size={14} />
        </span>
        <b title={t.name} dir="auto">
          {t.name}
        </b>
        <Chip status={state} label={TOOL_STATE[state]} />
      </span>
      <span
        className={
          "ui-atc-card__task flex-none overflow-hidden h-[18px] text-[12.5px] leading-[18px] whitespace-nowrap text-ellipsis [color:var(--ui-shell-text)]"
        }
        title={t.description}
        dir="auto"
      >
        {t.description}
      </span>
      <span className={"ui-atc-card__well flex flex-none items-center gap-2 min-w-0 h-9"}>
        <span
          className={
            "ui-atc-card__mode flex-none text-[11px] font-medium leading-[18px] whitespace-nowrap"
          }
          data-mode={mode}
        >
          {MODE[mode]}
        </span>
        <span
          className={
            "ui-atc-card__fn flex-1 min-w-0 overflow-hidden text-[11px] leading-4 whitespace-nowrap text-ellipsis"
          }
          title={t.fn}
        >
          {t.fn}
        </span>
        <span
          className={
            "ui-atc-card__cost flex-none text-[12px] font-medium leading-4 whitespace-nowrap"
          }
        >
          <span className={"ui-atc-num tabular-nums"}>
            {s.calls ? plural(s.calls, "call") : "No calls"}
          </span>
          {s.avg !== undefined && (
            <span className={"ui-atc-card__time font-normal"}> · {took(s.avg)}</span>
          )}
        </span>
      </span>
    </div>
  );
}

function GhostCard({
  x,
  y,
  tabStop,
  onKeyDown,
  onFocus,
}: {
  x: number;
  y: number;
  tabStop?: boolean;
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void;
  onFocus?: () => void;
}) {
  return (
    <div
      className={
        "ui-atc-ghost absolute grid gap-x-2.5 gap-y-0.5 w-[240px] h-[110px] cursor-pointer"
      }
      data-node={GHOST}
      style={{ left: x, top: y }}
      tabIndex={tabStop ? 0 : -1}
      role="listitem"
      aria-label="Connect a tool"
      onKeyDown={onKeyDown}
      onFocus={onFocus}
    >
      <span
        className={
          "ui-atc-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)]"
        }
        aria-hidden="true"
      >
        <Icon icon={Plug01Icon} size={14} />
      </span>
      <b>Connect a tool</b>
      <span>Search, a database, an API – whatever the agent should use.</span>
    </div>
  );
}

const roundPath = (input: [number, number][], r = 8) => {
  const pts = input.filter(
    (p, i) =>
      i === 0 || Math.abs(p[0] - input[i - 1][0]) > 0.5 || Math.abs(p[1] - input[i - 1][1]) > 0.5,
  );
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1];
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    const l1 = Math.hypot(x - px, y - py);
    const l2 = Math.hypot(nx - x, ny - y);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    d += `L${x - ((x - px) / l1) * rr} ${y - ((y - py) / l1) * rr}Q${x} ${y} ${x + ((nx - x) / l2) * rr} ${y + ((ny - y) / l2) * rr}`;
  }
  const last = pts[pts.length - 1];
  return `${d}L${last[0]} ${last[1]}`;
};

function CompactMap({
  variant,
  agent,
  agentState,
  tools,
  loadingTools,
  statsBy,
  all,
  rangeLabel,
  empty,
  paused,
  narrow,
  agentOpen,
  keptTool,
  tabCard,
  onOpen,
  onKey,
  onFocus,
}: {
  variant: "sides" | "org";
  agent: AtcAgent;
  agentState: AgentState;
  tools: AtcTool[];

  loadingTools: AtcTool[] | null;
  statsBy: Map<string, Stats>;
  all: Stats;
  rangeLabel: string;
  empty: boolean;
  paused: boolean;
  narrow: boolean;
  agentOpen: boolean;
  keptTool?: string;
  tabCard: string;
  onOpen: (id: string) => void;
  onKey: (e: KeyboardEvent<HTMLElement>, id: string) => void;
  onFocus: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Link[]>([]);
  const ids = loadingTools
    ? loadingTools.map((t) => t.id)
    : empty
      ? [GHOST]
      : tools.map((t) => t.id);
  const left = ids.length > 1 ? ids.slice(0, Math.ceil(ids.length / 2)) : [];
  const right = ids.slice(left.length);
  const kept = keptTool ? new Set([AGENT, keptTool]) : null;
  const toolById = new Map(tools.map((t) => [t.id, t]));
  const stateOf = (id: string): ToolState => {
    const t = toolById.get(id);
    const s = statsBy.get(id);
    return t && s ? toolState(t, s) : "off";
  };

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const s = r.width / el.offsetWidth || 1;
      const a = el.querySelector<HTMLElement>(`[data-node="${AGENT}"]`)?.getBoundingClientRect();
      if (!a) return;
      const out: Link[] = [];
      if (variant === "org") {
        const local = (b: DOMRect) => ({
          l: (b.left - r.left) / s,
          rt: (b.right - r.left) / s,
          t: (b.top - r.top) / s,
          cx: ((b.left + b.right) / 2 - r.left) / s,
        });
        const ax = ((a.left + a.right) / 2 - r.left) / s;
        const ab = (a.bottom - r.top) / s;
        const nodes = [...el.querySelectorAll<HTMLElement>("[data-node]")]
          .filter((n) => n.dataset.node !== AGENT)
          .map((n) => ({
            id: n.dataset.node!,
            ...local(n.getBoundingClientRect()),
          }));

        const tops = [...new Set(nodes.map((n) => Math.round(n.t)))].sort((x, y) => x - y);
        const rowOf = (n: { t: number }) => tops.indexOf(Math.round(n.t));
        const bar = tops.map((t, i) => (i === 0 ? t - Math.min(18, (t - ab) / 2) : t - 12));

        const first = nodes.filter((n) => rowOf(n) === 0).sort((x, y) => x.l - y.l);
        const gaps = first.slice(1).map((n, i) => (first[i].rt + n.l) / 2);
        const gx = gaps.length
          ? gaps.reduce((g, x) => (Math.abs(x - ax) < Math.abs(g - ax) ? x : g))
          : (first[0]?.rt ?? ax) + 6;
        for (const n of nodes) {
          const k = rowOf(n);
          const pts: [number, number][] =
            k === 0
              ? [
                  [ax, ab],
                  [ax, bar[0]],
                  [n.cx, bar[0]],
                  [n.cx, n.t],
                ]
              : [
                  [ax, ab],
                  [ax, bar[0]],
                  [gx, bar[0]],
                  [gx, bar[k]],
                  [n.cx, bar[k]],
                  [n.cx, n.t],
                ];
          out.push({
            id: `${AGENT}>${n.id}`,
            to: n.id,
            d: roundPath(pts),
            dot: [ax, ab],
          });
        }
        setLines((prev) =>
          prev.length === out.length && prev.every((l, i) => l.d === out[i].d) ? prev : out,
        );
        return;
      }
      el.querySelectorAll<HTMLElement>("[data-node]").forEach((n) => {
        const id = n.dataset.node!;
        if (id === AGENT) return;
        const b = n.getBoundingClientRect();

        if (b.top >= a.bottom - 1) return;
        const side = b.left >= a.right - 1 ? 1 : -1;
        const x1 = ((side > 0 ? a.right : a.left) - r.left) / s;
        const y1 = ((a.top + a.bottom) / 2 - r.top) / s;
        const x2 = ((side > 0 ? b.left : b.right) - r.left) / s;
        const y2 = ((b.top + b.bottom) / 2 - r.top) / s;
        const bend = Math.abs(x2 - x1) * 0.55;
        out.push({
          id: `${AGENT}>${id}`,
          to: id,
          d: `M${x1} ${y1}C${x1 + side * bend} ${y1} ${x2 - side * bend} ${y2} ${x2} ${y2}`,
          dot: [x1, y1],
        });
      });
      setLines((prev) =>
        prev.length === out.length && prev.every((l, i) => l.d === out[i].d) ? prev : out,
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.querySelectorAll("[data-node]").forEach((n) => ro.observe(n));
    return () => ro.disconnect();
  }, [ids.join(","), narrow, variant]);

  const card = (id: string) => {
    if (loadingTools)
      return <MiniSkeleton key={id} seed={ids.indexOf(id)} tile={variant === "org"} />;
    if (id === GHOST)
      return (
        <div
          key={id}
          className={
            variant === "org"
              ? "ui-atc-mini relative z-1 flex items-center gap-2.5 min-w-0 h-[52px] py-0 px-2.5 [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_160ms_ease,_opacity_240ms_ease] ui-atc-mini--ghost ui-atc-mini--tile"
              : "ui-atc-mini relative z-1 flex items-center gap-2.5 min-w-0 h-[52px] py-0 px-2.5 [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_160ms_ease,_opacity_240ms_ease] ui-atc-mini--ghost"
          }
          data-node={GHOST}
          role="listitem"
          tabIndex={tabCard === GHOST ? 0 : -1}
          aria-label="Connect a tool"
          onClick={() => onOpen(GHOST)}
          onKeyDown={(e) => onKey(e, GHOST)}
          onFocus={() => onFocus(GHOST)}
        >
          <span
            className={
              "ui-atc-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)]"
            }
            aria-hidden="true"
          >
            <Icon icon={Plug01Icon} size={14} />
          </span>
          <span className={"ui-atc-mini__text grid flex-1 min-w-0"}>
            <b>Connect a tool</b>
            <small>Search, a database</small>
          </span>
        </div>
      );
    const t = toolById.get(id);
    const s = statsBy.get(id);
    if (!t || !s) return null;
    const st = toolState(t, s);
    const mode = modeOf(t);

    const meta = [
      s.calls ? plural(s.calls, "call") : "No calls",
      s.avg !== undefined ? took(s.avg) : null,
      mode === "ask" ? "Ask first" : null,
    ]
      .filter(Boolean)
      .join(" · ");
    return (
      <div
        key={id}
        className={
          variant === "org"
            ? "ui-atc-mini relative z-1 flex items-center gap-2.5 min-w-0 h-[52px] py-0 px-2.5 [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_160ms_ease,_opacity_240ms_ease] ui-atc-mini--tile"
            : "ui-atc-mini relative z-1 flex items-center gap-2.5 min-w-0 h-[52px] py-0 px-2.5 [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_160ms_ease,_opacity_240ms_ease]"
        }
        data-node={id}
        data-status={st}
        data-selected={keptTool === id || undefined}
        data-faded={(!!kept && !kept.has(id)) || undefined}
        role="listitem"
        tabIndex={tabCard === id ? 0 : -1}
        title={t.description}
        aria-label={`${t.name}, ${t.source}, ${TOOL_STATE[st]}, ${MODE[mode]}, ${plural(s.calls, "call")}${s.avg !== undefined ? `, ${took(s.avg)} on average` : ""}`}
        aria-keyshortcuts="Enter ArrowLeft ArrowRight ArrowUp ArrowDown Home End"
        onClick={() => onOpen(id)}
        onKeyDown={(e) => onKey(e, id)}
        onFocus={(e) => e.target === e.currentTarget && onFocus(id)}
      >
        <span
          className={
            "ui-atc-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)]"
          }
          aria-hidden="true"
        >
          <ToolGlyph tool={t} size={14} />
        </span>
        <span className={"ui-atc-mini__text grid flex-1 min-w-0"}>
          <b dir="auto">{t.name}</b>
          {variant === "org" ? (
            <small className={"ui-atc-mini__meta ui-atc-num tabular-nums"}>
              <span title={plural(s.calls, "call")}>
                <Icon icon={ArrowDataTransferHorizontalIcon} size={12} />
                {s.calls ? plural(s.calls, "call") : "No calls"}
              </span>
              {s.avg !== undefined && (
                <span title="Average time of a call">
                  <Icon icon={Clock01Icon} size={12} />
                  {took(s.avg)}
                </span>
              )}
              {mode === "ask" && <span>Ask first</span>}
            </small>
          ) : (
            <small className={"ui-atc-num tabular-nums"}>{meta}</small>
          )}
        </span>
        {st !== "idle" && <Chip status={st} label={TOOL_STATE[st]} />}
      </div>
    );
  };

  return (
    <section
      className={
        "ui-atc-compact grid [flex:1_0_auto] [align-content:center] [padding:20px_24px_28px]"
      }
      aria-label={`${agent.name} and its tools`}
    >
      <div
        ref={box}
        className={
          variant === "org"
            ? "ui-atc-compact__map relative grid [grid-template-columns:minmax(150px,_240px)_minmax(190px,_260px)_minmax(150px,_240px)] justify-center items-center [column-gap:clamp(40px,_7vw,_88px)] ui-atc-org grid [grid-template-columns:minmax(0,_1fr)] [justify-items:center] gap-y-10"
            : "ui-atc-compact__map relative grid [grid-template-columns:minmax(150px,_240px)_minmax(190px,_260px)_minmax(150px,_240px)] justify-center items-center [column-gap:clamp(40px,_7vw,_88px)]"
        }
        role="list"
        aria-label="Agent and tools"
        data-loading={!!loadingTools || undefined}
      >
        <LinkLayer
          links={lines}
          state={(id) => (loadingTools || id === GHOST ? "off" : stateOf(id))}
          kept={kept}
          paused={paused}
          part="lines"
          still={!!loadingTools}
        />
        {variant === "sides" && (
          <div className={"ui-atc-compact__col grid gap-2"} data-side="left">
            {left.map(card)}
          </div>
        )}
        {variant === "sides" ? (
          <>
            {loadingTools ? (
              <MiniSkeleton agent seed={0} />
            ) : (
              <div
                className={
                  "ui-atc-mini relative z-1 flex items-center gap-2.5 min-w-0 h-[52px] py-0 px-2.5 [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_160ms_ease,_opacity_240ms_ease] ui-atc-mini--agent"
                }
                data-node={AGENT}
                data-status={agentState}
                data-selected={agentOpen || undefined}
                role="listitem"
                tabIndex={tabCard === AGENT ? 0 : -1}
                aria-label={`${agent.name}, agent, ${AGENT_STATE[agentState]}, ${plural(ids.filter((i) => i !== GHOST).length, "tool")}, ${plural(all.calls, "call")} ${rangeLabel}`}
                aria-keyshortcuts="Enter ArrowLeft ArrowRight ArrowUp ArrowDown Home End"
                onClick={() => onOpen(AGENT)}
                onKeyDown={(e) => onKey(e, AGENT)}
                onFocus={(e) => e.target === e.currentTarget && onFocus(AGENT)}
              >
                <span
                  className={
                    "ui-atc-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)] ui-atc-mark--big"
                  }
                  aria-hidden="true"
                >
                  <AgentMark id={agent.id} busy={agentState === "running"} />
                </span>
                <span className={"ui-atc-mini__text grid flex-1 min-w-0"}>
                  <b dir="auto">{agent.name}</b>
                  <small>
                    <span
                      className={
                        "ui-atc-mini__model inline-grid flex-none place-items-center w-3 h-3"
                      }
                      aria-hidden="true"
                    >
                      <ModelMark maker={agent.maker} name={agent.model} />
                    </span>
                    {agent.model}
                  </small>
                </span>
                <Chip status={agentState} label={AGENT_STATE[agentState]} />
              </div>
            )}
            <div className={"ui-atc-compact__col grid gap-2"} data-side="right">
              {right.map(card)}
            </div>
          </>
        ) : (
          <>
            {loadingTools ? (
              <MiniSkeleton agent seed={0} />
            ) : (
              <div
                className={
                  "ui-atc-mini relative z-1 flex items-center gap-2.5 min-w-0 h-[52px] py-0 px-2.5 [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_160ms_ease,_opacity_240ms_ease] ui-atc-mini--agent"
                }
                data-node={AGENT}
                data-status={agentState}
                data-selected={agentOpen || undefined}
                role="listitem"
                tabIndex={tabCard === AGENT ? 0 : -1}
                aria-label={`${agent.name}, agent, ${AGENT_STATE[agentState]}, ${plural(ids.filter((i) => i !== GHOST).length, "tool")}, ${plural(all.calls, "call")} ${rangeLabel}`}
                aria-keyshortcuts="Enter ArrowLeft ArrowRight ArrowUp ArrowDown Home End"
                onClick={() => onOpen(AGENT)}
                onKeyDown={(e) => onKey(e, AGENT)}
                onFocus={(e) => e.target === e.currentTarget && onFocus(AGENT)}
              >
                <span
                  className={
                    "ui-atc-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)] ui-atc-mark--big"
                  }
                  aria-hidden="true"
                >
                  <AgentMark id={agent.id} busy={agentState === "running"} />
                </span>
                <span className={"ui-atc-mini__text grid flex-1 min-w-0"}>
                  <b dir="auto">{agent.name}</b>
                  <small>
                    <span
                      className={
                        "ui-atc-mini__model inline-grid flex-none place-items-center w-3 h-3"
                      }
                      aria-hidden="true"
                    >
                      <ModelMark maker={agent.maker} name={agent.model} />
                    </span>
                    {agent.model}
                  </small>
                </span>
                <Chip status={agentState} label={AGENT_STATE[agentState]} />
              </div>
            )}
            <div
              className={"ui-atc-org__row grid"}
              style={
                {
                  "--n": ids.length,
                  "--cols": Math.max(1, Math.ceil(ids.length / 2)),
                } as CSSProperties
              }
            >
              {ids.map(card)}
            </div>
          </>
        )}
        <LinkLayer
          links={lines}
          state={(id) => (loadingTools || id === GHOST ? "off" : stateOf(id))}
          kept={kept}
          paused={paused}
          part="dots"
          still={!!loadingTools}
        />
      </div>
    </section>
  );
}

function MiniSkeleton({ seed, agent, tile }: { seed: number; agent?: boolean; tile?: boolean }) {
  const n = seed % 8;
  return (
    <div
      className={
        agent
          ? "ui-atc-mini relative z-1 flex items-center gap-2.5 min-w-0 h-[52px] py-0 px-2.5 [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_160ms_ease,_opacity_240ms_ease] ui-atc-mini--agent"
          : tile
            ? "ui-atc-mini relative z-1 flex items-center gap-2.5 min-w-0 h-[52px] py-0 px-2.5 [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_160ms_ease,_opacity_240ms_ease] ui-atc-mini--tile"
            : "ui-atc-mini relative z-1 flex items-center gap-2.5 min-w-0 h-[52px] py-0 px-2.5 [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_160ms_ease,_opacity_240ms_ease]"
      }
      data-node={agent ? AGENT : `@skel${seed}`}
      data-skel=""
    >
      <Skeleton width={agent ? 30 : 24} height={agent ? 30 : 24} radius={7} />
      <span className={"ui-atc-mini__text grid flex-1 min-w-0 ui-atc-mini__skel gap-[7px]"}>
        <Skeleton width={SKEL_NAME[n]} height={9} />
        <Skeleton width={SKEL_ROLE[n] + 20} height={7} />
      </span>
    </div>
  );
}

const SKEL_NAME = [112, 88, 128, 96, 104, 80, 120, 92];
const SKEL_TASK = [176, 148, 192, 160, 132, 184, 156, 168];
const SKEL_ROLE = [72, 56, 84, 64, 60, 76, 68, 52];

function SkeletonCard({ x, y, seed }: { x: number; y: number; seed: number }) {
  const n = seed % 8;
  return (
    <div
      className={
        "ui-atc-card absolute flex flex-col gap-2 w-[240px] h-[110px] [padding:12px_12px_4px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] cursor-pointer [transition:box-shadow_160ms_ease,_opacity_240ms_ease]"
      }
      data-skel=""
      style={{ left: x, top: y }}
    >
      <span
        className={
          "ui-atc-card__role absolute [bottom:calc(100%_+_6px)] left-0 max-w-full overflow-hidden text-ellipsis py-0.5 px-1.5 [border-radius:var(--ui-radius-sm,_5px)] [background:var(--ui-shell-chip)] text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--ui-shell-muted)] whitespace-nowrap ui-atc-skel-role p-0 bg-transparent"
        }
      >
        <Skeleton width={SKEL_ROLE[n]} height={20} radius="var(--ui-radius-sm, 5px)" />
      </span>
      <span className={"ui-atc-card__head flex items-center gap-2 min-w-0 h-6"}>
        <Skeleton width={24} height={24} radius={7} />
        <b className={"ui-atc-skel-line flex items-center"}>
          <Skeleton width={SKEL_NAME[n]} height={10} />
        </b>
        <Skeleton width={58} height={20} radius="var(--ui-radius-sm, 5px)" />
      </span>
      <span
        className={
          "ui-atc-card__task flex-none overflow-hidden h-[18px] text-[12.5px] leading-[18px] whitespace-nowrap text-ellipsis [color:var(--ui-shell-text)] ui-atc-skel-line flex items-center"
        }
      >
        <Skeleton width={SKEL_TASK[n]} height={8} />
      </span>
      <span className={"ui-atc-card__well flex flex-none items-center gap-2 min-w-0 h-9"}>
        <Skeleton width={36} height={8} />
        <span
          className={
            "ui-atc-card__model flex-1 min-w-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis [color:var(--ui-shell-muted)] ui-atc-skel-line flex items-center"
          }
        >
          <Skeleton width={[64, 80, 72][n % 3]} height={8} />
        </span>
        <Skeleton width={[60, 44, 52][n % 3]} height={8} />
      </span>
    </div>
  );
}

function LinkLayer({
  links,
  state,
  kept,
  paused,
  part,
  still,
}: {
  links: Link[];
  state: (id: string) => ToolState;
  kept: Set<string> | null;
  paused: boolean;
  part: "lines" | "dots";
  still?: boolean;
}) {
  const isMuted = (id: string) => still || state(id) === "off";
  if (part === "dots") {
    const dots = new Map<string, { at: [number, number]; muted: boolean }>();
    for (const l of links) {
      const key = l.dot.join(",");
      const prev = dots.get(key);
      dots.set(key, {
        at: l.dot,
        muted: prev ? prev.muted && isMuted(l.to) : isMuted(l.to),
      });
    }
    return (
      <svg
        className={
          "ui-atc-links absolute top-0 left-0 w-px h-px overflow-visible pointer-events-none ui-atc-links--dots"
        }
        aria-hidden="true"
      >
        {[...dots.values()].map((d) => (
          <circle
            key={d.at.join(",")}
            className={"ui-atc-dot"}
            cx={d.at[0]}
            cy={d.at[1]}
            r={3.5}
            data-muted={d.muted || undefined}
          />
        ))}
      </svg>
    );
  }

  const sorted = [...links].sort((a, b) => Number(isMuted(b.to)) - Number(isMuted(a.to)));
  return (
    <svg
      className={
        "ui-atc-links absolute top-0 left-0 w-px h-px overflow-visible pointer-events-none"
      }
      aria-hidden="true"
    >
      {sorted.map((l) => {
        const s = still ? "off" : state(l.to);
        return (
          <g
            key={l.id}
            data-muted={isMuted(l.to) || undefined}
            data-dashed={l.to === GHOST || undefined}
            data-faded={(!!kept && !kept.has(l.to)) || undefined}
          >
            <path className={"ui-atc-link fill-none"} d={l.d} />
            {s === "running" && !paused && <FlowTrail d={l.d} seed={l.id.length} />}
          </g>
        );
      })}
    </svg>
  );
}

const FLOW_MS = 1500;
const FLOW_REST = 650;
function FlowTrail({ d, seed }: { d: string; seed: number }) {
  const path = useRef<SVGPathElement>(null);
  const grad = useRef<SVGLinearGradientElement>(null);
  const id = "ui-atc-flow" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  useEffect(() => {
    const el = path.current;
    const g = grad.current;
    if (!el || !g || reducedMotion()) return;
    const total = el.getTotalLength();
    if (!total) return;
    const trail = Math.min(160, total * 0.55);
    const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const start = performance.now() - ((seed * 137) % (FLOW_MS + FLOW_REST));
    let frame = 0;
    const tick = (now: number) => {
      const phase = (now - start) % (FLOW_MS + FLOW_REST);
      const raw = Math.min(phase / FLOW_MS, 1);
      const head = ease(raw) * (total + trail);
      const tail = Math.max(0, head - trail);
      const h = Math.min(head, total);
      if (raw >= 1 || tail >= total) el.setAttribute("stroke-dasharray", `0 ${total}`);
      else {
        el.setAttribute("stroke-dasharray", `0 ${tail} ${Math.max(0, h - tail)} ${total}`);
        const a = el.getPointAtLength(tail);
        const b = el.getPointAtLength(h);
        g.setAttribute("x1", `${a.x}`);
        g.setAttribute("y1", `${a.y}`);
        g.setAttribute("x2", `${b.x + 0.01}`);
        g.setAttribute("y2", `${b.y + 0.01}`);
      }
      frame = requestAnimationFrame(tick);
    };
    el.setAttribute("stroke-dasharray", `0 ${total}`);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [d, seed]);
  return (
    <g className="ui-atc-flow">
      <defs>
        <linearGradient ref={grad} id={id} gradientUnits="userSpaceOnUse">
          <stop offset="0%" className={"ui-atc-flow__stop"} stopOpacity={0} />
          <stop offset="100%" className={"ui-atc-flow__stop"} stopOpacity={1} />
        </linearGradient>
      </defs>
      <path ref={path} className={"ui-atc-flow__line fill-none"} d={d} stroke={`url(#${id})`} />
    </g>
  );
}

function CanvasToolbar({
  zoom,
  onLocate,
  onFit,
  onZoom,
  onZoomReset,
}: {
  zoom: number;
  onLocate: () => void;
  onFit: () => void;
  onZoom: (factor: number) => void;
  onZoomReset: () => void;
}) {
  const btn = (label: string, icon: IconSvgElement, onClick: () => void, key?: string) => (
    <button
      type="button"
      className={"ui-atc-tb__btn relative grid place-items-center w-7 h-7"}
      aria-label={label}
      aria-keyshortcuts={key}
      data-tip={key ? `${label}  ${key}` : label}
      onClick={onClick}
    >
      <Icon icon={icon} size={16} />
    </button>
  );
  return (
    <div
      className={"ui-atc-tb absolute bottom-3.5 left-[50%] z-5 flex items-center gap-0.5 p-1"}
      role="toolbar"
      aria-label="Canvas"
      onKeyDown={(e) => {
        const list = [...e.currentTarget.querySelectorAll<HTMLElement>("button")].filter(
          (b) => b.offsetParent !== null,
        );
        const at = list.indexOf(getActiveElement() as HTMLElement);
        const next =
          e.key === "ArrowRight"
            ? list[(at + 1) % list.length]
            : e.key === "ArrowLeft"
              ? list[(at - 1 + list.length) % list.length]
              : e.key === "Home"
                ? list[0]
                : e.key === "End"
                  ? list[list.length - 1]
                  : undefined;
        if (!next || at < 0) return;
        e.preventDefault();
        next.focus();
      }}
    >
      {btn("Go to the tool being called", Location01Icon, onLocate)}
      <span className={"ui-atc-tb__sep w-[0.5px] h-4"} aria-hidden="true" />
      {btn("Fit to view", FitToScreenIcon, onFit, "⇧1")}
      {btn("Zoom out", MinusSignIcon, () => onZoom(1 / 1.2), "-")}
      <button
        type="button"
        className={"ui-atc-tb__zoom relative w-11 h-7 text-[12px] tabular-nums"}
        aria-label={`Zoom ${Math.round(zoom * 100)}%, reset to 100%`}
        data-tip="Reset to 100%"
        onClick={onZoomReset}
      >
        {Math.round(zoom * 100)}%
      </button>
      {btn("Zoom in", PlusSignIcon, () => onZoom(1.2), "+")}
    </div>
  );
}

const callTabs: AtcTab[] = ["Tool calls", "Failed"];
const tabIcons: Record<AtcTab, IconSvgElement> = {
  "Tool calls": ToolsIcon,
  Failed: Alert02Icon,
};
const tabIds: Record<AtcTab, string> = {
  "Tool calls": "calls",
  Failed: "failed",
};

function CallsPanel({
  height,
  folded,
  maxHeight,
  tab,
  narrow,
  rows,
  stats,
  failed,
  tools,
  now,
  rangeText,
  filter,
  openId,
  loading,
  empty,
  onTab,
  onClearFilter,
  onFold,
  onResize,
  onResizing,
  onPick,
  onAddTool,
}: {
  height: number;
  folded: boolean;
  maxHeight: number;
  tab: AtcTab;
  narrow: boolean;
  rows: AtcCall[];
  stats: Stats;
  failed: number;
  tools: Map<string, AtcTool>;
  now: number;
  rangeText: string;

  filter?: AtcTool;
  openId: string | null;
  loading?: boolean;
  empty?: boolean;
  onTab: (tab: AtcTab) => void;
  onClearFilter: () => void;
  onFold: () => void;
  onResize: (height: number) => void;
  onResizing: (on: boolean) => void;
  onPick: (id: string) => void;
  onAddTool: () => void;
}) {
  const drag = useRef<{ y: number; h: number; s: number } | null>(null);
  const min = 160;
  const max = Math.max(min, maxHeight);
  const ok =
    stats.calls -
    stats.failed -
    rows.filter((c) => c.status === "running" || c.status === "waiting").length;
  const rate = stats.calls
    ? Math.round((Math.max(0, stats.calls - stats.failed) / stats.calls) * 100)
    : 0;
  return (
    <section
      className={"ui-atc-run relative flex overflow-hidden"}
      data-folded={folded || undefined}
      aria-label="Tool calls"
    >
      {!folded && (
        <div
          className={"ui-atc-run__grip absolute top-0 left-0 right-0 z-2 h-1.5"}
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize tool calls"
          aria-valuenow={Math.round(height)}
          aria-valuemin={min}
          aria-valuemax={Math.round(max)}
          tabIndex={0}
          onPointerDown={(e) => {
            const el = e.currentTarget;
            el.setPointerCapture(e.pointerId);
            drag.current = {
              y: e.clientY,
              h: height,
              s: el.getBoundingClientRect().width / el.offsetWidth || 1,
            };
            onResizing(true);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d) onResize(clamp(d.h - (e.clientY - d.y) / d.s, min, max));
          }}
          onPointerUp={() => {
            drag.current = null;
            onResizing(false);
          }}
          onPointerCancel={() => {
            drag.current = null;
            onResizing(false);
          }}
          onDoubleClick={() => onResize(280)}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 64 : 16;
            if (e.key === "ArrowUp") onResize(clamp(height + step, min, max));
            else if (e.key === "ArrowDown") onResize(clamp(height - step, min, max));
            else if (e.key === "Home") onResize(min);
            else if (e.key === "End") onResize(max);
            else return;
            e.preventDefault();
          }}
        />
      )}
      <header className={"ui-atc-run__head flex flex-none items-center gap-2 h-11"}>
        <div
          className={"ui-atc-tabs flex gap-0.5 min-w-0 overflow-x-auto"}
          role="tablist"
          aria-label="Tool calls"
          onKeyDown={(e) => rove(e, callTabs, tab, onTab)}
        >
          {callTabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`ui-atc-tab-${tabIds[t]}`}
              aria-selected={!folded && tab === t}
              aria-controls={folded ? undefined : "ui-atc-run-body"}
              aria-label={
                t === "Failed" && failed > 0 ? `Failed, ${failed}` : narrow ? t : undefined
              }
              tabIndex={tab === t ? 0 : -1}
              onClick={() => onTab(t)}
            >
              <Icon icon={tabIcons[t]} size={14} />
              <span>{t}</span>
              {t === "Failed" && failed > 0 && !loading && (
                <span className={"ui-atc-tabs__count min-w-4 text-[11px] leading-4 text-center"}>
                  {number0.format(failed)}
                </span>
              )}
            </button>
          ))}
        </div>
        {filter && (
          <button
            type="button"
            className="ui-atc-filter"
            aria-label={`Showing ${filter.name} only – show all tools`}
            title="Show all tools"
            onClick={onClearFilter}
          >
            <ToolGlyph tool={filter} size={12} />
            <span>{filter.name}</span>
            <Icon icon={Cancel01Icon} size={11} />
          </button>
        )}
        {empty ? (
          <span className="ui-atc-sum" />
        ) : loading ? (
          <Loading label="Loading the summary" className="ui-atc-sum">
            {[28, 30, 36, 40].map((w, i) => (
              <div key={i} data-skel="" className={i === 3 ? "ui-atc-sum__tokens" : undefined}>
                <span className={"ui-atc-skel-dd flex items-center gap-1.5 h-4"}>
                  <Skeleton width={w} height={8} />
                </span>
              </div>
            ))}
          </Loading>
        ) : (
          <dl className="ui-atc-sum" aria-label={`Tool calls ${rangeText}`}>
            <div title={`${plural(stats.calls, "call")} ${rangeText}`}>
              <dt
                className={
                  "ui-atc-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                }
              >
                Calls
              </dt>
              <dd>
                <Icon icon={ToolsIcon} size={13} />
                <span className={"ui-atc-num tabular-nums"}>{number0.format(stats.calls)}</span>
              </dd>
            </div>
            <div
              title={`${number0.format(Math.max(0, ok))} done, ${number0.format(stats.failed)} failed`}
            >
              <dt
                className={
                  "ui-atc-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                }
              >
                Succeeded
              </dt>
              <dd>
                <Icon icon={CheckmarkCircle02Icon} size={13} />
                <span className={"ui-atc-num tabular-nums"}>{stats.calls ? `${rate}%` : "–"}</span>
              </dd>
            </div>
            <div className="ui-atc-sum__time" title="Average time of a call">
              <dt
                className={
                  "ui-atc-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                }
              >
                Average time
              </dt>
              <dd>
                <Icon icon={Clock01Icon} size={13} />
                <span className={"ui-atc-num tabular-nums"}>
                  {stats.avg === undefined ? "–" : took(stats.avg)}
                </span>
              </dd>
            </div>
            <div
              className="ui-atc-sum__tokens"
              title="Tokens the results added to the agent's context"
            >
              <dt
                className={
                  "ui-atc-sr absolute w-px h-px m-[-1px] p-0 overflow-hidden whitespace-nowrap border-0"
                }
              >
                Tokens
              </dt>
              <dd>
                <span
                  className={
                    "ui-atc-num tabular-nums ui-atc-sum__strong font-medium [color:var(--ui-shell-ink)]"
                  }
                >
                  {tokens(stats.tokens)}
                </span>
                <span>tokens</span>
              </dd>
            </div>
          </dl>
        )}
        <button
          type="button"
          className={
            "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-atc-run__fold"
          }
          aria-label={folded ? "Show tool calls" : "Fold tool calls"}
          aria-expanded={!folded}
          onClick={onFold}
        >
          <Icon icon={ArrowDown01Icon} size={15} />
        </button>
      </header>
      {!folded && (
        <div
          className={"ui-atc-run__body relative flex-1 min-h-0 overflow-auto"}
          id="ui-atc-run-body"
          role="tabpanel"
          aria-labelledby={`ui-atc-tab-${tabIds[tab]}`}
        >
          {loading ? (
            <TableSkeleton />
          ) : !rows.length ? (
            empty ? (
              <EmptyState
                bare
                icon={Plug01Icon}
                title="No tool calls yet"
                text="Connect a tool – every call the agent makes shows up here with what went in and what came back."
                action={
                  <button
                    type="button"
                    className={
                      "ui-atc-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease]"
                    }
                    onClick={onAddTool}
                  >
                    <Icon icon={PlusSignIcon} size={14} />
                    Connect tool
                  </button>
                }
              />
            ) : (
              <EmptyState
                bare
                icon={tab === "Failed" ? CheckmarkCircle02Icon : ToolsIcon}
                title={tab === "Failed" ? "Nothing failed" : "No calls"}
                text={`${tab === "Failed" ? "No call" : "The agent made no call"}${filter ? ` to ${filter.name}` : ""} ${rangeText}${tab === "Failed" ? " went wrong" : ""}.`}
              />
            )
          ) : (
            <CallTable rows={rows} tools={tools} now={now} openId={openId} onPick={onPick} />
          )}
        </div>
      )}
    </section>
  );
}

function CallTable({
  rows,
  tools,
  now,
  openId,
  onPick,
}: {
  rows: AtcCall[];
  tools: Map<string, AtcTool>;
  now: number;
  openId: string | null;
  onPick: (id: string) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const current = active && rows.some((c) => c.id === active) ? active : rows[0]?.id;

  const seen = useRef<Set<string> | null>(null);
  if (!seen.current) seen.current = new Set(rows.map((c) => c.id));
  return (
    <table
      className={
        "ui-atc-table w-full min-w-0 [border-collapse:collapse] [table-layout:fixed] text-[13px] [color:var(--ui-shell-ink)]"
      }
      aria-label="Tool calls, newest first"
    >
      <thead>
        <tr>
          <th scope="col" className="ui-atc-table__time">
            Time
          </th>
          <th scope="col" className="ui-atc-table__tool">
            Tool
          </th>
          <th scope="col" className="ui-atc-table__input">
            Input
          </th>
          <th scope="col" className="ui-atc-table__status">
            Status
          </th>
          <th scope="col" data-num className="ui-atc-table__len">
            Duration
          </th>
          <th scope="col" data-num className="ui-atc-table__tokens">
            Tokens
          </th>
          <th scope="col" className="ui-atc-table__run">
            Run
          </th>
        </tr>
      </thead>
      <tbody
        onKeyDown={(e) =>
          e.key === "Enter" || e.key === " " ? undefined : roveRows(e, "tr[tabindex]")
        }
      >
        {rows.map((c) => {
          const t = tools.get(c.tool);
          const len = lengthOf(c, now);
          const fresh = !seen.current!.has(c.id);
          return (
            <tr
              key={c.id}
              data-open={openId === c.id || undefined}
              data-fresh={fresh || undefined}
              data-status={c.status}
              tabIndex={current === c.id ? 0 : -1}
              aria-label={`${when(c.at, now)}, ${t?.name ?? c.tool}, ${CALL_STATE[c.status]}${len !== undefined ? `, ${lasted(c, now)}` : ""}, ${argLine(c.input)}`}
              onFocus={() => setActive(c.id)}
              onClick={() => onPick(c.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onPick(c.id);
                }
              }}
            >
              <td
                className={"ui-atc-table__time ui-atc-num tabular-nums"}
                title={new Date(c.at).toLocaleString()}
              >
                {when(c.at, now)}
              </td>
              <th scope="row" className="ui-atc-table__tool">
                <span className={"ui-atc-table__name flex items-center gap-2 min-w-0"}>
                  <span
                    className={
                      "ui-atc-tool grid flex-none place-items-center w-5 h-5 rounded-[5px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)]"
                    }
                    aria-hidden="true"
                  >
                    {t ? <ToolGlyph tool={t} size={12} /> : null}
                  </span>
                  <span
                    className={"ui-atc-table__label min-w-0 overflow-hidden text-ellipsis"}
                    dir="auto"
                    title={t?.name ?? c.tool}
                  >
                    {t?.name ?? c.tool}
                  </span>
                </span>
              </th>
              <td className="ui-atc-table__input" title={argLine(c.input)}>
                {argLine(c.input) || "–"}
              </td>
              <td className="ui-atc-table__status">
                <Chip status={c.status} label={CALL_STATE[c.status]} />
              </td>
              <td data-num className="ui-atc-table__len">
                {lasted(c, now)}
              </td>
              <td data-num className="ui-atc-table__tokens">
                {c.tokens === undefined ? "–" : tokens(c.tokens)}
              </td>
              <td className="ui-atc-table__run" title={c.run}>
                {c.run ?? "–"}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const SKEL_TOOL = [76, 92, 64, 84, 72, 88, 68, 80];
const SKEL_INPUT = [260, 200, 236, 180, 248, 212, 192, 224];

function TableSkeleton() {
  return (
    <Loading label="Loading the tool calls">
      <table
        className={
          "ui-atc-table w-full min-w-0 [border-collapse:collapse] [table-layout:fixed] text-[13px] [color:var(--ui-shell-ink)]"
        }
        aria-hidden="true"
      >
        <thead>
          <tr>
            <th className="ui-atc-table__time">Time</th>
            <th className="ui-atc-table__tool">Tool</th>
            <th className="ui-atc-table__input">Input</th>
            <th className="ui-atc-table__status">Status</th>
            <th data-num className="ui-atc-table__len">
              Duration
            </th>
            <th data-num className="ui-atc-table__tokens">
              Tokens
            </th>
            <th className="ui-atc-table__run">Run</th>
          </tr>
        </thead>
        <tbody>
          {SKEL_TOOL.map((w, i) => (
            <tr key={i} data-skel="">
              <td className="ui-atc-table__time">
                <span className={"ui-atc-skel-cell flex items-center h-[18px]"}>
                  <Skeleton width={52} height={8} />
                </span>
              </td>
              <td className="ui-atc-table__tool">
                <span className={"ui-atc-table__name flex items-center gap-2 min-w-0"}>
                  <Skeleton width={20} height={20} radius={5} />
                  <Skeleton width={w} height={8} />
                </span>
              </td>
              <td className="ui-atc-table__input">
                <span className={"ui-atc-skel-cell flex items-center h-[18px]"}>
                  <Skeleton width={SKEL_INPUT[i]} height={8} />
                </span>
              </td>
              <td className="ui-atc-table__status">
                <span className={"ui-atc-skel-cell flex items-center h-[18px]"}>
                  <Skeleton width={54} height={20} radius="var(--ui-radius-sm, 5px)" />
                </span>
              </td>
              <td data-num className="ui-atc-table__len">
                <span className={"ui-atc-skel-cell flex items-center h-[18px]"} data-num>
                  <Skeleton width={34} height={8} />
                </span>
              </td>
              <td data-num className="ui-atc-table__tokens">
                <span className={"ui-atc-skel-cell flex items-center h-[18px]"} data-num>
                  <Skeleton width={30} height={8} />
                </span>
              </td>
              <td className="ui-atc-table__run">
                <span className={"ui-atc-skel-cell flex items-center h-[18px]"}>
                  <Skeleton width={68} height={8} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Loading>
  );
}

function Panel({
  panelRef,
  sheet,
  mark,
  title,
  sub,
  chip,
  label,
  onClose,
  children,
}: {
  panelRef: RefObject<HTMLElement | null>;
  sheet: boolean;
  mark: ReactNode;
  title: string;
  sub: string;
  chip: ReactNode;
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const id = "ui-atc-panel-title" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <aside
      ref={panelRef}
      className={"ui-atc-panel absolute top-2.5 right-2.5 z-7 flex flex-col outline-none"}
      data-sheet={sheet || undefined}
      tabIndex={-1}
      aria-labelledby={id}
      role={sheet ? "dialog" : "region"}
      aria-modal={sheet || undefined}
      onKeyDown={sheet ? trapTab : undefined}
    >
      <header className={"ui-atc-panel__head flex flex-none items-center gap-2.5 h-14"}>
        <span
          className={
            "ui-atc-mark grid flex-none place-items-center w-6 h-6 rounded-[7px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)] ui-atc-mark--big"
          }
          aria-hidden="true"
        >
          {mark}
        </span>
        <span className={"ui-atc-panel__title grid flex-1 min-w-0"}>
          <b id={id} title={title} dir="auto">
            {title}
          </b>
          <small title={sub}>{sub}</small>
        </span>
        {chip}
        <button
          type="button"
          className={
            "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
          }
          aria-label={label}
          aria-keyshortcuts="Escape"
          onClick={onClose}
        >
          <Icon icon={Cancel01Icon} size={15} />
        </button>
      </header>
      {children}
    </aside>
  );
}

function AskNote({
  call: c,
  tool,
  onResolve,
}: {
  call: AtcCall;
  tool?: AtcTool;
  onResolve: (c: AtcCall, answer: "approve" | "reject") => void;
}) {
  return (
    <div className={"ui-atc-note grid gap-2.5"} role="group" aria-label="Waiting for your answer">
      <span className={"ui-atc-note__text flex gap-2 text-[13px] leading-5"}>
        <Icon icon={Clock01Icon} size={14} />
        <span dir="auto">
          Wants to call {tool?.name ?? c.tool}
          {typeof c.input.channel === "string" ? ` in ${c.input.channel}` : ""}:{" "}
          <q>{String(c.input.text ?? c.input.subject ?? argLine(c.input))}</q>
        </span>
      </span>
      <span className={"ui-atc-note__actions flex justify-end gap-1.5"}>
        <button
          type="button"
          className={
            "ui-atc-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease]"
          }
          onClick={() => onResolve(c, "reject")}
        >
          Reject
        </button>
        <button
          type="button"
          className={
            "ui-atc-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-atc-btn--primary"
          }
          onClick={() => onResolve(c, "approve")}
        >
          <Icon icon={Tick02Icon} size={14} />
          Approve
        </button>
      </span>
    </div>
  );
}

function AgentPanel({
  panelRef,
  agent: a,
  state,
  stats,
  tools,
  statsBy,
  rangeText,
  sheet,
  onPick,
  onAddTool,
  onClose,
}: {
  panelRef: RefObject<HTMLElement | null>;
  agent: AtcAgent;
  state: AgentState;
  stats: Stats;
  tools: AtcTool[];
  statsBy: Map<string, Stats>;
  rangeText: string;
  sheet: boolean;
  onPick: (id: string) => void;
  onAddTool: () => void;
  onClose: () => void;
}) {
  return (
    <Panel
      panelRef={panelRef}
      onClose={onClose}
      sheet={sheet}
      mark={<AgentMark id={a.id} busy={state === "running"} />}
      title={a.name}
      sub={`${a.model} · Agent`}
      chip={<Chip status={state} label={AGENT_STATE[state]} />}
      label="Close agent panel"
    >
      <div
        className={"ui-atc-panel__body flex gap-4 min-h-0 overflow-y-auto"}
        tabIndex={0}
        aria-label={`${a.name} details`}
      >
        <p className={"ui-atc-panel__text m-0 text-[13px] leading-5"} dir="auto">
          {a.task}
        </p>
        <StatGrid stats={stats} rangeText={rangeText} />
        <section className={"ui-atc-section grid gap-1.5"}>
          <h3
            className={
              "ui-atc-label flex gap-1.5 m-0 text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--ui-shell-muted)]"
            }
          >
            Tools <span className={"ui-atc-num tabular-nums"}>{tools.length}</span>
          </h3>
          {tools.length > 0 && (
            <ul className={"ui-atc-list grid gap-0.5 p-0 list-none"}>
              {tools.map((t) => {
                const s = statsBy.get(t.id);
                const st = s ? toolState(t, s) : "idle";
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      className={
                        "ui-atc-row flex items-center gap-2.5 w-full h-9 text-[13px] text-left"
                      }
                      aria-label={`${t.name}, ${TOOL_STATE[st]}, ${plural(s?.calls ?? 0, "call")}`}
                      onClick={() => onPick(t.id)}
                    >
                      <span
                        className={
                          "ui-atc-tool grid flex-none place-items-center w-5 h-5 rounded-[5px] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [color:var(--ui-shell-text)] ui-atc-tool--row"
                        }
                        aria-hidden="true"
                      >
                        <ToolGlyph tool={t} size={12} />
                      </span>
                      <span
                        className={
                          "ui-atc-row__name flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                        }
                        dir="auto"
                        title={t.name}
                      >
                        {t.name}
                      </span>
                      <span
                        className={
                          "ui-atc-row__meta flex-none max-w-[40%] overflow-hidden text-[12px] whitespace-nowrap text-ellipsis [color:var(--ui-shell-muted)] ui-atc-num tabular-nums"
                        }
                      >
                        {s?.calls
                          ? plural(s.calls, "call")
                          : modeOf(t) === "off"
                            ? "Off"
                            : "No calls"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <button
            type="button"
            className={
              "ui-atc-link-btn inline-flex items-center gap-1 [justify-self:start] h-6 ml-3.5 py-0 px-2 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[12px] font-medium [color:var(--ui-shell-text)]"
            }
            onClick={onAddTool}
          >
            <Icon icon={PlusSignIcon} size={13} />
            Connect a tool
          </button>
        </section>
      </div>
    </Panel>
  );
}

function StatGrid({ stats: s, rangeText }: { stats: Stats; rangeText: string }) {
  return (
    <dl className={"ui-atc-stats grid grid-cols-2 m-0"} aria-label={`Numbers ${rangeText}`}>
      <div>
        <dt>Calls</dt>
        <dd className={"ui-atc-num tabular-nums"}>{number0.format(s.calls)}</dd>
      </div>
      <div>
        <dt>Failed</dt>
        <dd className={"ui-atc-num tabular-nums"}>
          {!s.calls
            ? "–"
            : s.failed
              ? `${number0.format(s.failed)} · ${Math.round((s.failed / s.calls) * 100)}%`
              : "0"}
        </dd>
      </div>
      <div>
        <dt>Avg. time</dt>
        <dd className={"ui-atc-num tabular-nums"}>{s.avg === undefined ? "–" : took(s.avg)}</dd>
      </div>
      <div title="Tokens the results added to the agent's context">
        <dt>Tokens</dt>
        <dd className={"ui-atc-num tabular-nums"}>{tokens(s.tokens)}</dd>
      </div>
    </dl>
  );
}

const MODES: AtcMode[] = ["auto", "ask", "off"];

const ACCESS: Record<AtcMode, { label: string; text: (agent: string, tool: string) => string }> = {
  auto: {
    label: "Allowed",
    text: (a, t) => `${a} calls ${t} on its own whenever it needs to.`,
  },
  ask: {
    label: "Ask first",
    text: (a, t) => `${a} waits for someone to approve each call to ${t}.`,
  },
  off: {
    label: "Paused",
    text: (a, t) => `${a} can't call ${t} until you allow it again. It stays connected.`,
  },
};

function ToolPanel({
  panelRef,
  tool: t,
  agentName,
  stats,
  state,
  calls,
  waiting,
  now,
  rangeText,
  sheet,
  onMode,
  onPick,
  onResolve,
  onRetry,
  onShowAll,
  onDisconnect,
  onClose,
}: {
  panelRef: RefObject<HTMLElement | null>;
  tool: AtcTool;
  agentName: string;
  stats: Stats;
  state: ToolState;

  calls: AtcCall[];
  waiting: AtcCall[];
  now: number;
  rangeText: string;
  sheet: boolean;
  onMode: (m: AtcMode) => void;
  onPick: (id: string) => void;
  onResolve: (c: AtcCall, answer: "approve" | "reject") => void;
  onRetry: (c: AtcCall) => void;
  onShowAll: () => void;
  onDisconnect: () => void;
  onClose: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const mode = modeOf(t);
  const pick = (m: AtcMode) => m !== mode && onMode(m);

  const failed = stats.last?.status === "failed" ? stats.last : undefined;
  const problems = waiting.length + (failed ? 1 : 0);
  const facts = [
    plural(stats.calls, "call"),
    stats.failed ? `${number0.format(stats.failed)} failed` : null,
    stats.avg !== undefined ? `${took(stats.avg)} on average` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Panel
      panelRef={panelRef}
      onClose={onClose}
      sheet={sheet}
      mark={<ToolGlyph tool={t} size={16} />}
      title={t.name}
      sub={t.source}
      chip={<Chip status={state} label={TOOL_STATE[state]} />}
      label="Close tool panel"
    >
      <div
        className={"ui-atc-panel__body flex gap-4 min-h-0 overflow-y-auto"}
        tabIndex={0}
        aria-label={`${t.name} details`}
      >
        <p className={"ui-atc-panel__text m-0 text-[13px] leading-5"} dir="auto">
          {t.description}
        </p>

        {problems > 0 && (
          <section className={"ui-atc-section grid gap-1.5"} aria-label="Needs your attention">
            <h3
              className={
                "ui-atc-label flex gap-1.5 m-0 text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--ui-shell-muted)]"
              }
            >
              Needs you <span className={"ui-atc-num tabular-nums"}>{problems}</span>
            </h3>
            {waiting.map((c) => (
              <AskNote key={c.id} call={c} tool={t} onResolve={onResolve} />
            ))}
            {failed && (
              <div
                className={"ui-atc-note grid gap-2.5"}
                data-tone="error"
                role="group"
                aria-label="Last call failed"
              >
                <span className={"ui-atc-note__text flex gap-2 text-[13px] leading-5"}>
                  <Icon icon={Alert02Icon} size={14} />
                  <span>
                    <span className={"ui-atc-note__title block font-medium"}>
                      The last call failed {ago(failed.at, now)}
                    </span>
                    <span className="ui-atc-note__detail" dir="auto" title={failed.error}>
                      {failed.error ?? "Nothing came back."}
                    </span>
                  </span>
                </span>
                <span className={"ui-atc-note__actions flex justify-end gap-1.5"}>
                  <button
                    type="button"
                    className={
                      "ui-atc-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease]"
                    }
                    onClick={() => onPick(failed.id)}
                  >
                    View call
                  </button>
                  <button
                    type="button"
                    className={
                      "ui-atc-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-atc-btn--primary"
                    }
                    disabled={mode === "off"}
                    title={mode === "off" ? "Allow access to retry" : undefined}
                    onClick={() => onRetry(failed)}
                  >
                    <Icon icon={RepeatIcon} size={14} />
                    Retry
                  </button>
                </span>
              </div>
            )}
          </section>
        )}

        <section className={"ui-atc-section grid gap-1.5"}>
          <h3
            className={
              "ui-atc-label flex gap-1.5 m-0 text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--ui-shell-muted)]"
            }
            id={`ui-atc-mode-${t.id}`}
          >
            Agent access
          </h3>
          <div
            className={"ui-atc-modes flex gap-0.5"}
            role="radiogroup"
            aria-labelledby={`ui-atc-mode-${t.id}`}
            onKeyDown={(e) =>
              rove(
                e,
                MODES,
                mode,
                (m) => (
                  pick(m),
                  requestAnimationFrame(() =>
                    e.currentTarget.querySelector<HTMLElement>('[aria-checked="true"]')?.focus(),
                  )
                ),
              )
            }
          >
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                tabIndex={mode === m ? 0 : -1}
                onClick={() => pick(m)}
              >
                {ACCESS[m].label}
              </button>
            ))}
          </div>
          <p className={"ui-atc-hint m-0 text-[12px] leading-[18px]"}>
            {ACCESS[mode].text(agentName, t.name)}
          </p>
        </section>

        <section className={"ui-atc-section grid gap-1.5"}>
          <h3
            className={
              "ui-atc-label flex gap-1.5 m-0 text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--ui-shell-muted)]"
            }
          >
            History
          </h3>
          <p className={"ui-atc-facts text-[13px] leading-5"}>
            {stats.calls ? (
              <>
                <span className={"ui-atc-num tabular-nums"}>{facts}</span> {rangeText}
              </>
            ) : (
              `No calls ${rangeText}.`
            )}
          </p>
          {calls.length > 0 && (
            <ul className={"ui-atc-list grid gap-0.5 p-0 list-none"}>
              {calls.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className={
                      "ui-atc-row flex items-center gap-2.5 w-full h-9 text-[13px] text-left"
                    }
                    aria-label={`${when(c.at, now)}, ${CALL_STATE[c.status]}, ${argLine(c.input)}`}
                    onClick={() => onPick(c.id)}
                  >
                    <span
                      className={"ui-atc-row__glyph grid flex-none place-items-center w-4"}
                      data-status={c.status}
                      aria-hidden="true"
                    >
                      <Glyph status={c.status} />
                    </span>
                    <span
                      className={
                        "ui-atc-row__name flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                      }
                      title={argLine(c.input)}
                      dir="auto"
                    >
                      {summaryOf(c)}
                    </span>
                    <span
                      className={
                        "ui-atc-row__meta flex-none max-w-[40%] overflow-hidden text-[12px] whitespace-nowrap text-ellipsis [color:var(--ui-shell-muted)] ui-atc-num tabular-nums"
                      }
                    >
                      {ago(c.at, now)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {stats.calls > calls.length && (
            <button
              type="button"
              className={
                "ui-atc-link-btn inline-flex items-center gap-1 [justify-self:start] h-6 ml-3.5 py-0 px-2 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[12px] font-medium [color:var(--ui-shell-text)]"
              }
              onClick={onShowAll}
            >
              All {number0.format(stats.calls)} calls in the table
              <Icon icon={ArrowDown01Icon} size={12} />
            </button>
          )}
        </section>

        <details className={"ui-atc-details"}>
          <summary>
            <Icon icon={ArrowRight01Icon} size={12} />
            Technical details
          </summary>
          <dl className={"ui-atc-kv grid m-0"}>
            <div>
              <dt>Function</dt>
              <dd>
                <code>{t.fn}</code>
              </dd>
            </div>
            <div>
              <dt>Source</dt>
              <dd>{t.source}</dd>
            </div>
          </dl>
          {!!t.params?.length && (
            <ul className={"ui-atc-params grid m-0 p-0 list-none"} aria-label="Parameters">
              {t.params.map((p) => (
                <li key={p.name}>
                  <code>{p.name}</code>
                  <span>{p.type}</span>
                  {p.required && (
                    <span className={"ui-atc-params__req ml-auto text-[11px]"}>required</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </details>
      </div>
      <footer className={"ui-atc-panel__foot flex-none flex items-center min-h-[52px]"}>
        {confirm ? (
          <div
            className={"ui-atc-confirm grid gap-2 w-full text-[13px] leading-5"}
            role="group"
            aria-label={`Disconnect ${t.name}?`}
          >
            <span>
              Disconnect {t.name}? {agentName} loses access; past calls stay.
            </span>
            <span className={"ui-atc-note__actions flex justify-end gap-1.5"}>
              <button
                type="button"
                className={
                  "ui-atc-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease]"
                }
                onClick={() => setConfirm(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={
                  "ui-atc-btn inline-flex items-center justify-center gap-1.5 h-7 py-0 px-2.5 [border-radius:calc(var(--ui-radius,_7px)_-_1px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] text-[13px] font-medium [color:var(--ui-shell-ink)] whitespace-nowrap [transition:box-shadow_140ms_ease,_background-color_140ms_ease,_filter_140ms_ease] ui-atc-btn--danger"
                }
                onClick={onDisconnect}
                autoFocus
              >
                Disconnect
              </button>
            </span>
          </div>
        ) : (
          <button
            type="button"
            className={
              "ui-atc-link-btn inline-flex items-center gap-1 [justify-self:start] h-6 ml-3.5 py-0 px-2 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[12px] font-medium [color:var(--ui-shell-text)] ui-atc-link-btn--danger"
            }
            title={`Disconnect ${t.name}`}
            onClick={() => setConfirm(true)}
          >
            <Icon icon={Plug01Icon} size={13} />
            <span>Disconnect {t.name}</span>
          </button>
        )}
      </footer>
    </Panel>
  );
}

const summaryOf = (c: AtcCall) => {
  const i = c.input ?? {};
  const v =
    i.text ??
    i.query ??
    i.url ??
    i.path ??
    i.title ??
    i.station_id ??
    i.payment_id ??
    i.subject ??
    Object.values(i)[0];
  return v === undefined ? "–" : String(v);
};

function ToolPicker({
  agent,
  tools,
  catalog,
  onConnect,
  onDisconnect,
  onClose,
}: {
  agent: AtcAgent;
  tools: AtcTool[];
  catalog: AtcTool[];
  onConnect: (t: AtcTool) => void;
  onDisconnect: (t: AtcTool) => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const has = new Set(tools.map((t) => t.id));

  const [items] = useState<Integration[]>(() =>
    catalog.map((t) => ({
      id: t.id,
      name: t.name,
      domain: t.source,
      category: t.source.split(" · ")[0],
      description: t.description,
      features: t.features ?? [t.description],
      icon: <ToolGlyph tool={t} size={20} />,
      tile: "#ffffff",
      connected: has.has(t.id),
    })),
  );
  useEffect(() => {
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>("input")?.focus());
  }, []);
  return (
    <div
      className={"ui-atc-overlay absolute inset-0 z-20 grid place-items-center p-6"}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={box}
        className={"ui-atc-picker max-h-full overflow-auto rounded-[14px]"}
        role="dialog"
        aria-modal="true"
        aria-label={`Connect a tool to ${agent.name}`}
        onKeyDown={trapTab}
      >
        <IntegrationPicker
          integrations={items}
          appName={agent.name}
          appIcon={<AgentMark id={agent.id} />}
          defaultSelected={items.find((i) => !i.connected)?.id}
          labels={{ title: "Tools", search: "Search tools" }}
          action="connect"
          onToggle={(id, on) => {
            const t = catalog.find((x) => x.id === id);
            if (t) (on ? onConnect : onDisconnect)(t);
          }}
          onBack={onClose}
          onClose={onClose}
        />
      </div>
    </div>
  );
}

function CallPanel({
  panelRef,
  call: c,
  tool: t,
  now,
  sheet,
  onTool,
  onResolve,
  onCopy,
  onClose,
}: {
  panelRef: RefObject<HTMLElement | null>;
  call: AtcCall;
  tool?: AtcTool;
  now: number;
  sheet: boolean;
  onTool: (id: string) => void;
  onResolve: (c: AtcCall, answer: "approve" | "reject") => void;
  onCopy: (text: string) => void;
  onClose: () => void;
}) {
  const input = JSON.stringify(c.input ?? {}, null, 2);
  return (
    <Panel
      panelRef={panelRef}
      onClose={onClose}
      sheet={sheet}
      mark={t ? <ToolGlyph tool={t} size={16} /> : null}
      title={t?.name ?? c.tool}
      sub={`${t?.fn ?? c.tool} · ${when(c.at, now)}`}
      chip={<Chip status={c.status} label={CALL_STATE[c.status]} />}
      label="Close call panel"
    >
      <div
        className={"ui-atc-panel__body flex gap-4 min-h-0 overflow-y-auto"}
        tabIndex={0}
        aria-label="Call details"
      >
        {c.status === "waiting" && <AskNote call={c} tool={t} onResolve={onResolve} />}
        {c.error && (
          <div className={"ui-atc-note grid gap-2.5"} data-tone="error">
            <span className={"ui-atc-note__text flex gap-2 text-[13px] leading-5"}>
              <Icon icon={Alert02Icon} size={14} />
              <span dir="auto">{c.error}</span>
            </span>
          </div>
        )}
        <dl className={"ui-atc-stats grid grid-cols-2 m-0"}>
          <div>
            <dt>Duration</dt>
            <dd className={"ui-atc-num tabular-nums"}>{lasted(c, now)}</dd>
          </div>
          <div title="Tokens the result added to the agent's context">
            <dt>Tokens</dt>
            <dd className={"ui-atc-num tabular-nums"}>
              {c.tokens === undefined ? "–" : tokens(c.tokens)}
            </dd>
          </div>
          <div>
            <dt>Started</dt>
            <dd className={"ui-atc-num tabular-nums"} title={new Date(c.at).toLocaleString()}>
              {ago(c.at, now)}
            </dd>
          </div>
          <div>
            <dt>Run</dt>
            <dd className={"ui-atc-mono"} title={c.run}>
              {c.run ?? "–"}
            </dd>
          </div>
        </dl>
        <section className={"ui-atc-section grid gap-1.5"}>
          <h3
            className={
              "ui-atc-label flex gap-1.5 m-0 text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--ui-shell-muted)] ui-atc-label--bar"
            }
          >
            Input
            <button
              type="button"
              className={"ui-atc-copy grid place-items-center w-[22px] h-[22px]"}
              aria-label="Copy the input"
              title="Copy"
              onClick={() => onCopy(input)}
            >
              <Icon icon={Copy01Icon} size={13} />
            </button>
          </h3>
          <pre
            className={
              "ui-atc-code max-h-[260px] m-0 py-2.5 px-3 [border-radius:calc(var(--ui-radius-lg,_10px)_-_2px)] [background:var(--atc-field)] [box-shadow:inset_0_0_0_0.5px_var(--ui-shell-line)] [font-family:var(--mono)] text-[12px] leading-[18px] whitespace-pre-wrap [color:var(--ui-shell-ink)]"
            }
            dir="ltr"
          >
            {input}
          </pre>
        </section>
        <section className={"ui-atc-section grid gap-1.5"}>
          <h3
            className={
              "ui-atc-label flex gap-1.5 m-0 text-[10px] font-medium leading-4 [letter-spacing:0.5px] uppercase [color:var(--ui-shell-muted)] ui-atc-label--bar"
            }
          >
            Output
            {c.output && (
              <button
                type="button"
                className={"ui-atc-copy grid place-items-center w-[22px] h-[22px]"}
                aria-label="Copy the output"
                title="Copy"
                onClick={() => onCopy(c.output!)}
              >
                <Icon icon={Copy01Icon} size={13} />
              </button>
            )}
          </h3>
          {c.output ? (
            <pre
              className={
                "ui-atc-code max-h-[260px] m-0 py-2.5 px-3 [border-radius:calc(var(--ui-radius-lg,_10px)_-_2px)] [background:var(--atc-field)] [box-shadow:inset_0_0_0_0.5px_var(--ui-shell-line)] [font-family:var(--mono)] text-[12px] leading-[18px] whitespace-pre-wrap [color:var(--ui-shell-ink)] ui-atc-code--out"
              }
              dir="auto"
            >
              {c.output}
            </pre>
          ) : (
            <p className={"ui-atc-hint m-0 text-[12px] leading-[18px]"}>
              {c.status === "running"
                ? "Waiting for the result…"
                : c.status === "waiting"
                  ? "Runs once someone approves it."
                  : c.status === "rejected"
                    ? "Rejected – it never ran."
                    : "Nothing came back."}
            </p>
          )}
        </section>
        {t && (
          <button
            type="button"
            className={
              "ui-atc-link-btn inline-flex items-center gap-1 [justify-self:start] h-6 ml-3.5 py-0 px-2 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[12px] font-medium [color:var(--ui-shell-text)]"
            }
            onClick={() => onTool(t.id)}
          >
            All calls to {t.name}
            <Icon icon={ArrowRight01Icon} size={12} />
          </button>
        )}
      </div>
    </Panel>
  );
}
