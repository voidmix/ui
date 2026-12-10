"use client";

import "./document-pocket.css";
import { useId } from "react";

export type DocumentPocketProps = {
  className?: string;

  label?: string;
};

const FRONT =
  "M40 0H290Q330 0 330 40V318Q330 338 344 348L364 362Q380 372 380 396V480Q380 520 340 520H40Q0 520 0 480V40Q0 0 40 0Z";
const LINES = [78, 180, 140, 175, 126, 168, 110];

export function DocumentPocket({
  className,
  label = "Blue folder on its side, with three documents peeking out behind a frosted front pocket",
}: DocumentPocketProps) {
  const id = "ui-side-folder" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

  return (
    <div
      className={["ui-side-folder", className].filter(Boolean).join(" ")}
      role="img"
      aria-label={label}
    >
      <div
        className={"ui-side-folder-icon absolute left-[50%] top-[50%] w-[37%]"}
        aria-hidden="true"
      >
        <svg
          className={
            "ui-side-folder-layer absolute inset-0 w-full h-full overflow-visible ui-side-folder-back"
          }
          viewBox="0 0 440 520"
        >
          <defs>
            <filter id={`${id}-hl`} x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur in="SourceAlpha" stdDeviation="4" result="blur" />
              <feOffset in="blur" dy="3" result="offset" />
              <feComposite
                in="blur"
                in2="offset"
                operator="arithmetic"
                k2="1"
                k3="-1"
                result="diff"
              />
              <feFlood floodColor="#fff" floodOpacity="0.65" />
              <feComposite in2="diff" operator="in" result="light" />
              <feComposite in="light" in2="SourceAlpha" operator="in" />
            </filter>
          </defs>
          <rect x="0" y="18" width="440" height="486" rx="36" fill="#5bb7ea" />
          <rect
            x="0"
            y="18"
            width="440"
            height="486"
            rx="36"
            fill="#000"
            filter={`url(#${id}-hl)`}
          />
        </svg>

        <svg
          className={"ui-side-folder-layer absolute inset-0 w-full h-full overflow-visible"}
          viewBox="0 0 440 520"
        >
          <defs>
            <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff" />
              <stop offset="100%" stopColor="#eaf2f8" />
            </linearGradient>
            <symbol id={`${id}-doc`} overflow="visible">
              <rect
                x="0.6"
                y="0.6"
                width="278.8"
                height="348.8"
                rx="19.4"
                fill={`url(#${id}-paper)`}
                stroke="rgba(0,0,0,0.12)"
                strokeWidth="1.2"
              />
              {LINES.map((w, i) => (
                <rect
                  key={i}
                  x="30"
                  y={87 + i * 28}
                  width={w}
                  height="9"
                  rx="4.5"
                  fill="rgba(0,0,0,0.12)"
                />
              ))}
            </symbol>
          </defs>
          <g transform="scale(1.15)">
            <use
              className={
                "ui-side-folder-doc [transform-box:fill-box] [transform-origin:center] [filter:drop-shadow(0_3px_4px_rgba(0,_30,_60,_0.18))] [transition:transform_0.55s_var(--ui-side-folder-ease)] ui-side-folder-doc--top"
              }
              href={`#${id}-doc`}
            />
            <use
              className={
                "ui-side-folder-doc [transform-box:fill-box] [transform-origin:center] [filter:drop-shadow(0_3px_4px_rgba(0,_30,_60,_0.18))] [transition:transform_0.55s_var(--ui-side-folder-ease)] ui-side-folder-doc--bottom"
              }
              href={`#${id}-doc`}
            />
            <use
              className={
                "ui-side-folder-doc [transform-box:fill-box] [transform-origin:center] [filter:drop-shadow(0_3px_4px_rgba(0,_30,_60,_0.18))] [transition:transform_0.55s_var(--ui-side-folder-ease)] ui-side-folder-doc--middle"
              }
              href={`#${id}-doc`}
            />
          </g>
        </svg>

        <div className={"ui-side-folder-front absolute left-0 top-0 w-[86.3636%] h-full"}>
          <svg viewBox="0 0 380 520">
            <path d={FRONT} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="4" />
          </svg>
        </div>
      </div>
    </div>
  );
}
