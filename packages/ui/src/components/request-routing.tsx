"use client";

import { percentage as pct } from "../internal/values";
import { cva } from "class-variance-authority";
import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";
import { COLOR as GF_COLOR, LIGHT as GF_LIGHT, shapePath } from "../internal/gradient-path";

export type RouterStatus = "active" | "idle" | "waiting" | "paused" | "done" | "failed";

export type RouterAgent = {
  id: string;
  name: string;

  model?: string;
  status?: RouterStatus;

  activity?: string;

  load?: number;

  queue?: number;

  human?: boolean;

  color?: string;

  logo?: ReactNode;

  modelLogo?: ReactNode;
};

export type RequestStatus = "new" | "routing" | "routed" | "escalated" | "done";

export type RouterRequest = {
  id: string;
  title: string;

  from?: string;

  channel?: "email" | "chat" | "ticket" | "call" | "slack" | (string & {});

  icon?: ReactNode;

  preview?: string;
  status: RequestStatus;

  to?: string;

  confidence?: number;

  scores?: Record<string, number>;

  reason?: string;

  tags?: (string | { label: string; color?: string })[];
};

export type RequestRoutingProps = {
  router: RouterAgent;

  agents: RouterAgent[];

  requests: RouterRequest[];
  title?: string;

  max?: number;

  onReroute?: (request: RouterRequest, agentId: string) => void;
  onSelect?: (request: RouterRequest) => void;

  layout?: "lanes" | "columns";
  className?: string;
};

const STATUS: Record<RouterStatus, string> = {
  active: "Working",
  idle: "Idle",
  waiting: "Needs you",
  paused: "Paused",
  done: "Done",
  failed: "Failed",
};

const REQ: Record<RequestStatus, { label: string; icon: RouterStatus }> = {
  new: { label: "New", icon: "idle" },
  routing: { label: "Routing", icon: "active" },
  routed: { label: "Routed", icon: "done" },
  escalated: { label: "Needs you", icon: "waiting" },
  done: { label: "Done", icon: "done" },
};

const named = (a: RouterAgent) =>
  (typeof a.name === "string" && a.name.trim()) || (a.human ? "Person" : "Agent");

const has = (v?: number) => typeof v === "number" && Number.isFinite(v);

const FULL = [1, 1, 1, 1, 1, 1, 1, 1, 1];

const COLORS = [
  "var(--ui-violet)",
  "var(--ui-cyan)",
  "var(--success)",
  "var(--ui-pink)",
  "var(--ui-indigo)",
  "var(--ui-teal)",
];

const HOP = 520;

const statusPillVariants = cva(
  "inline-flex h-[18px] flex-none items-center gap-1 self-start rounded-[4px] ps-1 pe-1.5 text-[11px] font-medium leading-4 whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      tone: {
        new: "px-1.5 bg-[color-mix(in_srgb,var(--ui-pink)_12%,transparent)] dark:bg-[color-mix(in_srgb,var(--ui-pink)_18%,transparent)] text-[var(--ui-pink)]",
        active: "bg-info-soft text-info",
        waiting: "bg-warning-soft text-warning",
        done: "bg-success-soft text-success",
        failed: "bg-destructive-soft text-destructive",
        paused: "bg-foreground/[0.05] dark:bg-foreground/[0.08] text-muted-foreground",
        idle: "bg-foreground/[0.05] dark:bg-foreground/[0.08] text-muted-foreground",
      },
      compact: {
        true: "w-[18px] justify-center self-center p-0",
        false: "",
      },
    },
    defaultVariants: {
      tone: "idle",
      compact: false,
    },
  },
);

const LIVE_TEXT_CLASS =
  "bg-[linear-gradient(90deg,var(--muted-foreground)_0_35%,var(--foreground)_50%,var(--muted-foreground)_65%_100%)] bg-[position:100%_0] bg-[length:260%_100%] bg-clip-text text-transparent motion-safe:animate-[shimmer_2s_linear_infinite] motion-reduce:bg-none motion-reduce:text-muted-foreground";

