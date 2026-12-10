"use client";

import "./conversation-layers.css";
import { useEffect, useRef, useState } from "react";

const W = 360;

export type ConversationLayersProps = {
  className?: string;

  label?: string;
};

export function ConversationLayers({
  className,
  label = "A chat with three unanswered messages marked as read",
}: ConversationLayersProps) {
  const root = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  const [play, setPlay] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setPlay(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / W);
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={root}
      className={["ui-gc", className].filter(Boolean).join(" ")}
      role="img"
      aria-label={label}
    >
      <div
        className={
          "ui-gc-stage absolute left-0 top-0 z-1 w-[360px] h-[240px] flex flex-col items-center gap-3.5"
        }
        aria-hidden="true"
        data-play={play || undefined}
        style={{ transform: `scale(${scale})`, visibility: scale > 0 ? "visible" : "hidden" }}
      >
        <div className={"ui-gc-content relative w-full h-full flex flex-col items-center gap-3.5"}>
          <span className={"ui-gc-status text-[11px] leading-[1.4]"}>No new messages</span>
          <div className={"ui-gc-bubbles w-full pr-3.5 flex flex-col items-end gap-[5px]"}>
            <div
              className={
                "ui-gc-bubble [max-width:min(68%,_26ch)] [width:fit-content] [padding:7px_12px] [background:var(--ui-gc-bubble)] [box-shadow:var(--ui-gc-bubble-shadow)] text-[12.5px] leading-[1.3] font-medium [color:var(--ui-gc-text)]"
              }
            >
              <span>Hi team!</span>
            </div>
            <div
              className={
                "ui-gc-bubble [max-width:min(68%,_26ch)] [width:fit-content] [padding:7px_12px] [background:var(--ui-gc-bubble)] [box-shadow:var(--ui-gc-bubble-shadow)] text-[12.5px] leading-[1.3] font-medium [color:var(--ui-gc-text)]"
              }
            >
              <span>Are you by any chance looking for a recruiter?</span>
            </div>
            <div
              className={
                "ui-gc-bubble [max-width:min(68%,_26ch)] [width:fit-content] [padding:7px_12px] [background:var(--ui-gc-bubble)] [box-shadow:var(--ui-gc-bubble-shadow)] text-[12.5px] leading-[1.3] font-medium [color:var(--ui-gc-text)] ui-gc-bubble-last relative isolate [padding:6px_11px] mb-1.5 bg-transparent [border-color:transparent] [box-shadow:none]"
              }
            >
              <span
                className={
                  "ui-gc-alert inline-block font-medium [background-image:linear-gradient(90deg,_var(--ui-gc-ink)_0%,_var(--ui-gc-ink)_38%,_#FF4D47_50%,_var(--ui-gc-ink)_62%,_var(--ui-gc-ink)_100%)] bg-no-repeat text-transparent"
                }
              >
                Hello?
              </span>
            </div>
            <span className={"ui-gc-read text-[10.5px] leading-[1.4] mt-0.5"}>Read</span>
          </div>
          <div
            className={
              "ui-gc-bubble [max-width:min(68%,_26ch)] [width:fit-content] [padding:7px_12px] [background:var(--ui-gc-bubble)] [box-shadow:var(--ui-gc-bubble-shadow)] text-[12.5px] leading-[1.3] font-medium [color:var(--ui-gc-text)] ui-gc-reply absolute left-16 bottom-[68px] [max-width:none] w-auto py-1.5 px-3 [background:#155EEF] [color:#FFFFFF] text-[15px] leading-[1.1] [box-shadow:0_4px_12px_rgba(21,_94,_239,_0.22),_0_1px_2px_rgba(21,_94,_239,_0.18)] opacity-0 [transform:translateY(14px)_scale(0.92)] [transform-origin:bottom_left] [transition:opacity_0.35s_ease,_transform_0.45s_cubic-bezier(0.34,_1.4,_0.64,_1)] pointer-events-none"
            }
          >
            <span>👎</span>
          </div>
        </div>
      </div>
    </div>
  );
}
