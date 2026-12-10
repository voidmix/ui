"use client";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { getActiveElement, getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { COLOR as GF_COLOR, LIGHT as GF_LIGHT, shapePath } from "../internal/gradient-path";

export type FlowIcon =
  | "webhook"
  | "schedule"
  | "form"
  | "mail"
  | "message"
  | "slack"
  | "database"
  | "http"
  | "wait"
  | "branch"
  | "user"
  | "task"
  | "flash";
export type FlowStepKind = "trigger" | "action" | "agent" | "branch" | "wait";
export type FlowStepStatus = "idle" | "running" | "done" | "failed" | "skipped";

export type FlowPath = { id: string; label: string; steps: FlowStep[] };
export type FlowStep = {
  id: string;
  kind: FlowStepKind;
  title: string;

  detail?: string;

  note?: string;
  icon?: FlowIcon;

  paths?: FlowPath[];
};

export type FlowTemplate = {
  kind: FlowStepKind;
  title: string;
  detail?: string;
  note?: string;
  icon?: FlowIcon;
  paths?: string[];
};

export type FlowBuilderProps = {
  name?: string;

  steps?: FlowStep[];
  defaultSteps?: FlowStep[];
  onStepsChange?: (steps: FlowStep[]) => void;

  templates?: FlowTemplate[];

  triggers?: FlowTemplate[];

  status?: Record<string, FlowStepStatus>;
  selected?: string | null;
  defaultSelected?: string | null;
  onSelect?: (id: string | null) => void;
  onRun?: () => void;
  onStop?: () => void;

  height?: number;
  className?: string;
};

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2";

const tagVariants = cva(
  "inline-flex h-[18px] flex-none self-start items-center gap-1 rounded-[4px] px-1.5 text-[11px] leading-4 font-medium whitespace-nowrap motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-90 motion-safe:blur-in-1 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
  {
    variants: {
      tone: {
        idle: "bg-muted text-muted-foreground",
        skipped: "bg-muted text-muted-foreground",
        running: "bg-info-soft ps-1 text-info",
        done: "bg-success-soft ps-1 text-success",
        failed: "bg-destructive-soft ps-1 text-destructive",
      },
    },
    defaultVariants: {
      tone: "idle",
    },
  },
);

const pillVariants = cva("flex-none rounded-[4px] px-1.5 text-[11px] leading-[18px] font-medium", {
  variants: {
    tone: {
      info: "bg-info-soft text-info",
      ok: "bg-success-soft text-success",
      alert: "bg-destructive-soft text-destructive",
    },
  },
});

const GLYPHS = {
  webhook: (
    <>
      <path d="M5.062 13C3.83229 13.6824 3 14.994 3 16.5C3 18.7091 4.79086 20.5 7 20.5C9.20914 20.5 11 18.7091 11 16.5H17" />
      <path d="M12 7.5L15.0571 13.0027C15.6323 12.6825 16.2949 12.5 17 12.5C19.2091 12.5 21 14.2909 21 16.5C21 18.7091 19.2091 20.5 17 20.5C16.0541 20.5 15.1848 20.1716 14.5 19.6227" />
      <path d="M12 8.5C12.5523 8.5 13 8.05228 13 7.5C13 6.94772 12.5523 6.5 12 6.5M12 8.5C11.4477 8.5 11 8.05228 11 7.5C11 6.94772 11.4477 6.5 12 6.5M12 8.5V6.5" />
      <path d="M7 17.5C7.55228 17.5 8 17.0523 8 16.5C8 15.9477 7.55228 15.5 7 15.5M7 17.5C6.44772 17.5 6 17.0523 6 16.5C6 15.9477 6.44772 15.5 7 15.5M7 17.5V15.5" />
      <path d="M17 17.5C17.5523 17.5 18 17.0523 18 16.5C18 15.9477 17.5523 15.5 17 15.5M17 17.5C16.4477 17.5 16 17.0523 16 16.5C16 15.9477 16.4477 15.5 17 15.5M17 17.5V15.5" />
      <path d="M16 7.5C16 5.29086 14.2091 3.5 12 3.5C9.79086 3.5 8 5.29086 8 7.5C8 9.004 8.83007 10.3141 10.0571 10.9973L7 16.5" />
    </>
  ),
  schedule: (
    <>
      <path d="M16 2V6M8 2V6" />
      <path d="M13 4H11C7.22876 4 5.34315 4 4.17157 5.17157C3 6.34315 3 8.22876 3 12V14C3 17.7712 3 19.6569 4.17157 20.8284C5.34315 22 7.22876 22 11 22H13C16.7712 22 18.6569 22 19.8284 20.8284C21 19.6569 21 17.7712 21 14V12C21 8.22876 21 6.34315 19.8284 5.17157C18.6569 4 16.7712 4 13 4Z" />
      <path d="M3 10H21" />
      <path d="M12.1258 14H12.0008M12.1258 18H12.0008M7.625 14H7.5M7.625 18H7.5M16.625 14H16.5M12.2508 14C12.2508 14.1381 12.1389 14.25 12.0008 14.25C11.8628 14.25 11.7508 14.1381 11.7508 14C11.7508 13.8619 11.8628 13.75 12.0008 13.75C12.1389 13.75 12.2508 13.8619 12.2508 14ZM12.2508 18C12.2508 18.1381 12.1389 18.25 12.0008 18.25C11.8628 18.25 11.7508 18.1381 11.7508 18C11.7508 17.8619 11.8628 17.75 12.0008 17.75C12.1389 17.75 12.2508 17.8619 12.2508 18ZM7.75 14C7.75 14.1381 7.63807 14.25 7.5 14.25C7.36193 14.25 7.25 14.1381 7.25 14C7.25 13.8619 7.36193 13.75 7.5 13.75C7.63807 13.75 7.75 13.8619 7.75 14ZM7.75 18C7.75 18.1381 7.63807 18.25 7.5 18.25C7.36193 18.25 7.25 18.1381 7.25 18C7.25 17.8619 7.36193 17.75 7.5 17.75C7.63807 17.75 7.75 17.8619 7.75 18ZM16.75 14C16.75 14.1381 16.6381 14.25 16.5 14.25C16.3619 14.25 16.25 14.1381 16.25 14C16.25 13.8619 16.3619 13.75 16.5 13.75C16.6381 13.75 16.75 13.8619 16.75 14Z" />
    </>
  ),
  form: (
    <>
      <path d="M16.5 2V5M7.5 2V5M12 2V5" />
      <path d="M13 3.5H11C7.70017 3.5 6.05025 3.5 5.02513 4.52513C4 5.55025 4 7.20017 4 10.5V15C4 18.2998 4 19.9497 5.02513 20.9749C6.05025 22 7.70017 22 11 22H13C16.2998 22 17.9497 22 18.9749 20.9749C20 19.9497 20 18.2998 20 15V10.5C20 7.20017 20 5.55025 18.9749 4.52512C17.9497 3.5 16.2998 3.5 13 3.5Z" />
      <path d="M8 15H12M8 11H16" />
    </>
  ),
  mail: (
    <>
      <path d="M2 6L8.91302 9.91697C11.4616 11.361 12.5384 11.361 15.087 9.91697L22 6" />
      <path d="M2.01577 13.4756C2.08114 16.5412 2.11383 18.0739 3.24496 19.2094C4.37608 20.3448 5.95033 20.3843 9.09883 20.4634C11.0393 20.5122 12.9607 20.5122 14.9012 20.4634C18.0497 20.3843 19.6239 20.3448 20.7551 19.2094C21.8862 18.0739 21.9189 16.5412 21.9842 13.4756C22.0053 12.4899 22.0053 11.5101 21.9842 10.5244C21.9189 7.45886 21.8862 5.92609 20.7551 4.79066C19.6239 3.65523 18.0497 3.61568 14.9012 3.53657C12.9607 3.48781 11.0393 3.48781 9.09882 3.53656C5.95033 3.61566 4.37608 3.65521 3.24495 4.79065C2.11382 5.92608 2.08114 7.45885 2.01576 10.5244C1.99474 11.5101 1.99475 12.4899 2.01577 13.4756Z" />
    </>
  ),
  message: (
    <>
      <path d="M8.5 14.5H15.5M8.5 9.5H12" />
      <path d="M14.1706 20.8905C18.3536 20.6125 21.6856 17.2332 21.9598 12.9909C22.0134 12.1607 22.0134 11.3009 21.9598 10.4707C21.6856 6.22838 18.3536 2.84913 14.1706 2.57107C12.7435 2.47621 11.2536 2.47641 9.8294 2.57107C5.64639 2.84913 2.31441 6.22838 2.04024 10.4707C1.98659 11.3009 1.98659 12.1607 2.04024 12.9909C2.1401 14.536 2.82343 15.9666 3.62791 17.1746C4.09501 18.0203 3.78674 19.0758 3.30021 19.9978C2.94941 20.6626 2.77401 20.995 2.91484 21.2351C3.05568 21.4752 3.37026 21.4829 3.99943 21.4982C5.24367 21.5285 6.08268 21.1757 6.74868 20.6846C7.1264 20.4061 7.31527 20.2668 7.44544 20.2508C7.5756 20.2348 7.83177 20.3403 8.34401 20.5513C8.8044 20.7409 9.33896 20.8579 9.8294 20.8905C11.2536 20.9852 12.7435 20.9854 14.1706 20.8905Z" />
    </>
  ),
  slack: (
    <>
      <path d="M13 9.25V3.75C13 2.7835 13.7835 2 14.75 2C15.7165 2 16.5 2.7835 16.5 3.75V9.25C16.5 10.2165 15.7165 11 14.75 11C13.7835 11 13 10.2165 13 9.25Z" />
      <path d="M7.5 20.25V14.75C7.5 13.7835 8.2835 13 9.25 13C10.2165 13 11 13.7835 11 14.75V20.25C11 21.2165 10.2165 22 9.25 22C8.2835 22 7.5 21.2165 7.5 20.25Z" />
      <path d="M14.75 13L20.25 13C21.2165 13 22 13.7835 22 14.75C22 15.7165 21.2165 16.5 20.25 16.5L14.75 16.5C13.7835 16.5 13 15.7165 13 14.75C13 13.7835 13.7835 13 14.75 13Z" />
      <path d="M3.75 7.5L9.25 7.5C10.2165 7.5 11 8.2835 11 9.25C11 10.2165 10.2165 11 9.25 11L3.75 11C2.7835 11 2 10.2165 2 9.25C2 8.2835 2.7835 7.5 3.75 7.5Z" />
      <path d="M7 3.75C7 4.7165 7.7835 5.5 8.75 5.5H10.5V3.75C10.5 2.7835 9.7165 2 8.75 2C7.7835 2 7 2.7835 7 3.75Z" />
      <path d="M17 20.25C17 19.2835 16.2165 18.5 15.25 18.5H13.5V20.25C13.5 21.2165 14.2835 22 15.25 22C16.2165 22 17 21.2165 17 20.25Z" />
      <path d="M20.25 7C19.2835 7 18.5 7.7835 18.5 8.75L18.5 10.5H20.25C21.2165 10.5 22 9.7165 22 8.75C22 7.7835 21.2165 7 20.25 7Z" />
      <path d="M3.75 17C4.7165 17 5.5 16.2165 5.5 15.25V13.5L3.75 13.5C2.7835 13.5 2 14.2835 2 15.25C2 16.2165 2.7835 17 3.75 17Z" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M7 10.842C7.60158 11.0229 8.27434 11.1718 9 11.282" />
      <path d="M20 12C20 13.6569 16.4183 15 12 15C7.58172 15 4 13.6569 4 12" />
      <path d="M7 17.842C7.60158 18.0229 8.27434 18.1718 9 18.282" />
      <path d="M20 5V19C20 20.6569 16.4183 22 12 22C7.58172 22 4 20.6569 4 19V5" />
    </>
  ),
  http: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M8 12C8 18 12 22 12 22C12 22 16 18 16 12C16 6 12 2 12 2C12 2 8 6 8 12Z" />
      <path d="M21 15H3" />
      <path d="M21 9H3" />
    </>
  ),
  wait: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8V12L14 14" />
    </>
  ),
  branch: (
    <>
      <path d="M7 19H13C15.8284 19 17.2426 19 18.1213 18.1213C19 17.2426 19 15.8284 19 13V10M19 10C19.7002 10 21.0085 11.9943 21.5 12.5M19 10C18.2998 10 16.9915 11.9943 16.5 12.5" />
      <path d="M5 7L5 17" />
      <circle cx="5" cy="5" r="2" />
      <circle cx="19" cy="5" r="2" />
      <circle cx="5" cy="19" r="2" />
    </>
  ),
  user: (
    <>
      <path d="M20 21.0001C19.713 17.269 16.7289 14.3151 12.995 14.0662L12 13.9999C11.6446 14.0096 11.3134 14.0225 11.0008 14.0378C7.3 14.2192 4.28417 17.3057 4 21.0001" />
      <circle cx="12" cy="6.99988" r="4" />
    </>
  ),
  task: (
    <>
      <path d="M13.498 2H8.49805C7.66962 2 6.99805 2.67157 6.99805 3.5C6.99805 4.32843 7.66962 5 8.49805 5H13.498C14.3265 5 14.998 4.32843 14.998 3.5C14.998 2.67157 14.3265 2 13.498 2Z" />
      <path d="M6.99805 15H10.4266M6.99805 11H14.998" />
      <path d="M18.9981 13.5V9.48263C18.9981 6.65424 18.9981 5.24004 18.1194 4.36137C17.4781 3.72007 16.5515 3.54681 14.9981 3.5M11.998 21.9995L8.99805 21.9995C6.16963 21.9995 4.75541 21.9995 3.87674 21.1208C2.99806 20.2421 2.99805 18.8279 2.99805 15.9995L2.99806 9.48269C2.99805 6.65425 2.99805 5.24004 3.87673 4.36136C4.51802 3.72007 5.44456 3.54681 6.99795 3.5" />
      <path d="M13.998 20C13.998 20 14.998 20 15.998 22C15.998 22 18.1745 17 20.998 16" />
    </>
  ),
  flash: (
    <>
      <path d="M5.22576 11.3294L12.224 2.34651C12.7713 1.64397 13.7972 2.08124 13.7972 3.01707V9.96994C13.7972 10.5305 14.1995 10.985 14.6958 10.985H18.0996C18.8729 10.985 19.2851 12.0149 18.7742 12.6706L11.776 21.6535C11.2287 22.356 10.2028 21.9188 10.2028 20.9829V14.0301C10.2028 13.4695 9.80048 13.015 9.3042 13.015H5.90035C5.12711 13.015 4.71494 11.9851 5.22576 11.3294Z" />
    </>
  ),
  plus: (
    <>
      <path d="M12 4V20M20 12H4" />
    </>
  ),
  trash: (
    <>
      <path d="M19.5 5.5L18.8803 15.5251C18.7219 18.0864 18.6428 19.3671 18.0008 20.2879C17.6833 20.7431 17.2747 21.1273 16.8007 21.416C15.8421 22 14.559 22 11.9927 22C9.42312 22 8.1383 22 7.17905 21.4149C6.7048 21.1257 6.296 20.7408 5.97868 20.2848C5.33688 19.3626 5.25945 18.0801 5.10461 15.5152L4.5 5.5" />
      <path d="M3 5.5H21M16.0557 5.5L15.3731 4.09173C14.9196 3.15626 14.6928 2.68852 14.3017 2.39681C14.215 2.3321 14.1231 2.27454 14.027 2.2247C13.5939 2 13.0741 2 12.0345 2C10.9688 2 10.436 2 9.99568 2.23412C9.8981 2.28601 9.80498 2.3459 9.71729 2.41317C9.32164 2.7167 9.10063 3.20155 8.65861 4.17126L8.05292 5.5" />
      <path d="M9.5 16.5L9.5 10.5" />
      <path d="M14.5 16.5L14.5 10.5" />
    </>
  ),
  play: (
    <>
      <path d="M18.8906 12.846C18.5371 14.189 16.8667 15.138 13.5257 17.0361C10.296 18.8709 8.6812 19.7884 7.37983 19.4196C6.8418 19.2671 6.35159 18.9776 5.95624 18.5787C5 17.6139 5 15.7426 5 12C5 8.2574 5 6.3861 5.95624 5.42132C6.35159 5.02245 6.8418 4.73288 7.37983 4.58042C8.6812 4.21165 10.296 5.12907 13.5257 6.96393C16.8667 8.86197 18.5371 9.811 18.8906 11.154C19.0365 11.7084 19.0365 12.2916 18.8906 12.846Z" />
    </>
  ),
  check: (
    <>
      <path d="M5 14L8.5 17.5L19 6.5" />
    </>
  ),
  close: (
    <>
      <path d="M18 6L6.00081 17.9992M17.9992 18L6 6.00085" />
    </>
  ),
  undo: (
    <>
      <path d="M12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3C8.66873 3 5.76018 4.80989 4.20404 7.5" />
      <path d="M3 3V4.27816C3 6.47004 3 7.56599 3.70725 8.16512C4.4145 8.76425 5.49553 8.58408 7.6576 8.22373L9 8" />
    </>
  ),
};
type Glyph = keyof typeof GLYPHS;
const Icon = ({ name, size = 16 }: { name: Glyph; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block flex-none"
  >
    {GLYPHS[name]}
  </svg>
);
const IconStop = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" className="block flex-none">
    <rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" />
  </svg>
);
const glyphOf = (s: { kind: FlowStepKind; icon?: FlowIcon }): Glyph =>
  s.icon ??
  (s.kind === "branch"
    ? "branch"
    : s.kind === "wait"
      ? "wait"
      : s.kind === "trigger"
        ? "flash"
        : "task");

