"use client";

import { useRef, useState } from "react";
import BubbleChatIcon from "@hugeicons/core-free-icons/BubbleChatIcon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import Folder01Icon from "@hugeicons/core-free-icons/Folder01Icon";
import Globe02Icon from "@hugeicons/core-free-icons/Globe02Icon";
import Notification03Icon from "@hugeicons/core-free-icons/Notification03Icon";
import Plug01Icon from "@hugeicons/core-free-icons/Plug01Icon";
import PencilEdit02Icon from "@hugeicons/core-free-icons/PencilEdit02Icon";
import PlayCircleIcon from "@hugeicons/core-free-icons/PlayCircleIcon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import TableIcon from "@hugeicons/core-free-icons/TableIcon";
import {
  WorkspaceConversationScreen,
  type WorkspaceConversationScreenProps,
  type ThreadMessage,
} from "./workspace-conversation";
import type { WorkspaceShellScreenProps, ShellArtifact, ShellChat } from "./workspace-shell";
import { defaultModels } from "@voidmix/ui/components/chat-composer";

const rail: NonNullable<WorkspaceShellScreenProps["rail"]> = {
  items: [
    { label: "Chats", icon: BubbleChatIcon },
    { label: "Tasks", icon: CheckListIcon },
    { label: "Runs", icon: PlayCircleIcon },
    { label: "Folders", icon: Folder01Icon },
    { label: "Integrations", icon: Plug01Icon },
  ],
  bottom: [
    { label: "Notifications", icon: Notification03Icon, count: 2 },
    { label: "Settings", icon: Settings01Icon },
  ],
  active: "Chats",
};

const title = "Choose returnable crates for the archive";
const projects = ["Traveling archive", "Digitization", "Procurement"];
const nav: WorkspaceShellScreenProps["nav"] = [{ label: "New chat", icon: PencilEdit02Icon }];
const chats: ShellChat[] = [
  { id: "crate-spec", title, folder: "Traveling archive" },
  { id: "intake", title: "Write a receiving checklist", folder: "Traveling archive" },
  { id: "route", title: "Book the eastern circuit", folder: "Traveling archive", pinned: true },
  { id: "scan", title: "Prioritize oversized plans", folder: "Digitization" },
  { id: "vendor", title: "Compare vendor return windows", folder: "Procurement", unread: true },
  { id: "insurance", title: "Confirm loan coverage limits", folder: "Procurement" },
];

const comparison = "crate-comparison.csv";
const fieldNotes = "route-notes.md";
const artifacts: Record<string, ShellArtifact> = {
  [comparison]: {
    updated: "09:04",
    table: [
      ["Option", "Count", "Weight loaded", "Hire cost", "Return window"],
      ["Spar 40", "8", "16 kg each", "£280", "14 days"],
      ["Birch 60", "6", "24 kg each", "£246", "7 days"],
      ["Stack 80", "5", "29 kg each", "£260", "10 days"],
    ],
  },
  [fieldNotes]: {
    updated: "09:06",
    doc: {
      title: "Receiving constraints",
      paragraphs: [
        "Three reading rooms share the same set of archival plans on a nine-day circuit.",
      ],
      bullets: [
        "Stair-only access at the first two venues. Receiving can lift up to 18 kg per unit.",
        "Borrowers have a single return slot on day twelve.",
        "Each crate needs a numbered manifest and space for return labels.",
      ],
    },
  },
};

