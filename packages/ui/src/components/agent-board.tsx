"use client";

import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import Layers01Icon from "@hugeicons/core-free-icons/Layers01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ReactNode, useId, useMemo, useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";
import { Avatar } from "./avatar";

export type AgentBoardAgent = {
  id: string;
  name: string;
  subtitle?: string;
  status?: "working" | "waiting" | "idle";
  color?: string;
  icon?: ReactNode;
};

export type AgentBoardOutput = {
  id: string;
  title: string;
  agentId?: string;
  kind?: string;
  reference?: string;
  icon?: ReactNode;
  href?: string;
};

export type AgentBoardApproval = {
  id: string;
  title: string;
  agentId?: string;
  outputId?: string;
  description?: string;
};

export type AgentBoardProject = {
  id: string;
  name: string;
  source?: string;
  description?: string;
  icon?: ReactNode;
  summary?: string;
  summaryAgentId?: string;
  agentIds?: readonly string[];
  outputs?: readonly AgentBoardOutput[];
  approvals?: readonly AgentBoardApproval[];
};

export type AgentBoardProps = {
  agents: readonly AgentBoardAgent[];
  projects: readonly AgentBoardProject[];
  onReview?: (approval: AgentBoardApproval, project: AgentBoardProject) => void;
  title?: string;
  className?: string;
};

const statusLabels = {
  working: "Working",
  waiting: "Waiting",
  idle: "Idle",
} as const;

const cardSurface =
  "min-w-0 rounded-xl border border-border/80 bg-card shadow-[0_1px_2px_rgb(0_0_0/0.025)]";
const projectSurface =
  "min-w-0 rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgb(0_0_0/0.025)]";
const emptyLane =
  "m-0 rounded-2xl border border-dashed border-border bg-muted/30 p-5 text-center text-sm text-muted-foreground";

type Connection = {
  band: "upper" | "lower";
  from: string;
  to: string;
  color?: string;
};
type Point = { x: number; y: number };
type MeasuredConnection = Connection & { start: Point; end: Point };

function nodeKey(kind: "agent" | "project" | "output", ...ids: string[]) {
  return JSON.stringify([kind, ...ids]);
}

function bandColumns(count: number) {
  return { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` };
}

function FolderGlyph({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={cn("size-5 shrink-0", className)}>
      <path
        d="M3 7.25C3 5.73 4.23 4.5 5.75 4.5h3.58c.67 0 1.31.29 1.75.79l.94 1.07c.22.25.54.39.87.39h5.36c1.52 0 2.75 1.23 2.75 2.75v7.75c0 1.52-1.23 2.75-2.75 2.75H5.75C4.23 20 3 18.77 3 17.25V7.25Z"
        fill="#5aa9fa"
      />
      <path
        d="M3 9.75C3 8.92 3.67 8.25 4.5 8.25h15c.83 0 1.5.67 1.5 1.5v7.5c0 1.52-1.23 2.75-2.75 2.75H5.75C4.23 20 3 18.77 3 17.25v-7.5Z"
        fill="#70b8ff"
      />
    </svg>
  );
}

function orthogonalElbowPath(start: Point, end: Point, laneY: number): string {
  const dx = end.x - start.x;
  if (Math.abs(dx) < 1) {
    return `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
  }
  const dir = dx > 0 ? 1 : -1;
  const r = Math.min(7, Math.abs(dx) / 2, Math.max(0, laneY - start.y), Math.max(0, end.y - laneY));
  return [
    `M ${start.x} ${start.y}`,
    `L ${start.x} ${laneY - r}`,
    `Q ${start.x} ${laneY} ${start.x + dir * r} ${laneY}`,
    `L ${end.x - dir * r} ${laneY}`,
    `Q ${end.x} ${laneY} ${end.x} ${laneY + r}`,
    `L ${end.x} ${end.y}`,
  ].join(" ");
}