function AgentMark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      data-slot="flow-builder-mark"
      className="grid size-4 flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]"
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-info transition-opacity duration-240 ease-out motion-reduce:transition-none",
            on ? "opacity-100" : busy ? "opacity-[0.16]" : "opacity-0",
            busy && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
          )}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
}

const FLOOR = 950;

const easeInOutQuad = (p: number) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
const easeOutQuart = (p: number) => 1 - Math.pow(1 - p, 4);

function Floor() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const floorRef = useRef<HTMLSpanElement>(null);
  const colorBleedRef = useRef<HTMLSpanElement>(null);
  const lightBleedRef = useRef<HTMLSpanElement>(null);
  const color = useRef<SVGPathElement>(null);
  const light = useRef<SVGPathElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / FLOOR);
      const t = (elapsed / 1100) * Math.PI * 2;
      color.current?.setAttribute("d", shapePath(GF_COLOR, t));
      light.current?.setAttribute("d", shapePath(GF_LIGHT, t));
      const fl = floorRef.current;
      if (fl) {
        fl.style.opacity = String(p <= 0.3 ? 1 : Math.max(0, 1 - easeOutQuart((p - 0.3) / 0.7)));
        const unit = (fl.clientWidth || 256) / 2200;
        const e = easeInOutQuad(p);
        if (colorBleedRef.current) {
          colorBleedRef.current.style.transform = `translate(${(-120 * unit * e).toFixed(2)}px, ${(-860 * unit * e).toFixed(2)}px) scale(${(1 + 0.08 * e).toFixed(4)}, ${(1 + e).toFixed(4)})`;
        }
        if (lightBleedRef.current) {
          lightBleedRef.current.style.transform = `translate(${(-100 * unit * e).toFixed(2)}px, ${(-760 * unit * e).toFixed(2)}px) scale(${(1 + 0.04 * e).toFixed(4)}, ${(1 + 0.8 * e).toFixed(4)})`;
        }
      }
      if (elapsed < FLOOR) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <span
      data-slot="flow-builder-got"
      className="pointer-events-none absolute inset-0 z-0 isolate overflow-hidden rounded-[inherit] [container-type:size] motion-reduce:hidden"
      style={
        {
          "--flbc-floor-1":
            "color-mix(in srgb, color-mix(in srgb, var(--info) 55%, #fff) 55%, transparent)",
          "--flbc-floor-2": "color-mix(in srgb, var(--info) 50%, transparent)",
          "--flbc-floor-3":
            "color-mix(in srgb, color-mix(in srgb, var(--info) 85%, #000) 45%, transparent)",
        } as CSSProperties
      }
      aria-hidden="true"
    >
      <span
        ref={floorRef}
        className="absolute top-0 left-0 h-[100cqh] w-[100cqw] [container-type:inline-size] after:absolute after:inset-0 after:bg-white/40 after:content-[''] dark:after:bg-transparent"
      >
        <span className="absolute inset-0 rotate-180 [container-type:inline-size]">
          <span className="absolute top-0 bottom-0 left-1/2 -ml-32 w-64 [container-type:inline-size]">
            <span className="pointer-events-none absolute bottom-[calc(-484.5*100cqw/2200)] left-[calc(-290*100cqw/2200)] h-[calc(931.5*100cqw/2200)] w-[calc(2864.5*100cqw/2200)]">
              <span
                ref={colorBleedRef}
                className="absolute inset-[-31.27%_-10.17%] origin-[50%_70%]"
              >
                <svg
                  viewBox="0 0 3447.1 1514.1"
                  preserveAspectRatio="none"
                  className="absolute inset-0 block size-full overflow-visible blur-[calc(145.65*100cqw/2200)]"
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
                      <stop style={{ stopColor: "var(--flbc-floor-1)" }} />
                      <stop offset="0.302885" style={{ stopColor: "var(--flbc-floor-2)" }} />
                      <stop offset="0.673077" style={{ stopColor: "var(--flbc-floor-3)" }} />
                    </linearGradient>
                  </defs>
                  <path ref={color} d={shapePath(GF_COLOR, 0)} fill={`url(#${id}-fill)`} />
                </svg>
              </span>
            </span>
            <span className="pointer-events-none absolute bottom-[calc(-507*100cqw/2200)] left-[calc(-65*100cqw/2200)] h-[calc(785*100cqw/2200)] w-[calc(2414*100cqw/2200)] mix-blend-plus-lighter">
              <span
                ref={lightBleedRef}
                className="absolute inset-[-31.27%_-10.17%] origin-[50%_70%]"
              >
                <svg
                  viewBox="0 0 2904.96 1275.97"
                  preserveAspectRatio="none"
                  className="absolute inset-0 block size-full overflow-visible blur-[calc(122.74*100cqw/2200)]"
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

