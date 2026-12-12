"use client";
import { useSchedule } from "../internal/use-schedule";

import { initials } from "../internal/identity";
import { cva } from "class-variance-authority";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { getEventTarget } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { useSmoothHeight } from "../internal/use-smooth-height";

export type DraftContact = { name: string; email: string };

export type DraftTone = { id: string; label: string; body: (contact: DraftContact) => string };

export type EmailDraftProps = {
  reference?: string;
  account?: string;
  amount?: string;
  status?: string;
  agent?: string;
  contacts?: DraftContact[];
  attachment?: string | null;
  tones?: DraftTone[];
  link?: { label: string; href: string };
  onSend?: (email: { to: DraftContact; body: string; attachment: string | null }) => void;
  onDiscard?: () => void;
  className?: string;
};

const defaultContacts: DraftContact[] = [
  { name: "Jonas Weber", email: "jonas@northwind.io" },
  { name: "Lena Hart", email: "lena@northwind.io" },
  { name: "Finance team", email: "billing@northwind.io" },
];

const first = (c: DraftContact) => c.name.trim().split(/\s+/)[0] ?? "";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const NO_ONE: DraftContact = { name: "", email: "" };

const defaultTones: DraftTone[] = [
  {
    id: "friendly",
    label: "Friendly",
    body: (c) =>
      `Hi ${first(c)}, a heads-up that your Growth plan renews on October 9 for $8,900 a year. If you'd like to add seats or switch to monthly billing, you can review the quote here:`,
  },
  {
    id: "short",
    label: "Short",
    body: (c) =>
      `Hi ${first(c)}, your Growth plan renews on October 9 ($8,900/year). Quote for changes:`,
  },
  {
    id: "formal",
    label: "Formal",
    body: (c) =>
      `Dear ${c.name}, this is a reminder that your Growth subscription is scheduled to renew on October 9 at $8,900 per year. Should you wish to adjust seats or billing, please review the attached quote:`,
  },
];

type Phase = "draft" | "sending" | "sent" | "discarded";

const actionButtonVariants = cva(
  "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm px-2.5 text-[13px] leading-5 font-medium whitespace-nowrap transition-[background-color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] enabled:active:scale-[0.97] disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[ButtonText]",
  {
    variants: {
      variant: {
        secondary:
          "border border-border/80 bg-card text-foreground shadow-xs enabled:hover:bg-muted/40",
        primary:
          "border border-transparent bg-primary text-primary-foreground enabled:hover:bg-primary/90",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  },
);

const badgeVariants = cva(
  "flex-none rounded-[5px] px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap motion-safe:animate-[fade-in_260ms_ease_both] forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      tone: {
        ok: "bg-success-soft text-success",
        muted: "bg-muted text-muted-foreground",
      },
    },
    defaultVariants: {
      tone: "ok",
    },
  },
);

