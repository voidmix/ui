"use client";

import type { ComponentPropsWithRef, ElementType, ReactNode } from "react";
import { cn } from "../lib/utils";

type CardElement = "div" | "section" | "article" | "li";

export type CardProps = ComponentPropsWithRef<"div"> & {
  as?: CardElement;
  interactive?: boolean;
  selected?: boolean;
};

const interactiveStretchedLink = [
  "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  "[&_:is(a,button,input,textarea,label,summary,[tabindex]):not([data-slot=card-title]_*)]:relative",
  "[&_:is(a,button,input,textarea,label,summary,[tabindex]):not([data-slot=card-title]_*)]:z-[1]",
];

export function Card({
  as = "div",
  interactive,
  selected,
  className,
  children,
  ...rest
}: CardProps) {
  const Tag = (["div", "section", "article", "li"].includes(as) ? as : "div") as ElementType;

  return (
    <Tag
      data-slot="card"
      data-interactive={interactive ? "" : undefined}
      data-selected={selected ? "" : undefined}
      className={cn(
        "group/card relative flex flex-col gap-3 box-border min-w-0 m-0 p-4 rounded-[var(--radius-card,var(--radius-panel))] bg-card text-foreground border border-border/70 shadow-card text-[13px] leading-5 text-start list-none antialiased motion-safe:transition-[box-shadow,background-color,border-color] motion-safe:duration-150 forced-colors:border-[CanvasText]",
        interactive && [
          interactiveStretchedLink,
          "hover:border-input hover:shadow-md [@media(hover:none)]:hover:border-border/70 [@media(hover:none)]:hover:shadow-card",
        ],
        selected &&
          "bg-muted/60 border-input shadow-xs forced-colors:border-2 forced-colors:border-[Highlight]",
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export type CardHeaderProps = Omit<ComponentPropsWithRef<"div">, "title"> & {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  titleAs?: "h2" | "h3" | "h4" | "p";
};

export function CardHeader({
  title,
  description,
  icon,
  action,
  titleAs = "h3",
  className,
  children,
  ...rest
}: CardHeaderProps) {
  const Title = (["h2", "h3", "h4", "p"].includes(titleAs) ? titleAs : "h3") as ElementType;
  const has = (n: ReactNode) => n != null && n !== false && n !== "";

  return (
    <div
      data-slot="card-header"
      className={cn(
        "flex items-start gap-3 min-w-0",
        has(action) && "flex-wrap gap-y-2",
        className,
      )}
      {...rest}
    >
      {has(icon) && (
        <span
          data-slot="card-icon"
          className="flex shrink-0 items-center justify-center min-w-5 min-h-5 text-muted-foreground [&_svg]:block [&_svg]:size-4"
        >
          {icon}
        </span>
      )}
      <div
        className={cn(
          "grid gap-0.5 min-w-0",
          has(action) && has(title) ? "flex-[1_1_7rem]" : "flex-1",
        )}
      >
        {has(title) && (
          <Title
            data-slot="card-title"
            className={cn(
              "m-0 leading-5 font-medium text-foreground wrap-anywhere text-[13px] tracking-normal",
              "group-data-[interactive]/card:[&_:is(a,button)]:m-0 group-data-[interactive]/card:[&_:is(a,button)]:p-0 group-data-[interactive]/card:[&_:is(a,button)]:border-0 group-data-[interactive]/card:[&_:is(a,button)]:bg-transparent group-data-[interactive]/card:[&_:is(a,button)]:text-inherit group-data-[interactive]/card:[&_:is(a,button)]:no-underline group-data-[interactive]/card:[&_:is(a,button)]:cursor-pointer",
              "group-data-[interactive]/card:[&_:is(a,button)]:after:content-[''] group-data-[interactive]/card:[&_:is(a,button)]:after:absolute group-data-[interactive]/card:[&_:is(a,button)]:after:inset-0 group-data-[interactive]/card:[&_:is(a,button)]:after:z-0",
              "group-data-[interactive]/card:[&_:is(a,button)]:after:rounded-panel",
              "group-data-[interactive]/card:[&_:is(a,button)]:focus-visible:outline-none group-data-[interactive]/card:[&_:is(a,button)]:focus-visible:after:outline-2 group-data-[interactive]/card:[&_:is(a,button)]:focus-visible:after:outline-offset-2 group-data-[interactive]/card:[&_:is(a,button)]:focus-visible:after:outline-ring",
            )}
          >
            {title}
          </Title>
        )}
        {has(description) && (
          <p
            data-slot="card-description"
            className="m-0 text-[13px] leading-5 text-muted-foreground wrap-anywhere"
          >
            {description}
          </p>
        )}
        {children}
      </div>
      {has(action) && (
        <div
          data-slot="card-action"
          className="ms-auto flex min-h-5 max-w-full shrink-0 flex-wrap items-center gap-1"
        >
          {action}
        </div>
      )}
    </div>
  );
}

export type CardContentProps = ComponentPropsWithRef<"div">;

export function CardContent({ className, ...rest }: CardContentProps) {
  return (
    <div data-slot="card-content" className={cn("min-w-0 wrap-anywhere", className)} {...rest} />
  );
}

export type CardFooterProps = ComponentPropsWithRef<"div">;

export function CardFooter({ className, ...rest }: CardFooterProps) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "flex flex-wrap items-center gap-2 min-w-0 min-h-7 text-xs leading-4 text-muted-foreground",
        className,
      )}
      {...rest}
    />
  );
}
