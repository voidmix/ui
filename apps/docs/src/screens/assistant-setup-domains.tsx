"use client";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import ArrowRight02Icon from "@hugeicons/core-free-icons/ArrowRight02Icon";
import {
  brandFrom,
  ChipField,
  Icon,
  OnboardingFrame,
  Steps,
  type OnboardingStepProps,
} from "./internal/onboarding";
import { Preview } from "./internal/onboarding-preview";
export type OnboardingWebsiteProps = OnboardingStepProps & {
  defaultDomains?: string[];

  autoType?: string;

  onContinue?: (domains: string[]) => void;
};

export const cleanDomain = (raw: string) =>
  raw
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/^www\./, "")
    .replace(/[/?#].*$/, "")
    .replace(/\.$/, "");
const isDomain = (d: string) => /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(d);

export function AssistantSetupDomainsScreen({
  defaultDomains = [],
  autoType,
  onContinue,
  step = 1,
  steps = 4,
  ...frame
}: OnboardingWebsiteProps) {
  const [domains, setDomains] = useState<string[]>(
    defaultDomains.map(cleanDomain).filter(isDomain),
  );
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);
  const typed = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();

  useEffect(() => {
    if (!autoType || domains.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setDomains([cleanDomain(autoType)]);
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
          setDomains((d) => (d.length ? d : [cleanDomain(autoType)]));
          setValue("");
        }, 700);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [autoType]);

  const pending = cleanDomain(value);

  const brand = brandFrom(domains[0] ?? (isDomain(pending) ? pending : undefined));

  const add = () => {
    if (!pending) return true;
    if (!isDomain(pending)) {
      setError(true);
      return false;
    }
    setDomains((d) => (d.includes(pending) ? d : [...d, pending]));
    setValue("");
    setError(false);
    return true;
  };
  const remove = (d: string) => {
    setDomains((all) => all.filter((x) => x !== d));
    input.current?.focus();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!add()) return;
    const all =
      pending && isDomain(pending) && !domains.includes(pending) ? [...domains, pending] : domains;
    if (all.length) onContinue?.(all);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    typed.current = true;

    if (e.key === "Enter" && value.trim()) {
      e.preventDefault();
      add();
      return;
    }
    if (e.key === "Backspace" && !value && domains.length) setDomains((d) => d.slice(0, -1));
    if ((e.key === "," || e.key === " ") && value) {
      e.preventDefault();
      add();
    }
  };
  const canContinue = domains.length > 0 || isDomain(pending);

  return (
    <OnboardingFrame
      {...frame}
      preview={
        <Preview
          brand={brand}
          domains={domains}
          pending={isDomain(pending) ? pending : undefined}
          focus="table"
        />
      }
    >
      <Steps step={step} steps={steps} />
      <h1 className="ui-obw-title">What's your company's website?</h1>
      <p className="ui-obw-sub">
        Your assistant learns from it. Add your docs or help center, too.
      </p>

      <form className="ui-obw-form" onSubmit={submit} noValidate>
        <ChipField
          chips={domains}
          onRemove={remove}
          brand={brand}
          hint={
            <p
              id={hintId}
              className="ui-obw-hint"
              data-error={error || undefined}
              aria-live="polite"
            >
              {error ? "That doesn't look like a domain – try northwind.com" : "\u00a0"}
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
              setError(false);
            }}
            onKeyDown={onKey}
            placeholder={domains.length ? "Add another domain" : "northwind.com"}
            aria-label="Website or docs domain"
            aria-invalid={error || undefined}
            aria-describedby={hintId}
            inputMode="url"
            autoComplete="url"
            autoCapitalize="off"
            spellCheck={false}
          />
          <button
            type="button"
            className="ui-obw-btn"
            aria-label="Add domain"
            title="Add domain"
            onClick={() => add()}
            disabled={!value.trim()}
          >
            <Icon icon={Add01Icon} size={14} />
          </button>
          <button
            type="submit"
            className="ui-obw-btn ui-obw-btn--go"
            aria-label="Continue"
            title="Continue"
            disabled={!canContinue}
          >
            <Icon icon={ArrowRight02Icon} size={14} />
          </button>
        </ChipField>
      </form>
    </OnboardingFrame>
  );
}
