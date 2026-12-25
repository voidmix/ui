"use client";

import "./parallel-run-conversation.css";
/*
 * AI Chat / Agent Run – a narrow chat on the left and the agents working on your prompt on the right, in a single file.
 * The sidebar starts folded. Write a prompt and the orchestrator takes it: it plans, starts its agents, and on a quiet dot
 * grid you watch each one work – its card shows its state and its steps as they happen, a light runs along the line to
 * every agent that's busy. When an agent gets stuck – an app that isn't connected, something it may only do with your
 * OK – it says so in the chat and on its card at the same time, with the same actions in both places: answer either and
 * both move on. Click a card for all its steps. Drag to pan, scroll or pinch to zoom, the toolbar fits it.
 * Mock run – replace it with your own events. Sits in the shared App Shell; icons from the Hugeicons free set.
 */

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Tabs } from "@animate-ui/react/primitives/base-ui/tabs";
import { Button as BaseButton } from "@base-ui/react/button";
import { motion, useReducedMotion } from "motion/react";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import File01Icon from "@hugeicons/core-free-icons/File01Icon";
import PencilEdit02Icon from "@hugeicons/core-free-icons/PencilEdit02Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { ChatComposer } from "@voidmix/ui/components/chat-composer";
import {
  WorkspaceShellScreen,
  Icon,
  Loading,
  Skeleton,
  type WorkspaceShellScreenProps,
  type ShellChat,
} from "./workspace-shell";
import { recentChats } from "./internal/recent-chats";

import { Button } from "@voidmix/ui/components/button";
import { AgentMark, AgentRunDiagram } from "./internal/agent-run-chat-diagram";
import {
  SAMPLE_PROMPT,
  freshAgents,
  partOne,
  partTwo,
  partTwoB,
  partThree,
  type ArAgent,
  type ArBlock,
  type ArMessage,
  type Beat,
} from "./internal/agent-run-chat-fixture";

export type {
  ArAgent,
  ArBlock,
  ArMessage,
  ArStatus,
  ArStep,
  ArStepState,
} from "./internal/agent-run-chat-fixture";

/* ---------- Screen ---------- */

export type ParallelRunConversationScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  /** The workspace in the sidebar */
  workspace?: string;
  /** The prompt the screen opens with – the sample run plays it (leave empty to start with an idle team) */
  prompt?: string;
  /** Called when a prompt is sent – start your run here */
  onPrompt?: (prompt: string) => void;
  /** Called when a block is answered, in the chat or on the card */
  onResolve?: (agent: string, block: string, action: string) => void;
  /** The chats in the sidebar */
  chats?: ShellChat[];
  /** Gray lines and cards while it loads */
  loading?: boolean;
  /** No run yet – the team waits, idle */
  empty?: boolean;
};

const TITLE = "Weekend reading-kit plan";

