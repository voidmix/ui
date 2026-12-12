"use client";

import "./agent-card-anatomy.css";
import { useRef, type ReactNode } from "react";
import { useInspectSelection } from "../internal/use-inspect-selection";
import { ClaudeLogo } from "../internal/model-logos";
import { SlackLogo } from "../internal/chat-logos";
import { StripeLogo } from "../internal/integration-logos";

export type InspectAgent = {
  name: string;
  model?: string;

  avatar?: ReactNode;

  tools?: ReactNode[];
  task: string;
  status?: "running" | "done";

  cost?: string;

  time?: string;
};

export type AgentCardAnatomyProps = {
  agent?: InspectAgent;

  above?: InspectAgent | null;

  playing?: boolean;

  hold?: number;

  delay?: number;

  mirror?: boolean;

  flat?: boolean;
  className?: string;
};

const OpenAILogo = () => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    style={{ color: "var(--ui-iac-strong)" }}
  >
    <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
  </svg>
);

const NotionLogo = () => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    style={{ color: "var(--ui-iac-strong)" }}
  >
    <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" />
  </svg>
);

const GitHubLogo = () => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    style={{ color: "var(--ui-iac-strong)" }}
  >
    <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

const Spinner = () => (
  <svg
    className={"ui-iac__spin"}
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
    <path
      d="M12 3.5A8.5 8.5 0 0 1 20.5 12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2.5"
    />
  </svg>
);
const Check = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M5 14L8.5 17.5L19 6.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.4"
    />
  </svg>
);

const CODER: InspectAgent = {
  name: "Coder",
  model: "GPT-6 Sol",
  avatar: <OpenAILogo />,
  tools: [<GitHubLogo key="g" />, <StripeLogo key="s" />],
  task: "Build the page and wire up checkout",
  status: "running",
  cost: "$0.42",
  time: "48s",
};
const RESEARCHER: InspectAgent = {
  name: "Researcher",
  model: "Sonnet 5.5",
  avatar: <ClaudeLogo />,
  tools: [<NotionLogo key="n" />, <SlackLogo key="s" />],
  task: "Compare the pricing of five competitors",
  status: "done",
  cost: "$0.18",
  time: "55s",
};

function AgentCard({ agent: a, main }: { agent: InspectAgent; main?: boolean }) {
  const row = (name: string, order: number) =>
    main ? { "data-row": name, "data-order": order } : {};
  return (
    <div
      className={"ui-iac__card relative grid gap-1.5 w-[320px] rounded-[8px]"}
      data-card=""
      data-main={main ? "" : undefined}
    >
      <div className={"ui-iac__top flex items-center gap-2 min-w-0"} {...row("Header", 0)}>
        <span
          className={
            "ui-iac__avatar grid flex-none place-items-center w-[22px] h-[22px] rounded-[6px] text-[10px] font-medium"
          }
        >
          {a.avatar ?? a.name.slice(0, 2)}
        </span>
        <span className={"ui-iac__who grid flex-1 min-w-0"}>
          <span
            className={
              "ui-iac__name overflow-hidden font-medium leading-4 whitespace-nowrap text-ellipsis"
            }
          >
            {a.name}
          </span>
          {a.model && (
            <span
              className={
                "ui-iac__model overflow-hidden text-[11px] leading-[14px] whitespace-nowrap text-ellipsis"
              }
            >
              {a.model}
            </span>
          )}
        </span>
        <span
          className={
            "ui-iac__status inline-flex flex-none items-center gap-1 h-[18px] rounded-[4px] text-[11px] font-medium leading-4 whitespace-nowrap"
          }
          data-status={a.status ?? "running"}
        >
          {a.status === "done" ? <Check /> : <Spinner />}
          {a.status === "done" ? "Done" : "Running"}
        </span>
      </div>
      <p className={"ui-iac__task m-0 overflow-hidden text-[12px] leading-4"} {...row("Task", 1)}>
        {a.tools && a.tools.length > 0 && (
          <span className={"ui-iac__tools inline-flex mr-1.5"}>
            {a.tools.slice(0, 3).map((t, i) => (
              <span
                key={i}
                className={"ui-iac__tool grid place-items-center w-4 h-4 rounded-[4px]"}
              >
                {t}
              </span>
            ))}
          </span>
        )}
        {a.task}
      </p>
      <div className={"ui-iac__meta flex items-center min-h-5"} {...row("Meta", 2)}>
        <span className={"ui-iac__cost text-[11px] font-medium leading-4 tabular-nums"}>
          {a.cost}
          {a.time && <span className={"ui-iac__time font-normal"}> · {a.time}</span>}
        </span>
      </div>
    </div>
  );
}