const fallbackNote = (s: FlowStep, isTrigger: boolean) =>
  isTrigger
    ? "Starts the flow"
    : s.kind === "branch"
      ? s.paths?.length
        ? `Goes on as ${s.paths.map((p, i) => p.label || `Path ${i + 1}`).join(" or ")}`
        : "Splits the flow"
      : s.kind === "wait"
        ? "Holds, then carries on"
        : s.kind === "agent"
          ? "Reads, decides, writes"
          : "Runs one action";
const KIND: Record<FlowStepKind, string> = {
  trigger: "Trigger",
  action: "Action",
  agent: "Agent",
  branch: "If / else",
  wait: "Wait",
};

const took = (ms: number) => {
  const s = ms / 1000;
  if (s < 10) return `${s.toFixed(1)}s`;
  if (s < 60) return `${Math.round(s)}s`;
  return `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, "0")}s`;
};

const TEMPLATES: FlowTemplate[] = [
  {
    kind: "agent",
    title: "Ask an agent",
    detail: "Reads, sorts, writes",
    note: "Tell it what to do in a sentence",
  },
  { kind: "action", icon: "mail", title: "Send email", detail: "Gmail", note: "Sends one email" },
  {
    kind: "action",
    icon: "slack",
    title: "Post message",
    detail: "Slack",
    note: "Posts to a channel",
  },
  {
    kind: "action",
    icon: "database",
    title: "Update record",
    detail: "Database",
    note: "Changes one row",
  },
  {
    kind: "action",
    icon: "http",
    title: "HTTP request",
    detail: "Any API",
    note: "Calls a URL and keeps the answer",
  },
  { kind: "branch", title: "If / else", detail: "Split into two paths", paths: ["Yes", "No"] },
  { kind: "wait", title: "Wait", detail: "1 hour" },
];
const TRIGGERS: FlowTemplate[] = [
  { kind: "trigger", icon: "webhook", title: "Webhook", detail: "When a request comes in" },
  { kind: "trigger", icon: "schedule", title: "Schedule", detail: "Every day at 9:00" },
  {
    kind: "trigger",
    icon: "form",
    title: "Form submitted",
    detail: "When someone fills in a form",
  },
];

