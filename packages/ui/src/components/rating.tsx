"use client";

import { useControllable } from "../internal/use-controllable";
import {
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { cn } from "../lib/utils";

type Base = Omit<ComponentPropsWithRef<"div">, "defaultValue" | "onChange" | "children"> & {
  readOnly?: boolean;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  allowClear?: boolean;
  name?: string;
};

export type StarRatingProps = Base & {
  variant?: "stars";
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (value: number | null) => void;
  max?: number;
  getValueLabel?: (value: number, max: number) => string;
};

export type ThumbsRatingProps = Base & {
  variant: "thumbs";
  value?: "up" | "down" | null;
  defaultValue?: "up" | "down" | null;
  onValueChange?: (value: "up" | "down" | null) => void;
  labels?: { up?: string; down?: string };
};

export type RatingProps = StarRatingProps | ThumbsRatingProps;

export function Rating(props: RatingProps) {
  return props.variant === "thumbs" ? <Thumbs {...props} /> : <Stars {...props} />;
}

const num = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const outOf = (value: number, max: number) => `${num.format(value)} out of ${max}`;

const STAR_SIZES = {
  sm: {
    glyph: "size-3.5",
    pad: "p-0.5 [@media(pointer:coarse)]:p-[9px]",
    gap: "gap-px",
  },
  md: {
    glyph: "size-[18px]",
    pad: "p-[3px] [@media(pointer:coarse)]:p-[7px]",
    gap: "gap-0.5",
  },
  lg: {
    glyph: "size-6",
    pad: "p-[3px] [@media(pointer:coarse)]:p-1.5",
    gap: "gap-0.5",
  },
} as const;

const THUMB_SIZES = {
  sm: { btn: "size-6 [@media(pointer:coarse)]:size-8", icon: "size-3.5", gap: "gap-px" },
  md: { btn: "size-7 [@media(pointer:coarse)]:size-9", icon: "size-4", gap: "gap-0.5" },
  lg: { btn: "size-8 [@media(pointer:coarse)]:size-10", icon: "size-[18px]", gap: "gap-0.5" },
} as const;

function Stars({
  variant: _variant,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  max: maxProp = 5,
  readOnly,
  disabled,
  size = "md",
  allowClear = true,
  getValueLabel = outOf,
  name,
  className,
  ...rest
}: StarRatingProps) {
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [hover, setHover] = useState<number | null>(null);
  const [burst, setBurst] = useState({ upTo: 0, n: 0 });
  const max = Math.min(50, Math.max(1, Math.floor(Number(maxProp) || 5)));
  const items = Array.from({ length: max }, (_, i) => i + 1);
  const sz = size === "sm" || size === "lg" ? size : "md";
  const metrics = STAR_SIZES[sz];

  const rootClass = cn(
    "inline-flex max-w-full min-w-0 flex-wrap items-center align-middle",
    readOnly
      ? sz === "sm"
        ? "gap-px"
        : "gap-0.5"
      : cn(metrics.gap, "[@media(pointer:coarse)]:gap-0"),
    disabled && "opacity-50",
    className,
  );

  if (readOnly) {
    const v =
      typeof value === "number" && Number.isFinite(value)
        ? Math.min(max, Math.max(0, value))
        : null;
    const shown = v == null ? 0 : Math.round(v * 2) / 2;
    return (
      <div
        {...rest}
        data-slot="rating"
        data-size={sz}
        data-readonly=""
        role="img"
        aria-label={rest["aria-label"] ?? (v == null ? "No rating" : getValueLabel(v, max))}
        className={rootClass}
      >
        {items.map((i) => (
          <span
            key={i}
            className="m-0 grid flex-none cursor-default place-items-center rounded-sm p-0"
          >
            <StarGlyph
              fill={Math.min(1, Math.max(0, shown - (i - 1)))}
              glyphClass={metrics.glyph}
            />
          </span>
        ))}
      </div>
    );
  }

  const chosen = typeof value === "number" ? Math.min(max, Math.max(1, Math.round(value))) : null;
  const shown = hover ?? chosen ?? 0;
  const choose = (i: number | null) => {
    setValue(i);
    if (i != null) setBurst((b) => ({ upTo: i, n: b.n + 1 }));
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if ((e.key === "Delete" || e.key === "Backspace") && allowClear) {
      e.preventDefault();
      choose(null);
      return;
    }
    const back = getComputedStyle(e.currentTarget).direction === "rtl";
    const now = chosen ?? 0;
    const to =
      e.key === "Home"
        ? 1
        : e.key === "End"
          ? max
          : e.key === "ArrowUp" || e.key === (back ? "ArrowLeft" : "ArrowRight")
            ? now + 1
            : e.key === "ArrowDown" || e.key === (back ? "ArrowRight" : "ArrowLeft")
              ? now - 1
              : null;
    if (to == null) return;
    e.preventDefault();
    const next = Math.min(max, Math.max(1, to));
    setHover(null);
    choose(next);
    (e.currentTarget.parentElement?.children[next - 1] as HTMLElement | undefined)?.focus();
  };

  return (
    <div
      {...rest}
      data-slot="rating"
      data-size={sz}
      data-disabled={disabled || undefined}
      role="radiogroup"
      aria-label={rest["aria-label"] ?? (rest["aria-labelledby"] ? undefined : "Rating")}
      aria-disabled={disabled || undefined}
      className={rootClass}
      onPointerLeave={(e) => {
        setHover(null);
        rest.onPointerLeave?.(e);
      }}
    >
      {items.map((i) => {
        const pop = burst.n > 0 && i <= burst.upTo && i <= (chosen ?? 0);
        const hovered = hover === i;
        return (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={chosen === i}
            aria-label={getValueLabel(i, max)}
            tabIndex={i === (chosen ?? 1) ? 0 : -1}
            disabled={disabled}
            data-hover={hovered || undefined}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") setHover(i);
            }}
            onClick={() => choose(chosen === i && allowClear ? null : i)}
            onKeyDown={onKeyDown}
            className={cn(
              "group/star m-0 grid flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent text-inherit focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed",
              metrics.pad,
            )}
          >
            <StarGlyph
              key={pop ? `pop-${burst.n}` : "rest"}
              fill={i <= shown ? 1 : 0}
              glyphClass={metrics.glyph}
              disabled={disabled}
              hovered={hovered}
              pop={pop}
              delay={(i - 1) * 40}
              preview={hover != null}
            />
          </button>
        );
      })}
      {name && <input type="hidden" name={name} value={chosen ?? ""} />}
    </div>
  );
}

