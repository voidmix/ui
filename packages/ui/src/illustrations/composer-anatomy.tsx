"use client";

import "./composer-anatomy.css";
import { useRef } from "react";
import { useInspectSelection } from "../internal/use-inspect-selection";
import { SlackLogo, GmailLogo, ClickUpLogo } from "../internal/chat-logos";
import { MicIcon, ArrowUpIcon, ChevronIcon } from "../internal/inline-icons";

export type ComposerAnatomyProps = {
  message?: string;

  above?: string | null;

  mode?: string;

  playing?: boolean;

  hold?: number;

  delay?: number;

  mirror?: boolean;

  flat?: boolean;
  className?: string;
};

const PlusIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M8 2.5c.28 0 .5.22.5.5v4.5H13a.5.5 0 0 1 0 1H8.5V13a.5.5 0 0 1-1 0V8.5H3a.5.5 0 0 1 0-1h4.5V3c0-.28.22-.5.5-.5Z" />
  </svg>
);

const HandIcon = () => (
  <svg viewBox="0 0 68.155 68.155" fill="none" aria-hidden="true">
    <path
      d="M52.5305 32.6557V24.8463C52.5305 22.1016 54.7555 19.8766 57.5001 19.8766C60.2448 19.8766 62.4698 22.1016 62.4698 24.8463V42.027C62.4698 53.3194 53.3154 62.4735 42.0233 62.4735H34.2388M22.7127 39.7552L15.94 31.8537C14.8314 30.5602 13.2129 29.8159 11.5094 29.8159H11.1235C8.11379 29.8159 5.67395 32.2558 5.67395 35.2655C5.67395 36.3412 5.99241 37.393 6.58919 38.2881L16.4118 53.0221C20.3482 58.9269 26.9753 62.4735 34.0719 62.4735"
      stroke="currentColor"
      strokeWidth="4.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M52.534 24.1378V16.3284C52.534 13.5837 50.3091 11.3588 47.5644 11.3588C44.8197 11.3588 42.5948 13.5837 42.5948 16.3284V29.8174"
      stroke="currentColor"
      strokeWidth="4.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M42.5958 29.8198V10.6513C42.5958 7.90661 40.3708 5.68163 37.6262 5.68163C34.8815 5.68163 32.6565 7.90661 32.6565 10.6513V28.4"
      stroke="currentColor"
      strokeWidth="4.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M32.6576 28.3975V16.3284C32.6576 13.5837 30.4326 11.3588 27.6879 11.3588C24.9433 11.3588 22.7183 13.5837 22.7183 16.3284V39.7567"
      stroke="currentColor"
      strokeWidth="4.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const FolderIcon = () => (
  <svg viewBox="0 0 67 67" fill="none" aria-hidden="true">
    <path
      d="M11.17 15.35v15.36h44.67v-6.98c0-3.86-3.13-6.98-6.98-6.98H33.5l-3.93-5.89a5.58 5.58 0 0 0-4.64-2.49h-6.78c-3.86 0-6.98 3.13-6.98 6.98Z"
      fill="#00A1FF"
    />
    <path
      d="M33.5 16.75l-3.93-5.89a5.58 5.58 0 0 0-4.64-2.49h-6.78c-3.86 0-6.98 3.13-6.98 6.98v15.36h44.67v-6.98c0-3.86-3.13-6.98-6.98-6.98H33.5Zm0 0h-9.77"
      stroke="#00A1FF"
      strokeWidth="4.19"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M6.59 42.38c-1.05-5.26-1.57-7.89-.08-9.67l.31-.34c1.66-1.66 4.59-1.66 10.45-1.66h32.46c5.86 0 8.79 0 10.45 1.66l.31.34c1.49 1.78.97 4.41-.08 9.67-1.51 7.56-2.26 11.34-5.1 13.66l-.6.46c-3.01 2.13-7.23 2.13-15.66 2.13h-11.1c-8.43 0-12.64 0-15.66-2.13l-.6-.46c-2.84-2.32-3.6-6.1-5.1-13.66Z"
      fill="#3CC7FF"
      stroke="#3CC7FF"
      strokeWidth="4.19"
    />
  </svg>
);

