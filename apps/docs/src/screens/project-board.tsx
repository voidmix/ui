"use client";

import "./project-board.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { createPortal } from "react-dom";
import { Checkbox } from "@voidmix/ui/components/checkbox";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowUp01Icon from "@hugeicons/core-free-icons/ArrowUp01Icon";
import ArrowUp02Icon from "@hugeicons/core-free-icons/ArrowUp02Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import Link01Icon from "@hugeicons/core-free-icons/Link01Icon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import Tag01Icon from "@hugeicons/core-free-icons/Tag01Icon";
import MaximizeScreenIcon from "@hugeicons/core-free-icons/MaximizeScreenIcon";
import MinimizeScreenIcon from "@hugeicons/core-free-icons/MinimizeScreenIcon";
import DragDropVerticalIcon from "@hugeicons/core-free-icons/DragDropVerticalIcon";
import SortingAZ01Icon from "@hugeicons/core-free-icons/SortingAZ01Icon";
import Attachment01Icon from "@hugeicons/core-free-icons/Attachment01Icon";
import BubbleChatIcon from "@hugeicons/core-free-icons/BubbleChatIcon";
import CubeIcon from "@hugeicons/core-free-icons/CubeIcon";
import FilterIcon from "@hugeicons/core-free-icons/FilterIcon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import Layers01Icon from "@hugeicons/core-free-icons/Layers01Icon";
import Notification03Icon from "@hugeicons/core-free-icons/Notification03Icon";
import StarIcon from "@hugeicons/core-free-icons/StarIcon";
import UserIcon from "@hugeicons/core-free-icons/UserIcon";
import Bug02Icon from "@hugeicons/core-free-icons/Bug02Icon";
import CreditCardIcon from "@hugeicons/core-free-icons/CreditCardIcon";
import Mail01Icon from "@hugeicons/core-free-icons/Mail01Icon";
import CheckListIcon from "@hugeicons/core-free-icons/CheckListIcon";
import { Button } from "@voidmix/ui/components/button";
import { TextArea } from "@voidmix/ui/components/text-area";
import { TextField } from "@voidmix/ui/components/text-field";
import { Switch } from "@voidmix/ui/components/switch";
import {
  WorkspaceShellScreen,
  Dropdown,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  useToast,
  type WorkspaceShellScreenProps,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";

const nav: ShellNavItem[] = [
  { label: "Inbox", icon: InboxIcon, count: 3 },
  { label: "Activity", icon: Notification03Icon, count: 2 },
  { label: "My issues", icon: UserIcon },
  { label: "Board", icon: Layers01Icon },
  { label: "Projects", icon: CubeIcon },
];
const groups: ShellGroup[] = [
  {
    label: "Problems",
    items: [
      { label: "Password reset emails failing", icon: Mail01Icon },
      { label: "Payments failing for some users", icon: CreditCardIcon },
      { label: "Dashboard loads slowly", icon: Bug02Icon },
    ],
  },
];

export type KanbanColumn = { id: string; label: string; tone: "low" | "medium" | "high" | "done" };
export type KanbanStatus = "review" | "attention" | "progress" | "fixed";
export type KanbanCard = {
  id: string;
  column: string;
  title: string;

  description?: string;
  status?: KanbanStatus;
  comments?: number;
  attachments?: number;

  assignee?: string;
  labels?: string[];
  project?: string;
};

const columns: KanbanColumn[] = [
  { id: "low", label: "Low priority", tone: "low" },
  { id: "medium", label: "Medium priority", tone: "medium" },
  { id: "high", label: "High priority", tone: "high" },
  { id: "done", label: "Completed", tone: "done" },
];

const cards: KanbanCard[] = [
  {
    id: "k1",
    column: "low",
    title: "Reset password flow issue",
    description: "Users who signed up with Google but later added a password can't reset it.",
    status: "review",
    comments: 32,
    attachments: 1,
  },
  {
    id: "k2",
    column: "low",
    title: "Avatar upload ignores crop",
    description: "The cropped area is shown in the editor, but the full image is saved.",
    status: "progress",
    comments: 8,
    attachments: 2,
  },
  {
    id: "k3",
    column: "low",
    title: "Export settings to CSV",
    description: "Admins want to download the workspace settings as a CSV for their audits.",
    status: "progress",
    comments: 6,
    attachments: 1,
  },
  {
    id: "k4",
    column: "medium",
    title: "Session tokens expire too early",
    description:
      "Sessions end after 20 minutes instead of the expected 24 hours, so people sign in again and again.",
    status: "attention",
    comments: 32,
    attachments: 1,
  },
  {
    id: "k5",
    column: "medium",
    title: "Broken password reset link",
    description: "Reset emails go out, but the magic link opens a 404 page.",
    status: "review",
    comments: 32,
    attachments: 1,
  },
  {
    id: "k6",
    column: "medium",
    title: "Slow dashboard load",
    description: "The analytics dashboard takes 6–8 seconds to render.",
    status: "review",
    comments: 14,
    attachments: 1,
  },
  {
    id: "k7",
    column: "high",
    title: "Checkout fails on Safari",
    description: "Customers on Safari 17 can't complete a purchase in the checkout flow.",
    status: "attention",
    comments: 32,
    attachments: 1,
  },
  {
    id: "k8",
    column: "high",
    title: "Video calls drop after 10 minutes",
    description: "Calls with more than four people end without a warning after about ten minutes.",
    status: "attention",
    comments: 18,
    attachments: 2,
  },
  {
    id: "k9",
    column: "high",
    title: "Webhook retries pile up",
    description:
      "Failed deliveries retry every second instead of backing off, and the queue keeps growing.",
    status: "review",
    comments: 9,
    attachments: 1,
  },
  {
    id: "k10",
    column: "done",
    title: "WebSocket disconnects",
    description: "Live updates stopped after the connection idled for a minute.",
    status: "fixed",
    comments: 32,
  },
  {
    id: "k11",
    column: "done",
    title: "Mobile app crash on login",
    description: "Order creation failed now and then, leaving people with lost carts.",
    status: "fixed",
    comments: 32,
  },
];

const people = ["Mara Klein", "Jonas Weber", "Lea Braun", "Tom Fischer"];
const labelChoices = ["Bug", "Auth", "Billing", "Performance", "Mobile", "Web"];
const projectChoices = ["Q3 Reliability", "Checkout revamp", "Onboarding"];

const statusText: Record<KanbanStatus, string> = {
  review: "Ready for review",
  attention: "Needs attention",
  progress: "In progress",
  fixed: "Fixed",
};

const Priority = ({ tone }: { tone: KanbanColumn["tone"] }) =>
  tone === "done" ? (
    <svg
      className={"ui-kbn-mark flex-none w-[15px] h-[15px] ui-kbn-mark--done"}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      <path
        d="M3.5 8.5l3 3 6-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ) : (
    <svg
      className={"ui-kbn-mark flex-none w-[15px] h-[15px]"}
      data-tone={tone}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={2.5 + i * 4}
          y={10 - i * 3}
          width="3"
          height={3.5 + i * 3}
          rx="1"
          data-on={i < { low: 1, medium: 2, high: 3 }[tone] || undefined}
        />
      ))}
    </svg>
  );

