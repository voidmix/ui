"use client";

import { useTransaction } from "../internal/use-transaction";
import { useContext } from "react";
import { LocaleContext, useMessages } from "../internal/locale";
import { createUseNow } from "../internal/use-now";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type ApprovalStatus = "pending" | "approved" | "denied";
export type ApprovalRisk = "low" | "medium" | "high";
export type ApprovalDetail = { label: string; value: ReactNode };
export type DenyReason = "user" | "timeout";

export type ApprovalCardProps = {
  title: string;
  description?: ReactNode;
  risk?: ApprovalRisk;
  icon?: ReactNode;
  details?: ApprovalDetail[];
  preview?: ReactNode;
  children?: ReactNode;
  status?: ApprovalStatus;
  defaultStatus?: ApprovalStatus;
  onApprove?: (decision: { always: boolean }) => void | Promise<unknown>;
  onDeny?: (decision: { reason: DenyReason }) => void;
  onEdit?: () => void;
  expiresIn?: number;
  /** Absolute server deadline in epoch milliseconds. Does not auto-submit a decision. */
  expiresAt?: number;
  onRefresh?: () => void | Promise<unknown>;
  onExpire?: () => void;
  allowAlways?: boolean;
  alwaysLabel?: string;
  approveLabel?: string;
  denyLabel?: string;
  editLabel?: string;
  shortcuts?: boolean;
  label?: ReactNode;
  actions?: "tray" | "card";
  className?: string;
};

const RISK_LABEL: Record<ApprovalRisk, string> = { low: "Low", medium: "Medium", high: "High" };

const riskBadgeBase =
  "mt-px inline-flex h-[22px] items-center gap-1.5 rounded-sm px-[7px] text-xs leading-none font-medium whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]";
const riskBadgeVariants = {
  low: "bg-muted text-muted-foreground",
  medium: "bg-warning-soft text-warning",
  high: "bg-destructive-soft text-destructive",
};

const actionButtonBase =
  "inline-flex h-[34px] cursor-pointer items-center justify-center gap-2 rounded-lg border-0 px-3 font-[inherit] text-[13px] leading-none font-medium whitespace-nowrap [-webkit-tap-highlight-color:transparent] transition-[background-color,box-shadow,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none @max-[400px]:flex-[1_1_0] @max-[400px]:px-2.5 [@media(pointer:coarse)]:min-h-[38px] forced-colors:border forced-colors:border-[ButtonText]";
const actionButtonVariants = {
  primary: "bg-primary pe-2 text-primary-foreground shadow-xs hover:bg-primary/90",
  quiet: "bg-transparent pe-2 text-foreground hover:bg-foreground/8 dark:hover:bg-foreground/10",
  ghost:
    "bg-transparent text-muted-foreground hover:bg-foreground/8 hover:text-foreground dark:hover:bg-foreground/10",
};

const useDeadline = createUseNow(1000);
const useNow = createUseNow(30000);

