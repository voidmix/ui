"use client";

import "./new-conversation.css";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import { ThinkingState, type ThinkingStep } from "@voidmix/ui/components/thinking-state";
import type { IconSvgElement } from "@hugeicons/react";
import AiBrain01Icon from "@hugeicons/core-free-icons/AiBrain01Icon";
import AiMagicIcon from "@hugeicons/core-free-icons/AiMagicIcon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import FolderOpenIcon from "@hugeicons/core-free-icons/FolderOpenIcon";
import Globe02Icon from "@hugeicons/core-free-icons/Globe02Icon";
import PencilEdit02Icon from "@hugeicons/core-free-icons/PencilEdit02Icon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import ArrowUp02Icon from "@hugeicons/core-free-icons/ArrowUp02Icon";
import ChartColumnIcon from "@hugeicons/core-free-icons/ChartColumnIcon";
import File01Icon from "@hugeicons/core-free-icons/File01Icon";
import Image01Icon from "@hugeicons/core-free-icons/Image01Icon";
import Mic01Icon from "@hugeicons/core-free-icons/Mic01Icon";
import Plug01Icon from "@hugeicons/core-free-icons/Plug01Icon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import Table01Icon from "@hugeicons/core-free-icons/Table01Icon";
import Telescope01Icon from "@hugeicons/core-free-icons/Telescope01Icon";
import UserAdd01Icon from "@hugeicons/core-free-icons/UserAdd01Icon";
import { TranslucentFolder } from "@voidmix/ui/illustrations/translucent-folder";
import {
  WorkspaceShellScreen,
  Dropdown,
  Icon,
  defaultProjects,
  type WorkspaceShellScreenProps,
} from "./workspace-shell";
import { recentChats } from "./internal/recent-chats";
import { studioChats, studioProjects } from "./internal/repair-studio";
import { SlackLogo, GmailLogo, ClickUpLogo } from "../../../../packages/ui/src/internal/chat-logos";

type NavItem = { label: string; icon: IconSvgElement };

const suggestions: NavItem[][] = [
  [
    { label: "Write a workshop brief", icon: File01Icon },
    { label: "Compare intake data", icon: Table01Icon },
    { label: "Research local partners", icon: Telescope01Icon },
  ],
  [{ label: "Chart common repairs", icon: ChartColumnIcon }],
];

export type NewConversationScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "user" | "className"
> & {
  title?: ReactNode;
  below?: ReactNode;
};

export { recentChats };

function replyFor(prompt: string): ChatReply {
  if (/brief|document|write/i.test(prompt))
    return {
      steps: [
        { kind: "step", label: "Reading the request" },
        { kind: "step", label: "Checking the workshop notes" },
        { kind: "step", label: "Outlining the brief" },
      ],
      paragraphs: [
        "Start with a five-minute fix people can repeat at home. The torn strap and loose buckle were the most common workshop repairs.",
        "The brief should cover the tools each station needs, a one-line accessibility note, and the schedule for the two practice sessions.",
      ],
    };
  if (/research|partner/i.test(prompt))
    return {
      steps: [
        { kind: "step", label: "Opening the partner checklist" },
        { kind: "step", label: "Comparing venue capacity and hours" },
      ],
      paragraphs: [
        "Maple Cycle has an evening opening and space for eight people. Bench Room has a larger table and can host the Saturday session.",
        "Both stores need an equipment list before they can confirm. Use the same checklist so each host knows what the studio is bringing.",
      ],
    };
  if (/table|data|chart/i.test(prompt))
    return {
      steps: [
        { kind: "step", label: "Reading the intake summary" },
        { kind: "step", label: "Grouping requests by repair" },
      ],
      paragraphs: [
        "Of the 46 intake notes, 21 describe a torn strap, 14 a loose buckle, and 11 a split seam.",
        "Set up two stations for the common repairs and keep a seam kit at the welcome desk.",
      ],
    };
  return {
    steps: [
      { kind: "step", label: "Reading your message" },
      { kind: "step", label: "Checking Repair Week and Workshop notes" },
    ],
    paragraphs: [
      `To turn “${prompt}” into a workshop task, start by choosing an audience and the repair they should leave knowing how to do.`,
      "Decide which tool station owns it, then add one example and a session date to the brief.",
    ],
  };
}