const STAR =
  "M13.7276 3.44418L15.4874 6.99288C15.7274 7.48687 16.3673 7.9607 16.9073 8.05143L20.0969 8.58575C22.1367 8.92853 22.6167 10.4206 21.1468 11.8925L18.6671 14.3927C18.2471 14.8161 18.0172 15.6327 18.1471 16.2175L18.8571 19.3125C19.417 21.7623 18.1271 22.71 15.9774 21.4296L12.9877 19.6452C12.4478 19.3226 11.5579 19.3226 11.0079 19.6452L8.01827 21.4296C5.8785 22.71 4.57865 21.7522 5.13859 19.3125L5.84851 16.2175C5.97849 15.6327 5.74852 14.8161 5.32856 14.3927L2.84884 11.8925C1.389 10.4206 1.85895 8.92853 3.89872 8.58575L7.08837 8.05143C7.61831 7.9607 8.25824 7.48687 8.49821 6.99288L10.258 3.44418C11.2179 1.51861 12.7777 1.51861 13.7276 3.44418Z";

function StarGlyph({
  fill,
  glyphClass,
  disabled,
  hovered,
  pop,
  delay = 0,
  preview,
}: {
  fill: number;
  glyphClass: string;
  disabled?: boolean;
  hovered?: boolean;
  pop?: boolean;
  delay?: number;
  preview?: boolean;
}) {
  return (
    <span
      data-pop={pop || undefined}
      data-preview={preview || undefined}
      style={
        { "--star-fill": fill, animationDelay: pop ? `${delay}ms` : undefined } as CSSProperties
      }
      aria-hidden="true"
      className={cn(
        "relative block transition-transform duration-150 ease-out motion-reduce:transition-none",
        glyphClass,
        hovered && !disabled && "motion-safe:scale-112 [@media(pointer:coarse)]:scale-100",
        !disabled && "motion-safe:group-active/star:scale-90",
        pop &&
          "motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-300 motion-safe:fill-mode-both",
      )}
    >
      <svg
        viewBox="0 0 24 24"
        focusable="false"
        className={cn(
          "absolute inset-0 block size-full overflow-visible text-foreground/12 transition-colors duration-140 motion-reduce:transition-none dark:text-foreground/15",
          !disabled &&
            "group-hover/star:text-foreground/18 dark:group-hover/star:text-foreground/22",
        )}
      >
        <path
          d={STAR}
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      {fill > 0 && (
        <svg
          viewBox="0 0 24 24"
          focusable="false"
          className="absolute inset-0 block size-full overflow-visible text-[#e8b000] [clip-path:inset(0_calc((1-var(--star-fill))*100%)_0_0)] dark:text-[#f0bd1a] [&:dir(rtl)]:[clip-path:inset(0_0_0_calc((1-var(--star-fill))*100%))]"
        >
          <path
            d={STAR}
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  );
}

function Thumbs({
  variant: _variant,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  labels,
  readOnly,
  disabled,
  size = "md",
  allowClear = true,
  name,
  className,
  ...rest
}: ThumbsRatingProps) {
  const [value, setValue] = useControllable(valueProp, defaultValue, onValueChange);
  const [burst, setBurst] = useState(0);
  const sz = size === "sm" || size === "lg" ? size : "md";
  const metrics = THUMB_SIZES[sz];
  const names = { up: labels?.up ?? "Good response", down: labels?.down ?? "Bad response" };
  const chosen = value === "up" || value === "down" ? value : null;
  const choose = (v: "up" | "down" | null) => {
    setValue(v);
    if (v) setBurst((n) => n + 1);
  };

  const rootClass = cn(
    "inline-flex max-w-full min-w-0 flex-wrap items-center align-middle",
    readOnly
      ? sz === "sm"
        ? "gap-px"
        : "gap-0.5"
      : cn(metrics.gap, "[@media(pointer:coarse)]:gap-0"),
    disabled && "opacity-50",
    className,
  );

  if (readOnly) {
    return (
      <div
        {...rest}
        data-slot="rating"
        data-variant="thumbs"
        data-size={sz}
        data-readonly=""
        role="img"
        aria-label={rest["aria-label"] ?? (chosen ? `Rated: ${names[chosen]}` : "Not rated")}
        className={rootClass}
      >
        {(["up", "down"] as const).map((k) => {
          const on = chosen === k;
          return (
            <span
              key={k}
              data-on={on || undefined}
              className={cn(
                "m-0 grid flex-none cursor-default place-items-center rounded-sm p-0",
                on ? "text-foreground" : "text-muted-foreground opacity-45",
              )}
            >
              <ThumbGlyph down={k === "down"} solid={on} iconClass={metrics.icon} />
            </span>
          );
        })}
      </div>
    );
  }

  return (
    <div
      {...rest}
      data-slot="rating"
      data-variant="thumbs"
      data-size={sz}
      data-disabled={disabled || undefined}
      role="radiogroup"
      aria-label={
        rest["aria-label"] ?? (rest["aria-labelledby"] ? undefined : "Rate this response")
      }
      aria-disabled={disabled || undefined}
      className={rootClass}
    >
      {(["up", "down"] as const).map((k) => {
        const on = chosen === k;
        return (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={names[k]}
            title={names[k]}
            tabIndex={k === (chosen ?? "up") ? 0 : -1}
            disabled={disabled}
            data-on={on || undefined}
            onClick={() => choose(on && allowClear ? null : k)}
            onKeyDown={(e) => {
              if ((e.key === "Delete" || e.key === "Backspace") && allowClear) {
                e.preventDefault();
                choose(null);
                return;
              }
              if (
                !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)
              )
                return;
              e.preventDefault();
              const other =
                e.key === "Home" ? "up" : e.key === "End" ? "down" : k === "up" ? "down" : "up";
              choose(other);
              (
                e.currentTarget.parentElement?.children[other === "up" ? 0 : 1] as
                  | HTMLElement
                  | undefined
              )?.focus();
            }}
            className={cn(
              "m-0 grid flex-none cursor-pointer place-items-center rounded-sm border-0 p-0 transition-[background-color,color] duration-140 hover:enabled:bg-foreground/4 hover:enabled:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed motion-reduce:transition-none dark:hover:enabled:bg-foreground/6",
              metrics.btn,
              on
                ? "bg-foreground/6 text-foreground dark:bg-foreground/9"
                : "bg-transparent text-muted-foreground",
            )}
          >
            <ThumbGlyph
              key={on ? `pop-${burst}` : "rest"}
              down={k === "down"}
              solid={on}
              pop={on && burst > 0}
              iconClass={metrics.icon}
            />
          </button>
        );
      })}
      {name && <input type="hidden" name={name} value={chosen ?? ""} />}
    </div>
  );
}

const THUMB_UP = [
  "M2 12.5C2 11.3954 2.89543 10.5 4 10.5C5.65685 10.5 7 11.8431 7 13.5V17.5C7 19.1569 5.65685 20.5 4 20.5C2.89543 20.5 2 19.6046 2 18.5V12.5Z",
  "M15.4787 7.80626L15.2124 8.66634C14.9942 9.37111 14.8851 9.72349 14.969 10.0018C15.0369 10.2269 15.1859 10.421 15.389 10.5487C15.64 10.7065 16.0197 10.7065 16.7791 10.7065H17.1831C19.7532 10.7065 21.0382 10.7065 21.6452 11.4673C21.7145 11.5542 21.7762 11.6467 21.8296 11.7437C22.2965 12.5921 21.7657 13.7351 20.704 16.0211C19.7297 18.1189 19.2425 19.1678 18.338 19.7852C18.2505 19.8449 18.1605 19.9013 18.0683 19.9541C17.116 20.5 15.9362 20.5 13.5764 20.5H13.0646C10.2057 20.5 8.77628 20.5 7.88814 19.6395C7 18.7789 7 17.3939 7 14.6239V13.6503C7 12.1946 7 11.4668 7.25834 10.8006C7.51668 10.1344 8.01135 9.58664 9.00069 8.49112L13.0921 3.96056C13.1947 3.84694 13.246 3.79012 13.2913 3.75075C13.7135 3.38328 14.3652 3.42464 14.7344 3.84235C14.774 3.8871 14.8172 3.94991 14.9036 4.07554C15.0388 4.27205 15.1064 4.37031 15.1654 4.46765C15.6928 5.33913 15.8524 6.37436 15.6108 7.35715C15.5838 7.46692 15.5488 7.5801 15.4787 7.80626Z",
];
const THUMB_DOWN = [
  "M2 11.5C2 12.6046 2.89543 13.5 4 13.5C5.65685 13.5 7 12.1569 7 10.5V6.5C7 4.84315 5.65685 3.5 4 3.5C2.89543 3.5 2 4.39543 2 5.5V11.5Z",
  "M15.4787 16.1937L15.2124 15.3337C14.9942 14.6289 14.8851 14.2765 14.969 13.9982C15.0369 13.7731 15.1859 13.579 15.389 13.4513C15.64 13.2935 16.0197 13.2935 16.7791 13.2935H17.1831C19.7532 13.2935 21.0382 13.2935 21.6452 12.5327C21.7145 12.4458 21.7762 12.3533 21.8296 12.2563C22.2965 11.4079 21.7657 10.2649 20.704 7.9789C19.7297 5.88111 19.2425 4.83222 18.338 4.21485C18.2505 4.15508 18.1605 4.0987 18.0683 4.04586C17.116 3.5 15.9362 3.5 13.5764 3.5H13.0646C10.2057 3.5 8.77628 3.5 7.88814 4.36053C7 5.22106 7 6.60607 7 9.37607V10.3497C7 11.8054 7 12.5332 7.25834 13.1994C7.51668 13.8656 8.01135 14.4134 9.00069 15.5089L13.0921 20.0394C13.1947 20.1531 13.246 20.2099 13.2913 20.2493C13.7135 20.6167 14.3652 20.5754 14.7344 20.1577C14.774 20.1129 14.8172 20.0501 14.9036 19.9245C15.0388 19.728 15.1064 19.6297 15.1654 19.5323C15.6928 18.6609 15.8524 17.6256 15.6108 16.6429C15.5838 16.5331 15.5488 16.4199 15.4787 16.1937Z",
];

function ThumbGlyph({
  down,
  solid,
  pop,
  iconClass,
}: {
  down?: boolean;
  solid?: boolean;
  pop?: boolean;
  iconClass: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      data-down={down || undefined}
      data-pop={pop || undefined}
      focusable="false"
      aria-hidden="true"
      className={cn(
        "block",
        iconClass,
        down ? "origin-[30%_30%]" : "origin-[30%_70%]",
        pop &&
          cn(
            "motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-300 motion-safe:fill-mode-both",
            down ? "motion-safe:spin-in-12" : "motion-safe:-spin-in-12",
          ),
      )}
    >
      {(down ? THUMB_DOWN : THUMB_UP).map((d, i) => (
        <path
          key={i}
          d={d}
          fill={solid ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
