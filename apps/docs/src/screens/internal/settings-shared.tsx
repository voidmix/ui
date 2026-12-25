"use client";

import "./settings-shared.css";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import CpuIcon from "@hugeicons/core-free-icons/CpuIcon";
import CreditCardIcon from "@hugeicons/core-free-icons/CreditCardIcon";
import Notification01Icon from "@hugeicons/core-free-icons/Notification01Icon";
import Settings01Icon from "@hugeicons/core-free-icons/Settings01Icon";
import Shield01Icon from "@hugeicons/core-free-icons/Shield01Icon";
import SlidersHorizontalIcon from "@hugeicons/core-free-icons/SlidersHorizontalIcon";
import SquareLock02Icon from "@hugeicons/core-free-icons/SquareLock02Icon";
import UserIcon from "@hugeicons/core-free-icons/UserIcon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import { Loading, Skeleton, type ShellGroup } from "../workspace-shell";

export const settingsGroups: ShellGroup[] = [
  {
    label: "Personal",
    items: [
      { label: "Profile", icon: UserIcon },
      { label: "Preferences", icon: SlidersHorizontalIcon },
      { label: "Notifications", icon: Notification01Icon },
      { label: "Privacy", icon: Shield01Icon },
    ],
  },
  {
    label: "Workspace",
    items: [
      { label: "General", icon: Settings01Icon },
      { label: "Members", icon: UserMultiple02Icon },
      { label: "Models", icon: CpuIcon },
      { label: "Security", icon: SquareLock02Icon },
      { label: "Billing", icon: CreditCardIcon },
    ],
  },
];

const SkeletonStyle = () => null;

export function SettingsSkeleton({
  label = "Loading",
  className = "ui-sp-card",
  children,
}: {
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Loading label={label} className={className}>
      <SkeletonStyle />
      {children}
    </Loading>
  );
}

export function SettingsSkeletonRow({
  row = "ui-sp-row",
  className,
  title,
  note,
  control,
  children,
}: {
  row?: string;
  className?: string;
  title?: ReactNode;
  note?: ReactNode;
  control?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={className ? `${row} ${className}` : row} data-skel="">
      {children ?? (
        <span className={row.replace(/-row$/, "-label")}>
          {title != null && <b>{title}</b>}
          {note != null && <small>{note}</small>}
        </span>
      )}
      {control}
    </div>
  );
}

export function SkeletonLine({
  width,
  bar = 10,
  line = "1lh",
  inline,
  className,
}: {
  width: number | string;
  bar?: number;
  line?: number | string;
  inline?: boolean;
  className?: string;
}) {
  const cls = [
    "ui-sp-skel-line flex items-center min-w-0 max-w-full",
    inline && "ui-sp-skel-line--inline",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <span className={cls} style={{ height: line }}>
      <SkeletonStyle />
      <Skeleton width={width} height={bar} />
    </span>
  );
}

export function SkeletonControl({
  className,
  kind = "field",
  width,
  radius,
}: {
  className?: string;
  kind?: "field" | "button";
  width?: number | string;
  radius?: number | string;
}) {
  const style: CSSProperties | undefined = width !== undefined ? { width } : undefined;
  return (
    <span
      className={[
        "ui-sp-skel-control flex flex-none h-8 max-w-full",
        kind === "button" && "ui-sp-skel-control--button",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={style}
    >
      <SkeletonStyle />
      <Skeleton
        width="100%"
        height="100%"
        radius={radius ?? (kind === "button" ? "var(--ui-radius, 6px)" : "var(--ui-radius, 7px)")}
      />
    </span>
  );
}

export function SkeletonSwitch() {
  return (
    <span className={"ui-sp-skel-switch flex flex-none w-8 h-5"}>
      <SkeletonStyle />
      <Skeleton width="100%" height="100%" radius={999} />
    </span>
  );
}

export function SkeletonGhost({
  radius,
  inline,
  className,
  children,
}: {
  radius?: number | string;
  inline?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={[
        "ui-sp-skel-ghost relative inline-flex flex-none",
        inline && "ui-sp-skel-ghost--inline",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      data-skel=""
      inert
    >
      <SkeletonStyle />
      {children}
      <Skeleton
        className={"ui-sp-skel-ghost__fill absolute inset-0"}
        width="auto"
        height="auto"
        radius={radius ?? "var(--ui-radius, 7px)"}
      />
    </span>
  );
}

export function SkeletonTextArea({
  label = "Loading",
  lines,
  labelled,
  inside,
  children,
}: {
  label?: string;
  lines: (number | string)[];
  labelled?: boolean;
  inside?: boolean;
  children: ReactNode;
}) {
  const field = (
    <div
      className={"ui-sp-skel-area relative"}
      data-skel=""
      data-labelled={labelled || undefined}
      inert
    >
      <SkeletonStyle />
      {children}
      <span
        className={"ui-sp-skel-area__lines absolute top-[7px] right-10 left-2.5 grid"}
        aria-hidden="true"
      >
        {lines.map((w, i) => (
          <SkeletonLine key={i} width={w} line={20} />
        ))}
      </span>
    </div>
  );
  return inside ? field : <Loading label={label}>{field}</Loading>;
}

export function refocusAfterRemove(from: Element | null | undefined, selector = ".ui-ss-remove") {
  const list = from?.closest<HTMLElement>("[role=table], [role=list], section");
  if (!from || !list) return;
  const own =
    from.closest(selector) ??
    from.closest("[role=row], [role=listitem], .ui-sg-row")?.querySelector(selector);
  const index = [...list.querySelectorAll(selector)].indexOf(own as Element);
  const parent = list.parentElement;
  const spot = parent ? [...parent.children].indexOf(list) : -1;

  setTimeout(() => {
    if (!list.isConnected)
      return parent?.children[spot]?.querySelector<HTMLElement>("button")?.focus();
    const left = [...list.querySelectorAll<HTMLElement>(selector)];
    const next = left[Math.max(0, Math.min(index, left.length - 1))];
    if (next) return next.focus();
    list.tabIndex = -1;
    list.focus();
  });
}

export function EmptySkeleton({
  label,
  title = 96,
  text = 280,
  action = 88,
}: {
  label: string;
  title?: number;
  text?: number;
  action?: number;
}) {
  return (
    <Loading label={label} className={"ui-as-empty flex flex-col items-center mt-4 text-center"}>
      <Skeleton width={42} height={42} radius={11} />
      <b className={"ui-as-empty__title mt-4 text-[14px] leading-5 font-medium"}>
        <SkeletonLine width={title} />
      </b>
      <p className={"ui-as-empty__text max-w-[430px] text-[13px] leading-[19px] text-balance"}>
        <SkeletonLine width={text} />
      </p>
      <Skeleton className={"ui-ss-skel-btn mt-[18px]"} width={action} height={24} radius={6} />
    </Loading>
  );
}

export function useFocusBack<K extends string>(open: K | null | false) {
  const buttons = useRef<Partial<Record<K, HTMLElement | null>>>({});
  const last = useRef(open);
  useEffect(() => {
    if (!open && last.current) buttons.current[last.current]?.focus();
    last.current = open;
  }, [open]);
  return (key: K) => (el: HTMLElement | null) => {
    buttons.current[key] = el;
  };
}
