"use client";

import "./assistant-setup-review.css";
import { useEffect, useState, type ReactNode } from "react";
import ArrowRight02Icon from "@hugeicons/core-free-icons/ArrowRight02Icon";
import {
  AgentMark,
  Icon,
  OnboardingFrame,
  type OnboardingStepProps,
  Steps,
  brandFrom,
} from "./internal/onboarding";
import { Preview, type ReplyLength, type Tone } from "./internal/onboarding-preview";

export type OnboardingReadyProps = OnboardingStepProps & {
  domains?: string[];

  brand?: string;

  aliases?: string[];

  name?: string;
  tone?: Tone;
  length?: ReplyLength;

  handoverTo?: string;

  onFinish?: () => void;

  onEdit?: (step: 1 | 2 | 3) => void;
};

const toneLabel: Record<Tone, string> = {
  friendly: "Friendly",
  neutral: "Neutral",
  formal: "Formal",
};
const lengthLabel: Record<ReplyLength, string> = {
  short: "short replies",
  balanced: "balanced replies",
  detailed: "detailed replies",
};

export function AssistantSetupReviewScreen({
  domains = ["northwind.com"],
  brand: brandProp,
  aliases = ["Northwind Co."],
  name: nameProp,
  tone = "neutral",
  length = "balanced",
  handoverTo = "support@northwind.com",
  onFinish,
  onEdit,
  step = 4,
  steps = 4,
  ...frame
}: OnboardingReadyProps) {
  const brand = brandProp ?? brandFrom(domains[0]);
  const name = nameProp?.trim() || `${brand} Assistant`;

  const [live, setLive] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = window.setTimeout(() => setLive(true), reduce ? 0 : 1300);
    return () => window.clearTimeout(t);
  }, []);

  const text = (t: string) => (
    <span className={"ui-obr-text min-w-0 overflow-hidden text-ellipsis"} title={t}>
      {t}
    </span>
  );
  const rows: { label: string; step: 1 | 2 | 3; value: ReactNode }[] = [
    {
      label: "Learns from",
      step: 1,
      value: domains.length ? (
        <span className={"ui-obr-name flex items-center gap-2 min-w-0"} title={domains.join(", ")}>
          {text(domains[0])}
          {domains.length > 1 && (
            <span
              className={"ui-obr-more flex-none h-[18px] rounded-[5px] text-[11px] leading-[18px]"}
            >
              +{domains.length - 1}
            </span>
          )}
        </span>
      ) : (
        text("No sources yet")
      ),
    },
    {
      label: "Name",
      step: 3,
      value: (
        <span className={"ui-obr-name flex items-center gap-2 min-w-0"}>
          <AgentMark id={brand || "assistant"} />
          {text(name)}
        </span>
      ),
    },
    { label: "Voice", step: 3, value: text(`${toneLabel[tone]}, ${lengthLabel[length]}`) },
    { label: "Hands over to", step: 3, value: text(handoverTo || "Nobody – it answers itself") },
  ];

  return (
    <OnboardingFrame
      {...frame}
      preview={
        <Preview
          brand={brand}
          aliases={aliases}
          domains={domains}
          agentName={name}
          tone={tone}
          length={length}
          handoverTo={handoverTo || undefined}
          live={live}
          focus="top"
        />
      }
    >
      <Steps step={step} steps={steps} />
      <h1 className="ui-obw-title">Your assistant is ready</h1>
      <p className="ui-obw-sub">Here's what it knows. You can change all of it later.</p>

      <div className={"ui-obw-form ui-obr grid gap-[22px] text-left"}>
        <dl className={"ui-obr-list grid gap-1 m-0"}>
          {rows.map((r) => (
            <div key={r.label} className={"ui-obr-row grid items-center gap-3 min-h-9"}>
              <dt>{r.label}</dt>
              <dd>{r.value}</dd>
              {onEdit && (
                <button
                  type="button"
                  className={"ui-obr-edit h-[26px] bg-transparent font-medium"}
                  onClick={() => onEdit(r.step)}
                  aria-label={`Edit ${r.label.toLowerCase()}`}
                >
                  Edit
                </button>
              )}
            </div>
          ))}
        </dl>
        <button
          type="button"
          className={"ui-obr-go inline-flex items-center justify-center gap-1.5 h-9 font-medium"}
          onClick={onFinish}
          data-autofocus
        >
          Open dashboard
          <Icon icon={ArrowRight02Icon} size={14} />
        </button>
      </div>
    </OnboardingFrame>
  );
}
