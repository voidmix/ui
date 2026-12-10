import { useState } from "react";
import { ApprovalCard, type ApprovalStatus } from "@voidmix/ui/components/approval-card";
import { archiveBatch, archiveClips } from "./archive-review";

const exception = archiveClips[2];

export default function Example() {
  const [status, setStatus] = useState<ApprovalStatus>("pending");

  return (
    <div className="mx-auto grid w-full max-w-[440px] gap-3">
      <ApprovalCard
        title={`Keep ${exception.title} off the program?`}
        description={`${archiveBatch.id} · Unsigned interview release`}
        risk="high"
        status={status}
        approveLabel="Confirm hold"
        denyLabel="Ask Rights to check"
        shortcuts
        preview={
          <p className="text-xs leading-5 text-foreground">
            The other two reels can go to rehearsal. This interview needs the contributor’s
            signature before it can be shown publicly.
          </p>
        }
        details={[
          { label: "Reel", value: `${exception.id} · ${exception.runtime}` },
          { label: "Captions", value: `${exception.cues} cues` },
          { label: "Destination", value: "Rights review" },
        ]}
        onApprove={() => setStatus("approved")}
        onDeny={() => setStatus("denied")}
      />
      {status !== "pending" && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setStatus("pending")}
            className="cursor-pointer text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Reset decision
          </button>
        </div>
      )}
    </div>
  );
}
