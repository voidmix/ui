import type { ReactNode } from "react";

const countFormatter = new Intl.NumberFormat("en");

export function machineCount(count = 0) {
  return Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
}

export function formatMachineCount(count?: number) {
  return countFormatter.format(machineCount(count));
}

export type MachineState = {
  id: string;
  label: string;
  /** waiting – needs a person, amber; error – red; final – the run ends here, a bullseye */
  kind?: "normal" | "waiting" | "error" | "final";
  /** A line on what the agent does in it, in its card */
  description?: string;
  /** The color of its icon – by default a quiet grey */
  color?: string;
  /** The tools the agent works with in it – small overlapping tiles with their logos on the card */
  tools?: { name: string; logo?: ReactNode }[];
  /** Total time spent in it so far, ms */
  time?: number;
  /** How often the run entered it */
  visits?: number;
  /** Where it sits – by default the first state is column 0 and each state one column after the first one leading to it */
  col?: number;
  row?: number;
};

export type MachineTransition = {
  /** By default from->to */
  id?: string;
  from: string;
  to: string;
  /** What makes the agent move – "needs data", "tool result" */
  label: string;
  /** How often the run took it – 0 draws it dashed */
  count?: number;
  /** In its card: e.g. the last time it fired and why */
  detail?: string;
};

export type ExecutionStateMachineProps = {
  states: MachineState[];
  transitions: MachineTransition[];
  /** The state the agent is in now – when it changes along a transition, a light runs along it */
  current?: string;
  /** The agent – its pixel mark and name in the header */
  agent?: {
    id?: string;
    name: string;
    model?: string;
    /** The model maker's logo, before the model */ logo?: ReactNode;
  };
  title?: string;
  /** Show Approve and Reject in the card of the waiting state the agent is in – the card closes after either */
  onApprove?: (state: MachineState) => void;
  onReject?: (state: MachineState) => void;
  /** A click on a state or a count – its card opens; null when it closes */
  onSelect?: (item: { state: MachineState } | { transition: MachineTransition } | null) => void;
  /** Formats the time spent in a state – defaults to 12s / 2m 05s */
  formatTime?: (ms: number) => string;
  className?: string;
};
