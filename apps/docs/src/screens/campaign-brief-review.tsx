"use client";

import { money } from "./internal/format";
import "./campaign-brief-review.css";
import { useRef, useState, type CSSProperties } from "react";
import { Switch } from "@voidmix/ui/components/switch";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import AiBrain01Icon from "@hugeicons/core-free-icons/AiBrain01Icon";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import BubbleChatIcon from "@hugeicons/core-free-icons/BubbleChatIcon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import Folder01Icon from "@hugeicons/core-free-icons/Folder01Icon";
import Home01Icon from "@hugeicons/core-free-icons/Home01Icon";
import Image01Icon from "@hugeicons/core-free-icons/Image01Icon";
import Megaphone01Icon from "@hugeicons/core-free-icons/Megaphone01Icon";
import MoreHorizontalIcon from "@hugeicons/core-free-icons/MoreHorizontalIcon";
import PaintBoardIcon from "@hugeicons/core-free-icons/PaintBoardIcon";
import SidebarRightIcon from "@hugeicons/core-free-icons/SidebarRightIcon";
import SlackIcon from "@hugeicons/core-free-icons/SlackIcon";
import Target02Icon from "@hugeicons/core-free-icons/Target02Icon";
import TaskDaily01Icon from "@hugeicons/core-free-icons/TaskDaily01Icon";
import Wrench01Icon from "@hugeicons/core-free-icons/Wrench01Icon";
import UserGroupIcon from "@hugeicons/core-free-icons/UserGroupIcon";
import WorkflowSquare03Icon from "@hugeicons/core-free-icons/WorkflowSquare03Icon";
import InstagramIcon from "@hugeicons/core-free-icons/InstagramIcon";
import TiktokIcon from "@hugeicons/core-free-icons/TiktokIcon";
import Facebook01Icon from "@hugeicons/core-free-icons/Facebook01Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import Dollar01Icon from "@hugeicons/core-free-icons/Dollar01Icon";
import Location01Icon from "@hugeicons/core-free-icons/Location01Icon";
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import ShoppingBag01Icon from "@hugeicons/core-free-icons/ShoppingBag01Icon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import PinIcon from "@hugeicons/core-free-icons/PinIcon";
import PencilEdit02Icon from "@hugeicons/core-free-icons/PencilEdit02Icon";
import Share08Icon from "@hugeicons/core-free-icons/Share08Icon";
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon";
import { Button } from "@voidmix/ui/components/button";
import { ChatMessages, Composer, useChatThread, type ChatReply } from "./new-conversation";
import {
  WorkspaceShellScreen,
  Dropdown,
  Icon,
  type WorkspaceShellScreenProps,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";

const nav: ShellNavItem[] = [
  { label: "Home", icon: Home01Icon },
  { label: "Chat", icon: BubbleChatIcon },
  { label: "Analytics", icon: Analytics01Icon },
  { label: "Plan", icon: TaskDaily01Icon },
  { label: "Deliverables", icon: Folder01Icon },
  { label: "On Slack", icon: SlackIcon },
];
const groups: ShellGroup[] = [
  {
    label: "Tools",
    items: [
      { label: "Campaign", icon: Megaphone01Icon },
      { label: "Creatives", icon: Image01Icon },
      { label: "Briefs", icon: CheckListIcon },
      { label: "Workflows", icon: WorkflowSquare03Icon },
    ],
  },
  { label: "Chats", items: [], empty: "No chats yet" },
];

const agents = [
  { label: "Campaign manager", icon: Megaphone01Icon },
  { label: "Brand research", icon: Target02Icon },
  { label: "Creative pipeline", icon: PaintBoardIcon },
  { label: "Audience research", icon: UserGroupIcon },
  { label: "Creative direction", icon: AiBrain01Icon },
];

const angles = [
  { label: "Repair-first", note: "A patch before the next train", signal: 3 },
  { label: "Tools on hand", note: "Torn cuffs, loose buckles", signal: 2 },
  { label: "Workshop tested", note: "Tested in eight repair sessions", signal: 1 },
];
const palette = [
  { name: "Paper", hex: "#e5d9b7" },
  { name: "Juniper", hex: "#276358" },
  { name: "Cotton", hex: "#f7f4e9" },
  { name: "Night", hex: "#1e3445" },
];
const formats = [
  { label: "Feed", ratio: "1 / 1" },
  { label: "Story", ratio: "9 / 16" },
  { label: "Banner", ratio: "16 / 9" },
];
const sections = ["Brief", "Assets", "Activity"];
const ads = [
  {
    title: "A patch before the next train",
    format: "Feed",
    channel: "Instagram",
    ratio: "1 / 1",
    bg: "#e5d9b7",
    ink: "#1e3445",
  },
  {
    title: "A kit for the commute",
    format: "Story",
    channel: "TikTok",
    ratio: "9 / 16",
    bg: "#276358",
    ink: "#f7f4e9",
  },
  {
    title: "Learn the five-minute stitch",
    format: "Feed",
    channel: "Instagram",
    ratio: "1 / 1",
    bg: "#f7f4e9",
    ink: "#1e3445",
  },
  {
    title: "One workshop. Eight fixes.",
    format: "Story",
    channel: "Instagram",
    ratio: "1 / 1",
    bg: "#1e3445",
    ink: "#f7f4e9",
  },
  {
    title: "Keep your bag in service",
    format: "Banner",
    channel: "Facebook",
    ratio: "16 / 9",
    bg: "#f2c77d",
    ink: "#1e3445",
  },
  {
    title: "What to pack for a quick repair",
    format: "Feed",
    channel: "TikTok",
    ratio: "1 / 1",
    bg: "#a3d5c3",
    ink: "#1e3445",
  },
];
const audience = ["Everyday cyclists", "City commuters", "Weekend riders", "Repair and reuse"];
const channels = [
  { label: "Instagram", note: "Feed and Stories", icon: InstagramIcon, on: true },
  { label: "TikTok", note: "Story format only", icon: TiktokIcon, on: true },
  { label: "Facebook", note: "Feed and Banner", icon: Facebook01Icon, on: false },
];
const details = [
  { label: "Launch", value: "Sat, Sep 19", icon: Calendar03Icon },
  { label: "Budget", value: "$880 / week", icon: Dollar01Icon },
  { label: "Markets", value: "Boston, Portland, Seattle", icon: Location01Icon },
];
const chatTitle = "Review Repair Week creative";
const briefTitle = "Repair Week";
const product = { name: "Field Repair Kit", price: 28, sold: 137, tag: "Workshop pick" };

const num = new Intl.NumberFormat("en-US");

const count = (n: number, one: string, many: string) => `${num.format(n)} ${n === 1 ? one : many}`;

export type CampaignBriefReviewScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "user" | "className"
>;

export function CampaignBriefReviewScreen(props: CampaignBriefReviewScreenProps) {
  const [angle, setAngle] = useState(angles[0]?.label ?? "");
  const [section, setSection] = useState(sections[0]);
  const [briefOpen, setBriefOpen] = useState(true);
  const [pinned, setPinned] = useState(false);
  const [generated, setGenerated] = useState<"no" | "busy" | "yes">("no");
  const thread = useRef<HTMLDivElement>(null);

  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if ((root.current?.offsetWidth ?? Infinity) <= 900) setBriefOpen(false);
  }, []);

  const chat = useChatThread((prompt): ChatReply => ({
    steps: [
      { kind: "step", label: "Reading the brief" },
      { kind: "step", label: "Checking 412 orders of the Field Repair Kit" },
      { kind: "step", label: "Lining up the creative pipeline" },
    ],
    paragraphs: /angle|repair|tool|workshop/i.test(prompt)
      ? [
          `Good call. I'll go with ${angle.toLowerCase()} – it connects the kit to a specific repair people can try.`,
          "Each draft will start with a fix, show the tools it needs, and end with an invitation to the workshop.",
          "Generate ads from the brief to compare six sample placements.",
        ]
      : [
          `Noted: “${prompt}”. I've added it to the brief for the creative pipeline.`,
          `The angle stays ${angle.toLowerCase()}; Brand research is checking that the copy stays on brand.`,
          "Anything else before I generate the ads?",
        ],
  }));

  const generate = () => {
    if (generated === "busy") return;
    setGenerated("busy");
    window.setTimeout(() => {
      setGenerated("yes");
      setSection("Assets");
    }, 1600);
  };

  const [active, setActive] = useState(
    () => new Set(channels.filter((c) => c.on).map((c) => c.label)),
  );
  const toggle = (label: string) =>
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });

  return (
    <WorkspaceShellScreen active="Chat" nav={nav} groups={groups} {...props}>
      <div
        ref={root}
        className={"ui-as-chat flex h-full min-h-0"}
        data-brief={briefOpen || undefined}
      >
        <section className={"ui-as-chat__main flex min-w-0"}>
          <header className="ui-as-chat__bar">
            <span className={"ui-as-chat__crumbs flex items-center gap-2 min-w-0 text-[13.5px]"}>
              <Icon icon={BubbleChatIcon} size={15} />
              Chat
              {chatTitle && (
                <>
                  <i>/</i> <b title={chatTitle}>{chatTitle}</b>
                </>
              )}
              <Dropdown
                items={[
                  {
                    label: pinned ? "Unpin chat" : "Pin chat",
                    icon: PinIcon,
                    onSelect: () => setPinned((p) => !p),
                  },
                  { label: "Rename", icon: PencilEdit02Icon },
                  { label: "Share", icon: Share08Icon },
                  { label: "Delete chat", icon: Delete02Icon, danger: true },
                ]}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
                    aria-label="Chat options"
                    aria-expanded={open}
                    onClick={toggle}
                  >
                    <Icon icon={MoreHorizontalIcon} size={15} />
                  </button>
                )}
              />
            </span>
            <span className={"ui-as-chat__tools flex flex-none gap-0.5"}>
              <button
                type="button"
                className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
                aria-label="Tasks"
              >
                <Icon icon={CheckListIcon} size={16} />
              </button>
              <button
                type="button"
                className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
                aria-label={briefOpen ? "Hide brief" : "Show brief"}
                aria-pressed={briefOpen}
                onClick={() => setBriefOpen((o) => !o)}
              >
                <Icon icon={SidebarRightIcon} size={16} />
              </button>
            </span>
          </header>

          <div ref={thread} className={"ui-as-chat__thread flex-1 min-h-0 overflow-y-auto"}>
            <div className={"ui-as-chat__column flex flex-col gap-[22px] max-w-[680px]"}>
              <p
                className={
                  "ui-as-chat__user self-end max-w-[80%] wrap-anywhere m-0 rounded-[14px] text-[14px]"
                }
              >
                Repair-first
              </p>

              <div
                className={
                  "ui-as-chat__answer flex flex-col items-start gap-3.5 text-[14px] leading-[1.6]"
                }
              >
                <span className="ui-as-chat__who">
                  <span
                    className={
                      "ui-as-chat__avatar grid place-items-center w-[22px] h-[22px] rounded-[50%]"
                    }
                  >
                    <Icon icon={AiBrain01Icon} size={12} />
                  </span>
                  Orchestrator
                </span>
                <p>
                  I&apos;ll check the notes from the repair workshops before choosing a campaign
                  angle.
                </p>
                <span className={"ui-as-chat__worked flex items-center gap-1.5 text-[13px]"}>
                  <Icon icon={ArrowRight01Icon} size={13} />
                  Reviewed 8 workshop notes
                </span>
                <p>
                  Your bestseller is the Field Repair Kit (the only product synced so far – Shopify
                  is still importing, so treat that ranking as provisional).
                </p>
                <p>
                  Before I brief and generate the ads, I need one thing I can&apos;t infer, because
                  it drives the examples we lead with: should we show a repair, the tools, or the
                  workshop?
                </p>

                {agents.length > 0 && (
                  <>
                    <span className={"ui-as-chat__label pt-1 text-[12.5px]"}>Agents working</span>
                    <div
                      className={"ui-as-chat__agents flex flex-wrap gap-1.5 max-w-full mt-[-6px]"}
                    >
                      {agents.map((a, i) => (
                        <span
                          key={i}
                          className={
                            "ui-as-chat__agent inline-flex items-center gap-[7px] h-[30px] rounded-full max-w-full text-[13px]"
                          }
                          data-active={i === 0 || undefined}
                        >
                          <Icon icon={a.icon} size={14} />
                          <span title={a.label}>{a.label}</span>
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <ChatMessages
                messages={chat.messages}
                name="Orchestrator"
                scroller={thread}
                onDone={chat.finish}
              />
            </div>
          </div>

          <div className={"ui-as-chat__composer flex flex-col gap-2 w-full max-w-[744px]"}>
            <span className={"ui-as-chat__route text-[13px] font-normal"}>
              <span
                className={
                  "ui-as-chat__avatar grid place-items-center w-[22px] h-[22px] rounded-[50%]"
                }
              >
                <Icon icon={AiBrain01Icon} size={12} />
              </span>
              <b>Orchestrator</b> Routes each request
            </span>
            <Composer
              placeholder="Ask anything or @ to add context"
              onSend={chat.send}
              busy={chat.busy}
            />
          </div>
        </section>

        {briefOpen && (
          <div
            className={"ui-as-chat__scrim hidden"}
            aria-hidden="true"
            onClick={() => setBriefOpen(false)}
          />
        )}
        {briefOpen && (
          <aside className={"ui-as-brief flex w-[400px]"} aria-label="Brief">
            <header className="ui-as-chat__bar">
              <span className={"ui-as-chat__crumbs flex items-center gap-2 min-w-0 text-[13.5px]"}>
                Brief
                {briefTitle && (
                  <>
                    <i>/</i> <b title={briefTitle}>{briefTitle}</b>
                  </>
                )}
              </span>
              <button
                type="button"
                className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
                aria-label="Close brief"
                onClick={() => setBriefOpen(false)}
              >
                <Icon icon={Cancel01Icon} size={15} />
              </button>
            </header>

            <div className={"ui-as-brief__body flex min-h-0 overflow-y-auto"}>
              <div
                className={"ui-as-brief__seg flex gap-0.5 p-[3px] rounded-[10px]"}
                role="tablist"
                aria-label="Brief sections"
              >
                {sections.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="tab"
                    aria-selected={section === s}
                    onClick={() => setSection(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>

              {section === "Brief" && (
                <div
                  className={
                    "ui-as-brief__panel flex [animation:ui-as-rise_380ms_var(--ui-shell-ease)_both]"
                  }
                  key="brief"
                >
                  {product.name && (
                    <div className={"ui-as-brief__product flex items-center gap-3"}>
                      <span
                        className={
                          "ui-as-brief__thumb grid flex-none place-items-center w-10 h-10 rounded-[10px]"
                        }
                      >
                        <Icon icon={Wrench01Icon} size={18} />
                      </span>
                      <span
                        className={"ui-as-brief__pinfo flex min-w-0 text-[12.5px] leading-[17px]"}
                      >
                        <b title={product.name}>{product.name}</b>
                        <span>
                          {[
                            Number.isFinite(product.price) && money(product.price),
                            Number.isFinite(product.sold) &&
                              `${num.format(product.sold)} sold this month`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      {product.tag && (
                        <span
                          className={
                            "ui-as-brief__chip flex-none max-w-[45%] overflow-hidden whitespace-nowrap text-ellipsis rounded-full text-[12px] font-medium"
                          }
                        >
                          {product.tag}
                        </span>
                      )}
                    </div>
                  )}

                  {angles.length > 0 && (
                    <section
                      className={
                        "ui-as-brief__section flex flex-col [padding:18px_20px] [border-top:1px_solid_var(--ui-shell-line-soft)]"
                      }
                    >
                      <span
                        className={"ui-as-brief__label pb-3 text-[12.5px] font-medium leading-4"}
                      >
                        Selling angle
                      </span>
                      {angles.map((a, i) => (
                        <button
                          key={i}
                          type="button"
                          role="radio"
                          aria-checked={angle === a.label}
                          className={
                            "ui-as-brief__option flex items-center gap-2.5 min-h-[46px] rounded-[10px] text-left"
                          }
                          onClick={() => setAngle(a.label)}
                        >
                          <span
                            className={"ui-as-brief__radio flex-none w-3.5 h-3.5 rounded-[50%]"}
                            aria-hidden="true"
                          />
                          <span
                            className={
                              "ui-as-brief__name flex min-w-0 text-[13.5px] font-medium leading-[18px]"
                            }
                          >
                            <span title={a.label}>{a.label}</span>
                            {a.note && <small title={a.note}>{a.note}</small>}
                          </span>
                          <Signal value={a.signal} />
                        </button>
                      ))}
                    </section>
                  )}

                  {audience.length > 0 && (
                    <section
                      className={
                        "ui-as-brief__section flex flex-col [padding:18px_20px] [border-top:1px_solid_var(--ui-shell-line-soft)]"
                      }
                    >
                      <span
                        className={"ui-as-brief__label pb-3 text-[12.5px] font-medium leading-4"}
                      >
                        Audience
                      </span>
                      <div className={"ui-as-brief__pills flex flex-wrap gap-2"}>
                        {audience.map((a, i) => (
                          <span key={i} title={a}>
                            {a}
                          </span>
                        ))}
                      </div>
                    </section>
                  )}

                  {channels.length > 0 && (
                    <section
                      className={
                        "ui-as-brief__section flex flex-col [padding:18px_20px] [border-top:1px_solid_var(--ui-shell-line-soft)]"
                      }
                    >
                      <span
                        className={"ui-as-brief__label pb-3 text-[12.5px] font-medium leading-4"}
                      >
                        Channels
                      </span>
                      {channels.map((c, i) => (
                        <div
                          key={i}
                          className={"ui-as-brief__channel flex items-center gap-3 min-h-11"}
                        >
                          <Icon icon={c.icon} size={16} />
                          <span
                            className={
                              "ui-as-brief__name flex min-w-0 text-[13.5px] font-medium leading-[18px]"
                            }
                          >
                            <span title={c.label}>{c.label}</span>
                            {c.note && <small title={c.note}>{c.note}</small>}
                          </span>
                          <Switch
                            size="sm"
                            checked={active.has(c.label)}
                            aria-label={c.label}
                            className="flex-none"
                            onChange={() => toggle(c.label)}
                          />
                        </div>
                      ))}
                    </section>
                  )}

                  {(palette.length > 0 || formats.length > 0) && (
                    <section
                      className={
                        "ui-as-brief__section flex flex-col [padding:18px_20px] [border-top:1px_solid_var(--ui-shell-line-soft)] ui-as-brief__section--split"
                      }
                    >
                      {palette.length > 0 && (
                        <div>
                          <span
                            className={
                              "ui-as-brief__label pb-3 text-[12.5px] font-medium leading-4"
                            }
                          >
                            Palette
                          </span>
                          <div className="ui-as-brief__swatches">
                            {palette.map((c, i) => (
                              <span key={i}>
                                <i style={{ background: c.hex }} />
                                {c.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {formats.length > 0 && (
                        <div>
                          <span
                            className={
                              "ui-as-brief__label pb-3 text-[12.5px] font-medium leading-4"
                            }
                          >
                            Formats
                          </span>
                          <div className="ui-as-brief__formats">
                            {formats.map((f, i) => {
                              const [w, h] = f.ratio.split("/").map(Number);
                              return (
                                <span key={i}>
                                  <i
                                    style={{
                                      aspectRatio: f.ratio,
                                      ...(w > h && { width: 36, height: "auto" }),
                                    }}
                                  />
                                  {f.label}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </section>
                  )}

                  {details.length > 0 && (
                    <section
                      className={
                        "ui-as-brief__section flex flex-col [padding:18px_20px] [border-top:1px_solid_var(--ui-shell-line-soft)]"
                      }
                    >
                      <span
                        className={"ui-as-brief__label pb-3 text-[12.5px] font-medium leading-4"}
                      >
                        Details
                      </span>
                      <dl className={"ui-as-brief__details grid gap-3 m-0"}>
                        {details.map((d, i) => (
                          <div key={i}>
                            <dt>
                              <Icon icon={d.icon} size={14} />
                              {d.label}
                            </dt>
                            <dd>{d.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  )}

                  {!product.name &&
                    [angles, audience, channels, palette, formats, details].every(
                      (list) => list.length === 0,
                    ) && (
                      <p className={"ui-as-brief__none text-[13px]"}>Nothing in this brief yet.</p>
                    )}

                  <div
                    className={
                      "ui-as-brief__go flex items-center justify-between mt-auto sticky bottom-0 z-1"
                    }
                  >
                    <span className={"ui-as-brief__tags flex gap-1"}>
                      {ads.length > 0 && <span>{count(ads.length, "ad", "ads")}</span>}
                      <span>~2 min</span>
                    </span>
                    <Button size="sm" onClick={generate} disabled={generated === "busy"}>
                      {generated === "busy"
                        ? "Generating…"
                        : generated === "yes"
                          ? "Generate again"
                          : "Generate ads"}
                    </Button>
                  </div>
                </div>
              )}

              {section === "Assets" && (
                <div
                  className={
                    "ui-as-brief__panel flex [animation:ui-as-rise_380ms_var(--ui-shell-ease)_both] ui-as-brief__assets p-4"
                  }
                  key="assets"
                >
                  {generated === "yes" && ads.length > 0 ? (
                    <>
                      <span
                        className={"ui-as-brief__label pb-3 text-[12.5px] font-medium leading-4"}
                        title={angle}
                      >
                        {[count(ads.length, "ad", "ads"), angle].filter(Boolean).join(" · ")}
                      </span>
                      <div className={"ui-as-ads grid grid-cols-2 gap-3"}>
                        {ads.map((ad, i) => (
                          <figure
                            key={i}
                            className={"ui-as-ad m-0 ui-as-rise"}
                            style={{ "--i": i, "--ad": ad.bg, "--ad-ink": ad.ink } as CSSProperties}
                          >
                            <span
                              className={
                                "ui-as-ad__art flex flex-col justify-between p-3 rounded-[12px]"
                              }
                              style={{ aspectRatio: ad.ratio }}
                            >
                              <Icon icon={Wrench01Icon} size={22} />
                              <b title={ad.title}>{ad.title}</b>
                            </span>
                            <figcaption>
                              <b title={ad.format}>{ad.format}</b>
                              <span title={ad.channel}>{ad.channel}</span>
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div
                      className={
                        "ui-as-brief__empty flex items-center justify-center gap-1.5 text-center ui-as-rise"
                      }
                    >
                      <span>
                        <Icon icon={SparklesIcon} size={18} />
                      </span>
                      <b>
                        {generated === "busy"
                          ? "Generating your ads…"
                          : generated === "yes"
                            ? "No ads came back"
                            : "No assets yet"}
                      </b>
                      <p>
                        {generated === "busy"
                          ? "The creative pipeline is on it – this takes a moment."
                          : generated === "yes"
                            ? "The pipeline returned nothing – try another angle."
                            : "Fill in the brief and generate ads – they show up here."}
                      </p>
                      {generated === "no" && (
                        <Button size="sm" variant="secondary" onClick={generate}>
                          Generate ads
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {section === "Activity" && (
                <ol
                  className={
                    "ui-as-brief__panel flex [animation:ui-as-rise_380ms_var(--ui-shell-ease)_both] ui-as-activity m-0 p-4 list-none"
                  }
                  key="activity"
                >
                  {[
                    ...(generated === "yes"
                      ? [
                          {
                            icon: SparklesIcon,
                            text: [`${count(ads.length, "ad", "ads")} generated`, angle]
                              .filter(Boolean)
                              .join(" · "),
                            time: "Just now",
                          },
                        ]
                      : []),
                    ...(angle
                      ? [
                          {
                            icon: CheckmarkCircle02Icon,
                            text: `Angle set to ${angle}`,
                            time: "2 min ago",
                          },
                        ]
                      : []),
                    {
                      icon: Target02Icon,
                      text: "Brand research checked the palette",
                      time: "3 min ago",
                    },
                    ...(product.name
                      ? [
                          {
                            icon: ShoppingBag01Icon,
                            text: `${product.name} selected for the workshop`,
                            time: "4 min ago",
                          },
                        ]
                      : []),
                    { icon: Megaphone01Icon, text: "Workshop notes attached", time: "6 min ago" },
                    {
                      icon: CheckListIcon,
                      text: briefTitle ? `Brief “${briefTitle}” created` : "Brief created",
                      time: "7 min ago",
                    },
                  ].map((item, i) => (
                    <li key={i} className="ui-as-rise" style={{ "--i": i } as CSSProperties}>
                      <span
                        className={
                          "ui-as-activity__icon grid flex-none place-items-center w-[27px] h-[27px] rounded-[50%]"
                        }
                      >
                        <Icon icon={item.icon} size={14} />
                      </span>
                      <span
                        className={
                          "ui-as-activity__text flex flex-col min-w-0 pt-[3px] wrap-anywhere text-[13.5px] leading-[19px]"
                        }
                      >
                        {item.text}
                        <small>{item.time}</small>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </aside>
        )}
      </div>
    </WorkspaceShellScreen>
  );
}

function Signal({ value }: { value: number }) {
  const level = Math.min(3, Math.max(0, Math.round(value) || 0));
  return (
    <span
      className={"ui-as-brief__signal flex flex-none items-end gap-0.5 h-[11px]"}
      aria-label={`Signal ${level} of 3`}
    >
      {[1, 2, 3].map((n) => (
        <i key={n} data-on={n <= level || undefined} />
      ))}
    </span>
  );
}
