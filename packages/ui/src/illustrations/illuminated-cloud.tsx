"use client";

import "./illuminated-cloud.css";
import { useId } from "react";
import { PUFFS, CORE, EYES, CX, CY, about, useCloudMotion } from "../internal/use-cloud-motion";

export type IlluminatedCloudProps = {
  background?: boolean;

  color?: "blue" | "orange";

  followPointer?: boolean;
  className?: string;

  label?: string;
};

const Stop = ({ offset, color, opacity }: { offset: number; color: string; opacity?: number }) => (
  <stop
    offset={offset}
    style={{ stopColor: `var(--ui-glow-cloud-${color})`, stopOpacity: opacity }}
  />
);

export function IlluminatedCloud({
  background = true,
  color = "blue",
  followPointer = true,
  className,
  label = "A glowing cloud with eyes that floats, looks around and blinks",
}: IlluminatedCloudProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (name: string) => `gc${uid}-${name}`;

  const { root, floatRef, turnRef, eyesRef, leftEye, rightEye, shineRef, shadowRef } =
    useCloudMotion(followPointer);

  const puffs = PUFFS.map((p, i) => <circle key={i} {...p} />);
  const eye = (x: number, ref: typeof leftEye, side: string) => {
    const pill = { x, y: EYES.y, width: EYES.w, height: EYES.h, rx: EYES.w / 2 };
    return (
      <g ref={ref}>
        <rect {...pill} fill={`url(#${id("eye")})`} />
        <clipPath id={id(`clip-${side}`)}>
          <rect {...pill} />
        </clipPath>
        <rect
          {...pill}
          y={EYES.y + 2.5}
          className={"ui-glow-cloud__eye-shade"}
          fill="none"
          strokeWidth="5"
          filter={`url(#${id("edge")})`}
          clipPath={`url(#${id(`clip-${side}`)})`}
        />
      </g>
    );
  };

  return (
    <div
      ref={root}
      className={["ui-glow-cloud", className].filter(Boolean).join(" ")}
      data-bg={background || undefined}
      data-color={color}
      role="img"
      aria-label={label}
    >
      <svg viewBox="0 0 240 240" aria-hidden="true">
        <defs>
          <filter id={id("goo")} x="0" y="0" width="240" height="240" filterUnits="userSpaceOnUse">
            <feGaussianBlur stdDeviation="3.5" />
            <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 28 -12" />
          </filter>
          <filter id={id("soft")} x="0" y="0" width="240" height="240" filterUnits="userSpaceOnUse">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <filter id={id("halo")} x="0" y="0" width="240" height="240" filterUnits="userSpaceOnUse">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          <filter id={id("edge")} x="0" y="0" width="240" height="240" filterUnits="userSpaceOnUse">
            <feGaussianBlur stdDeviation="1.6" />
          </filter>
          <filter
            id={id("shade")}
            x="0"
            y="0"
            width="240"
            height="240"
            filterUnits="userSpaceOnUse"
          >
            <feGaussianBlur stdDeviation="5" />
          </filter>
          <g id={id("shape")} filter={`url(#${id("goo")})`}>
            {puffs}
            <rect {...CORE} />
          </g>
          <mask id={id("mask")} maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="240">
            <use href={`#${id("shape")}`} fill="#fff" />
          </mask>
          <linearGradient
            id={id("rim")}
            x1="0"
            y1="56"
            x2="0"
            y2="182"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset={0} color="rim" />
            <Stop offset={1} color="white" />
          </linearGradient>
          <radialGradient id={id("body")} cx="120" cy="108" r="78" gradientUnits="userSpaceOnUse">
            <Stop offset={0} color="body-1" />
            <Stop offset={0.6} color="body-2" />
            <Stop offset={1} color="body-3" />
          </radialGradient>
          <linearGradient id={id("eye")} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} color="white" />
            <Stop offset={1} color="eye" />
          </linearGradient>
        </defs>

        <ellipse
          ref={shadowRef}
          className={"ui-glow-cloud__shadow"}
          cx={CX}
          cy="210"
          rx="54"
          ry="7"
          filter={`url(#${id("shade")})`}
        />

        <g ref={floatRef}>
          <g ref={turnRef}>
            <use
              href={`#${id("shape")}`}
              className={"ui-glow-cloud__halo"}
              filter={`url(#${id("halo")})`}
            />
            <use
              href={`#${id("shape")}`}
              className={"ui-glow-cloud__edge"}
              filter={`url(#${id("edge")})`}
            />
            <g mask={`url(#${id("mask")})`}>
              <rect width="240" height="240" fill={`url(#${id("rim")})`} />
              <g
                filter={`url(#${id("soft")})`}
                fill={`url(#${id("body")})`}
                transform={`translate(0 2) ${about(CX, CY, "scale(0.9 0.87)")}`}
              >
                {puffs}
                <rect {...CORE} />
              </g>
              <ellipse
                ref={shineRef}
                cx="104"
                cy="80"
                rx="30"
                ry="12"
                fill="#fff"
                opacity="0.32"
                filter={`url(#${id("shade")})`}
              />
            </g>
            <g ref={eyesRef}>
              {eye(EYES.left, leftEye, "l")}
              {eye(EYES.right, rightEye, "r")}
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
}
