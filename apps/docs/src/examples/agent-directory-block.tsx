import { AgentDirectoryBlock, type GalleryItem } from "@voidmix/ui/blocks/agent-directory-block";

const AGENTS: GalleryItem[] = [
  {
    id: "telemetry",
    name: "Telemetry analyst",
    description: "Checks paired gauge readings and finds the first point where they disagree.",
    colors: ["#0f73a7", "#d1edfa"],
    trigger: "Station logs a reading",
    steps: [
      "Read the primary and spare gauge across the same time window.",
      "Flag any sustained gap above twelve centimeters.",
      "Add the original readings to the incident report.",
    ],
    skills: ["Align station timestamps", "Detect gauge drift"],
    guardrail: "Read-only access to the station archive",
  },
  {
    id: "bulletin",
    name: "Bulletin editor",
    description: "Turns a confirmed closure or station change into a notice for the field team.",
    colors: ["#a95d22", "#f8e1c9"],
    trigger: "Duty lead reviews a station change",
    steps: [
      "Confirm the start time and alternate route.",
      "Write a message that fits the 160-character gateway.",
      "Place the notice in the harbor desk queue.",
    ],
    skills: ["Draft field notice", "Confirm radio message length"],
    guardrail: "Cannot publish without the duty lead",
  },
  {
    id: "archive",
    name: "Archive verifier",
    description:
      "Recovers missing tide packets by comparing a backup record with the station relay.",
    colors: ["#357653", "#d6eddf"],
    trigger: "A scheduled series has missing intervals",
    steps: [
      "Find the backup observations for the requested station.",
      "Correct any verified clock offset.",
      "Flag intervals that cannot be recovered from either source.",
    ],
    skills: ["Read archived observations", "Compare recording clocks"],
    guardrail: "Never fill a gap with an estimated reading",
  },
];

export default function Example() {
  return (
    <AgentDirectoryBlock
      title="Choose a role for the morning shift"
      subtitle="Each observatory agent has a starting event, a set of checks, and a limit on what it can change."
      items={AGENTS}
      defaultIndex={0}
    />
  );
}
