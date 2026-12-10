import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@voidmix/ui/hooks";
import { RootCauseTree, type Cause } from "@voidmix/ui/components/root-cause-tree";
import { DemoGlyph } from "./demo-glyph";

const couponFile = "app/checkout/coupon.ts";
const totalFile = "app/cart/total.ts";

const FAILURE: Cause & { detail?: string } = {
  id: "checkout-fail",
  title: "Checkout tests failing",
  detail: "4 of 12",
  gate: "or",
  status: "confirmed",
  icon: (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <rect x="1.5" y="2.5" width="13" height="11" rx="2.5" />
      <path d="m4 6 2 2-2 2m4 0h3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  files: ["tests/checkout.test.ts"],
  children: [
    {
      id: "coupon-ignored",
      title: "Coupon ignored",
      gate: "and",
      status: "confirmed",
      verdict:
        "The coupon uses the wrong discount field, and the cart loses the discount when it refreshes.",
      icon: <DemoGlyph name="Stripe" />,
      files: [couponFile, totalFile],
      at: 217_000,
      children: [
        {
          id: "sent-amount",
          title: "Sent as amount",
          status: "confirmed",
          verdict: "Stripe reads the value as $20 off. The coupon should take 20% off.",
          icon: <DemoGlyph name="Stripe" />,
          files: [couponFile],
          at: 205_000,
          evidence: {
            kind: "Diff",
            source: couponFile,
            content: [
              "- discounts: [{ coupon: code, amount_off: value }]",
              "+ discounts: [{ coupon: code, percent_off: value }]",
            ].join("\n"),
          },
        },
        {
          id: "cart-drops",
          title: "Cart drops it",
          status: "confirmed",
          verdict: "Refreshing the cart overwrites the discounted total with the original price.",
          icon: <DemoGlyph name="GitHub" />,
          files: [totalFile, "app/cart/use-cart.ts"],
          at: 217_000,
          evidence: {
            kind: "Log",
            source: "checkout.test.ts",
            content: [
              "applyCoupon(LAUNCH20)   total 199.00 → 159.20",
              "updateCart()            total 159.20 → 199.00",
              "✕ expected 159.20, received 199.00",
            ].join("\n"),
          },
        },
      ],
    },
    {
      id: "stripe-errors",
      title: "Stripe errors",
      status: "ruled-out",
      verdict: "All 14 Stripe requests returned HTTP 200.",
      icon: <DemoGlyph name="Stripe" />,
      files: ["logs/stripe.log"],
      at: 177_000,
      evidence: {
        kind: "Tool call",
        source: "stripe.logs.list",
        content: '{ "since": "14:02", "status": "error" }\n→ 0 results',
      },
    },
    {
      id: "stale-fixtures",
      title: "Stale fixtures",
      status: "ruled-out",
      verdict: "Both price IDs in the latest fixtures match the Stripe catalog.",
      icon: <DemoGlyph name="Database" />,
      files: ["fixtures/prices.json"],
      at: 189_000,
      evidence: {
        kind: "Query",
        source: "fixtures/prices.json",
        content: "price_monthly   1900   ✓ in Stripe\nprice_yearly   18000   ✓ in Stripe",
      },
    },
  ],
};

// Playback time is independent of the timestamps in the recorded run.
const checks: Record<string, [start: number, end: number]> = {
  "stripe-errors": [1800, 3500],
  "stale-fixtures": [4400, 6200],
  "coupon-ignored": [7100, 12600],
  "sent-amount": [8100, 9800],
  "cart-drops": [10700, 12600],
};
const timeline = Object.values(checks)
  .flat()
  .sort((a, b) => a - b);

function atTime(cause: Cause, elapsed: number): Cause {
  const [start, end] = checks[cause.id];
  if (elapsed >= end) return cause;
  return {
    ...cause,
    status: elapsed < start ? "open" : "checking",
    verdict: undefined,
    evidence: undefined,
    children: cause.children?.map((child) => atTime(child, elapsed)),
  };
}

export default function Example() {
  const reduced = useReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [inspecting, setInspecting] = useState(false);
  const [notice, setNotice] = useState("");
  const next = timeline.find((time) => time > elapsed);
  // Inspection can hold the finished result, but must never skip pending checks.
  const playing = visible && !reduced && (next !== undefined || !inspecting);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setElapsed(next ?? 0), next ? next - elapsed : 10000);
    return () => window.clearTimeout(timer);
  }, [playing, next, elapsed]);

  const failure =
    reduced || next === undefined
      ? FAILURE
      : {
          ...FAILURE,
          children: FAILURE.children?.map((cause) => atTime(cause, elapsed)),
        };
  function inspect({ target }: { target: EventTarget }) {
    if (!(target instanceof Element) || !target.closest('[role="treeitem"], pre, button')) return;
    setInspecting(true);
    setNotice("");
  }
  return (
    <div
      ref={host}
      className="mx-auto min-h-[620px] w-full max-w-[680px]"
      onFocusCapture={inspect}
      onClickCapture={inspect}
    >
      <RootCauseTree
        title="Root cause"
        failure={failure}
        onAction={(cause, action) => {
          if (action === "retry") {
            setInspecting(false);
            setElapsed(checks[cause.id][0]);
            setNotice(reduced ? "Check completed in preview." : "");
          } else {
            setNotice(
              cause.id === "sent-amount"
                ? "Send the discount as percent_off to apply a percentage."
                : "Reapply the coupon when updating the cart.",
            );
          }
        }}
      />
      <div role="status" className="mt-2 text-xs text-muted-foreground">
        {notice}
      </div>
    </div>
  );
}
