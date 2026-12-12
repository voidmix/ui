"use client";

import { Popover } from "@animate-ui/react/primitives/base-ui/popover";
import type { ReactNode } from "react";
import { Button } from "../components/button";
import type { Edge } from "../lib/agent-state-machine-layout";
import {
  formatMachineCount,
  machineCount,
  type ExecutionStateMachineProps,
  type MachineState,
} from "../lib/agent-state-machine-model";

const stateKinds = {
  normal: "State",
  waiting: "Waits for a person",
  error: "Error",
  final: "Final state",
};

const tileClass =
  "grid size-[18px] shrink-0 place-items-center rounded-sm bg-card shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgba(0,0,0,0.1),0_1px_2px_0_rgba(0,0,0,0.05)] dark:bg-popover dark:shadow-[0_0_0_0.5px_rgba(255,255,255,0.14),0_1px_2px_rgba(0,0,0,0.4)] [&_b]:text-[9px] [&_b]:leading-none [&_b]:font-medium [&_b]:text-muted-foreground [&_img]:size-[11px] [&_svg]:block [&_svg]:size-[11px] [&_svg]:shrink-0";

function Arrow() {
  return (
    <svg
      className="block shrink-0"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5 12h14m-5-5 5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Chip({ kind, children }: { kind?: string; children: ReactNode }) {
  return (
    <span
      data-slot="agent-state-machine-chip"
      className="max-w-full truncate rounded-sm bg-muted px-1.5 py-px text-[11px] leading-4 text-muted-foreground data-[kind=error]:bg-destructive-soft data-[kind=error]:text-destructive data-[kind=final]:bg-success-soft data-[kind=final]:text-success data-[kind=now]:bg-info-soft data-[kind=now]:text-info data-[kind=waiting]:bg-warning-soft data-[kind=waiting]:text-warning"
      data-kind={kind}
    >
      {children}
    </span>
  );
}

function DetailsHeader({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-5 min-w-0 items-center gap-1">
      {children}
      <Popover.Close
        type="button"
        className="ml-auto grid size-6 shrink-0 cursor-pointer place-items-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        aria-label="Close"
      >
        <svg
          className="block shrink-0"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M18 6 6 18M6 6l12 12"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </Popover.Close>
    </div>
  );
}

function DetailText({ title, description }: { title: string; description?: string }) {
  return (
    <>
      <Popover.Title
        render={<p dir="auto" />}
        className="m-0 wrap-anywhere text-[13px] leading-[18px] font-medium text-foreground"
      >
        {title}
      </Popover.Title>
      {description && (
        <Popover.Description
          render={<p dir="auto" />}
          className="m-0 wrap-anywhere text-muted-foreground"
        >
          {description}
        </Popover.Description>
      )}
    </>
  );
}

function Stats({ children }: { children: ReactNode }) {
  return (
    <dl
      data-slot="agent-state-machine-card-stats"
      className="m-0 grid grid-cols-2 gap-1.5 border-t border-border pt-2 [&_dd]:m-0 [&_dd]:font-medium [&_dd]:text-foreground [&_dd]:tabular-nums [&_div]:min-w-0 [&_dt]:text-[11px] [&_dt]:leading-[14px] [&_dt]:text-muted-foreground"
    >
      {children}
    </dl>
  );
}

export function StateDetails({
  state,
  current,
  exits,
  formatTime,
  onApprove,
  onReject,
}: {
  state: MachineState;
  current: boolean;
  exits: Edge[];
  formatTime: NonNullable<ExecutionStateMachineProps["formatTime"]>;
  onApprove: ExecutionStateMachineProps["onApprove"];
  onReject: ExecutionStateMachineProps["onReject"];
}) {
  const kind = state.kind ?? "normal";
  const canDecide = kind === "waiting" && current && (onApprove || onReject);
  const time =
    state.time !== undefined && Number.isFinite(state.time) ? formatTime(state.time) : "–";

  return (
    <>
      <DetailsHeader>
        <Chip kind={kind}>{stateKinds[kind]}</Chip>
        {current && <Chip kind="now">Now</Chip>}
      </DetailsHeader>
      <DetailText title={state.label} description={state.description} />
      {!!state.tools?.length && (
        <ul
          data-slot="agent-state-machine-card-tools"
          className="m-0 grid list-none gap-1 p-0"
          aria-label="Tools"
        >
          {state.tools.map((tool, index) => (
            <li key={index} className="flex min-w-0 items-center gap-1.5 text-foreground">
              <span data-slot="agent-state-machine-tile" className={tileClass} aria-hidden="true">
                {tool.logo ?? <b>{Array.from(tool.name)[0]?.toUpperCase()}</b>}
              </span>
              <span className="min-w-0 truncate" dir="auto">
                {tool.name}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Stats>
        <div>
          <dt>Time here</dt>
          <dd>{time}</dd>
        </div>
        <div>
          <dt>Entered</dt>
          <dd>{machineCount(state.visits) ? `${formatMachineCount(state.visits)}×` : "Not yet"}</dd>
        </div>
      </Stats>
      {exits.length > 0 && (
        <ul
          data-slot="agent-state-machine-card-list"
          className="m-0 grid list-none gap-1 border-t border-border pt-2"
          aria-label="Leaves to"
        >
          {exits.map((edge) => (
            <li key={edge.id} className="flex min-w-0 items-center gap-[5px] text-muted-foreground">
              <span className="min-w-0 truncate text-muted-foreground" dir="auto">
                {edge.t.label}
              </span>
              <Arrow />
              <span className="min-w-0 truncate font-medium text-foreground" dir="auto">
                {edge.to.s.label}
              </span>
              <span className="ml-auto shrink-0 text-muted-foreground tabular-nums">
                {formatMachineCount(edge.t.count)}×
              </span>
            </li>
          ))}
        </ul>
      )}
      {exits.length === 0 && kind === "final" && (
        <p className="m-0 text-muted-foreground">The run ends here</p>
      )}
      {canDecide && (
        <div className="flex flex-wrap justify-end gap-1.5 border-t border-border pt-2">
          {onReject && (
            <Popover.Close
              render={<Button variant="secondary" size="sm" />}
              onClick={() => onReject(state)}
            >
              Reject
            </Popover.Close>
          )}
          {onApprove && (
            <Popover.Close render={<Button size="sm" />} onClick={() => onApprove(state)}>
              Approve
            </Popover.Close>
          )}
        </div>
      )}
    </>
  );
}

export function TransitionDetails({ edge, exits }: { edge: Edge; exits: Edge[] }) {
  const count = machineCount(edge.t.count);
  const total = exits.reduce((sum, exit) => sum + machineCount(exit.t.count), 0);

  return (
    <>
      <DetailsHeader>
        <Chip>{edge.kind === "self" ? "Retry" : edge.kind === "back" ? "Back" : "Transition"}</Chip>
      </DetailsHeader>
      <DetailText title={edge.t.label} description={edge.t.detail} />
      <p
        data-slot="agent-state-machine-card-route"
        className="m-0 flex min-w-0 items-center gap-[5px] text-muted-foreground"
      >
        <span className="min-w-0 truncate font-medium text-foreground" dir="auto">
          {edge.from.s.label}
        </span>
        <Arrow />
        <span className="min-w-0 truncate font-medium text-foreground" dir="auto">
          {edge.to.s.label}
        </span>
      </p>
      <Stats>
        <div>
          <dt>Taken</dt>
          <dd>{count ? `${formatMachineCount(count)}×` : "Never"}</dd>
        </div>
        <div>
          <dt>Share of exits</dt>
          <dd>{total ? `${Math.round((count / total) * 100)}%` : "–"}</dd>
        </div>
      </Stats>
    </>
  );
}