const StatusMark = ({ status }: { status: KanbanStatus }) =>
  status === "attention" ? (
    <svg
      className={"ui-kbn-status flex-none w-[13px] h-[13px]"}
      data-status={status}
      viewBox="0 0 14 14"
      aria-hidden="true"
    >
      <path
        d="M7 2.2 12.4 11.4H1.6Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  ) : (
    <svg
      className={"ui-kbn-status flex-none w-[13px] h-[13px]"}
      data-status={status}
      viewBox="0 0 14 14"
      aria-hidden="true"
    >
      {status === "fixed" ? (
        <circle cx="7" cy="7" r="3.5" fill="currentColor" />
      ) : (
        <>
          <circle
            cx="7"
            cy="7"
            r="5.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            opacity="0.3"
          />
          <path
            d={
              status === "review"
                ? "M7 3.4A3.6 3.6 0 0 1 7 10.6Z"
                : "M7 3.4A3.6 3.6 0 0 1 10.6 7H7Z"
            }
            fill="currentColor"
          />
        </>
      )}
    </svg>
  );

const arrowPick = (e: KeyboardEvent<HTMLElement>) => {
  const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
  if (!keys.includes(e.key)) return;
  const list = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
  const at = list.indexOf(getActiveElement() as HTMLButtonElement);
  const next =
    e.key === "Home"
      ? 0
      : e.key === "End"
        ? list.length - 1
        : (at + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1) + list.length) %
          list.length;
  e.preventDefault();
  list[next]?.focus();
  list[next]?.click();
};

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const count = (n: number) => (Math.abs(n) >= 1000 ? compact.format(n) : String(n));

const pressKey = (e: KeyboardEvent<HTMLElement>, open: () => void) => {
  if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
  e.preventDefault();
  open();
};

const trapTab = (e: KeyboardEvent<HTMLElement>) => {
  if (e.key !== "Tab") return;
  const list = [
    ...e.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not([type="hidden"]), textarea, [tabindex]:not([tabindex="-1"])',
    ),
  ].filter((el) => el.offsetParent !== null);
  if (!list.length) return;
  const first = list[0];
  const last = list[list.length - 1];
  if (e.shiftKey && getActiveElement() === first) (e.preventDefault(), last.focus());
  else if (!e.shiftKey && getActiveElement() === last) (e.preventDefault(), first.focus());
};

export type ProjectBoardScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "user" | "className"
> & {
  columns?: KanbanColumn[];

  cards?: KanbanCard[];

  loading?: boolean;

  empty?: boolean;
};

const SkelLine = ({
  width,
  height = 10,
  line = 20,
  className,
}: {
  width: number | string;
  height?: number;
  line?: number;
  className?: string;
}) => (
  <span
    className={
      className
        ? `ui-kbn-skel-line flex items-center min-w-0 ${className}`
        : "ui-kbn-skel-line flex items-center min-w-0"
    }
    style={{ height: line }}
  >
    <Skeleton width={width} height={height} />
  </span>
);

const skelCards = [
  [168, 132, 150],
  [184, 144, 120],
  [140, 176, 156],
  [150, 172],
];

const SkelCard = ({ tone, w }: { tone: KanbanColumn["tone"]; w: number }) => (
  <article
    className={
      "ui-kbn-card flex gap-1.5 [padding:12px_14px_10px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [transition:box-shadow_160ms_ease,_opacity_160ms_ease]"
    }
    data-skel=""
  >
    <b
      className={
        "ui-kbn-card__title flex items-start gap-2 min-w-0 text-[13px] font-medium leading-5"
      }
    >
      <Priority tone={tone} />
      <SkelLine width={w} />
    </b>
    <span className={"ui-kbn-skel-text flex flex-col h-[38px] ml-6"}>
      <SkelLine width="92%" height={9} line={19} />
      <SkelLine width={w - 40} height={9} line={19} />
    </span>
    <span
      className={
        "ui-kbn-card__foot flex items-center justify-between gap-2.5 min-h-6 text-[12.5px]"
      }
    >
      <span
        className={
          "ui-kbn-card__state inline-flex items-center gap-[7px] min-w-0 whitespace-nowrap"
        }
      >
        <Skeleton width={13} height={13} radius="50%" />
        <SkelLine width={88} height={8} line={24} />
      </span>
      <SkelLine width={56} height={8} line={24} />
    </span>
  </article>
);

type Sort = "Manual" | "Title" | "Most comments";
const sortIcons = {
  Manual: DragDropVerticalIcon,
  Title: SortingAZ01Icon,
  "Most comments": BubbleChatIcon,
};

