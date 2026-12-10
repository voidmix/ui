import { useState } from "react";
import { Avatar } from "@voidmix/ui/components/avatar";
import { Button } from "@voidmix/ui/components/button";
import { Card, CardContent, CardFooter, CardHeader } from "@voidmix/ui/components/card";
export default function Example() {
  const [mode, setMode] = useState<"draft" | "send">("draft");

  return (
    <div className="mx-auto flex w-full max-w-[400px] flex-col gap-4">
      <Card>
        <CardHeader
          icon={<Avatar name="Support triage" kind="agent" working size={32} />}
          title="Support triage"
          description="Sorts new tickets and drafts the first reply"
        />
        <CardContent>
          <dl className="m-0 grid grid-cols-3 gap-3">
            {[
              { label: "Tickets", value: "142" },
              { label: "Resolved", value: "96%" },
              { label: "Spent today", value: "$4.20" },
            ].map((stat) => (
              <div key={stat.label}>
                <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                <dd className="m-0 mt-0.5 text-sm font-medium text-foreground tabular-nums">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
        <CardFooter className="justify-between border-t border-border/50 pt-3">
          <span>Running · started 2 min ago</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => console.log("Opened Support triage")}
          >
            Open
          </Button>
        </CardFooter>
      </Card>

      <div>
        <div className="mb-2 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
          Replies
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Card
            interactive
            selected={mode === "draft"}
            onClick={() => {
              setMode("draft");
              console.log("Selected Draft only");
            }}
          >
            <CardHeader title="Draft only" description="You send every reply" />
          </Card>
          <Card
            interactive
            selected={mode === "send"}
            onClick={() => {
              setMode("send");
              console.log("Selected Send for me");
            }}
          >
            <CardHeader title="Send for me" description="Asks before refunds" />
          </Card>
        </div>
      </div>
    </div>
  );
}
