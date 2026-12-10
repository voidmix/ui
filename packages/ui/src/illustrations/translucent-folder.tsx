"use client";

import "./translucent-folder.css";
import { useId } from "react";

export type TranslucentFolderProps = {
  className?: string;

  label?: string;
};

const BACK =
  "M38 0H176Q196 0 204 14L218 30Q224 38 246 38H562Q600 38 600 76V462Q600 500 562 500H38Q0 500 0 462V38Q0 0 38 0Z";
const LINES = [78, 180, 140, 175, 126, 168, 110];

export function TranslucentFolder({
  className,
  label = "Blue folder holding three documents behind a frosted front pocket",
}: TranslucentFolderProps) {
  const id = "ui-fd" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

  return (
    <div
      className={[
        "ui-fd relative w-full [aspect-ratio:3_/_2] overflow-hidden [container-type:inline-size]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      role="img"
      aria-label={label}
    >
      <div className={"ui-fd-icon absolute left-[50%] top-[50%] w-[40%]"} aria-hidden="true">
        <svg
          className={"ui-fd-layer absolute inset-0 w-full h-full overflow-visible ui-fd-back"}
          viewBox="0 0 600 500"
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
          <path className="ui-fd-back-fill" d={BACK} fill="#5bb7ea" />
          <path d={BACK} fill="#000" filter={`url(#${id}-hl)`} />
        </svg>

        <svg
          className={"ui-fd-layer absolute inset-0 w-full h-full overflow-visible"}
          viewBox="0 0 600 500"
        >
          <defs>
            <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="0" y2="1">
              <stop className="ui-fd-paper-top" offset="0%" stopColor="#fff" />
              <stop className="ui-fd-paper-bottom" offset="100%" stopColor="#eaf2f8" />
            </linearGradient>
            <symbol id={`${id}-doc`} overflow="visible">
              <rect
                className="ui-fd-paper"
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
                  className="ui-fd-line"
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
          <use
            className={
              "ui-fd-doc [transform-box:fill-box] [transform-origin:center] [filter:drop-shadow(0_3px_4px_rgba(0,_30,_60,_0.18))] [transition:transform_0.55s_var(--ui-fd-ease)] ui-fd-doc--left"
            }
            href={`#${id}-doc`}
          />
          <use
            className={
              "ui-fd-doc [transform-box:fill-box] [transform-origin:center] [filter:drop-shadow(0_3px_4px_rgba(0,_30,_60,_0.18))] [transition:transform_0.55s_var(--ui-fd-ease)] ui-fd-doc--right"
            }
            href={`#${id}-doc`}
          />
          <use
            className={
              "ui-fd-doc [transform-box:fill-box] [transform-origin:center] [filter:drop-shadow(0_3px_4px_rgba(0,_30,_60,_0.18))] [transition:transform_0.55s_var(--ui-fd-ease)] ui-fd-doc--middle"
            }
            href={`#${id}-doc`}
          />
        </svg>

        <div className={"ui-fd-front absolute rounded-[6.333cqw]"} />
      </div>
    </div>
  );
}