export function NewConversationScreen({ title, below, ...props }: NewConversationScreenProps) {
  const [phase, setPhase] = useState<"start" | "leaving" | "chat">("start");
  const chat = useChatThread(replyFor);
  const slot = useRef<HTMLDivElement>(null);
  const from = useRef<DOMRect | null>(null);
  const thread = useRef<HTMLDivElement>(null);

  const send = (text: string) => {
    if (phase !== "start") return chat.send(text);
    from.current = slot.current?.getBoundingClientRect() ?? null;
    setPhase("leaving");
    window.setTimeout(() => {
      setPhase("chat");
      chat.send(text);
    }, 180);
  };

  useLayoutEffect(() => {
    const el = slot.current;
    if (phase !== "chat" || !el || !from.current) return;
    const to = el.getBoundingClientRect();

    const scale = to.width / el.offsetWidth || 1;
    const dy = (from.current.top - to.top) / scale;
    from.current = null;
    el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], {
      duration: 720,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
  }, [phase]);

  return (
    <WorkspaceShellScreen
      active="New chat"
      chats={studioChats}
      projects={studioProjects}
      workspace="Repair Studio"
      {...props}
    >
      <button
        type="button"
        className={
          "ui-as-invite absolute top-2 right-2 flex items-center gap-1.5 h-7 rounded-[8px] text-[12.5px]"
        }
      >
        <Icon icon={UserAdd01Icon} size={14} />
        Invite people
      </button>

      <section
        className={"ui-as-start flex flex-col items-center justify-center min-h-full"}
        data-phase={phase}
      >
        {phase === "chat" && (
          <div ref={thread} className={"ui-as-start__thread flex-1 w-full min-h-0 overflow-y-auto"}>
            <div className={"ui-as-start__column flex flex-col gap-[22px] max-w-[672px]"}>
              <ChatMessages
                messages={chat.messages}
                name="Assistant"
                scroller={thread}
                onDone={chat.finish}
              />
            </div>
          </div>
        )}
        {phase !== "chat" && (
          <h1
            className={
              "ui-as-start__title m-0 text-[28px] leading-[34px] font-medium text-center text-balance"
            }
          >
            {title ?? "What are we fixing today?"}
          </h1>
        )}
        <div ref={slot} className={"ui-as-start__composer w-full mt-[30px]"}>
          <Composer
            onSend={send}
            busy={chat.busy}
            placeholder={phase === "chat" ? "Reply…" : undefined}
          />
        </div>
        {phase !== "chat" && suggestions.some((row) => row.length > 0) && (
          <div className={"ui-as-chips grid gap-[7px] mt-[18px]"}>
            {suggestions.map((row, i) => (
              <div key={i} className={"ui-as-chips__row flex flex-wrap justify-center gap-2"}>
                {row.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    className={
                      "ui-as-chip flex items-center gap-[7px] max-w-full h-8 rounded-[16px] text-[12px]"
                    }
                    title={s.label}
                    onClick={() => send(s.label)}
                  >
                    <Icon icon={s.icon} size={15} />
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
        {phase !== "chat" && below && <div className="mt-6 w-full">{below}</div>}
      </section>
    </WorkspaceShellScreen>
  );
}

export type ChatReply = { steps: ThinkingStep[]; paragraphs: string[] };
export type ChatMessage =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "assistant"; reply: ChatReply };

export function useChatThread(replyFor: (prompt: string) => ChatReply) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const send = (text: string) => {
    if (busy || !text.trim()) return;
    const id = Date.now();
    setMessages((m) => [
      ...m,
      { id, role: "user", text },
      { id: id + 1, role: "assistant", reply: replyFor(text) },
    ]);
    setBusy(true);
  };
  return { messages, busy, send, finish: () => setBusy(false) };
}

export function ChatMessages({
  messages,
  name,
  scroller,
  onDone,
}: {
  messages: ChatMessage[];
  name: string;

  scroller: RefObject<HTMLElement | null>;
  onDone: () => void;
}) {
  const follow = () => {
    const el = scroller.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 160)
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };
  useEffect(follow, [messages.length]);

  return (
    <>
      {messages.map((m) =>
        m.role === "user" ? (
          <p
            key={m.id}
            className={
              "ui-as-msg-user self-end max-w-[80%] m-0 rounded-[16px] text-[14px] leading-[1.5] whitespace-pre-wrap wrap-anywhere"
            }
          >
            {m.text}
          </p>
        ) : (
          <Answer key={m.id} name={name} reply={m.reply} onGrow={follow} onDone={onDone} />
        ),
      )}
    </>
  );
}

function Answer({
  name,
  reply,
  onGrow,
  onDone,
}: {
  name: string;
  reply: ChatReply;
  onGrow: () => void;
  onDone: () => void;
}) {
  const [writing, setWriting] = useState(false);
  const [count, setCount] = useState(0);
  const words = reply.paragraphs.map((p) => p.split(" "));
  const total = words.reduce((n, w) => n + w.length, 0);

  useEffect(() => {
    if (!writing) return;
    const t = window.setInterval(() => setCount((c) => Math.min(c + 2, total)), 45);
    return () => window.clearInterval(t);
  }, [writing, total]);
  useEffect(() => {
    if (!writing) return;
    onGrow();
    if (count >= total) onDone();
  }, [count, writing]);

  let left = count;
  return (
    <div
      className={
        "ui-as-msg flex flex-col items-start gap-3 text-[14px] leading-[1.6] min-w-0 wrap-anywhere"
      }
    >
      <span className={"ui-as-msg__who flex items-center gap-2 font-medium"}>
        <span
          className={"ui-as-msg__avatar grid place-items-center w-[22px] h-[22px] rounded-[50%]"}
        >
          <Icon icon={AiBrain01Icon} size={12} />
        </span>
        {name}
      </span>
      <ThinkingState
        className="ui-as-msg__thinking"
        steps={reply.steps}
        stepMs={700}
        doneLabel="Ready"
        onDone={() => (setWriting(true), onGrow())}
      />
      {writing &&
        words.map((w, i) => {
          const shown = Math.max(0, Math.min(w.length, left));
          left -= w.length;
          return shown > 0 ? (
            <p key={i} className={"ui-as-msg__p max-w-full m-0"}>
              {w.slice(0, shown).join(" ")}
            </p>
          ) : null;
        })}
    </div>
  );
}

const models = [
  { name: "Auto", description: "Picks the best model for each task", icon: AiMagicIcon },
  { name: "Claude", description: "Thoughtful writing and code", icon: AiBrain01Icon },
  { name: "ChatGPT", description: "Quick answers for everyday tasks", icon: SparklesIcon },
  { name: "Gemini", description: "Long documents and research", icon: Telescope01Icon },
];
const pluginList = [
  { label: "Web search", description: "Look things up while answering", icon: Globe02Icon },
  { label: "Canvas", description: "Write and edit side by side", icon: PencilEdit02Icon },
  { label: "Image generation", description: "Create images from a prompt", icon: Image01Icon },
];

export function Composer({
  placeholder = "Help me brainstorm ideas for...",
  onSend,
  busy,
  className,
}: {
  placeholder?: string;

  onSend?: (text: string) => void;

  busy?: boolean;
  className?: string;
}) {
  const [text, setText] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [model, setModel] = useState(models[0]?.name ?? "");
  const [plugins, setPlugins] = useState<string[]>([]);
  const [folder, setFolder] = useState<string | null>(null);
  const [apps, setApps] = useState<string[]>(["Gmail"]);
  const [files, setFiles] = useState<string[]>([]);
  const [recording, setRecording] = useState(false);
  const toggleIn = (list: string[], item: string) =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

  useEffect(() => {
    if (!recording) return;
    const t = window.setTimeout(() => {
      setText((v) => (v ? v + " " : "") + "Draft a short update for the team about this week.");
      setRecording(false);
      field.current?.focus();
    }, 1800);
    return () => window.clearTimeout(t);
  }, [recording]);

  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 6 * 20)}px`;
  }, [text]);

  const submit = () => {
    if (!text.trim() || busy) return;
    onSend?.(text.trim());
    setText("");
    setFiles([]);
  };

  return (
    <form
      className={["ui-as-composer w-full p-1 rounded-[18px]", className].filter(Boolean).join(" ")}
      onSubmit={(e) => (e.preventDefault(), submit())}
    >
      <div className={"ui-as-composer__card rounded-[14px]"}>
        {files.length > 0 && (
          <div className={"ui-as-attachments flex flex-wrap gap-1.5"}>
            {files.map((f) => (
              <span key={f} className="ui-as-attachment" title={f}>
                <Icon icon={File01Icon} size={13} />
                <FileName name={f} />
                <button
                  type="button"
                  aria-label={`Remove ${f}`}
                  onClick={() => setFiles((list) => list.filter((x) => x !== f))}
                >
                  <Icon icon={Cancel01Icon} size={11} />
                </button>
              </span>
            ))}
          </div>
        )}
        <textarea
          ref={field}
          className={"ui-as-composer__field block w-full min-h-5 m-0 p-0 border-0 bg-transparent"}
          rows={1}
          value={text}
          placeholder={placeholder}
          aria-label="Message"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing &&
              e.nativeEvent.keyCode !== 229
            ) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <div className={"ui-as-composer__bar flex items-center gap-0.5"}>
          <button
            type="button"
            className={
              "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
            }
            aria-label="Add file"
            onClick={() => fileInput.current?.click()}
          >
            <Icon icon={PlusSignIcon} size={15} />
          </button>
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              const picked = [...(e.target.files ?? [])].map((f) => f.name);
              setFiles((list) => [...list, ...picked.filter((n) => !list.includes(n))]);
              e.target.value = "";
            }}
          />
          <Dropdown
            title="Plugins"
            items={pluginList.map((p) => ({
              label: p.label,
              description: p.description,
              icon: p.icon,
              checked: plugins.includes(p.label),
              onSelect: () => setPlugins((list) => toggleIn(list, p.label)),
            }))}
            trigger={({ open, toggle }) => (
              <button
                type="button"
                className={
                  "ui-as-ghost flex items-center gap-1.5 h-7 py-0 px-2 rounded-[8px] text-[12.5px] [color:var(--ui-shell-text)] [transition:background-color_140ms_ease]"
                }
                aria-expanded={open}
                data-active={plugins.length > 0 || undefined}
                onClick={toggle}
              >
                <Icon icon={Plug01Icon} size={14} />
                {plugins.length ? `Plugins · ${plugins.length}` : "Plugins"}
              </button>
            )}
          />
          <span className={"ui-as-composer__end flex items-center gap-1 min-w-0 ml-auto"}>
            {models.length > 0 && (
              <Dropdown
                align="end"
                title="Model"
                items={models.map((m) => ({
                  label: m.name,
                  description: m.description,
                  icon: m.icon,
                  checked: m.name === model,
                  onSelect: () => setModel(m.name),
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-as-ghost flex items-center gap-1.5 h-7 py-0 px-2 rounded-[8px] text-[12.5px] [color:var(--ui-shell-text)] [transition:background-color_140ms_ease] ui-as-ghost--model"
                    }
                    aria-expanded={open}
                    aria-haspopup="menu"
                    onClick={toggle}
                  >
                    <Icon
                      icon={models.find((m) => m.name === model)?.icon ?? AiMagicIcon}
                      size={14}
                    />
                    <span title={model}>{model}</span>
                    <Icon icon={ArrowDown01Icon} size={12} />
                  </button>
                )}
              />
            )}
            <button
              type="button"
              className={
                "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-as-mic"
              }
              aria-label={recording ? "Stop dictation" : "Dictate"}
              aria-pressed={recording}
              onClick={() => setRecording((r) => !r)}
            >
              <Icon icon={Mic01Icon} size={15} />
            </button>
            <button
              type="submit"
              className={
                "ui-as-send grid place-items-center w-[30px] h-[30px] ml-0.5 rounded-[50%]"
              }
              aria-label="Send"
              disabled={!text.trim() || busy}
            >
              <Icon icon={ArrowUp02Icon} size={15} />
            </button>
          </span>
        </div>
      </div>
      <div className="ui-as-composer__tray">
        {defaultProjects.length > 0 && (
          <Dropdown
            title="Work in a folder"
            items={[
              ...defaultProjects.map((name) => ({
                label: name,
                icon: FolderOpenIcon,
                checked: folder === name,
                onSelect: () => setFolder(folder === name ? null : name),
              })),
            ]}
            trigger={({ open, toggle }) => (
              <button
                type="button"
                className="ui-as-tray-link"
                aria-expanded={open}
                onClick={toggle}
              >
                <span className={"ui-as-tray-link__folder relative flex-none w-4 h-3.5"}>
                  <TranslucentFolder label="" />
                </span>
                <span title={folder ?? undefined}>{folder ?? "Work in a folder"}</span>
              </button>
            )}
          />
        )}
        <Dropdown
          align="end"
          title="Apps"
          items={["Gmail", "Slack", "ClickUp"].map((name) => ({
            label: name,
            description: apps.includes(name) ? "Connected" : "Not connected",
            checked: apps.includes(name),
            onSelect: () => setApps((list) => toggleIn(list, name)),
          }))}
          trigger={({ open, toggle }) => (
            <button
              type="button"
              className="ui-as-tray-link ui-as-tray-link--apps"
              aria-expanded={open}
              onClick={toggle}
            >
              Connect apps
              <span className={"ui-as-apps flex items-center gap-1.5"} aria-hidden="true">
                <GmailLogo />
                <SlackLogo />
                <ClickUpLogo />
              </span>
            </button>
          )}
        />
      </div>
    </form>
  );
}

function FileName({ name }: { name: string }) {
  const dot = name.lastIndexOf(".");

  const cut = Math.max(0, (dot > 0 ? dot : name.length) - 6);
  return (
    <span className={"ui-as-attachment__name flex min-w-0 whitespace-pre"}>
      <span>{name.slice(0, cut)}</span>
      {name.slice(cut)}
    </span>
  );
}
