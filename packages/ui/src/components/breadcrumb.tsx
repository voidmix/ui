"use client";

import { Menu } from "@animate-ui/react/primitives/base-ui/menu";
import {
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { usePortalContainer } from "../ui/overlay-container";
import { animatedPanelOrigin } from "../ui/positioned-surface";
import { Glyph, type HugeIcon } from "../internal/glyph";

export type { HugeIcon };

export type BreadcrumbItem = {
  label: string;
  href?: string;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  icon?: ReactNode | HugeIcon;
};

export type BreadcrumbProps = Omit<ComponentPropsWithRef<"nav">, "children"> & {
  items: BreadcrumbItem[];
  separator?: "slash" | "chevron" | ReactNode;
  maxItems?: number;
};

const CAP = 200;

export function Breadcrumb({
  items,
  separator = "slash",
  maxItems = 4,
  className,
  "aria-label": ariaLabel = "Breadcrumb",
  ref,
  ...rest
}: BreadcrumbProps) {
  const list = useRef<HTMLOListElement>(null);
  const n = items.length;
  const limit = Math.max(2, Math.floor(maxItems) || 2);
  const byCount = n > limit ? n - limit : 0;

  const [extra, setExtra] = useState(0);
  const [, setWidth] = useState(0);
  const sig = `${items.map((item) => item.label).join("\u0000")}|${maxItems}`;
  const [seen, setSeen] = useState(sig);
  if (seen !== sig) {
    setSeen(sig);
    setExtra(0);
  }

  const hidden = Math.min(Math.max(0, n - 2), byCount + extra);
  const folded = items.slice(1, 1 + hidden);

  useLayoutEffect(() => {
    const ol = list.current;
    if (!ol || hidden >= n - 2) return;
    if (neededWidth(ol) > ol.clientWidth + 1) setExtra((count) => count + 1);
  });

  useEffect(() => {
    const ol = list.current;
    if (!ol || typeof ResizeObserver === "undefined") return;
    let width = ol.clientWidth;
    const ro = new ResizeObserver(() => {
      if (Math.abs(ol.clientWidth - width) < 1) return;
      width = ol.clientWidth;
      setExtra(0);
      setWidth(width);
    });
    ro.observe(ol);
    return () => ro.disconnect();
  }, [n === 0]);

  if (n === 0) return null;

  const renderSeparator = (key: string) => (
    <li
      key={key}
      role="presentation"
      aria-hidden="true"
      className="grid min-w-5 flex-none select-none place-items-center px-0.5 text-muted-foreground/50 [&_svg]:block [&_svg]:size-3 [&_svg]:rtl:-scale-x-100"
    >
      {separator === "slash" ? "/" : separator === "chevron" ? <ChevronIcon /> : separator}
    </li>
  );

  const nodes: ReactNode[] = [];
  items.forEach((item, index) => {
    if (index > 0 && index <= hidden) {
      if (index === 1) {
        nodes.push(renderSeparator("s-more"));
        nodes.push(
          <li key="more" className="flex min-w-0 flex-none items-center">
            <BreadcrumbMore items={folded} />
          </li>,
        );
      }
      return;
    }
    if (index > 0) nodes.push(renderSeparator(`s-${index}`));
    const last = index === n - 1;
    nodes.push(
      <li
        key={`${index}-${item.label}`}
        data-current={last || undefined}
        className={cn(
          "flex min-w-0 items-center",
          last || index === 0 ? "flex-[0_1_auto]" : "flex-none",
        )}
      >
        <Crumb item={item} current={last} />
      </li>,
    );
  });

  return (
    <nav
      {...rest}
      ref={ref}
      data-slot="breadcrumb"
      data-tight={hidden >= n - 2 && n > 2 ? "" : undefined}
      aria-label={ariaLabel}
      className={cn(
        "block min-w-0 font-sans text-[13.5px] leading-5 font-normal text-muted-foreground antialiased",
        className,
      )}
    >
      <ol ref={list} className="m-0 flex min-w-0 list-none items-center p-0 whitespace-nowrap">
        {nodes}
      </ol>
    </nav>
  );
}

function Crumb({ item, current }: { item: BreadcrumbItem; current: boolean }) {
  const interactive =
    "inline-flex max-w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-[4px] border-0 bg-transparent p-0 text-inherit no-underline transition-colors duration-120 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:relative [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-x-1 [@media(pointer:coarse)]:after:-inset-y-2.5 [@media(pointer:coarse)]:after:content-['']";

  const inner = (
    <>
      {item.icon != null && (
        <span
          className="grid size-3.5 flex-none place-items-center [&_img]:block [&_img]:size-3.5 [&_svg]:block [&_svg]:size-3.5"
          aria-hidden="true"
        >
          <Glyph icon={item.icon} />
        </span>
      )}
      <span
        data-label=""
        dir="auto"
        className={cn("min-w-0 truncate", current ? "max-w-none" : "max-w-[200px]")}
      >
        {item.label}
      </span>
    </>
  );

  if (current) {
    return (
      <span
        aria-current="page"
        onPointerEnter={fullTitle(item.label)}
        className="inline-flex max-w-full min-w-0 cursor-default items-center gap-1.5 rounded-[4px] font-medium text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-250 motion-safe:fill-mode-both ltr:motion-safe:slide-in-from-left-1 rtl:motion-safe:slide-in-from-right-1"
      >
        {inner}
      </span>
    );
  }

  if (item.href) {
    return (
      <a
        href={item.href}
        onClick={item.onClick}
        onPointerEnter={fullTitle(item.label)}
        className={interactive}
      >
        {inner}
      </a>
    );
  }

  if (item.onClick) {
    return (
      <button
        type="button"
        onClick={item.onClick}
        onPointerEnter={fullTitle(item.label)}
        className={interactive}
      >
        {inner}
      </button>
    );
  }

  return (
    <span
      data-static=""
      onPointerEnter={fullTitle(item.label)}
      className="inline-flex max-w-full min-w-0 cursor-default items-center gap-1.5 rounded-[4px] text-inherit"
    >
      {inner}
    </span>
  );
}

function BreadcrumbMore({ items }: { items: BreadcrumbItem[] }) {
  const container = usePortalContainer();

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={items.length === 1 ? "Show 1 more crumb" : `Show ${items.length} more crumbs`}
        title={items.map((item) => item.label).join(" / ")}
        className="relative grid h-[22px] w-[26px] flex-none cursor-pointer place-items-center rounded-[4px] border-0 bg-transparent p-0 text-muted-foreground transition-colors duration-120 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-popup-open:bg-muted data-popup-open:text-foreground motion-reduce:transition-none [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-x-1.5 [@media(pointer:coarse)]:after:-inset-y-2 [@media(pointer:coarse)]:after:content-[''] [&_svg]:block [&_svg]:size-4"
      >
        <MoreIcon />
      </Menu.Trigger>
      <Menu.Portal container={container}>
        <Menu.Positioner
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={8}
          className="z-70"
        >
          <Menu.Popup
            data-slot="breadcrumb-menu"
            aria-label="More crumbs"
            className={cn(
              "grid max-h-(--available-height) max-w-[min(20rem,var(--available-width))] min-w-[min(11.25rem,var(--available-width))] grid-cols-[minmax(0,1fr)] content-start gap-px overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-[5px] font-sans text-[13.5px] leading-5 text-popover-foreground antialiased shadow-card outline-none",
              animatedPanelOrigin,
            )}
          >
            {items.map((item, index) => {
              const body = (
                <>
                  <span
                    className="grid size-4 flex-none place-items-center text-muted-foreground [&_img]:block [&_img]:size-[15px] [&_svg]:block [&_svg]:size-[15px] [&_svg]:rtl:-scale-x-100"
                    aria-hidden="true"
                  >
                    {item.icon != null ? <Glyph icon={item.icon} /> : <NestIcon />}
                  </span>
                  <span className="min-w-0 truncate" dir="auto">
                    {item.label}
                  </span>
                </>
              );

              const itemClassName = cn(
                "flex min-h-[34px] min-w-0 items-center gap-[9px] rounded-md pe-2.5 text-start whitespace-nowrap text-inherit no-underline transition-colors duration-120 outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:min-h-10",
                item.href || item.onClick ? "cursor-pointer" : "cursor-default opacity-75",
              );
              const indentStyle = { paddingInlineStart: `${10 + Math.min(index, 3) * 12}px` };

              if (item.href) {
                return (
                  <Menu.Item
                    key={`${index}-${item.label}`}
                    render={<a href={item.href} />}
                    nativeButton={false}
                    label={item.label}
                    title={item.label}
                    style={indentStyle}
                    className={itemClassName}
                    onClick={item.onClick}
                  >
                    {body}
                  </Menu.Item>
                );
              }

              return (
                <Menu.Item
                  key={`${index}-${item.label}`}
                  disabled={!item.onClick}
                  label={item.label}
                  title={item.label}
                  style={indentStyle}
                  className={itemClassName}
                  onClick={item.onClick}
                >
                  {body}
                </Menu.Item>
              );
            })}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

const fullTitle = (label: string) => (event: MouseEvent<HTMLElement>) => {
  const text = event.currentTarget.querySelector<HTMLElement>("[data-label]");
  if (!text) return;
  if (text.scrollWidth > text.clientWidth + 1) event.currentTarget.title = label;
  else event.currentTarget.removeAttribute("title");
};

function neededWidth(ol: HTMLElement) {
  let sum = 0;
  for (const li of Array.from(ol.children) as HTMLElement[]) {
    const label = li.querySelector<HTMLElement>("[data-label]");
    const box = li.getBoundingClientRect().width;
    sum += label
      ? box - label.getBoundingClientRect().width + Math.min(label.scrollWidth, CAP)
      : box;
  }
  return sum;
}

function ChevronIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
    >
      <path d="M9 6s6 4.42 6 6-6 6-6 6" />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      aria-hidden="true"
    >
      <path d="M6 12.5V12m12 .5V12m-6 .5V12m-5 .5a1 1 0 1 0-2 0 1 1 0 0 0 2 0Zm12 0a1 1 0 1 0-2 0 1 1 0 0 0 2 0Zm-6 0a1 1 0 1 0-2 0 1 1 0 0 0 2 0Z" />
    </svg>
  );
}

function NestIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
    >
      <path d="M19 15h-7c-3.77 0-5.66 0-6.83-1.17C4 12.66 4 10.77 4 7V4" />
      <path d="M15 20s5-3.68 5-5-5-5-5-5" />
    </svg>
  );
}
