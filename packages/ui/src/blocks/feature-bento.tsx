"use client";

import { useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type BentoFeatureItem = {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  span?: "wide" | "default";
  metric?: string;
  metricLabel?: string;
  visual?: ReactNode;
};

export type FeatureBentoProps = {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  items?: BentoFeatureItem[];
  className?: string;
};

function LatencyVisual() {
  const [region, setRegion] = useState<"us" | "eu" | "ap">("us");
  const bars: Record<"us" | "eu" | "ap", number[]> = {
    us: [36, 42, 28, 34, 48, 31, 24, 38, 29, 33, 26, 30],
    eu: [44, 52, 40, 46, 56, 39, 34, 48, 41, 45, 38, 42],
    ap: [54, 48, 62, 51, 58, 47, 50, 55, 49, 53, 46, 52],
  };
  const p95 = region === "us" ? "38 ms" : region === "eu" ? "49 ms" : "56 ms";

  return (
    <div className="mt-4 rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-control bg-muted p-0.5">
          {(["us", "eu", "ap"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegion(r)}
              data-active={region === r || undefined}
              className={cn(
                "h-5 cursor-pointer rounded-[calc(var(--radius-control)-2px)] px-2 font-mono text-[10px] font-medium uppercase text-muted-foreground transition-colors hover:text-foreground data-[active]:bg-card data-[active]:text-foreground data-[active]:shadow-xs",
                focus,
              )}
            >
              {r}
            </button>
          ))}
        </div>
        <span className="font-mono text-[11px] font-medium text-success">p95 {p95}</span>
      </div>
      <div className="mt-3 flex h-12 items-end gap-1">
        {bars[region].map((height, index) => (
          <span
            key={index}
            style={{ height: `${height}%` }}
            className="flex-1 rounded-xs bg-foreground/15 transition-[height,background-color] duration-200 hover:bg-foreground/45"
          />
        ))}
      </div>
    </div>
  );
}

function ApprovalVisual() {
  const [status, setStatus] = useState<"pending" | "approved">("pending");
  return (
    <div className="mt-4 rounded-lg border border-border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-mono text-foreground">deploy: prod-us-east</span>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 font-medium",
            status === "approved" ? "bg-success-soft text-success" : "bg-warning-soft text-warning",
          )}
        >
          {status === "approved" ? "Approved" : "Pending"}
        </span>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] text-muted-foreground">Risk: medium · 4 files</span>
        <button
          type="button"
          onClick={() => setStatus((s) => (s === "pending" ? "approved" : "pending"))}
          className={cn(
            "h-6 cursor-pointer rounded-control border border-border bg-card px-2.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted",
            focus,
          )}
        >
          {status === "approved" ? "Reset" : "Approve"}
        </button>
      </div>
    </div>
  );
}

function RoutingVisual() {
  const steps = [
    { label: "Classifier", latency: "14 ms", tone: "bg-info" },
    { label: "Tool sandbox", latency: "82 ms", tone: "bg-success" },
    { label: "Verifier", latency: "21 ms", tone: "bg-warning" },
  ];
  return (
    <div className="mt-4 space-y-1.5 rounded-lg border border-border bg-muted/30 p-3">
      {steps.map((step) => (
        <div key={step.label} className="flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-2 text-foreground">
            <span className={cn("size-1.5 rounded-full", step.tone)} aria-hidden="true" />
            {step.label}
          </span>
          <span className="font-mono text-muted-foreground tabular-nums">{step.latency}</span>
        </div>
      ))}
    </div>
  );
}

function AuditVisual() {
  const rows = [
    { id: "evt_91a", op: "git.merge", state: "verified" },
    { id: "evt_91b", op: "stripe.refund", state: "gated" },
    { id: "evt_91c", op: "slack.notify", state: "verified" },
  ];
  return (
    <div className="mt-4 divide-y divide-border/70 rounded-lg border border-border bg-muted/30 font-mono text-[11px]">
      {rows.map((row) => (
        <div key={row.id} className="flex items-center justify-between px-3 py-1.5">
          <span className="text-muted-foreground">{row.id}</span>
          <span className="text-foreground">{row.op}</span>
          <span className={row.state === "verified" ? "text-success" : "text-warning"}>
            {row.state}
          </span>
        </div>
      ))}
    </div>
  );
}

const defaultItems: BentoFeatureItem[] = [
  {
    id: "latency",
    eyebrow: "Edge execution",
    title: "Sub-50ms tool dispatch across regions",
    description:
      "Execute sandboxed agent steps close to your data plane with automatic regional failover and live tail telemetry.",
    span: "wide",
    metric: "38 ms",
    metricLabel: "Median p95",
    visual: <LatencyVisual />,
  },
  {
    id: "approvals",
    eyebrow: "Human in the loop",
    title: "Policy-driven approval gates",
    description:
      "Pause high-impact mutations for one-click review while low-risk reads run autonomously.",
    span: "default",
    visual: <ApprovalVisual />,
  },
  {
    id: "routing",
    eyebrow: "Model orchestration",
    title: "Deterministic multi-step routing",
    description:
      "Pair fast classifiers with frontier reasoners and verify every structured output before side effects execute.",
    span: "default",
    visual: <RoutingVisual />,
  },
  {
    id: "audit",
    eyebrow: "Replayable ledger",
    title: "Every prompt, diff, and tool call indexed",
    description:
      "Inspect exact token budgets, rewind failed branches, and export signed compliance logs in one click.",
    span: "wide",
    metric: "100%",
    metricLabel: "Trace coverage",
    visual: <AuditVisual />,
  },
];

export function FeatureBento({
  eyebrow = "Platform architecture",
  title = "Built for production agent teams",
  subtitle = "Everything you need to observe, govern, and scale autonomous workflows without sacrificing speed.",
  items = defaultItems,
  className,
}: FeatureBentoProps) {
  return (
    <section
      data-slot="feature-bento"
      className={cn("@container/bento mx-auto w-full max-w-[960px] text-foreground", className)}
    >
      <div className="max-w-[540px] space-y-2">
        {eyebrow && (
          <p className="font-mono text-[11px] font-medium tracking-wider uppercase text-muted-foreground">
            {eyebrow}
          </p>
        )}
        <h2 className="text-2xl font-semibold tracking-tight text-balance text-foreground">
          {title}
        </h2>
        {subtitle && <p className="text-sm leading-6 text-muted-foreground">{subtitle}</p>}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 @min-[560px]/bento:grid-cols-12">
        {items.map((item) => (
          <article
            key={item.id}
            data-slot="feature-bento-card"
            className={cn(
              "group flex flex-col justify-between rounded-panel border border-border bg-card p-5 transition-colors hover:border-foreground/20",
              item.span === "wide"
                ? "@min-[560px]/bento:col-span-7"
                : "@min-[560px]/bento:col-span-5",
            )}
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <span className="font-mono text-[11px] font-medium text-muted-foreground">
                  {item.eyebrow}
                </span>
                {item.metric && (
                  <div className="text-right">
                    <div className="font-mono text-sm font-semibold tabular-nums text-foreground">
                      {item.metric}
                    </div>
                    {item.metricLabel && (
                      <div className="text-[10px] text-muted-foreground">{item.metricLabel}</div>
                    )}
                  </div>
                )}
              </div>
              <h3 className="mt-2 text-base font-semibold tracking-tight text-foreground">
                {item.title}
              </h3>
              <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{item.description}</p>
            </div>
            {item.visual}
          </article>
        ))}
      </div>
    </section>
  );
}
