"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import ArrowRight02Icon from "@hugeicons/core-free-icons/ArrowRight02Icon";
import {
  ChipField,
  Icon,
  OnboardingFrame,
  Steps,
  brandFrom,
  type OnboardingStepProps,
} from "./internal/onboarding";
import { Preview } from "./internal/onboarding-preview";

export type OnboardingBrandProps = OnboardingStepProps & {
  domain?: string;

  defaultNames?: string[];

  autoType?: string;

  onContinue?: (names: string[]) => void;
};

const cleanName = (raw: string) => raw.trim().replace(/\s+/g, " ").slice(0, 60);
const same = (a: string, b: string) =>
  a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;

export function AssistantSetupBrandScreen({
  domain = "northwind.com",
  defaultNames,
  autoType,
  onContinue,
  step = 2,
  steps = 4,
  ...frame
}: OnboardingBrandProps) {
  const [names, setNames] = useState<string[]>(() =>
    (defaultNames ?? [brandFrom(domain)]).map(cleanName).filter(Boolean),
  );
  const [value, setValue] = useState("");
  const typed = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();

  useEffect(() => {
    if (!autoType) return;
    const add = () =>
      setNames((n) => (n.some((x) => same(x, autoType)) ? n : [...n, cleanName(autoType)]));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      add();
      return;
    }
    let i = 0;
    let timer = window.setTimeout(function tick() {
      if (typed.current) return;
      i++;
      setValue(autoType.slice(0, i));
      if (i < autoType.length) timer = window.setTimeout(tick, 70 + Math.random() * 60);
      else
        timer = window.setTimeout(() => {
          if (typed.current) return;
          add();
          setValue("");
        }, 700);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [autoType]);

  const pending = cleanName(value);

  const brand = names[0] ?? pending;

  const withPending = () =>
    pending && !names.some((n) => same(n, pending)) ? [...names, pending] : names;
  const add = () => {
    if (!pending) return;
    setNames(withPending());
    setValue("");
  };
  const remove = (name: string) => {
    setNames((all) => all.filter((x) => x !== name));
    input.current?.focus();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const all = withPending();
    setNames(all);
    setValue("");
    if (all.length) onContinue?.(all);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    typed.current = true;

    if (e.key === "Enter" && value.trim()) {
      e.preventDefault();
      add();
      return;
    }
    if (e.key === "Backspace" && !value && names.length) setNames((n) => n.slice(0, -1));
    if (e.key === "," && value) {
      e.preventDefault();
      add();
    }
  };

  return (
    <OnboardingFrame
      {...frame}
      preview={<Preview brand={brand} aliases={names.slice(1)} domains={[domain]} focus="agent" />}
    >
      <Steps step={step} steps={steps} />
      <h1 className="ui-obw-title">What's your company called?</h1>
      <p className="ui-obw-sub">Your assistant introduces itself with it. Add short forms, too.</p>

      <form className="ui-obw-form" onSubmit={submit} noValidate>
        <ChipField
          chips={names}
          onRemove={remove}
          brand={brand}
          mark={false}
          label="Company names"
          hint={
            <p id={hintId} className="ui-obw-hint" aria-live="polite">
              {names.length > 1 ? "The first name is the one your assistant uses" : " "}
            </p>
          }
        >
          <input
            ref={input}
            className="ui-obw-input"
            value={value}
            onChange={(e) => {
              typed.current = true;
              setValue(e.target.value);
            }}
            onKeyDown={onKey}
            placeholder={names.length ? "Add a short form" : brandFrom(domain) || "Company name"}
            aria-label="Company name"
            aria-describedby={hintId}
            autoComplete="organization"
            spellCheck={false}
          />
          <button
            type="button"
            className="ui-obw-btn"
            aria-label="Add name"
            title="Add name"
            onClick={add}
            disabled={!pending}
          >
            <Icon icon={Add01Icon} size={14} />
          </button>
          <button
            type="submit"
            className="ui-obw-btn ui-obw-btn--go"
            aria-label="Continue"
            title="Continue"
            disabled={!names.length && !pending}
          >
            <Icon icon={ArrowRight02Icon} size={14} />
          </button>
        </ChipField>
      </form>
    </OnboardingFrame>
  );
}
