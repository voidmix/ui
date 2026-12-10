import { useState } from "react";
import { MessageActions, MessageText } from "@voidmix/ui/components/message-actions";
const VERSIONS = [
  "Version 2.4 adds shared workspaces, cuts sync time in half and fixes the export bug on Windows.",
  "Release 2.4 ships shared workspaces, 2× faster background sync, and a fix for Windows CSV exports.",
  "In 2.4: collaborate in shared workspaces, sync twice as fast, and export cleanly on Windows.",
];

export default function Example() {
  const [version, setVersion] = useState(0);
  const [regenerating, setRegenerating] = useState(false);

  return (
    <div className="mx-auto w-full max-w-[440px]">
      <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-4 shadow-xs">
        <div className="self-end max-w-[82%] rounded-xl bg-muted/75 px-3 py-2 text-[13px] leading-5 text-foreground">
          Summarize the 2.4 release notes in one sentence.
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-2 rounded-[2px] bg-[#D97757]" aria-hidden="true" />
            <span>Sonnet 5.5</span>
          </div>
          <MessageText version={version} className="text-[13px] leading-5 text-foreground">
            {VERSIONS[version] ?? VERSIONS[0]}
          </MessageText>
          <MessageActions
            text={VERSIONS[version]}
            versions={VERSIONS.length}
            version={version}
            onVersionChange={setVersion}
            regenerating={regenerating}
            onCopy={() => console.log("Copied reply")}
            onRegenerate={() => {
              setRegenerating(true);
              window.setTimeout(() => {
                setVersion((v) => (v + 1) % VERSIONS.length);
                setRegenerating(false);
                console.log("Generated another phrasing");
              }, 750);
            }}
            onFeedback={(kind, reason) =>
              console.log(
                kind ? `Feedback: ${kind}${reason ? ` (${reason})` : ""}` : "Feedback cleared",
              )
            }
          />
        </div>
      </div>
    </div>
  );
}
