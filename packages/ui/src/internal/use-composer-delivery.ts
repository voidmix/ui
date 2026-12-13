import { useRef, useState } from "react";
import type { UseControllableStateOptions } from "../hooks/use-controllable-state";
import { useIsomorphicLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { useComposerDraft } from "./use-composer-draft";
import { useTransaction } from "./use-transaction";

type DeliveryOptions = {
  scope?: unknown;
  reportDecline?: boolean;
} & UseControllableStateOptions<string>;

export function useComposerDelivery({ scope, reportDecline, ...options }: DeliveryOptions) {
  const [text, edit, capture] = useComposerDraft(options);
  const transaction = useTransaction(scope);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);
  useIsomorphicLayoutEffect(() => setFailed(false), [scope, text]);

  function deliver(
    work: () => unknown,
    {
      accepted,
      submitted = text,
      operation = transaction,
    }: {
      accepted?: () => void;
      submitted?: string;
      operation?: ReturnType<typeof useTransaction>;
    } = {},
  ) {
    const draft = capture();
    let attempt: number;
    function fail() {
      if (attempt === latest.current && draft.current()) setFailed(true);
    }
    return operation.run(
      () => {
        // Only a started operation can supersede an in-flight send or queue.
        attempt = ++latest.current;
        setFailed(false);
        return work();
      },
      (result) => {
        if (attempt !== latest.current) return;
        if (result === false) {
          if (reportDecline) fail();
          return;
        }
        if (submitted === text) draft.clear();
        accepted?.();
      },
      fail,
    );
  }
  return { text, edit, deliver, pending: transaction.pending, failed };
}
