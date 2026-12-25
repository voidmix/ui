"use client";

import "./assistant-activity-home.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import Activity01Icon from "@hugeicons/core-free-icons/Activity01Icon";
import BubbleChatIcon from "@hugeicons/core-free-icons/BubbleChatIcon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import ChatEdit01Icon from "@hugeicons/core-free-icons/ChatEdit01Icon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import File01Icon from "@hugeicons/core-free-icons/File01Icon";
import { Button } from "@voidmix/ui/components/button";
import { NewConversationScreen, type NewConversationScreenProps } from "./new-conversation";
import { EmptyState, Icon, Loading, Skeleton, fileGlyph } from "./workspace-shell";
import { studioChats, studioFiles } from "./internal/repair-studio";

const WEEKS = 28;

const days = Array.from({ length: WEEKS * 7 }, (_, i) => {
  const week = Math.floor(i / 7);
  const weekday = i % 7;
  const noise = (Math.sin(i * 12.9898) * 43758.5453) % 1;
  const base = (week % 4 === 2 ? 3 : 0) + (weekday === 2 || weekday === 4 ? 2 : -2);
  return Math.max(0, Math.round(base + Math.abs(noise) * 4 - 1.5));
});

const LAST_DAY = new Date(2026, 8, 16);
const dayOf = (i: number) =>
  new Date(LAST_DAY.getFullYear(), LAST_DAY.getMonth(), LAST_DAY.getDate() - (days.length - 1 - i));
const dayLabel = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});
const chatsLabel = (n: number) => (n === 0 ? "No chats" : n === 1 ? "1 chat" : `${n} chats`);
const level = (n: number) => (n <= 0 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4);

const recent = studioChats.slice(0, 3).map((chat, index) => ({
  title: chat.title,
  at: ["2 hours ago", "Yesterday", "3 days ago"][index],
}));
const usage = { used: 612, limit: 800, resets: "Oct 1" };
const month = [
  { label: "Chats", value: 24, delta: 7 },
  { label: "Files made", value: 9, delta: 2 },
];

const number = new Intl.NumberFormat("en-US");

const splitName = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot > 0 && name.length - dot <= 6 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
};

