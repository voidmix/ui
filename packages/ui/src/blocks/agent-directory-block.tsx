"use client";

import { useEffect, useState, type CSSProperties, type KeyboardEvent } from "react";
import { cn } from "../lib/utils";

export type GalleryItem = {
  id: string;
  name: string;
  description: string;

  colors: [string, string];

  trigger: string;

  steps: string[];

  skills: string[];

  guardrail: string;
};

export type AgentDirectoryBlockProps = {
  title?: string;
  subtitle?: string;
  items?: GalleryItem[];

  defaultIndex?: number;
  className?: string;
};

const defaultItems: GalleryItem[] = [
  {
    id: "triage",
    name: "Support triage",
    description: "Sorts new tickets by urgency and routes them to the right team.",
    colors: ["#a651f0", "#e9dafa"],
    trigger: "Ticket created",
    steps: [
      "Read the ticket and detect the product area.",
      "Set priority from customer plan and sentiment.",
      "Assign the team and post a summary in the thread.",
    ],
    skills: ["Classify ticket", "Summarize thread"],
    guardrail: "Cannot close tickets",
  },
  {
    id: "enrich",
    name: "Lead enrichment",
    description: "Fills in company data for every new lead before sales picks it up.",
    colors: ["#4fb0fe", "#c7e6ff"],
    trigger: "Lead added",
    steps: [
      "Look up the company by email domain.",
      "Add size, industry and location to the record.",
      "Score the lead and notify the owner above 80.",
    ],
    skills: ["Find company", "Score lead"],
    guardrail: "Cannot change lead owner",
  },
  {
    id: "recap",
    name: "Meeting recap",
    description: "Turns call transcripts into notes, decisions and next steps.",
    colors: ["#ee3e9e", "#fad0e7"],
    trigger: "Call ended",
    steps: [
      "Pull the transcript from the recording.",
      "Write a short recap with decisions and owners.",
      "Create follow-up tasks and share the notes.",
    ],
    skills: ["Write recap", "Create tasks"],
    guardrail: "Cannot email external guests",
  },
  {
    id: "churn",
    name: "Churn watch",
    description: "Spots accounts that go quiet and suggests a save play.",
    colors: ["#f28a2e", "#fed7aa"],
    trigger: "Usage drops 30%",
    steps: [
      "Compare weekly usage against the last quarter.",
      "Check open tickets and recent NPS answers.",
      "Draft a check-in for the account manager.",
    ],
    skills: ["Read usage", "Draft check-in"],
    guardrail: "Cannot offer discounts",
  },
  {
    id: "onboard",
    name: "Onboarding coach",
    description: "Guides new customers through setup and nudges when they get stuck.",
    colors: ["#13b3a0", "#d6f1ee"],
    trigger: "Workspace created",
    steps: [
      "Send a welcome note with the first three steps.",
      "Watch for steps that stay open for two days.",
      "Offer a short call when setup stalls.",
    ],
    skills: ["Send nudge", "Book call"],
    guardrail: "Cannot change billing",
  },
  {
    id: "review",
    name: "Content review",
    description: "Checks drafts for tone, claims and brand terms before they ship.",
    colors: ["#4fb0fe", "#e0f1ff"],
    trigger: "Draft submitted",
    steps: [
      "Check tone against the brand guide.",
      "Flag claims that need a source.",
      "Suggest fixes inline and tag the author.",
    ],
    skills: ["Check tone", "Flag claims"],
    guardrail: "Cannot publish",
  },
  {
    id: "release",
    name: "Release notes",
    description: "Writes customer-facing notes from merged pull requests.",
    colors: ["#a651f0", "#e6d4fa"],
    trigger: "Release tagged",
    steps: [
      "Collect merged pull requests since the last tag.",
      "Group them into features, fixes and changes.",
      "Draft notes in plain language for review.",
    ],
    skills: ["Group changes", "Write notes"],
    guardrail: "Cannot post without review",
  },
];

const MOVE = 620;

