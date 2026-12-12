"use client";
import { useSchedule } from "../internal/use-schedule";

import { useRef, useState } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type NoticePattern = "orbit" | "grid" | "rays";

export type Notice = {
  id: string;
  badge?: string;
  title: string;
  text: string;
  action?: { label: string; href?: string; onClick?: () => void; external?: boolean };
  pattern?: NoticePattern;
};

export type NotificationStackProps = {
  notices: Notice[];
  onDismiss?: (notice: Notice) => void;
  className?: string;
};

const PEEK = 12;

const cardShadow =
  "shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--foreground)_7%,transparent),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--foreground)_11%,transparent),0_1px_2px_0_rgb(0_0_0/0.4)]";

const actionBtnClass = cn(
  "mt-3 inline-flex min-h-7 max-w-full cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-card px-2.5 py-1 text-start text-[13px] leading-5 font-medium wrap-anywhere text-foreground no-underline transition-[background-color,box-shadow,transform] duration-[150ms] ease-[cubic-bezier(0.22,1,0.36,1)] [-webkit-tap-highlight-color:transparent] has-[svg]:pr-2 hover:shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--foreground)_11%,transparent),0_1px_1px_-1px_rgb(0_0_0/0.12),0_1px_3px_0_rgb(0_0_0/0.07)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring active:scale-[0.97] motion-reduce:transition-none dark:bg-foreground/[0.04] dark:hover:shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--foreground)_16%,transparent),0_1px_2px_0_rgb(0_0_0/0.4)] [&_svg]:flex-none [&_svg]:text-muted-foreground/80 [@media(pointer:coarse)]:min-h-9 [@media(pointer:coarse)]:px-3.5 [@media(pointer:coarse)]:py-2 [@media(pointer:coarse)]:has-[svg]:pr-3",
  cardShadow,
);

