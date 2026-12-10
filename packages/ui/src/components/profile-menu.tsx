"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { getActiveElement } from "../lib/dom";
import { cn } from "../lib/utils";

export type ProfileMenuItem = {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: string;
  onSelect?: () => void;
};

export type ProfileSetup = {
  done: number;
  total: number;
  next?: string;
  onContinue?: () => void;
};

export type ProfileMenuProps = {
  name: string;
  email: string;
  avatar?: ReactNode;
  items?: ProfileMenuItem[];
  setup?: ProfileSetup;
  className?: string;
};

const count = new Intl.NumberFormat("en");
const finite = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : 0);

export function ProfileMenu({
  name,
  email,
  avatar,
  items = defaultItems,
  setup,
  className,
}: ProfileMenuProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const list = (Array.isArray(items) ? items : []).filter(
    (item): item is ProfileMenuItem => !!item && typeof item === "object",
  );
  const [broken, setBroken] = useState(false);
  const shownName = typeof name === "string" ? name.trim() : "";

  const [filled, setFilled] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setFilled(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => e.isIntersecting && (setFilled(true), io.disconnect()),
      {
        threshold: 0.3,
      },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onKey = (e: KeyboardEvent) => {
    const buttons = [...(listRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    if (!buttons.length) return;
    const i = buttons.indexOf(getActiveElement() as HTMLButtonElement);
    const next =
      e.key === "ArrowDown"
        ? (i + 1) % buttons.length
        : e.key === "ArrowUp"
          ? (i - 1 + buttons.length) % buttons.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? buttons.length - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    buttons[next]?.focus();
  };

  return (
    <section
      ref={rootRef}
      data-slot="profile-menu"
      data-filled={filled || undefined}
      className={cn(
        "@container box-border w-full max-w-[260px] font-sans text-[13px] leading-5 font-normal text-foreground antialiased",
        className,
      )}
    >
      <div
        data-slot="profile-menu-card"
        className="rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-float"
      >
        <header
          data-slot="profile-menu-user"
          className="-mx-1 mb-1 flex items-center gap-2.5 border-b border-border/70 px-3 pt-2 pb-2.5"
        >
          <span
            className="size-8 flex-none overflow-hidden rounded-full text-info [&>*]:block [&>*]:size-full [&>*]:object-cover"
            onErrorCapture={() => setBroken(true)}
          >
            {avatar && !broken ? avatar : <DefaultAvatar />}
          </span>
          <span className="grid min-w-0">
            {shownName && (
              <span
                className="overflow-hidden font-medium text-ellipsis whitespace-nowrap text-foreground"
                dir="auto"
                title={shownName}
              >
                {shownName}
              </span>
            )}
            <span
              className="overflow-hidden text-xs leading-4 text-ellipsis whitespace-nowrap text-muted-foreground"
              dir="auto"
              title={email}
            >
              {email}
            </span>
          </span>
        </header>

        <div
          ref={listRef}
          data-slot="profile-menu-items"
          className="grid max-h-[320px] grid-cols-[minmax(0,1fr)] gap-0 overflow-y-auto overscroll-contain"
          role="menu"
          aria-label="Account"
          onKeyDown={onKey}
        >
          {list.map((item, i) => (
            <button
              key={`${item.id}-${i}`}
              type="button"
              role="menuitem"
              data-slot="profile-menu-item"
              className="group m-0 flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-sm border-0 bg-transparent px-2 text-start text-foreground transition-[background-color] duration-140 hover:bg-foreground/[0.06] hover:duration-60 focus-visible:bg-foreground/[0.06] focus-visible:outline-none active:bg-foreground/[0.08] motion-reduce:transition-none dark:hover:bg-foreground/[0.08] dark:focus-visible:bg-foreground/[0.08] dark:active:bg-foreground/[0.1] forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[Highlight] [@media(hover:none)_and_(pointer:coarse)]:h-10"
              onClick={item.onSelect}
            >
              <span className="grid size-4 flex-none place-items-center text-muted-foreground transition-colors duration-140 group-hover:text-foreground group-focus-visible:text-foreground motion-reduce:transition-none [&_svg]:block [&_svg]:size-4 [&_svg_*]:[vector-effect:non-scaling-stroke]">
                {item.icon}
              </span>
              <span
                className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap"
                dir="auto"
                title={item.label}
              >
                {item.label}
              </span>
              {item.badge && (
                <span
                  data-slot="profile-menu-badge"
                  className="max-w-[50%] flex-none overflow-hidden rounded-[5px] bg-destructive-soft px-1.5 text-[11px] leading-[18px] font-medium text-ellipsis whitespace-nowrap text-destructive"
                  dir="auto"
                  title={item.badge}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {setup && <SetupProgress {...setup} filled={filled} />}
      </div>
    </section>
  );
}

function SetupProgress({
  done: rawDone,
  total: rawTotal,
  next,
  onContinue,
  filled,
}: ProfileSetup & { filled: boolean }) {
  const total = Math.max(0, finite(rawTotal));
  const done = Math.min(total, Math.max(0, finite(rawDone)));
  const ratio = total > 0 ? done / total : 0;
  const percent = Math.round(ratio * 100);
  const open = Boolean(next && done < total);
  return (
    <div
      data-slot="profile-menu-setup"
      className={cn(
        "-mx-1 -mb-1 mt-1 border-t border-border/70 px-3 pt-2.5",
        open ? "pb-1.5" : "pb-3",
      )}
    >
      <div className="flex items-center justify-between gap-2 text-xs leading-4">
        <span className="font-medium text-foreground/70">Profile setup</span>
        <span className="tabular-nums text-muted-foreground">
          {count.format(done)}/{count.format(total)}
        </span>
      </div>
      <span
        data-slot="profile-menu-track"
        className="mt-2 block h-1 overflow-hidden rounded-[2px] bg-foreground/[0.06] dark:bg-foreground/[0.1]"
        role="progressbar"
        aria-label="Profile setup"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span
          className={cn(
            "block h-full origin-left rounded-[inherit] bg-info transition-[scale] delay-150 duration-900 ease-[var(--ui-ease)] motion-reduce:transition-none [&:dir(rtl)]:origin-right forced-colors:bg-[Highlight]",
            filled ? "[scale:1_1]" : "[scale:0_1]",
          )}
          style={{ transform: `scaleX(${ratio})` }}
        />
      </span>
      {open && (
        <button
          type="button"
          data-slot="profile-menu-next"
          className="group -mx-2 mt-1.5 flex h-7 w-[calc(100%+16px)] cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent px-2 text-start text-foreground transition-[background-color] duration-140 hover:bg-foreground/[0.04] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9"
          onClick={onContinue}
        >
          <span
            className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap"
            dir="auto"
            title={next}
          >
            <span className="text-muted-foreground">Next:</span> {next}
          </span>
          <ArrowIcon />
        </button>
      )}
    </div>
  );
}

const Svg = ({ children }: { children: ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const SettingsIcon = () => (
  <Svg>
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
);

export const LanguageIcon = () => (
  <Svg>
    <path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" />
  </Svg>
);

export const DocsIcon = () => (
  <Svg>
    <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
    <path d="M14 2v4a2 2 0 0 0 2 2h4M16 13H8M16 17H8M10 9H8" />
  </Svg>
);

export const AppsIcon = () => (
  <Svg>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
    <path d="M17.5 3v7M14 6.5h7" />
  </Svg>
);

export const LogoutIcon = () => (
  <Svg>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
  </Svg>
);

const DefaultAvatar = () => (
  <svg viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="currentColor" opacity="0.1" />
    <circle cx="20" cy="16" r="4.75" fill="currentColor" />
    <path
      d="M11.5 28.25c.9-4 4.3-6.75 8.5-6.75s7.6 2.75 8.5 6.75c.15.7-.4 1.25-1.1 1.25H12.6c-.7 0-1.25-.55-1.1-1.25Z"
      fill="currentColor"
    />
  </svg>
);

const ArrowIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="block size-4 flex-none text-muted-foreground transition-[transform,color] duration-200 ease-[var(--ui-ease)] group-hover:text-foreground ltr:group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 motion-reduce:transition-none [&:dir(rtl)]:-scale-x-100 [&_*]:[vector-effect:non-scaling-stroke]"
  >
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const defaultItems: ProfileMenuItem[] = [
  { id: "settings", label: "Settings", icon: <SettingsIcon /> },
  { id: "docs", label: "Docs", icon: <DocsIcon /> },
  { id: "apps", label: "Apps", icon: <AppsIcon />, badge: "New" },
  { id: "logout", label: "Logout", icon: <LogoutIcon /> },
];