const StatusIcon = ({ status }: { status: RouterStatus }) => {
  if (status === "active")
    return (
      <svg
        className="block flex-none motion-safe:[animation:spin_900ms_linear_infinite]"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="12"
          cy="12"
          r="8.5"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="2.5"
        />
        <path
          d="M12 3.5A8.5 8.5 0 0 1 20.5 12"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2.5"
        />
      </svg>
    );
  if (status === "done")
    return (
      <svg
        className="block flex-none"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M5 14L8.5 17.5L19 6.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.4"
        />
      </svg>
    );
  if (status === "failed")
    return (
      <svg
        className="block flex-none"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M13.9248 21H10.0752C5.44476 21 3.12955 21 2.27636 19.4939C1.42317 17.9879 2.60736 15.9914 4.97574 11.9985L6.90057 8.75333C9.17559 4.91778 10.3131 3 12 3C13.6869 3 14.8244 4.91777 17.0994 8.75332L19.0243 11.9985C21.3926 15.9914 22.5768 17.9879 21.7236 19.4939C20.8704 21 18.5552 21 13.9248 21Z"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
        <path
          d="M12 9V13"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.2"
        />
        <path
          d="M12 16.8V17"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.6"
        />
      </svg>
    );
  if (status === "paused")
    return (
      <svg
        className="block flex-none"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M9 6.5V17.5M15 6.5V17.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2.6"
        />
      </svg>
    );
  if (status === "waiting")
    return (
      <svg
        className="block flex-none"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M12 7.5V12L14.5 14.5"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );

  return (
    <svg
      className="block flex-none"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="8.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeDasharray="3.2 3.48"
        strokeLinecap="round"
        transform="rotate(-12 12 12)"
      />
    </svg>
  );
};

const InArrow = () => (
  <svg
    className="block size-[11px] flex-none text-muted-foreground [&:dir(rtl)]:-scale-x-100"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M5 5V10.5C5 12.433 6.567 14 8.5 14H19M19 14L15 10M19 14L15 18"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

const Close = () => (
  <svg
    className="block flex-none"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M18 6L6 18M6 6L18 18"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
  </svg>
);

const CHANNELS: Record<string, string[]> = {
  email: [
    "M2 6L8.91302 9.91697C11.4616 11.361 12.5384 11.361 15.087 9.91697L22 6",
    "M2.01577 13.4756C2.08114 16.5412 2.11383 18.0739 3.24496 19.2094C4.37608 20.3448 5.95033 20.3843 9.09883 20.4634C11.0393 20.5122 12.9607 20.5122 14.9012 20.4634C18.0497 20.3843 19.6239 20.3448 20.7551 19.2094C21.8862 18.0739 21.9189 16.5412 21.9842 13.4756C22.0053 12.4899 22.0053 11.5101 21.9842 10.5244C21.9189 7.45886 21.8862 5.92609 20.7551 4.79066C19.6239 3.65523 18.0497 3.61568 14.9012 3.53657C12.9607 3.48781 11.0393 3.48781 9.09882 3.53656C5.95033 3.61566 4.37608 3.65521 3.24495 4.79065C2.11382 5.92608 2.08114 7.45885 2.01576 10.5244C1.99474 11.5101 1.99475 12.4899 2.01577 13.4756Z",
  ],
  chat: [
    "M8.5 14.5H15.5M8.5 9.5H12",
    "M14.1706 20.8905C18.3536 20.6125 21.6856 17.2332 21.9598 12.9909C22.0134 12.1607 22.0134 11.3009 21.9598 10.4707C21.6856 6.22838 18.3536 2.84913 14.1706 2.57107C12.7435 2.47621 11.2536 2.47641 9.8294 2.57107C5.64639 2.84913 2.31441 6.22838 2.04024 10.4707C1.98659 11.3009 1.98659 12.1607 2.04024 12.9909C2.1401 14.536 2.82343 15.9666 3.62791 17.1746C4.09501 18.0203 3.78674 19.0758 3.30021 19.9978C2.94941 20.6626 2.77401 20.995 2.91484 21.2351C3.05568 21.4752 3.37026 21.4829 3.99943 21.4982C5.24367 21.5285 6.08268 21.1757 6.74868 20.6846C7.1264 20.4061 7.31527 20.2668 7.44544 20.2508C7.5756 20.2348 7.83177 20.3403 8.34401 20.5513C8.8044 20.7409 9.33896 20.8579 9.8294 20.8905C11.2536 20.9852 12.7435 20.9854 14.1706 20.8905Z",
  ],
  ticket: [
    "M2.46433 9.34375C2.21579 9.34375 1.98899 9.14229 2.00041 8.87895C2.06733 7.33687 2.25481 6.33298 2.78008 5.53884C3.08228 5.08196 3.45765 4.68459 3.88923 4.36468C5.05575 3.5 6.70139 3.5 9.99266 3.5H14.0074C17.2986 3.5 18.9443 3.5 20.1108 4.36468C20.5424 4.68459 20.9177 5.08196 21.2199 5.53884C21.7452 6.33289 21.9327 7.33665 21.9996 8.87843C22.011 9.14208 21.7839 9.34375 21.5351 9.34375C20.1493 9.34375 19.0259 10.533 19.0259 12C19.0259 13.467 20.1493 14.6562 21.5351 14.6562C21.7839 14.6562 22.011 14.8579 21.9996 15.1216C21.9327 16.6634 21.7452 17.6671 21.2199 18.4612C20.9177 18.918 20.5424 19.3154 20.1108 19.6353C18.9443 20.5 17.2986 20.5 14.0074 20.5H9.99266C6.70139 20.5 5.05575 20.5 3.88923 19.6353C3.45765 19.3154 3.08228 18.918 2.78008 18.4612C2.25481 17.667 2.06733 16.6631 2.00041 15.1211C1.98899 14.8577 2.21579 14.6562 2.46433 14.6562C3.85012 14.6562 4.97352 13.467 4.97352 12C4.97352 10.533 3.85012 9.34375 2.46433 9.34375Z",
    "M9 3.5L9 20.5",
  ],
  call: [
    "M9.1585 5.71217L8.75584 4.80619C8.49256 4.21382 8.36092 3.91762 8.16405 3.69095C7.91732 3.40688 7.59571 3.19788 7.23592 3.08779C6.94883 2.99994 6.6247 2.99994 5.97645 2.99994C5.02815 2.99994 4.554 2.99994 4.15597 3.18223C3.68711 3.39696 3.26368 3.86322 3.09497 4.35054C2.95175 4.76423 2.99278 5.18937 3.07482 6.03964C3.94815 15.0901 8.91006 20.052 17.9605 20.9254C18.8108 21.0074 19.236 21.0484 19.6496 20.9052C20.137 20.7365 20.6032 20.3131 20.818 19.8442C21.0002 19.4462 21.0002 18.972 21.0002 18.0237C21.0002 17.3755 21.0002 17.0514 20.9124 16.7643C20.8023 16.4045 20.5933 16.0829 20.3092 15.8361C20.0826 15.6393 19.7864 15.5076 19.194 15.2443L18.288 14.8417C17.6465 14.5566 17.3257 14.414 16.9998 14.383C16.6878 14.3533 16.3733 14.3971 16.0813 14.5108C15.7762 14.6296 15.5066 14.8543 14.9672 15.3038C14.4304 15.7511 14.162 15.9748 13.834 16.0946C13.5432 16.2009 13.1588 16.2402 12.8526 16.1951C12.5071 16.1442 12.2426 16.0028 11.7135 15.7201C10.0675 14.8404 9.15977 13.9327 8.28011 12.2867C7.99738 11.7576 7.85602 11.4931 7.80511 11.1476C7.75998 10.8414 7.79932 10.457 7.90554 10.1662C8.02536 9.83822 8.24905 9.5698 8.69643 9.03294C9.14586 8.49362 9.37058 8.22396 9.48939 7.91885C9.60309 7.62688 9.64686 7.31234 9.61719 7.00042C9.58618 6.67446 9.44362 6.3537 9.1585 5.71217Z",
  ],
  slack: [
    "M13 9.25V3.75C13 2.7835 13.7835 2 14.75 2C15.7165 2 16.5 2.7835 16.5 3.75V9.25C16.5 10.2165 15.7165 11 14.75 11C13.7835 11 13 10.2165 13 9.25Z",
    "M7.5 20.25V14.75C7.5 13.7835 8.2835 13 9.25 13C10.2165 13 11 13.7835 11 14.75V20.25C11 21.2165 10.2165 22 9.25 22C8.2835 22 7.5 21.2165 7.5 20.25Z",
    "M14.75 13L20.25 13C21.2165 13 22 13.7835 22 14.75C22 15.7165 21.2165 16.5 20.25 16.5L14.75 16.5C13.7835 16.5 13 15.7165 13 14.75C13 13.7835 13.7835 13 14.75 13Z",
    "M3.75 7.5L9.25 7.5C10.2165 7.5 11 8.2835 11 9.25C11 10.2165 10.2165 11 9.25 11L3.75 11C2.7835 11 2 10.2165 2 9.25C2 8.2835 2.7835 7.5 3.75 7.5Z",
  ],
};

const ChannelIcon = ({ channel }: { channel?: string }) => (
  <svg
    className="block flex-none"
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    {(CHANNELS[channel ?? ""] ?? CHANNELS.ticket).map((d) => (
      <path
        key={d}
        d={d}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
    ))}
  </svg>
);

function Mark({ agent, busy }: { agent: RouterAgent; busy?: boolean }) {
  if (agent.logo) return <>{agent.logo}</>;
  return (
    <span
      data-slot="agent-router-mark"
      className="grid size-4 grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]"
      data-busy={busy ? "" : undefined}
      data-person={agent.human ? "" : undefined}
    >
      {(agent.human ? FULL : pixelPattern(agent.id)).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px]",
            agent.human ? "bg-foreground" : "bg-[var(--ui-artrc-c)]",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
            busy && "motion-safe:[animation:blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
}

type Side = "top" | "bottom" | "left";
type Link = {
  id: string;
  d: string;
  dot: [number, number];
  rest: boolean;
  dim: boolean;
  fade?: [number, number];
  ghost?: "on" | "off";
};
type Pulse = { key: string; link: string; to: string; side: Side; req?: string };

const NODE_BASE_CLASS =
  "relative grid gap-1.5 rounded-md bg-card px-2.5 pt-2.5 pb-[9px] shadow-[0_0_0_0.5px_var(--border),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_0_rgb(0_0_0/0.4)] cursor-pointer outline-none transition-[box-shadow,opacity] duration-200 hover:shadow-[0_0_0_0.5px_var(--input),0_2px_6px_-2px_rgb(0_0_0/0.12)] data-[open]:shadow-[0_0_0_0.5px_var(--input),0_2px_6px_-2px_rgb(0_0_0/0.12)] data-[dim]:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[380ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none [&>*:not([data-slot='agent-router-floor'])]:relative [&>*:not([data-slot='agent-router-floor'])]:z-1 forced-colors:border forced-colors:border-[CanvasText]";

export function RequestRouting({
  router,
  agents,
  requests,
  title = "Router",
  max = 4,
  onReroute,
  onSelect,
  layout = "lanes",
  className,
}: RequestRoutingProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const every = (Array.isArray(requests) ? requests : []).filter(
    (r) => r && typeof r.id === "string" && r.id,
  );
  const team = (Array.isArray(agents) ? agents : [])
    .filter((a) => a && typeof a.id === "string" && a.id)
    .map((a) => ({ ...a, name: named(a) }));
  const colorOf = new Map<string, string>([[router.id, "var(--info)"]]);
  let n = 0;
  team.forEach((a) =>
    colorOf.set(a.id, a.color ?? (a.human ? "var(--chart-1)" : COLORS[n++ % COLORS.length])),
  );
  const nameOf = (id?: string) => team.find((a) => a.id === id)?.name;

  const crew = team.filter((a) => !a.human);
  const people = team.filter((a) => a.human);

  const [room, setRoom] = useState<{ w: number; card: number } | null>(null);
  const wide =
    !room ||
    (layout === "lanes"
      ? room.w >=
        Math.max(
          room.card + (people.length ? 240 : 0),
          Math.max(1, crew.length) * 168 + Math.max(0, crew.length - 1) * 12,
        )
      : room.w >= room.card * 3 + 80);
  const mode: "lanes" | "columns" | "narrow" = !wide ? "narrow" : layout;

  const list = mode === "lanes" ? every : every.slice(0, Math.max(1, max));

  const top = list.find((r) => r.status === "routing") ?? list.find((r) => r.status === "new");

  const [focusAgent, setFocusAgent] = useState<string | null>(null);
  const dimReq = (r: RouterRequest) => !!focusAgent && r.to !== focusAgent;
  const dimAgent = (a: RouterAgent) => !!focusAgent && a.id !== focusAgent;

  const nodes = useRef(new Map<string, HTMLElement>());
  const [links, setLinks] = useState<Link[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [tagAt, setTagAt] = useState<[number, number] | null>(null);
  const uid = `artrc${useId().replace(/[^\w-]/g, "")}`;
  const drawn = useRef("");
  const measure = () => {
    const box = boxRef.current;
    const hub = nodes.current.get(router.id);
    if (!box || !hub) return;
    const outer = box.getBoundingClientRect();
    const scale = box.offsetWidth ? outer.width / box.offsetWidth : 1;

    const at = (el: HTMLElement) => {
      let x = 0;
      let y = 0;
      let n: HTMLElement | null = el;
      while (n && n !== box) {
        x += n.offsetLeft;
        y += n.offsetTop;
        n = n.offsetParent as HTMLElement | null;
      }
      if (n === box) return { x, y, w: el.offsetWidth, h: el.offsetHeight };
      const r = el.getBoundingClientRect();
      return {
        x: (r.left - outer.left) / scale,
        y: (r.top - outer.top) / scale,
        w: r.width / scale,
        h: r.height / scale,
      };
    };
    const R = 8;
    const p = at(hub);
    const next: Link[] = [];
    if (mode === "lanes") {
      const slot = box.querySelector<HTMLElement>('[data-slot="agent-router-slot"]');
      if (slot) {
        const card = top ? nodes.current.get(`req:${top.id}`) : undefined;
        const q = at(card ?? slot);
        const x = Math.round(p.x + p.w / 2);
        const d = `M${x} ${q.y + q.h}V${p.y}`;
        next.push({
          id: "in:slot",
          d,
          dot: [x, q.y + q.h],
          rest: true,
          dim: false,
          ghost: !top ? "on" : "off",
        });
        if (top)
          next.push({
            id: `in:${top.id}`,
            d,
            dot: [x, q.y + q.h],
            rest: top.status !== "routing",
            dim: dimReq(top),
          });
      }

      const row = boxRef.current?.querySelector<HTMLElement>('[data-slot="agent-router-row"]');
      const rowRect = row ? at(row) : null;
      const rowTop = rowRect ? rowRect.y : null;
      for (const a of crew) {
        const ce = nodes.current.get(`agent:${a.id}`);
        if (!ce) continue;
        const q = at(ce);
        const x1 = p.x + p.w / 2;
        const y1 = p.y + p.h;
        const x2 = q.x + q.w / 2;
        const y2 = q.y;
        const mid = Math.round(y1 + ((rowTop ?? y2) - y1) / 2);
        const dx = x2 - x1;
        const sg = Math.sign(dx);
        const r = Math.max(0, Math.min(R, Math.abs(dx) / 2, (y2 - mid) / 2));
        const r1 = Math.max(0, Math.min(R, Math.abs(dx) / 2 - r, (mid - y1) / 2));
        const d =
          Math.abs(dx) < 12
            ? `M${x1} ${y1}V${y2}`
            : `M${x1} ${y1}V${mid - r1}Q${x1} ${mid} ${x1 + sg * r1} ${mid}H${x2 - sg * r}Q${x2} ${mid} ${x2} ${mid + r}V${y2}`;
        next.push({
          id: `out:${a.id}`,
          d,
          dot: [x1, y1],
          rest: (a.status ?? "idle") === "idle",
          dim: dimAgent(a),
        });
      }

      const x1 = Math.round(p.x + p.w);
      const y1 = Math.round(p.y + p.h / 2);
      const rightLimit = rowRect ? Math.round(rowRect.x + rowRect.w) : x1 + 240;
      const x2 = Math.max(x1 + 120, Math.min(box.clientWidth, rightLimit));
      for (const a of people)
        next.push({
          id: `out:${a.id}`,
          d: `M${x1} ${y1}H${x2}`,
          dot: [x1, y1],
          rest: !list.some((r) => r.to === a.id && r.status === "escalated"),
          dim: dimAgent(a),
          fade: [x1, x2],
        });
    }
    for (const r of mode === "lanes" ? [] : list) {
      const el = nodes.current.get(`req:${r.id}`);
      if (!el) continue;
      const q = at(el);
      const rest = r.status !== "routing" && r.status !== "new";
      if (mode === "columns") {
        const x1 = q.x + q.w;
        const y1 = q.y + q.h / 2;
        const x2 = p.x;
        const y2 = p.y + p.h / 2;
        const mid = Math.round(x1 + (x2 - x1) / 2);
        const dy = y2 - y1;
        const s = Math.sign(dy);
        const rr = Math.max(0, Math.min(R, Math.abs(dy) / 2, (mid - x1) / 2));
        const d =
          Math.abs(dy) < 2
            ? `M${x1} ${y1}H${x2}`
            : `M${x1} ${y1}H${mid - rr}Q${mid} ${y1} ${mid} ${y1 + s * rr}V${y2 - s * rr}Q${mid} ${y2} ${mid + rr} ${y2}H${x2}`;
        next.push({ id: `in:${r.id}`, d, dot: [x1, y1], rest, dim: dimReq(r) });
      } else {
        const x1 = q.x;
        const y1 = q.y + 21;
        const xs = p.x + 21;
        const y2 = p.y;
        const rr = Math.max(0, Math.min(R, (x1 - xs) / 2, (y2 - y1) / 2));
        const d = `M${x1} ${y1}H${xs + rr}Q${xs} ${y1} ${xs} ${y1 + rr}V${y2}`;
        next.push({ id: `in:${r.id}`, d, dot: [x1, y1], rest, dim: dimReq(r) });
      }
    }
    for (const a of mode === "lanes" ? [] : team) {
      const el = nodes.current.get(`agent:${a.id}`);
      if (!el) continue;
      const q = at(el);
      const rest = (a.status ?? "idle") === "idle";
      if (mode === "columns") {
        const x1 = p.x + p.w;
        const y1 = p.y + p.h / 2;
        const x2 = q.x;
        const y2 = q.y + q.h / 2;
        const mid = Math.round(x1 + (x2 - x1) / 2);
        const dy = y2 - y1;
        const s = Math.sign(dy);
        const rr = Math.max(0, Math.min(R, Math.abs(dy) / 2, (x2 - mid) / 2));
        const d =
          Math.abs(dy) < 2
            ? `M${x1} ${y1}H${x2}`
            : `M${x1} ${y1}H${mid - rr}Q${mid} ${y1} ${mid} ${y1 + s * rr}V${y2 - s * rr}Q${mid} ${y2} ${mid + rr} ${y2}H${x2}`;
        next.push({ id: `out:${a.id}`, d, dot: [x1, y1], rest, dim: dimAgent(a) });
      } else {
        const x1 = p.x + 21;
        const y1 = p.y + p.h;
        const x2 = q.x;
        const y2 = q.y + 21;
        const rr = Math.max(0, Math.min(R, (x2 - x1) / 2, (y2 - y1) / 2));
        const d = `M${x1} ${y1}V${y2 - rr}Q${x1} ${y2} ${x1 + rr} ${y2}H${x2}`;
        next.push({ id: `out:${a.id}`, d, dot: [x1, y1], rest, dim: dimAgent(a) });
      }
    }
    const ends = [...nodes.current.values()].map(at);
    const w = Math.ceil(Math.max(box.clientWidth, ...ends.map((e) => e.x + e.w)));
    const h = Math.ceil(Math.max(box.clientHeight, ...ends.map((e) => e.y + e.h)));
    const tag: [number, number] | null =
      mode === "lanes" && people.length
        ? [Math.round(p.x + p.w + 38), Math.round(p.y + p.h / 2)]
        : null;
    const key = JSON.stringify([next, w, h, tag]);
    if (key === drawn.current) return;
    drawn.current = key;
    setLinks(next);
    setSize({ w, h });
    setTagAt(tag);
  };
  const latest = useRef(measure);
  latest.current = measure;
  useLayoutEffect(() => latest.current());
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(() => {
      const cs = getComputedStyle(box);
      setRoom({
        w: box.offsetWidth,
        card: parseFloat(cs.getPropertyValue("--ui-artrc-card-w")) || 224,
      });
      latest.current();
    });
    ro.observe(box);
    document.fonts?.ready.then(() => latest.current());
    return () => ro.disconnect();
  }, []);

  const seen = useRef<Map<string, string> | null>(null);
  const [pulses, setPulses] = useState<Pulse[]>([]);
  const [rang, setRang] = useState<Record<string, { n: number; side: Side }>>({});

  const [landing, setLanding] = useState<string[]>([]);
  const [said, setSaid] = useState("");
  useEffect(() => {
    const now = new Map(list.map((r) => [r.id, `${r.status}:${r.to ?? ""}`]));
    const before = seen.current;
    seen.current = now;
    if (!before) return;
    const add: Pulse[] = [];
    for (const r of list) {
      const was = before.get(r.id);
      const is = now.get(r.id);
      if (was === is) continue;
      const [wasStatus, wasTo] = (was ?? "new:").split(":");
      if (r.status === "routing" && wasStatus !== "routing")
        add.push({
          key: `${r.id}:in:${is}`,
          link: `in:${r.id}`,
          to: router.id,
          side: mode === "columns" ? "left" : "top",
        });
      if (
        (r.status === "routed" || r.status === "escalated") &&
        r.to &&
        (wasTo !== r.to || (wasStatus !== "routed" && wasStatus !== "escalated"))
      ) {
        if (!nameOf(r.to)) continue;
        add.push({
          key: `${r.id}:out:${is}`,
          link: `out:${r.to}`,
          to: `agent:${r.to}`,
          side: mode === "lanes" ? "top" : "left",
          req: r.id,
        });
        setSaid(
          `${r.title} → ${nameOf(r.to)}${has(r.confidence) ? ` (${pct(r.confidence)}%)` : ""}`,
        );
      }
    }
    if (!add.length) return;
    if (reduced())
      setRang((x) =>
        Object.fromEntries([
          ...Object.entries(x),
          ...add.map((p) => [p.to, { n: (x[p.to]?.n ?? 0) + 1, side: p.side }]),
        ]),
      );
    else {
      setPulses((x) => [...x, ...add]);
      const going = add.flatMap((p) => (p.req ? [p.req] : []));
      if (going.length && mode === "lanes") setLanding((x) => [...x, ...going]);
    }
  });
  const arrived = (p: Pulse) => {
    setRang((x) => ({ ...x, [p.to]: { n: (x[p.to]?.n ?? 0) + 1, side: p.side } }));
    if (p.req) setLanding((x) => x.filter((id) => id !== p.req));
  };
  const finished = (p: Pulse) => setPulses((x) => x.filter((y) => y.key !== p.key));

  const [openId, setOpenId] = useState<string | null>(null);
  const open = openId ? list.find((r) => r.id === openId) : undefined;
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelAt, setPanelAt] = useState<{
    x: number;
    y: number;
    w: number;
    side: "right" | "left" | "down" | "up";
  } | null>(null);
  const close = () => {
    const id = openId;
    setOpenId(null);
    if (id) nodes.current.get(`req:${id}`)?.focus();
  };

  const place = () => {
    const el = openId ? nodes.current.get(`req:${openId}`) : undefined;
    const panel = panelRef.current;
    if (!el || !panel) return;
    if (!panel.matches(":popover-open")) panel.showPopover?.();
    const r = el.getBoundingClientRect();
    const h = panel.offsetHeight;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const w = 248;
    const gap = 8;
    const fitY = (y: number) => Math.round(Math.min(Math.max(8, y), Math.max(8, H - h - 8)));
    let next: { x: number; y: number; w: number; side: "right" | "left" | "down" | "up" };
    if (r.right + gap + w <= W - 8)
      next = {
        x: Math.round(r.right + gap),
        y: fitY(r.top + r.height / 2 - h / 2),
        w,
        side: "right",
      };
    else if (r.left - gap - w >= 8)
      next = {
        x: Math.round(r.left - gap - w),
        y: fitY(r.top + r.height / 2 - h / 2),
        w,
        side: "left",
      };
    else {
      const ww = Math.max(r.width, w);
      const up = r.bottom + 6 + h > H - 8 && r.top - 6 - h >= 8;
      next = {
        x: Math.round(Math.min(Math.max(8, r.left), W - ww - 8)),
        y: Math.round(up ? r.top - 6 - h : r.bottom + 6),
        w: Math.round(ww),
        side: up ? "up" : "down",
      };
    }
    setPanelAt((p) =>
      p && p.x === next.x && p.y === next.y && p.w === next.w && p.side === next.side ? p : next,
    );
  };
  const placeRef = useRef(place);
  placeRef.current = place;
  useLayoutEffect(() => placeRef.current());
  useEffect(() => {
    if (openId && !open) setOpenId(null);
  });
  useEffect(() => {
    if (!openId) return setPanelAt(null);
    const on = () => placeRef.current();
    window.addEventListener("scroll", on, true);
    window.addEventListener("resize", on);
    const away = (e: PointerEvent) => {
      const t = getEventTarget(e) as Node;
      if (panelRef.current?.contains(t) || nodes.current.get(`req:${openId}`)?.contains(t)) return;
      setOpenId(null);
    };
    document.addEventListener("pointerdown", away);
    return () => {
      window.removeEventListener("scroll", on, true);
      window.removeEventListener("resize", on);
      document.removeEventListener("pointerdown", away);
    };
  }, [openId]);

  const inbox = (a: RouterAgent) =>
    list.filter(
      (r) =>
        r.to === a.id && r.status !== "new" && r.status !== "routing" && !landing.includes(r.id),
    );
  const order =
    mode === "lanes"
      ? [
          ...(top ? [`req:${top.id}`] : []),
          router.id,
          ...crew.flatMap((a) => [`agent:${a.id}`, ...inbox(a).map((r) => `req:${r.id}`)]),
        ]
      : [...list.map((r) => `req:${r.id}`), router.id, ...team.map((a) => `agent:${a.id}`)];
  const [focusKey, setFocusKey] = useState(order[0]);
  const current = order.includes(focusKey) ? focusKey : order[0];
  const act = (key: string) => {
    if (key.startsWith("req:")) {
      const r = list.find((x) => `req:${x.id}` === key);
      if (!r) return;
      onSelect?.(r);
      setOpenId((o) => (o === r.id ? null : r.id));
    } else if (key.startsWith("agent:")) {
      const id = key.slice(6);
      setFocusAgent((f) => (f === id ? null : id));
    }
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>, key: string) => {
    if (e.target !== e.currentTarget) return;
    const i = order.indexOf(key);
    const go = (j: number) => {
      const next = order[(j + order.length) % order.length];
      setFocusKey(next);
      nodes.current.get(next)?.focus();
    };
    if (e.key === "ArrowRight" || e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(order.length - 1);
    else if (e.key === "Enter" || e.key === " ") act(key);
    else if (e.key === "Escape" && (openId || focusAgent)) {
      if (openId) close();
      else setFocusAgent(null);
    } else return;
    e.preventDefault();
  };
  const nodeProps = (key: string, label: string) => ({
    role: "button",
    ref: (el: HTMLDivElement | null) => {
      if (el) nodes.current.set(key, el);
      else nodes.current.delete(key);
    },
    tabIndex: key === current ? 0 : -1,
    "aria-description": label,
    onFocus: (e: React.FocusEvent<HTMLDivElement>) =>
      e.target === e.currentTarget && setFocusKey(key),
    onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => onKey(e, key),
  });

  const routing = list.find((r) => r.status === "routing");
  const decided = list.find((r) => r.status === "routed" || r.status === "escalated");
  const hubConfidence = routing ? routing.confidence : decided?.confidence;
  const hubStatus: RouterStatus = router.status ?? (routing ? "active" : "idle");

  const requestCard = (r: RouterRequest) => {
    const st = REQ[r.status] ?? REQ.new;
    const target = r.to ? team.find((a) => a.id === r.to) : undefined;
    const key = `req:${r.id}`;
    const isRest = r.status === "routed" || r.status === "done";
    return (
      <div
        key={r.id}
        data-slot="agent-router-node"
        className={NODE_BASE_CLASS}
        data-kind="request"
        data-status={st.icon}
        data-rest={isRest ? "" : undefined}
        data-dim={dimReq(r) ? "" : undefined}
        data-open={openId === r.id ? "" : undefined}
        aria-expanded={openId === r.id}
        aria-haspopup="dialog"
        style={{ "--ui-artrc-c": target ? colorOf.get(target.id) : "var(--info)" } as CSSProperties}
        {...nodeProps(
          key,
          `${r.title}${r.from ? `, from ${r.from}` : ""}: ${st.label}${target ? `, to ${target.name}` : ""}${has(r.confidence) ? `, ${pct(r.confidence)}% sure` : ""}`,
        )}
        onClick={() => act(key)}
      >
        {rang[key] ? <Floor key={rang[key].n} side={rang[key].side} /> : null}
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="grid size-[22px] flex-none place-items-center rounded-sm bg-card text-muted-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_1px_rgb(0_0_0/0.04)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_1px_rgb(0_0_0/0.35)] [&>svg]:size-[13px]"
            aria-hidden="true"
          >
            {r.icon ?? <ChannelIcon channel={r.channel} />}
          </span>
          <span className="grid min-w-0 flex-1">
            <span
              className={cn(
                "overflow-hidden font-medium leading-4 whitespace-nowrap text-ellipsis",
                isRest ? "text-muted-foreground" : "text-foreground",
              )}
              dir="auto"
              title={r.title}
            >
              {r.title || "Untitled"}
            </span>
            {r.from ? (
              <span
                className="flex min-w-0 items-center gap-1 overflow-hidden text-[11px] leading-[14px] whitespace-nowrap text-ellipsis text-muted-foreground"
                dir="auto"
                title={r.from}
              >
                {r.from}
              </span>
            ) : null}
          </span>
          {isRest ? null : (
            <span
              className={statusPillVariants({ tone: r.status === "new" ? "new" : st.icon })}
              data-status={r.status === "new" ? "new" : st.icon}
            >
              {r.status === "new" ? null : <StatusIcon status={st.icon} />}
              {st.label}
            </span>
          )}
        </div>
        <p
          className={cn(
            "m-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis",
            st.icon === "waiting"
              ? "text-warning"
              : st.icon === "failed"
                ? "text-destructive"
                : "text-muted-foreground",
            r.status === "routing" && LIVE_TEXT_CLASS,
          )}
          dir="auto"
          data-live={r.status === "routing" ? "" : undefined}
          title={r.preview}
        >
          {r.preview ?? " "}
        </p>
        <div className="flex h-[18px] min-w-0 items-center gap-2 pt-0.5">
          {target ? (
            <span
              className="flex min-w-0 flex-1 items-center gap-1 text-[11px] leading-[14px] text-muted-foreground"
              title={`${target.name}${has(r.confidence) ? ` · ${pct(r.confidence)}%` : ""}`}
            >
              <InArrow />
              <b
                className="min-w-0 max-w-[60%] flex-none overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground/80"
                dir="auto"
              >
                {target.name}
              </b>
              {has(r.confidence) ? (
                <span className="overflow-hidden whitespace-nowrap text-ellipsis">
                  {pct(r.confidence)}% sure
                </span>
              ) : null}
            </span>
          ) : (
            <span className="flex min-w-0 flex-1 items-center gap-1 text-[11px] leading-[14px] text-muted-foreground">
              <span className="overflow-hidden whitespace-nowrap text-ellipsis">
                {r.status === "routing" ? "Matching an agent…" : "In the queue"}
              </span>
            </span>
          )}
        </div>
      </div>
    );
  };

  const agentCard = (agent: RouterAgent, hub = false, compact = false) => {
    const a = { ...agent, name: named(agent) };
    const status = hub ? hubStatus : (a.status ?? "idle");
    const key = hub ? router.id : `agent:${a.id}`;
    const meter = hub ? hubConfidence : a.load;
    const last = hub ? (routing ?? decided) : list.find((r) => r.to === a.id);
    const num = hub
      ? has(meter)
        ? `${pct(meter)}% sure`
        : "—"
      : has(a.queue)
        ? `${Math.max(0, Math.round(a.queue as number))} in queue`
        : has(meter)
          ? `${pct(meter)}%`
          : "";
    return (
      <div
        key={key}
        data-slot="agent-router-node"
        className={cn(NODE_BASE_CLASS, compact && "flex min-w-0 flex-col [&>:last-child]:mt-auto")}
        data-kind={hub ? "router" : "agent"}
        data-status={status}
        data-rest={status === "idle" ? "" : undefined}
        data-dim={!hub && dimAgent(a) ? "" : undefined}
        data-picked={!hub && focusAgent === a.id ? "" : undefined}
        aria-pressed={hub ? undefined : focusAgent === a.id}
        style={{ "--ui-artrc-c": colorOf.get(a.id) } as CSSProperties}
        {...nodeProps(
          key,
          `${a.name}${a.model ? `, ${a.model}` : ""}: ${hub && status === "active" ? "Routing" : STATUS[status]}${a.activity ? `, ${a.activity}` : ""}`,
        )}
        onClick={() => act(key)}
      >
        {rang[key] ? <Floor key={rang[key].n} side={rang[key].side} /> : null}
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="grid size-[22px] flex-none place-items-center rounded-sm bg-card text-muted-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_1px_rgb(0_0_0/0.04)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_1px_rgb(0_0_0/0.35)] [&>svg]:size-[13px]"
            aria-hidden="true"
          >
            <Mark agent={a} busy={status === "active"} />
          </span>
          <span className="grid min-w-0 flex-1">
            <span
              className="overflow-hidden font-medium leading-4 whitespace-nowrap text-ellipsis text-foreground"
              dir="auto"
              title={a.name}
            >
              {a.name}
            </span>
            {a.model ? (
              <span
                className="flex min-w-0 items-center gap-1 text-[11px] leading-[14px] text-muted-foreground"
                title={a.model}
              >
                {a.modelLogo ? (
                  <span
                    className="grid size-2.5 flex-none place-items-center [&>svg]:size-2.5 [&>img]:size-2.5"
                    aria-hidden="true"
                  >
                    {a.modelLogo}
                  </span>
                ) : null}
                <span
                  className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                  dir="auto"
                >
                  {a.model}
                </span>
              </span>
            ) : null}
          </span>
          <span
            className={statusPillVariants({ tone: status, compact })}
            data-status={status}
            data-icon={compact ? "" : undefined}
            title={compact ? STATUS[status] : undefined}
          >
            <StatusIcon status={status} />
            {compact ? null : hub && status === "active" ? "Routing" : STATUS[status]}
          </span>
        </div>
        <p
          className={cn(
            "m-0 overflow-hidden text-[12px] leading-4 whitespace-nowrap text-ellipsis",
            status === "waiting"
              ? "text-warning"
              : status === "failed"
                ? "text-destructive"
                : "text-muted-foreground",
            status === "active" && LIVE_TEXT_CLASS,
          )}
          dir="auto"
          data-live={status === "active" ? "" : undefined}
          title={a.activity}
        >
          {a.activity ?? " "}
        </p>
        <div className="grid h-3.5 grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <span
            className="h-[3px] overflow-hidden rounded-[2px] bg-foreground/[0.06] dark:bg-foreground/[0.08]"
            aria-hidden="true"
          >
            <i
              className="block h-full rounded-[inherit] bg-[var(--ui-artrc-c)] transition-[width,background-color] duration-700 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
              style={{ width: `${has(meter) ? pct(meter) : 0}%` }}
            />
          </span>
          <span className="text-[11px] leading-[14px] tabular-nums text-muted-foreground">
            {num}
          </span>
        </div>
        <div className="flex h-[18px] min-w-0 items-center gap-2 pt-0.5">
          <span
            className="flex min-w-0 flex-1 items-center gap-1 text-[11px] leading-[14px] text-muted-foreground"
            title={last?.title}
          >
            <InArrow />
            <span className="overflow-hidden whitespace-nowrap text-ellipsis" dir="auto">
              {last ? last.title : hub ? "Waiting for requests" : "Nothing yet"}
            </span>
          </span>
        </div>
      </div>
    );
  };

  const mail = (r: RouterRequest) => {
    const key = `req:${r.id}`;
    const tags = (Array.isArray(r.tags) ? r.tags : [])
      .map((t) => (typeof t === "string" ? { label: t } : t))
      .filter((t) => t && typeof t.label === "string" && t.label.trim())
      .slice(0, 3);
    const target = r.to ? team.find((a) => a.id === r.to) : undefined;
    return (
      <div
        data-slot="agent-router-mail"
        className="grid cursor-pointer gap-[3px] rounded-lg bg-card px-2.5 py-2 shadow-[0_0_0_0.5px_var(--border),0_1px_2px_rgb(0_0_0/0.04)] dark:shadow-[0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.35)] outline-none transition-[box-shadow,opacity] duration-200 hover:shadow-[0_0_0_0.5px_var(--input),0_4px_14px_-6px_rgb(0_0_0/0.12)] data-[open]:shadow-[0_0_0_0.5px_var(--input),0_4px_14px_-6px_rgb(0_0_0/0.12)] data-[dim]:opacity-40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
        data-status={r.status}
        data-dim={dimReq(r) ? "" : undefined}
        data-open={openId === r.id ? "" : undefined}
        aria-expanded={openId === r.id}
        aria-haspopup="dialog"
        {...nodeProps(
          key,
          `${r.title || "Untitled"}${r.from ? `, from ${r.from}` : ""}${target ? `, in ${target.name}'s inbox` : ""}${r.status === "escalated" ? ", needs you" : has(r.confidence) ? `, ${pct(r.confidence)}% sure` : ""}`,
        )}
        onClick={() => act(key)}
      >
        <span
          className="min-w-0 overflow-hidden text-[12px] font-[450] leading-4 whitespace-nowrap text-ellipsis text-foreground"
          dir="auto"
          title={r.title}
        >
          {r.title || "Untitled"}
        </span>
        <span className="flex min-w-0 items-center gap-[5px] text-[11px] leading-[15px] text-muted-foreground">
          <span
            className="grid w-3 flex-none place-items-center text-muted-foreground [&>svg]:size-3"
            aria-hidden="true"
          >
            {r.icon ?? <ChannelIcon channel={r.channel} />}
          </span>
          <span
            className="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-ellipsis"
            dir="auto"
            title={r.from}
          >
            {r.from ?? " "}
          </span>
          {r.status === "escalated" ? (
            <b className="ms-auto flex-none font-medium tabular-nums text-warning" data-warn="">
              Needs you
            </b>
          ) : has(r.confidence) ? (
            <b className="ms-auto flex-none font-medium tabular-nums text-foreground/80">
              {pct(r.confidence)}%
            </b>
          ) : null}
        </span>
        {tags.length ? (
          <span className="mt-[3px] flex min-w-0 gap-1 overflow-hidden">
            {tags.map((t, i) => (
              <span
                key={i}
                className={cn(
                  "h-[18px] min-w-0 shrink overflow-hidden rounded-sm px-1.5 text-[10.5px] font-medium leading-[18px] whitespace-nowrap text-ellipsis",
                  t.color
                    ? "bg-[color-mix(in_srgb,var(--ui-artrc-t)_12%,transparent)] text-[var(--ui-artrc-t)]"
                    : "bg-foreground/[0.05] dark:bg-foreground/[0.08] text-muted-foreground",
                )}
                data-color={t.color ? "" : undefined}
                style={t.color ? ({ "--ui-artrc-t": t.color } as CSSProperties) : undefined}
                dir="auto"
                title={t.label}
              >
                {t.label}
              </span>
            ))}
          </span>
        ) : null}
      </div>
    );
  };

  const busy = list.filter((r) => r.status === "routing").length;
  const needs = list.filter((r) => r.status === "escalated").length;

  const waited = useRef(0);
  if (needs > 0) waited.current = needs;
  const routed = list.filter((r) => r.status === "routed" || r.status === "done").length;
  const dots = new Map<
    string,
    { at: [number, number]; rest: boolean; dim: boolean; ghost: boolean }
  >();
  for (const l of links) {
    const k = l.dot.join(",");
    const d = dots.get(k);
    const ghost = l.ghost === "on" || (!!l.ghost && !!d?.ghost);
    if (l.ghost === "off") {
      if (!d) dots.set(k, { at: l.dot, rest: true, dim: true, ghost: false });
      continue;
    }
    dots.set(k, {
      at: l.dot,
      rest: d ? d.rest && l.rest : l.rest,
      dim: d ? d.dim && l.dim : l.dim,
      ghost,
    });
  }
  const byLink = new Map(links.map((l) => [l.id, l]));

  return (
    <section
      data-slot="agent-router"
      className={cn(
        "relative box-border w-full font-sans text-[13px] leading-5 text-left text-muted-foreground antialiased",
        className,
      )}
      data-wide={wide ? "" : undefined}
      data-focus={focusAgent ? "" : undefined}
      aria-label={title || "Router"}
    >
      <header
        data-slot="agent-router-bar"
        className="mb-4 flex min-w-0 flex-wrap items-center gap-2"
      >
        <span
          className="min-w-[min(160px,100%)] flex-1 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground"
          dir="auto"
          title={title}
        >
          {title}
        </span>
        <span className="ms-auto flex flex-wrap justify-end gap-x-2.5 gap-y-1 text-[12px] leading-4 tabular-nums text-muted-foreground">
          {busy > 0 && <span className="text-info">{busy} routing</span>}
          {needs > 0 && <span className="text-warning">{needs} needs you</span>}
          <span>{routed} routed</span>
        </span>
      </header>

      <div
        ref={boxRef}
        data-slot="agent-router-map"
        className={cn(
          "relative grid",
          mode === "lanes" && "grid-cols-[minmax(0,1fr)] items-start justify-items-center gap-y-10",
          mode === "columns" &&
            "grid-cols-[var(--ui-artrc-card-w,224px)_minmax(40px,1fr)_var(--ui-artrc-card-w,224px)_minmax(40px,1fr)_var(--ui-artrc-card-w,224px)] items-center",
          mode === "narrow" && "grid-cols-[minmax(0,1fr)] items-stretch gap-4",
        )}
        data-layout={mode}
        role="group"
        aria-label={title || "Router"}
      >
        <svg
          className="pointer-events-none absolute top-0 left-0 block overflow-visible"
          width={size.w}
          height={size.h}
          aria-hidden="true"
        >
          <defs>
            {links.map((l) => {
              if (!l.fade) return null;
              const safe = l.id.replace(/[^\w-]/g, "_");
              return (
                <Fragment key={`m:${l.id}`}>
                  <linearGradient
                    id={`${uid}-g-${safe}`}
                    gradientUnits="userSpaceOnUse"
                    x1={l.fade[0]}
                    x2={l.fade[1]}
                    y1={l.dot[1]}
                    y2={l.dot[1]}
                  >
                    <stop offset="0.2" stopColor="#fff" stopOpacity="1" />
                    <stop offset="1" stopColor="#fff" stopOpacity="0" />
                  </linearGradient>
                  <mask
                    id={`${uid}-${safe}`}
                    maskUnits="userSpaceOnUse"
                    x={l.fade[0] - 4}
                    y={l.dot[1] - 8}
                    width={l.fade[1] - l.fade[0] + 8}
                    height="16"
                  >
                    <rect
                      x={l.fade[0] - 4}
                      y={l.dot[1] - 8}
                      width={l.fade[1] - l.fade[0] + 8}
                      height="16"
                      fill={`url(#${uid}-g-${safe})`}
                    />
                  </mask>
                </Fragment>
              );
            })}
          </defs>
          {links.map((l) =>
            l.ghost ? (
              <path
                key={l.id}
                d={l.d}
                className="fill-none stroke-foreground/20 [stroke-width:1.5] [stroke-dasharray:3_3] opacity-0 transition-opacity duration-400 delay-200 data-[on]:opacity-100 data-[on]:delay-0 motion-reduce:transition-none"
                data-on={l.ghost === "on" ? "" : undefined}
              />
            ) : (
              <path
                key={l.id}
                d={l.d}
                pathLength={1}
                className="fill-none [stroke:color-mix(in_srgb,var(--info)_50%,var(--card))] [stroke-width:1.5] [stroke-linecap:round] [stroke-dasharray:1_1] transition-opacity duration-300 data-[rest]:opacity-55 data-[dim]:opacity-20 motion-safe:animate-[stroke-draw_520ms_cubic-bezier(0.32,0.72,0.24,1)_120ms_both] motion-reduce:transition-none"
                data-rest={l.rest ? "" : undefined}
                data-dim={l.dim ? "" : undefined}
                mask={l.fade ? `url(#${uid}-${l.id.replace(/[^\w-]/g, "_")})` : undefined}
              />
            ),
          )}
          {pulses.map((p) => {
            const l = byLink.get(p.link);
            return (
              <g
                key={p.key}
                mask={l?.fade ? `url(#${uid}-${l.id.replace(/[^\w-]/g, "_")})` : undefined}
              >
                <Light
                  hops={[{ d: l?.d, back: false }]}
                  onArrive={() => arrived(p)}
                  onDone={() => finished(p)}
                />
              </g>
            );
          })}
        </svg>
        <svg
          className="pointer-events-none absolute top-0 left-0 z-2 block overflow-visible"
          width={size.w}
          height={size.h}
          aria-hidden="true"
        >
          {[...dots.values()].map((d) => (
            <circle
              key={d.at.join(",")}
              cx={d.at[0]}
              cy={d.at[1]}
              r="3"
              className="fill-card [stroke:color-mix(in_srgb,var(--info)_50%,var(--card))] [stroke-width:1.5] transition-opacity duration-300 data-[dim]:opacity-20 data-[ghost]:stroke-foreground/20 motion-reduce:transition-none"
              data-rest={d.rest ? "" : undefined}
              data-dim={d.dim ? "" : undefined}
              data-ghost={d.ghost ? "" : undefined}
            />
          ))}
        </svg>

        {mode === "lanes" ? (
          <>
            <div
              data-slot="agent-router-slot"
              className="relative z-1 grid min-h-24 w-[var(--ui-artrc-card-w,224px)] max-w-full"
            >
              {top ? (
                <div key={top.id} role="group" aria-label="Incoming">
                  {requestCard(top)}
                </div>
              ) : (
                <p className="m-0 grid min-h-24 place-items-center rounded-md bg-foreground/[0.03] dark:bg-foreground/[0.04] text-[12px] leading-4 text-muted-foreground shadow-[inset_0_1px_3px_rgb(0_0_0/0.06),inset_0_0_0_1px_rgb(0_0_0/0.035)] dark:shadow-[inset_0_1px_4px_rgb(0_0_0/0.45),inset_0_0_0_1px_rgb(255_255_255/0.05)]">
                  Waiting for the next request
                </p>
              )}
            </div>
            <div
              data-slot="agent-router-col"
              className="relative z-1 col-start-1 grid w-[var(--ui-artrc-card-w,224px)] max-w-full min-w-0 content-center gap-2.5"
              data-col="hub"
            >
              {agentCard(router, true)}
            </div>
            {people.length && tagAt ? (
              <span
                className="absolute z-2 inline-flex h-5 -translate-y-1/2 items-center rounded-sm bg-[color-mix(in_srgb,var(--info)_12%,var(--card))] px-[7px] text-[11px] font-medium leading-none whitespace-nowrap text-info transition-opacity duration-300 data-[dim]:opacity-40 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                data-dim={people.every(dimAgent) ? "" : undefined}
                style={{ left: tagAt[0], top: tagAt[1] }}
                title={people.map((a) => a.name).join(", ")}
              >
                <span>Human</span>
                <span
                  className={cn(
                    "grid transition-[grid-template-columns,opacity] duration-[320ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                    needs > 0
                      ? "grid-cols-[1fr] opacity-100 delay-[80ms]"
                      : "grid-cols-[0fr] opacity-0",
                  )}
                  data-on={needs > 0 ? "" : undefined}
                  aria-hidden={needs > 0 ? undefined : true}
                >
                  <span
                    className="block min-w-0 overflow-hidden text-[11px] font-semibold leading-none tabular-nums text-info"
                    aria-label={needs > 0 ? `${needs} waiting` : undefined}
                  >
                    <span className="block ps-[5px]">{needs > 0 ? needs : waited.current}</span>
                  </span>
                </span>
              </span>
            ) : null}
            <div
              data-slot="agent-router-row"
              className="relative z-1 grid w-full max-w-[calc(var(--ui-artrc-n)*248px+(var(--ui-artrc-n)-1)*12px)] grid-cols-[repeat(var(--ui-artrc-n),minmax(0,1fr))] grid-rows-[auto_auto] gap-x-3 gap-y-2.5"
              role="list"
              aria-label="Agents"
              style={{ "--ui-artrc-n": Math.max(1, crew.length) } as CSSProperties}
            >
              {crew.map((a) => {
                const got = inbox(a);
                return (
                  <div
                    key={a.id}
                    className="row-span-2 grid min-w-0 grid-rows-subgrid"
                    role="listitem"
                  >
                    {agentCard(a, false, true)}
                    <div
                      className="h-[204px] overflow-hidden rounded-panel bg-foreground/[0.03] dark:bg-foreground/[0.04] p-1 [mask-image:linear-gradient(180deg,#000_calc(100%-56px),transparent)] transition-opacity duration-300 data-[dim]:opacity-40 motion-reduce:transition-none"
                      data-dim={dimAgent(a) ? "" : undefined}
                      aria-label={`${a.name}'s task queue`}
                    >
                      <div className="flex h-7 items-center justify-between gap-2 ps-2 pe-[5px] text-[11.5px] font-medium text-muted-foreground">
                        <span>Task queue</span>
                        <span className="inline-flex h-[18px] min-w-[18px] flex-none items-center justify-center rounded-sm bg-foreground/[0.06] dark:bg-foreground/[0.08] px-[5px] text-[11px] font-medium leading-none tabular-nums text-muted-foreground">
                          {got.length}
                        </span>
                      </div>
                      {got.length ? (
                        <ul className="m-0 grid list-none gap-1 p-0">
                          {got.map((r) => (
                            <li key={r.id}>{mail(r)}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="m-0 pt-[18px] pb-5 text-center text-[12px] text-muted-foreground">
                          No tasks yet
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <div
              data-slot="agent-router-col"
              className={cn(
                "relative z-1 col-start-1 grid min-w-0 content-center gap-2.5",
                mode === "narrow" && "pl-[var(--ui-artrc-indent,28px)]",
              )}
              data-col="in"
              role="list"
              aria-label="Requests"
            >
              {list.length ? (
                list.map((r) => (
                  <div key={r.id} role="listitem">
                    {requestCard(r)}
                  </div>
                ))
              ) : (
                <p className="m-0 p-2.5 text-[12px] leading-4 text-muted-foreground">
                  No requests yet
                </p>
              )}
            </div>
            <div
              data-slot="agent-router-col"
              className={cn(
                "relative z-1 grid min-w-0 content-center gap-2.5",
                mode === "columns" ? "col-start-3" : "col-start-1",
              )}
              data-col="hub"
            >
              {agentCard(router, true)}
            </div>
            <div
              data-slot="agent-router-col"
              className={cn(
                "relative z-1 grid min-w-0 content-center gap-2.5",
                mode === "columns" ? "col-start-5" : "col-start-1 pl-[var(--ui-artrc-indent,28px)]",
              )}
              data-col="out"
              role="list"
              aria-label="Agents"
            >
              {team.map((a) => (
                <div key={a.id} role="listitem">
                  {agentCard(a)}
                </div>
              ))}
            </div>
          </>
        )}

        {open ? (
          <Details
            key={open.id}
            ref={panelRef}
            request={open}
            team={team}
            colorOf={colorOf}
            at={panelAt}
            onClose={close}
            onReroute={
              onReroute
                ? (id) => {
                    onReroute(open, id);
                    setSaid(`${open.title} → ${nameOf(id)}`);
                  }
                : undefined
            }
          />
        ) : null}
      </div>

      <div className="sr-only" aria-live="polite">
        {said}
      </div>
    </section>
  );
}

const LIGHT = 44;
const LAYERS = 8;
function Light({
  hops,
  onArrive,
  onDone,
}: {
  hops: { d?: string; back: boolean }[];
  onArrive: () => void;
  onDone: () => void;
}) {
  const refs = useRef<(SVGPathElement | null)[][]>([]);
  const done = useRef(onDone);
  done.current = onDone;
  const arrive = useRef(onArrive);
  arrive.current = onArrive;
  useEffect(() => {
    let delay = 0;
    const anims: Animation[] = [];
    hops.forEach((h, i) => {
      const layer = refs.current[i]?.filter(Boolean) as SVGPathElement[] | undefined;
      if (!layer?.length) return;
      const len = layer[0].getTotalLength();
      const ms = Math.max(380, Math.min(HOP * 1.4, HOP * (len / 160)));
      layer.forEach((el, k) => {
        const l = (LIGHT * (LAYERS - k)) / LAYERS;
        el.style.strokeDasharray = `${l} ${len + LIGHT * 2}`;
        const at = (c: number) => -(c - l / 2);
        const a = -LIGHT / 2;
        const b = len + LIGHT / 2;
        anims.push(
          el.animate(
            [
              { strokeDashoffset: at(h.back ? b : a), opacity: 1 },
              { strokeDashoffset: at(h.back ? a : b), opacity: 1 },
            ],
            {
              duration: ms,
              delay,
              easing: "cubic-bezier(0.45, 0, 0.3, 1)",
              fill: "both",
            },
          ),
        );
      });
      delay += ms - 80;
    });
    const last = anims[anims.length - 1];
    if (!last) {
      arrive.current();
      done.current();
      return;
    }

    const t = window.setTimeout(() => arrive.current(), Math.max(0, delay + 80 - 120));
    last.onfinish = () => done.current();
    return () => {
      window.clearTimeout(t);
      anims.forEach((a) => a.cancel());
    };
  }, []);
  return (
    <g>
      {hops.map((h, i) =>
        h.d
          ? Array.from({ length: LAYERS }, (_, k) => (
              <path
                key={`${i}-${k}`}
                ref={(el) => {
                  (refs.current[i] ??= [])[k] = el;
                }}
                d={h.d}
                className="fill-none stroke-info [stroke-width:1.5] [stroke-linecap:butt] [stroke-opacity:0.2] opacity-0 [filter:drop-shadow(0_0_1.5px_color-mix(in_srgb,var(--info)_30%,transparent))]"
              />
            ))
          : null,
      )}
    </g>
  );
}

const FLOOR = 950;

const FLOOR_EDGE = 208;
const floorPx = (n: number) => `${((n * FLOOR_EDGE) / 2200).toFixed(2)}px`;

function Floor({ side }: { side: Side }) {
  const id = `artrc-gf-${useId().replace(/[^\w-]/g, "")}`;
  const floorRef = useRef<HTMLSpanElement>(null);
  const colorBleedRef = useRef<HTMLSpanElement>(null);
  const lightBleedRef = useRef<HTMLSpanElement>(null);
  const color = useRef<SVGPathElement>(null);
  const light = useRef<SVGPathElement>(null);
  useEffect(() => {
    if (reduced()) return;
    const anims: Animation[] = [];
    if (floorRef.current)
      anims.push(
        floorRef.current.animate([{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], {
          duration: FLOOR,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "both",
        }),
      );
    if (colorBleedRef.current)
      anims.push(
        colorBleedRef.current.animate(
          [
            { transform: "translate(0, 0) scale(1, 1)" },
            { transform: `translate(${floorPx(-120)}, ${floorPx(-860)}) scale(1.08, 2)` },
          ],
          { duration: FLOOR, easing: "ease-in-out", fill: "both" },
        ),
      );
    if (lightBleedRef.current)
      anims.push(
        lightBleedRef.current.animate(
          [
            { transform: "translate(0, 0) scale(1, 1)" },
            { transform: `translate(${floorPx(-100)}, ${floorPx(-760)}) scale(1.04, 1.8)` },
          ],
          { duration: FLOOR, easing: "ease-in-out", fill: "both" },
        ),
      );
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = ((now - start) / 1100) * Math.PI * 2;
      color.current?.setAttribute("d", shapePath(GF_COLOR, t));
      light.current?.setAttribute("d", shapePath(GF_LIGHT, t));
      if (now - start < FLOOR) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      anims.forEach((a) => a.cancel());
    };
  }, []);
  return (
    <span
      data-slot="agent-router-floor"
      className="pointer-events-none absolute inset-0 z-0 isolate overflow-hidden rounded-[inherit] [container-type:size] motion-reduce:hidden"
      data-side={side}
      style={
        {
          "--ui-artrc-floor-1":
            "color-mix(in srgb, color-mix(in srgb, var(--ui-artrc-c) 55%, #fff) 55%, transparent)",
          "--ui-artrc-floor-2": "color-mix(in srgb, var(--ui-artrc-c) 50%, transparent)",
          "--ui-artrc-floor-3":
            "color-mix(in srgb, color-mix(in srgb, var(--ui-artrc-c) 85%, #000) 45%, transparent)",
        } as CSSProperties
      }
      aria-hidden="true"
    >
      <span
        ref={floorRef}
        className="absolute top-0 left-0 h-[100cqh] w-[100cqw] opacity-0 [container-type:inline-size] after:absolute after:inset-0 after:bg-white/40 after:content-[''] dark:after:bg-transparent"
      >
        <span
          className={cn(
            "absolute [container-type:inline-size]",
            side === "top" && "inset-0 rotate-180",
            side === "left" &&
              "inset-auto top-0 left-0 h-[100cqw] w-[100cqh] origin-top-left [transform:translateX(100cqw)_rotate(90deg)]",
            side === "bottom" && "inset-0",
          )}
        >
          <span className="absolute top-0 bottom-0 left-1/2 -ml-[104px] w-[208px] [container-type:inline-size]">
            <span className="pointer-events-none absolute bottom-[calc(-484.5*100cqw/2200)] left-[calc(-290*100cqw/2200)] h-[calc(931.5*100cqw/2200)] w-[calc(2864.5*100cqw/2200)]">
              <span
                ref={colorBleedRef}
                className="absolute inset-[-31.27%_-10.17%] origin-[50%_70%]"
              >
                <svg
                  className="absolute inset-0 block size-full overflow-visible [filter:blur(calc(145.65*100cqw/2200))]"
                  viewBox="0 0 3447.1 1514.1"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient
                      id={`${id}-fill`}
                      x1="1723.8"
                      y1="423.3"
                      x2="1723.8"
                      y2="894.3"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop style={{ stopColor: "var(--ui-artrc-floor-1)" }} />
                      <stop offset="0.302885" style={{ stopColor: "var(--ui-artrc-floor-2)" }} />
                      <stop offset="0.673077" style={{ stopColor: "var(--ui-artrc-floor-3)" }} />
                    </linearGradient>
                  </defs>
                  <path ref={color} d={shapePath(GF_COLOR, 0)} fill={`url(#${id}-fill)`} />
                </svg>
              </span>
            </span>
            <span className="pointer-events-none absolute bottom-[calc(-507*100cqw/2200)] left-[calc(-65*100cqw/2200)] h-[calc(785*100cqw/2200)] w-[calc(2414*100cqw/2200)] mix-blend-plus-lighter dark:opacity-20">
              <span
                ref={lightBleedRef}
                className="absolute inset-[-31.27%_-10.17%] origin-[50%_70%]"
              >
                <svg
                  className="absolute inset-0 block size-full overflow-visible [filter:blur(calc(122.74*100cqw/2200))]"
                  viewBox="0 0 2904.96 1275.97"
                  preserveAspectRatio="none"
                >
                  <path ref={light} d={shapePath(GF_LIGHT, 0)} fill="#fff" fillOpacity="0.8" />
                </svg>
              </span>
            </span>
          </span>
        </span>
      </span>
    </span>
  );
}

function Details({
  request: r,
  team,
  colorOf,
  at,
  onClose,
  onReroute,
  ref,
}: {
  request: RouterRequest;
  team: RouterAgent[];
  colorOf: Map<string, string>;
  at: { x: number; y: number; w: number; side: "right" | "left" | "down" | "up" } | null;
  onClose: () => void;
  onReroute?: (agentId: string) => void;
  ref: Ref<HTMLDivElement>;
}) {
  const ranked = [...team].sort(
    (a, b) =>
      (r.scores?.[b.id] ?? (b.id === r.to ? (r.confidence ?? 0) : 0)) -
      (r.scores?.[a.id] ?? (a.id === r.to ? (r.confidence ?? 0) : 0)),
  );
  const scoreOf = (a: RouterAgent) =>
    r.scores?.[a.id] ?? (a.id === r.to ? r.confidence : undefined);
  const sideEnterClass =
    at?.side === "up"
      ? "motion-safe:slide-in-from-bottom-1"
      : at?.side === "right"
        ? "motion-safe:slide-in-from-left-1"
        : at?.side === "left"
          ? "motion-safe:slide-in-from-right-1"
          : "motion-safe:slide-in-from-top-1";
  return (
    <div
      ref={ref}
      popover="manual"
      role="dialog"
      aria-label={r.title}
      data-slot="agent-router-panel"
      className={cn(
        "fixed inset-auto m-0 grid gap-2 overflow-visible rounded-md border-0 bg-popover px-2.5 pt-2.5 pb-[11px] font-sans text-[12px] leading-4 text-muted-foreground antialiased shadow-float ring-1 ring-border [&:not(:popover-open)]:hidden motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:animation-duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
        sideEnterClass,
      )}
      data-side={at?.side}
      style={{
        left: at?.x ?? -9999,
        top: at?.y ?? -9999,
        width: at?.w,
        visibility: at ? undefined : "hidden",
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className="min-w-0 flex-1 overflow-hidden font-medium whitespace-nowrap text-ellipsis text-foreground"
          dir="auto"
          title={r.title}
        >
          {r.title || "Untitled"}
        </span>
        <button
          type="button"
          className="-my-0.5 -me-[3px] grid size-5 flex-none cursor-pointer place-items-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(hover:none)_and_(pointer:coarse)]:-my-2 [@media(hover:none)_and_(pointer:coarse)]:-me-2 [@media(hover:none)_and_(pointer:coarse)]:size-8 motion-reduce:transition-none"
          aria-label="Close"
          onClick={onClose}
        >
          <Close />
        </button>
      </div>
      {r.preview ? (
        <p className="m-0 line-clamp-3 wrap-anywhere text-muted-foreground" dir="auto">
          {r.preview}
        </p>
      ) : null}
      <div
        className="grid gap-0.5 border-y-[0.5px] border-border py-1.5"
        role={onReroute ? "group" : "list"}
        aria-label="Scores"
      >
        {ranked.map((a) => {
          const s = scoreOf(a);
          const isTo = a.id === r.to;
          const row = (
            <>
              <span
                className="grid size-4 place-items-center [&_[data-slot=agent-router-mark]]:scale-75"
                aria-hidden="true"
              >
                <Mark agent={a} />
              </span>
              <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis" dir="auto">
                {a.name}
              </span>
              <span
                className="h-[3px] overflow-hidden rounded-[2px] bg-foreground/[0.06] dark:bg-foreground/[0.08]"
                aria-hidden="true"
              >
                <i
                  className="block h-full rounded-[inherit] bg-[var(--ui-artrc-c)] motion-safe:animate-[clip-reveal_520ms_cubic-bezier(0.32,0.72,0.24,1)_both]"
                  style={{ width: `${has(s) ? pct(s) : 0}%` }}
                />
              </span>
              <span className="text-right text-[11px] tabular-nums text-muted-foreground">
                {has(s) ? `${pct(s)}%` : "—"}
              </span>
            </>
          );
          const style = { "--ui-artrc-c": colorOf.get(a.id) } as CSSProperties;
          const rowClass = cn(
            "m-0 grid h-[26px] min-w-0 grid-cols-[16px_minmax(0,1fr)_56px_30px] items-center gap-2 rounded-sm border-0 bg-transparent px-1.5 font-inherit text-[12px] leading-4 text-left [@media(hover:none)_and_(pointer:coarse)]:h-9",
            isTo ? "font-medium text-foreground" : "text-muted-foreground",
          );
          return onReroute ? (
            <button
              key={a.id}
              type="button"
              className={cn(
                rowClass,
                "cursor-pointer transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
              )}
              data-to={isTo ? "" : undefined}
              aria-pressed={isTo}
              aria-label={`${isTo ? "Sent to" : "Send to"} ${a.name}${has(s) ? `, ${pct(s)}%` : ""}`}
              style={style}
              onClick={() => !isTo && onReroute(a.id)}
            >
              {row}
            </button>
          ) : (
            <div
              key={a.id}
              role="listitem"
              className={rowClass}
              data-to={isTo ? "" : undefined}
              style={style}
            >
              {row}
            </div>
          );
        })}
      </div>
      {r.reason ? (
        <p className="m-0 wrap-anywhere text-muted-foreground" dir="auto">
          {r.reason}
        </p>
      ) : null}
    </div>
  );
}
