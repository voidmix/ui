import { useState } from "react";
import { OtpInput, type OtpStatus } from "@voidmix/ui/components/otp-input";
import { DemoGlyph } from "./demo-glyph";
const DEMO_CODE = "482913";

export default function Example() {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<OtpStatus>("idle");

  return (
    <div className="mx-auto w-full max-w-[380px]">
      <div className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs">
        <div className="flex flex-col items-center px-6 pt-6 pb-5 text-center">
          <span className="mb-3 grid size-9 place-items-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground">
            <DemoGlyph name="Gmail" />
          </span>
          <h3 className="m-0 text-sm font-medium text-foreground">Check your email</h3>
          <p className="mt-1 mb-4 text-xs text-muted-foreground">
            We sent a code to <strong className="font-medium text-foreground">maya@acme.com</strong>
          </p>
          <OtpInput
            length={6}
            separator={3}
            align="center"
            value={code}
            status={status}
            resendIn={30}
            onChange={(next) => {
              setCode(next);
              if (next && status !== "idle") setStatus("idle");
            }}
            onComplete={(entered) => {
              setStatus("verifying");
              window.setTimeout(() => {
                if (entered === DEMO_CODE) {
                  setStatus("success");
                  console.log("Code verified");
                } else {
                  setStatus("error");
                  console.log("Invalid verification code");
                }
              }, 600);
            }}
            onResend={() => {
              setCode("");
              setStatus("idle");
              console.log("Resent verification code to maya@acme.com");
            }}
          />
        </div>
        <div className="border-t border-border/60 bg-muted/25 px-4 py-2.5 text-center text-xs text-muted-foreground">
          Demo code: <span className="font-mono font-medium text-foreground">482 913</span>
        </div>
      </div>
    </div>
  );
}