export function ApprovalCard({
  title,
  description,
  risk,
  icon,
  details,
  preview,
  children,
  status: statusProp,
  defaultStatus = "pending",
  onApprove,
  onDeny,
  onEdit,
  expiresIn,
  expiresAt,
  onRefresh,
  onExpire,
  allowAlways = true,
  alwaysLabel,
  approveLabel: approveText,
  denyLabel: denyText,
  editLabel,
  shortcuts = true,
  label,
  actions = "card",
  className,
}: ApprovalCardProps) {
  const id = useId();
  const [inner, setInner] = useState<ApprovalStatus>(defaultStatus);
  const status = statusProp ?? inner;
  const resolved = status !== "pending";

  const [always, setAlways] = useState(false);
  const labels = useMessages();
  const zh = useContext(LocaleContext).locale.startsWith("zh");
  const currentTime = useDeadline(!resolved && expiresAt !== undefined);
  const remaining =
    expiresAt === undefined
      ? undefined
      : Number.isFinite(expiresAt)
        ? Math.max(0, Math.ceil((expiresAt - currentTime) / 1000))
        : 0;
  const expired = remaining === 0;
  const canDecide = () => !resolved && (expiresAt === undefined || Date.now() < expiresAt);
  const refresh = useTransaction(expiresAt);
  const approveLabel = approveText ?? labels.approve ?? "Approve";
  const denyLabel = denyText ?? labels.deny ?? "Deny";
  const { pending: busy, run, failed } = useTransaction(status);
  const [reason, setReason] = useState<DenyReason>("user");
  const [decidedAt, setDecidedAt] = useState<number | null>(() => (resolved ? Date.now() : null));
  const resolvedLabel =
    status === "approved"
      ? (labels.approved ?? "Approved")
      : reason === "timeout"
        ? (labels.expired ?? "Expired")
        : (labels.denied ?? "Denied");
  const [hover, setHover] = useState(false);
  const [focusIn, setFocusIn] = useState(false);
  const [mod, setMod] = useState("⌘");

  const [prev, setPrev] = useState(status);
  const [phase, setPhase] = useState<"enter" | "leave">();
  const leaving = phase === "leave";
  const entering = phase === "enter";
  if (prev !== status) {
    setPrev(status);
    if (status === "pending") {
      setPhase("enter");
      setAlways(false);

      setReason("user");
      setDecidedAt(null);
    } else {
      setPhase(prev === "pending" ? "leave" : undefined);
      setDecidedAt(Date.now());
    }
  }

  const root = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const approveBtn = useRef<HTMLButtonElement>(null);
  const rowFocused = useRef(false);

  useEffect(() => {
    const p =
      (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
        ?.platform ??
      navigator.platform ??
      "";
    if (!/mac|iphone|ipad|ipod/i.test(p || navigator.userAgent)) setMod("Ctrl");
  }, []);

  const approve = () => {
    if (canDecide())
      void run(
        () => onApprove?.({ always: allowAlways && always }),
        () => {
          if (statusProp === undefined) setInner("approved");
        },
      );
  };
  const deny = (why: DenyReason = "user") => {
    if (canDecide())
      void run(
        async () => {
          if (why === "timeout") await onExpire?.();
          await onDeny?.({ reason: why });
        },
        () => {
          setReason(why);
          if (statusProp === undefined) setInner("denied");
        },
      );
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (
      !shortcuts ||
      resolved ||
      expired ||
      busy ||
      e.defaultPrevented ||
      e.nativeEvent.isComposing ||
      e.repeat
    )
      return;
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void approve();
    } else if (e.key === "Escape") {
      e.preventDefault();
      deny("user");
    }
  };

  const total =
    expiresAt === undefined &&
    typeof expiresIn === "number" &&
    Number.isFinite(expiresIn) &&
    expiresIn > 0
      ? expiresIn * 1000
      : 0;
  const left = useRef(total);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(total / 1000));
  const expire = useRef(() => {});
  useLayoutEffect(() => {
    expire.current = () => deny("timeout");
  });

  useEffect(() => {
    if (status !== "pending") return;
    left.current = total;
    setSecondsLeft(Math.ceil(total / 1000));
  }, [status, total]);

  const paused = hover || focusIn || busy;
  useEffect(() => {
    if (!total || resolved || paused || left.current <= 0) return;
    const deadline = performance.now() + left.current;
    let timer: number;
    const tick = () => {
      left.current = Math.max(0, deadline - performance.now());
      const seconds = Math.ceil(left.current / 1000);
      setSecondsLeft(seconds);
      if (!seconds) {
        expire.current();
        return;
      }
      // Update at display boundaries, retaining sub-second time across pauses.
      timer = window.setTimeout(tick, Math.ceil(left.current - (seconds - 1) * 1000));
    };
    tick();
    return () => {
      window.clearTimeout(timer);
      left.current = Math.max(0, deadline - performance.now());
    };
  }, [total, resolved, paused]);

  const lastH = useRef(0);
  const animating = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (!animating.current) lastH.current = el.offsetHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    if (!mounted.current) {
      mounted.current = true;
      lastH.current = el.offsetHeight;
      return;
    }

    const active = getActiveElement();
    if (resolved && active && el.contains(active)) row.current?.focus({ preventScroll: true });
    if (!resolved && rowFocused.current) approveBtn.current?.focus({ preventScroll: true });
    rowFocused.current = false;

    const from = lastH.current;
    el.style.height = "";
    const to = el.offsetHeight;
    if (!from || from === to) return;
    animating.current = true;
    el.style.height = `${from}px`;
    void el.offsetHeight;
    el.style.height = `${to}px`;
    const t = window.setTimeout(() => {
      el.style.height = "";
      animating.current = false;
      lastH.current = el.offsetHeight;
    }, 560);
    return () => {
      window.clearTimeout(t);
      el.style.height = "";
      animating.current = false;
    };
  }, [resolved]);

  const now = useNow(resolved);

  const titleId = `${id}-title`;
  const rowTitleId = `${id}-row`;
  const descId = `${id}-desc`;
  const timerId = `${id}-timer`;
  const body = preview ?? children;
  const describedBy = [description ? descId : null, total && !resolved ? timerId : null]
    .filter(Boolean)
    .join(" ");
  const isCardMode = actions === "card";

  const alwaysBox = allowAlways && (
    <label
      data-slot="approval-card-always"
      className={cn(
        "flex w-fit max-w-full min-w-0 cursor-pointer items-start gap-2 select-none transition-opacity duration-150 motion-reduce:transition-none",
        isCardMode ? "mt-0" : "mt-3.5",
        busy && "opacity-50",
      )}
    >
      <span className="relative mt-[1.5px] grid size-4 flex-none">
        <input
          type="checkbox"
          checked={always}
          disabled={busy || expired}
          onChange={(e) => setAlways(e.currentTarget.checked)}
          className="peer m-0 size-4 cursor-pointer appearance-none rounded-[5px] bg-card ring-1 ring-inset ring-input transition-[background-color,box-shadow] duration-150 ease-out hover:ring-foreground/40 checked:bg-primary checked:ring-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none forced-colors:appearance-auto"
        />
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-4 scale-60 fill-none stroke-primary-foreground opacity-0 [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8] transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] peer-checked:scale-100 peer-checked:opacity-100 motion-reduce:transition-none forced-colors:hidden"
        >
          <path d="M4 8.3 6.8 11 12 5.2" />
        </svg>
      </span>
      <span className="min-w-0 text-muted-foreground [overflow-wrap:anywhere]">
        {alwaysLabel ?? (zh ? "始终允许此操作" : "Always allow this action")}
      </span>
    </label>
  );

  const foot = (
    <div
      data-slot="approval-card-foot"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1.5",
        isCardMode
          ? "mt-4 min-h-0 border-t border-border px-0 pt-3.5 pb-0"
          : "min-h-11 pt-1.5 pe-0.5 pb-0.5 ps-2.5 @max-[400px]:ps-0.5",
      )}
    >
      {isCardMode && alwaysBox}
      {remaining !== undefined && (
        <span className="text-xs tabular-nums text-muted-foreground" data-slot="approval-deadline">
          {expired
            ? (labels.expired ?? "Expired")
            : (zh ? "剩余 " : "Expires in ") + clock(remaining)}
        </span>
      )}
      {total > 0 && (
        <span
          data-slot="approval-card-expires"
          data-paused={paused || undefined}
          data-low={secondsLeft <= 10 || undefined}
          aria-hidden="true"
          className={cn(
            "inline-flex min-w-0 items-center gap-1.5 text-[12.5px] whitespace-nowrap tabular-nums transition-colors duration-300 motion-reduce:transition-none @max-[400px]:ps-2 [&_svg]:size-3.5 [&_svg]:flex-none [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round] [&_svg]:[stroke-width:1.5]",
            secondsLeft <= 10 ? "text-warning" : "text-muted-foreground",
          )}
        >
          <svg viewBox="0 0 16 16">
            <circle cx="8" cy="8" r="6" />
            <path d="M8 5v3.2l2 1.3" />
          </svg>
          {zh ? "剩余 " : "Expires in "}
          {clock(secondsLeft)}
        </span>
      )}
      <div
        data-slot="approval-card-actions"
        className="ms-auto flex min-w-0 flex-[0_1_auto] flex-wrap justify-end gap-1 @max-[400px]:ms-0 @max-[400px]:flex-[1_1_100%]"
      >
        {onEdit && (
          <button
            type="button"
            data-slot="approval-card-edit"
            className={cn(actionButtonBase, actionButtonVariants.ghost, busy && "opacity-50")}
            disabled={expired}
            aria-disabled={busy || expired || undefined}
            onClick={() => !busy && onEdit()}
          >
            {editLabel ?? (zh ? "编辑" : "Edit")}
          </button>
        )}
        <button
          type="button"
          data-slot="approval-card-deny"
          className={cn(actionButtonBase, actionButtonVariants.quiet, busy && "opacity-50")}
          aria-keyshortcuts={shortcuts ? "Escape" : undefined}
          disabled={expired}
          aria-disabled={busy || expired || undefined}
          onClick={() => deny("user")}
        >
          {denyLabel}
          {shortcuts && (
            <kbd
              className="inline-grid h-5 min-w-5 place-items-center rounded-sm bg-foreground/[0.06] px-[5px] font-[inherit] text-[11px] leading-none font-medium text-muted-foreground dark:bg-foreground/10 @max-[400px]:hidden [@media(hover:none)]:hidden"
              aria-hidden="true"
            >
              Esc
            </kbd>
          )}
        </button>
        <button
          ref={approveBtn}
          type="button"
          data-slot="approval-card-approve"
          className={cn(actionButtonBase, actionButtonVariants.primary, busy && "cursor-progress")}
          aria-keyshortcuts={shortcuts ? "Meta+Enter Control+Enter" : undefined}
          disabled={expired}
          aria-disabled={busy || expired || undefined}
          onClick={() => void approve()}
        >
          {approveLabel}
          {busy ? (
            <svg
              className="h-3.5 w-5 origin-center animate-spin fill-none stroke-current [stroke-dasharray:26_38] [stroke-linecap:round] [stroke-width:1.8] animation-duration-[800ms] motion-reduce:animation-duration-[1600ms]"
              viewBox="0 0 16 16"
              aria-hidden="true"
            >
              <circle cx="8" cy="8" r="6" />
            </svg>
          ) : (
            shortcuts && (
              <kbd
                className="inline-grid h-5 min-w-5 place-items-center rounded-sm bg-primary-foreground/15 px-[5px] font-[inherit] text-[11px] leading-none font-medium text-primary-foreground/75 @max-[400px]:hidden [@media(hover:none)]:hidden"
                aria-hidden="true"
              >
                {mod === "⌘" ? "⌘↵" : "Ctrl ↵"}
              </kbd>
            )
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div
      ref={root}
      data-slot="approval-card"
      className={cn(
        "@container relative box-border w-full min-w-0 overflow-hidden font-sans text-[13px] leading-[1.45] tracking-[-0.006em] text-start text-muted-foreground antialiased transition-[height] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        isCardMode ? "rounded-2xl bg-transparent p-0" : "rounded-[20px] bg-muted p-1",
        className,
      )}
      role="group"
      aria-labelledby={resolved ? rowTitleId : titleId}
      aria-describedby={describedBy || undefined}
      aria-busy={busy || undefined}
      data-status={status}
      data-busy={busy || undefined}
      data-label={label ? "" : undefined}
      data-actions={actions}
      onKeyDown={onKeyDown}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocusIn(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusIn(false);
      }}
    >
      {label && (
        <div
          data-slot="approval-card-label"
          className={cn(
            "truncate px-2 pt-1.5 pb-1 text-[12.5px] leading-4 text-muted-foreground",
            isCardMode && "ps-0.5",
          )}
          title={typeof label === "string" ? label : undefined}
        >
          {label}
        </div>
      )}

      {(!resolved || leaving) && (
        <div
          data-slot="approval-card-pending"
          data-leaving={leaving || undefined}
          data-entering={entering || undefined}
          inert={leaving}
          aria-hidden={leaving || undefined}
          className={cn(
            busy && "pointer-events-none",
            leaving &&
              cn(
                "pointer-events-none absolute animate-out fade-out-0 slide-out-to-top-1 zoom-out-95 blur-out-2 animation-duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both motion-reduce:animation-duration-[1ms]",
                isCardMode
                  ? label
                    ? "inset-x-0 top-[26px]"
                    : "inset-x-0 top-0"
                  : label
                    ? "inset-x-1 top-[30px]"
                    : "inset-x-1 top-1",
              ),
            entering &&
              "animate-in fade-in-0 slide-in-from-bottom-1 blur-in-2 animation-duration-[420ms] delay-[80ms] ease-[cubic-bezier(0.22,1,0.36,1)] fill-mode-both motion-reduce:animation-duration-[1ms] motion-reduce:delay-0",
          )}
          onAnimationEnd={(e) => {
            if (getEventTarget(e.nativeEvent) !== e.currentTarget) return;
            setPhase(undefined);
          }}
        >
          <div
            data-slot="approval-card-surface"
            className={cn(
              "relative rounded-2xl bg-card p-4 text-foreground @max-[340px]:p-3.5 forced-colors:border forced-colors:border-[CanvasText]",
              isCardMode ? "ring-1 ring-inset ring-border" : "ring-1 ring-border shadow-xs",
            )}
          >
            <div
              data-slot="approval-card-head"
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 @max-[340px]:gap-2.5"
            >
              <span
                data-slot="approval-card-icon"
                className="grid size-8 place-items-center rounded-[9px] bg-transparent text-foreground ring-1 ring-inset ring-border [&_svg]:size-4 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:[stroke-linecap:round] [&_svg]:[stroke-linejoin:round] [&_svg]:[stroke-width:1.7]"
                aria-hidden="true"
              >
                {icon ?? (
                  <svg viewBox="0 0 24 24">
                    <path d="M12 3 5 5.8v5.4c0 4.3 2.9 8.2 7 9.8 4.1-1.6 7-5.5 7-9.8V5.8L12 3Z" />
                    <path d="m9.2 12.2 2 2 3.8-4" />
                  </svg>
                )}
              </span>
              <div className="min-w-0 pt-px">
                <h3
                  data-slot="approval-card-title"
                  className="m-0 wrap-anywhere text-start text-sm leading-5 font-[550] tracking-[-0.011em] text-foreground"
                  dir="auto"
                  title={title}
                  id={leaving ? undefined : titleId}
                >
                  {title}
                </h3>
                {description && (
                  <p
                    data-slot="approval-card-description"
                    className="mt-px mb-0 wrap-anywhere text-start text-[13px] leading-[18px] text-muted-foreground"
                    dir="auto"
                    title={typeof description === "string" ? description : undefined}
                    id={leaving ? undefined : descId}
                  >
                    {description}
                  </p>
                )}
              </div>
              {risk && (
                <span
                  data-slot="approval-card-risk"
                  className={cn(riskBadgeBase, riskBadgeVariants[risk])}
                  data-risk={risk}
                >
                  <span className="hidden" aria-hidden="true" />
                  {zh
                    ? { low: "低风险", medium: "中风险", high: "高风险" }[risk]
                    : RISK_LABEL[risk]}
                  <span className="whitespace-pre @max-[340px]:hidden">{zh ? "" : " risk"}</span>
                </span>
              )}
            </div>

            {(body || details?.length) && (
              <div
                data-slot="approval-card-preview"
                className="mt-3.5 grid max-h-[360px] gap-3 overflow-y-auto overscroll-contain border-t border-border pt-3.5"
              >
                {body && <div className="min-w-0">{body}</div>}
                {details?.length ? (
                  <dl
                    data-slot="approval-card-details"
                    className={cn(
                      "m-0 grid grid-cols-[fit-content(min(40%,180px))_minmax(0,1fr)] gap-x-4 gap-y-1.5 @max-[340px]:gap-x-3",
                      body && "pt-0.5",
                    )}
                  >
                    {details.map((d, i) => (
                      <div className="contents" key={d.label + i}>
                        <dt
                          dir="auto"
                          title={d.label}
                          className="min-w-0 overflow-hidden text-ellipsis text-muted-foreground [overflow-wrap:normal]"
                        >
                          {d.label}
                        </dt>
                        <dd
                          dir="auto"
                          className="m-0 min-w-0 overflow-x-auto text-start text-foreground [overflow-wrap:anywhere]"
                        >
                          {d.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </div>
            )}

            {!isCardMode && alwaysBox}
            {isCardMode && foot}
          </div>

          {!isCardMode && foot}

          {total > 0 && (
            <span className="sr-only" id={leaving ? undefined : timerId}>
              {zh
                ? `剩余 ${secondsLeft} 秒，悬停或聚焦时暂停倒计时。`
                : `Expires in ${spoken(secondsLeft)} unless approved. The timer pauses while the card is hovered or focused.`}
            </span>
          )}
        </div>
      )}

      {resolved && (
        <div
          ref={row}
          data-slot="approval-card-resolved"
          className={cn(
            "relative flex min-h-12 items-center gap-2.5 rounded-2xl bg-card px-3.5 py-3 text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[420ms] motion-safe:delay-[120ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
            isCardMode ? "ring-1 ring-inset ring-border" : "ring-1 ring-border shadow-xs",
          )}
          tabIndex={-1}
          data-status={status}
          onFocus={() => (rowFocused.current = true)}
          onBlur={(e) => {
            if (e.relatedTarget || e.currentTarget.isConnected) rowFocused.current = false;
          }}
        >
          <span
            data-slot="approval-card-mark"
            className={cn(
              "grid size-[22px] flex-none place-items-center rounded-full motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:animation-duration-[460ms] motion-safe:delay-[140ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
              status === "approved"
                ? "bg-success-soft text-success"
                : "bg-muted text-muted-foreground",
            )}
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 16 16"
              className="size-3.5 fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.9]"
            >
              {status === "approved" ? (
                <path
                  d="M4.2 8.4 6.9 11 11.8 5.6"
                  pathLength={1}
                  className="motion-safe:[stroke-dasharray:1] motion-safe:[stroke-dashoffset:1] motion-safe:animate-[stroke-to-zero_420ms_cubic-bezier(0.22,1,0.36,1)_300ms_forwards] motion-reduce:[stroke-dashoffset:0]"
                />
              ) : (
                <path
                  d="M5.2 5.2 10.8 10.8M10.8 5.2 5.2 10.8"
                  pathLength={1}
                  className="motion-safe:[stroke-dasharray:1] motion-safe:[stroke-dashoffset:1] motion-safe:animate-[stroke-to-zero_420ms_cubic-bezier(0.22,1,0.36,1)_300ms_forwards] motion-reduce:[stroke-dashoffset:0]"
                />
              )}
            </svg>
          </span>
          <span
            data-slot="approval-card-resolved-title"
            className="min-w-0 flex-1 wrap-anywhere text-[13.5px] font-medium text-foreground"
            dir="auto"
            title={title}
            id={rowTitleId}
          >
            {title}
          </span>
          <span
            data-slot="approval-card-resolved-status"
            className="flex-none whitespace-nowrap text-muted-foreground"
          >
            {resolvedLabel}
            {status === "approved" && allowAlways && always && (
              <span> · {alwaysLabel ?? (zh ? "始终允许" : "Always")}</span>
            )}
            {decidedAt !== null && (
              <span className="@max-[340px]:hidden">
                {" "}
                · {zh ? new Date(decidedAt).toLocaleTimeString("zh-CN") : ago(decidedAt, now)}
              </span>
            )}
          </span>
        </div>
      )}

      {!resolved && (expired || failed) && onRefresh && (
        <button
          className="text-xs underline"
          type="button"
          disabled={refresh.pending || busy}
          onClick={() => void refresh.run(onRefresh, () => {})}
        >
          {zh ? "重新获取" : "Refresh request"}
        </button>
      )}
      {(failed || refresh.failed) && (
        <span role="alert">{labels.failure ?? "Approval failed. Try again."}</span>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {resolved && resolvedLabel + ": " + title}
      </span>
    </div>
  );
}

function clock(s: number) {
  const pad = (n: number) => String(n).padStart(2, "0");
  if (s < 3600) return `${Math.floor(s / 60)}:${pad(s % 60)}`;
  return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

function spoken(s: number) {
  const [n, unit] =
    s < 120
      ? [s, "second"]
      : s < 7200
        ? [Math.round(s / 60), "minute"]
        : [Math.round(s / 3600), "hour"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

function ago(t: number, now: number) {
  const s = Math.floor((now - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