export function AgentCardAnatomy({
  agent = CODER,
  above = RESEARCHER,
  playing = true,
  hold = 1600,
  delay = 600,
  mirror = false,
  flat = false,
  className,
}: AgentCardAnatomyProps) {
  const stage = useRef<HTMLDivElement>(null);
  const { row, style, shown, last } = useInspectSelection(stage, playing, hold, delay);

  return (
    <div className="inline-grid w-full min-w-0 overflow-clip [container-type:inline-size] [--illustration-width:394px]">
      <div
        className={["ui-iac w-[max(100cqi,var(--illustration-width))]", className]
          .filter(Boolean)
          .join(" ")}
        data-mirror={mirror ? "" : undefined}
        data-flat={flat ? "" : undefined}
        aria-hidden="true"
      >
        <div ref={stage} className={"ui-iac__stage relative"}>
          <div className={"ui-iac__main relative"}>
            {above && (
              <div className={"ui-iac__above absolute left-[-56px] right-[-24px]"}>
                <AgentCard agent={above} />
              </div>
            )}
            <AgentCard agent={agent} main />
          </div>
          {row && (
            <div className={"ui-iac__marks absolute z-2 pointer-events-none"} style={style}>
              <div
                className={"ui-iac__select absolute inset-0"}
                data-shown={shown ? "" : undefined}
                data-last={last ? "" : undefined}
                data-other={row.card.y !== 0 ? "" : undefined}
              >
                <span className={"ui-iac__frame absolute"}>
                  <span className="ui-iac__box" />
                  <span className="ui-iac__tag">
                    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
                      <rect x="1.5" y="2" width="9" height="3" rx="1" />
                      <rect x="1.5" y="7" width="6" height="3" rx="1" />
                    </svg>
                    {row.name}
                  </span>
                  <span className="ui-iac__handle ui-iac__handle--tl" />
                  <span className="ui-iac__handle ui-iac__handle--tr" />
                  <span className="ui-iac__handle ui-iac__handle--br" />
                  <span className="ui-iac__handle ui-iac__handle--bl" />
                  <span
                    className={
                      "ui-iac__badge absolute z-1 min-w-[13px] h-[13px] [padding:0_3px] box-border rounded-[3px] [color:#fff] text-[8.5px] font-medium leading-[13px] text-center ui-iac__badge--blue ui-iac__badge--pad-top"
                    }
                  >
                    10
                  </span>
                  <span
                    className={
                      "ui-iac__badge absolute z-1 min-w-[13px] h-[13px] [padding:0_3px] box-border rounded-[3px] [color:#fff] text-[8.5px] font-medium leading-[13px] text-center ui-iac__badge--blue ui-iac__badge--pad-side"
                    }
                  >
                    10
                  </span>
                </span>
                <span className={"ui-iac__guide absolute w-px"} />
                <span
                  className={
                    "ui-iac__badge absolute z-1 min-w-[13px] h-[13px] [padding:0_3px] box-border rounded-[3px] [color:#fff] text-[8.5px] font-medium leading-[13px] text-center ui-iac__badge--red ui-iac__badge--edge"
                  }
                >
                  0
                </span>
                <svg
                  className={"ui-iac__cursor absolute z-2 w-[18px] h-[18px]"}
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
                    "ui-iac__size absolute z-1 h-3.5 rounded-[3px] text-[9px] leading-[14px] whitespace-nowrap"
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
