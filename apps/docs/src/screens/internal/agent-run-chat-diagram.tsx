"use client";

import { gridStep } from "./canvas";
import { Button as BaseButton } from "@base-ui/react/button";
import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import FitToScreenIcon from "@hugeicons/core-free-icons/FitToScreenIcon";
import MinusSignIcon from "@hugeicons/core-free-icons/MinusSignIcon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import PresentationBarChart01Icon from "@hugeicons/core-free-icons/PresentationBarChart01Icon";
import RepeatIcon from "@hugeicons/core-free-icons/RepeatIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { animate, motion, useReducedMotion } from "motion/react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from "react";
import { Icon, Skeleton, Spinner } from "../workspace-shell";
import type { ArAgent, ArBlock, ArStatus } from "./agent-run-chat-fixture";
import { useAgentRunViewport } from "./agent-run-chat-viewport";
import { pixelPattern, WAVE } from "../../../../../packages/ui/src/internal/pixel-pattern";

/* ---------- Agent mark: the default agent icon, as in Collaboration Stream ---------- */

export function AgentMark({
  id,
  busy,
  full,
  color,
}: {
  id: string;
  busy?: boolean;
  full?: boolean;
  color?: string;
}) {
  return (
    <span
      className="ui-cag-agent-mark grid size-4 flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]"
      data-busy={busy || undefined}
      data-full={full || undefined}
      style={color ? ({ "--cag-mark": color } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      {(full ? [1, 1, 1, 1, 1, 1, 1, 1, 1] : pixelPattern(id)).map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}

/* ---------- The light toward a busy agent: Agent Crew's handoff light, again and again ---------- */

/**
 * A short light that runs along the connector, clear in the middle and fading to nothing at both ends: several
 * centered dashes of falling length, each faint, stack up where they overlap – so it bends with the rounded corners
 */
const LIGHT = 44;
const LAYERS = 8;
function FlowLight({ d, seed }: { d: string; seed: number }) {
  const refs = useRef<(SVGPathElement | null)[]>([]);
  const reduced = useReducedMotion();
  useEffect(() => {
    const layer = refs.current.filter((path): path is SVGPathElement => path !== null);
    if (!layer.length || reduced) return;
    const length = layer[0].getTotalLength();
    const duration = Math.max(0.9, Math.min(1.8, length * 0.004)) / 0.72;
    const anims = layer.map((path, index) => {
      const dash = (LIGHT * (LAYERS - index)) / LAYERS;
      path.style.strokeDasharray = `${dash} ${length + LIGHT * 2}`;
      const start = (LIGHT + dash) / 2;
      const end = -(length + LIGHT / 2 - dash / 2);
      return animate(
        path,
        {
          strokeDashoffset: [start, end, end],
          opacity: [1, 0, 0],
        },
        {
          duration,
          delay: ((seed * 173) % 600) / 1000,
          times: [0, 0.72, 1],
          repeat: Infinity,
          ease: [0.45, 0, 0.3, 1],
        },
      );
    });
    return () => anims.forEach((animation) => animation.stop());
  }, [d, seed, reduced]);
  if (reduced) return null;
  return (
    <g className="ui-cag-light">
      {Array.from({ length: LAYERS }, (_, index) => (
        <path
          key={index}
          ref={(path) => {
            refs.current[index] = path;
          }}
          d={d}
        />
      ))}
    </g>
  );
}

const STATUS: Record<ArStatus, string> = {
  idle: "Idle",
  queued: "Queued",
  running: "Working",
  blocked: "Needs you",
  failed: "Failed",
  done: "Done",
  stopped: "Stopped",
};

type DiagramProps = {
  agents: ArAgent[];
  blockEvent: { id: string } | null;
  blocked: ArAgent | undefined;
  loading: boolean;
  open: string | null;
  setOpen: Dispatch<SetStateAction<string | null>>;
  pane: "chat" | "run";
  panelId: string;
  prompt?: string;
  onRunAgain: () => void;
  renderActions: (agent: ArAgent, block: ArBlock, where: "chat" | "card") => ReactNode;
};

export function AgentRunDiagram({
  agents,
  blockEvent,
  blocked,
  loading,
  open,
  setOpen,
  pane,
  panelId,
  prompt,
  onRunAgain,
  renderActions,
}: DiagramProps) {
  const reduced = useReducedMotion();
  const [focused, setFocused] = useState<string | null>(null);
  const {
    stage,
    view,
    pos,
    lines,
    narrow,
    flash,
    fit,
    zoom,
    focusAgent,
    onDown,
    onMove,
    endPointer,
  } = useAgentRunViewport({
    agents,
    blockEvent,
    loading,
    open,
    pane,
    onBackgroundClick: () => setOpen(null),
  });
  const byId = useMemo(() => new Map(agents.map((agent) => [agent.id, agent])), [agents]);
  const running = agents.some((agent) => agent.status === "running");

  /* ----- Keyboard on the cards: one Tab stop, ← → along the agents, ↑ ↓ to the orchestrator and back ----- */
  const order = agents.map((a) => a.id);
  const tabId = focused && byId.has(focused) ? focused : order[0];
  const onCardKey = (e: KeyboardEvent<HTMLElement>, id: string) => {
    if (e.target !== e.currentTarget) return;
    let next: string | undefined;
    const kids = agents.filter((a) => a.parent).map((a) => a.id);
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      return setOpen((o) => (o === id ? null : id));
    }
    if (e.key === "Escape") return setOpen(null);
    if (narrow && e.key === "ArrowDown") next = order[order.indexOf(id) + 1];
    else if (narrow && e.key === "ArrowUp") next = order[order.indexOf(id) - 1];
    else if (e.key === "ArrowDown" && id === order[0]) next = kids[0];
    else if (e.key === "ArrowUp" && id !== order[0]) next = order[0];
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft")
      next = kids[kids.indexOf(id) + (e.key === "ArrowRight" ? 1 : -1)];
    if (!next) return;
    e.preventDefault();
    setFocused(next);
    stage.current
      ?.querySelector<HTMLElement>(`[data-agent="${next}"]`)
      ?.focus({ preventScroll: true });
    focusAgent(next);
  };

  const opened = open ? byId.get(open) : undefined;
  return (
    <section
      id={panelId}
      className={`ui-cag-work relative flex min-h-0 min-w-0 flex-col ${opened ? "ui-cag-detail-open" : ""}`}
      aria-label="Agents"
    >
      <header
        className="ui-cag-work__head pointer-events-none absolute inset-x-2.5 top-2.5 z-[6] flex items-center gap-2"
        aria-label="This run"
        hidden={loading}
      >
        <span className="ui-cag-run inline-flex h-7 min-w-0 max-w-[60%] items-center gap-2 rounded-control bg-muted px-2.5 text-[13px] text-muted-foreground">
          <Icon icon={PresentationBarChart01Icon} size={15} />
          <b dir="auto">{prompt ?? "No run yet"}</b>
        </span>
        <span className="ui-cag-work__gap flex-1" />
        <span className="ui-cag-progress inline-flex h-7 flex-none items-center gap-2 whitespace-nowrap rounded-control bg-muted px-2.5 text-[13px] text-muted-foreground ui-cag-num tabular-nums">
          {agents.filter((a) => a.parent && a.status === "done").length}/
          {agents.filter((a) => a.parent).length} done
        </span>
        {blocked && (
          <span
            className="ui-cag-chip inline-flex h-5 flex-none items-center gap-1 whitespace-nowrap rounded-sm bg-muted pr-1.5 pl-[5px] text-[11px] leading-4 font-medium text-muted-foreground"
            data-status={blocked.status}
          >
            <Icon icon={Alert02Icon} size={12} />
            {blocked.status === "failed" ? "Failed" : "Needs you"}
          </span>
        )}
      </header>
      <div
        ref={stage}
        className="ui-cag-stage relative min-h-0 flex-1 touch-none cursor-grab overflow-hidden bg-(--cag-canvas) active:cursor-grabbing"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        style={
          {
            backgroundPosition: `${view.x}px ${view.y}px`,
            backgroundSize: `${gridStep(view.k)}px ${gridStep(view.k)}px`,
          } as CSSProperties
        }
      >
        <motion.div
          className="ui-cag-world absolute top-0 left-0 size-0 origin-top-left"
          initial={false}
          animate={{ x: view.x, y: view.y, scale: view.k }}
          transition={{ duration: reduced ? 0 : view.duration, ease: [0.22, 1, 0.36, 1] }}
        >
          <svg
            className="ui-cag-lines pointer-events-none absolute top-0 left-0 size-px overflow-visible"
            aria-hidden="true"
          >
            {lines.map((l) => {
              const st = byId.get(l.id)?.status;
              return (
                <g
                  key={l.id}
                  data-status={loading ? "idle" : st}
                  style={{ "--cag-lc": byId.get(l.id)?.color } as CSSProperties}
                >
                  <path className="ui-cag-line" d={l.d} />
                  {st === "running" && !loading && <FlowLight d={l.d} seed={l.id.length} />}
                </g>
              );
            })}
          </svg>
          <div role="list" aria-label="Agents in this run">
            {agents.map((a) => {
              const p = pos.get(a.id)!;
              if (loading)
                return (
                  <div
                    key={a.id}
                    className="ui-cag-card absolute flex h-[152px] w-[248px] cursor-pointer flex-col gap-2 rounded-panel bg-card px-3 pt-3 pb-2.5 shadow-xs transition-[box-shadow,opacity] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    data-skel=""
                    style={{ left: p.x, top: p.y }}
                  >
                    <span className="ui-cag-card__head flex h-6 items-center gap-2">
                      <Skeleton width={24} height={24} radius={7} />
                      <Skeleton width={90} height={10} />
                    </span>
                    <Skeleton width={120} height={8} />
                    <span className="ui-cag-steps mt-0.5 grid min-w-0 list-none grid-cols-[minmax(0,1fr)] p-0">
                      {[150, 120, 170].map((w, i) => (
                        <Skeleton key={i} width={w} height={8} />
                      ))}
                    </span>
                  </div>
                );
              const shown = a.steps.slice(-3);
              const done = a.steps.filter((s) => s.state === "done").length;
              return (
                <div
                  key={a.id}
                  role="listitem"
                  tabIndex={tabId === a.id ? 0 : -1}
                  className="ui-cag-card absolute flex h-[152px] w-[248px] cursor-pointer flex-col gap-2 rounded-panel bg-card px-3 pt-3 pb-2.5 shadow-xs transition-[box-shadow,opacity] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  data-agent={a.id}
                  data-status={a.status}
                  data-flash={flash === a.id || undefined}
                  data-open={open === a.id || undefined}
                  style={{ left: p.x, top: p.y }}
                  aria-label={`${a.name}, ${a.role}, ${STATUS[a.status]}${a.block ? `: ${a.block.title}` : ""}`}
                  aria-keyshortcuts="Enter ArrowLeft ArrowRight ArrowUp ArrowDown Escape"
                  onClick={(e) =>
                    !(e.target as HTMLElement).closest("button") &&
                    setOpen((o) => (o === a.id ? null : a.id))
                  }
                  onFocus={() => setFocused(a.id)}
                  onKeyDown={(e) => onCardKey(e, a.id)}
                >
                  <span className="ui-cag-card__head flex h-6 items-center gap-2">
                    <span className="ui-cag-mark grid size-6 flex-none place-items-center rounded-md bg-card shadow-xs">
                      <AgentMark id={a.id} busy={a.status === "running"} color={a.color} />
                    </span>
                    <b>{a.name}</b>
                    <span
                      className="ui-cag-chip inline-flex h-5 flex-none items-center gap-1 whitespace-nowrap rounded-sm bg-muted pr-1.5 pl-[5px] text-[11px] leading-4 font-medium text-muted-foreground"
                      data-status={a.status}
                    >
                      {a.status === "running" ? (
                        <Spinner className="ui-cag-spin size-[11px]" />
                      ) : a.status === "done" ? (
                        <Icon icon={Tick02Icon} size={11} stroke={2.4} />
                      ) : a.status === "blocked" || a.status === "failed" ? (
                        <Icon icon={Alert02Icon} size={11} />
                      ) : null}
                      {STATUS[a.status]}
                    </span>
                  </span>
                  <span className="ui-cag-card__role truncate text-xs leading-4 text-muted-foreground">
                    {a.role} · {a.model}
                    {a.steps.length > 0 && (
                      <span className="ui-cag-num tabular-nums">
                        {" "}
                        · {done}/{a.steps.length}
                      </span>
                    )}
                  </span>
                  <ol className="ui-cag-steps mt-0.5 grid min-w-0 list-none grid-cols-[minmax(0,1fr)] p-0">
                    {shown.length ? (
                      shown.map((s) => (
                        <li key={s.id} data-state={s.state}>
                          <i aria-hidden="true">
                            {s.state === "running" ? (
                              a.status === "blocked" || a.status === "failed" ? (
                                <Icon icon={Alert02Icon} size={11} />
                              ) : (
                                <Spinner className="ui-cag-spin size-[11px]" />
                              )
                            ) : s.state === "done" ? (
                              <Icon icon={Tick02Icon} size={10} stroke={2.6} />
                            ) : (
                              <Icon icon={MinusSignIcon} size={10} />
                            )}
                          </i>
                          <span title={s.text}>{s.text}</span>
                        </li>
                      ))
                    ) : (
                      <li data-state="idle">
                        <span>{a.status === "queued" ? "Waits for its turn" : "Nothing yet"}</span>
                      </li>
                    )}
                  </ol>
                  {/* Stuck: what it needs, with the same actions as in the chat – hanging under the card, nothing moves */}
                  {a.block && (
                    <div
                      className="ui-cag-card__block absolute inset-x-0 top-[calc(100%+10px)] grid cursor-auto gap-1.5 rounded-panel bg-card px-3 pt-2.5 pb-3"
                      data-tone={a.block.tone}
                      role="group"
                      aria-label={a.block.title}
                    >
                      <b>
                        <Icon icon={Alert02Icon} size={13} />
                        {a.block.title}
                      </b>
                      <span>{a.block.text}</span>
                      {renderActions(a, a.block, "card")}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <svg
            className="ui-cag-lines pointer-events-none absolute top-0 left-0 size-px overflow-visible ui-cag-dots z-[2]"
            aria-hidden="true"
          >
            {lines.length > 0 && (
              <circle
                className="ui-cag-dot"
                cx={lines[0].start[0]}
                cy={lines[0].start[1]}
                r={3.5}
                data-status={loading ? "idle" : running || blocked ? "running" : "idle"}
              />
            )}
            {lines.map((l) => (
              <circle
                key={l.id}
                className="ui-cag-dot"
                cx={l.end[0]}
                cy={l.end[1]}
                r={3.5}
                data-status={loading ? "idle" : byId.get(l.id)?.status}
                style={{ "--cag-lc": byId.get(l.id)?.color } as CSSProperties}
              />
            ))}
          </svg>
        </motion.div>

        {opened && (
          <motion.aside
            className="ui-cag-detail absolute inset-y-2 right-2 z-[5] flex min-h-0 w-[352px] cursor-auto flex-col overflow-hidden rounded-panel border border-border bg-popover pt-2.5 pr-2.5 pb-2.5 pl-3 shadow-float"
            initial={reduced ? false : { opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.22 }}
            aria-label={`${opened.name} steps`}
          >
            <header className="ui-cag-detail__head flex h-7 flex-none items-center justify-between pl-1.5">
              <span className="ui-cag-detail__title flex min-w-0 items-center gap-2 truncate text-[13px] font-medium text-foreground">
                <AgentMark id={opened.id} busy={opened.status === "running"} color={opened.color} />
                {opened.name}
              </span>
              <BaseButton
                type="button"
                className="ui-cag-icon relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-control text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50 [@media(pointer:coarse)]:size-9"
                aria-label="Close"
                onClick={() => setOpen(null)}
              >
                <Icon icon={Cancel01Icon} size={15} />
              </BaseButton>
            </header>
            <div className="ui-cag-detail__body -mx-0.5 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-2 pt-3 pb-1">
              <p className="ui-cag-detail__sub m-0 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                {opened.role} · {opened.model} ·{" "}
                <span
                  className="ui-cag-chip inline-flex h-5 flex-none items-center gap-1 whitespace-nowrap rounded-sm bg-muted pr-1.5 pl-[5px] text-[11px] leading-4 font-medium text-muted-foreground"
                  data-status={opened.status}
                >
                  {STATUS[opened.status]}
                </span>
              </p>
              <h3>
                Steps{" "}
                <span className="ui-cag-num tabular-nums">
                  {opened.steps.filter((s) => s.state === "done").length}/{opened.steps.length}
                </span>
              </h3>
              {opened.steps.length ? (
                <ol className="ui-cag-steps mt-0.5 grid min-w-0 list-none grid-cols-[minmax(0,1fr)] p-0 ui-cag-steps--all">
                  {opened.steps.map((s) => (
                    <li key={s.id} data-state={s.state}>
                      <i aria-hidden="true">
                        {s.state === "running" ? (
                          opened.status === "blocked" || opened.status === "failed" ? (
                            <Icon icon={Alert02Icon} size={11} />
                          ) : (
                            <Spinner className="ui-cag-spin size-[11px]" />
                          )
                        ) : s.state === "done" ? (
                          <Icon icon={Tick02Icon} size={10} stroke={2.6} />
                        ) : (
                          <Icon icon={MinusSignIcon} size={10} />
                        )}
                      </i>
                      <span>{s.text}</span>
                      <small>
                        {s.state === "done"
                          ? "Done"
                          : s.state === "skipped"
                            ? "Skipped"
                            : opened.status === "failed"
                              ? "Failed"
                              : opened.status === "blocked"
                                ? "Waiting"
                                : "Now"}
                      </small>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="ui-cag-detail__none m-0 text-[13px] text-muted-foreground">
                  {opened.status === "queued"
                    ? "Starts when the agent before it is done."
                    : "No steps yet."}
                </p>
              )}
              {opened.block && (
                <div
                  className="ui-cag-card__block absolute inset-x-0 top-[calc(100%+10px)] grid cursor-auto gap-1.5 rounded-panel bg-card px-3 pt-2.5 pb-3 ui-cag-card__block--panel"
                  data-tone={opened.block.tone}
                >
                  <b>
                    <Icon icon={Alert02Icon} size={13} />
                    {opened.block.title}
                  </b>
                  <span>{opened.block.text}</span>
                  {renderActions(opened, opened.block, "chat")}
                </div>
              )}
            </div>
          </motion.aside>
        )}

        <div
          className="ui-cag-tb absolute bottom-3 left-3 z-[5] flex cursor-auto items-center gap-0.5 rounded-panel bg-card p-1 shadow-float"
          role="toolbar"
          aria-label="Canvas"
        >
          <BaseButton
            type="button"
            aria-label="Zoom out"
            data-tip="Zoom out"
            onClick={() => zoom(1 / 1.2)}
          >
            <Icon icon={MinusSignIcon} size={15} />
          </BaseButton>
          <BaseButton
            type="button"
            aria-label="Zoom in"
            data-tip="Zoom in"
            onClick={() => zoom(1.2)}
          >
            <Icon icon={PlusSignIcon} size={15} />
          </BaseButton>
          <span aria-hidden="true" />
          <BaseButton
            type="button"
            aria-label="Fit to view"
            data-tip="Fit to view"
            onClick={() => fit()}
          >
            <Icon icon={FitToScreenIcon} size={15} />
          </BaseButton>
          <BaseButton
            type="button"
            aria-label="Run again"
            data-tip="Run again"
            onClick={onRunAgain}
          >
            <Icon icon={RepeatIcon} size={15} />
          </BaseButton>
        </div>
      </div>
    </section>
  );
}