const ROOT = "root";

const flatten = (steps: FlowStep[]): FlowStep[] =>
  steps.flatMap((s) => [s, ...(s.paths ?? []).flatMap((p) => flatten(p.steps))]);
const editLane = (
  steps: FlowStep[],
  lane: string,
  fn: (list: FlowStep[]) => FlowStep[],
): FlowStep[] =>
  lane === ROOT
    ? fn(steps)
    : steps.map((s) =>
        s.paths
          ? {
              ...s,
              paths: s.paths.map((p) =>
                p.id === lane
                  ? { ...p, steps: fn(p.steps) }
                  : { ...p, steps: editLane(p.steps, lane, fn) },
              ),
            }
          : s,
      );
const laneOf = (
  steps: FlowStep[],
  id: string,
  lane = ROOT,
): { lane: string; index: number } | null => {
  const index = steps.findIndex((s) => s.id === id);
  if (index >= 0) return { lane, index };
  for (const s of steps)
    for (const p of s.paths ?? []) {
      const hit = laneOf(p.steps, id, p.id);
      if (hit) return hit;
    }
  return null;
};
const count = (n: number, one: string) => `${n.toLocaleString()} ${one}${n === 1 ? "" : "s"}`;

export function FlowBuilder({
  name = "Untitled workflow",
  steps: stepsProp,
  defaultSteps,
  onStepsChange,
  templates = TEMPLATES,
  triggers = TRIGGERS,
  status = {},
  selected: selectedProp,
  defaultSelected = null,
  onSelect,
  onRun,
  onStop,
  height = 420,
  className,
}: FlowBuilderProps) {
  const [inner, setInner] = useState<FlowStep[]>(() => defaultSteps ?? stepsProp ?? []);
  const steps = stepsProp ?? inner;
  const [innerSel, setInnerSel] = useState<string | null>(defaultSelected);
  const selected = selectedProp !== undefined ? selectedProp : innerSel;
  const select = (id: string | null) => {
    setInnerSel(id);
    onSelect?.(id);
  };

  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const history = useRef<FlowStep[][]>([]);
  const focusNext = useRef<string | null>(null);
  const seq = useRef(0);
  const [removed, setRemoved] = useState<string | null>(null);

  const commit = (next: FlowStep[]) => {
    history.current = [...history.current.slice(-19), steps];
    setInner(next);
    onStepsChange?.(next);
  };
  const undo = () => {
    const prev = history.current.pop();
    if (!prev) return;
    setInner(prev);
    onStepsChange?.(prev);
    setRemoved(null);
  };

  const all = flatten(steps);
  const running = all.some((s) => status[s.id] === "running");
  const busy = all.find((s) => status[s.id] === "running");
  const failed = all.find((s) => status[s.id] === "failed");
  const ran = all.filter((s) => status[s.id] === "done").length;
  const finished =
    !running && all.length > 0 && all.every((s) => status[s.id] && status[s.id] !== "idle");

  const times = useRef<Record<string, { start: number; end?: number }>>({});
  for (const s of all) {
    const st = status[s.id];
    const t = times.current[s.id];
    if (st === "running" && (!t || t.end !== undefined))
      times.current[s.id] = { start: performance.now() };
    else if ((st === "done" || st === "failed") && t && t.end === undefined)
      t.end = performance.now();
    else if (!st || st === "idle" || st === "skipped") delete times.current[s.id];
  }

  const [, setTick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 100);
    return () => window.clearInterval(id);
  }, [running]);
  const order = new Map(all.map((s, i) => [s.id, i]));

  const add = (lane: string, index: number, t: FlowTemplate) => {
    const id = `${t.kind}-${Date.now().toString(36)}${(seq.current++).toString(36)}`;
    const step: FlowStep = {
      id,
      kind: t.kind,
      title: t.title,
      detail: t.detail,
      note: t.note,
      icon: t.icon,
    };
    focusNext.current = id;
    setRemoved(null);
    if (t.kind === "branch") {
      const names = t.paths?.length ? t.paths : ["Yes", "No"];
      commit(
        editLane(steps, lane, (list) => [
          ...list.slice(0, index),
          {
            ...step,
            paths: names.map((label, i) => ({
              id: `${id}-p${i}`,
              label,
              steps: i === 0 ? list.slice(index) : [],
            })),
          },
        ]),
      );
    } else
      commit(
        editLane(steps, lane, (list) => [...list.slice(0, index), step, ...list.slice(index)]),
      );
    select(id);
  };
  const remove = (id: string) => {
    const at = laneOf(steps, id);
    if (!at || (at.lane === ROOT && at.index === 0 && steps.length > 1)) return;
    const flat = flatten(steps);
    const prev = flat[Math.max(0, flat.findIndex((s) => s.id === id) - 1)];
    const gone = flat.find((s) => s.id === id);

    commit(
      editLane(steps, at.lane, (list) =>
        list.flatMap((s) => (s.id === id ? (s.paths?.[0]?.steps ?? []) : [s])),
      ),
    );
    setRemoved(gone?.title ?? "Step");
    if (selected === id) select(null);
    focusNext.current = prev && prev.id !== id ? prev.id : null;
  };
  const move = (id: string, by: -1 | 1) => {
    const at = laneOf(steps, id);
    if (!at) return;
    commit(
      editLane(steps, at.lane, (list) => {
        const to = at.index + by;

        if (to < 0 || to >= list.length || (at.lane === ROOT && (to === 0 || at.index === 0)))
          return list;
        if (list[at.index].kind === "branch" || list[to].kind === "branch") return list;
        const next = [...list];
        [next[at.index], next[to]] = [next[to], next[at.index]];
        return next;
      }),
    );
    focusNext.current = id;
  };

  useLayoutEffect(() => {
    const id = focusNext.current;
    if (!id) return;
    focusNext.current = null;
    root.current
      ?.querySelector<HTMLElement>(
        `[data-step="${CSS.escape(id)}"] [data-slot="flow-builder-card"]`,
      )
      ?.focus();
  });

  useEffect(() => {
    if (!removed) return;
    const t = window.setTimeout(() => setRemoved(null), 6000);
    return () => window.clearTimeout(t);
  }, [removed]);

  const busyId = busy?.id;
  useEffect(() => {
    const c = canvas.current;
    const el = busyId ? c?.querySelector(`[data-step="${CSS.escape(busyId)}"]`) : null;
    if (!c || !el || pan.current) return;
    const cr = c.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const pad = 24;
    let top = c.scrollTop;
    let left = c.scrollLeft;
    if (er.bottom > cr.bottom - pad) top += er.bottom - cr.bottom + pad + 32;
    else if (er.top < cr.top + pad) top -= cr.top + pad - er.top;
    if (er.right > cr.right - pad) left += er.right - cr.right + pad;
    else if (er.left < cr.left + pad) left -= cr.left + pad - er.left;
    c.scrollTo({
      top,
      left,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [busyId]);

  useLayoutEffect(() => {
    const c = canvas.current;

    if (c)
      c.scrollLeft =
        ((c.scrollWidth - c.clientWidth) / 2) * (getComputedStyle(c).direction === "rtl" ? -1 : 1);
  }, []);

  const [menu, setMenu] = useState<{
    lane: string;
    index: number;
    x: number;
    y: number;
    up: boolean;
    max: number;
    label: string;
    trigger?: boolean;
  } | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const openMenu = (
    e: { currentTarget: HTMLButtonElement },
    lane: string,
    index: number,
    label: string,
    trigger = false,
  ) => {
    const r = root.current?.getBoundingClientRect();
    const b = e.currentTarget.getBoundingClientRect();
    if (!r) return;
    opener.current = e.currentTarget;
    const w = Math.min(248, r.width - 16);
    const x = Math.min(Math.max(8, b.left + b.width / 2 - r.left - w / 2), r.width - w - 8);

    const items = (trigger ? triggers : templates).length;
    const want = Math.min(300, items * 44 + 8);
    const below = r.bottom - b.bottom - 14;
    const above = b.top - r.top - 14;
    const up = below < want && above > below;
    setMenu({
      lane,
      index,
      x,
      y: up ? b.top - r.top - 6 : b.bottom - r.top + 6,
      up,
      max: Math.max(120, Math.min(want, up ? above : below)),
      label,
      trigger,
    });
  };
  const closeMenu = (refocus = true) => {
    setMenu(null);
    if (refocus) opener.current?.focus();
  };
  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const away = (e: Event) => {
      if (
        !menuRef.current?.contains(getEventTarget(e) as Node) &&
        getEventTarget(e) !== opener.current
      )
        closeMenu(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [menu]);
  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = items.indexOf(getActiveElement() as HTMLElement);
    const go = (n: number) => {
      e.preventDefault();
      items[(n + items.length) % items.length]?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
    else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeMenu();
    } else if (e.key === "Tab") closeMenu(false);
  };

  const onCardKey = (e: KeyboardEvent<HTMLButtonElement>, id: string) => {
    const cards = [
      ...(root.current?.querySelectorAll<HTMLElement>('[data-slot="flow-builder-card"]') ?? []),
    ];
    const i = cards.indexOf(e.currentTarget);
    const go = (n: number) => {
      e.preventDefault();
      cards[Math.min(cards.length - 1, Math.max(0, n))]?.focus();
    };
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      if (!running) move(id, e.key === "ArrowUp" ? -1 : 1);
    } else if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(cards.length - 1);
    else if ((e.key === "Delete" || e.key === "Backspace") && !running) {
      e.preventDefault();
      remove(id);
    }
  };
  const onRootKey = (e: KeyboardEvent<HTMLElement>) => {
    if (
      (e.metaKey || e.ctrlKey) &&
      !e.shiftKey &&
      e.key.toLowerCase() === "z" &&
      history.current.length &&
      !running
    ) {
      e.preventDefault();
      undo();
    } else if (e.key === "Escape" && selected && !menu) select(null);
  };

  const pan = useRef<{ x: number; y: number; l: number; t: number } | null>(null);
  const onPanDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.pointerType === "touch" || (e.target as HTMLElement).closest("button"))
      return;
    const c = canvas.current!;
    pan.current = { x: e.clientX, y: e.clientY, l: c.scrollLeft, t: c.scrollTop };
    c.setPointerCapture(e.pointerId);
    c.dataset.panning = "";
  };
  const onPanMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = pan.current;
    if (!p) return;
    canvas.current!.scrollLeft = p.l - (e.clientX - p.x);
    canvas.current!.scrollTop = p.t - (e.clientY - p.y);
  };
  const onPanUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!pan.current) return;
    const moved = Math.abs(e.clientX - pan.current.x) + Math.abs(e.clientY - pan.current.y) > 4;
    pan.current = null;
    delete canvas.current!.dataset.panning;

    if (!moved) select(null);
  };

  const flowOf = (id: string) => (status[id] && status[id] !== "idle" ? status[id] : undefined);

  const link = (
    lane: string,
    index: number,
    label: string,
    into?: string,
    end?: boolean,
    short?: boolean,
  ) => {
    const flow = into ? flowOf(into) : undefined;
    const idx = into ? (order.get(into) ?? 0) : all.length;
    const activeFlow = flow === "done" || flow === "failed" || flow === "running";
    return (
      <div
        key={`l-${lane}-${index}`}
        data-slot="flow-builder-link"
        className={cn(
          "relative grid w-6 place-items-center",
          end
            ? running
              ? "h-4 items-end"
              : short
                ? "h-9 items-end"
                : "h-10 items-end"
            : short
              ? "h-9"
              : "h-12",
        )}
        data-flow={flow}
        data-end={end ? "" : undefined}
      >
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-0 left-1/2 -ml-[0.75px] w-[1.5px] origin-top rounded-[1px] motion-safe:animate-[scale-y_420ms_cubic-bezier(0.32,0.72,0.24,1)_both]",
            end ? "bottom-3" : "bottom-0",
            flow === "skipped"
              ? "bg-[repeating-linear-gradient(color-mix(in_srgb,var(--info)_50%,var(--card))_0_3px,transparent_3px_6px)]"
              : activeFlow
                ? "bg-[color-mix(in_srgb,var(--info)_72%,var(--card))]"
                : "bg-[color-mix(in_srgb,var(--info)_50%,var(--card))]",
          )}
          style={{ animationDelay: `${idx * 45 + 120}ms` }}
        />
        {flow === "running" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 h-[1.5px] w-12 -translate-x-1/2 -translate-y-1/2 rotate-90 rounded-[1px] bg-[linear-gradient(90deg,transparent,var(--info))] bg-[length:38%_100%] bg-no-repeat drop-shadow-[0_0_3px_var(--info)] motion-safe:animate-[shimmer-sweep_1s_cubic-bezier(0.45,0,0.55,1)_infinite] motion-reduce:hidden"
          />
        )}
        {(lane === ROOT || index > 0) && (
          <i
            data-slot="flow-builder-dot"
            className="pointer-events-none absolute -top-[3.5px] left-1/2 z-[2] -ml-[3.5px] size-[7px] rounded-full bg-card shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--info)_50%,var(--card))] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
            style={{ animationDelay: `${idx * 45 + 80}ms` }}
          />
        )}
        <button
          type="button"
          data-slot="flow-builder-plus"
          className={cn(
            "relative z-[1] m-0 grid size-5 cursor-pointer place-items-center rounded-full border-0 bg-card p-0 text-muted-foreground shadow-card transition-[transform,color,opacity,box-shadow] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none",
            "hover:enabled:scale-115 hover:enabled:rotate-90 hover:enabled:text-info hover:enabled:shadow-[0_0_0_1px_color-mix(in_srgb,var(--info)_50%,var(--card)),0_2px_6px_-2px_color-mix(in_srgb,var(--info)_35%,transparent)]",
            "aria-expanded:scale-115 aria-expanded:rotate-90 aria-expanded:text-info aria-expanded:shadow-[0_0_0_1px_color-mix(in_srgb,var(--info)_50%,var(--card)),0_2px_6px_-2px_color-mix(in_srgb,var(--info)_35%,transparent)]",
            "disabled:cursor-default disabled:opacity-0",
            "[@media(hover:none)_and_(pointer:coarse)]:after:absolute [@media(hover:none)_and_(pointer:coarse)]:after:-inset-2.5 [@media(hover:none)_and_(pointer:coarse)]:after:content-['']",
            "forced-colors:border forced-colors:border-[ButtonText]",
            FOCUS_RING,
          )}
          style={{ animationDelay: `${idx * 45 + 200}ms` }}
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={menu?.lane === lane && menu.index === index}
          disabled={running}
          onClick={(e) => openMenu(e, lane, index, label)}
        >
          <Icon name="plus" size={12} />
        </button>
      </div>
    );
  };

  const stepView = (step: FlowStep, lane: string, index: number) => {
    const st = flowOf(step.id);
    const isTrigger = lane === ROOT && index === 0;
    const sel = selected === step.id;
    const t = times.current[step.id];
    const ms = t ? (t.end ?? performance.now()) - t.start : null;
    const tag =
      st === "running"
        ? "Running"
        : st === "done"
          ? "Passed"
          : st === "failed"
            ? "Failed"
            : st === "skipped"
              ? "Skipped"
              : KIND[isTrigger ? "trigger" : step.kind];
    const dimmed = Boolean(selected && !running && !sel);
    return (
      <div
        data-slot="flow-builder-step"
        className={cn(
          "relative w-[var(--flbc-w)] transition-opacity duration-240 ease-out motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:zoom-in-95 motion-safe:blur-in-2 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none",
          dimmed && "opacity-50",
        )}
        data-step={step.id}
        data-kind={isTrigger ? "trigger" : step.kind}
        data-status={st}
        data-selected={sel ? "" : undefined}
        style={{ animationDelay: `${(order.get(step.id) ?? 0) * 45}ms` }}
      >
        <button
          type="button"
          data-slot="flow-builder-card"
          className={cn(
            "group/card m-0 block w-full cursor-pointer rounded-md border-0 bg-transparent p-0 text-start font-[inherit] text-inherit transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] active:scale-[0.985] motion-reduce:transition-none",
            FOCUS_RING,
          )}
          aria-pressed={sel}
          aria-describedby={`${step.id}-st`}
          title={step.detail ? `${step.title} – ${step.detail}` : step.title}
          onClick={() => select(sel ? null : step.id)}
          onKeyDown={(e) => onCardKey(e, step.id)}
        >
          <span
            data-slot="flow-builder-face"
            className={cn(
              "relative grid h-[92px] gap-1.5 overflow-hidden rounded-[inherit] px-2.5 pt-2.5 pb-[9px] transition-shadow duration-200 ease-out motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
              st === "skipped"
                ? "bg-transparent shadow-[inset_0_0_0_1px_var(--border)]"
                : sel
                  ? "bg-card shadow-[0_0_0_1px_var(--input),0_8px_20px_-8px_rgb(0_0_0/0.2)]"
                  : "bg-card shadow-card group-hover/card:shadow-[0_0_0_0.5px_var(--input),0_2px_6px_-2px_rgb(0_0_0/0.12)]",
            )}
          >
            {st === "running" && <Floor key={`run-${t?.start ?? 0}`} />}
            <span className="relative z-[1] flex h-[30px] min-w-0 items-center gap-2">
              <span
                className={cn(
                  "grid size-6 flex-none place-items-center rounded-[7px]",
                  st === "skipped"
                    ? "bg-transparent text-foreground shadow-[inset_0_0_0_1px_var(--border)]"
                    : isTrigger
                      ? "bg-primary text-primary-foreground shadow-none"
                      : "bg-card text-foreground shadow-card",
                )}
              >
                {step.kind === "agent" ? (
                  <AgentMark id={step.id} busy={st === "running"} />
                ) : (
                  <Icon name={glyphOf(step)} size={14} />
                )}
              </span>
              <span className="grid min-w-0 flex-1">
                <span className="truncate leading-4 font-medium text-foreground" dir="auto">
                  {step.title}
                </span>
                <span
                  className="truncate text-[11px] leading-[14px] text-muted-foreground"
                  dir="auto"
                >
                  {step.detail || KIND[isTrigger ? "trigger" : step.kind]}
                </span>
              </span>
              <span
                data-slot="flow-builder-tag"
                className={tagVariants({ tone: st ?? "idle" })}
                data-tone={st}
                id={`${step.id}-st`}
                key={tag}
              >
                {st === "running" ? (
                  <span className="size-2.5 rounded-full border-[1.5px] border-[color-mix(in_srgb,currentColor_25%,transparent)] border-t-current motion-safe:animate-[spin_700ms_linear_infinite]" />
                ) : st === "done" ? (
                  <Icon name="check" size={11} />
                ) : st === "failed" ? (
                  <Icon name="close" size={11} />
                ) : null}
                {tag}
              </span>
            </span>
            <span
              className={cn(
                "relative z-[1] truncate text-[12px] leading-4",
                st === "failed"
                  ? "text-destructive"
                  : st === "running"
                    ? "bg-[linear-gradient(90deg,var(--muted-foreground)_0_35%,var(--foreground)_50%,var(--muted-foreground)_65%_100%)] bg-[position:100%_0] bg-[length:260%_100%] bg-clip-text text-transparent [-webkit-text-fill-color:transparent] motion-safe:animate-[shimmer_2s_linear_infinite]"
                    : "text-muted-foreground",
              )}
              data-live={st === "running" ? "" : undefined}
              dir="auto"
            >
              {step.note || fallbackNote(step, isTrigger)}
            </span>
            <span
              className="relative z-[1] grid h-3.5 grid-cols-[minmax(0,1fr)_auto] items-center gap-2"
              aria-hidden="true"
            >
              <span
                className="relative h-[3px] overflow-hidden rounded-[2px] bg-muted"
                data-tone={st}
              >
                <i
                  className={cn(
                    "absolute inset-0 origin-left rounded-[inherit] transition-[transform,background-color] duration-500 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                    st === "running"
                      ? "scale-x-100 bg-[linear-gradient(90deg,transparent,var(--info)_50%,transparent)] bg-[length:50%_100%] bg-no-repeat motion-safe:animate-[shimmer-sweep_1.1s_ease-in-out_infinite]"
                      : st === "done"
                        ? "scale-x-100 bg-[color-mix(in_srgb,var(--info)_65%,var(--card))]"
                        : st === "failed"
                          ? "scale-x-100 bg-destructive"
                          : "scale-x-0 bg-info",
                  )}
                />
              </span>
              <span className="min-w-[22px] text-end text-[11px] leading-[14px] text-muted-foreground tabular-nums">
                {ms !== null ? took(ms) : st === "skipped" ? "–" : st ? "" : "–"}
              </span>
            </span>
          </span>
        </button>
        {sel && !running && !(isTrigger && steps.length > 1) && (
          <button
            type="button"
            data-slot="flow-builder-remove"
            className={cn(
              "absolute -top-2 -end-2 z-[2] m-0 grid size-[22px] cursor-pointer place-items-center rounded-full border-0 bg-popover p-0 text-muted-foreground shadow-float transition-colors duration-150 ease-out hover:text-destructive motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:transition-none",
              "[@media(hover:none)_and_(pointer:coarse)]:after:absolute [@media(hover:none)_and_(pointer:coarse)]:after:-inset-1.5 [@media(hover:none)_and_(pointer:coarse)]:after:content-['']",
              "forced-colors:border forced-colors:border-[ButtonText]",
              FOCUS_RING,
            )}
            aria-label={`Remove ${step.title}`}
            onClick={() => remove(step.id)}
          >
            <Icon name="trash" size={12} />
          </button>
        )}
      </div>
    );
  };

  const laneView = (list: FlowStep[], lane: string, path?: string): ReactNode => {
    const last = list[list.length - 1];
    return (
      <>
        {list.map((s, i) => (
          <div className="flex flex-col items-center" key={s.id}>
            {(i > 0 || lane !== ROOT) &&
              link(
                lane,
                i,
                i ? `Add a step after ${list[i - 1].title}` : `Add a step at the start of ${path}`,
                s.id,
                false,
                lane !== ROOT && i === 0,
              )}
            {stepView(s, lane, i)}
            {s.paths && (
              <div
                data-slot="flow-builder-fork"
                className="relative pt-[18px]"
                data-flow={flowOf(s.id)}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-1/2 -ml-[0.75px] h-[18px] w-[1.5px] origin-top bg-[color-mix(in_srgb,var(--info)_50%,var(--card))] motion-safe:animate-[scale-y_300ms_cubic-bezier(0.32,0.72,0.24,1)_both]"
                  style={{ animationDelay: `${(order.get(s.id) ?? 0) * 45 + 120}ms` }}
                />
                <i
                  data-slot="flow-builder-dot"
                  className="pointer-events-none absolute -top-[3.5px] left-1/2 z-[2] -ml-[3.5px] size-[7px] rounded-full bg-card shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--info)_50%,var(--card))] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
                  style={{ animationDelay: `${(order.get(s.id) ?? 0) * 45 + 80}ms` }}
                />
                <div className="flex items-start">
                  {s.paths.map((p, k) => {
                    const isFirst = k === 0;
                    const isLast = k === s.paths!.length - 1;
                    const laneSkipped = status[p.id] === "skipped";
                    return (
                      <div
                        data-slot="flow-builder-lane"
                        className={cn(
                          "relative flex flex-col items-center px-3.5 pt-[18px] transition-opacity duration-300 ease-out @max-[480px]/flbc:px-2 motion-reduce:transition-none",
                          laneSkipped && "opacity-50",
                        )}
                        key={p.id}
                        data-skipped={laneSkipped ? "" : undefined}
                      >
                        {!isFirst && (
                          <span
                            aria-hidden="true"
                            className={cn(
                              "pointer-events-none absolute top-0 start-0 h-[18px] border-t-[1.5px] border-[color-mix(in_srgb,var(--info)_50%,var(--card))]",
                              isLast
                                ? "end-[calc(50%-0.75px)] rounded-se-[10px] border-e-[1.5px]"
                                : "end-1/2",
                            )}
                          />
                        )}
                        {!(isLast && !isFirst) && (
                          <span
                            aria-hidden="true"
                            className={cn(
                              "pointer-events-none absolute top-0 start-[calc(50%-0.75px)] end-0 h-[18px] border-s-[1.5px] border-[color-mix(in_srgb,var(--info)_50%,var(--card))]",
                              isFirst && "rounded-ss-[10px]",
                              !isLast && "border-t-[1.5px]",
                            )}
                          />
                        )}
                        <span
                          data-slot="flow-builder-path"
                          className={cn(
                            "relative z-[1] max-w-[calc(var(--flbc-w)-48px)] truncate rounded-full bg-info-soft px-[7px] text-[11px] leading-[18px] font-medium text-info motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:duration-300 motion-safe:delay-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
                            laneSkipped && "line-through",
                          )}
                          title={p.label || `Path ${k + 1}`}
                          dir="auto"
                        >
                          {p.label || `Path ${k + 1}`}
                        </span>
                        {laneView(p.steps, p.id, p.label || `Path ${k + 1}`)}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ))}
        {(!last || !last.paths) &&
          (lane !== ROOT || last) &&
          link(
            lane,
            list.length,
            last ? `Add a step after ${last.title}` : `Add a step to ${path}`,
            undefined,
            true,
            lane !== ROOT && list.length === 0,
          )}
      </>
    );
  };

  const note = running
    ? { tone: "info" as const, badge: "Running", text: busy ? busy.title : "" }
    : failed
      ? { tone: "alert" as const, badge: "Failed", text: `at ${failed.title}` }
      : finished
        ? { tone: "ok" as const, badge: "Passed", text: `${count(ran, "step")} ran` }
        : null;

  return (
    <section
      ref={root}
      data-slot="flow-builder"
      className={cn(
        "@container/flbc relative box-border flex w-full min-w-0 flex-col font-sans text-[13px] leading-5 text-muted-foreground antialiased",
        className,
      )}
      aria-label={name}
      data-selecting={selected && !running ? "" : undefined}
      data-running={running ? "" : undefined}
      onKeyDown={onRootKey}
    >
      <header
        data-slot="flow-builder-head"
        className="mb-1 flex min-h-8 items-center justify-between gap-3"
      >
        <div className="flex min-w-0 items-baseline gap-2">
          <h3
            className="m-0 min-w-0 truncate text-[13px] font-medium text-foreground"
            title={name}
            dir="auto"
          >
            {name}
          </h3>
          <span className="flex-none text-[12px] text-muted-foreground tabular-nums" dir="auto">
            {count(all.length, "step")}
          </span>
        </div>
        {running && onStop ? (
          <button
            type="button"
            data-slot="flow-builder-run"
            className={cn(
              "m-0 inline-flex h-7 flex-none cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-card pe-2.5 ps-2 font-[inherit] text-[12.5px] font-medium text-foreground shadow-card transition-[background-color,opacity,transform] duration-150 ease-[cubic-bezier(0.32,0.72,0.24,1)] hover:enabled:bg-muted active:enabled:scale-[0.97] disabled:cursor-default disabled:opacity-40 [@media(hover:none)_and_(pointer:coarse)]:h-9 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]",
              FOCUS_RING,
            )}
            onClick={onStop}
          >
            <IconStop />
            Stop
          </button>
        ) : (
          <button
            type="button"
            data-slot="flow-builder-run"
            className={cn(
              "m-0 inline-flex h-7 flex-none cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-primary pe-2.5 ps-2 font-[inherit] text-[12.5px] font-medium text-primary-foreground shadow-none transition-[background-color,opacity,transform] duration-150 ease-[cubic-bezier(0.32,0.72,0.24,1)] hover:enabled:opacity-[0.88] active:enabled:scale-[0.97] disabled:cursor-default disabled:opacity-40 [@media(hover:none)_and_(pointer:coarse)]:h-9 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]",
              FOCUS_RING,
            )}
            data-solid=""
            disabled={running || all.length < 2 || !onRun}
            onClick={onRun}
          >
            <Icon name="play" size={13} />
            {running ? "Running…" : "Run test"}
          </button>
        )}
      </header>

      <div
        ref={canvas}
        data-slot="flow-builder-canvas"
        className="relative cursor-grab overflow-auto overscroll-contain no-scrollbar [mask-image:linear-gradient(transparent,#000_20px,#000_calc(100%-20px),transparent),linear-gradient(90deg,transparent,#000_16px,#000_calc(100%-16px),transparent)] [mask-composite:intersect] [-webkit-mask-composite:source-in] data-[panning]:cursor-grabbing data-[panning]:select-none"
        style={{ height }}
        role="group"
        aria-label="Workflow steps"
        onPointerDown={onPanDown}
        onPointerMove={onPanMove}
        onPointerUp={onPanUp}
        onPointerCancel={onPanUp}
        onScroll={() => menu && closeMenu(false)}
      >
        <div
          data-slot="flow-builder-flow"
          className="flex min-w-full w-max flex-col items-center px-4 pt-6 pb-7 [--flbc-w:256px] @max-[480px]/flbc:px-2 @max-[480px]/flbc:pt-5 @max-[480px]/flbc:pb-6 @max-[480px]/flbc:[--flbc-w:216px]"
        >
          {steps.length ? (
            laneView(steps, ROOT)
          ) : (
            <button
              type="button"
              data-slot="flow-builder-start"
              className={cn(
                "m-0 flex h-16 w-[var(--flbc-w)] cursor-pointer items-center gap-2.5 rounded-md border border-dashed border-input bg-transparent pe-3 ps-2.5 text-start font-[inherit] text-muted-foreground transition-[background-color,border-color] duration-150 hover:border-[color-mix(in_srgb,var(--info)_50%,var(--card))] hover:bg-card motion-reduce:transition-none",
                FOCUS_RING,
              )}
              aria-haspopup="menu"
              aria-expanded={!!menu}
              onClick={(e) => openMenu(e, ROOT, 0, "Add a trigger", true)}
            >
              <span className="grid size-6 flex-none place-items-center rounded-[7px] bg-card text-foreground shadow-card">
                <Icon name="plus" size={14} />
              </span>
              <span className="grid min-w-0 flex-1">
                <span className="truncate leading-4 font-medium text-foreground">
                  Add a trigger
                </span>
                <span className="truncate text-[11px] leading-[14px] text-muted-foreground">
                  What starts this workflow
                </span>
              </span>
            </button>
          )}
        </div>
      </div>

      <footer
        data-slot="flow-builder-foot"
        className="mt-1 flex h-8 items-center justify-between gap-2 text-[12px] text-muted-foreground"
        role="status"
        aria-live="polite"
      >
        {removed && !running ? (
          <>
            <span className="flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap motion-safe:animate-[fade-in_240ms_ease_both] [&_b]:truncate [&_b]:font-medium [&_b]:text-foreground">
              Removed <b>{removed}</b>
            </span>
            <button
              type="button"
              data-slot="flow-builder-undo"
              className={cn(
                "m-0 inline-flex h-[26px] flex-none cursor-pointer items-center gap-[5px] rounded-sm border-0 bg-card pe-[9px] ps-[7px] font-[inherit] text-[12px] font-medium text-foreground shadow-card transition-colors duration-150 hover:bg-muted [@media(hover:none)_and_(pointer:coarse)]:h-9 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]",
                FOCUS_RING,
              )}
              onClick={undo}
            >
              <Icon name="undo" size={13} />
              Undo
            </button>
          </>
        ) : note ? (
          <span
            className="flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap motion-safe:animate-[fade-in_240ms_ease_both]"
            key={note.badge}
          >
            <span className={pillVariants({ tone: note.tone })} data-tone={note.tone}>
              {note.badge}
            </span>
            <span className="min-w-0 truncate">{note.text}</span>
          </span>
        ) : (
          <span
            className={cn(
              "flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap motion-safe:animate-[fade-in_240ms_ease_both] [&_kbd]:me-0.5 [&_kbd]:inline-block [&_kbd]:min-w-[18px] [&_kbd]:rounded-[4px] [&_kbd]:bg-card [&_kbd]:px-1 [&_kbd]:text-center [&_kbd]:font-[inherit] [&_kbd]:text-[11px] [&_kbd]:leading-4 [&_kbd]:shadow-card",
              selected && "[@media(hover:none)_and_(pointer:coarse)]:hidden",
            )}
            data-keys={selected ? "" : undefined}
          >
            {selected ? (
              <>
                <kbd>⌥</kbd>
                <kbd>↑↓</kbd> moves · <kbd>⌫</kbd> removes · <kbd>Esc</kbd> deselects
              </>
            ) : steps.length ? (
              "Add steps with the + on each line"
            ) : (
              "Start with what sets it off"
            )}
          </span>
        )}
      </footer>

      {menu && (
        <div
          ref={menuRef}
          data-slot="flow-builder-menu"
          className={cn(
            "absolute z-10 grid max-h-[300px] w-[min(248px,calc(100%-16px))] overflow-y-auto rounded-lg bg-popover p-1 shadow-float [scrollbar-width:thin] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]",
            menu.up
              ? "origin-bottom motion-safe:slide-in-from-bottom-1"
              : "origin-top motion-safe:slide-in-from-top-1",
          )}
          role="menu"
          aria-label={menu.trigger ? "Add a trigger" : menu.label}
          data-up={menu.up ? "" : undefined}
          style={{
            left: menu.x,
            maxHeight: menu.max,
            [menu.up ? "bottom" : "top"]: menu.up ? `calc(100% - ${menu.y}px)` : menu.y,
          }}
          onKeyDown={onMenuKey}
        >
          {(menu.trigger ? triggers : templates).map((t) => (
            <button
              type="button"
              role="menuitem"
              key={`${t.kind}-${t.title}`}
              className="m-0 flex min-h-10 cursor-pointer items-center gap-2.5 rounded-sm border-0 bg-transparent px-2 py-1 text-start font-[inherit] text-inherit transition-colors duration-120 hover:bg-foreground/5 focus-visible:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 [@media(hover:none)_and_(pointer:coarse)]:min-h-11 motion-safe:animate-[fade-in_200ms_ease_both] motion-reduce:transition-none"
              onClick={() => {
                closeMenu(false);
                add(menu.lane, menu.index, t);
              }}
            >
              <span className="grid size-6 flex-none place-items-center rounded-[7px] bg-card text-foreground shadow-card">
                {t.kind === "agent" ? <AgentMark id={t.title} /> : <Icon name={glyphOf(t)} />}
              </span>
              <span className="grid min-w-0">
                <span className="truncate text-[13px] leading-[18px] text-foreground">
                  {t.title}
                </span>
                {t.detail && (
                  <span className="truncate text-[11px] leading-[14px] text-muted-foreground">
                    {t.detail}
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
