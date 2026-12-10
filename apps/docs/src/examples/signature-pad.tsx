import { useState } from "react";
import { SignaturePad, type SignatureValue } from "@voidmix/ui/components/signature-pad";

export default function Example() {
  const [sig, setSig] = useState<SignatureValue | null>(null);

  return (
    <div className="mx-auto w-full max-w-[540px] space-y-2.5">
      <SignaturePad label="Authorized signer" onChange={setSig} />
      <p className="m-0 text-xs text-muted-foreground">
        {sig?.dataUrl
          ? "Drawn signature captured (PNG DataURL ready)."
          : sig?.typedText
            ? `Typed signature: "${sig.typedText}"`
            : "Draw with your pointer or switch to Type mode."}
      </p>
    </div>
  );
}
