"use client";

import "./team-invitation-scene.css";
import { useId } from "react";

export type TeamInvitationSceneAvatar = {
  src: string;

  name?: string;
};

export type TeamInvitationSceneProps = {
  avatars: [TeamInvitationSceneAvatar, TeamInvitationSceneAvatar, TeamInvitationSceneAvatar];
  className?: string;

  label?: string;
};

export function TeamInvitationScene({ avatars, className, label }: TeamInvitationSceneProps) {
  const id = "ui-ti" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [a, b, c] = avatars;
  const names = avatars.map((p, i) => p.name ?? `Teammate ${i + 1}`);

  return (
    <div
      className={[
        "ui-ti relative w-full [aspect-ratio:3_/_2] overflow-hidden [container-type:inline-size]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      role="img"
      aria-label={
        label ??
        `${names[0]} and ${names[1]} are connected; ${names[2]} is dragged into the empty slot and joins the team`
      }
    >
      <svg
        className={"ui-ti-lines absolute inset-0 w-full h-full overflow-visible"}
        viewBox="0 0 600 400"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${id}-line`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" className={"ui-ti-stop-a"} />
            <stop offset="100%" className={"ui-ti-stop-b"} />
          </linearGradient>
        </defs>
        <path
          className={"ui-ti-line fill-none [stroke-width:2.4] [stroke-linecap:round]"}
          d="M162 159C214 159 222 105 258 105"
          stroke={`url(#${id}-line)`}
        />
        <path
          className={
            "ui-ti-line fill-none [stroke-width:2.4] [stroke-linecap:round] ui-ti-line--dashed"
          }
          d="M162 159C214 165 214 245 248 245"
        />
        <path
          className={
            "ui-ti-line fill-none [stroke-width:2.4] [stroke-linecap:round] ui-ti-line--joined"
          }
          d="M162 159C214 165 214 245 248 245"
          pathLength={1}
          stroke={`url(#${id}-line)`}
        />
        <g className={"ui-ti-slot"}>
          <circle
            className={
              "ui-ti-line fill-none [stroke-width:2.4] [stroke-linecap:round] ui-ti-line--slot"
            }
            cx="290"
            cy="245"
            r="40"
          />
          <path className={"ui-ti-plus fill-none"} d="M290 234v22M279 245h22" />
        </g>
      </svg>

      <Node className="ui-ti-node--a" avatar={a} online />
      <Node className="ui-ti-node--b" avatar={b} online />

      <div className={"ui-ti-drag absolute"} aria-hidden="true">
        <Node className="ui-ti-node--c" avatar={c} online />
        <svg
          className={"ui-ti-cursor absolute overflow-visible"}
          viewBox="-2.186 -0.256 18.514 22.277"
          aria-hidden="true"
        >
          <path
            transform="rotate(21.37)"
            d="M13.92 4.07c1.69.66 3.03 1.18 3.94 1.68.46.25.87.53 1.16.86.31.35.51.79.48 1.29-.03.51-.27.92-.62 1.23-.33.3-.77.53-1.25.74-.96.4-2.36.78-4.12 1.26-.56.15-.98.27-1.26.37-.26.1-.38.18-.47.27-.09.09-.17.21-.27.47-.1.28-.22.7-.37 1.26-.48 1.76-.86 3.16-1.26 4.12-.2.49-.44.93-.74 1.25-.32.35-.72.6-1.23.62-.51.03-.94-.17-1.29-.48-.33-.29-.61-.7-.86-1.16-.5-.91-1.02-2.25-1.68-3.94L1.66 7.76C.96 5.99.41 4.59.16 3.51-.09 2.44-.12 1.39.63.63 1.39-.12 2.44-.09 3.51.16c1.08.25 2.48.8 4.25 1.5l6.16 2.41Z"
          />
        </svg>
      </div>
    </div>
  );
}

function Node({
  avatar,
  online,
  className,
}: {
  avatar: TeamInvitationSceneAvatar;
  online?: boolean;
  className: string;
}) {
  return (
    <div
      className={`ui-ti-node absolute [width:calc(84_*_var(--u))] [height:calc(84_*_var(--u))] [margin:calc(-42_*_var(--u))_0_0_calc(-42_*_var(--u))] [padding:calc(5_*_var(--u))] rounded-[50%] [background:var(--ui-ti-bubble)] [box-shadow:inset_0_0_0_calc(1_*_var(--u))_var(--ui-ti-bubble-ring),_var(--ui-ti-shadow)] ${className}`}
      aria-hidden="true"
    >
      <span className={"ui-ti-face block w-full h-full overflow-hidden rounded-[50%]"}>
        <img src={avatar.src} alt="" draggable={false} />
      </span>
      {online && <span className={"ui-ti-dot absolute"} />}
    </div>
  );
}
