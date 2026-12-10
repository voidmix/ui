import { useEffect, useState } from "react";
import { ToolCallCard, ToolCallGroup } from "@voidmix/ui/components/tool-call-card";
import { DemoGlyph } from "./demo-glyph";
export default function Example() {
  const [step, setStep] = useState(0);
  const [alignmentFailed, setAlignmentFailed] = useState(true);
  const [startedAt] = useState(() => Date.now());

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setStep(1), 900),
      window.setTimeout(() => setStep(2), 1900),
      window.setTimeout(() => setStep(3), 2900),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  const vaultStatus = step >= 1 ? "success" : "running";
  const rightsStatus = step >= 2 ? "success" : "running";
  const alignmentStatus = step < 3 ? "running" : alignmentFailed ? "error" : "success";

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-3">
      <div className="self-end max-w-[82%] rounded-xl bg-muted/75 px-3.5 py-2.5 text-[13px] leading-5 text-foreground">
        Check The Night Tram’s master, exhibition rights, and captions.
      </div>
      <ToolCallGroup
        label="Used 3 tools"
        runningLabel="Using tools…"
        duration={step >= 3 ? 2140 : undefined}
        defaultOpen
      >
        <ToolCallCard
          name="vault.find_master"
          summary="Finding the original 16 mm scan"
          icon={<DemoGlyph name="Folder" />}
          status={vaultStatus}
          startedAt={startedAt}
          duration={840}
          args={{ reel: "NR-021", kind: "source" }}
          result={{
            asset: "nr-021-master.mov",
            frameRate: "24000/1001",
            format: "16 mm",
            duration: "05:12",
            checksum: "verified",
          }}
        />
        {step >= 1 && (
          <ToolCallCard
            name="rights.find_release"
            summary="Checking exhibition rights"
            icon={<DemoGlyph name="Key" />}
            status={rightsStatus}
            startedAt={startedAt + 900}
            duration={620}
            args={{ reel: "NR-021", program: "Night Reels" }}
            result={{
              release: "MR-442",
              license: "Public exhibition",
              approved: true,
            }}
          />
        )}
        {step >= 2 && (
          <ToolCallCard
            name="captions.validate"
            summary={
              alignmentFailed
                ? "Proxy timebase differs from the source"
                : "All 64 cues align with the source"
            }
            icon={<DemoGlyph name="Terminal" />}
            status={alignmentStatus}
            startedAt={startedAt + 1900}
            duration={680}
            args={{ reel: "NR-021", timebase: alignmentFailed ? "24" : "24000/1001" }}
            error={alignmentFailed ? "Expected 23.976 fps, received 24 fps." : undefined}
            result={
              alignmentFailed
                ? undefined
                : {
                    cues: 64,
                    driftMs: 36,
                    source: "nr-021-master.mov",
                  }
            }
            onRetry={() => {
              setAlignmentFailed(false);
              console.log("Retried against the source scan");
            }}
          />
        )}
      </ToolCallGroup>
    </div>
  );
}
