"use client";

import { createUseNow } from "../internal/use-now";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { getEventTarget } from "../lib/dom";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type PermissionRisk = "safe" | "risky" | "destructive";
export type PermissionScope = "once" | "timed" | "always";

export type PermissionDecision = {
  allow: boolean;
  scope: PermissionScope;
  at: number;
  until?: number;
};

export type PermissionPreviewItem = {
  id: string;
  label: string;
  meta?: ReactNode;
  icon?: ReactNode;
};

export type PermissionRequestProps = {
  agent: { name: string; model?: string; avatar?: ReactNode };
  action: string;
  target?: string;
  toolIcon?: ReactNode;
  risk?: PermissionRisk;
  reason?: string;
  preview?: PermissionPreviewItem[];
  previewTitle?: string;
  previewLimit?: number;
  scopes?: PermissionScope[];
  scope?: PermissionScope;
  defaultScope?: PermissionScope;
  onScopeChange?: (scope: PermissionScope) => void;
  duration?: number;
  decision?: PermissionDecision | null;
  defaultDecision?: PermissionDecision | null;
  onDecisionChange?: (decision: PermissionDecision | null) => void;
  now?: number;
  className?: string;
};

const MIN = 60_000;

const EASE = "cubic-bezier(0.4, 0, 0.2, 1)";
const DAY = 24 * 60;
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const count = new Intl.NumberFormat("en");
const RISKS: PermissionRisk[] = ["safe", "risky", "destructive"];
const SCOPES: PermissionScope[] = ["once", "timed", "always"];

const hhmm = (t: number, from = Date.now()) => {
  const d = new Date(t);
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === new Date(from).toDateString()) return time;
  const week = Math.abs(t - from) < 6 * DAY * MIN;
  return `${d.toLocaleDateString([], week ? { weekday: "short" } : { month: "short", day: "numeric" })} ${time}`;
};

const span = (min: number) =>
  min >= DAY && min % DAY === 0
    ? `${min / DAY} day${min === DAY ? "" : "s"}`
    : min % 60 === 0
      ? `${min / 60} hour${min === 60 ? "" : "s"}`
      : `${min} min`;

const left = (ms: number) => {
  const m = Math.max(0, Math.ceil(ms / MIN));
  if (m >= DAY) {
    const h = Math.floor((m % DAY) / 60);
    return `${Math.floor(m / DAY)} d ${h ? `${h} h ` : ""}left`;
  }
  return m >= 60
    ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min ` : ""}left`
    : `${m} min left`;
};

const RISK: Record<PermissionRisk, string> = {
  safe: "",
  risky: "Risky",
  destructive: "Destructive",
};

const RiskyIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M13.9248 21H10.0752C5.44476 21 3.12955 21 2.27636 19.4939C1.42317 17.9879 2.60736 15.9914 4.97574 11.9985L6.90057 8.75333C9.17559 4.91778 10.3131 3 12 3C13.6869 3 14.8244 4.91777 17.0994 8.75332L19.0243 11.9985C21.3926 15.9914 22.5768 17.9879 21.7236 19.4939C20.8704 21 18.5552 21 13.9248 21Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
    <path
      d="M12 9V13"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
    <path
      d="M12.125 16.75H12M12.25 16.75C12.25 16.8881 12.1381 17 12 17C11.8619 17 11.75 16.8881 11.75 16.75C11.75 16.6119 11.8619 16.5 12 16.5C12.1381 16.5 12.25 16.6119 12.25 16.75Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
  </svg>
);

const DestructiveIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M5.92089 5.92089C8.15836 3.68342 9.2771 2.56468 10.5857 2.19562C11.5105 1.93479 12.4895 1.93479 13.4143 2.19562C14.7229 2.56468 15.8416 3.68342 18.0791 5.92089C20.3166 8.15836 21.4353 9.2771 21.8044 10.5857C22.0652 11.5105 22.0652 12.4895 21.8044 13.4143C21.4353 14.7229 20.3166 15.8416 18.0791 18.0791C15.8416 20.3166 14.7229 21.4353 13.4143 21.8044C12.4895 22.0652 11.5105 22.0652 10.5857 21.8044C9.2771 21.4353 8.15836 20.3166 5.92089 18.0791C3.68342 15.8416 2.56468 14.7229 2.19562 13.4143C1.93479 12.4895 1.93479 11.5105 2.19562 10.5857C2.56468 9.2771 3.68342 8.15836 5.92089 5.92089Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
    <path
      d="M12 8V12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
    <path
      d="M12.125 15.75H12M12.25 15.75C12.25 15.8881 12.1381 16 12 16C11.8619 16 11.75 15.8881 11.75 15.75C11.75 15.6119 11.8619 15.5 12 15.5C12.1381 15.5 12.25 15.6119 12.25 15.75Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
  </svg>
);

const CheckIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path
      d="M8 12.5L10.5 15L16 9"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
  </svg>
);

const CrossIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path
      d="M14.9994 15L9 9M9.00064 15L15 9"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
  </svg>
);

const ClockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path
      d="M12 8V12L14 14"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
    />
  </svg>
);

const DotIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="2.4" fill="currentColor" />
  </svg>
);

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

const hideBroken = (e: { target: EventTarget }) => {
  if (e.target instanceof HTMLImageElement) e.target.style.visibility = "hidden";
};

const useNow = createUseNow(1000);

export function PermissionRequest({
  agent,
  action,
  target,
  toolIcon,
  risk: riskProp = "risky",
  reason,
  preview = [],
  previewTitle = "What will happen",
  previewLimit: limitProp = 3,
  scopes: scopesProp = ["once", "timed", "always"],
  scope: scopeProp,
  defaultScope = "once",
  onScopeChange,
  duration: durationProp = 60,
  decision,
  defaultDecision = null,
  onDecisionChange,
  now: nowIn,
  className,
}: PermissionRequestProps) {
  const uid = useId();
  const risk = RISKS.includes(riskProp) ? riskProp : "risky";
  const scopes = scopesProp.filter((s) => SCOPES.includes(s));
  const duration =
    finite(durationProp) && durationProp > 0 ? Math.max(1, Math.round(durationProp)) : 60;
  const previewLimit = finite(limitProp) && limitProp >= 0 ? Math.floor(limitProp) : 3;
  const nowProp = finite(nowIn) ? nowIn : undefined;
  const name = agent.name?.trim() || "Agent";
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [innerDecision, setInnerDecision] = useState<PermissionDecision | null>(defaultDecision);
  const current = decision === undefined ? innerDecision : decision;
  const offered = scopes.filter((s) => !(s === "always" && risk === "destructive"));
  const [innerScope, setInnerScope] = useState<PermissionScope>(defaultScope);
  const wanted = scopeProp ?? innerScope;
  const scope = offered.includes(wanted) ? wanted : (offered[0] ?? "once");
  const setScope = (next: PermissionScope) => {
    setInnerScope(next);
    onScopeChange?.(next);
  };
  const [open, setOpen] = useState(false);

  const running =
    current?.allow &&
    current.scope === "timed" &&
    finite(current.until) &&
    nowProp === undefined &&
    current.until > Date.now();
  const tick = useNow(!!running);
  const now = nowProp ?? (running ? tick : Date.now());

  const decide = (next: PermissionDecision | null) => {
    setInnerDecision(next);
    onDecisionChange?.(next);
  };
  const allow = () => {
    const at = nowProp ?? Date.now();
    decide({
      allow: true,
      scope,
      at,
      until: scope === "timed" ? at + duration * MIN : undefined,
    });
  };
  const deny = () => decide({ allow: false, scope, at: nowProp ?? Date.now() });

  const onKey = (e: KeyboardEvent) => {
    if (current || e.defaultPrevented || e.nativeEvent.isComposing || e.repeat) return;
    const target = getEventTarget(e.nativeEvent);
    if (!(target instanceof Element) || target.closest('input, textarea, [contenteditable="true"]'))
      return;
    const tag = target.tagName;
    if (e.key === "Enter" && tag !== "BUTTON") {
      e.preventDefault();
      allow();
    } else if (e.key === "Escape") {
      e.preventDefault();
      deny();
    }
  };

  const expired = !!(current?.allow && finite(current.until) && now >= current.until);

  const cardRef = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  const shape = current
    ? expired
      ? "expired"
      : current.allow
        ? "allowed"
        : "denied"
    : `pending:${open}`;
  const lastShape = useRef(shape);
  if (cardRef.current && shape !== lastShape.current) height.current = cardRef.current.offsetHeight;
  useLayoutEffect(() => {
    if (lastShape.current === shape) return;
    lastShape.current = shape;
    const card = cardRef.current;
    if (!card || reduced() || !height.current) return;
    const to = card.offsetHeight;
    if (Math.abs(to - height.current) > 1) {
      card.animate([{ height: `${height.current}px` }, { height: `${to}px` }], {
        duration: 380,
        easing: EASE,
      });
    }
  }, [shape]);

  const allowLabel =
    scope === "once"
      ? "Allow once"
      : scope === "timed"
        ? `Allow for ${span(duration)}`
        : "Always allow";
  const scopeLabel = (s: PermissionScope) =>
    s === "once" ? "Just once" : s === "timed" ? span(duration) : "Always";
  const shown = open ? preview : preview.slice(0, previewLimit);
  const hidden = preview.length - shown.length;

  const result = () => {
    if (!current) return null;
    const at = finite(current.at) ? current.at : now;
    const until = finite(current.until) ? current.until : undefined;
    const total = until !== undefined ? until - at : 0;
    const share = total > 0 ? Math.max(0, Math.min(1, (until! - now) / total)) : 0;
    const kind = expired ? "expired" : current.allow ? "allowed" : "denied";
    const headline = expired
      ? "Access expired"
      : !current.allow
        ? "Denied"
        : current.scope === "once"
          ? "Allowed once"
          : current.scope === "timed"
            ? total > 0
              ? `Allowed for ${span(Math.round(total / MIN))}`
              : "Allowed"
            : "Always allowed";
    const note = expired
      ? `${name} will ask again`
      : !current.allow
        ? `${name} was told and won't do it`
        : current.scope === "timed"
          ? until !== undefined
            ? `${left(until - now)} · until ${hhmm(until, now)}`
            : "No end time given"
          : current.scope === "once"
            ? `At ${hhmm(at, now)} · it won't carry over`
            : `${name} won't ask for this again`;
    return (
      <div
        data-slot="permission-request-result"
        data-kind={kind}
        role="status"
        className="relative flex min-h-14 items-center gap-2.5 py-2.5 ps-4 pe-2.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
      >
        <span
          className={cn(
            "grid size-4 flex-none place-items-center motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-safe:fill-mode-both",
            kind === "allowed"
              ? "text-success"
              : kind === "denied"
                ? "text-destructive"
                : "text-muted-foreground",
          )}
        >
          {kind === "allowed" ? <CheckIcon /> : kind === "denied" ? <CrossIcon /> : <ClockIcon />}
        </span>
        <span className="grid min-w-0 flex-1">
          <span title={`${headline} · ${action}`} className="truncate font-medium text-foreground">
            {headline}
            <span className="font-normal text-muted-foreground">
              {" · "}
              <span dir="auto">{action}</span>
            </span>
          </span>
          <span
            title={note}
            className="truncate text-xs leading-4 tabular-nums text-muted-foreground"
          >
            {note}
          </span>
        </span>
        {current.allow && !expired && current.scope !== "once" ? (
          <button
            type="button"
            data-slot="permission-request-revoke"
            onClick={() => decide(null)}
            className="h-7 flex-none cursor-pointer rounded-sm border-0 bg-transparent px-2.5 font-sans text-xs font-medium text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-10 [-webkit-tap-highlight-color:transparent]"
          >
            Revoke
          </button>
        ) : (
          <button
            type="button"
            data-slot="permission-request-change"
            onClick={() => decide(null)}
            className="h-7 flex-none cursor-pointer rounded-sm border-0 bg-transparent px-2.5 font-sans text-xs font-medium text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-10 [-webkit-tap-highlight-color:transparent]"
          >
            {expired ? "Ask again" : "Change"}
          </button>
        )}
        {current.allow && current.scope === "timed" && until !== undefined && !expired && (
          <span
            data-slot="permission-request-drain"
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-0.5 bg-muted/60"
          >
            <span
              style={{ transform: `scaleX(${share})` }}
              className="block h-full origin-left bg-success/70 transition-transform duration-[900ms] ease-linear motion-reduce:transition-none [&:dir(rtl)]:origin-right forced-colors:bg-[Highlight]"
            />
          </span>
        )}
      </div>
    );
  };

  return (
    <div
      data-slot="permission-request"
      data-risk={risk}
      data-state={shape.split(":")[0]}
      className={cn(
        "@container relative box-border w-full max-w-[400px] font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased [&_h4]:m-0 [&_p]:m-0 [&_svg]:block [&_svg]:flex-none",
        className,
      )}
    >
      <div
        ref={cardRef}
        data-slot="permission-request-card"
        role={current ? undefined : "dialog"}
        aria-labelledby={current ? undefined : `${uid}-title`}
        aria-describedby={current || !reason ? undefined : `${uid}-why`}
        onKeyDown={onKey}
        className="overflow-hidden rounded-lg border border-border/70 bg-card shadow-xs focus-within:outline-none"
      >
        {current ? (
          result()
        ) : (
          <div
            key="ask"
            data-slot="permission-request-ask"
            className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
          >
            <div
              data-slot="permission-request-body"
              className={cn(preview.length === 0 && "pb-3.5")}
            >
              <header className="flex items-center gap-2.5 pt-3.5 ps-4 pe-3.5">
                <span
                  data-slot="permission-request-avatar"
                  data-logo={agent.avatar && !avatarFailed ? "" : undefined}
                  onErrorCapture={() => setAvatarFailed(true)}
                  className="grid size-7 flex-none place-items-center overflow-hidden rounded-[7px] border border-border/70 bg-card text-[11px] font-medium text-muted-foreground shadow-xs [&>img]:size-4 [&>img]:object-contain data-[logo]:[&>svg]:size-4"
                >
                  {agent.avatar && !avatarFailed ? agent.avatar : initials(name) || "AI"}
                </span>
                <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)]">
                  <span
                    id={`${uid}-title`}
                    className="wrap-anywhere text-muted-foreground [&_b]:font-medium [&_b]:text-foreground"
                  >
                    <b dir="auto">{name}</b> wants to <b dir="auto">{action}</b>
                  </span>
                  {(target || agent.model) && (
                    <span
                      title={target ?? agent.model}
                      className="flex min-w-0 items-center gap-[5px] truncate text-xs leading-4 text-muted-foreground"
                    >
                      {toolIcon && (
                        <span
                          onErrorCapture={hideBroken}
                          className="grid size-3 flex-none place-items-center overflow-hidden [&>img]:size-3 [&>img]:object-contain [&>svg]:size-3"
                        >
                          {toolIcon}
                        </span>
                      )}
                      <span dir="auto" className="min-w-0 truncate">
                        {target ?? agent.model}
                      </span>
                    </span>
                  )}
                </span>
                {risk !== "safe" && (
                  <span
                    data-slot="permission-request-risk"
                    data-risk={risk}
                    className={cn(
                      "mt-px inline-flex h-[18px] flex-none self-start items-center gap-[3px] rounded-[4px] ps-1 pe-1.5 text-[11px] leading-4 font-medium forced-colors:border forced-colors:border-[CanvasText]",
                      risk === "destructive"
                        ? "bg-destructive-soft text-destructive"
                        : "bg-warning-soft text-warning",
                    )}
                  >
                    {risk === "risky" ? <RiskyIcon /> : <DestructiveIcon />}
                    {RISK[risk]}
                  </span>
                )}
              </header>

              {reason && (
                <p
                  id={`${uid}-why`}
                  dir="auto"
                  className="mt-3 ms-[54px] me-4 border-s-2 border-border ps-2.5 text-xs leading-[18px] wrap-anywhere whitespace-pre-line text-muted-foreground @max-[340px]:ms-4"
                >
                  {reason}
                </p>
              )}

              {preview.length > 0 && (
                <section
                  data-slot="permission-request-preview"
                  aria-labelledby={`${uid}-what`}
                  data-open={open ? "" : undefined}
                  className="mt-3.5 border-t border-border/70 px-2.5 pt-3 pb-1"
                >
                  <h4
                    id={`${uid}-what`}
                    className="mx-1.5 mb-1 flex items-center gap-1.5 text-xs leading-4 font-normal text-muted-foreground"
                  >
                    <span dir="auto" className="min-w-0 wrap-anywhere">
                      {previewTitle}
                    </span>
                    <span className="grid h-4 min-w-4 flex-none place-items-center rounded-[4px] border border-border/70 bg-card px-1 text-[10px] leading-4 font-medium tabular-nums text-muted-foreground shadow-xs">
                      {count.format(preview.length)}
                    </span>
                  </h4>
                  <ul
                    className={cn(
                      "m-0 grid list-none grid-cols-[minmax(0,1fr)] p-0",
                      open && "max-h-[320px] overflow-y-auto overscroll-contain",
                    )}
                  >
                    {shown.map((p, i) => (
                      <li
                        key={`${p.id}#${i}`}
                        style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
                        className="flex min-h-[30px] items-center gap-2.5 rounded-sm px-1.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                      >
                        <span
                          onErrorCapture={hideBroken}
                          className="grid size-4 flex-none place-items-center overflow-hidden text-muted-foreground/80 [&>img]:size-4 [&>img]:object-contain [&>svg]:size-4"
                        >
                          {p.icon ?? <DotIcon />}
                        </span>
                        <span
                          dir="auto"
                          title={p.label}
                          className="min-w-0 flex-1 truncate text-foreground"
                        >
                          {p.label}
                        </span>
                        {p.meta != null && (
                          <span className="flex-none text-xs whitespace-nowrap tabular-nums text-muted-foreground">
                            {p.meta}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                  {(hidden > 0 || open) && preview.length > previewLimit && (
                    <button
                      type="button"
                      data-slot="permission-request-more"
                      aria-expanded={open}
                      onClick={() => setOpen((o) => !o)}
                      className="mb-1 ms-8 cursor-pointer border-0 bg-transparent py-0.5 font-sans text-xs leading-4 text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]"
                    >
                      {open ? "Show less" : `${count.format(hidden)} more`}
                    </button>
                  )}
                </section>
              )}
            </div>

            <div
              data-slot="permission-request-answer"
              className="grid gap-3 border-t border-border/70 px-4 pt-3 pb-4"
            >
              {offered.length > 1 && (
                <div
                  data-slot="permission-request-scopes"
                  role="radiogroup"
                  aria-label="How long"
                  className="flex gap-2 @max-[340px]:gap-1"
                >
                  {offered.map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={s === scope}
                      data-slot="permission-request-scope"
                      data-scope={s}
                      tabIndex={s === scope ? 0 : -1}
                      onClick={() => setScope(s)}
                      onKeyDown={(e) => {
                        const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                        if (!step) return;
                        e.preventDefault();
                        const next =
                          offered[
                            (offered.indexOf(scope) + step + offered.length) % offered.length
                          ];
                        setScope(next);
                        (
                          e.currentTarget.parentElement?.querySelector(
                            `[data-scope="${next}"]`,
                          ) as HTMLElement | null
                        )?.focus();
                      }}
                      className={cn(
                        "flex-1 cursor-pointer rounded-sm border-0 px-2 py-[3px] text-center font-sans text-xs leading-[18px] font-medium whitespace-nowrap transition-[color,background-color,box-shadow] duration-[180ms] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[340px]:px-1 @max-[340px]:py-1 [@media(pointer:coarse)]:px-2.5 [@media(pointer:coarse)]:py-2 [-webkit-tap-highlight-color:transparent]",
                        s === scope
                          ? "bg-card text-foreground shadow-xs ring-1 ring-inset ring-border/70 forced-colors:border forced-colors:border-[Highlight]"
                          : "bg-muted text-muted-foreground hover:bg-muted-foreground/15 hover:text-foreground",
                      )}
                    >
                      {scopeLabel(s)}
                    </button>
                  ))}
                </div>
              )}

              {risk === "destructive" && scopes.includes("always") && (
                <span className="-mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  Destructive actions can't be allowed for always
                </span>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  data-slot="permission-request-deny"
                  onClick={deny}
                  className="inline-flex h-7 cursor-pointer items-center justify-center gap-2 rounded-sm border border-border/70 bg-card ps-3 pe-2 font-sans text-[13px] font-medium whitespace-nowrap text-foreground shadow-xs transition-[background-color,transform] duration-150 hover:bg-muted/50 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[340px]:flex-1 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:px-4 [-webkit-tap-highlight-color:transparent]"
                >
                  Deny
                  <kbd className="grid h-[18px] min-w-[18px] place-items-center rounded-[4px] bg-muted px-1 font-sans text-[10px] leading-4 font-medium text-muted-foreground @max-[340px]:hidden [@media(hover:none)]:hidden">
                    Esc
                  </kbd>
                </button>
                <button
                  type="button"
                  data-slot="permission-request-allow"
                  onClick={allow}
                  className={cn(
                    "inline-flex h-7 cursor-pointer items-center justify-center gap-2 rounded-sm border-0 ps-3 pe-2 font-sans text-[13px] font-medium whitespace-nowrap transition-[background-color,opacity,transform] duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[340px]:flex-1 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:px-4 [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[ButtonText]",
                    risk === "destructive"
                      ? "bg-destructive text-destructive-foreground"
                      : "bg-primary text-primary-foreground",
                  )}
                >
                  <span
                    key={allowLabel}
                    className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[220ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
                  >
                    {allowLabel}
                  </span>
                  <kbd
                    className={cn(
                      "grid h-[18px] min-w-[18px] place-items-center rounded-[4px] px-1 font-sans text-[10px] leading-4 font-medium @max-[340px]:hidden [@media(hover:none)]:hidden",
                      risk === "destructive"
                        ? "bg-destructive-foreground/20 text-destructive-foreground/80"
                        : "bg-primary-foreground/15 text-primary-foreground/75",
                    )}
                  >
                    ↵
                  </kbd>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
