"use client";

import "./onboarding-frame.css";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import ArrowLeft02Icon from "@hugeicons/core-free-icons/ArrowLeft02Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import Logout03Icon from "@hugeicons/core-free-icons/Logout03Icon";

import { useOnboardingConfig, type OnboardingConfig } from "@voidmix/ui/ui/onboarding-provider";
import { pixelPattern, WAVE } from "../../../../../packages/ui/src/internal/pixel-pattern";

export const brandFrom = (domain?: string) =>
  (domain?.split(".")[0] ?? "")
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

export const Icon = ({
  icon,
  size = 16,
  stroke = 1.6,
}: {
  icon: IconSvgElement;
  size?: number;
  stroke?: number;
}) => <HugeiconsIcon icon={icon} size={size} strokeWidth={stroke} aria-hidden />;

export function Monogram({ name, size = 14 }: { name: string; size?: number }) {
  return (
    <span
      className="ui-obw-mono"
      style={{ width: size, height: size, fontSize: size * 0.62 }}
      aria-hidden
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export type OnboardingStepProps = OnboardingConfig & {
  autoFocus?: boolean;
  onBack?: () => void;
  className?: string;
  step?: number;
  steps?: number;
};

export function OnboardingFrame({
  children,
  preview,
  onBack,
  autoFocus,
  className,
  ...config
}: OnboardingConfig & {
  children: ReactNode;
  preview: ReactNode;
  autoFocus?: boolean;
  onBack?: () => void;
  className?: string;
}) {
  const { email, product, layout, logo, onLogout } = useOnboardingConfig(config);
  const stepRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!autoFocus) return;
    stepRef.current
      ?.querySelector<HTMLElement>("[data-autofocus], input:not([disabled])")
      ?.focus({ preventScroll: true });
  }, [autoFocus]);

  return (
    <div className={`ui-obw${className ? ` ${className}` : ""}`} data-layout={layout}>
      <header className="ui-obw-top">
        <span className="ui-obw-logo" aria-label={product} role="img">
          {logo ?? <LogoMark />}
        </span>
        {onBack && (
          <button type="button" className="ui-obw-chip-btn" onClick={onBack}>
            <Icon icon={ArrowLeft02Icon} size={14} />
            Back
          </button>
        )}
        <span className="ui-obw-account">
          Logged in as <b>{email}</b>
        </span>
        <button type="button" className="ui-obw-chip-btn" onClick={onLogout}>
          <Icon icon={Logout03Icon} size={14} />
          Log out
        </button>
      </header>

      <div className="ui-obw-preview" aria-hidden>
        {preview}
      </div>

      <main className="ui-obw-main">
        <div ref={stepRef} className="ui-obw-step">
          {children}
        </div>
      </main>

      <footer className="ui-obw-foot">
        <span>© 2026 {product}</span>
        <a href="#terms">Terms</a>
        <a href="#privacy">Privacy</a>
      </footer>
    </div>
  );
}

export function Steps({ step, steps }: { step: number; steps: number }) {
  return (
    <div className="ui-obw-steps" role="img" aria-label={`Step ${step} of ${steps}`}>
      {Array.from({ length: steps }, (_, i) => (
        <i key={i} data-on={i < step || undefined} />
      ))}
    </div>
  );
}

export function ChipField({
  chips,
  onRemove,
  brand,
  hint,
  mark = true,
  label = "Added domains",
  children,
}: {
  chips: string[];
  onRemove: (chip: string) => void;
  brand: string;
  hint?: ReactNode;

  mark?: boolean;

  label?: string;
  children: ReactNode;
}) {
  const list = useRef<HTMLUListElement>(null);
  const last = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, number>();
    for (const li of Array.from(el.children) as HTMLElement[]) {
      const key = li.dataset.chip!;
      const x = li.getBoundingClientRect().left;
      next.set(key, x);
      const was = last.current.get(key);
      if (was === undefined || reduce || was === x) continue;
      li.animate([{ transform: `translateX(${was - x}px)` }, { transform: "translateX(0)" }], {
        duration: 420,
        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      });
    }
    last.current = next;
  }, [chips]);

  return (
    <div className="ui-obw-field">
      <div className="ui-obw-boxwrap">
        <span className="ui-obw-glow" aria-hidden />
        <div className="ui-obw-box">{children}</div>
      </div>
      <ul ref={list} className="ui-obw-chips" aria-label={label}>
        {chips.map((c, i) => (
          <li key={c} data-chip={c} className="ui-obw-chip">
            {mark && <Monogram name={i === 0 ? brand || c : c} />}
            <span className="ui-obw-chip__text" title={c}>
              {c}
            </span>
            <button
              type="button"
              className="ui-obw-chip__x"
              aria-label={`Remove ${c}`}
              onClick={() => onRemove(c)}
            >
              <Icon icon={Cancel01Icon} size={12} stroke={2} />
            </button>
          </li>
        ))}
      </ul>
      {hint}
    </div>
  );
}

export function LogoMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 107 107" fill="currentColor" aria-hidden>
      <path d="M106.447 67.3367C106.447 69.7104 104.523 71.6348 102.149 71.6348H75.928C73.5542 71.6348 71.6299 73.5591 71.6299 75.9329V102.16C71.6299 104.534 69.7056 106.458 67.3318 106.458H35.8198C35.8185 106.458 35.8174 106.459 35.8174 106.46C35.8174 106.462 35.8163 106.463 35.8149 106.463H4.29811C1.92433 106.463 0 104.539 0 102.165V39.1262C0 36.7525 1.92433 34.8281 4.29811 34.8281H30.5193C32.8931 34.8281 34.8174 32.9038 34.8174 30.53V4.29812C34.8174 1.92433 36.7417 0 39.1155 0H102.149C104.523 0 106.447 1.92433 106.447 4.29811V67.3367ZM35.8174 66.3425C35.8174 68.7163 37.7417 70.6406 40.1155 70.6406H66.3318C68.7056 70.6406 70.6299 68.7163 70.6299 66.3425V40.1155C70.6299 37.7417 68.7056 35.8174 66.3318 35.8174H40.1155C37.7417 35.8174 35.8174 37.7417 35.8174 40.1155V66.3425Z" />
    </svg>
  );
}

export function AgentMark({
  id = "agent",
  color,
  busy,
  full,
}: {
  id?: string;
  color?: string;
  busy?: boolean;
  full?: boolean;
}) {
  const cells = full ? [1, 1, 1, 1, 1, 1, 1, 1, 1] : pixelPattern(id);
  return (
    <span
      className="ui-obw-agent-mark"
      data-busy={busy || undefined}
      data-full={full || undefined}
      style={color ? ({ "--obw-mark": color } as CSSProperties) : undefined}
      aria-hidden
    >
      {cells.map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}