const ROOT_CLASS =
  "@container/agc box-border overflow-hidden py-2 font-sans text-[13px] leading-5 text-foreground antialiased tabular-nums";

const HEAD_CLASS = "mx-auto mb-8 max-w-[560px] px-5 text-center @max-[760px]/agc:mb-6";
const HEAD_TITLE_CLASS =
  "m-0 text-[24px] leading-8 font-medium tracking-[-0.24px] text-foreground text-balance wrap-anywhere";
const HEAD_SUBTITLE_CLASS =
  "mt-1 mb-0 text-[13px] leading-5 text-muted-foreground text-balance wrap-anywhere";

const ARROW_BTN_CLASS =
  "m-0 grid size-7 cursor-pointer place-items-center rounded-sm border border-border/70 bg-card p-0 font-[inherit] text-foreground shadow-xs transition-[box-shadow,transform] duration-160 ease-in-out [-webkit-tap-highlight-color:transparent] hover:shadow-card active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-10 [@media(pointer:coarse)]:rounded-md forced-colors:border-[ButtonText]";

export function AgentDirectoryBlock({
  title = "Agents that run your playbook",
  subtitle = "Give each agent its steps, tools and limits – then let it work inside the tools your team already uses.",
  items = defaultItems,
  defaultIndex,
  className,
}: AgentDirectoryBlockProps) {
  const n = items.length;

  const start =
    defaultIndex !== undefined && defaultIndex >= 0 && defaultIndex < n
      ? Math.floor(defaultIndex)
      : Math.floor(n / 2);

  const [pos, setPos] = useState(n + start);
  const [snap, setSnap] = useState(false);
  const active = n ? ((pos % n) + n) % n : 0;
  const current = items[active];
  const strip = [...items, ...items, ...items];

  useEffect(() => {
    if (!n || (pos >= n && pos < 2 * n)) return;
    const t = window.setTimeout(() => {
      setSnap(true);
      setPos((p) => (p < n ? p + n : p - n));
    }, MOVE + 40);
    return () => window.clearTimeout(t);
  }, [pos, n]);

  useEffect(() => {
    if (!snap) return;

    let raf = requestAnimationFrame(() => (raf = requestAnimationFrame(() => setSnap(false))));
    return () => cancelAnimationFrame(raf);
  }, [snap]);

  const go = (next: number) => setPos(Math.max(0, Math.min(3 * n - 1, next)));

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(pos + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(pos - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      go(pos - active);
    } else if (e.key === "End") {
      e.preventDefault();
      go(pos - active + n - 1);
    }
  };

  if (!current) {
    return (
      <section data-slot="agent-gallery" className={cn(ROOT_CLASS, className)} aria-label={title}>
        <header data-slot="agent-gallery-head" className={HEAD_CLASS}>
          <h2 className={HEAD_TITLE_CLASS}>{title}</h2>
          {subtitle && <p className={HEAD_SUBTITLE_CLASS}>{subtitle}</p>}
        </header>
        <p
          data-slot="agent-gallery-empty"
          className="m-0 px-5 py-12 text-center text-muted-foreground"
        >
          No agents yet.
        </p>
      </section>
    );
  }

  return (
    <section
      data-slot="agent-gallery"
      className={cn(ROOT_CLASS, className)}
      aria-roledescription="carousel"
      aria-label={title}
    >
      <div
        data-slot="agent-gallery-frame"
        className="[--agc-base-bottom:var(--muted)] [--agc-base-top:color-mix(in_srgb,var(--muted)_65%,var(--card))] [--agc-gap:12px] [--agc-height:560px] [--agc-open:min(70cqw,1120px)] [--agc-shine:rgba(255,255,255,0.7)] [--agc-side:104px] dark:[--agc-base-bottom:var(--background)] dark:[--agc-base-top:color-mix(in_srgb,var(--card)_80%,var(--muted))] dark:[--agc-shine:rgba(255,255,255,0.06)] @max-[760px]/agc:[--agc-gap:8px] @max-[760px]/agc:[--agc-height:400px] @max-[760px]/agc:[--agc-open:calc(100cqw_-_2_*_(var(--agc-side)_+_var(--agc-gap))_-_24px)] @max-[760px]/agc:[--agc-side:56px]"
      >
        <header data-slot="agent-gallery-head" className={HEAD_CLASS}>
          <h2 className={HEAD_TITLE_CLASS}>{title}</h2>
          {subtitle && <p className={HEAD_SUBTITLE_CLASS}>{subtitle}</p>}
        </header>

        <div
          data-slot="agent-gallery-viewport"
          className="overflow-hidden py-px focus-visible:outline-none [&:focus-visible_[data-slot=agent-gallery-panel][data-open]]:outline-2 [&:focus-visible_[data-slot=agent-gallery-panel][data-open]]:-outline-offset-2 [&:focus-visible_[data-slot=agent-gallery-panel][data-open]]:outline-ring"
          role="group"
          aria-label={`Agents, ${active + 1} of ${n} – use the arrow keys to switch`}
          tabIndex={n > 1 ? 0 : undefined}
          onKeyDown={n > 1 ? onKey : undefined}
        >
          <div
            data-slot="agent-gallery-track"
            className="flex h-[var(--agc-height)] w-max gap-[var(--agc-gap)] [transform:translateX(calc(50cqw_-_var(--pos)_*_(var(--agc-side)_+_var(--agc-gap))_-_var(--agc-open)_/_2))] transition-transform duration-[620ms] ease-[cubic-bezier(0.65,0,0.25,1)] [&:dir(rtl)]:[transform:translateX(calc(var(--pos)_*_(var(--agc-side)_+_var(--agc-gap))_+_var(--agc-open)_/_2_-_50cqw))] data-[snap]:!animate-none data-[snap]:!transition-none [&[data-snap]_*]:!animate-none [&[data-snap]_*]:!transition-none motion-reduce:transition-none"
            data-snap={snap ? "" : undefined}
            style={{ "--pos": pos } as CSSProperties}
          >
            {strip.map((item, j) => {
              const open = j === pos;
              const distance = Math.abs(j - pos);
              return (
                <div
                  key={j}
                  data-slot="agent-gallery-panel"
                  className="group/panel relative shrink-0 grow-0 basis-[var(--agc-side)] overflow-hidden rounded-[calc(var(--radius)+2px)] shadow-[0_0_0_0.5px_var(--border)] transition-[flex-basis] duration-[620ms] ease-[cubic-bezier(0.65,0,0.25,1)] data-[open]:basis-[var(--agc-open)] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
                  data-open={open ? "" : undefined}
                  data-far={distance >= 2 ? "" : undefined}
                  style={{ "--a": item.colors[0], "--b": item.colors[1] } as CSSProperties}
                  aria-hidden={distance > 3 || undefined}
                >
                  <span
                    data-slot="agent-gallery-art"
                    className={cn(
                      "absolute inset-0 [background:linear-gradient(118deg,transparent_38%,var(--agc-shine)_47%,transparent_57%),radial-gradient(110%_80%_at_0%_0%,color-mix(in_srgb,var(--a)_52%,transparent)_0%,transparent_60%),radial-gradient(90%_70%_at_100%_100%,color-mix(in_srgb,var(--b)_85%,transparent)_0%,transparent_72%),radial-gradient(60%_50%_at_30%_100%,color-mix(in_srgb,var(--a)_20%,transparent)_0%,transparent_70%),linear-gradient(180deg,var(--agc-base-top),var(--agc-base-bottom))] transition-[filter] duration-500 ease-in-out motion-reduce:transition-none",
                      open
                        ? "filter-none"
                        : distance >= 2
                          ? "saturate-[0.1]"
                          : "saturate-[0.3] group-hover/panel:filter-none",
                    )}
                    aria-hidden="true"
                  />
                  {distance <= 3 && <Screen item={item} hidden={!open} />}
                  {!open && (
                    <button
                      type="button"
                      data-slot="agent-gallery-pick"
                      className="absolute inset-0 m-0 flex cursor-pointer items-end justify-center rounded-[calc(var(--radius)+2px)] border-0 bg-transparent px-0 pt-0 pb-5 font-[inherit] text-inherit [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring @max-[760px]/agc:pb-4 motion-safe:animate-[fade-in_400ms_ease_200ms_both]"
                      aria-label={`Show ${item.name}`}
                      title={item.name}
                      tabIndex={-1}
                      onClick={() => go(j)}
                    >
                      <span
                        data-slot="agent-gallery-label"
                        className={cn(
                          "max-h-[calc(var(--agc-height)-40px)] rotate-180 overflow-hidden text-[13px] leading-5 font-medium whitespace-nowrap text-ellipsis transition-colors duration-200 ease-in-out [text-orientation:sideways] [writing-mode:vertical-rl] motion-reduce:transition-none",
                          distance >= 2
                            ? "text-muted-foreground/75"
                            : "text-muted-foreground group-hover/panel:text-foreground",
                        )}
                      >
                        {item.name}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div
          data-slot="agent-gallery-foot"
          className="mx-auto mt-6 flex w-[var(--agc-open)] items-start justify-between gap-6 @max-[760px]/agc:w-[calc(100cqw-40px)]"
        >
          <p
            data-slot="agent-gallery-caption"
            className="m-0 line-clamp-2 min-h-10 min-w-0 max-w-[480px] text-[13px] leading-5 text-muted-foreground wrap-anywhere motion-safe:animate-[fade-in_420ms_ease_both] [&_b]:font-medium [&_b]:text-foreground"
            aria-live="polite"
            key={`${active}-${current.id}`}
            title={`${current.name}. ${current.description}`}
          >
            <b>{current.name}.</b> {current.description}
          </p>
          <div
            data-slot="agent-gallery-arrows"
            className="flex flex-none gap-2 [@media(pointer:coarse)]:gap-3 [&[hidden]]:hidden"
            hidden={n < 2}
          >
            <button
              type="button"
              className={ARROW_BTN_CLASS}
              aria-label="Previous agent"
              onClick={() => go(pos - 1)}
            >
              <svg
                className="size-4 fill-none stroke-current stroke-[1.5] [stroke-linecap:round] [stroke-linejoin:round] [@media(pointer:coarse)]:size-[18px] [&:dir(rtl)]:-scale-x-100"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M15 6s-6 4.42-6 6 6 6 6 6" />
              </svg>
            </button>
            <button
              type="button"
              className={ARROW_BTN_CLASS}
              aria-label="Next agent"
              onClick={() => go(pos + 1)}
            >
              <svg
                className="size-4 fill-none stroke-current stroke-[1.5] [stroke-linecap:round] [stroke-linejoin:round] [@media(pointer:coarse)]:size-[18px] [&:dir(rtl)]:-scale-x-100"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M9 6s6 4.42 6 6-6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

const seed = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7);

function Spark({ n }: { n: number }) {
  const pts = Array.from(
    { length: 10 },
    (_, i) => [i * 8, 15 - ((n * (i + 5) * 7 + i * 3) % 13)] as const,
  );
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg
      className="h-[18px] w-12 self-center overflow-visible [grid-area:spark]"
      viewBox="-2 -2 78 20"
      aria-hidden="true"
    >
      <path
        d={d}
        className="fill-none stroke-muted-foreground/45 stroke-[1.5] [stroke-linecap:round] [stroke-linejoin:round]"
      />
      <circle cx={lx} cy={ly} r="2.2" className="fill-muted-foreground stroke-none" />
    </svg>
  );
}

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => Array.from(p)[0] ?? "")
    .join("")
    .toUpperCase();

const Avatar = ({ name, size = "sm" }: { name: string; size?: "sm" | "md" }) => (
  <span
    data-slot="agent-gallery-avatar"
    className={cn(
      "inline-grid flex-none place-items-center rounded-full bg-muted leading-none font-medium text-muted-foreground",
      size === "md" ? "size-7 text-[10px]" : "size-5 text-[8px]",
    )}
    aria-hidden="true"
  >
    {initials(name)}
  </span>
);

const Glyph = ({ d, className }: { d: string; className?: string }) => (
  <svg
    className={cn(
      "size-4 flex-none fill-none stroke-current stroke-[1.5] [stroke-linecap:round] [stroke-linejoin:round]",
      className,
    )}
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

const G = {
  note: "M5 6.5A1.5 1.5 0 0 1 6.5 5h11A1.5 1.5 0 0 1 19 6.5v8a1.5 1.5 0 0 1-1.5 1.5H10l-4 3v-3h-.5A.5.5 0 0 1 5 15.5Z",
  chart: "M6 18V11M10 18V7M14 18v-5M18 18V9",
  file: "M8 3.5h6l4 4v12a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1ZM14 3.5v4h4",
  plug: "M9 4v4M15 4v4M7 8h10v3a5 5 0 0 1-10 0V8ZM12 16v4",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM20 20l-4.5-4.5",
  clip: "m15.5 7.5-6.4 6.4a1.8 1.8 0 0 0 2.5 2.5l6.7-6.7a3.5 3.5 0 0 0-5-5l-6.9 6.9a5.2 5.2 0 0 0 7.4 7.4l6-6",
  sync: "M19 12a7 7 0 0 1-12.3 4.6M5 12a7 7 0 0 1 12.3-4.6M17.5 4v3.5H14M6.5 20v-3.5H10",
  filter: "M5 7h14M8 12h8M11 17h2",
  plus: "M12 5v14M5 12h14",
};

const FEED_ITEM_CLASS = "grid grid-cols-[28px_minmax(0,1fr)] items-start gap-3";
const FEED_DOT_CLASS = "grid size-7 place-items-center rounded-full bg-muted text-muted-foreground";
const FEED_LINE_CLASS =
  "m-0 flex min-h-7 flex-wrap items-center gap-x-1.5 gap-y-0 py-1 text-muted-foreground [&_b]:font-medium [&_b]:text-foreground";
const FEED_CARD_CLASS =
  "mt-2 mb-0 rounded-lg border border-border/60 bg-card px-3 py-2.5 text-foreground shadow-xs wrap-anywhere";

function Screen({ item, hidden }: { item: GalleryItem; hidden: boolean }) {
  const n = seed(item.id);
  const steps = (item.steps ?? []).filter(Boolean);
  const kpis: [string, string][] = [
    ["Runs", `${40 + (n % 160)}`],
    ["Success", `${94 + (n % 6)}%`],
    ["Time saved", `${(2 + (n % 70) / 10).toFixed(1)}h`],
    ["Escalated", `${1 + (n % 7)}`],
  ];
  return (
    <div
      data-slot="agent-gallery-screen"
      className={cn(
        "absolute top-11 left-11 min-h-[640px] w-[max(640px,calc(100%-88px))] overflow-hidden rounded-[12px] bg-card text-muted-foreground shadow-[0_0_0_0.5px_var(--border),0_1px_2px_rgb(0_0_0/0.06),0_16px_40px_-20px_rgb(0_0_0/0.16)] dark:shadow-[0_0_0_0.5px_var(--border),0_1px_2px_rgb(0_0_0/0.4),0_16px_40px_-20px_rgb(0_0_0/0.6)] @max-[760px]/agc:top-10 @max-[760px]/agc:left-6 motion-reduce:!transition-none forced-colors:border forced-colors:border-[CanvasText] [&_u]:text-foreground [&_u]:underline [&_u]:decoration-foreground/20 [&_u]:decoration-1 [&_u]:underline-offset-[3px]",
        hidden
          ? "translate-x-[28px] translate-y-[14px] scale-[0.98] opacity-0 [transition:opacity_260ms_ease,transform_420ms_cubic-bezier(0.65,0,0.25,1)]"
          : "translate-x-0 translate-y-0 scale-100 opacity-100 [transition:opacity_420ms_ease_260ms,transform_620ms_cubic-bezier(0.65,0,0.25,1)_220ms]",
      )}
      aria-label={`${item.name} workspace`}
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
    >
      <div
        data-slot="agent-gallery-bar"
        className="flex h-[52px] items-center gap-3 ps-4 pe-3 shadow-[inset_0_-0.5px_0_var(--border)]"
      >
        <span className="size-5 flex-none rounded-sm bg-primary" aria-hidden="true" />
        <span className="inline-flex h-7 min-w-0 items-center gap-2 rounded-sm border border-border/60 bg-card ps-1.5 pe-2 font-medium text-foreground shadow-xs">
          <span
            className="size-4 flex-none rounded-[5px] [background:linear-gradient(135deg,var(--a),var(--b))] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.08)]"
            aria-hidden="true"
          />
          <span className="min-w-0 truncate" title={item.name}>
            {item.name}
          </span>
          <svg
            className="size-3 flex-none fill-none stroke-current stroke-[1.5] text-muted-foreground [stroke-linecap:round] [stroke-linejoin:round]"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="m8 10 4-4 4 4M8 14l4 4 4-4" />
          </svg>
        </span>
        <span className="ms-auto inline-flex h-7 flex-none items-center gap-1.5 rounded-sm bg-primary ps-2 pe-2.5 font-medium text-primary-foreground">
          <Glyph d={G.plus} />
          New agent
        </span>
        <Avatar name="Lena Hart" size="md" />
      </div>

      <div data-slot="agent-gallery-page" className="px-[max(32px,calc((100%-560px)/2))] pt-6 pb-8">
        <div className="flex h-8 items-center justify-between">
          <span
            className="size-8 rounded-md [background:linear-gradient(135deg,var(--a),var(--b))] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.08)]"
            aria-hidden="true"
          />
          <span className="inline-flex items-center gap-1.5 text-[12px] leading-4 text-muted-foreground">
            3m ago
            <Glyph d={G.sync} />
          </span>
        </div>
        <h3 className="mt-3 mb-0 text-[24px] leading-8 font-medium tracking-[-0.24px] text-foreground wrap-anywhere">
          {item.name}
        </h3>
        <p
          className="mt-0.5 mb-0 truncate text-[12px] leading-4 text-muted-foreground"
          title={item.trigger ? `Triggered by “${item.trigger}”` : undefined}
        >
          {item.trigger ? <>Triggered by “{item.trigger}” · </> : null}Owner Lena Hart
        </p>
        <div data-slot="agent-gallery-kpis" className="mt-6 grid grid-cols-4 gap-6">
          {kpis.map(([label, value], i) => (
            <div
              key={label}
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_48px] gap-x-2 [grid-template-areas:'label_spark'_'value_spark']"
            >
              <span className="truncate text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground uppercase [grid-area:label]">
                {label}
              </span>
              <b className="mt-0.5 text-[13px] leading-5 font-medium text-foreground [grid-area:value]">
                {value}
              </b>
              <Spark n={n + i * 13} />
            </div>
          ))}
        </div>
        <div
          data-slot="agent-gallery-tabs"
          className="mt-6 flex w-fit max-w-full rounded-md bg-muted p-0.5"
        >
          {["Runs", "Tools", "Context", "Settings"].map((tab) => (
            <span
              key={tab}
              data-active={tab === "Context" ? "" : undefined}
              className="inline-flex h-7 items-center rounded-sm px-3 font-medium whitespace-nowrap text-muted-foreground data-[active]:bg-card data-[active]:text-foreground data-[active]:shadow-xs"
            >
              {tab}
            </span>
          ))}
        </div>

        <h4 className="mt-7 mb-0 text-[13px] leading-5 font-medium text-foreground">
          Agent context
        </h4>
        <p className="mt-0.5 mb-0 text-[12px] leading-4 text-muted-foreground">
          Goals, files and rules the agent uses on every run.
        </p>
        <div className="mt-4 flex gap-2">
          <span className="flex h-7 min-w-0 flex-1 items-center gap-2 rounded-sm border border-border/60 bg-card ps-2 pe-2.5 whitespace-nowrap text-muted-foreground/65 shadow-xs">
            <Glyph d={G.search} className="text-muted-foreground" />
            Search context…
          </span>
          <span className="flex h-7 items-center gap-2 rounded-sm border border-border/60 bg-card ps-2 pe-2.5 font-medium whitespace-nowrap text-foreground shadow-xs">
            <Glyph d={G.filter} className="text-muted-foreground" />
            All
          </span>
        </div>
        <ol data-slot="agent-gallery-feed" className="mt-5 mb-0 grid list-none gap-4 p-0">
          <li className={FEED_ITEM_CLASS}>
            <Avatar name="Lena Hart" size="md" />
            <div className="grid gap-4 rounded-lg border border-border/60 bg-card pt-2.5 pe-2 pb-2 ps-3 text-muted-foreground/65 shadow-xs">
              <span
                className="truncate"
                title={item.guardrail ? `Add context, e.g. “${item.guardrail}”` : undefined}
              >
                {item.guardrail ? <>Add context, e.g. “{item.guardrail}”</> : "Add context…"}
              </span>
              <span className="flex items-center justify-between text-muted-foreground">
                <Glyph d={G.clip} />
                <b className="inline-flex h-7 items-center rounded-sm border border-border/60 bg-card px-2.5 font-medium text-foreground shadow-xs">
                  Add context
                </b>
              </span>
            </div>
          </li>
          {steps[0] && (
            <li className={FEED_ITEM_CLASS}>
              <span className={FEED_DOT_CLASS}>
                <Glyph d={G.note} />
              </span>
              <div>
                <p className={FEED_LINE_CLASS}>
                  <Avatar name="Jonas Weber" />
                  <b>Jonas Weber</b> added context · today
                </p>
                <p className={FEED_CARD_CLASS}>{steps[0]}</p>
              </div>
            </li>
          )}
          <li className={FEED_ITEM_CLASS}>
            <span className={FEED_DOT_CLASS}>
              <Glyph d={G.chart} />
            </span>
            <p className={FEED_LINE_CLASS}>
              <Avatar name="Mara Lindqvist" />
              <b>Mara Lindqvist</b> generated a <u>Weekly summary</u> · 1d ago
            </p>
          </li>
          <li className={FEED_ITEM_CLASS}>
            <span className={FEED_DOT_CLASS}>
              <Glyph d={G.file} />
            </span>
            <p className={FEED_LINE_CLASS}>
              <Avatar name="Mara Lindqvist" />
              <b>Mara Lindqvist</b> added <u>playbook.pdf</u>
              <i
                className="inline-flex h-4 items-center rounded-[4px] bg-destructive-soft px-1 text-[10px] leading-4 font-medium tracking-[0.5px] text-destructive not-italic"
                data-kind="pdf"
              >
                PDF
              </i>{" "}
              and <u>accounts.csv</u>
              <i
                className="inline-flex h-4 items-center rounded-[4px] bg-success-soft px-1 text-[10px] leading-4 font-medium tracking-[0.5px] text-success not-italic"
                data-kind="csv"
              >
                CSV
              </i>{" "}
              · 2d ago
            </p>
          </li>
          {steps.length > 1 && (
            <li className={FEED_ITEM_CLASS}>
              <span className={FEED_DOT_CLASS}>
                <Glyph d={G.note} />
              </span>
              <div>
                <p className={FEED_LINE_CLASS}>
                  <Avatar name="Jonas Weber" />
                  <b>Jonas Weber</b> added context · 2d ago
                </p>
                <p className={FEED_CARD_CLASS}>{steps.slice(1).join(" ")}</p>
              </div>
            </li>
          )}
          <li className={FEED_ITEM_CLASS}>
            <span className={FEED_DOT_CLASS}>
              <Glyph d={G.plug} />
            </span>
            <p className={FEED_LINE_CLASS}>
              Connected <u>Slack</u> and <u>HubSpot</u> · 3d ago
            </p>
          </li>
        </ol>
      </div>
    </div>
  );
}
