"use client";

import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import SentIcon from "@hugeicons/core-free-icons/SentIcon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ComponentPropsWithoutRef, type FormEvent, type ReactNode, useState } from "react";
import { useControllableState } from "../hooks";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export interface StarterAgent {
  id: string;
  name: string;
  role?: string;
  accent?: string;
}

export interface StarterAction {
  id: string;
  label: string;
  prompt: string;
  icon?: ReactNode;
}

export interface StarterRecentChat {
  id: string;
  title: string;
  updatedAt: string;
  agentId?: string;
}

export interface AgentStarterProps extends Omit<ComponentPropsWithoutRef<"section">, "onSubmit"> {
  greeting?: string;
  subtitle?: string;
  agents: StarterAgent[];
  activeAgentId?: string;
  defaultAgentId?: string;
  onAgentChange?: (id: string) => void;
  actions?: StarterAction[];
  recentChats?: StarterRecentChat[];
  onSubmitPrompt?: (prompt: string, agentId: string) => void;
  onSelectRecent?: (chat: StarterRecentChat) => void;
  placeholder?: string;
}

export function AgentStarter({
  greeting = "Good morning",
  subtitle = "Pick an agent or start a new workflow from a prompt.",
  agents,
  activeAgentId,
  defaultAgentId,
  onAgentChange,
  actions = [],
  recentChats = [],
  onSubmitPrompt,
  onSelectRecent,
  placeholder = "Example: Summarize overdue invoices and draft follow-up notes…",
  className,
  ...props
}: AgentStarterProps) {
  const [selectedAgent, setSelectedAgent] = useControllableState<string>({
    value: activeAgentId,
    defaultValue: defaultAgentId ?? agents[0]?.id ?? "",
    onChange: onAgentChange,
  });
  const [prompt, setPrompt] = useState("");

  const currentAgent = agents.find((a) => a.id === selectedAgent) ?? agents[0];

  const triggerSubmit = (text: string) => {
    const clean = text.trim();
    if (!clean || !currentAgent) return;
    onSubmitPrompt?.(clean, currentAgent.id);
    setPrompt("");
  };

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    triggerSubmit(prompt);
  };

  return (
    <section
      data-slot="agent-starter"
      className={cn(
        "overflow-hidden rounded-panel border border-border bg-card text-card-foreground shadow-xs",
        className,
      )}
      {...props}
    >
      {/* Agent switcher bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5">
        <div
          role="tablist"
          aria-label="Available agents"
          className="flex flex-wrap items-center gap-1"
        >
          {agents.map((agent) => {
            const active = agent.id === currentAgent?.id;
            return (
              <button
                key={agent.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedAgent(agent.id)}
                className={cn(
                  "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-control px-2.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  focus,
                )}
              >
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: agent.accent ?? "var(--primary)" }}
                />
                <span>{agent.name}</span>
              </button>
            );
          })}
        </div>
        {currentAgent?.role && (
          <span className="text-[11px] text-muted-foreground">{currentAgent.role}</span>
        )}
      </div>

      {/* Greeting + Composer */}
      <div className="mx-auto max-w-xl space-y-5 px-5 py-8 text-center">
        <div className="space-y-1.5">
          <div className="mx-auto inline-flex size-9 items-center justify-center rounded-panel border border-border bg-accent text-accent-foreground">
            <HugeiconsIcon icon={SparklesIcon} size={17} aria-hidden="true" />
          </div>
          <h2 className="m-0 text-xl font-semibold tracking-tight text-foreground">{greeting}</h2>
          <p className="m-0 text-xs text-muted-foreground">
            {currentAgent ? `${currentAgent.name} · ${subtitle}` : subtitle}
          </p>
        </div>

        <form
          onSubmit={handleFormSubmit}
          className="rounded-panel border border-border bg-background p-2 text-left shadow-xs"
        >
          <textarea
            rows={2}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder={placeholder}
            aria-label="Agent prompt"
            className="w-full resize-none bg-transparent px-2 py-1 text-xs text-foreground outline-none placeholder:text-muted-foreground"
          />
          <div className="flex items-center justify-between gap-2 pt-1.5">
            <span className="px-2 font-mono text-[11px] text-muted-foreground">
              {currentAgent?.name ?? "Agent"} · Ready
            </span>
            <button
              type="submit"
              disabled={!prompt.trim()}
              aria-label="Run prompt"
              className={cn(
                "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-control bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40",
                focus,
              )}
            >
              <span>Send</span>
              <HugeiconsIcon icon={SentIcon} size={12} aria-hidden="true" />
            </button>
          </div>
        </form>

        {actions.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {actions.map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => triggerSubmit(action.prompt)}
                className={cn(
                  "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                  focus,
                )}
              >
                {action.icon}
                <span>{action.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Recent sessions */}
      {recentChats.length > 0 && (
        <div className="border-t border-border bg-background/50 px-5 py-4">
          <div className="mb-2.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            Previous chats
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {recentChats.map((chat) => {
              const owner = agents.find((a) => a.id === chat.agentId);
              return (
                <button
                  key={chat.id}
                  type="button"
                  onClick={() => onSelectRecent?.(chat)}
                  className={cn(
                    "group flex cursor-pointer flex-col justify-between gap-2 rounded-control border border-border bg-card p-3 text-left transition-colors hover:bg-muted/50",
                    focus,
                  )}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full"
                      style={{ backgroundColor: owner?.accent ?? "var(--chart-1)" }}
                    />
                    <HugeiconsIcon
                      icon={ArrowRight01Icon}
                      size={13}
                      className="text-muted-foreground transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="line-clamp-2 text-xs font-medium text-foreground">
                    {chat.title}
                  </div>
                  <div className="text-[10px] text-muted-foreground">{chat.updatedAt}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
