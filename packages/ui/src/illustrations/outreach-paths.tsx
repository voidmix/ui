"use client";

import "./outreach-paths.css";
import { useId, type CSSProperties } from "react";
import { GmailLogo } from "../internal/chat-logos";

export type OutreachPathsProps = {
  className?: string;

  label?: string;
};

const branches = [
  "M160 52 V120",
  "M160 52 C 160 86, 72 86, 72 130",
  "M160 52 C 160 86, 248 86, 248 130",
];

const tiles = [
  [128, 120, 64, 14],
  [44, 130, 56, 12],
  [220, 130, 56, 12],
] as const;

const half = ([x, y, w, r]: readonly [number, number, number, number], side: "left" | "right") => {
  const cx = x + w / 2;
  return side === "left"
    ? `H${x + r} A${r} ${r} 0 0 0 ${x} ${y + r} V${y + w - r} A${r} ${r} 0 0 0 ${x + r} ${y + w} H${cx}`
    : `H${x + w - r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + w - r} A${r} ${r} 0 0 1 ${x + w - r} ${y + w} H${cx}`;
};

const pulses = branches.flatMap((d, i) => {
  const [x, y, w] = tiles[i];
  const top = `M${x + w / 2} ${y}`;
  return [
    { d, branch: i, phase: "line" as const },
    { d: `${top} ${half(tiles[i], "left")}`, branch: i, phase: "tile" as const },
    { d: `${top} ${half(tiles[i], "right")}`, branch: i, phase: "tile" as const },
  ];
});

const LAYERS = [
  [36, 0.18],
  [25, 0.38],
  [15, 0.7],
  [7, 1],
] as const;
const LONGEST = LAYERS[0][0];

