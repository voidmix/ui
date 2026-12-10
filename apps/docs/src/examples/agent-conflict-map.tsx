import {
  AgentConflictMap,
  type OverlapConflict,
  type OverlapPerson,
} from "@voidmix/ui/components/agent-conflict-map";
import { DemoGlyph } from "./demo-glyph";
const PEOPLE: OverlapPerson[] = [
  { id: "lena", name: "Lena", note: "Crew dispatch notices" },
  { id: "priya", name: "Priya", note: "Station map and barrier boundaries" },
  { id: "ava", name: "Ava", note: "Review of approach roads" },
  { id: "elif", name: "Elif", note: "Station archive import" },
  { id: "sam-l", name: "Sam", note: "Gauge calibration notes" },
  { id: "marco", name: "Marco", note: "Sampling availability register" },
  { id: "sam-r", name: "Sam", note: "Printed approach maps" },
  { id: "tom", name: "Tom", note: "Public station explorer" },
  { id: "noah", name: "Noah", note: "Daily telemetry reconstructions" },
  { id: "jonas", name: "Jonas", note: "Volunteer equipment inventory" },
];

const CONFLICTS: OverlapConflict[] = [
  {
    id: "c1",
    label: "Same files",
    title: "Priya and Marco both changed the Pier 4 closure boundary in map revision 42",
    severity: "high",
    sides: [
      { personId: "priya", agentName: "Claude Code", harness: "claude-code" },
      { personId: "marco", agentName: "Gemini CLI", harness: "gemini-cli" },
    ],
  },
  {
    id: "c2",
    label: "Out of sync",
    title: "Lena’s notice still directs the morning crew to the route that Marco closed",
    severity: "medium",
    sides: [
      { personId: "lena", agentName: "Codex", harness: "codex" },
      { personId: "marco", agentName: "Gemini CLI", harness: "gemini-cli" },
    ],
  },
  {
    id: "c3",
    label: "Contradicts",
    title: "Priya closes Pier 4 until 13:00 but Lena’s notice says it reopens at 11:00",
    severity: "high",
    sides: [
      { personId: "priya", agentName: "Claude Code", harness: "claude-code" },
      { personId: "lena", agentName: "Codex", harness: "codex" },
    ],
  },
  {
    id: "c4",
    label: "Contradicts",
    title: "Elif changes the archive time zone while Sam’s maps still assume local time",
    severity: "high",
    sides: [
      { personId: "elif", agentName: "Gemini CLI", harness: "gemini-cli" },
      { personId: "sam-r", agentName: "Codex", harness: "codex" },
    ],
  },
  {
    id: "c5",
    label: "Same files",
    title: "Ava and Tom both changed the Inland Ramp approach label",
    severity: "low",
    sides: [
      { personId: "ava", agentName: "Claude Code", harness: "claude-code" },
      { personId: "tom", agentName: "Claude Code", harness: "claude-code" },
    ],
  },
  {
    id: "c6",
    label: "Same files",
    title: "Ava and Sam both edited the shared route legend",
    severity: "low",
    sides: [
      { personId: "ava", agentName: "Claude Code", harness: "claude-code" },
      { personId: "sam-r", agentName: "Codex", harness: "codex" },
    ],
  },
  {
    id: "c7",
    label: "Same work",
    title: "Elif and Noah both reconstruct the same missing buoy interval",
    severity: "medium",
    sides: [
      { personId: "elif", agentName: "Gemini CLI", harness: "gemini-cli" },
      { personId: "noah", agentName: "Codex", harness: "codex" },
    ],
  },
  {
    id: "c8",
    label: "Same work",
    title: "Sam and Noah are comparing the same pair of gauge calibration logs",
    severity: "medium",
    sides: [
      { personId: "sam-l", agentName: "Claude Code", harness: "claude-code" },
      { personId: "noah", agentName: "Codex", harness: "codex" },
    ],
  },
];

const HARNESSES = {
  "claude-code": { name: "Claude Code", logo: <DemoGlyph name="Claude" /> },
  codex: { name: "Codex", logo: <DemoGlyph name="OpenAI" /> },
  "gemini-cli": { name: "Gemini CLI", logo: <DemoGlyph name="Gemini" /> },
};

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[700px]">
      <AgentConflictMap
        title="Conflicts in the morning shift"
        people={PEOPLE}
        conflicts={CONFLICTS}
        harnesses={HARNESSES}
      />
    </div>
  );
}
