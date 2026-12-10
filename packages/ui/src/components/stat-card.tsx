"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "../lib/utils";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

export type StatCardProps = {
  label: string;
  value: number | string;
  format?: (n: number) => string;
  change?: number;
  changeFormat?: (n: number) => string;
  changeLabel?: string;
  lowerIsBetter?: boolean;
  icon?: ReactNode;
  chart?: ReactNode;
  layout?: "stacked" | "inline";
  footer?: ReactNode;
  loading?: boolean;
  href?: string;
  onClick?: () => void;
  hitProps?: HTMLAttributes<HTMLElement>;
  action?: ReactNode;
  selected?: boolean;
  className?: string;
  style?: CSSProperties;
};

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

const easeOut = (t: number) => 1 - (1 - t) ** 4;

const plain = (n: number) =>
  Math.abs(n) >= 1e6
    ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n)
    : new Intl.NumberFormat("en-US", { maximumFractionDigits: Math.abs(n) < 10 ? 2 : 0 }).format(n);

const percent = (n: number) =>
  `${new Intl.NumberFormat("en-US", { maximumFractionDigits: n >= 100 ? 0 : n < 1 ? 2 : 1 }).format(n)}%`;

const safe = (format: (n: number) => string, n: number, fallback = plain) => {
  try {
    const s = format(n);
    return s == null || s === "" ? fallback(n) : String(s);
  } catch {
    return fallback(n);
  }
};

