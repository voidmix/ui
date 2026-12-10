"use client";

import { type ComponentPropsWithRef, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { Glyph, type HugeIcon } from "../internal/glyph";

export type { HugeIcon };

export type EmptyStateProps = Omit<ComponentPropsWithRef<"div">, "title"> & {
  title: ReactNode;
  text?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode | HugeIcon;
  bare?: boolean;
  tall?: boolean;
};

export function EmptyState({
  title,
  text,
  action,
  icon = FILE,
  bare,
  tall,
  className,
  ...rest
}: EmptyStateProps) {
  const showIcon = icon != null && icon !== false;
  return (
    <div
      data-slot="empty-state"
      data-bare={bare || undefined}
      data-tall={tall || undefined}
      className={cn(
        "flex flex-col items-center box-border min-w-0 text-sm leading-[21px] text-center tracking-[-0.01em] antialiased",
        !bare &&
          "rounded-[calc(var(--radius)+4px)] border border-border/60 bg-muted/35 px-[18px] pt-9 pb-10 sm:px-6 sm:pt-12 sm:pb-[52px]",
        bare && "p-0 border-0 bg-transparent",
        tall && "justify-center min-h-full",
        className,
      )}
      {...rest}
    >
      {showIcon && (
        <span
          data-slot="empty-state-icon"
          className="grid place-items-center shrink-0 box-border size-11 rounded-xl bg-muted text-muted-foreground [&_svg]:block [&_svg]:size-5 [&_img]:block [&_img]:size-5"
          aria-hidden="true"
        >
          <Glyph icon={icon} strokeWidth={1.75} />
        </span>
      )}
      <p
        data-slot="empty-state-title"
        className={cn(
          "max-w-full m-0 font-medium text-foreground wrap-anywhere",
          showIcon && "mt-4",
        )}
      >
        {title}
      </p>
      {text != null && text !== false && (
        <p
          data-slot="empty-state-text"
          className="mt-1 mb-0 max-w-[430px] text-[13.5px] leading-5 text-muted-foreground text-balance wrap-anywhere"
        >
          {text}
        </p>
      )}
      {action != null && action !== false && (
        <div data-slot="empty-state-action" className="flex flex-wrap justify-center gap-2 mt-5">
          {action}
        </div>
      )}
    </div>
  );
}

const line = {
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: "1.5",
};
const FILE: HugeIcon = [
  ["path", { d: "M8 17H16", ...line }],
  ["path", { d: "M8 13H12", ...line }],
  [
    "path",
    {
      d: "M13 2.5V3C13 5.82843 13 7.24264 13.8787 8.12132C14.7574 9 16.1716 9 19 9H19.5M20 10.6569V14C20 17.7712 20 19.6569 18.8284 20.8284C17.6569 22 15.7712 22 12 22C8.22876 22 6.34315 22 5.17157 20.8284C4 19.6569 4 17.7712 4 14V9.45584C4 6.21082 4 4.58831 4.88607 3.48933C5.06508 3.26731 5.26731 3.06508 5.48933 2.88607C6.58831 2 8.21082 2 11.4558 2C12.1614 2 12.5141 2 12.8372 2.11401C12.9044 2.13772 12.9702 2.165 13.0345 2.19575C13.3436 2.34355 13.593 2.593 14.0919 3.09188L18.8284 7.82843C19.4065 8.40649 19.6955 8.69552 19.8478 9.06306C20 9.4306 20 9.83935 20 10.6569Z",
      ...line,
    },
  ],
];