function assignBandLanes(items: MeasuredConnection[]): Map<string, number> {
  const laneYBySource = new Map<string, number>();
  const bentSources: string[] = [];
  let minGapTop = Number.POSITIVE_INFINITY;
  let maxGapBottom = Number.NEGATIVE_INFINITY;

  for (const item of items) {
    minGapTop = Math.min(minGapTop, item.start.y);
    maxGapBottom = Math.max(maxGapBottom, item.end.y);
    if (Math.abs(item.end.x - item.start.x) >= 1 && !bentSources.includes(item.from)) {
      bentSources.push(item.from);
    }
  }

  const gapTop = Number.isFinite(minGapTop) ? minGapTop : 0;
  const gapBottom = Number.isFinite(maxGapBottom) ? maxGapBottom : 0;
  const gapHeight = Math.max(20, gapBottom - gapTop);
  const centerY = gapTop + gapHeight / 2;
  const step = Math.min(6, Math.max(4, (gapHeight - 16) / Math.max(1, bentSources.length)));

  bentSources.forEach((source, index) => {
    const offset = (index - (bentSources.length - 1) / 2) * step;
    laneYBySource.set(source, centerY + offset);
  });

  return laneYBySource;
}

function BoardConnections({
  connections,
  activeNode,
}: {
  connections: Connection[];
  activeNode?: string;
}) {
  const diagram = useRef<SVGSVGElement>(null);
  const [paths, setPaths] = useState<MeasuredConnection[]>([]);

  useIsomorphicLayoutEffect(() => {
    const root = diagram.current?.parentElement;
    if (!root) return;
    const nodes = Array.from(root.querySelectorAll<HTMLElement>("[data-board-node]"));
    const measure = () => {
      const frame = root.getBoundingClientRect();
      const scaleX = frame.width ? root.offsetWidth / frame.width : 1;
      const scaleY = frame.height ? root.offsetHeight / frame.height : 1;
      const positions = new Map(
        nodes.map((node) => {
          const bounds = node.getBoundingClientRect();
          const x = (bounds.left + bounds.width / 2 - frame.left) * scaleX;
          return [
            node.dataset.boardNode,
            {
              top: { x, y: (bounds.top - frame.top) * scaleY },
              bottom: { x, y: (bounds.bottom - frame.top) * scaleY },
            },
          ];
        }),
      );
      setPaths(
        connections.flatMap((connection) => {
          const start = positions.get(connection.from)?.bottom;
          const end = positions.get(connection.to)?.top;
          return start && end ? [{ ...connection, start, end }] : [];
        }),
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
  }, [connections]);

  const { upperLanes, lowerLanes } = useMemo(() => {
    const upper = paths.filter((item) => item.band === "upper");
    const lower = paths.filter((item) => item.band === "lower");
    return {
      upperLanes: assignBandLanes(upper),
      lowerLanes: assignBandLanes(lower),
    };
  }, [paths]);

  const sources = new Map<string, { point: Point; color?: string; active: boolean }>();
  const targets = new Map<string, { point: Point; color?: string; active: boolean }>();

  for (const item of paths) {
    const isActive = !activeNode || item.from === activeNode || item.to === activeNode;
    const prevSource = sources.get(`${item.from}:bottom`);
    sources.set(`${item.from}:bottom`, {
      point: item.start,
      color: item.color ?? prevSource?.color,
      active: Boolean(prevSource?.active || isActive),
    });
    const prevTarget = targets.get(`${item.to}:top`);
    targets.set(`${item.to}:top`, {
      point: item.end,
      color: prevTarget ? undefined : item.color,
      active: Boolean(prevTarget?.active || isActive),
    });
  }

  return (
    <svg
      ref={diagram}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full text-muted-foreground/35"
    >
      {paths.map((item) => {
        const lanes = item.band === "upper" ? upperLanes : lowerLanes;
        const laneY = lanes.get(item.from) ?? (item.start.y + item.end.y) / 2;
        const isActive = !activeNode || item.from === activeNode || item.to === activeNode;
        const strokeOpacity = activeNode ? (isActive ? 0.92 : 0.14) : item.color ? 0.62 : 0.85;
        return (
          <path
            key={JSON.stringify([item.from, item.to])}
            data-slot="agent-board-connection"
            d={orthogonalElbowPath(item.start, item.end, laneY)}
            fill="none"
            stroke={item.color ?? "currentColor"}
            strokeOpacity={strokeOpacity}
            strokeWidth={activeNode && isActive ? 1.65 : 1.25}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="motion-safe:transition-[stroke-opacity,stroke-width] motion-safe:duration-150"
          />
        );
      })}
      {[...sources, ...targets].map(([id, { point, color, active }]) => (
        <circle
          key={id}
          cx={point.x}
          cy={point.y}
          r={2.75}
          className="fill-card motion-safe:transition-opacity motion-safe:duration-150"
          stroke={color ?? "currentColor"}
          strokeOpacity={active ? 0.85 : 0.25}
          strokeWidth={1.25}
        />
      ))}
    </svg>
  );
}

function AgentAvatar({ agent, size = "md" }: { agent: AgentBoardAgent; size?: "sm" | "md" }) {
  const dim = size === "sm" ? "size-5" : "size-6";
  if (agent.icon) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full",
          dim,
        )}
      >
        {agent.icon}
      </span>
    );
  }
  return (
    <Avatar
      kind="agent"
      shape="circle"
      name={agent.name}
      seed={agent.id}
      color={agent.color}
      size={size === "sm" ? 20 : 24}
      aria-hidden
    />
  );
}