function useRoll(target: number | null, duration = 720) {
  const [shown, setShown] = useState<number | null>(() =>
    target === null || reduced() ? target : 0,
  );
  const from = useRef(shown ?? 0);
  const now = useRef(shown);
  now.current = shown;
  useEffect(() => {
    if (target === null || reduced()) return setShown(target);
    from.current = now.current ?? 0;
    if (from.current === target) return;
    const start = performance.now();
    let frame = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      setShown(from.current + (target - from.current) * easeOut(p));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return shown;
}

const Arrow = ({ up }: { up: boolean }) => (
  <svg
    width="8"
    height="8"
    viewBox="0 0 8 8"
    aria-hidden="true"
    className={up ? undefined : "-scale-y-100"}
  >
    <path d="M4 1.2 7.2 6.4H.8L4 1.2Z" fill="currentColor" />
  </svg>
);

const skelClass =
  "relative block overflow-hidden rounded-sm bg-muted after:content-[''] after:absolute after:inset-0 after:bg-gradient-to-r after:from-transparent after:via-card/85 dark:after:via-foreground/[0.06] after:to-transparent after:animate-skeleton-sweep motion-reduce:after:hidden";

export function StatCard({
  label,
  value,
  format = plain,
  change,
  changeFormat = percent,
  changeLabel,
  lowerIsBetter = false,
  icon,
  chart,
  layout = "stacked",
  footer,
  loading = false,
  href,
  onClick,
  hitProps,
  action,
  selected,
  className,
  style,
}: StatCardProps) {
  const num = finite(value) ? value : null;
  const rolled = useRoll(loading ? null : num);
  const text =
    num !== null
      ? safe(format, rolled ?? num)
      : typeof value !== "string" || value === ""
        ? "—"
        : value;
  const spoken = num !== null ? safe(format, num) : text;

  const hasChange = finite(change);
  const trend = !hasChange ? null : change > 0 ? "up" : change < 0 ? "down" : "flat";
  const good = trend === "flat" || trend === null ? null : (trend === "up") !== lowerIsBetter;
  const changeText = hasChange ? safe(changeFormat, Math.abs(change), percent) : "";
  const spokenChange = !hasChange
    ? ""
    : trend === "flat"
      ? `unchanged ${changeLabel ?? ""}`
      : `${trend === "up" ? "up" : "down"} ${changeText} ${changeLabel ?? ""}`;

  const Hit = href ? "a" : onClick ? "button" : null;
  const dim = selected === false;

  const changeColor =
    good === true
      ? "bg-success-soft text-success"
      : good === false
        ? "bg-destructive-soft text-destructive"
        : "bg-muted text-muted-foreground";

  return (
    <section
      data-slot="stat-card"
      data-layout={layout}
      data-link={Hit ? "" : undefined}
      data-loading={loading || undefined}
      data-dim={dim || undefined}
      style={style}
      aria-busy={loading || undefined}
      className={cn(
        "group/stat relative box-border flex flex-col min-w-0 rounded-panel border border-border/70 bg-card text-foreground shadow-card text-sm leading-5 tabular-nums antialiased motion-safe:transition-[box-shadow,transform,border-color] motion-safe:duration-200",
        Hit && [
          "hover:border-input hover:shadow-md motion-safe:hover:-translate-y-px",
          "has-[>[data-slot=stat-hit]:focus-visible]:outline-2 has-[>[data-slot=stat-hit]:focus-visible]:outline-offset-2 has-[>[data-slot=stat-hit]:focus-visible]:outline-ring",
        ],
        className,
      )}
    >
      {Hit && (
        <Hit
          data-slot="stat-hit"
          className="absolute inset-0 z-0 m-0 p-0 border-0 rounded-[inherit] bg-transparent cursor-pointer outline-none"
          {...hitProps}
          {...(href ? { href } : { type: "button" as const, onClick })}
          aria-label={`${label}: ${loading ? "loading" : `${spoken}${spokenChange ? `, ${spokenChange}` : ""}`}`}
        />
      )}

      <div
        className={cn(
          "grid gap-y-4 px-4 pt-3.5 pb-4",
          layout === "inline"
            ? "grid-cols-[minmax(0,1fr)_minmax(0,44%)] gap-x-5 items-end"
            : "grid-cols-[minmax(0,1fr)]",
          Hit && "relative z-[1] pointer-events-none",
        )}
      >
        <div
          className={cn(
            "relative min-w-0 motion-safe:transition-opacity motion-safe:duration-250",
            dim && ["opacity-45", Hit && "group-hover/stat:opacity-75"],
          )}
        >
          {action && (
            <div className={cn("float-right -mt-1 -me-1.5 ms-2", Hit && "pointer-events-auto")}>
              {action}
            </div>
          )}
          <p
            className="flex items-center gap-2 m-0 text-[13px] leading-5 text-muted-foreground"
            title={label}
            dir="auto"
          >
            {icon && (
              <span
                className="inline-flex shrink-0 size-4 text-muted-foreground [&_svg]:size-4"
                aria-hidden="true"
              >
                {icon}
              </span>
            )}
            <span className="min-w-0 truncate">{label}</span>
          </p>

          {loading ? (
            <>
              <p className="m-0 mt-0.5 text-[24px] leading-8">
                <span className={cn(skelClass, "inline-block align-middle w-28 h-7")} />
              </p>
              {(change !== undefined || changeLabel) && (
                <p className="flex items-center gap-2 mt-1 mb-0 min-w-0 text-[13px] leading-5">
                  <span className={cn(skelClass, "inline-block align-middle w-[132px] h-4")} />
                </p>
              )}
            </>
          ) : (
            <>
              <p className="m-0 mt-0.5 text-[24px] leading-8 tracking-[-0.24px] font-medium text-foreground wrap-anywhere">
                <span aria-hidden={num !== null || undefined}>{text}</span>
                {num !== null && <span className="sr-only">{spoken}</span>}
              </p>
              {(hasChange || changeLabel) && (
                <p className="flex items-center gap-2 mt-1 mb-0 min-w-0 text-[13px] leading-5 text-muted-foreground">
                  {hasChange && (
                    <span
                      data-good={good === null ? undefined : good ? "" : "no"}
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium px-1.5 h-5 rounded-sm text-xs",
                        changeColor,
                      )}
                    >
                      {trend !== "flat" && <Arrow up={trend === "up"} />}
                      <span aria-hidden="true">{changeText}</span>
                      <span className="sr-only">{spokenChange}</span>
                    </span>
                  )}
                  {changeLabel && (
                    <span
                      className="min-w-0 truncate"
                      title={changeLabel}
                      dir="auto"
                      aria-hidden={hasChange || undefined}
                    >
                      {changeLabel}
                    </span>
                  )}
                </p>
              )}
            </>
          )}
        </div>

        {(chart || loading) && (
          <div
            className={cn(
              "min-w-0 motion-safe:transition-opacity motion-safe:duration-250",
              Hit && "pointer-events-auto",
              dim && ["opacity-45", Hit && "group-hover/stat:opacity-75"],
            )}
          >
            {loading ? (
              <span className={cn(skelClass, "w-full h-[var(--ui-stat-skel-h,44px)]")} />
            ) : (
              chart
            )}
          </div>
        )}
      </div>

      {footer && (
        <div
          className={cn(
            "mt-auto px-4 py-2.5 border-t border-border/60 text-[13px] leading-[18px] text-muted-foreground wrap-anywhere motion-safe:transition-opacity motion-safe:duration-250",
            Hit && "relative z-[1] pointer-events-none",
            dim && ["opacity-45", Hit && "group-hover/stat:opacity-75"],
          )}
          dir="auto"
        >
          {footer}
        </div>
      )}
    </section>
  );
}