export function NotificationStack({ notices, onDismiss, className }: NotificationStackProps) {
  const schedule = useSchedule();

  const [items, setItems] = useState(notices);
  const [leaving, setLeaving] = useState<Set<string>>(new Set());
  const removed = useRef(new Set<string>());
  const [given, setGiven] = useState(notices);
  if (notices !== given) {
    setGiven(notices);
    setItems(notices.filter((n) => !removed.current.has(n.id)));
  }
  const [heights, setHeights] = useState<Record<string, number>>({});
  const refs = useRef(new Map<string, HTMLElement>());

  const visible = items.filter((n) => !leaving.has(n.id));
  const behind = Math.min(visible.length - 1, 2);

  useLayoutEffect(() => {
    const measure = () => {
      const next: Record<string, number> = {};
      refs.current.forEach(
        (el, id) => (next[id] = el.scrollHeight + el.offsetHeight - el.clientHeight),
      );
      setHeights(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    refs.current.forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [items]);

  const dismiss = (notice: Notice) => {
    setLeaving((s) => new Set(s).add(notice.id));
    onDismiss?.(notice);
    schedule.delay(() => {
      removed.current.add(notice.id);
      setItems((list) => list.filter((n) => n.id !== notice.id));
      setLeaving((s) => {
        const next = new Set(s);
        next.delete(notice.id);
        return next;
      });
    }, 320);
  };

  const front = visible[0] ? (heights[visible[0].id] ?? 0) : 0;

  return (
    <section
      data-slot="notification-stack"
      className={cn(
        "@container relative box-border w-full max-w-[380px] text-left font-sans text-[13px] leading-5 font-normal text-foreground antialiased transition-[height] duration-[460ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        className,
      )}
      aria-label="Notifications"
      style={{ height: visible.length ? front + behind * PEEK : 0 }}
    >
      {items.map((notice) => {
        const i = visible.findIndex((n) => n.id === notice.id);
        const gone = i === -1;
        const depth = Math.max(0, i);

        if (!gone && depth > 3) return null;
        const isBehind = !gone && depth > 0;

        const y =
          gone || depth === 0
            ? 0
            : front - Math.min(heights[notice.id] ?? front, front) + Math.min(depth, 2) * PEEK;
        const scale = gone ? 1 : 1 - Math.min(depth, 2) * 0.05;
        return (
          <article
            key={notice.id}
            ref={(el) => {
              if (el) refs.current.set(notice.id, el);
              else refs.current.delete(notice.id);
            }}
            data-slot="notification-stack-card"
            data-depth={gone ? undefined : depth}
            data-leaving={gone || undefined}
            aria-labelledby={`${notice.id}-title`}
            aria-hidden={isBehind || undefined}
            inert={isBehind || gone}
            className={cn(
              "absolute inset-x-0 top-0 origin-bottom overflow-hidden rounded-lg bg-card [&>*]:transition-opacity [&>*]:duration-[260ms] [&>*]:ease-out motion-reduce:[&>*]:transition-none",
              cardShadow,
              gone
                ? "opacity-0 motion-safe:[transition:transform_320ms_cubic-bezier(0.22,1,0.36,1),opacity_240ms_ease]"
                : "motion-safe:[transition:transform_460ms_cubic-bezier(0.22,1,0.36,1),opacity_300ms_ease,box-shadow_300ms_ease]",
              (gone || depth !== 0) && "[&>*]:opacity-0",
            )}
            style={{
              zIndex: gone ? 10 : 10 - depth,
              transform: gone
                ? "translateX(40px) scale(0.98)"
                : `translateY(${y}px) scale(${scale})`,
              opacity: depth > 2 ? 0 : undefined,
              maxHeight: isBehind && front ? front : undefined,
            }}
          >
            <Pattern kind={notice.pattern ?? "orbit"} />
            <div
              data-slot="notification-stack-body"
              className="relative pt-3 pr-3 pb-4 pl-4 @max-[340px]:pt-2.5 @max-[340px]:pr-2.5 @max-[340px]:pb-3.5 @max-[340px]:pl-3.5"
            >
              <div
                data-slot="notification-stack-header"
                className="mb-2 flex min-h-7 items-center justify-between gap-2"
              >
                {notice.badge ? (
                  <span
                    data-slot="notification-stack-badge"
                    className="min-w-0 truncate rounded-[5px] bg-foreground/[0.06] px-1.5 py-0.5 text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground uppercase dark:bg-foreground/[0.08]"
                    dir="auto"
                    title={notice.badge}
                  >
                    {notice.badge}
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  data-slot="notification-stack-close"
                  className="m-0 grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground/80 transition-[background-color,color] duration-[140ms] ease-out [-webkit-tap-highlight-color:transparent] hover:bg-foreground/[0.03] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none dark:hover:bg-foreground/[0.04] [@media(pointer:coarse)]:-my-1 [@media(pointer:coarse)]:-mr-1 [@media(pointer:coarse)]:size-9"
                  aria-label={`Dismiss ${notice.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    dismiss(notice);
                  }}
                >
                  <CloseIcon />
                </button>
              </div>
              <h3
                id={`${notice.id}-title`}
                data-slot="notification-stack-title"
                className="m-0 pr-1 text-start text-[15px] leading-6 font-medium wrap-anywhere text-foreground"
                dir="auto"
              >
                {notice.title}
              </h3>
              <p
                data-slot="notification-stack-text"
                className="mt-0.5 mb-0 max-w-[38ch] pr-1 text-start text-[13px] leading-5 wrap-anywhere whitespace-pre-line text-muted-foreground @max-[340px]:max-w-none"
                dir="auto"
              >
                {notice.text}
              </p>
              {notice.action &&
                (notice.action.href ? (
                  <a
                    data-slot="notification-stack-action"
                    className={actionBtnClass}
                    dir="auto"
                    href={notice.action.href}
                    onClick={notice.action.onClick}
                    {...(notice.action.external ? { target: "_blank", rel: "noreferrer" } : {})}
                  >
                    {notice.action.label}
                    {notice.action.external && <ArrowIcon />}
                  </a>
                ) : (
                  <button
                    type="button"
                    data-slot="notification-stack-action"
                    className={actionBtnClass}
                    dir="auto"
                    onClick={notice.action.onClick}
                  >
                    {notice.action.label}
                  </button>
                ))}
            </div>
          </article>
        );
      })}
    </section>
  );
}

function Pattern({ kind }: { kind: NoticePattern }) {
  return (
    <svg
      data-slot="notification-stack-pattern"
      className="pointer-events-none absolute top-0 right-0 h-[160px] w-[220px] flex-none stroke-foreground/[0.07] stroke-[0.75] [-webkit-mask-image:radial-gradient(120%_110%_at_100%_0%,#000_20%,transparent_70%)] [mask-image:radial-gradient(120%_110%_at_100%_0%,#000_20%,transparent_70%)]"
      viewBox="0 0 220 160"
      fill="none"
      aria-hidden="true"
    >
      {kind === "orbit" && (
        <>
          <circle cx="190" cy="10" r="46" />
          <circle cx="190" cy="10" r="86" />
          <circle cx="190" cy="10" r="128" />
          <path d="M60 160 220 0M0 58h220M150 0v160" />
          <circle cx="150" cy="58" r="3.5" className="fill-info stroke-none" />
        </>
      )}
      {kind === "grid" && (
        <>
          {[30, 60, 90, 120, 150, 180, 210].map((x) => (
            <path key={`x${x}`} d={`M${x} 0v160`} />
          ))}
          {[20, 50, 80, 110, 140].map((y) => (
            <path key={`y${y}`} d={`M0 ${y}h220`} />
          ))}
          <rect x="150" y="50" width="30" height="30" className="fill-info/8 dark:fill-info/12" />
          <circle cx="180" cy="50" r="3.5" className="fill-info stroke-none" />
        </>
      )}
      {kind === "rays" && (
        <>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <path
              key={i}
              d={`M210 6 L${210 - Math.cos((i * Math.PI) / 16) * 230} ${6 + Math.sin((i * Math.PI) / 16) * 230}`}
            />
          ))}
          <path d="M120 6a90 90 0 0 0 90 90" />
          <circle cx="146" cy="70" r="3.5" className="fill-info stroke-none" />
        </>
      )}
    </svg>
  );
}

const CloseIcon = () => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.1"
    strokeLinecap="round"
    aria-hidden="true"
    className="flex-none"
  >
    <path d="m4 4 8 8M12 4l-8 8" />
  </svg>
);

const ArrowIcon = () => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="flex-none"
  >
    <path d="M5 11 11 5M6 5h5v5" />
  </svg>
);
