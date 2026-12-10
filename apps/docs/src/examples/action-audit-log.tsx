import { useState } from "react";
import { ActionAuditLog, type LedgerEntry } from "@voidmix/ui/components/action-audit-log";
import { archiveBatch, archiveClips, archiveEvidenceFile, readyCueCount } from "./archive-review";
import { usePreviewSteps } from "./use-preview-steps";

const [, captions, held] = archiveClips;
const entries: LedgerEntry[] = [
  {
    id: "batch",
    action: "Opened the restoration manifest",
    target: archiveBatch.id,
    system: "Frame vault",
    at: 0,
    change: ["Scan received", "Review opened"],
  },
  {
    id: "align",
    action: "Aligned The Night Tram’s captions",
    target: captions.id,
    system: "Caption bench",
    at: 18_800,
    change: ["Proxy timebase", "Source timebase"],
    dependsOn: ["batch"],
  },
  {
    id: "manifest",
    action: "Saved the rehearsal manifest",
    target: archiveEvidenceFile,
    system: "Screening queue",
    at: 24_000,
    detail: `Two reels have ${readyCueCount} verified cues.`,
    dependsOn: ["align"],
  },
  {
    id: "rights",
    action: "Put Station Voices on rights hold",
    target: held.id,
    system: "Rights ledger",
    at: archiveBatch.seconds * 1000,
    change: ["In program", "Rights review"],
    dependsOn: ["batch"],
  },
  {
    id: "audit-record",
    action: "Recorded the rehearsal decision",
    target: archiveBatch.id,
    system: "Audit log",
    at: archiveBatch.seconds * 1000 + 1000,
    detail: "Retains the manifest hash and the decision for the projection team.",
    reversible: false,
  },
];

export default function Example() {
  const [undone, setUndone] = useState<string[]>([]);
  const [manual, setManual] = useState(false);
  const { ref, step } = usePreviewSteps(entries.length - 1, 1000, { paused: manual });
  const visible = entries.slice(0, step + 1);

  return (
    <div ref={ref} className="mx-auto min-h-[300px] w-full max-w-[640px]">
      <ActionAuditLog
        title={`Restoration audit · ${archiveBatch.id}`}
        agent={archiveBatch.lead}
        entries={visible}
        now={visible[visible.length - 1].at}
        pointAt={!manual && step === entries.length - 1 ? "align" : null}
        undone={undone}
        onUndo={(ids) => {
          setManual(true);
          setUndone((existing) => [...new Set([...existing, ...ids])]);
        }}
        onRedo={(ids) => {
          setManual(true);
          setUndone((existing) => existing.filter((id) => !ids.includes(id)));
        }}
      />
    </div>
  );
}