function ActivityStrip({
  colors,
  hasPending,
}: {
  colors: readonly (string | undefined)[];
  hasPending: boolean;
}) {
  const totalSlots = 15;
  const activeColors = hasPending ? [...colors, "var(--destructive)"] : [...colors];
  const lit = activeColors.slice(-Math.min(activeColors.length, 4));
  const emptyCount = Math.max(0, totalSlots - lit.length);

  return (
    <div aria-hidden="true" className="mt-3 flex items-center gap-[3px]">
      {Array.from({ length: emptyCount }).map((_, idx) => (
        <span
          key={`e-${idx}`}
          className="h-3 flex-1 rounded-[2px] bg-muted-foreground/11 dark:bg-muted-foreground/15"
        />
      ))}
      {lit.map((color, idx) => (
        <span
          key={`l-${idx}`}
          className="h-3 flex-1 rounded-[2px]"
          style={{ backgroundColor: color ?? "var(--foreground)" }}
        />
      ))}
    </div>
  );
}

function scopeProject(project: AgentBoardProject, agentId: string | undefined) {
  const outputs = project.outputs ?? [];
  const outputsById = new Map(outputs.map((output) => [output.id, output]));
  const contributors = new Set(project.agentIds);
  for (const output of outputs) {
    if (output.agentId !== undefined) contributors.add(output.agentId);
  }
  if (project.summaryAgentId !== undefined) {
    contributors.add(project.summaryAgentId);
  }
  const approvals = (project.approvals ?? []).map((approval) => {
    const output = approval.outputId === undefined ? undefined : outputsById.get(approval.outputId);
    const requester = approval.agentId ?? output?.agentId ?? project.summaryAgentId;
    if (requester !== undefined) contributors.add(requester);
    return { approval, output, requester };
  });

  return {
    project,
    contributors,
    outputs:
      agentId === undefined
        ? outputs
        : outputs.filter((output) => output.agentId === undefined || output.agentId === agentId),
    approvals:
      agentId === undefined
        ? approvals
        : approvals.filter(({ requester }) => requester === agentId),
  };
}

function OutputTitle({ output }: { output: AgentBoardOutput }) {
  if (!output.href) return <span className="wrap-anywhere">{output.title}</span>;

  return (
    <a
      href={output.href}
      className={cn(
        "inline-flex max-w-full items-baseline gap-1 rounded-xs wrap-anywhere underline decoration-border underline-offset-3 hover:decoration-current",
        focus,
      )}
    >
      <span className="min-w-0">{output.title}</span>
      <HugeiconsIcon
        icon={ArrowUpRight01Icon}
        size={12}
        aria-hidden
        className="shrink-0 self-center"
      />
    </a>
  );
}