export function OutreachPaths({
  className,
  label = "Lines branching out to Gmail, Slack and Notion tiles",
}: OutreachPathsProps) {
  const id = useSvgId();

  return (
    <div
      className={["ui-outreach-branches", className].filter(Boolean).join(" ")}
      role="img"
      aria-label={label}
    >
      <svg
        className={"ui-outreach-branches-art absolute inset-0 block w-full h-full"}
        viewBox="0 0 320 240"
        aria-hidden="true"
      >
        <defs>
          <filter id={`${id}-tile`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="4" result="dropBlur" />
            <feOffset in="dropBlur" dx="0" dy="3" result="dropOffset" />
            <feFlood
              className="ui-outreach-branches-drop"
              floodColor="#000000"
              floodOpacity="0.06"
              result="dropColor"
            />
            <feComposite in="dropColor" in2="dropOffset" operator="in" result="dropShadow" />
            <feOffset in="SourceAlpha" dx="0" dy="-4" result="alphaUp" />
            <feComposite in="SourceAlpha" in2="alphaUp" operator="out" result="sliver" />
            <feFlood
              className="ui-outreach-branches-sliver"
              floodColor="#EAECEF"
              floodOpacity="1"
              result="innerColor"
            />
            <feComposite in="innerColor" in2="sliver" operator="in" result="innerShadow" />
            <feMerge>
              <feMergeNode in="dropShadow" />
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="innerShadow" />
            </feMerge>
          </filter>
          <filter id={`${id}-blur`} x="-60%" y="-200%" width="220%" height="500%">
            <feGaussianBlur stdDeviation="11" />
          </filter>
          <linearGradient id={`${id}-blob`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFA0AB" stopOpacity="0.55" />
            <stop offset="33%" stopColor="#FFB89E" stopOpacity="0.55" />
            <stop offset="66%" stopColor="#C8A8E5" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#A8B5FF" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id={`${id}-edge`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop className="ui-outreach-branches-gray" offset="0%" stopColor="#E4E7EC" />
            <stop offset="18%" stopColor="#FFB5BC" />
            <stop offset="40%" stopColor="#FFC5AB" />
            <stop offset="60%" stopColor="#D5BBEF" />
            <stop offset="82%" stopColor="#B5C0FF" />
            <stop className="ui-outreach-branches-gray" offset="100%" stopColor="#E4E7EC" />
          </linearGradient>
          <linearGradient
            id={`${id}-pulse`}
            gradientUnits="userSpaceOnUse"
            x1="40"
            y1="0"
            x2="280"
            y2="0"
          >
            <stop offset="0%" stopColor="#FF8A96" />
            <stop offset="33%" stopColor="#FFA77F" />
            <stop offset="66%" stopColor="#B98EE5" />
            <stop offset="100%" stopColor="#8E9DFF" />
          </linearGradient>
        </defs>

        <g
          className="ui-outreach-branches-lines"
          fill="none"
          stroke="#E4E7EC"
          strokeWidth="1.2"
          strokeLinecap="round"
        >
          {branches.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <rect
          x="44"
          y="130"
          width="56"
          height="56"
          rx="12"
          className="ui-outreach-branches-tile"
          fill="#FFFFFF"
          stroke="#E4E7EC"
          strokeWidth="0.5"
          filter={`url(#${id}-tile)`}
        />
        <GmailLogo prefix="ui-outreach-branches" x={57} y={146.07} width={30} />

        <rect
          x="220"
          y="130"
          width="56"
          height="56"
          rx="12"
          className="ui-outreach-branches-tile"
          fill="#FFFFFF"
          stroke="#E4E7EC"
          strokeWidth="0.5"
          filter={`url(#${id}-tile)`}
        />
        <NotionLogo x={235} y={143} size={30} />

        <ellipse
          cx="160"
          cy="184"
          rx="40"
          ry="13"
          fill={`url(#${id}-blob)`}
          filter={`url(#${id}-blur)`}
        />
        <rect
          x="128"
          y="120"
          width="64"
          height="64"
          rx="14"
          className="ui-outreach-branches-tile"
          fill="#FFFFFF"
          stroke="#E4E7EC"
          strokeWidth="0.5"
          filter={`url(#${id}-tile)`}
        />
        <path
          d="M128 170 A 14 14 0 0 0 142 184 L178 184 A 14 14 0 0 0 192 170"
          fill="none"
          stroke={`url(#${id}-edge)`}
          strokeWidth="0.5"
        />
        <SlackLogo x={146} y={138} size={28} />

        <g className="ui-outreach-branches-pulses" stroke={`url(#${id}-pulse)`}>
          {pulses.map((p, i) =>
            LAYERS.map(([length, opacity]) => (
              <path
                key={`${i}-${length}`}
                className={
                  p.phase === "line"
                    ? "ui-outreach-branches-flow [stroke-width:1] [animation-name:ui-outreach-branches-flow]"
                    : "ui-outreach-branches-wrap [stroke-width:0.8] [animation-name:ui-outreach-branches-wrap]"
                }
                pathLength={100}
                d={p.d}
                strokeOpacity={opacity}
                style={
                  {
                    strokeDasharray: `${length} 200`,

                    "--from": `${length / 2 + LONGEST / 2}`,
                    "--to": `${length / 2 - 100 - LONGEST / 2}`,
                    animationDelay: `${p.branch * 0.6}s`,
                  } as CSSProperties
                }
              />
            )),
          )}
        </g>
      </svg>
    </div>
  );
}

const useSvgId = () => "ui-outreach-branches" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

const SlackLogo = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <svg x={x} y={y} width={size} height={size} viewBox="0 0 49.883 49.877" fill="none">
    <path
      d="M18.3549 10.4784C15.4713 10.4784 13.1157 8.12279 13.1157 5.2392C13.1157 2.35561 15.4713 0 18.3549 0C21.2385 0 23.5941 2.35561 23.5941 5.2392V10.4784H18.3549Z"
      fill="#36C5F0"
    />
    <path
      d="M18.3575 13.12C21.2411 13.12 23.5967 15.4756 23.5967 18.3592C23.5967 21.2428 21.2411 23.5984 18.3575 23.5984H5.2392C2.35561 23.5984 0 21.2428 0 18.3592C0 15.4756 2.35561 13.12 5.2392 13.12H18.3575Z"
      fill="#36C5F0"
    />
    <g transform="translate(26.28 0)">
      <path
        d="M13.1244 18.3592C13.1244 15.4756 15.48 13.12 18.3636 13.12C21.2472 13.12 23.6028 15.4756 23.6028 18.3592C23.6028 21.2428 21.2472 23.5984 18.3636 23.5984H13.1244V18.3592Z"
        fill="#2EB67D"
      />
      <path
        d="M10.4785 18.3575C10.4785 21.2411 8.12286 23.5967 5.23927 23.5967C2.35568 23.5967 7.4362e-05 21.2411 7.4362e-05 18.3575V5.2392C7.4362e-05 2.35561 2.35568 0 5.23927 0C8.12286 0 10.4785 2.35561 10.4785 5.2392V18.3575Z"
        fill="#2EB67D"
      />
    </g>
    <g transform="translate(0 26.28)">
      <path
        d="M10.4784 5.2392C10.4784 8.12279 8.12279 10.4784 5.2392 10.4784C2.35561 10.4784 0 8.12279 0 5.2392C0 2.35561 2.35561 0 5.2392 0H10.4784V5.2392Z"
        fill="#E01E5A"
      />
      <path
        d="M13.1157 5.2392C13.1157 2.35561 15.4713 0 18.3549 0C21.2385 0 23.5941 2.35561 23.5941 5.2392V18.3575C23.5941 21.2411 21.2385 23.5967 18.3549 23.5967C15.4713 23.5967 13.1157 21.2411 13.1157 18.3575V5.2392Z"
        fill="#E01E5A"
      />
    </g>
    <g transform="translate(26.28 26.28)">
      <path
        d="M5.23927 13.1157C8.12286 13.1157 10.4785 15.4713 10.4785 18.3549C10.4785 21.2385 8.12286 23.5941 5.23927 23.5941C2.35568 23.5941 7.4362e-05 21.2385 7.4362e-05 18.3549V13.1157H5.23927Z"
        fill="#ECB22E"
      />
      <path
        d="M5.23927 10.4784C2.35568 10.4784 7.4362e-05 8.12279 7.4362e-05 5.2392C7.4362e-05 2.35561 2.35568 0 5.23927 0H18.3576C21.2412 0 23.5968 2.35561 23.5968 5.2392C23.5968 8.12279 21.2412 10.4784 18.3576 10.4784H5.23927Z"
        fill="#ECB22E"
      />
    </g>
  </svg>
);

const NotionLogo = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <svg x={x} y={y} width={size} height={size} viewBox="0 0 70.808 74.12" overflow="visible">
    <path
      className="ui-outreach-branches-notion-page"
      fill="#ffffff"
      d="M4.49207 3.25638L45.393 0.182895C50.3579 -0.289949 51.6582 0.0646841 54.8499 2.31069L67.9713 11.5311C70.0991 13.0679 70.8084 13.5407 70.8084 15.3139V65.7899C70.8084 68.9816 69.6263 70.873 65.6071 71.1094L18.0863 73.9465C15.0128 74.0647 13.5943 73.7101 12.0576 71.7005L2.48248 59.2883C0.709318 56.9241 5.27941e-05 55.2692 5.27941e-05 53.2596V8.33945C5.27941e-05 5.73881 1.18216 3.4928 4.49207 3.25638Z"
    />
    <path
      className="ui-outreach-branches-mark"
      fill="#171717"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M45.393 0.182995L4.49201 3.25648C1.18211 3.4929 0 5.73891 0 8.33954V53.2597C0 55.2693 0.709265 57.0424 2.48243 59.2884L12.0575 71.8188C13.5942 73.8284 15.131 74.3012 18.0863 74.0648L65.607 71.2277C69.6262 70.9913 70.8083 69.0999 70.8083 65.9082V15.314C70.8083 13.659 70.2173 13.1862 68.2077 11.7677C68.0895 11.6494 67.9712 11.6494 67.853 11.5312L54.8498 2.429C51.7764 0.0647844 50.476 -0.171637 45.393 0.182995ZM19.1502 14.4865C15.2492 14.7229 14.4217 14.8411 12.1757 12.9498L6.61981 8.57597C6.02875 7.98491 6.26518 7.27565 7.80192 7.15744L47.1661 4.32038C50.476 4.08395 52.131 5.14785 53.4313 6.21175L60.1693 11.0584C60.524 11.1766 61.2332 12.0041 60.2875 12.0041L19.623 14.4865H19.1502ZM14.6581 65.4354V22.5248C14.6581 20.6335 15.2492 19.806 16.9042 19.6878L63.5974 16.9689C65.1342 16.8507 65.8435 17.7964 65.8435 19.6878V62.2437C65.8435 64.1351 65.4888 65.6718 63.0064 65.79L18.3227 68.3907C15.8403 68.6271 14.6581 67.6814 14.6581 65.4354ZM58.7508 24.8891C58.9872 26.1894 58.7508 27.4897 57.4505 27.6079L55.3227 28.0808V59.7613C53.4313 60.8252 51.7764 61.298 50.3578 61.298C48.1118 61.298 47.5208 60.5887 45.7476 58.461L31.5623 36.2373V57.6335L36.0543 58.6974C36.0543 58.6974 36.0543 61.298 32.508 61.298L22.5783 61.8891C22.3419 61.298 22.5783 59.8795 23.524 59.6431L26.1246 58.9338V30.5632L22.5783 30.2086C22.3419 28.9082 23.0511 27.0169 25.0607 26.8987L35.6997 26.1894L50.3578 48.6494V28.79L46.5751 28.3172C46.3387 26.7804 47.4026 25.5983 48.8211 25.4801L58.7508 24.8891Z"
    />
  </svg>
);