export function ParallelRunConversationScreen({
  workspace = "Library Dispatch",
  prompt = SAMPLE_PROMPT,
  onPrompt,
  onResolve,
  chats,
  loading = false,
  empty = false,
  ...props
}: ParallelRunConversationScreenProps) {
  const [agents, setAgents] = useState<ArAgent[]>(freshAgents);
  const [messages, setMessages] = useState<ArMessage[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [pane, setPane] = useState<"chat" | "run">("chat");
  const [writing, setWriting] = useState<{ id: string; shown: number } | null>(null);
  const [blockEvent, setBlockEvent] = useState<{ id: string } | null>(null);
  const panelId = useId();
  const chatPanelId = `${panelId}-chat`;
  const runPanelId = `${panelId}-run`;
  const reduced = useReducedMotion();
  const thread = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const runId = useRef(0);
  const connected = useRef(true);
  const resolved = useRef<Set<string>>(new Set());
  const byId = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const running = agents.some((a) => a.status === "running");
  const blocked = agents.find((a) => a.block);

  /* ----- The run: beats on timers; a block pauses it until it's answered ----- */
  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  const say = (text: string, extra: Partial<ArMessage> = {}) => {
    const id = `a${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
    setMessages((m) => [...m, { id, role: "assistant", text, ...extra }]);
    if (!reduced) setWriting({ id, shown: 0 });
  };
  const play = (beats: Beat[]) => {
    const my = runId.current;
    for (const b of beats)
      timers.current.push(
        window.setTimeout(() => {
          if (my !== runId.current) return;
          if ("say" in b && !("agent" in b))
            return say(b.say, { file: b.file, suggestions: b.suggestions });
          const id = (b as { agent: string }).agent;
          setAgents((list) =>
            list.map((a) => {
              if (a.id !== id) return a;
              if ("step" in b)
                return {
                  ...a,
                  status: a.status === "queued" || a.status === "idle" ? "running" : a.status,
                  steps: [...a.steps, { id: b.step, text: b.text, state: "running" }],
                };
              if ("done" in b)
                return {
                  ...a,
                  steps: a.steps.map((s) => (s.id === b.done ? { ...s, state: "done" } : s)),
                };
              if ("block" in b)
                return {
                  ...a,
                  status: b.block.tone === "error" ? "failed" : "blocked",
                  block: b.block,
                };
              return { ...a, status: b.status };
            }),
          );
          if ("block" in b) {
            say(b.say, { block: `${id}:${b.block.id}` });
            setBlockEvent({ id });
          }
        }, b.at),
      );
  };
  const start = (text: string) => {
    clear();
    runId.current += 1;
    connected.current = true;
    resolved.current.clear();
    setWriting(null);
    setBlockEvent(null);
    setAgents(freshAgents());
    setOpen(null);
    setMessages([{ id: `u${Date.now()}`, role: "user", text }]);
    onPrompt?.(text);
    play(partOne);
  };
  useEffect(() => {
    if (!loading && !empty && prompt) start(prompt);
    else {
      clear();
      setWriting(null);
      setBlockEvent(null);
      setOpen(null);
      setAgents(freshAgents());
      setMessages(
        empty
          ? [
              {
                id: "e0",
                role: "assistant",
                text: "Your agents are ready. Tell me what you need – I'll split it up, and you'll see each of them work on the right.",
                suggestions: [SAMPLE_PROMPT, "Check the Sunday returns"],
              },
            ]
          : [],
      );
    }
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, empty, prompt]);

  /** One answer, from the chat or the card – both move on */
  const resolve = (agentId: string, action: string) => {
    const a = byId.get(agentId);
    if (!a?.block) return;
    const block = a.block;
    const key = `${agentId}:${block.id}`;
    if (resolved.current.has(key)) return;
    resolved.current.add(key);
    const label = block.actions.find((x) => x.id === action)?.label ?? action;
    onResolve?.(agentId, block.id, action);
    setAgents((list) =>
      list.map((x) =>
        x.id !== agentId
          ? x
          : {
              ...x,
              status: "running",
              block: undefined,
              steps:
                action === "skip"
                  ? x.steps.map((s) => (s.state === "running" ? { ...s, state: "skipped" } : s))
                  : action === "review"
                    ? x.steps.map((s) =>
                        s.state === "running"
                          ? { ...s, text: "Saved as a draft – not sent", state: "skipped" }
                          : s,
                      )
                    : x.steps,
            },
      ),
    );
    // The answer shows on the block it answers – no extra message
    setMessages((m) =>
      m.map((x) => (x.block === `${agentId}:${block.id}` ? { ...x, resolved: label } : x)),
    );
    if (block.id === "b-hubspot") {
      connected.current = action === "connect";
      play(partTwo(connected.current));
    } else if (block.id === "b-rate") play(partTwoB(connected.current, action === "retry"));
    else play(partThree(action === "send"));
  };

  /* ----- The thread: words arrive a few at a time, the view follows ----- */
  useEffect(() => {
    const el = thread.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, writing]);
  useEffect(() => {
    if (!writing) return;
    const m = messages.find((x) => x.id === writing.id);
    if (!m || writing.shown >= m.text.split(" ").length) return setWriting(null);
    const t = window.setTimeout(
      () => setWriting((w) => (w ? { ...w, shown: w.shown + 3 } : w)),
      55,
    );
    return () => window.clearTimeout(t);
  }, [writing, messages]);

  const busy = !!writing || running;
  const last = messages[messages.length - 1];

  /** The block's buttons – the same in the chat and on the card */
  const actions = (agent: ArAgent, block: ArBlock, where: "chat" | "card"): ReactNode => (
    <span
      className="ui-cag-actions flex flex-wrap gap-1.5"
      role="group"
      aria-label={`${agent.name}: ${block.title}`}
    >
      {block.actions.map((x) => (
        <Button
          key={x.id}
          size="sm"
          variant={x.primary ? "primary" : "secondary"}
          className={where === "card" ? "h-6 gap-1 px-2 text-xs" : "h-7 gap-1.5 px-2.5 text-[13px]"}
          onClick={() => resolve(agent.id, x.id)}
          icon={x.icon && <Icon icon={x.icon} size={where === "card" ? 13 : 14} />}
        >
          {where === "card" && x.short ? x.short : x.label}
        </Button>
      ))}
    </span>
  );

  return (
    <WorkspaceShellScreen
      active={TITLE}
      chats={chats ?? [{ id: "kit-plan", title: TITLE, folder: "Distribution" }, ...recentChats]}
      sideCards={false}
      defaultCollapsed
      workspace={workspace}
      {...props}
    >
      <div className="ui-cag relative grid h-full min-h-0 overflow-hidden" data-pane={pane}>
        <h1 className="ui-cag-sr sr-only">{TITLE}</h1>
        <Tabs.Root
          value={pane}
          onValueChange={(value) => {
            if (value === "chat" || value === "run") setPane(value);
          }}
          className="contents"
        >
          <Tabs.List className="ui-cag-switch hidden" aria-label="View">
            <Tabs.Tab value="chat" aria-controls={chatPanelId}>
              Chat
            </Tabs.Tab>
            <Tabs.Tab value="run" aria-controls={runPanelId}>
              Agents
              {blocked && <i className="ui-cag-switch__dot" aria-label="Needs you" />}
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>

        {/* ---------- Chat ---------- */}
        <section
          id={chatPanelId}
          className="ui-cag-chat flex min-h-0 min-w-0 flex-col border-r border-border"
          aria-label="Chat"
        >
          <header className="ui-cag-chat__head flex h-12 flex-none items-center gap-2 border-b border-border pr-2.5 pl-4">
            <span className="ui-cag-mark grid size-6 flex-none place-items-center rounded-md bg-card shadow-xs">
              <AgentMark id="orch" busy={busy} />
            </span>
            <b>Assistant</b>
            <span className="ui-cag-chat__actions flex gap-0.5">
              <BaseButton
                type="button"
                className="ui-cag-icon relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-control text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50 [@media(pointer:coarse)]:size-9"
                aria-label="History"
                data-tip="History"
                disabled
              >
                <Icon icon={Clock01Icon} size={15} />
              </BaseButton>
              <BaseButton
                type="button"
                className="ui-cag-icon relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-control text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50 [@media(pointer:coarse)]:size-9"
                aria-label="New chat"
                data-tip="New chat"
                onClick={() => start(prompt || SAMPLE_PROMPT)}
              >
                <Icon icon={PencilEdit02Icon} size={15} />
              </BaseButton>
            </span>
          </header>
          <div
            ref={thread}
            className="ui-cag-thread flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-[18px] pb-3"
            aria-live="polite"
            aria-busy={busy || loading || undefined}
          >
            {loading ? (
              <Loading label="Loading the chat" className="ui-cag-skel grid gap-2.5">
                <Skeleton width={220} height={30} radius={12} />
                {[290, 250, 270, 160].map((w, i) => (
                  <Skeleton key={i} width={w} height={9} />
                ))}
              </Loading>
            ) : (
              messages.map((m) => {
                if (m.role === "user")
                  return (
                    <motion.div
                      key={m.id}
                      className="ui-cag-msg grid gap-2.5 text-[13px] leading-5 break-words text-foreground ui-cag-msg--user max-w-[85%] self-end justify-self-end rounded-[12px_12px_4px_12px] bg-muted px-3 py-2 wrap-anywhere"
                      dir="auto"
                      initial={reduced ? false : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.24 }}
                    >
                      {m.text}
                    </motion.div>
                  );
                const isWriting = writing?.id === m.id;
                const text = isWriting
                  ? m.text.split(" ").slice(0, writing!.shown).join(" ")
                  : m.text;
                const [agentId] = (m.block ?? "").split(":");
                const agent = m.block ? byId.get(agentId) : undefined;
                const live =
                  agent?.block && `${agent.id}:${agent.block.id}` === m.block
                    ? agent.block
                    : undefined;
                return (
                  <motion.div
                    key={m.id}
                    className="ui-cag-msg grid gap-2.5 text-[13px] leading-5 break-words text-foreground"
                    initial={reduced ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.24 }}
                  >
                    <p dir="auto">
                      {text}
                      {isWriting && (
                        <span
                          className="ui-cag-caret ml-0.5 inline-block h-[13px] w-1.5 rounded-[1px] bg-info align-[-2px]"
                          aria-hidden="true"
                        />
                      )}
                    </p>
                    {m.block && !isWriting && (
                      <div
                        className="ui-cag-block grid gap-2 rounded-panel bg-card px-3 pt-2.5 pb-3"
                        data-done={m.resolved ? "" : undefined}
                        data-tone={live?.tone}
                      >
                        <BaseButton
                          type="button"
                          className="ui-cag-block__who inline-flex min-w-0 cursor-pointer items-center gap-1.5 justify-self-start rounded-sm px-1 py-0.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                          onClick={() => (setOpen(agentId), setPane("run"))}
                        >
                          <AgentMark id={agentId} color={byId.get(agentId)?.color} />
                          {byId.get(agentId)?.name}
                          <Icon icon={ArrowRight01Icon} size={12} />
                        </BaseButton>
                        {live ? (
                          <>
                            <b>{live.title}</b>
                            {agent && actions(agent, live, "chat")}
                          </>
                        ) : (
                          <span className="ui-cag-block__done inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Icon icon={Tick02Icon} size={13} />
                            {m.resolved ?? "Answered"}
                          </span>
                        )}
                      </div>
                    )}
                    {m.file && !isWriting && (
                      <div className="ui-cag-file grid min-w-0 w-full max-w-60 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 justify-self-start rounded-panel bg-card py-2 pr-3 pl-2 text-left shadow-xs">
                        <span>
                          <Icon icon={File01Icon} size={16} />
                        </span>
                        <b>{m.file}</b>
                        <small>PDF</small>
                      </div>
                    )}
                    {m.suggestions && !isWriting && m === last && (
                      <ul className="ui-cag-next m-0 -ml-1.5 grid list-none p-0">
                        {m.suggestions.map((s) => (
                          <li key={s}>
                            <BaseButton type="button" onClick={() => start(s)}>
                              <Icon icon={ArrowRight01Icon} size={14} />
                              {s}
                            </BaseButton>
                          </li>
                        ))}
                      </ul>
                    )}
                  </motion.div>
                );
              })
            )}
          </div>
          <div className="ui-cag-composer flex-none px-3 pb-3">
            <ChatComposer
              placeholder="Ask anything or use / for commands…"
              tray={false}
              onSend={(t) => t.trim() && start(t.trim())}
            />
          </div>
        </section>

        <AgentRunDiagram
          agents={agents}
          blockEvent={blockEvent}
          blocked={blocked}
          loading={loading}
          open={open}
          setOpen={setOpen}
          pane={pane}
          panelId={runPanelId}
          prompt={messages.find((message) => message.role === "user")?.text}
          onRunAgain={() =>
            start(messages.find((message) => message.role === "user")?.text ?? SAMPLE_PROMPT)
          }
          renderActions={actions}
        />
      </div>
    </WorkspaceShellScreen>
  );
}