export function AgentBoard({
  agents,
  projects,
  onReview,
  title = "Agent Board",
  className,
}: AgentBoardProps) {
  const titleId = useId();
  const [agentId, setAgentId] = useState<string | undefined>();
  const [reviewOnly, setReviewOnly] = useState(false);
  const [hoveredNode, setHoveredNode] = useState<string | undefined>();
  const agentsById = new Map(agents.map((agent) => [agent.id, agent]));
  const selectedAgent = agentId === undefined ? undefined : agentsById.get(agentId);

  const projectCountByAgent = new Map<string, number>();
  for (const project of projects) {
    const scoped = scopeProject(project, undefined);
    for (const id of scoped.contributors) {
      projectCountByAgent.set(id, (projectCountByAgent.get(id) ?? 0) + 1);
    }
  }

  const scopedProjects = projects
    .map((project) => scopeProject(project, selectedAgent?.id))
    .filter(({ contributors }) => !selectedAgent || contributors.has(selectedAgent.id));
  const pending = scopedProjects.reduce((total, { approvals }) => total + approvals.length, 0);
  const visibleProjects = reviewOnly
    ? scopedProjects.filter(({ approvals }) => approvals.length > 0)
    : scopedProjects;

  const uniqueOutputs: Array<{
    output: AgentBoardOutput;
    projectIds: string[];
    primaryProject: AgentBoardProject;
  }> = [];
  const outputMap = new Map<string, (typeof uniqueOutputs)[number]>();
  for (const { project, outputs, approvals } of visibleProjects) {
    const visibleOutputs = reviewOnly
      ? [...new Set(approvals.flatMap(({ output }) => (output ? [output] : [])))]
      : outputs;
    for (const output of visibleOutputs) {
      const existing = outputMap.get(output.id);
      if (existing) {
        existing.projectIds.push(project.id);
      } else {
        const entry = { output, projectIds: [project.id], primaryProject: project };
        outputMap.set(output.id, entry);
        uniqueOutputs.push(entry);
      }
    }
  }

  const connections: Connection[] = visibleProjects.flatMap(({ project, contributors }) =>
    [...contributors].flatMap((id) =>
      agentsById.has(id) && (!selectedAgent || id === selectedAgent.id)
        ? [
            {
              band: "upper" as const,
              from: nodeKey("agent", id),
              to: nodeKey("project", project.id),
              color: agentsById.get(id)?.color,
            },
          ]
        : [],
    ),
  );
  for (const { output, projectIds } of uniqueOutputs) {
    for (const projectId of projectIds) {
      connections.push({
        band: "lower",
        from: nodeKey("project", projectId),
        to: nodeKey("output", output.id),
      });
    }
  }

  const agentColumns = Math.max(3, agents.length);
  const projectColumns = Math.max(3, visibleProjects.length);
  const outputColumns = Math.max(3, uniqueOutputs.length);
  const graphWidth = Math.max(agentColumns * 160, projectColumns * 176, outputColumns * 160);
  const showToolbar = Boolean(selectedAgent || pending > 0 || reviewOnly);

  return (
    <section
      aria-labelledby={titleId}
      data-slot="agent-board"
      className={cn(
        "@container min-w-0 rounded-[20px] border border-border/80 bg-card text-card-foreground",
        className,
      )}
    >
      <h2 id={titleId} className="sr-only">
        {title}
      </h2>

      {showToolbar && (
        <div className="flex flex-wrap items-center justify-end gap-2 px-5 pt-4 pb-0 @min-[764px]:px-7">
          {selectedAgent && (
            <button
              type="button"
              aria-label="All agents"
              onClick={() => setAgentId(undefined)}
              className={cn(
                "inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                focus,
              )}
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full"
                style={{ backgroundColor: selectedAgent.color ?? "var(--foreground)" }}
              />
              <span>{selectedAgent.name}</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
          {(pending > 0 || reviewOnly) && (
            <button
              type="button"
              aria-pressed={reviewOnly}
              onClick={() => setReviewOnly((active) => !active)}
              className={cn(
                "inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-full border border-destructive/25 bg-destructive-soft/55 px-2.5 text-[11px] font-medium text-destructive transition-colors hover:bg-destructive-soft aria-pressed:border-destructive aria-pressed:bg-destructive aria-pressed:text-destructive-foreground",
                focus,
              )}
            >
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              <span>
                {pending} {pending === 1 ? "sign-off" : "sign-offs"}
              </span>
            </button>
          )}
        </div>
      )}

      <div aria-live="polite" className="sr-only">
        {visibleProjects.length} {visibleProjects.length === 1 ? "project" : "projects"}, {pending}{" "}
        pending {pending === 1 ? "approval" : "approvals"}
      </div>
      <p className="m-0 px-5 pt-3 text-xs text-muted-foreground @min-[764px]:hidden">
        Scroll sideways to see more cards.
      </p>
      <div
        role="region"
        aria-label="Agent, project, and output connections"
        tabIndex={0}
        data-slot="agent-board-viewport"
        className={cn("overflow-x-auto rounded-[20px]", focus)}
      >
        <div
          className="relative isolate flex flex-col gap-12 p-5 @min-[764px]:gap-14 @min-[764px]:px-7 @min-[764px]:py-8"
          style={{ minWidth: graphWidth }}
        >
          <BoardConnections connections={connections} activeNode={hoveredNode} />

          <div role="group" aria-label="Filter by agent">
            <ul className="m-0 grid list-none gap-2.5 p-0" style={bandColumns(agentColumns)}>
              {agents.map((agent) => {
                const key = nodeKey("agent", agent.id);
                const isSelected = selectedAgent?.id === agent.id;
                const isDimmed = Boolean(selectedAgent && !isSelected);
                const count = projectCountByAgent.get(agent.id) ?? 0;
                const metaText =
                  agent.subtitle ??
                  (agent.status
                    ? statusLabels[agent.status]
                    : `${count} ${count === 1 ? "update" : "updates"}`);
                const isWaiting = agent.status === "waiting";
                return (
                  <li key={agent.id} className="min-w-0">
                    <button
                      type="button"
                      data-board-node={key}
                      aria-pressed={isSelected}
                      onMouseEnter={() => setHoveredNode(key)}
                      onMouseLeave={() => setHoveredNode(undefined)}
                      onClick={() =>
                        setAgentId((current) => (current === agent.id ? undefined : agent.id))
                      }
                      className={cn(
                        cardSurface,
                        "flex w-full cursor-pointer items-center gap-2.5 px-3 py-2.5 text-start text-foreground motion-safe:transition-[border-color,opacity,box-shadow] motion-safe:duration-150 hover:border-foreground/20 aria-pressed:border-foreground/30 aria-pressed:ring-1 aria-pressed:ring-foreground/15",
                        isDimmed && "opacity-45 hover:opacity-100",
                        focus,
                      )}
                    >
                      <AgentAvatar agent={agent} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] leading-4 font-semibold">
                          {agent.name}
                        </span>
                        <span className="block truncate text-[11px] leading-4 text-muted-foreground">
                          {metaText}
                        </span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-1.5 shrink-0 rounded-full",
                          isWaiting ? "bg-destructive" : "bg-muted-foreground/30",
                        )}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            {visibleProjects.length === 0 ? (
              <p className={emptyLane}>
                {reviewOnly
                  ? "No approvals waiting in this view."
                  : selectedAgent
                    ? "This agent has no projects yet."
                    : "No projects yet."}
              </p>
            ) : (
              <ul
                aria-label="Projects"
                className="m-0 grid list-none items-stretch gap-2.5 p-0"
                style={bandColumns(projectColumns)}
              >
                {visibleProjects.map(({ project, contributors, outputs, approvals }) => {
                  const key = nodeKey("project", project.id);
                  const projectAgents = [...contributors].flatMap((id) => {
                    const agent = agentsById.get(id);
                    return agent ? [agent] : [];
                  });
                  const firstApproval = approvals[0];
                  const summaryAgent =
                    (project.summaryAgentId && agentsById.get(project.summaryAgentId)) ||
                    (outputs[0]?.agentId && agentsById.get(outputs[0].agentId)) ||
                    projectAgents[0];
                  const summaryText = project.summary ?? outputs[0]?.title ?? project.description;
                  const updateCount = Math.max(projectAgents.length, outputs.length);
                  const subtitle = project.source ?? project.description;

                  return (
                    <li
                      key={project.id}
                      data-slot="agent-board-project"
                      data-board-node={key}
                      onMouseEnter={() => setHoveredNode(key)}
                      onMouseLeave={() => setHoveredNode(undefined)}
                      className={cn(projectSurface, "flex flex-col p-3")}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-6 shrink-0 place-items-center overflow-hidden rounded-md bg-muted/70 text-foreground">
                          {project.icon ?? (
                            <HugeiconsIcon icon={Layers01Icon} size={14} aria-hidden />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h4 className="m-0 truncate text-[12.5px] leading-4 font-semibold">
                            {project.name}
                          </h4>
                          {subtitle && (
                            <p className="m-0 truncate text-[11px] leading-4 text-muted-foreground">
                              {subtitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-1 flex-col">
                        {firstApproval ? (
                          <div
                            data-slot="agent-board-approval"
                            className="flex flex-1 flex-col justify-between rounded-[10px] border border-destructive/20 bg-destructive-soft/40 px-2.5 py-2"
                          >
                            <div>
                              <span className="block truncate text-[11px] font-medium text-destructive">
                                {(firstApproval.requester &&
                                  agentsById.get(firstApproval.requester)?.name) ||
                                  "Sign-off waiting"}
                              </span>
                              <p className="m-0 mt-0.5 line-clamp-2 text-[12px] leading-[1.38] text-foreground">
                                {firstApproval.approval.title}
                              </p>
                            </div>
                            {onReview && (
                              <div className="mt-2 flex items-center justify-end">
                                <button
                                  type="button"
                                  aria-label={"Review " + firstApproval.approval.title}
                                  onClick={() => onReview(firstApproval.approval, project)}
                                  className={cn(
                                    "inline-flex h-5 cursor-pointer items-center rounded-md border border-destructive/25 bg-card px-2 text-[11px] font-medium text-destructive transition-colors hover:bg-destructive-soft",
                                    focus,
                                  )}
                                >
                                  Review
                                </button>
                              </div>
                            )}
                          </div>
                        ) : summaryText ? (
                          <div className="flex min-h-[68px] flex-1 flex-col rounded-[10px] border border-border/50 bg-muted/45 px-2.5 py-2">
                            {summaryAgent && (
                              <span
                                className="block truncate text-[11px] font-medium"
                                style={{ color: summaryAgent.color ?? "var(--muted-foreground)" }}
                              >
                                {summaryAgent.name}
                              </span>
                            )}
                            <p className="m-0 mt-0.5 line-clamp-2 text-[12px] leading-[1.38] text-foreground">
                              {summaryText}
                            </p>
                          </div>
                        ) : null}
                      </div>

                      <ActivityStrip
                        colors={projectAgents.map((agent) => agent.color)}
                        hasPending={approvals.length > 0}
                      />

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center -space-x-1">
                          {projectAgents.slice(0, 4).map((agent) => (
                            <span
                              key={agent.id}
                              className="inline-flex rounded-full ring-2 ring-card"
                            >
                              <AgentAvatar agent={agent} size="sm" />
                            </span>
                          ))}
                        </div>
                        <span
                          className={cn(
                            "text-[11px] tabular-nums",
                            approvals.length > 0
                              ? "font-medium text-destructive"
                              : "text-muted-foreground",
                          )}
                        >
                          {approvals.length > 0
                            ? `${approvals.length} ${approvals.length === 1 ? "sign-off" : "sign-offs"}`
                            : `${updateCount} ${updateCount === 1 ? "update" : "updates"}`}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            {uniqueOutputs.length === 0 ? (
              <p className={emptyLane}>No outputs in this view.</p>
            ) : (
              <ul
                aria-label="Outputs"
                className="m-0 grid list-none gap-2.5 p-0"
                style={bandColumns(outputColumns)}
              >
                {uniqueOutputs.map(({ output, primaryProject }) => {
                  const id = nodeKey("output", output.id);
                  const metadata = [output.kind, output.reference].filter(Boolean).join(" · ");
                  return (
                    <li
                      key={id}
                      data-slot="agent-board-output"
                      data-board-node={id}
                      onMouseEnter={() => setHoveredNode(id)}
                      onMouseLeave={() => setHoveredNode(undefined)}
                      className={cn(cardSurface, "flex items-center gap-2.5 px-3 py-2.5")}
                    >
                      {output.icon ?? <FolderGlyph />}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[12.5px] leading-4 font-semibold text-foreground">
                          <OutputTitle output={output} />
                        </div>
                        {metadata && (
                          <p className="m-0 mt-0.5 truncate text-[11px] leading-4 text-muted-foreground tabular-nums">
                            {metadata}
                          </p>
                        )}
                        <span className="sr-only">Project {primaryProject.name}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
