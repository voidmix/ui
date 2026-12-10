"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { useSmoothHeight } from "../internal/use-smooth-height";

export type ThreadAuthor = { name: string; avatar?: ReactNode | string; assistant?: boolean };

export type ThreadMessage = {
  id: string;
  author: ThreadAuthor;
  createdAt: Date | number;
  text: string;
  status?: string;
  details?: string[];
};

export type CommentThreadProps = {
  title?: string;
  messages: ThreadMessage[];
  currentUser: ThreadAuthor;
  assistant?: ThreadAuthor;
  onReply?: (text: string) => ThreadMessage | Promise<ThreadMessage | void> | void;
  onClose?: () => void;
  className?: string;
};

function ago(time: number, now: number) {
  const s = Math.max(0, Math.round((now - time) / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return d < 365 ? `${Math.round(d / 30)}mo ago` : `${Math.round(d / 365)}y ago`;
}

const count = new Intl.NumberFormat("en");

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => Array.from(w).find((c) => /[\p{L}\p{N}]/u.test(c)))
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

const ENTER_PART =
  "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both";

export function CommentThread({
  title = "Comment",
  messages: initial,
  currentUser,
  assistant,
  onReply,
  onClose,
  className,
}: CommentThreadProps) {
  const [messages, setMessages] = useState(initial);
  const [firstIds] = useState(
    () => new Set(initial.filter((m) => m.author.assistant).map((m) => m.id)),
  );
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const listRef = useRef<HTMLDivElement>(null);
  const morphRef = useSmoothHeight(listRef);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, thinking]);

  const send = async () => {
    const text = draft.trim();
    if (!text || thinking) return;
    setDraft("");
    setNow(Date.now());
    lockHeight(true);
    setMessages((m) => [
      ...m,
      { id: `m-${Date.now()}`, author: currentUser, createdAt: Date.now(), text },
    ]);
    const answer = onReply?.(text);
    if (!answer) return;
    setThinking(true);
    try {
      const reply = await answer;
      if (reply) setMessages((m) => [...m, { ...reply, createdAt: Date.now() }]);
    } finally {
      setThinking(false);
      setNow(Date.now());
    }
  };

  const lockHeight = (on: boolean) => {
    const list = listRef.current;
    if (list) list.style.maxHeight = on ? `${list.offsetHeight}px` : "";
  };

  const toggle = (id: string) => {
    lockHeight(false);
    setOpen((o) => {
      const next = new Set(o);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section
      data-slot="comment-thread"
      aria-label={title}
      className={cn(
        "@container box-border flex w-full max-w-[420px] flex-col overflow-hidden rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground antialiased shadow-xs [-webkit-tap-highlight-color:transparent] forced-colors:border-[CanvasText]",
        className,
      )}
    >
      <header
        data-slot="comment-thread-head"
        className="flex min-h-12 items-center gap-2 border-b border-border/70 py-2.5 pe-2.5 ps-4 @max-[340px]:ps-3"
      >
        <h3
          data-slot="comment-thread-title"
          className="m-0 min-w-0 line-clamp-2 text-[13px] leading-5 font-medium text-foreground [overflow-wrap:anywhere]"
          title={title}
          dir="auto"
        >
          {title}
        </h3>
        <span
          data-slot="comment-thread-count"
          className="me-auto flex-none text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums"
        >
          {count.format(messages.length)} {messages.length === 1 ? "message" : "messages"}
        </span>
        {onClose && (
          <button
            type="button"
            data-slot="comment-thread-close"
            className="grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground/75 transition-colors duration-150 hover:bg-muted/45 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-[34px] [-webkit-tap-highlight-color:transparent]"
            aria-label="Close comment"
            onClick={onClose}
          >
            <Icon d="m4.5 4.5 7 7M11.5 4.5l-7 7" />
          </button>
        )}
      </header>

      <div
        data-slot="comment-thread-morph"
        ref={morphRef}
        className="flex-none overflow-hidden data-[smooth]:transition-[height] data-[smooth]:duration-[380ms] data-[smooth]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:data-[smooth]:transition-none"
      >
        <div
          data-slot="comment-thread-list"
          ref={listRef}
          aria-live="polite"
          className="grid min-h-[var(--ui-ctc-min-height,0px)] max-h-[var(--ui-ctc-max-height,340px)] content-start gap-4 overflow-y-auto px-4 pt-4 pb-3 no-scrollbar [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(transparent,#000_12px,#000_calc(100%-10px),transparent)] [-webkit-mask-image:linear-gradient(transparent,#000_12px,#000_calc(100%-10px),transparent)] @max-[340px]:px-3"
        >
          {messages.map((m) => {
            const isOpen = open.has(m.id);
            const command = /^\/edit\b/i.test(m.text.trim());
            const baseDelay = firstIds.has(m.id) ? 700 : 0;
            const statusDelay = m.text ? baseDelay + 160 : baseDelay + 80;
            return (
              <article
                key={m.id}
                data-slot="comment-thread-message"
                data-delayed={firstIds.has(m.id) || undefined}
                className="min-w-0"
              >
                <div
                  data-slot="comment-thread-meta"
                  style={baseDelay ? { animationDelay: `${baseDelay}ms` } : undefined}
                  className={cn("flex min-w-0 items-center gap-2", ENTER_PART)}
                >
                  <Avatar author={m.author} />
                  <span
                    data-slot="comment-thread-author"
                    className="min-w-0 truncate text-[13px] leading-5 font-medium text-foreground"
                    title={m.author.name}
                    dir="auto"
                  >
                    {m.author.name}
                  </span>
                  <time
                    data-slot="comment-thread-time"
                    className="ms-auto flex-none text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums"
                    dateTime={new Date(m.createdAt).toISOString()}
                  >
                    {ago(+m.createdAt, now)}
                  </time>
                </div>

                {m.text && (
                  <p
                    data-slot="comment-thread-text"
                    style={{ animationDelay: `${baseDelay + 80}ms` }}
                    className={cn(
                      "ms-7 mt-1 mb-0 text-start text-[13px] leading-5 whitespace-pre-line text-foreground/90 [overflow-wrap:anywhere]",
                      ENTER_PART,
                    )}
                    dir="auto"
                  >
                    {command ? (
                      <>
                        <span
                          data-slot="comment-thread-command"
                          className="me-px inline-block rounded-[5px] bg-muted px-[5px] text-xs leading-[18px] font-medium text-muted-foreground"
                        >
                          /edit
                        </span>{" "}
                        {m.text.trim().replace(/^\/edit\s*/i, "")}
                      </>
                    ) : (
                      m.text
                    )}
                  </p>
                )}

                {m.status && (
                  <div
                    data-slot="comment-thread-status"
                    style={{ animationDelay: `${statusDelay}ms` }}
                    className={cn("ms-[22px] mt-1", ENTER_PART)}
                  >
                    <button
                      type="button"
                      data-slot="comment-thread-status-trigger"
                      className="group/status inline-flex h-7 max-w-full cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent pe-1 ps-1.5 text-[13px] leading-5 font-medium text-foreground/90 transition-colors duration-150 enabled:hover:bg-muted/45 disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent]"
                      aria-expanded={isOpen}
                      disabled={!m.details?.length}
                      onClick={() => toggle(m.id)}
                    >
                      <svg
                        viewBox="0 0 16 16"
                        className="block size-4 flex-none fill-success forced-colors:fill-[CanvasText]"
                        aria-hidden="true"
                      >
                        <path d="M1.5 8a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0Zm8.9-1.2a.5.5 0 0 0-.8-.6L7.44 9.23 6.35 8.15a.5.5 0 1 0-.7.7l1.5 1.5a.5.5 0 0 0 .76-.06l2.5-3.5Z" />
                      </svg>
                      <span className="min-w-0 truncate" title={m.status} dir="auto">
                        {m.status}
                      </span>
                      {!!m.details?.length && (
                        <span
                          className={cn(
                            "grid flex-none text-muted-foreground/75 transition-[transform,color] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/status:text-foreground motion-reduce:transition-none",
                            isOpen && "rotate-180",
                          )}
                        >
                          <Icon d="m5 6.5 3 3 3-3" />
                        </span>
                      )}
                    </button>
                    {!!m.details?.length && (
                      <div
                        data-slot="comment-thread-details"
                        data-open={isOpen || undefined}
                        inert={!isOpen}
                        className={cn(
                          "grid transition-[grid-template-rows] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                        )}
                      >
                        <ul className="m-0 min-h-0 list-none overflow-hidden p-0 ps-7">
                          {m.details.map((d, i) => (
                            <li
                              key={i}
                              dir="auto"
                              style={isOpen ? { transitionDelay: `${60 + i * 60}ms` } : undefined}
                              className={cn(
                                "relative mt-1 first:mt-0.5 text-start text-[13px] leading-5 text-muted-foreground [overflow-wrap:anywhere]",
                                "before:pointer-events-none before:absolute before:-start-[14.5px] before:-top-[3px] before:h-[13.5px] before:w-[9px] before:rounded-es-[5px] before:border-s before:border-b before:border-border before:content-['']",
                                "first:before:-top-1.5 first:before:h-[16.5px] [@media(pointer:coarse)]:first:before:-top-[9px] [@media(pointer:coarse)]:first:before:h-[19.5px]",
                                "forced-colors:before:border-[CanvasText] motion-reduce:transition-none",
                                isOpen
                                  ? "translate-y-0 opacity-100 transition-[opacity,transform] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                                  : "-translate-y-1 opacity-0 transition-[opacity,transform] duration-150 ease-out",
                              )}
                            >
                              {d}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}

          {thinking && assistant && (
            <article
              data-slot="comment-thread-thinking"
              className="min-w-0"
              aria-label={`${assistant.name} is thinking`}
            >
              <div className={cn("flex min-w-0 items-center gap-2", ENTER_PART)}>
                <Avatar author={assistant} />
                <span className="min-w-0 truncate text-[13px] leading-5 font-medium text-foreground">
                  {assistant.name}
                </span>
              </div>
              <p
                style={{ animationDelay: "80ms" }}
                className={cn(
                  "ms-7 mt-1 mb-0 text-start text-[13px] leading-5 whitespace-pre-line text-foreground/90 [overflow-wrap:anywhere]",
                  ENTER_PART,
                )}
              >
                <span className="relative inline-block text-muted-foreground">
                  Thinking…
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 whitespace-nowrap bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.82)_50%,transparent_62%)] bg-[length:300%_100%] bg-no-repeat bg-clip-text text-transparent dark:bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.95)_50%,transparent_62%)] motion-safe:animate-[shimmer_1.4s_linear_infinite] motion-reduce:hidden"
                  >
                    Thinking…
                  </span>
                </span>
              </p>
            </article>
          )}
        </div>
      </div>

      <form
        data-slot="comment-thread-composer"
        className="m-0 flex flex-none items-center gap-2 pt-1 pe-2.5 pb-2.5 ps-4 @max-[340px]:ps-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          data-slot="comment-thread-input"
          className="m-0 h-7 min-w-0 flex-1 border-0 bg-transparent p-0 font-sans text-[13px] leading-5 text-foreground caret-info outline-none placeholder:text-muted-foreground/60 placeholder:opacity-100 focus-visible:outline-none [@media(pointer:coarse)]:h-[34px]"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={assistant ? `Reply, or ask @${assistant.name}…` : "Add comment…"}
          aria-label="Reply"
        />
        <button
          type="submit"
          data-slot="comment-thread-send"
          className="grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-primary p-0 text-primary-foreground transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] enabled:active:scale-[0.94] disabled:cursor-default disabled:bg-muted disabled:text-muted-foreground/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-[34px] [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[ButtonText]"
          aria-label="Send reply"
          disabled={!draft.trim() || thinking}
        >
          <svg
            viewBox="0 0 16 16"
            className="block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6]"
            aria-hidden="true"
          >
            <path d="M8 12.5v-9M4.25 7.25 8 3.5l3.75 3.75" />
          </svg>
        </button>
      </form>
    </section>
  );
}

function Avatar({ author }: { author: ThreadAuthor }) {
  const [failed, setFailed] = useState(false);
  if (author.avatar && typeof author.avatar !== "string") {
    return (
      <span
        data-slot="comment-thread-avatar"
        className="grid size-5 flex-none place-items-center overflow-hidden rounded-full [&_svg]:size-full"
      >
        {author.avatar}
      </span>
    );
  }
  if (typeof author.avatar === "string" && !failed) {
    return (
      <img
        data-slot="comment-thread-avatar"
        className="size-5 flex-none rounded-full object-cover ring-1 ring-border/70"
        src={author.avatar}
        alt=""
        width={20}
        height={20}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span
      data-slot="comment-thread-avatar"
      className="grid size-5 flex-none place-items-center overflow-hidden rounded-full bg-muted text-[9px] leading-none font-medium text-muted-foreground"
      aria-hidden="true"
    >
      {initials(author.name)}
    </span>
  );
}

export function AssistantMark() {
  const id = useId();
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      className="block size-full flex-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`${id}-fill`}
          x1="3"
          y1="3"
          x2="21"
          y2="21"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#5b9dff" />
          <stop offset="0.5" stopColor="#2f6bff" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="12" fill={`url(#${id}-fill)`} />
    </svg>
  );
}

const Icon = ({ d }: { d: string }) => (
  <svg
    viewBox="0 0 16 16"
    className="block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1]"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
