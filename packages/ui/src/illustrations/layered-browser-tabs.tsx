"use client";

import "./layered-browser-tabs.css";
import { useId } from "react";

export type LayeredBrowserTabsProps = {
  className?: string;

  label?: string;
};

const windows = [
  { n: 1, x: 30, y: 68 },
  { n: 2, x: 125, y: 56 },
  { n: 3, x: 220, y: 44 },
] as const;

export function LayeredBrowserTabs({
  className,
  label = "Three overlapping browser windows full of placeholder content",
}: LayeredBrowserTabsProps) {
  const id = "ui-to" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

  return (
    <div
      className={[
        "ui-to relative w-full [aspect-ratio:3_/_2] overflow-hidden [mask-composite:intersect]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      role="img"
      aria-label={label}
    >
      <svg
        className={"ui-to-art absolute inset-0 block w-full h-full"}
        viewBox="0 0 360 240"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${id}-blob-h`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFB89E" stopOpacity="0.3" />
            <stop offset="50%" stopColor="#C8A8E5" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#A8B5FF" stopOpacity="0.3" />
          </linearGradient>
          <linearGradient id={`${id}-blob-v`} x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#FF6B5C" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#FFB89E" stopOpacity="0.3" />
          </linearGradient>
          <filter id={`${id}-blur`} x="-200%" y="-200%" width="500%" height="500%">
            <feGaussianBlur stdDeviation="12" />
          </filter>
          <linearGradient id={`${id}-stroke`} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#B5C0FF" />
            <stop offset="40%" stopColor="#D5BBEF" />
            <stop offset="75%" stopColor="#FFC5AB" />
            <stop offset="100%" stopColor="#FFB5BC" />
          </linearGradient>
        </defs>

        {windows.map(({ n, x, y }) => (
          <g key={n}>
            <g className={`ui-to-blobs ui-to-blobs-${n}`}>
              <ellipse
                cx={x + 70}
                cy={y + 8}
                rx="90"
                ry="14"
                fill={`url(#${id}-blob-h)`}
                filter={`url(#${id}-blur)`}
              />
              <ellipse
                cx={x + 8}
                cy={y + 96}
                rx="14"
                ry="90"
                fill={`url(#${id}-blob-v)`}
                filter={`url(#${id}-blur)`}
              />
            </g>
            <g className={`ui-to-tab ui-to-tab-${n}`} transform={`translate(${x} ${y})`}>
              <rect
                className="ui-to-frame"
                width="380"
                height="300"
                rx="6"
                fill="#F4F5F7"
                stroke="#E4E7EC"
                strokeWidth="0.7"
              />
              <circle className="ui-to-dot" cx="14" cy="14" r="3" fill="#CCCCCC" />
              <circle className="ui-to-dot" cx="24" cy="14" r="3" fill="#CCCCCC" />
              <circle className="ui-to-dot" cx="34" cy="14" r="3" fill="#CCCCCC" />
              <rect
                className="ui-to-page"
                x="4"
                y="24"
                width="372"
                height="272"
                rx="5"
                fill="#FFFFFF"
                stroke="#E4E7EC"
                strokeWidth="0.7"
              />
            </g>
            <g
              className={`ui-to-content [opacity:0.2] pointer-events-none [transition:opacity_0.3s_ease] ui-to-content-${n}`}
              transform={`translate(${x} ${y})`}
            >
              <rect
                className={"ui-to-bar"}
                x="12"
                y="36"
                width="30"
                height="30"
                rx="4"
                fill="#EFF1F4"
              />
              <rect
                className={"ui-to-bar"}
                x="52"
                y="38"
                width="100"
                height="6"
                rx="2"
                fill="#EFF1F4"
              />
              <rect
                className={"ui-to-bar"}
                x="52"
                y="46"
                width="100"
                height="6"
                rx="2"
                fill="#EFF1F4"
              />
              <rect
                className={"ui-to-bar"}
                x="52"
                y="54"
                width="35"
                height="6"
                rx="2"
                fill="#EFF1F4"
              />
              <rect
                className={"ui-to-bar"}
                x="12"
                y="72"
                width="140"
                height="6"
                rx="2"
                fill="#EFF1F4"
              />
              <rect
                className={"ui-to-bar"}
                x="12"
                y="80"
                width="140"
                height="6"
                rx="2"
                fill="#EFF1F4"
              />
              <rect
                className={"ui-to-bar"}
                x="12"
                y="88"
                width="55"
                height="6"
                rx="2"
                fill="#EFF1F4"
              />
            </g>
          </g>
        ))}

        {windows.map(({ n, x, y }) => (
          <g key={n} className={`ui-to-front ui-to-front-${n}`}>
            <circle cx={x + 14} cy={y + 14} r="3" fill="#FF6B5C" />
            <circle cx={x + 24} cy={y + 14} r="3" fill="#FFB89E" />
            <circle cx={x + 34} cy={y + 14} r="3" fill="#A8B5FF" />
            <path
              d={`M ${x} 240 L ${x} ${y + 6} A 6 6 0 0 1 ${x + 6} ${y} L ${n === 3 ? 360 : x + 95} ${y}`}
              fill="none"
              stroke={`url(#${id}-stroke)`}
              strokeWidth="0.8"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