function Composer({
  message,
  mode,
  main,
  footRow,
}: {
  message: string;
  mode: string;
  main?: boolean;
  footRow?: boolean;
}) {
  return (
    <div
      className={"ui-icp__body relative w-[320px] rounded-[16px]"}
      data-card=""
      data-main={main ? "" : undefined}
    >
      <div className={"ui-icp__write relative rounded-[16px]"}>
        <div
          className={"ui-icp__field"}
          {...(main ? { "data-row": "Message", "data-order": 0 } : {})}
        >
          <span className={"ui-icp__message block h-10 overflow-hidden"}>{message}</span>
        </div>
        <div
          className={"ui-icp__tools flex items-center justify-between gap-2 mt-3.5"}
          {...(main ? { "data-row": "Toolbar", "data-order": 1 } : {})}
        >
          <span className={"ui-icp__group flex items-center gap-1"}>
            <span className={"ui-icp__icon grid place-items-center w-7 h-7"}>
              <PlusIcon />
            </span>
            <span
              className={"ui-icp__approval inline-flex items-center gap-1.5 h-7 whitespace-nowrap"}
            >
              <span className={"ui-icp__approval-icon w-4 h-4"}>
                <HandIcon />
              </span>
              {mode}
              <span className={"ui-icp__chevron w-3.5 h-3.5 ml-[-2px]"}>
                <ChevronIcon />
              </span>
            </span>
          </span>
          <span className={"ui-icp__group flex items-center gap-1"}>
            <span className={"ui-icp__icon grid place-items-center w-7 h-7"}>
              <MicIcon />
            </span>
            <span className={"ui-icp__send grid place-items-center w-7 h-7 ml-0.5 rounded-full"}>
              <ArrowUpIcon />
            </span>
          </span>
        </div>
      </div>
      <div
        className={"ui-icp__foot flex items-center justify-between gap-2 h-9"}
        {...(footRow ? { "data-row": "Footer", "data-order": 2 } : {})}
      >
        <span
          className={
            "ui-icp__row inline-flex items-center gap-[7px] h-[26px] [padding:0_8px_0_7px] text-[12px] leading-4 whitespace-nowrap"
          }
        >
          <span className={"ui-icp__folder w-4 h-4"}>
            <FolderIcon />
          </span>
          Work in a folder
        </span>
        <span
          className={
            "ui-icp__row inline-flex items-center gap-[7px] h-[26px] [padding:0_8px_0_7px] text-[12px] leading-4 whitespace-nowrap ui-icp__row--apps"
          }
        >
          Connect apps
          <span className={"ui-icp__logos flex items-center gap-1.5"}>
            <GmailLogo prefix="ui-icp" />
            <SlackLogo />
            <ClickUpLogo prefix="ui-icp" />
          </span>
        </span>
      </div>
    </div>
  );
}

export function ComposerAnatomy({
  message = "Ask the agents to ship the new pricing page",
  above = "Summarize the pricing research for the team",
  mode = "Auto",
  playing = true,
  hold = 1600,
  delay = 600,
  mirror = true,
  flat = false,
  className,
}: ComposerAnatomyProps) {
  const stage = useRef<HTMLDivElement>(null);
  const { row, style, shown, last } = useInspectSelection(stage, playing, hold, delay);

  return (
    <div className="inline-grid w-full min-w-0 overflow-clip [container-type:inline-size] [--illustration-width:394px]">
      <div
        className={[
          "ui-icp w-[max(100cqi,var(--illustration-width))] [zoom:min(1,calc(100cqi_/_var(--illustration-width)))]",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        data-mirror={mirror ? "" : undefined}
        data-flat={flat ? "" : undefined}
        aria-hidden="true"
      >
        <div ref={stage} className={"ui-icp__stage relative"}>
          <div className={"ui-icp__main relative"}>
            {above !== null && (
              <div className={"ui-icp__above absolute left-[-56px] right-[-24px]"}>
                <Composer message={above} mode={mode} footRow />
              </div>
            )}
            <Composer message={message} mode={mode} main footRow={above === null} />
          </div>
          {row && (
            <div className={"ui-icp__marks absolute z-2 pointer-events-none"} style={style}>
              <div
                className={"ui-icp__select absolute inset-0"}
                data-shown={shown ? "" : undefined}
                data-last={last ? "" : undefined}
                data-other={row.card.y !== 0 ? "" : undefined}
              >
                <span className={"ui-icp__frame absolute"}>
                  <span className="ui-icp__box" />
                  <span className="ui-icp__tag">
                    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
                      <rect x="1.5" y="2" width="9" height="3" rx="1" />
                      <rect x="1.5" y="7" width="6" height="3" rx="1" />
                    </svg>
                    {row.name}
                  </span>
                  <span className="ui-icp__handle ui-icp__handle--tl" />
                  <span className="ui-icp__handle ui-icp__handle--tr" />
                  <span className="ui-icp__handle ui-icp__handle--br" />
                  <span className="ui-icp__handle ui-icp__handle--bl" />
                  <span
                    className={
                      "ui-icp__badge absolute z-1 min-w-[13px] h-[13px] [padding:0_3px] box-border rounded-[3px] [color:#fff] text-[8.5px] font-medium leading-[13px] text-center ui-icp__badge--blue ui-icp__badge--pad-top"
                    }
                  >
                    10
                  </span>
                  <span
                    className={
                      "ui-icp__badge absolute z-1 min-w-[13px] h-[13px] [padding:0_3px] box-border rounded-[3px] [color:#fff] text-[8.5px] font-medium leading-[13px] text-center ui-icp__badge--blue ui-icp__badge--pad-side"
                    }
                  >
                    10
                  </span>
                </span>
                <span className={"ui-icp__guide absolute w-px"} />
                <span
                  className={
                    "ui-icp__badge absolute z-1 min-w-[13px] h-[13px] [padding:0_3px] box-border rounded-[3px] [color:#fff] text-[8.5px] font-medium leading-[13px] text-center ui-icp__badge--red ui-icp__badge--edge"
                  }
                >
                  0
                </span>
                <svg
                  className={"ui-icp__cursor absolute z-2 w-[18px] h-[18px]"}
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10m0-1.5a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v1.5m0 0a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1.2a6 6 0 0 1-4.6-2.2L4.6 16.4a1.6 1.6 0 0 1 2.4-2.1L9 16V11"
                    fill="#fff"
                    stroke="#111"
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                  />
                </svg>
                <span
                  className={
                    "ui-icp__size absolute z-1 h-3.5 rounded-[3px] text-[9px] leading-[14px] whitespace-nowrap"
                  }
                >
                  W Fill <b>{Math.round(row.width)}px</b>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
