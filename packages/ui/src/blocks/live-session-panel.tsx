"use client";

import { type CSSProperties, type ReactNode, useState } from "react";
import {
  CollaborationStream,
  type StreamAgent,
  type StreamMessage,
} from "../components/collaboration-stream";
import {
  RunIntervention,
  type SteerRunStatus,
  type SteerStep,
} from "../components/run-intervention";
import { ContextWindow, type ContextPart } from "../components/context-window";
import { cn } from "../lib/utils";

export type SessionStep = SteerStep & { agent?: string };

export type SessionContext = {
  parts: ContextPart[];

  limit: number;
  model?: string;
  modelIcon?: ReactNode;
};

export type LiveSessionPanelProps = {
  agents: StreamAgent[];
  messages: StreamMessage[];

  task: string;
  steps: SessionStep[];
  status?: SteerRunStatus;
  startedAt?: number | Date;
  context?: SessionContext;

  live?: boolean;

  logos?: Record<string, ReactNode>;

  focusAgent?: string | null;
  onFocusAgentChange?: (id: string | null) => void;

  onSend?: (message: { text: string; to: string[]; replyTo?: string }) => void;
  onPause?: () => void;
  onResume?: () => void;

  maxHeight?: number;
  className?: string;
};

export function LiveSessionPanel({
  agents,
  messages,
  task,
  steps,
  status = "running",
  startedAt,
  context,
  live,
  logos,
  focusAgent,
  onFocusAgentChange,
  onSend,
  onPause,
  onResume,
  maxHeight = 560,
  className,
}: LiveSessionPanelProps) {
  const [innerFocus, setInnerFocus] = useState<string | null>(null);
  const focus = focusAgent === undefined ? innerFocus : focusAgent;
  const pickFocus = (id: string | null) => {
    setInnerFocus(id);
    onFocusAgentChange?.(id);
  };

  const highlight = focus ? steps.filter((s) => s.agent === focus).map((s) => s.id) : null;
  const working = new Set(steps.filter((s) => s.agent && s.agent !== "you").map((s) => s.agent))
    .size;

  return (
    <section
      data-slot="live-session"
      className={cn(
        "@container/lssc box-border w-full min-w-0 font-sans text-[13px] leading-5 antialiased",
        className,
      )}
      aria-label={task}
      style={{ "--ui-lssc-stream-h": `${maxHeight}px` } as CSSProperties}
    >
      <div
        data-slot="live-session-grid"
        className="grid min-w-0 grid-cols-[minmax(0,var(--ui-lssc-stream-w,640px))_var(--ui-lssc-side-w,360px)] items-stretch justify-center gap-[var(--ui-lssc-gap,16px)] @max-[860px]/lssc:grid-cols-[minmax(0,1fr)]"
      >
        <div
          data-slot="live-session-main"
          className={cn(
            "relative min-h-[360px] min-w-0",
            "[&>[data-slot=collaboration-stream]]:flex [&>[data-slot=collaboration-stream]]:flex-col",
            "@min-[861px]/lssc:[&>[data-slot=collaboration-stream]]:absolute @min-[861px]/lssc:[&>[data-slot=collaboration-stream]]:inset-0",
            "[&_[data-slot=collaboration-stream-panel]]:flex [&_[data-slot=collaboration-stream-panel]]:min-h-0 [&_[data-slot=collaboration-stream-panel]]:flex-1 [&_[data-slot=collaboration-stream-panel]]:flex-col",
            "@min-[861px]/lssc:[&_[data-slot=collaboration-stream-scroll]]:h-auto! @min-[861px]/lssc:[&_[data-slot=collaboration-stream-scroll]]:max-h-none! @min-[861px]/lssc:[&_[data-slot=collaboration-stream-scroll]]:min-h-0 @min-[861px]/lssc:[&_[data-slot=collaboration-stream-scroll]]:flex-1",
            "@max-[860px]/lssc:[&_[data-slot=collaboration-stream-scroll]]:h-[var(--ui-lssc-stream-h)]! @max-[860px]/lssc:[&_[data-slot=collaboration-stream-scroll]]:flex-none",
            "[&_[data-slot=collaboration-stream-top]]:pb-2.5",
            "[&_[data-slot=collaboration-stream-list]]:pt-[26px]",
          )}
        >
          <CollaborationStream
            agents={agents}
            messages={messages}
            task={task}
            live={live}
            focusAgent={focus}
            onFocusAgentChange={pickFocus}
            maxHeight={maxHeight}
            logos={logos}
            onSend={onSend}
          />
        </div>
        <aside
          data-slot="live-session-side"
          className="grid min-w-0 content-start gap-[var(--ui-lssc-gap,16px)] [&>*]:w-full [&>*]:max-w-none"
        >
          <RunIntervention
            title="Team plan"
            agent={working === 1 ? "1 agent" : `${working} agents`}
            steps={steps}
            queue={[]}
            compose={false}
            status={status}
            startedAt={startedAt}
            highlight={highlight && highlight.length ? highlight : focus ? [] : null}
            onPause={onPause}
            onResume={onResume}
          />
          {context && (
            <ContextWindow
              parts={context.parts}
              limit={context.limit}
              model={context.model}
              modelIcon={context.modelIcon}
              title="Shared context"
              cells={120}
              columns={30}
            />
          )}
        </aside>
      </div>
    </section>
  );
}