const minute = 60_000;
const openedAt = Date.UTC(2026, 8, 16, 9, 0);
const start: ThreadMessage[] = [
  {
    id: "u1",
    role: "user",
    at: openedAt,
    text: "We have 32 portfolios to move through three reading rooms. Compare the hire crates against the receiving notes and the return date.",
  },
  {
    id: "a1",
    role: "agent",
    at: openedAt + 6_400,
    parts: [
      {
        kind: "tools",
        id: "t1",
        tools: [
          {
            id: "s1",
            label: "Matched crate dimensions to the 32 portfolios",
            icon: Search01Icon,
            status: "done",
            ms: 2_600,
          },
          {
            id: "s2",
            label: "Checked the three receiving notes",
            icon: Globe02Icon,
            status: "done",
            ms: 2_100,
          },
          {
            id: "s3",
            label: "Compared loaded weights and return windows",
            icon: TableIcon,
            status: "done",
            ms: 1_700,
          },
        ],
      },
      {
        kind: "text",
        text: "The eight Spar 40 crates fit the route. Each will weigh about 16 kg loaded, and the 14-day hire leaves two days to collect them after the last return slot.",
      },
      {
        kind: "text",
        text: "Birch is £34 cheaper, but it misses the 18 kg receiving limit and its hire expires before the circuit ends. The comparison sheet shows the trade-offs.",
      },
      { kind: "artifacts", names: [comparison, fieldNotes] },
    ],
  },
  {
    id: "u2",
    role: "user",
    at: openedAt + 3 * minute,
    text: "How should the receiving team identify what stays at each venue?",
  },
  {
    id: "a2",
    role: "agent",
    at: openedAt + 3 * minute + 7_000,
    parts: [
      {
        kind: "tools",
        id: "t2",
        tools: [
          {
            id: "s4",
            label: "Checked the venue handover sequence",
            icon: Search01Icon,
            status: "done",
            ms: 1_200,
          },
        ],
      },
      {
        kind: "text",
        text: "Use one manifest per crate, with both its destination and next pickup. Label the crates 01–08 and keep the same numbers on the seals and manifests.",
      },
    ],
  },
];

const reply = (id: string, text: string): ThreadMessage => ({
  id,
  role: "agent",
  at: Date.now(),
  streaming: true,
  parts: [
    {
      kind: "tools",
      id: `${id}-t`,
      tools: [
        {
          id: `${id}-s`,
          label: `Checked the crate comparison for “${text.slice(0, 48)}${text.length > 48 ? "…" : ""}”`,
          icon: Search01Icon,
          status: "done",
          ms: 1_300,
        },
      ],
    },
    {
      kind: "text",
      text: "The route notes give us two firm limits: 18 kg per crate and collection on day twelve. The Spar 40 option meets both. Flag anything that changes the route before booking the hire.",
    },
  ],
});

export type ConversationLibraryScreenProps = Pick<
  WorkspaceConversationScreenProps,
  "onNavigate" | "user" | "workspace" | "className" | "loading"
> & {
  empty?: boolean;
};

const noMessages: ThreadMessage[] = [];
const noArtifacts: Record<string, ShellArtifact> = {};
const noOpen: string[] = [];
const openFiles = [comparison, fieldNotes];

export function ConversationLibraryScreen({
  empty: emptyProp,
  ...props
}: ConversationLibraryScreenProps) {
  const empty = !!emptyProp && !props.loading;
  const [messages, setMessages] = useState(start);
  const n = useRef(0);
  return (
    <WorkspaceConversationScreen
      key={empty ? "empty" : "data"}
      workspace="Common Archive"
      {...props}
      rail={rail}
      nav={nav}
      groups={undefined}
      chats={empty ? [] : chats}
      projects={projects}
      active={empty ? undefined : title}
      defaultPanelOpen={!empty}
      empty={empty}
      messages={empty ? noMessages : messages}
      models={defaultModels}
      running={{ running: 0, needs: 0 }}
      decisions={[]}
      artifacts={empty ? noArtifacts : artifacts}
      openArtifacts={empty ? noOpen : openFiles}
      labels={{
        title: empty ? "New chat" : title,
        orchestrator: "Assistant",
        placeholder: "Ask about the route or the comparison…",
      }}
      onSend={(text, attachments) => {
        if (empty) return;
        const id = `m${++n.current}`;
        setMessages((m) => [
          ...m,
          { id: `${id}-u`, role: "user", at: Date.now(), text, attachments },
        ]);
        window.setTimeout(() => setMessages((m) => [...m, reply(id, text)]), 700);
        window.setTimeout(
          () =>
            setMessages((m) =>
              m.map((x) => (x.id === id && x.role === "agent" ? { ...x, streaming: false } : x)),
            ),
          3_200,
        );
      }}
    />
  );
}
