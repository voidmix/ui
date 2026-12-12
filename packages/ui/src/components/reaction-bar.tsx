"use client";
import { useSchedule } from "../internal/use-schedule";

import { useRef, useState, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type ReactionKey = "like" | "comment" | "repost" | "share";

export type ReactionState = { count: number; active?: boolean };

export type ReactionBarProps = {
  reactions?: Partial<Record<ReactionKey, ReactionState>>;
  onReact?: (key: ReactionKey, state: Required<ReactionState>) => void;
  actions?: ReactionKey[];
  className?: string;
};

const labels: Record<ReactionKey, [string, string]> = {
  like: ["Like", "likes"],
  comment: ["Comment", "comments"],
  repost: ["Repost", "reposts"],
  share: ["Share", "shares"],
};

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const exact = new Intl.NumberFormat("en");
const short = (n: number) =>
  n >= 10_000 && n < 1_000_000 ? compact.format(Math.round(n / 1000) * 1000) : compact.format(n);

const clean = (n: unknown) =>
  typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;

export function ReactionBar({
  reactions = {},
  onReact,
  actions: actionsProp = ["like", "comment", "repost", "share"],
  className,
}: ReactionBarProps) {
  const actions = (Array.isArray(actionsProp) ? actionsProp : []).filter(
    (k, i, all) => k in labels && all.indexOf(k) === i,
  );
  const [state, setState] = useState(
    () =>
      Object.fromEntries(
        (Object.keys(labels) as ReactionKey[]).map((k) => [
          k,
          { count: clean(reactions?.[k]?.count), active: reactions?.[k]?.active === true },
        ]),
      ) as Record<ReactionKey, Required<ReactionState>>,
  );
  const [popped, setPopped] = useState<Record<string, number>>({});

  const toggle = (key: ReactionKey) => {
    const cur = state[key];
    const next = { active: !cur.active, count: Math.max(0, cur.count + (cur.active ? -1 : 1)) };
    setState((s) => ({ ...s, [key]: next }));
    setPopped((p) => ({ ...p, [key]: (p[key] ?? 0) + 1 }));
    onReact?.(key, next);
  };

  if (!actions.length) return null;

  return (
    <div
      data-slot="reaction-bar"
      className={cn(
        "inline-flex max-w-full flex-wrap items-center gap-1 font-sans text-[13px] leading-5 font-medium text-muted-foreground antialiased [@media(hover:none)_and_(pointer:coarse)]:gap-1.5",
        className,
      )}
      role="group"
      aria-label="Reactions"
    >
      {actions.map((key) => {
        const { count, active } = state[key];
        const [verb, noun] = labels[key];
        const popCount = popped[key] ?? 0;
        return (
          <button
            key={key}
            type="button"
            data-slot="reaction-bar-item"
            data-kind={key}
            aria-pressed={active}
            aria-label={`${verb}${count ? `, ${exact.format(count)} ${count === 1 ? noun.slice(0, -1) : noun}` : ""}`}
            title={count >= 1000 ? `${exact.format(count)} ${noun}` : undefined}
            onClick={() => toggle(key)}
            className={cn(
              "group/btn relative m-0 inline-flex h-7 flex-none cursor-pointer items-center rounded-sm border-0 px-2 transition-[background-color,box-shadow,color] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9 [@media(hover:none)_and_(pointer:coarse)]:px-2.5",
              active
                ? "bg-info/8 text-info shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--info)_35%,transparent)] hover:bg-info/8 hover:text-info dark:bg-info/14 dark:shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--info)_40%,transparent)] dark:hover:bg-info/14 dark:hover:text-info"
                : "bg-transparent text-muted-foreground shadow-[inset_0_0_0_0.5px_var(--border)] hover:bg-foreground/[0.03] hover:text-foreground dark:hover:bg-foreground/[0.04]",
            )}
          >
            <span
              data-slot="reaction-bar-icon"
              key={popCount}
              data-pop={popCount ? true : undefined}
              className={cn(
                "grid size-4 flex-none place-items-center transition-colors duration-150 ease-out motion-reduce:transition-none",
                active ? "text-info" : "text-muted-foreground/80 group-hover/btn:text-foreground",
                popCount > 0 &&
                  "motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.65,0,0.35,1)] motion-safe:fill-mode-both",
              )}
            >
              {icons[key]}
            </span>
            <Count value={count} />
          </button>
        );
      })}
    </div>
  );
}

function Count({ value }: { value: number }) {
  const schedule = useSchedule();

  const text = value > 0 ? short(value) : "";
  const outer = useRef<HTMLSpanElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    o.style.width = `${i.offsetWidth}px`;
    if (first.current) {
      first.current = false;
      schedule.frame(() => o.setAttribute("data-smooth", ""));
    }
  }, [text]);

  return (
    <span
      data-slot="reaction-bar-count"
      ref={outer}
      aria-hidden="true"
      className="inline-block h-5 w-0 overflow-hidden motion-safe:data-[smooth]:transition-[width] motion-safe:data-[smooth]:duration-[400ms] motion-safe:data-[smooth]:ease-[cubic-bezier(0.85,0,0.15,1)]"
    >
      <span
        data-slot="reaction-bar-digits"
        ref={inner}
        className="inline-flex ps-1.5 pe-0.5 leading-5 whitespace-nowrap tabular-nums empty:p-0"
      >
        {text.split("").map((d, i) => (
          <span
            key={`${text.length - i}-${d}`}
            className="inline-block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:duration-[400ms] motion-safe:ease-[cubic-bezier(0.85,0,0.15,1)] motion-safe:fill-mode-both"
          >
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

const Svg = ({ children }: { children: ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    width="16"
    height="16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.65"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block flex-none"
  >
    {children}
  </svg>
);

const fillPathClass =
  "fill-transparent transition-[fill] duration-150 ease-out group-aria-pressed/btn:fill-current motion-reduce:transition-none";

const icons: Record<ReactionKey, ReactNode> = {
  like: (
    <Svg>
      <path
        className={fillPathClass}
        d="M19.46 4c-2.68-1.65-5.02-.99-6.43.07-.57.43-.86.65-1.03.65s-.46-.22-1.03-.65C9.56 3.01 7.22 2.35 4.54 4 1.02 6.15.22 13.27 8.34 19.28 9.89 20.43 10.66 21 12 21s2.11-.57 3.66-1.72C23.78 13.27 22.98 6.15 19.46 4Z"
      />
    </Svg>
  ),
  comment: (
    <Svg>
      <path
        className={fillPathClass}
        d="M12 21.5c5.52 0 10-4.25 10-9.5S17.52 2.5 12 2.5 2 6.75 2 12c0 1.36.3 2.65.84 3.82.15.31.2.66.1 1l-.6 2.23a1.08 1.08 0 0 0 1.6 1.59l2.22-.6c.34-.09.69-.04 1 .1 1.17.55 2.46.86 4.84.86Z"
      />
    </Svg>
  ),
  repost: (
    <Svg>
      <path d="M16.5 3.5 19 6l-2.5 2.5" />
      <path d="M19 6H8a4 4 0 0 0-4 4v1" />
      <path d="M7.5 20.5 5 18l2.5-2.5" />
      <path d="M5 18h11a4 4 0 0 0 4-4v-1" />
    </Svg>
  ),
  share: (
    <Svg>
      <path d="M21 3 10.5 13.5" />
      <path d="M21 3 14.6 20.6a.5.5 0 0 1-.93.05L10.5 13.5 3.35 10.33a.5.5 0 0 1 .05-.93Z" />
    </Svg>
  ),
};