export function EmailDraft({
  reference = "SUB-1182",
  account = "Northwind Logistics",
  amount = "$8,900",
  status = "Renews in 5 days",
  agent = "Renewal agent",
  contacts = defaultContacts,
  attachment = "Renewal-quote.pdf",
  tones = defaultTones,
  link = { label: "Review quote", href: "#" },
  onSend,
  onDiscard,
  className,
}: EmailDraftProps) {
  const schedule = useSchedule();

  const [to, setTo] = useState<DraftContact>(contacts[0] ?? NO_ONE);
  const [file, setFile] = useState<string | null>(attachment);
  const [tone, setTone] = useState(tones[0]?.id ?? "");
  const [edited, setEdited] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(false);
  const [phase, setPhase] = useState<Phase>("draft");
  const [toneKey, setToneKey] = useState(0);
  const inner = useRef<HTMLDivElement>(null);
  const outer = useSmoothHeight(inner);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  const generated = tones.find((t) => t.id === tone)?.body(to) ?? "";
  const body = edited ?? generated;

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(getEventTarget(e) as Node)) setMenu(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [editing, body]);

  const startEditing = () => {
    setEdited(body);
    setEditing(true);
    schedule.frame(() => {
      const el = textRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  };

  const pickTone = (id: string) => {
    if (id === tone && edited === null) return;
    setTone(id);
    setEdited(null);
    setEditing(false);
    setToneKey((k) => k + 1);
  };

  const pickContact = (c: DraftContact) => {
    setTo(c);
    setMenu(false);
    const full = to.name.trim();
    const parts = [full && escape(full), first(to) && `\\b${escape(first(to))}\\b`].filter(Boolean);
    if (edited !== null && parts.length) {
      setEdited(
        edited.replace(new RegExp(parts.join("|"), "g"), (m) =>
          m === full ? c.name.trim() : first(c),
        ),
      );
    }
  };

  const send = () => {
    if (phase !== "draft" || !to.email) return;
    setEditing(false);
    setPhase("sending");
    timers.current.push(
      window.setTimeout(() => {
        setPhase("sent");
        onSend?.({ to, body: `${body} ${link.label}: ${link.href}`, attachment: file });
      }, 900),
    );
  };

  const discard = () => {
    setEditing(false);
    setPhase("discarded");
    onDiscard?.();
  };

  const undo = () => setPhase("draft");

  const open = phase === "draft" || phase === "sending";
  const badge: { text: string; tone: "ok" | "muted" } =
    phase === "sent"
      ? { text: "Sent", tone: "ok" }
      : phase === "discarded"
        ? { text: "Discarded", tone: "muted" }
        : { text: "Ready for review", tone: "ok" };

  return (
    <div
      data-slot="email-draft"
      data-phase={phase}
      className={cn(
        "@container relative box-border flex w-full max-w-[480px] flex-col rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground antialiased shadow-xs [-webkit-tap-highlight-color:transparent] forced-colors:border-[CanvasText]",
        className,
      )}
    >
      <div
        data-slot="email-draft-record"
        className="grid border-b border-border/70 px-4 py-3 @max-[380px]:px-3.5"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            data-slot="email-draft-id"
            className="min-w-0 flex-[0_1_auto] truncate text-[15px] leading-6 font-medium text-foreground"
            title={reference}
          >
            {reference}
          </span>
          {status && (
            <span
              data-slot="email-draft-status"
              className="min-w-0 flex-[0_100_auto] truncate rounded-[5px] bg-warning-soft px-1.5 py-0.5 text-xs leading-4 font-medium text-warning forced-colors:border forced-colors:border-[CanvasText]"
              dir="auto"
              title={status}
            >
              {status}
            </span>
          )}
          <span
            data-slot="email-draft-amount"
            className="ms-auto flex-none text-[15px] leading-6 font-medium text-foreground tabular-nums"
          >
            {amount}
          </span>
        </div>
        <span
          data-slot="email-draft-account"
          className="text-xs leading-4 text-muted-foreground [overflow-wrap:anywhere]"
          dir="auto"
        >
          {account}
        </span>
      </div>

      <div
        data-slot="email-draft-outer"
        ref={outer}
        data-menu={menu ? "" : undefined}
        className={cn(
          "relative data-[smooth]:transition-[height] data-[smooth]:duration-[360ms] data-[smooth]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:data-[smooth]:transition-none",
          menu ? "z-[2] overflow-visible" : "overflow-clip",
        )}
      >
        <div ref={inner}>
          {open ? (
            <div
              data-slot="email-draft-draft"
              data-sending={phase === "sending" ? "" : undefined}
              className="transition-opacity duration-[220ms] ease-out data-[sending]:pointer-events-none data-[sending]:opacity-60 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both motion-reduce:transition-none"
            >
              <div
                data-slot="email-draft-meta"
                className="flex min-w-0 items-center justify-between gap-3 border-b border-border/70 py-2.5 pe-3 ps-4 @max-[380px]:ps-3.5"
              >
                <div className="relative flex min-w-0 items-center gap-2" ref={menuRef}>
                  <span className="flex-none text-[13px] text-muted-foreground">To</span>
                  {to.email ? (
                    <button
                      type="button"
                      data-slot="email-draft-recipient"
                      className="inline-flex h-7 min-w-0 cursor-pointer items-center gap-1.5 rounded-sm border border-border/70 bg-transparent pe-1.5 ps-2.5 text-[13px] font-medium whitespace-nowrap text-foreground transition-colors duration-150 hover:bg-muted/45 aria-expanded:bg-muted/45 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent]"
                      aria-haspopup="listbox"
                      aria-expanded={menu}
                      title={`${to.name} <${to.email}>`}
                      onClick={() => setMenu((m) => !m)}
                    >
                      <span className="min-w-0 flex-[0_1_auto] truncate" dir="auto">
                        {to.name}
                      </span>
                      <span className="min-w-0 flex-[0_100_auto] truncate font-normal text-muted-foreground @max-[440px]:hidden">
                        {to.email}
                      </span>
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        className={cn(
                          "block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6] text-muted-foreground/75 transition-transform duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                          menu && "rotate-180",
                        )}
                      >
                        <path d="m8 10 4 4 4-4" />
                      </svg>
                    </button>
                  ) : (
                    <span className="min-w-0 flex-[0_100_auto] truncate font-normal text-muted-foreground @max-[440px]:hidden">
                      No recipient
                    </span>
                  )}

                  {menu && (
                    <ul
                      data-slot="email-draft-menu"
                      role="listbox"
                      aria-label="Recipient"
                      className="absolute start-[26px] top-[calc(100%+6px)] z-10 m-0 grid max-h-[288px] w-[260px] max-w-[calc(100cqw-40px)] origin-top-left [&:dir(rtl)]:origin-top-right list-none gap-0.5 overflow-y-auto overscroll-contain rounded-lg border border-border/80 bg-popover p-1 shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[200ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both forced-colors:border-[CanvasText]"
                    >
                      {contacts.map((c, i) => (
                        <li key={`${c.email}-${i}`}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={c.email === to.email}
                            className="flex w-full cursor-pointer items-center gap-2.5 rounded-sm border-0 bg-transparent px-2 py-1.5 text-start text-[13px] leading-5 text-popover-foreground transition-colors duration-100 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [@media(pointer:coarse)]:py-[9px] [-webkit-tap-highlight-color:transparent]"
                            onClick={() => pickContact(c)}
                          >
                            <span
                              className="grid size-7 flex-none place-items-center rounded-sm bg-muted text-[10px] font-medium tracking-[0.5px] text-muted-foreground"
                              aria-hidden="true"
                            >
                              {initials(c.name)}
                            </span>
                            <span
                              className="grid min-w-0 flex-1 [overflow-wrap:anywhere]"
                              dir="auto"
                            >
                              {c.name}
                              <small className="truncate text-xs leading-4 text-muted-foreground">
                                {c.email}
                              </small>
                            </span>
                            {c.email === to.email && (
                              <svg
                                className="block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.8] text-info"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                              >
                                <path d="m6 12.5 4 4 8-9" />
                              </svg>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {file ? (
                  <span
                    data-slot="email-draft-file"
                    className="inline-flex min-w-0 items-center gap-1.5 text-[13px] whitespace-nowrap text-muted-foreground"
                  >
                    <Icon className="text-muted-foreground/75">
                      <path d="m15.5 7.5-6.4 6.4a1.8 1.8 0 0 0 2.5 2.5l6.7-6.7a3.5 3.5 0 0 0-5-5l-6.9 6.9a5.2 5.2 0 0 0 7.4 7.4l6-6" />
                    </Icon>
                    <span className="min-w-0 truncate" title={file}>
                      {file}
                    </span>
                    <button
                      type="button"
                      className="-ms-0.5 grid size-6 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground/75 transition-colors duration-150 hover:bg-muted/45 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-[30px] [-webkit-tap-highlight-color:transparent]"
                      aria-label={`Remove ${file}`}
                      onClick={() => setFile(null)}
                    >
                      <Icon className="size-3.5">
                        <path d="M7 7l10 10M17 7 7 17" />
                      </Icon>
                    </button>
                  </span>
                ) : (
                  attachment && (
                    <button
                      type="button"
                      data-slot="email-draft-attach"
                      className="inline-flex h-7 min-w-0 cursor-pointer items-center gap-1.5 rounded-sm border-0 bg-transparent pe-2 ps-1.5 text-[13px] whitespace-nowrap text-muted-foreground transition-colors duration-150 hover:bg-muted/45 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-safe:animate-[fade-in_220ms_ease_both] motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent]"
                      onClick={() => setFile(attachment)}
                    >
                      <Icon className="text-muted-foreground/75">
                        <path d="M12 6v12M6 12h12" />
                      </Icon>
                      <span className="min-w-0 truncate" title={attachment}>
                        Attach {attachment}
                      </span>
                    </button>
                  )
                )}
              </div>

              <div data-slot="email-draft-body" className="px-4 pt-3.5 pb-0.5 @max-[380px]:px-3.5">
                {editing ? (
                  <textarea
                    ref={textRef}
                    data-slot="email-draft-editor"
                    className="-mx-1.5 -my-1 block w-[calc(100%+12px)] resize-none overflow-hidden rounded-sm border border-border/70 bg-muted/45 px-1.5 py-1 font-sans text-[13px] leading-5 text-foreground caret-info outline-none focus-visible:outline-none"
                    dir="auto"
                    value={edited ?? ""}
                    onChange={(e) => setEdited(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault();
                        send();
                      }
                      if (e.key === "Escape") setEditing(false);
                    }}
                    onBlur={() => setEditing(false)}
                    aria-label="Email text"
                  />
                ) : (
                  <p
                    key={toneKey}
                    data-slot="email-draft-text"
                    className="-mx-1.5 -my-1 cursor-text rounded-sm px-1.5 py-1 text-[13px] leading-5 whitespace-pre-line text-foreground/90 [overflow-wrap:anywhere] transition-colors duration-150 hover:bg-muted/45 motion-safe:animate-[fade-in_280ms_ease_both] motion-reduce:transition-none"
                    dir="auto"
                    onClick={startEditing}
                    title="Click to edit"
                  >
                    {body}{" "}
                    <a
                      href={link.href}
                      className="font-medium text-foreground underline decoration-muted-foreground/45 decoration-1 underline-offset-[3px] transition-[text-decoration-color] duration-150 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {link.label}
                    </a>
                  </p>
                )}
              </div>

              <div
                data-slot="email-draft-tune"
                className="flex items-center justify-between gap-3 py-3.5 pe-3 ps-4 @max-[380px]:ps-3.5"
              >
                <div
                  data-slot="email-draft-tones"
                  className="flex min-w-0 flex-wrap items-center gap-1 @max-[380px]:gap-0.5"
                  role="group"
                  aria-label="Tone"
                >
                  {tones.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={tone === t.id && edited === null}
                      className="inline-flex h-7 cursor-pointer items-center rounded-sm border border-border/70 bg-transparent px-2.5 py-1 text-[13px] leading-5 font-medium whitespace-nowrap text-muted-foreground transition-colors duration-150 hover:bg-muted/45 hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[380px]:px-2 [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent] forced-colors:aria-pressed:border-[Highlight]"
                      onClick={() => pickTone(t.id)}
                    >
                      {t.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    data-slot="email-draft-edit-btn"
                    className="ms-1 inline-flex size-7 cursor-pointer items-center justify-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground/75 transition-colors duration-150 hover:bg-muted/45 hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[380px]:ms-0.5 [@media(pointer:coarse)]:size-[34px] [-webkit-tap-highlight-color:transparent]"
                    aria-pressed={editing}
                    aria-label="Edit text"
                    onClick={startEditing}
                  >
                    <Icon>
                      <path d="M14.5 5.5 18.5 9.5M5 19l1-4L15.5 5.5l4 4L10 19l-5 0Z" />
                    </Icon>
                  </button>
                </div>
                <span className="flex-none text-xs leading-4 whitespace-nowrap text-muted-foreground @max-[440px]:hidden">
                  ⌘ Enter to send
                </span>
              </div>
            </div>
          ) : (
            <div
              data-slot="email-draft-receipt"
              role="status"
              className="flex items-center gap-2.5 py-3 pe-3 ps-4 text-[13px] text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both @max-[380px]:ps-3.5"
            >
              <span
                data-tone={phase === "sent" ? "ok" : "muted"}
                aria-hidden="true"
                className={cn(
                  "grid size-6 flex-none place-items-center rounded-sm",
                  phase === "sent"
                    ? "bg-success-soft text-success"
                    : "bg-muted text-muted-foreground/75",
                )}
              >
                <Icon className="size-3.5 [stroke-width:2]">
                  {phase === "sent" ? (
                    <path d="m6 12.5 4 4 8-9" />
                  ) : (
                    <path d="M7 7l10 10M17 7 7 17" />
                  )}
                </Icon>
              </span>
              <span className="min-w-0 flex-1 truncate">
                {phase === "sent" ? (
                  <>
                    Sent to{" "}
                    <b className="font-medium text-foreground" dir="auto">
                      {to.name}
                    </b>
                    {file ? ` with ${file}` : ""}
                  </>
                ) : (
                  "Draft discarded"
                )}
              </span>
              <button
                type="button"
                data-slot="email-draft-undo"
                className="h-7 flex-none cursor-pointer rounded-sm border-0 bg-transparent px-2.5 text-[13px] font-medium text-foreground transition-colors duration-150 hover:bg-muted/45 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] [-webkit-tap-highlight-color:transparent]"
                onClick={undo}
              >
                Undo
              </button>
            </div>
          )}
        </div>
      </div>

      <div
        data-slot="email-draft-foot"
        className="flex min-h-12 flex-wrap items-center gap-2 border-t border-border/70 py-2.5 pe-2.5 ps-4 @max-[380px]:ps-3.5"
      >
        <span
          data-slot="email-draft-agent"
          className={cn(
            "min-w-0 truncate text-[13px] text-foreground/90",
            open && "@max-[380px]:hidden",
          )}
          title={agent}
        >
          {agent}
        </span>
        <span
          key={badge.text}
          data-slot="email-draft-badge"
          data-tone={badge.tone}
          className={badgeVariants({ tone: badge.tone })}
        >
          {badge.text}
        </span>
        {open && (
          <div className="ms-auto flex flex-none gap-2">
            <button
              type="button"
              data-slot="email-draft-discard"
              className={actionButtonVariants({ variant: "secondary" })}
              onClick={discard}
              disabled={phase === "sending"}
            >
              Discard
            </button>
            <button
              type="button"
              data-slot="email-draft-send"
              className={actionButtonVariants({ variant: "primary" })}
              onClick={send}
              disabled={phase === "sending" || !to.email}
            >
              {phase === "sending" ? (
                <>
                  <span
                    className="size-3 rounded-full border-[1.5px] border-primary-foreground/30 border-t-primary-foreground motion-safe:animate-[spin_700ms_linear_infinite]"
                    aria-hidden="true"
                  />
                  Sending
                </>
              ) : (
                "Send email"
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const Icon = ({ children, className }: { children: ReactNode; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    className={cn(
      "block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.6]",
      className,
    )}
    aria-hidden="true"
  >
    {children}
  </svg>
);
