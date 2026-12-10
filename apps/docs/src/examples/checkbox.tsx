import { useState } from "react";
import { Checkbox } from "@voidmix/ui/components/checkbox";
export default function Example() {
  const [mentions, setMentions] = useState(true);
  const [approvals, setApprovals] = useState(false);
  const [weekly, setWeekly] = useState(false);
  const [keepCopy, setKeepCopy] = useState(true);
  const [agreed, setAgreed] = useState(false);

  const all = mentions && approvals && weekly;
  const some = (mentions || approvals || weekly) && !all;

  return (
    <div className="mx-auto w-full max-w-[360px]">
      <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-xs">
        <div className="text-[13px] font-medium text-foreground">Email me about</div>
        <Checkbox
          label="Everything"
          checked={all}
          indeterminate={some}
          onChange={(e) => {
            const next = e.currentTarget.checked;
            setMentions(next);
            setApprovals(next);
            setWeekly(next);
          }}
        />
        <div className="ms-5 flex flex-col gap-2.5">
          <Checkbox
            label="Mentions"
            description="Someone mentions you in a chat or a file"
            checked={mentions}
            onChange={(e) => setMentions(e.currentTarget.checked)}
          />
          <Checkbox
            label="Approvals"
            description="An agent waits for your OK before it acts"
            checked={approvals}
            onChange={(e) => setApprovals(e.currentTarget.checked)}
          />
          <Checkbox
            label="Weekly summary"
            checked={weekly}
            onChange={(e) => setWeekly(e.currentTarget.checked)}
          />
        </div>
        <Checkbox
          variant="card"
          label="Keep a copy of every run"
          description="Inputs and outputs stay for 30 days, so you can replay a run."
          checked={keepCopy}
          onChange={(e) => setKeepCopy(e.currentTarget.checked)}
        />
        <Checkbox
          label="I agree to the terms of service"
          checked={agreed}
          error={agreed ? undefined : "Agree to the terms to continue."}
          onChange={(e) => setAgreed(e.currentTarget.checked)}
        />
      </div>
    </div>
  );
}
