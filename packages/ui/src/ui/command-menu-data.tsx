"use client";

import { useId, type ReactNode } from "react";
import { SlackLogo, GmailLogo, ClickUpLogo } from "../internal/chat-logos";
import { HubSpotLogo } from "../internal/integration-logos";

export type Command = {
  id: string;
  label: string;
  hint?: string;
  icon?: ReactNode;
  logo?: ReactNode;
  keys?: string[];
  keywords?: string;
};

export type CommandGroup = { id: string; label: string; commands: Command[] };

const Glyph = ({ d }: { d: string }) => (
  <svg
    viewBox="0 0 24 24"
    className="block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1] [&_path]:[vector-effect:non-scaling-stroke]"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
const icons = {
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0M19 8v4M17 10h4",
  inbox: "M4 13l2.5-8h11L20 13v6H4zM4 13h4.5a3.5 3.5 0 0 0 7 0H20",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7 7 0 0 1-1.7 1L15 20.5h-4l-.4-2.1a7 7 0 0 1-1.7-1l-1.9.7-2-3.4 1.6-1.2a7 7 0 0 1 0-3l-1.6-1.2 2-3.4 1.9.7a7 7 0 0 1 1.7-1L11 3.5h4l.4 2.1a7 7 0 0 1 1.7 1l1.9-.7 2 3.4-1.6 1.2a7 7 0 0 1 0 3z",
  moon: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01",
  upload: "M12 16V4M7 9l5-5 5 5M5 20h14",
  chart: "M5 20V10M12 20V4M19 20v-7",
};

const useSvgId = () => "lg" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

export const SparkTile = () => {
  const id = useSvgId();
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-spark`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#7C5CFF" />
          <stop offset="1" stopColor="#2F9BFF" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id}-spark)`}
        d="M12 2.5c.6 3.9 2.1 6.4 4.4 7.6 1.1.6 2.4.9 4.1 1.1v1.6c-4.6.6-7.3 3-8.5 8.7h-1.6c-.6-3.9-2.1-6.4-4.4-7.6-1.1-.6-2.4-.9-4.1-1.1v-1.6c4.6-.6 7.3-3 8.5-8.7z"
      />
    </svg>
  );
};

const CalendarLogo = () => (
  <svg viewBox="0 0 24 24" fill="#4285F4" aria-hidden="true">
    <path d="M18.316 5.684H24v12.632h-5.684V5.684zM5.684 24h12.632v-5.684H5.684V24zM18.316 5.684V0H1.895A1.894 1.894 0 0 0 0 1.895v16.421h5.684V5.684h12.632zm-7.207 6.25v-.065c.272-.144.5-.349.687-.617s.279-.595.279-.982c0-.379-.099-.72-.3-1.025a2.05 2.05 0 0 0-.832-.714 2.703 2.703 0 0 0-1.197-.257c-.6 0-1.094.156-1.481.467-.386.311-.65.671-.793 1.078l1.085.452c.086-.249.224-.461.413-.633.189-.172.445-.257.767-.257.33 0 .602.088.816.264a.86.86 0 0 1 .322.703c0 .33-.12.589-.36.778-.24.19-.535.284-.886.284h-.567v1.085h.633c.407 0 .748.109 1.02.327.272.218.407.499.407.843 0 .336-.129.614-.387.832s-.565.327-.924.327c-.351 0-.651-.103-.897-.311-.248-.208-.422-.502-.521-.881l-1.096.452c.178.616.505 1.082.977 1.401.472.319.984.478 1.538.477a2.84 2.84 0 0 0 1.293-.291c.382-.193.684-.458.902-.794.218-.336.327-.72.327-1.149 0-.429-.115-.797-.344-1.105a2.067 2.067 0 0 0-.881-.689zm2.093-1.931l.602.913L15 10.045v5.744h1.187V8.446h-.827l-2.158 1.557zM22.105 0h-3.289v5.184H24V1.895A1.894 1.894 0 0 0 22.105 0zm-3.289 23.5l4.684-4.684h-4.684V23.5zM0 22.105C0 23.152.848 24 1.895 24h3.289v-5.184H0v3.289z" />
  </svg>
);
const NotionLogo = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" />
  </svg>
);

export const defaultGroups: CommandGroup[] = [
  {
    id: "suggestions",
    label: "Suggestions",
    commands: [
      {
        id: "email",
        label: "Write an email",
        hint: "Gmail",
        logo: <GmailLogo />,
        keywords: "mail send compose",
      },
      {
        id: "ask",
        label: "Ask assistant",
        hint: "Summaries, drafts, answers",
        logo: <SparkTile />,
        keywords: "ai chat question",
      },
      {
        id: "task",
        label: "Create a task",
        hint: "ClickUp",
        logo: <ClickUpLogo />,
        keywords: "todo issue",
      },
      {
        id: "crm",
        label: "Add contact to CRM",
        hint: "HubSpot",
        logo: <HubSpotLogo />,
        keywords: "lead deal company",
      },
      {
        id: "meet",
        label: "Schedule a meeting",
        hint: "Google Calendar",
        logo: <CalendarLogo />,
        keywords: "call invite event",
      },
    ],
  },
  {
    id: "share",
    label: "Share",
    commands: [
      {
        id: "slack",
        label: "Post an update",
        hint: "#team-updates",
        logo: <SlackLogo />,
        keywords: "message channel",
      },
      {
        id: "notion",
        label: "Save as page",
        hint: "Notion · Meeting notes",
        logo: <NotionLogo />,
        keywords: "doc wiki",
      },
    ],
  },
  {
    id: "general",
    label: "General",
    commands: [
      { id: "new-doc", label: "New document", icon: <Glyph d={icons.doc} />, keys: ["N"] },
      { id: "invite", label: "Invite teammates", icon: <Glyph d={icons.person} />, keys: ["I"] },
      { id: "upload", label: "Upload files", icon: <Glyph d={icons.upload} />, keys: ["U"] },
      {
        id: "theme",
        label: "Switch to dark mode",
        icon: <Glyph d={icons.moon} />,
        keywords: "theme appearance light",
        keys: ["⇧", "D"],
      },
    ],
  },
  {
    id: "go",
    label: "Go to",
    commands: [
      { id: "home", label: "Home", icon: <Glyph d={icons.home} />, keys: ["G", "H"] },
      { id: "inbox", label: "Inbox", icon: <Glyph d={icons.inbox} />, keys: ["G", "I"] },
      { id: "reports", label: "Reports", icon: <Glyph d={icons.chart} />, keys: ["G", "R"] },
      { id: "settings", label: "Settings", icon: <Glyph d={icons.gear} />, keys: ["G", "S"] },
      { id: "help", label: "Help & feedback", icon: <Glyph d={icons.help} />, keys: ["?"] },
    ],
  },
];
