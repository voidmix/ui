"use client";

import "./assistant-setup-behavior.css";
import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import ArrowRight02Icon from "@hugeicons/core-free-icons/ArrowRight02Icon";
import { Switch as UiSwitch } from "@voidmix/ui/components/switch";
import {
  Icon,
  OnboardingFrame,
  type OnboardingStepProps,
  Steps,
  brandFrom,
} from "./internal/onboarding";
import { Preview, type ReplyLength, type Tone } from "./internal/onboarding-preview";

export type OnboardingToneValues = {
  name: string;
  tone: Tone;
  length: ReplyLength;
  handover: boolean;
  email: string;
};

export type OnboardingToneProps = OnboardingStepProps & {
  domain?: string;

  brand?: string;

  aliases?: string[];

  defaultName?: string;
  defaultTone?: Tone;
  defaultLength?: ReplyLength;

  defaultHandover?: boolean;

  defaultEmail?: string;

  onContinue?: (values: OnboardingToneValues) => void;
};

const tones: { id: Tone; label: string }[] = [
  { id: "friendly", label: "Friendly" },
  { id: "neutral", label: "Neutral" },
  { id: "formal", label: "Formal" },
];
const lengths: { id: ReplyLength; label: string }[] = [
  { id: "short", label: "Short" },
  { id: "balanced", label: "Balanced" },
  { id: "detailed", label: "Detailed" },
];
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export function AssistantSetupBehaviorScreen({
  domain = "northwind.com",
  brand: brandProp,
  aliases = ["Northwind Co."],
  defaultName,
  defaultTone = "neutral",
  defaultLength = "balanced",
  defaultHandover = true,
  defaultEmail,
  onContinue,
  step = 3,
  steps = 4,
  ...frame
}: OnboardingToneProps) {
  const brand = brandProp ?? brandFrom(domain);
  const [name, setName] = useState(defaultName ?? `${brand} Assistant`);
  const [tone, setTone] = useState<Tone>(defaultTone);
  const [length, setLength] = useState<ReplyLength>(defaultLength);
  const [handover, setHandover] = useState(defaultHandover);
  const [address, setAddress] = useState(defaultEmail ?? `support@${domain}`);
  const valid = !!name.trim() && (!handover || isEmail(address));
  const id = useId();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) onContinue?.({ name: name.trim(), tone, length, handover, email: address.trim() });
  };

  return (
    <OnboardingFrame
      {...frame}
      preview={
        <Preview
          brand={brand}
          aliases={aliases}
          domains={[domain]}
          agentName={name}
          tone={tone}
          length={length}
          handoverTo={handover && isEmail(address) ? address.trim() : undefined}
          focus="chat"
        />
      }
    >
      <Steps step={step} steps={steps} />
      <h1 className="ui-obw-title">How should your assistant sound?</h1>
      <p className="ui-obw-sub">Give it a name, a voice and someone to ask.</p>

      <form className={"ui-obw-form ui-obt grid gap-[18px] text-left"} onSubmit={submit} noValidate>
        <div className={"ui-obt-field grid gap-2"}>
          <label className={"ui-obt-label grid font-medium"} htmlFor={`${id}-name`}>
            Name
          </label>
          <span className={"ui-obt-input flex h-9 rounded-[8px]"}>
            <input
              id={`${id}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              spellCheck={false}
              autoComplete="off"
            />
          </span>
        </div>

        <div className={"ui-obt-field grid gap-2"}>
          <span className={"ui-obt-label grid font-medium"} id={`${id}-tone`}>
            Tone
          </span>
          <Segmented options={tones} value={tone} onChange={setTone} labelledBy={`${id}-tone`} />
        </div>

        <div className={"ui-obt-field grid gap-2"}>
          <span className={"ui-obt-label grid font-medium"} id={`${id}-length`}>
            Reply length
          </span>
          <Segmented
            options={lengths}
            value={length}
            onChange={setLength}
            labelledBy={`${id}-length`}
          />
        </div>

        <div className={"ui-obt-field grid gap-2"}>
          <div className={"ui-obt-switch-row flex items-center justify-between gap-4"}>
            <span className={"ui-obt-label grid font-medium"} id={`${id}-hand`}>
              Hand over to a person
              <span className={"ui-obt-note text-[12px] font-normal leading-4"}>
                When it can't answer for sure
              </span>
            </span>
            <Switch on={handover} onChange={setHandover} labelledBy={`${id}-hand`} />
          </div>
          <span className={"ui-obt-input flex h-9 rounded-[8px]"} data-off={!handover || undefined}>
            <input
              type="email"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              disabled={!handover}
              aria-label="Hand over to"
              aria-invalid={(handover && !!address && !isEmail(address)) || undefined}
              autoComplete="email"
              spellCheck={false}
            />
          </span>
        </div>

        <button
          type="submit"
          className={
            "ui-obt-go inline-flex items-center justify-center gap-1.5 h-9 mt-1 font-medium"
          }
          disabled={!valid}
        >
          Continue
          <Icon icon={ArrowRight02Icon} size={14} />
        </button>
      </form>
    </OnboardingFrame>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  labelledBy,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  labelledBy: string;
}) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!dir) return;
    e.preventDefault();
    const i = (options.findIndex((o) => o.id === value) + dir + options.length) % options.length;
    onChange(options[i].id);
    (e.currentTarget.children[i] as HTMLElement | undefined)?.focus();
  };
  return (
    <div
      className={"ui-obt-seg grid gap-0.5 p-0.5 rounded-[8px]"}
      role="radiogroup"
      aria-labelledby={labelledBy}
      onKeyDown={onKey}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          tabIndex={value === o.id ? 0 : -1}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({
  on,
  onChange,
  labelledBy,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  labelledBy: string;
}) {
  return (
    <UiSwitch
      size="sm"
      checked={on}
      aria-labelledby={labelledBy}
      className="flex-none"
      onChange={(event) => onChange(event.target.checked)}
    />
  );
}
