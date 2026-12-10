import { Button } from "@voidmix/ui/components/button";
import { toast, Toaster } from "@voidmix/ui/components/toaster";
export default function Example() {
  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col items-center gap-3 py-6">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          variant="secondary"
          onClick={() =>
            toast.success("Release notes saved", {
              description: "Shared with 4 reviewers in #releases.",
            })
          }
        >
          Success
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            toast.info("Agent paused", {
              description: "Billing triage is waiting for approval.",
              action: { label: "Resume", onClick: () => toast.success("Resumed Billing triage") },
            })
          }
        >
          With action
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            toast.promise(new Promise((resolve) => setTimeout(resolve, 1100)), {
              loading: "Deploying canary build…",
              success: "Canary live at v2.4.1",
              error: "Deploy failed",
            })
          }
        >
          Promise
        </Button>
        <Button
          variant="destructive"
          onClick={() =>
            toast.error("Stripe webhook failed", {
              description: "429 Too Many Requests — retrying in 5s.",
            })
          }
        >
          Error
        </Button>
      </div>
      <Toaster position="bottom-right" />
    </div>
  );
}
