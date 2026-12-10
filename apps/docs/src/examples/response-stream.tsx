import { useEffect, useState } from "react";
import { ResponseStream, type ResponseStatus } from "@voidmix/ui/components/response-stream";
import { Button } from "@voidmix/ui/components/button";
const FULL_TEXT =
  "Roll the new billing page out in three steps. First, ship it behind a feature flag for internal workspaces and verify EUR seat proration on staging. Second, ramp 10% of new sign-ups while watching checkout conversion and webhook latency. Finally, flip existing accounts over after 48 clean hours and keep the legacy price IDs active for grandfathered renewals.";

export default function Example() {
  const [status, setStatus] = useState<ResponseStatus>("streaming");
  const [chars, setChars] = useState(64);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (status !== "streaming") return;
    const timer = window.setInterval(() => {
      setChars((n) => {
        if (n >= FULL_TEXT.length) {
          setStatus("done");
          return FULL_TEXT.length;
        }
        return Math.min(FULL_TEXT.length, n + 7);
      });
    }, 90);
    return () => window.clearInterval(timer);
  }, [status]);

  if (!visible) {
    return (
      <div className="mx-auto flex justify-center">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setVisible(true);
            setChars(18);
            setStatus("streaming");
          }}
        >
          Show answer
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-[520px] gap-3">
      <div className="flex justify-end">
        <span className="rounded-xl bg-foreground/[0.05] px-3 py-1.5 text-xs text-foreground dark:bg-foreground/[0.08]">
          How should we roll out the new billing page?
        </span>
      </div>
      <ResponseStream
        text={FULL_TEXT.slice(0, chars)}
        status={status}
        agent={{ id: "atlas", name: "Atlas" }}
        onStop={() => setStatus("stopped")}
        onContinue={() => setStatus("streaming")}
        onRetry={() => {
          setChars(18);
          setStatus("streaming");
        }}
        onRegenerate={() => {
          setChars(12);
          setStatus("streaming");
        }}
        onDismiss={() => {
          setVisible(false);
          console.log("Answer dismissed");
        }}
        meta={{ tokens: Math.round(chars / 4.2), ms: 4200 }}
      />
    </div>
  );
}
