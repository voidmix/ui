"use client";

import "./layered-workspace.css";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export type LayeredWorkspaceItem = {
  title: string;

  hint?: string;

  icon?: LayerIcon;
};

export type LayerIcon = "bolt" | "database" | "plug" | "spark" | "pulse";

export type LayeredWorkspaceProps = {
  items?: LayeredWorkspaceItem[];

  defaultIndex?: number;

  interval?: number;

  onChange?: (index: number) => void;
  className?: string;
};

const defaultItems: LayeredWorkspaceItem[] = [
  { title: "Triggered by events", hint: "Webhooks", icon: "bolt" },
  { title: "Grounded in your data", hint: "Context", icon: "database" },
  { title: "Connected to your apps", hint: "APIs", icon: "plug" },
  { title: "Works with any model", hint: "Routing", icon: "spark" },
  { title: "Traced at every step", hint: "Logs", icon: "pulse" },
];

const SIZE = 104;
const STEP = 26;
const GAP = 34;
const ABOVE = 24;
const THICK = 9;
const CX = 168;
const TOP = 109;

export function LayeredWorkspace({
  items = defaultItems,
  defaultIndex = 0,
  interval = 2600,
  onChange,
  className,
}: LayeredWorkspaceProps) {
  const id = "ui-lyr" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const list = items.slice(0, 5);
  const [active, setActive] = useState(Math.min(defaultIndex, list.length - 1));
  const [paused, setPaused] = useState(false);
  const touched = useRef(false);

  useEffect(() => {
    if (paused || touched.current || list.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setActive((i) => (i + 1) % list.length), interval);
    return () => window.clearInterval(timer);
  }, [paused, interval, list.length]);

  const pick = (i: number) => {
    touched.current = true;
    setActive(i);
    onChange?.(i);
  };

  const last = list.length - 1;
  const yOf = (i: number) =>
    TOP + i * STEP - (i < active ? GAP + ABOVE : i === active && active < last ? GAP : 0);

  return (
    <div
      className={[
        "ui-lyr relative w-full [aspect-ratio:3_/_2] [container-type:inline-size]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <svg
        className={"ui-lyr-stack absolute inset-0 w-full h-full overflow-visible"}
        viewBox="0 0 600 400"
        aria-hidden="true"
      >
        <defs>
          <filter id={`${id}-glow`} x="-60%" y="-120%" width="220%" height="340%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>

        {list
          .map((item, i) => (
            <g
              key={i}
              className={"ui-lyr-layer"}
              data-active={i === active ? "" : undefined}
              data-above={i < active ? "" : undefined}
              style={{ transform: `translate(${CX}px, ${yOf(i)}px)` }}
            >
              <ellipse
                className={"ui-lyr-glow opacity-0"}
                cx={0}
                cy={SIZE / 2 + THICK + 18}
                rx={70}
                ry={24}
                filter={`url(#${id}-glow)`}
              />
              <g transform={`translate(0 ${THICK}) matrix(1 0.5 -1 0.5 0 0)`}>
                <rect className={"ui-lyr-side"} width={SIZE} height={SIZE} rx={9} />
                <rect className={"ui-lyr-side-on opacity-0"} width={SIZE} height={SIZE} rx={9} />
              </g>
              <g transform="matrix(1 0.5 -1 0.5 0 0)">
                <rect className={"ui-lyr-face"} width={SIZE} height={SIZE} rx={9} />
                <rect className={"ui-lyr-face-on opacity-0"} width={SIZE} height={SIZE} rx={9} />
                <g
                  className={"ui-lyr-icon fill-none opacity-0"}
                  transform={`translate(${SIZE / 2 - 18} ${SIZE / 2 - 18}) scale(1.5)`}
                >
                  {icons[item.icon ?? "bolt"]}
                </g>
              </g>
            </g>
          ))
          .reverse()}
      </svg>

      <div
        className={"ui-lyr-menu absolute top-[50%]"}
        role="tablist"
        aria-label="Layers"
        aria-orientation="vertical"
      >
        <span
          className={"ui-lyr-pill absolute"}
          aria-hidden="true"
          style={{ transform: `translateY(calc(${active} * var(--ui-lyr-row)))` }}
        />
        {list.map((item, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={i === active}
            tabIndex={i === active ? 0 : -1}
            className={
              "ui-lyr-row relative flex items-center justify-between w-full m-0 bg-transparent text-left cursor-pointer"
            }
            onClick={() => pick(i)}
            onKeyDown={(e) => {
              const next = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : null;
              if (next === null) return;
              e.preventDefault();
              const n = (next + list.length) % list.length;
              pick(n);
              (e.currentTarget.parentElement?.children[n + 1] as HTMLElement | undefined)?.focus();
            }}
          >
            <span
              className={
                "ui-lyr-title min-w-0 overflow-hidden [font-size:calc(14_*_var(--u))] font-medium leading-[1.3] whitespace-nowrap text-ellipsis"
              }
            >
              {item.title}
            </span>
            {item.hint && (
              <span className={"ui-lyr-hint flex-none leading-[1.3]"}>{item.hint}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

const icons: Record<LayerIcon, ReactNode> = {
  bolt: <path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z" />,
  database: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" />
    </>
  ),
  plug: <path d="M9 3v5M15 3v5M6.5 8h11v3a5.5 5.5 0 0 1-11 0V8ZM12 16.5V21" />,
  spark: (
    <path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7ZM18.5 15.5c.2 1.5.8 2.1 2.3 2.3-1.5.2-2.1.8-2.3 2.3-.2-1.5-.8-2.1-2.3-2.3 1.5-.2 2.1-.8 2.3-2.3Z" />
  ),
  pulse: <path d="M3 12h4l2.5-6 5 12 2.5-6h4" />,
};