const Brand = () => (
  <span
    className={"ui-ov-brand inline-flex items-center gap-[9px] text-[22px] font-semibold leading-7"}
  >
    <svg width="22" height="22" viewBox="0 0 107 107" fill="currentColor" aria-hidden="true">
      <path d="M106.447 67.3367C106.447 69.7104 104.523 71.6348 102.149 71.6348H75.928C73.5542 71.6348 71.6299 73.5591 71.6299 75.9329V102.16C71.6299 104.534 69.7056 106.458 67.3318 106.458H35.8198C35.8185 106.458 35.8174 106.459 35.8174 106.46C35.8174 106.462 35.8163 106.463 35.8149 106.463H4.29811C1.92433 106.463 0 104.539 0 102.165V39.1262C0 36.7525 1.92433 34.8281 4.29811 34.8281H30.5193C32.8931 34.8281 34.8174 32.9038 34.8174 30.53V4.29812C34.8174 1.92433 36.7417 0 39.1155 0H102.149C104.523 0 106.447 1.92433 106.447 4.29811V67.3367ZM35.8174 66.3425C35.8174 68.7163 37.7417 70.6406 40.1155 70.6406H66.3318C68.7056 70.6406 70.6299 68.7163 70.6299 66.3425V40.1155C70.6299 37.7417 68.7056 35.8174 66.3318 35.8174H40.1155C37.7417 35.8174 35.8174 37.7417 35.8174 40.1155V66.3425Z" />
    </svg>
    Repair Studio
  </span>
);
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${number.format(Math.abs(n))}`;

export type AssistantActivityHomeScreenProps = Omit<
  NewConversationScreenProps,
  "title" | "below" | "loading"
> & {
  loading?: boolean;

  empty?: boolean;
};

const SkelLine = ({
  width,
  height = 10,
  className,
}: {
  width: number | string;
  height?: number;
  className?: string;
}) => (
  <span
    className={
      className
        ? `ui-ov-skel-line flex items-center min-w-0 [height:1lh] ${className}`
        : "ui-ov-skel-line flex items-center min-w-0 [height:1lh]"
    }
  >
    <Skeleton width={width} height={height} />
  </span>
);

const SkelRows = ({ label, widths }: { label: string; widths: number[] }) => (
  <Loading label={label} className={"ui-ov-list grid gap-0.5 p-0 list-none"}>
    {widths.map((w, i) => (
      <div
        key={i}
        className={"ui-ov-row flex items-center gap-2 w-full min-w-0 text-left"}
        data-skel=""
      >
        <Skeleton width={18} height={18} radius={6} />
        <SkelLine
          className={
            "ui-ov-row__title flex-1 min-w-0 overflow-hidden text-[12.5px] leading-[18px] [color:var(--ui-shell-ink)] whitespace-nowrap text-ellipsis"
          }
          width={w}
        />
        <SkelLine
          className={
            "ui-ov-row__meta flex-none text-[11px] leading-[15px] whitespace-nowrap tabular-nums"
          }
          width={[40, 48, 36][i % 3]}
          height={8}
        />
      </div>
    ))}
  </Loading>
);

export function AssistantActivityHomeScreen({
  loading,
  empty: emptyProp,
  ...props
}: AssistantActivityHomeScreenProps) {
  const empty = !!emptyProp && !loading;
  const total = days.reduce((a, b) => a + b, 0);
  const share = usage.limit > 0 ? Math.min(1, usage.used / usage.limit) : 1;
  const over = usage.used > usage.limit;
  const open = (label: string) => props.onNavigate?.(label);

  const activityRef = useRef<HTMLElement>(null);
  const [tip, setTip] = useState<{ i: number; x: number; y: number } | null>(null);
  const show = (cell: HTMLElement | null) => {
    const card = activityRef.current;
    if (!cell || !card) return setTip(null);
    const c = cell.getBoundingClientRect();
    const box = card.getBoundingClientRect();

    const scale = box.width / card.offsetWidth || 1;
    setTip({
      i: Number(cell.dataset.i),
      x: (c.left + c.width / 2 - box.left) / scale,
      y: (c.top - box.top) / scale,
    });
  };
  const onHeat = (e: PointerEvent<HTMLDivElement>) =>
    show((e.target as HTMLElement).closest<HTMLElement>("i[data-i]"));

  const cellAt = (i: number) =>
    activityRef.current?.querySelector<HTMLElement>(`i[data-i="${i}"]`) ?? null;
  const onHeatKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = tip?.i ?? days.length - 1;
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    const to =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? days.length - 1
          : e.key === "Escape"
            ? -1
            : step !== undefined
              ? at + step
              : null;
    if (to === null) return;
    e.preventDefault();
    if (to < 0) return setTip(null);
    show(cellAt(Math.max(0, Math.min(days.length - 1, to))));
  };
  return (
    <NewConversationScreen
      {...props}
      title={<Brand />}
      below={
        <div className={"ui-ov grid grid-cols-4 gap-2 w-full"}>
          {empty ? (
            <EmptyState
              icon={Activity01Icon}
              title="Nothing here yet"
              text="Your activity, recent chats, usage and the files made for you show up here after your first chat."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Icon icon={ChatEdit01Icon} size={15} />}

                  onClick={(e) =>
                    e.currentTarget
                      .closest(".ui-as-start")
                      ?.querySelector<HTMLTextAreaElement>("textarea")
                      ?.focus()
                  }
                >
                  Start a chat
                </Button>
              }
            />
          ) : (
            <>
              <section
                ref={activityRef}
                className={
                  "ui-ov-card flex flex-col gap-2 min-w-0 py-2.5 px-3 [background:var(--ui-shell-panel)] text-left ui-ov-card--activity"
                }
                aria-labelledby="ui-ov-activity"
              >
                <h2
                  className={
                    "ui-ov-head flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
                  }
                  id="ui-ov-activity"
                >
                  <Icon icon={Calendar03Icon} size={14} />
                  Activity
                </h2>
                {loading ? (
                  <Loading
                    label="Loading activity"
                    className={"ui-ov-heat ui-ov-skel-heat relative"}
                  >
                    {Array.from({ length: WEEKS }, (_, w) => (
                      <span key={w} className={"ui-ov-heat__week grid gap-0.5"} aria-hidden="true">
                        {Array.from({ length: 7 }, (_, d) => (
                          <i key={d} />
                        ))}
                      </span>
                    ))}
                    <Skeleton width="100%" height="100%" radius={4} />
                  </Loading>
                ) : (
                  <div
                    className="ui-ov-heat"
                    role="img"
                    tabIndex={0}
                    aria-label={`${number.format(total)} chats over the last ${WEEKS} weeks. Use the arrow keys to move between days`}
                    data-hovering={tip ? "" : undefined}
                    onPointerMove={onHeat}

                    onPointerDown={onHeat}
                    onPointerLeave={(e) => e.currentTarget !== getActiveElement() && setTip(null)}
                    onFocus={() => tip === null && show(cellAt(days.length - 1))}
                    onBlur={() => setTip(null)}
                    onKeyDown={onHeatKey}
                  >
                    {Array.from({ length: WEEKS }, (_, w) => (
                      <span key={w} className={"ui-ov-heat__week grid gap-0.5"}>
                        {days.slice(w * 7, w * 7 + 7).map((n, d) => (
                          <i
                            key={d}
                            data-i={w * 7 + d}
                            data-level={level(n)}
                            data-on={tip?.i === w * 7 + d ? "" : undefined}
                          />
                        ))}
                      </span>
                    ))}
                  </div>
                )}
                <span
                  className={"ui-ov-sr absolute w-px h-px overflow-hidden whitespace-nowrap"}
                  aria-live="polite"
                >
                  {tip ? `${chatsLabel(days[tip.i])}, ${dayLabel.format(dayOf(tip.i))}` : ""}
                </span>
                {tip && (
                  <span
                    className={
                      "ui-ov-tip absolute z-2 rounded-[6px] text-[11px] leading-4 whitespace-nowrap pointer-events-none tabular-nums"
                    }
                    aria-hidden="true"
                    style={{ "--tip-x": `${tip.x}px`, "--tip-y": `${tip.y}px` } as CSSProperties}
                  >
                    <b>{chatsLabel(days[tip.i])}</b> · {dayLabel.format(dayOf(tip.i))}
                  </span>
                )}
                {loading ? (
                  <p
                    className={
                      "ui-ov-foot flex justify-between gap-2 text-[11.5px] leading-4 tabular-nums"
                    }
                    data-skel=""
                  >
                    <SkelLine width={180} height={8} />
                    <SkelLine width={56} height={8} />
                  </p>
                ) : (
                  <p
                    className={
                      "ui-ov-foot flex justify-between gap-2 text-[11.5px] leading-4 tabular-nums"
                    }
                  >
                    <span>{number.format(total)} chats · 57 files · 12 automations</span>
                    <span className={"ui-ov-muted [color:var(--ui-shell-muted)]"}>Feb – Nov</span>
                  </p>
                )}
              </section>

              <section
                className={
                  "ui-ov-card flex flex-col gap-2 min-w-0 py-2.5 px-3 [background:var(--ui-shell-panel)] text-left ui-ov-card--recent"
                }
                aria-labelledby="ui-ov-recent"
              >
                <div className={"ui-ov-top flex items-center justify-between gap-2 min-w-0"}>
                  <h2
                    className={
                      "ui-ov-head flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
                    }
                    id="ui-ov-recent"
                  >
                    <Icon icon={Clock01Icon} size={14} />
                    Recent chats
                  </h2>
                  {!loading && studioChats.length > recent.length && (
                    <button
                      type="button"
                      className={"ui-ov-more flex-none text-[11.5px] leading-4"}
                      onClick={() => open("Chat")}
                    >
                      {studioChats.length - recent.length} more
                    </button>
                  )}
                </div>
                {loading ? (
                  <SkelRows label="Loading recent chats" widths={[180, 212, 156]} />
                ) : (
                  <ul className={"ui-ov-list grid gap-0.5 p-0 list-none"}>
                    {recent.map((c) => (
                      <li key={c.title}>
                        <button
                          type="button"
                          className={"ui-ov-row flex items-center gap-2 w-full min-w-0 text-left"}
                          onClick={() => open("Chat")}
                        >
                          <span
                            className={
                              "ui-ov-row__mark grid flex-none place-items-center w-[18px] h-[18px] rounded-[6px] [background:var(--ui-shell-chip)] [color:var(--ui-shell-muted)]"
                            }
                            aria-hidden="true"
                          >
                            <Icon icon={BubbleChatIcon} size={12} />
                          </span>
                          <span
                            className={
                              "ui-ov-row__title flex-1 min-w-0 overflow-hidden text-[12.5px] leading-[18px] [color:var(--ui-shell-ink)] whitespace-nowrap text-ellipsis"
                            }
                            title={c.title}
                          >
                            {c.title}
                          </span>
                          <span
                            className={
                              "ui-ov-row__meta flex-none text-[11px] leading-[15px] whitespace-nowrap tabular-nums"
                            }
                          >
                            {c.at}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section
                className={
                  "ui-ov-card flex flex-col gap-2 min-w-0 py-2.5 px-3 [background:var(--ui-shell-panel)] text-left ui-ov-card--usage"
                }
                aria-labelledby="ui-ov-usage"
              >
                <h2
                  className={
                    "ui-ov-head flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
                  }
                  id="ui-ov-usage"
                >
                  <Icon icon={Activity01Icon} size={14} />
                  Usage
                </h2>
                {loading ? (
                  <Loading
                    label="Loading usage"
                    className={"ui-ov-skel-usage flex flex-col gap-2 mt-auto"}
                  >
                    <p
                      className={"ui-ov-big text-[18px] font-medium leading-6 tabular-nums"}
                      data-skel=""
                    >
                      <SkelLine width={136} height={14} />
                    </p>
                    <Skeleton width="100%" height={4} radius={2} />
                    <p className={"ui-ov-small m-0 text-[11.5px] leading-4"} data-skel="">
                      <SkelLine width={72} height={8} />
                    </p>
                  </Loading>
                ) : (
                  <>
                    <p className={"ui-ov-big text-[18px] font-medium leading-6 tabular-nums"}>
                      {number.format(usage.used)}{" "}
                      <span className={"ui-ov-muted [color:var(--ui-shell-muted)]"}>
                        / {number.format(usage.limit)} credits
                      </span>
                    </p>
                    <span
                      className={"ui-ov-meter block h-1 overflow-hidden rounded-[2px]"}
                      role="meter"
                      aria-label="Credits used this month"
                      aria-valuemin={0}
                      aria-valuemax={usage.limit}
                      aria-valuenow={Math.min(usage.used, usage.limit)}
                      aria-valuetext={`${number.format(usage.used)} of ${number.format(usage.limit)} credits${over ? " – over the limit" : ""}`}
                      data-over={over ? "" : undefined}
                    >
                      <i style={{ "--ov-share": share } as CSSProperties} />
                    </span>
                    <p
                      className={
                        "ui-ov-muted [color:var(--ui-shell-muted)] ui-ov-small m-0 text-[11.5px] leading-4"
                      }
                    >
                      {over ? "Over the limit · " : ""}Resets {usage.resets}
                    </p>
                  </>
                )}
              </section>

              <section
                className={
                  "ui-ov-card flex flex-col gap-2 min-w-0 py-2.5 px-3 [background:var(--ui-shell-panel)] text-left ui-ov-card--files"
                }
                aria-labelledby="ui-ov-files"
              >
                <div className={"ui-ov-top flex items-center justify-between gap-2 min-w-0"}>
                  <h2
                    className={
                      "ui-ov-head flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
                    }
                    id="ui-ov-files"
                  >
                    <Icon icon={File01Icon} size={14} />
                    Files made for you
                  </h2>
                  {!loading && (
                    <button
                      type="button"
                      className={"ui-ov-more flex-none text-[11.5px] leading-4"}
                      onClick={() => open("Folders")}
                    >
                      11 more
                    </button>
                  )}
                </div>
                {loading ? (
                  <SkelRows label="Loading files" widths={[136, 164, 148]} />
                ) : (
                  <ul className={"ui-ov-list grid gap-0.5 p-0 list-none"}>
                    {studioFiles.map((f) => (
                      <li key={f.name}>
                        <button
                          type="button"
                          className={"ui-ov-row flex items-center gap-2 w-full min-w-0 text-left"}
                          onClick={() => open("Folders")}
                        >
                          <span
                            className={
                              "ui-ov-row__mark grid flex-none place-items-center w-[18px] h-[18px] rounded-[6px] [background:var(--ui-shell-chip)] [color:var(--ui-shell-muted)] ui-ov-row__mark--file"
                            }
                            aria-hidden="true"
                          >
                            {fileGlyph(f.name)}
                          </span>
                          <span
                            className={
                              "ui-ov-row__title flex-1 min-w-0 overflow-hidden text-[12.5px] leading-[18px] [color:var(--ui-shell-ink)] whitespace-nowrap text-ellipsis ui-ov-row__title--file"
                            }
                            title={`${f.name} · ${f.where}`}
                          >
                            <span>{splitName(f.name)[0]}</span>
                            {splitName(f.name)[1]}
                          </span>
                          <span
                            className={
                              "ui-ov-row__meta flex-none text-[11px] leading-[15px] whitespace-nowrap tabular-nums"
                            }
                          >
                            {f.at}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section
                className={
                  "ui-ov-card flex flex-col gap-2 min-w-0 py-2.5 px-3 [background:var(--ui-shell-panel)] text-left ui-ov-card--month"
                }
                aria-labelledby="ui-ov-month"
              >
                <h2
                  className={
                    "ui-ov-head flex items-center gap-1.5 m-0 text-[12px] font-medium leading-4"
                  }
                  id="ui-ov-month"
                >
                  <Icon icon={Calendar03Icon} size={14} />
                  This month
                </h2>
                <dl className={"ui-ov-stats grid grid-cols-2 gap-2"}>
                  {month.map((m) => (
                    <div key={m.label}>
                      <dt title={m.label}>{m.label}</dt>
                      {loading ? (
                        <dd data-skel="">
                          <SkelLine
                            className={"ui-ov-stat text-[18px] font-medium leading-6 tabular-nums"}
                            width={[36, 28][month.indexOf(m) % 2]}
                            height={14}
                          />
                        </dd>
                      ) : (
                        <dd>
                          <span
                            className={"ui-ov-stat text-[18px] font-medium leading-6 tabular-nums"}
                          >
                            {number.format(m.value)}
                          </span>
                          <span
                            className={"ui-ov-delta text-[11px] leading-4 tabular-nums"}
                            data-dir={m.delta > 0 ? "up" : m.delta < 0 ? "down" : undefined}
                            aria-label={`${signed(m.delta)} on last month`}
                          >
                            {signed(m.delta)}
                          </span>
                        </dd>
                      )}
                    </div>
                  ))}
                </dl>
              </section>
            </>
          )}
        </div>
      }
    />
  );
}