export function ProjectBoardScreen({
  columns: columnList = columns,
  cards: cardList = cards,
  loading,
  empty: emptyProp,
  ...props
}: ProjectBoardScreenProps) {
  const empty = !!emptyProp && !loading;
  const [items, setItems] = useState(() => (empty ? [] : cardList));
  const [wasEmpty, setWasEmpty] = useState(empty);
  if (wasEmpty !== empty) {
    setWasEmpty(empty);
    setItems(empty ? [] : cardList);
  }
  const [view, setView] = useState<"board" | "list">("board");
  const [sort, setSort] = useState<Sort>("Manual");
  const [hidden, setHidden] = useState<string[]>([]);
  const [starred, setStarred] = useState(false);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<{ column: string; before: string | null } | null>(null);
  const [toast, showToast] = useToast();

  const [openId, setOpenId] = useState<string | null>(null);

  const [scope, setScope] = useState<"all" | "open" | "done">("all");
  const [creating, setCreating] = useState<string | null>(null);

  const root = useRef<HTMLDivElement>(null);
  const nextNumber = useRef(
    Math.max(0, ...cardList.map((c) => Number(c.id.replace(/\D/g, "")) || 0)) + 1,
  );
  const create = (card: Omit<KanbanCard, "id">) => {
    const id = `k${nextNumber.current++}`;
    setItems((list) => [...list, { ...card, id }]);
    showToast(`${issueNumber({ ...card, id })} created`);
  };

  const opened = loading ? undefined : items.find((c) => c.id === openId);

  const lastOpen = useRef<string | null>(null);
  useEffect(() => {
    const before = lastOpen.current;
    lastOpen.current = openId;
    const el = root.current;
    if (!el) return;
    if (openId && !before)
      el.querySelector<HTMLElement>(".ui-kbn-issue")?.focus({ preventScroll: true });
    if (!openId && before) el.querySelector<HTMLElement>(`[data-card="${before}"]`)?.focus();
  }, [openId]);

  useEffect(() => {
    if (!openId) return;
    const key = (e: globalThis.KeyboardEvent) => {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        document.querySelector(".ui-as-popover, .ui-kbn-modal")
      )
        return;
      setOpenId(null);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [openId]);
  const update = (id: string, change: Partial<KanbanCard>) =>
    setItems((list) => list.map((c) => (c.id === id ? { ...c, ...change } : c)));

  const sorted = (list: KanbanCard[]) =>
    sort === "Title"
      ? [...list].sort((a, b) => a.title.localeCompare(b.title))
      : sort === "Most comments"
        ? [...list].sort((a, b) => (b.comments ?? 0) - (a.comments ?? 0))
        : list;
  const inColumn = (id: string) => sorted(items.filter((c) => c.column === id));
  const shown = columnList.filter(
    (c) =>
      !hidden.includes(c.id) &&
      (scope === "all" || (scope === "done" ? c.tone === "done" : c.tone !== "done")),
  );

  const move = (column: string, before: string | null) => {
    if (!drag) return;
    setItems((list) => {
      const card = list.find((c) => c.id === drag);
      if (!card) return list;
      const rest = list.filter((c) => c.id !== drag);
      const at = before ? rest.findIndex((c) => c.id === before) : rest.length;
      rest.splice(at < 0 ? rest.length : at, 0, { ...card, column });
      return rest;
    });
    const to = columnList.find((c) => c.id === column);
    const card = items.find((c) => c.id === drag);
    if (to && card && card.column !== column) showToast(`Moved to ${to.label}`);
  };
  const endDrag = () => {
    setDrag(null);
    setOver(null);
  };
  const overCard = (e: DragEvent<HTMLElement>, column: string, card: KanbanCard) => {
    if (!drag) return;
    e.preventDefault();
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    const list = inColumn(column);
    const next =
      e.clientY > r.top + r.height / 2
        ? (list[list.findIndex((c) => c.id === card.id) + 1]?.id ?? null)
        : card.id;
    if (over?.column !== column || over.before !== next) setOver({ column, before: next });
  };

  const footer = (card: KanbanCard) => (
    <span
      className={
        "ui-kbn-card__foot flex items-center justify-between gap-2.5 min-h-6 text-[12.5px]"
      }
    >
      {card.status && (
        <span
          className={
            "ui-kbn-card__state inline-flex items-center gap-[7px] min-w-0 whitespace-nowrap"
          }
        >
          <StatusMark status={card.status} />
          <span>{statusText[card.status]}</span>
        </span>
      )}
      <span
        className={
          "ui-kbn-card__counts inline-flex flex-none items-center ml-auto text-[12px] tabular-nums"
        }
      >
        {card.comments !== undefined && (
          <span
            title={`${card.comments.toLocaleString("en-US")} ${card.comments === 1 ? "comment" : "comments"}`}
          >
            <Icon icon={BubbleChatIcon} size={13} />
            {count(card.comments)}
          </span>
        )}
        {card.attachments !== undefined && (
          <span
            title={`${card.attachments.toLocaleString("en-US")} ${card.attachments === 1 ? "attachment" : "attachments"}`}
          >
            <Icon icon={Attachment01Icon} size={13} />
            {count(card.attachments)}
          </span>
        )}
      </span>
    </span>
  );

  const cardView = (card: KanbanCard, column: KanbanColumn, i: number): ReactNode => (
    <Fragment key={card.id}>
      {over?.column === column.id && over.before === card.id && drag !== card.id && (
        <span className={"ui-kbn-drop block flex-none h-0.5 rounded-[1px]"} aria-hidden="true" />
      )}
      <article
        className={
          "ui-kbn-card flex gap-1.5 [padding:12px_14px_10px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] [transition:box-shadow_160ms_ease,_opacity_160ms_ease] ui-as-rise"
        }
        style={{ "--i": i } as CSSProperties}
        data-dragging={drag === card.id || undefined}
        draggable
        tabIndex={0}
        role="button"
        data-card={card.id}
        aria-label={card.title}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", card.title);

          window.setTimeout(() => setDrag(card.id));
        }}
        onDragOver={(e) => overCard(e, column.id, card)}
        onDragEnd={endDrag}
        onClick={() => setOpenId(card.id)}
        onKeyDown={(e) => pressKey(e, () => setOpenId(card.id))}
      >
        <b
          className={
            "ui-kbn-card__title flex items-start gap-2 min-w-0 text-[13px] font-medium leading-5"
          }
        >
          <Priority tone={column.tone} />
          <span title={card.title}>{card.title}</span>
        </b>
        <p
          className={"ui-kbn-card__text h-[38px] text-[12.5px] leading-[19px]"}
          data-empty={!card.description || undefined}
          title={card.description || undefined}
        >
          {card.description || "No description"}
        </p>
        {footer(card)}
      </article>
    </Fragment>
  );

  return (
    <WorkspaceShellScreen active="Board" nav={nav} groups={groups} {...props}>
      <div ref={root} className={"ui-kbn flex flex-col h-full min-h-0"}>
        <header className={"ui-kbn__bar flex flex-none items-center justify-between gap-3"}>
          <span
            className={"ui-kbn__path flex items-center gap-2 min-w-0 text-[13px] whitespace-nowrap"}
          >
            <span>Inbox</span>
            <i>/</i>
            {opened ? (
              <>
                <button
                  type="button"
                  className={"ui-kbn__crumb text-inherit"}
                  onClick={() => setOpenId(null)}
                >
                  Overview
                </button>
                <i>/</i>
                <b
                  className={"ui-kbn__crumb-issue overflow-hidden max-w-[360px] text-ellipsis"}
                  title={opened.title}
                >
                  <span>{issueNumber(opened)}</span> {opened.title}
                </b>
              </>
            ) : (
              <b>Overview</b>
            )}
            <button
              type="button"
              className={
                "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-kbn__star w-[26px] h-[26px]"
              }
              aria-label={starred ? "Remove from favorites" : "Add to favorites"}
              aria-pressed={starred}
              onClick={() => setStarred((s) => !s)}
            >
              <Icon icon={StarIcon} size={15} />
            </button>
          </span>
          {opened ? (
            <span className={"ui-kbn__tools flex flex-none items-center gap-1"}>
              {(() => {
                const order = columnList.flatMap((c) => inColumn(c.id));
                const at = order.findIndex((c) => c.id === opened.id);
                return (
                  <>
                    <span className={"ui-kbn__pos mr-1 text-[12px] tabular-nums"}>
                      {at + 1} / {order.length}
                    </span>
                    <button
                      type="button"
                      className={
                        "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                      }
                      aria-label="Previous issue"
                      disabled={at <= 0}
                      onClick={() => setOpenId(order[at - 1].id)}
                    >
                      <Icon icon={ArrowUp01Icon} size={15} />
                    </button>
                    <button
                      type="button"
                      className={
                        "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                      }
                      aria-label="Next issue"
                      disabled={at >= order.length - 1}
                      onClick={() => setOpenId(order[at + 1].id)}
                    >
                      <Icon icon={ArrowDown01Icon} size={15} />
                    </button>
                    <button
                      type="button"
                      className={
                        "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                      }
                      aria-label="Close issue"
                      onClick={() => setOpenId(null)}
                    >
                      <Icon icon={Cancel01Icon} size={15} />
                    </button>
                  </>
                );
              })()}
            </span>
          ) : (
            <span className={"ui-kbn__tools flex flex-none items-center gap-1"}>
              <Dropdown
                align="end"
                title="Show columns"
                className="ui-kbn__menu"
                items={columnList.map((c) => ({
                  label: c.label,
                  logo: <Priority tone={c.tone} />,
                  checked: !hidden.includes(c.id),
                  onSelect: () =>
                    setHidden((h) =>
                      h.includes(c.id) ? h.filter((x) => x !== c.id) : [...h, c.id],
                    ),
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-kbn__tool inline-flex items-center gap-1.5 h-[30px] py-0 px-2.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_3px)] text-[13px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                    }
                    aria-expanded={open}
                    data-active={hidden.length > 0 || undefined}
                    onClick={toggle}
                  >
                    <Icon icon={FilterIcon} size={15} />
                    Filter
                    {hidden.length > 0 && (
                      <span
                        className={
                          "ui-kbn__badge grid place-items-center min-w-4 h-4 rounded-full text-[11px]"
                        }
                      >
                        {hidden.length}
                      </span>
                    )}
                  </button>
                )}
              />
              <Dropdown
                align="end"
                title="Sort cards"
                className="ui-kbn__menu"
                items={(["Manual", "Title", "Most comments"] as Sort[]).map((s) => ({
                  label: s,
                  icon: sortIcons[s],
                  checked: s === sort,
                  onSelect: () => setSort(s),
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-kbn__tool inline-flex items-center gap-1.5 h-[30px] py-0 px-2.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_3px)] text-[13px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                    }
                    aria-expanded={open}
                    onClick={toggle}
                  >
                    <Icon icon={SortingAZ01Icon} size={15} />
                    Sort by
                    <Icon icon={ArrowDown01Icon} size={14} />
                  </button>
                )}
              />
              <span
                className={"ui-kbn__seg inline-flex gap-0.5 ml-1.5 p-[3px]"}
                role="radiogroup"
                aria-label="View"
                onKeyDown={arrowPick}
              >
                {(["board", "list"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={view === v}
                    tabIndex={view === v ? 0 : -1}
                    onClick={() => setView(v)}
                  >
                    {v === "board" ? "Board" : "List"}
                  </button>
                ))}
              </span>
            </span>
          )}
        </header>

        {!opened && (
          <div className={"ui-kbn__toolbar flex flex-none items-center justify-between gap-3"}>
            <span
              className={"ui-kbn__scopes flex gap-1"}
              role="tablist"
              aria-label="Issues"
              onKeyDown={arrowPick}
            >
              {(
                [
                  ["all", "All tasks"],
                  ["open", "Open"],
                  ["done", "Completed"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={scope === id}
                  tabIndex={scope === id ? 0 : -1}
                  onClick={() => setScope(id)}
                >
                  {label}
                  {!loading && (
                    <span>
                      {id === "all"
                        ? items.length
                        : items.filter(
                            (c) =>
                              (columnList.find((x) => x.id === c.column)?.tone === "done") ===
                              (id === "done"),
                          ).length}
                    </span>
                  )}
                </button>
              ))}
            </span>
            <button
              type="button"
              className={"ui-kbn__new inline-flex items-center gap-1.5 h-7 text-[13px] font-medium"}
              onClick={() => setCreating(shown[0]?.id ?? columnList[0]?.id ?? "")}
            >
              <Icon icon={PlusSignIcon} size={14} />
              New task
            </button>
          </div>
        )}

        {opened ? (
          <IssueDetail
            key={opened.id}
            card={opened}
            columns={columnList}
            onChange={(change) => update(opened.id, change)}
            showToast={showToast}
          />
        ) : !loading && items.length === 0 ? (
          <div className={"ui-kbn__none flex min-h-0"}>
            <EmptyState
              icon={CheckListIcon}
              title="No tasks yet"
              text="Issues and tasks show up here in their columns – add the first one to get started."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Icon icon={PlusSignIcon} size={15} />}
                  onClick={() => setCreating(shown[0]?.id ?? columnList[0]?.id ?? "")}
                >
                  New task
                </Button>
              }
            />
          </div>
        ) : view === "board" ? (
          <div className={"ui-kbn__board flex flex-1 gap-2.5 min-h-0 overflow-x-auto"} key="board">
            {shown.map((column, ci) => {
              const list = inColumn(column.id);
              return (
                <section
                  key={column.id}
                  className={
                    "ui-kbn-col flex max-w-[340px] min-w-0 min-h-0 p-1 [border-radius:calc(var(--ui-radius-lg,_10px)_+_4px)] [background:var(--frame)] [transition:background-color_160ms_ease] ui-as-rise"
                  }
                  style={{ "--i": ci } as CSSProperties}
                  aria-label={column.label}
                  data-over={(drag && over?.column === column.id) || undefined}
                  onDragOver={(e) => {
                    if (!drag) return;
                    e.preventDefault();
                    if (over?.column !== column.id || over.before !== null)
                      setOver({ column: column.id, before: null });
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (over) move(over.column, over.before);
                    endDrag();
                  }}
                >
                  <header className={"ui-kbn-col__head grid items-center h-9"}>
                    <Priority tone={column.tone} />
                    <span
                      className={
                        "ui-kbn-col__label overflow-hidden text-[11px] font-medium text-center uppercase whitespace-nowrap text-ellipsis"
                      }
                      title={column.label}
                    >
                      {column.label}
                    </span>
                    {!loading && (
                      <span
                        className={
                          "ui-kbn-col__count min-w-5 text-[11.5px] leading-[18px] text-center tabular-nums"
                        }
                      >
                        {list.length}
                      </span>
                    )}
                  </header>
                  {loading ? (
                    <Loading
                      label={`Loading ${column.label}`}
                      className={"ui-kbn-col__cards flex gap-1.5 min-h-0 overflow-y-auto"}
                    >
                      {skelCards[ci % skelCards.length].map((w, i) => (
                        <SkelCard key={i} tone={column.tone} w={w} />
                      ))}
                    </Loading>
                  ) : (
                    <div className={"ui-kbn-col__cards flex gap-1.5 min-h-0 overflow-y-auto"}>
                      {list.length === 0 && !drag && (
                        <p className={"ui-kbn-col__empty text-[12.5px]"}>No issues</p>
                      )}
                      {list.map((card, i) => cardView(card, column, i))}
                      {over?.column === column.id && over.before === null && drag && (
                        <span
                          className={"ui-kbn-drop block flex-none h-0.5 rounded-[1px]"}
                          aria-hidden="true"
                        />
                      )}
                      {!drag && (
                        <button
                          type="button"
                          className={
                            "ui-kbn-col__add grid flex-none place-items-center h-[26px] opacity-0"
                          }
                          aria-label={`New task in ${column.label}`}
                          onClick={() => setCreating(column.id)}
                        >
                          <Icon icon={PlusSignIcon} size={15} />
                        </button>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        ) : (
          <div className={"ui-kbn__list flex-1 min-h-0 overflow-auto"} key="list">
            {shown.map((column, ci) => {
              const list = inColumn(column.id);
              return (
                <section
                  key={column.id}
                  className={"ui-kbn-group flex flex-col gap-0.5"}
                  aria-label={column.label}
                >
                  <header
                    className={
                      "ui-kbn-group__head sticky top-0 z-1 flex items-center gap-2 h-[34px] mb-1 text-[12.5px] font-medium"
                    }
                  >
                    <Priority tone={column.tone} />
                    <span
                      className={
                        "ui-kbn-group__label min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                      }
                      title={column.label}
                    >
                      {column.label}
                    </span>
                    {!loading && (
                      <span
                        className={
                          "ui-kbn-col__count min-w-5 text-[11.5px] leading-[18px] text-center tabular-nums"
                        }
                      >
                        {list.length}
                      </span>
                    )}
                  </header>
                  {loading && (
                    <Loading
                      label={`Loading ${column.label}`}
                      className={"ui-kbn-skel-rows flex flex-col gap-0.5"}
                    >
                      {skelCards[ci % skelCards.length].map((w, i) => (
                        <div
                          key={i}
                          className={
                            "ui-kbn-row flex items-center gap-3 h-[42px] py-0 px-3 [border-radius:calc(var(--ui-radius-sm,_5px)_+_5px)] cursor-pointer text-[13px] [transition:background-color_120ms_ease]"
                          }
                          data-skel=""
                        >
                          <SkelLine
                            className={"ui-kbn-row__id flex-none w-10 text-[12px] tabular-nums"}
                            width={28}
                            height={8}
                            line={16}
                          />
                          <SkelLine
                            className={"ui-kbn-skel-title flex-none max-w-[34%]"}
                            width={w}
                          />
                          <SkelLine
                            className={
                              "ui-kbn-row__text flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                            }
                            width={`${[72, 58, 66][i % 3]}%`}
                          />
                          <span className={"ui-kbn-row__end flex-none w-[232px] ml-auto"}>
                            <span
                              className={
                                "ui-kbn-card__foot flex items-center justify-between gap-2.5 min-h-6 text-[12.5px]"
                              }
                            >
                              <span
                                className={
                                  "ui-kbn-card__state inline-flex items-center gap-[7px] min-w-0 whitespace-nowrap"
                                }
                              >
                                <Skeleton width={13} height={13} radius="50%" />
                                <SkelLine width={88} height={8} line={24} />
                              </span>
                              <SkelLine
                                className="ui-kbn-skel-counts"
                                width={56}
                                height={8}
                                line={24}
                              />
                            </span>
                          </span>
                        </div>
                      ))}
                    </Loading>
                  )}
                  {!loading && list.length === 0 && (
                    <p className={"ui-kbn-col__empty text-[12.5px]"}>No issues</p>
                  )}
                  {!loading &&
                    list.map((card, i) => (
                      <div
                        key={card.id}
                        className={
                          "ui-kbn-row flex items-center gap-3 h-[42px] py-0 px-3 [border-radius:calc(var(--ui-radius-sm,_5px)_+_5px)] cursor-pointer text-[13px] [transition:background-color_120ms_ease] ui-as-rise"
                        }
                        style={{ "--i": i } as CSSProperties}
                        tabIndex={0}
                        role="button"
                        data-card={card.id}
                        onClick={() => setOpenId(card.id)}
                        onKeyDown={(e) => pressKey(e, () => setOpenId(card.id))}
                      >
                        <span className={"ui-kbn-row__id flex-none w-10 text-[12px] tabular-nums"}>
                          {issueNumber(card)}
                        </span>
                        <b
                          className={
                            "ui-kbn-row__title flex-none max-w-[34%] overflow-hidden font-medium whitespace-nowrap text-ellipsis"
                          }
                          title={card.title}
                        >
                          {card.title}
                        </b>
                        {card.description && (
                          <span
                            className={
                              "ui-kbn-row__text flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                            }
                            title={card.description}
                          >
                            {card.description}
                          </span>
                        )}
                        <span className={"ui-kbn-row__end flex-none w-[232px] ml-auto"}>
                          {footer(card)}
                        </span>
                      </div>
                    ))}
                </section>
              );
            })}
          </div>
        )}
      </div>
      {creating !== null &&
        root.current?.closest(".ui-as-app") &&
        createPortal(
          <NewIssue
            columns={columnList}
            column={creating}
            onCreate={create}
            onClose={() => setCreating(null)}
          />,
          root.current.closest(".ui-as-app") as Element,
        )}
      {toast}
    </WorkspaceShellScreen>
  );
}

function NewIssue({
  columns,
  column: firstColumn,
  onCreate,
  onClose,
}: {
  columns: KanbanColumn[];
  column: string;
  onCreate: (card: Omit<KanbanCard, "id">) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<KanbanStatus>("progress");
  const [column, setColumn] = useState(firstColumn);
  const [assignee, setAssignee] = useState<string | undefined>();
  const [labels, setLabels] = useState<string[]>([]);
  const [project, setProject] = useState<string | undefined>();
  const [more, setMore] = useState(false);
  const [wide, setWide] = useState(false);
  const titleField = useRef<HTMLInputElement>(null);
  const col = columns.find((c) => c.id === column) ?? columns[0];

  const [opener] = useState(() =>
    typeof document === "undefined" ? null : (getActiveElement() as HTMLElement | null),
  );
  useEffect(() => {
    titleField.current?.focus();
    return () => opener?.focus?.();
  }, [opener]);

  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(".ui-kbn-modal .ui-as-popover")) onClose();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);

  const submit = () => {
    const name = title.trim();
    if (!name) return titleField.current?.focus();
    onCreate({
      column,
      title: name,
      description: description.trim() || undefined,
      status,
      comments: 0,
      assignee,
      labels,
      project,
    });
    if (!more) return onClose();

    setTitle("");
    setDescription("");
    titleField.current?.focus();
  };

  const row = (label: string, control: ReactNode) => (
    <div className={"ui-kbn-create__row flex items-center justify-between gap-2 min-h-9 pl-2"}>
      <span>{label}</span>
      {control}
    </div>
  );

  return (
    <div
      className={
        "ui-kbn-modal absolute inset-0 z-70 flex justify-center items-center py-6 px-4 [background:rgba(0,_0,_0,_0.16)] [animation:ui-kbn-fade_180ms_ease_both]"
      }
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={"ui-kbn-modal__box flex flex-col w-full max-w-[720px] max-h-full overflow-auto"}
        data-wide={wide || undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ui-kbn-create-title"
        onKeyDown={(e) => {
          trapTab(e);
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit();
          }
        }}
      >
        <header className={"ui-kbn-modal__head flex items-center gap-1"}>
          <span
            className={
              "ui-kbn-modal__icon grid flex-none place-items-center w-[30px] h-[30px] mr-2 rounded-[9px]"
            }
            aria-hidden="true"
          >
            <Icon icon={PlusSignIcon} size={15} />
          </span>
          <span className={"ui-kbn-modal__heading grid flex-1 min-w-0"}>
            <b id="ui-kbn-create-title">Create task</b>
            <small>Goes to the {col.label.toLowerCase()} column</small>
          </span>
          <button
            type="button"
            className={
              "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
            }
            aria-label={wide ? "Smaller window" : "Bigger window"}
            onClick={() => setWide((w) => !w)}
          >
            <Icon icon={wide ? MinimizeScreenIcon : MaximizeScreenIcon} size={15} />
          </button>
          <button
            type="button"
            className={
              "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
            }
            aria-label="Close"
            onClick={onClose}
          >
            <Icon icon={Cancel01Icon} size={15} />
          </button>
        </header>

        <div className={"ui-kbn-create grid"}>
          <div className={"ui-kbn-create__main flex flex-col gap-3.5 p-[18px]"}>
            <TextField
              ref={titleField}
              className="ui-kbn-create__field"
              inputClassName="ui-kbn-create__title"
              label="Title"
              size="lg"
              value={title}
              placeholder="What needs to happen?"
              autoFocus
              onChange={(e) => setTitle(e.target.value)}
            />
            <TextArea
              className="ui-kbn-create__field"
              label="Description"
              minRows={wide ? 12 : 5}
              maxRows={wide ? 24 : 12}
              value={description}
              placeholder="Add details, steps or links…"
              onChange={(e) => setDescription(e.target.value)}
            />
            <button
              type="button"
              className={
                "ui-kbn__tool inline-flex items-center gap-1.5 h-[30px] py-0 px-2.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_3px)] text-[13px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-kbn-create__attach self-start ml-[-8px]"
              }
            >
              <Icon icon={Attachment01Icon} size={15} />
              Attach files
            </button>
          </div>

          <div className={"ui-kbn-create__side flex flex-col gap-0.5"} aria-label="Details">
            {row(
              "Status",
              <Dropdown
                align="end"
                items={(Object.keys(statusText) as KanbanStatus[]).map((st) => ({
                  label: statusText[st],
                  logo: <StatusMark status={st} />,
                  checked: st === status,
                  onSelect: () => setStatus(st),
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-kbn-props__value inline-flex items-center gap-[7px] max-w-full h-[30px] text-[13px] whitespace-nowrap"
                    }
                    aria-expanded={open}
                    onClick={toggle}
                  >
                    <StatusMark status={status} />
                    {statusText[status]}
                  </button>
                )}
              />,
            )}
            {row(
              "Priority",
              <Dropdown
                align="end"
                items={columns.map((c) => ({
                  label: c.label,
                  logo: <Priority tone={c.tone} />,
                  checked: c.id === column,
                  onSelect: () => setColumn(c.id),
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-kbn-props__value inline-flex items-center gap-[7px] max-w-full h-[30px] text-[13px] whitespace-nowrap"
                    }
                    aria-expanded={open}
                    title={col.label}
                    onClick={toggle}
                  >
                    <Priority tone={col.tone} />
                    <span className={"ui-kbn-create__clip min-w-0 overflow-hidden text-ellipsis"}>
                      {col.label}
                    </span>
                  </button>
                )}
              />,
            )}
            {row(
              "Assignee",
              <Dropdown
                align="end"
                items={people.map((p) => ({
                  label: p,
                  logo: <Avatar name={p} />,
                  checked: p === assignee,
                  onSelect: () => setAssignee(p === assignee ? undefined : p),
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-kbn-props__value inline-flex items-center gap-[7px] max-w-full h-[30px] text-[13px] whitespace-nowrap"
                    }
                    aria-expanded={open}
                    data-empty={!assignee || undefined}
                    onClick={toggle}
                  >
                    {assignee ? <Avatar name={assignee} /> : <Icon icon={UserIcon} size={14} />}
                    <span className={"ui-kbn-create__clip min-w-0 overflow-hidden text-ellipsis"}>
                      {assignee ?? "Nobody"}
                    </span>
                  </button>
                )}
              />,
            )}
            {row(
              "Labels",
              <Dropdown
                align="end"
                title="Labels"
                items={labelChoices.map((l) => ({
                  label: l,
                  icon: Tag01Icon,
                  checked: labels.includes(l),
                  onSelect: () =>
                    setLabels((x) => (x.includes(l) ? x.filter((y) => y !== l) : [...x, l])),
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-kbn-props__value inline-flex items-center gap-[7px] max-w-full h-[30px] text-[13px] whitespace-nowrap"
                    }
                    aria-expanded={open}
                    data-empty={!labels.length || undefined}
                    onClick={toggle}
                  >
                    <Icon icon={Tag01Icon} size={14} />
                    <span className={"ui-kbn-create__clip min-w-0 overflow-hidden text-ellipsis"}>
                      {labels.length ? labels.join(", ") : "None"}
                    </span>
                  </button>
                )}
              />,
            )}
            {row(
              "Project",
              <Dropdown
                align="end"
                items={projectChoices.map((p) => ({
                  label: p,
                  icon: CubeIcon,
                  checked: p === project,
                  onSelect: () => setProject(p === project ? undefined : p),
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-kbn-props__value inline-flex items-center gap-[7px] max-w-full h-[30px] text-[13px] whitespace-nowrap"
                    }
                    aria-expanded={open}
                    data-empty={!project || undefined}
                    onClick={toggle}
                  >
                    <Icon icon={CubeIcon} size={14} />
                    <span className={"ui-kbn-create__clip min-w-0 overflow-hidden text-ellipsis"}>
                      {project ?? "None"}
                    </span>
                  </button>
                )}
              />,
            )}
          </div>
        </div>

        <footer className={"ui-kbn-modal__foot flex items-center gap-2"}>
          <Switch
            className="ui-kbn-switch"
            size="sm"
            label="Create another"
            checked={more}
            onChange={(e) => setMore(e.target.checked)}
          />
          <button
            type="button"
            className={"ui-kbn-modal__cancel h-8 text-[13px]"}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className={
              "ui-kbn-modal__create inline-flex items-center gap-2 h-8 text-[13px] font-medium"
            }
            onClick={submit}
          >
            Create task
            <kbd>⌘↵</kbd>
          </button>
        </footer>
      </div>
    </div>
  );
}

const numberOf = (card: KanbanCard) => Number(card.id.replace(/\D/g, "")) || 0;
const issueNumber = (card: KanbanCard) => `#${100 + numberOf(card)}`;
const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => Array.from(w)[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
const Avatar = ({ name }: { name: string }) => (
  <span
    className={
      "ui-kbn-avatar grid leading-none flex-none place-items-center w-[22px] h-[22px] rounded-[50%] text-[9.5px] font-semibold"
    }
    aria-hidden="true"
  >
    {initialsOf(name)}
  </span>
);

type Entry = { id: number; who: string; text: string; when: string; comment?: boolean };

function IssueDetail({
  card,
  columns,
  onChange,
  showToast,
}: {
  card: KanbanCard;
  columns: KanbanColumn[];
  onChange: (change: Partial<KanbanCard>) => void;
  showToast: (text: string) => void;
}) {
  const n = numberOf(card);
  const column = columns.find((c) => c.id === card.column) ?? columns[0];
  const assignee = card.assignee ?? people[n % people.length];
  const labels = card.labels ?? [labelChoices[n % labelChoices.length]];
  const project = card.project ?? projectChoices[n % projectChoices.length];
  const [subs, setSubs] = useState(() =>
    card.description
      ? [
          { id: 1, title: "Reproduce it on staging", done: true },
          { id: 2, title: "Write a fix and a test", done: false },
        ]
      : [],
  );
  const [adding, setAdding] = useState(false);
  const [comment, setComment] = useState("");
  const [subscribed, setSubscribed] = useState(true);
  const [log, setLog] = useState<Entry[]>(() => [
    { id: 1, who: assignee, text: "created the issue", when: "3 days ago" },
    {
      id: 2,
      who: "Tom Fischer",
      text: `set the priority to ${column.label.toLowerCase()}`,
      when: "2 days ago",
    },
    ...(card.comments
      ? [
          {
            id: 3,
            who: "Lea Braun",
            text: "I can reproduce it on staging – the logs are attached.",
            when: "Yesterday",
            comment: true,
          },
        ]
      : []),
  ]);
  const note = (text: string) =>
    setLog((l) => [...l, { id: Date.now(), who: "Alex Morgan", text, when: "Just now" }]);

  const description = useRef<HTMLTextAreaElement>(null);
  const titleBox = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    for (const el of [description.current, titleBox.current]) {
      if (!el) continue;
      el.style.height = "0px";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [card.description, card.title]);

  const send = () => {
    const text = comment.trim();
    if (!text) return;
    setLog((l) => [
      ...l,
      { id: Date.now(), who: "Alex Morgan", text, when: "Just now", comment: true },
    ]);
    setComment("");
  };

  const done = subs.filter((x) => x.done).length;
  return (
    <div
      className={
        "ui-kbn-issue grid flex-1 [grid-template-columns:minmax(0,_1fr)_288px] items-start gap-10 min-h-0 [padding:28px_32px_40px_48px] overflow-y-auto"
      }
      tabIndex={-1}
      aria-label={`Issue ${issueNumber(card)}`}
    >
      <div className={"ui-kbn-issue__main flex flex-col min-w-0 max-w-[720px] ui-as-rise"}>
        <textarea
          ref={titleBox}
          className={"ui-kbn-issue__title block w-full p-0 border-0 bg-transparent"}
          value={card.title}
          aria-label="Title"
          rows={1}
          onChange={(e) => onChange({ title: e.target.value.replace(/\n/g, " ") })}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), e.currentTarget.blur())}
        />
        <textarea
          ref={description}
          className={"ui-kbn-issue__text w-full min-h-6 mt-2.5 p-0 border-0 bg-transparent"}
          value={card.description ?? ""}
          placeholder="Add a description…"
          aria-label="Description"
          rows={1}
          onChange={(e) => onChange({ description: e.target.value })}
        />
        <span className={"ui-kbn-issue__actions flex gap-0.5"}>
          <button
            type="button"
            className={
              "ui-kbn__tool inline-flex items-center gap-1.5 h-[30px] py-0 px-2.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_3px)] text-[13px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
            }
            onClick={() => showToast("Attach a file – open your picker here")}
          >
            <Icon icon={Attachment01Icon} size={15} />
            Attach
          </button>
          <button
            type="button"
            className={
              "ui-kbn__tool inline-flex items-center gap-1.5 h-[30px] py-0 px-2.5 [border-radius:calc(var(--ui-radius-sm,_5px)_+_3px)] text-[13px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
            }
            onClick={() => {
              navigator.clipboard
                ?.writeText(`${location.origin}/issues/${issueNumber(card).slice(1)}`)
                .catch(() => {});
              showToast("Link copied");
            }}
          >
            <Icon icon={Link01Icon} size={15} />
            Copy link
          </button>
        </span>

        <section
          className={"ui-kbn-issue__section flex flex-col mt-7 pt-[22px]"}
          aria-label="Sub-issues"
        >
          <header
            className={"ui-kbn-issue__head flex items-center gap-2 mb-2.5 text-[14px] font-medium"}
          >
            Sub-issues
            {subs.length > 0 && (
              <span
                className={
                  "ui-kbn-col__count min-w-5 text-[11.5px] leading-[18px] text-center tabular-nums"
                }
              >
                {done}/{subs.length}
              </span>
            )}
          </header>
          {subs.map((x) => (
            <div
              key={x.id}
              className={"ui-kbn-sub relative flex items-center min-h-[34px] text-[13.5px]"}
              data-done={x.done || undefined}
            >
              <Checkbox
                checked={x.done}
                label={x.title}
                className="w-full"
                onChange={() =>
                  setSubs((list) => list.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)))
                }
              />
            </div>
          ))}
          {adding ? (
            <input
              className={"ui-kbn-sub__new h-[34px]"}
              autoFocus
              placeholder="Name the sub-issue and press Enter"
              aria-label="New sub-issue"
              onBlur={() => setAdding(false)}
              onKeyDown={(e) => {
                const title = e.currentTarget.value.trim();
                if (e.key === "Enter" && title) {
                  setSubs((list) => [...list, { id: Date.now(), title, done: false }]);
                  e.currentTarget.value = "";
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  setAdding(false);
                }
              }}
            />
          ) : (
            <button
              type="button"
              className={
                "ui-kbn-issue__add inline-flex self-start items-center gap-1.5 h-[30px] ml-[-8px] text-[13px]"
              }
              onClick={() => setAdding(true)}
            >
              <Icon icon={PlusSignIcon} size={14} />
              Add sub-issue
            </button>
          )}
        </section>

        <section
          className={"ui-kbn-issue__section flex flex-col mt-7 pt-[22px]"}
          aria-label="Activity"
        >
          <header
            className={"ui-kbn-issue__head flex items-center gap-2 mb-2.5 text-[14px] font-medium"}
          >
            Activity
            <button
              type="button"
              className={"ui-kbn-issue__sub ml-auto text-[12.5px] font-normal"}
              aria-pressed={subscribed}
              onClick={() => setSubscribed((v) => !v)}
            >
              {subscribed ? "Unsubscribe" : "Subscribe"}
            </button>
          </header>
          <ol className={"ui-kbn-log flex flex-col gap-3 p-0 list-none"}>
            {log.map((e) =>
              e.comment ? (
                <li key={e.id} className={"ui-kbn-log__comment"}>
                  <span className={"ui-kbn-log__who flex items-center gap-2 text-[13px]"}>
                    <Avatar name={e.who} />
                    <b>{e.who}</b>
                    <span>{e.when}</span>
                  </span>
                  <p>{e.text}</p>
                </li>
              ) : (
                <li
                  key={e.id}
                  className={"ui-kbn-log__event flex items-center gap-2.5 text-[13px]"}
                >
                  <Avatar name={e.who} />
                  <span>
                    <b>{e.who}</b> {e.text} · {e.when}
                  </span>
                </li>
              ),
            )}
          </ol>
          <div className={"ui-kbn-reply"}>
            <textarea
              value={comment}
              placeholder="Leave a comment…"
              aria-label="Comment"
              rows={2}
              onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <span className={"ui-kbn-reply__bar flex items-center justify-end gap-1"}>
              <button
                type="button"
                className={
                  "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                }
                aria-label="Attach a file"
                onClick={() => showToast("Attach a file – open your picker here")}
              >
                <Icon icon={Attachment01Icon} size={15} />
              </button>
              <button
                type="button"
                className={"ui-kbn-reply__send grid place-items-center w-7 h-7 rounded-full"}
                aria-label="Send comment"
                disabled={!comment.trim()}
                onClick={send}
              >
                <Icon icon={ArrowUp02Icon} size={15} />
              </button>
            </span>
          </div>
        </section>
      </div>

      <aside
        className={
          "ui-kbn-props sticky top-0 flex flex-col [padding:14px_8px_12px] [border-radius:calc(var(--ui-radius-lg,_10px)_+_4px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-as-rise"
        }
        style={{ "--i": 1 } as CSSProperties}
        aria-label="Details"
      >
        <span className={"ui-kbn-props__title text-[12px] font-medium"}>Details</span>
        <dl>
          <div>
            <dt>Status</dt>
            <dd>
              <Dropdown
                align="end"
                items={(Object.keys(statusText) as KanbanStatus[]).map((st) => ({
                  label: statusText[st],
                  logo: <StatusMark status={st} />,
                  checked: st === card.status,
                  onSelect: () => {
                    onChange({ status: st });
                    note(`changed the status to ${statusText[st].toLowerCase()}`);
                  },
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-kbn-props__value inline-flex items-center gap-[7px] max-w-full h-[30px] text-[13px] whitespace-nowrap"
                    }
                    aria-expanded={open}
                    onClick={toggle}
                  >
                    {card.status ? <StatusMark status={card.status} /> : null}
                    {card.status ? statusText[card.status] : "Set status"}
                  </button>
                )}
              />
            </dd>
          </div>
          <div>
            <dt>Priority</dt>
            <dd>
              <Dropdown
                align="end"
                items={columns.map((c) => ({
                  label: c.label,
                  logo: <Priority tone={c.tone} />,
                  checked: c.id === card.column,
                  onSelect: () => {
                    onChange({ column: c.id });
                    note(`moved it to ${c.label.toLowerCase()}`);
                  },
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-kbn-props__value inline-flex items-center gap-[7px] max-w-full h-[30px] text-[13px] whitespace-nowrap"
                    }
                    aria-expanded={open}
                    title={column.label}
                    onClick={toggle}
                  >
                    <Priority tone={column.tone} />
                    <span className={"ui-kbn-create__clip min-w-0 overflow-hidden text-ellipsis"}>
                      {column.label}
                    </span>
                  </button>
                )}
              />
            </dd>
          </div>
          <div>
            <dt>Assignee</dt>
            <dd>
              <Dropdown
                align="end"
                items={people.map((p) => ({
                  label: p,
                  logo: <Avatar name={p} />,
                  checked: p === assignee,
                  onSelect: () => {
                    onChange({ assignee: p });
                    note(`assigned it to ${p}`);
                  },
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-kbn-props__value inline-flex items-center gap-[7px] max-w-full h-[30px] text-[13px] whitespace-nowrap"
                    }
                    aria-expanded={open}
                    title={assignee}
                    onClick={toggle}
                  >
                    <Avatar name={assignee} />
                    <span className={"ui-kbn-create__clip min-w-0 overflow-hidden text-ellipsis"}>
                      {assignee}
                    </span>
                  </button>
                )}
              />
            </dd>
          </div>
          <div>
            <dt>Labels</dt>
            <dd className={"ui-kbn-props__labels flex-wrap items-center gap-1"}>
              {labels.map((l) => (
                <span
                  key={l}
                  className={
                    "ui-kbn-label max-w-full overflow-hidden whitespace-nowrap text-ellipsis text-[12px] leading-[18px]"
                  }
                  title={l}
                >
                  {l}
                </span>
              ))}
              <Dropdown
                align="end"
                title="Labels"
                items={labelChoices.map((l) => ({
                  label: l,
                  icon: Tag01Icon,
                  checked: labels.includes(l),
                  onSelect: () =>
                    onChange({
                      labels: labels.includes(l) ? labels.filter((x) => x !== l) : [...labels, l],
                    }),
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-kbn-props__plus w-[26px] h-[26px]"
                    }
                    aria-label="Edit labels"
                    aria-expanded={open}
                    onClick={toggle}
                  >
                    <Icon icon={PlusSignIcon} size={13} />
                  </button>
                )}
              />
            </dd>
          </div>
          <div>
            <dt>Project</dt>
            <dd>
              <Dropdown
                align="end"
                items={projectChoices.map((p) => ({
                  label: p,
                  icon: CubeIcon,
                  checked: p === project,
                  onSelect: () => onChange({ project: p }),
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-kbn-props__value inline-flex items-center gap-[7px] max-w-full h-[30px] text-[13px] whitespace-nowrap"
                    }
                    aria-expanded={open}
                    title={project}
                    onClick={toggle}
                  >
                    <Icon icon={CubeIcon} size={14} />
                    <span className={"ui-kbn-create__clip min-w-0 overflow-hidden text-ellipsis"}>
                      {project}
                    </span>
                  </button>
                )}
              />
            </dd>
          </div>
        </dl>
        <span className={"ui-kbn-props__meta mt-2.5 text-[12px] tabular-nums"}>
          {issueNumber(card)} · created 3 days ago
        </span>
      </aside>
    </div>
  );
}
