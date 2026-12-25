"use client";

import "./workspace-privacy.css";
import { AnimateIcon } from "@animate-ui/react/icons";
import { useState, type ReactNode } from "react";
import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import BubbleChatIcon from "@hugeicons/core-free-icons/BubbleChatIcon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import ComputerIcon from "@hugeicons/core-free-icons/ComputerIcon";
import Download04Icon from "@hugeicons/core-free-icons/Download04Icon";
import LaptopIcon from "@hugeicons/core-free-icons/LaptopIcon";
import Link01Icon from "@hugeicons/core-free-icons/Link01Icon";
import Logout03Icon from "@hugeicons/core-free-icons/Logout03Icon";
import Share08Icon from "@hugeicons/core-free-icons/Share08Icon";
import SmartPhone01Icon from "@hugeicons/core-free-icons/SmartPhone01Icon";
import ViewIcon from "@hugeicons/core-free-icons/ViewIcon";
import { Button } from "@voidmix/ui/components/button";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";
import { Switch } from "@voidmix/ui/components/switch";
import { Check } from "@voidmix/ui/icons/check";
import { Copy01 } from "@voidmix/ui/icons/copy-01";
import { Delete02 } from "@voidmix/ui/icons/delete-02";
import {
  WorkspaceShellScreen,
  EmptyState,
  Icon,
  Skeleton,
  useToast,
  type WorkspaceShellScreenProps,
} from "./workspace-shell";
import {
  SettingsSkeleton,
  SettingsSkeletonRow,
  SkeletonControl,
  SkeletonLine,
  SkeletonSwitch,
  refocusAfterRemove,
  settingsGroups,
  useFocusBack,
} from "./internal/settings-shared";

export type Session = {
  id: string;
  device: "laptop" | "phone" | "desktop";
  name: string;
  meta: string[];
  current?: boolean;
};
export type SharedChat = {
  id: string;
  title: string;
  scope: "workspace" | "public";
  shared: string;
  views: number;
};

export type PrivacyValues = {
  adMeasurement: boolean;
  analytics: boolean;
  training: boolean;
  cookies: { preferences: boolean; analytics: boolean };
  updates: boolean;
  sessions: Session[];
  shared: SharedChat[];
};

const sample: PrivacyValues = {
  adMeasurement: false,
  analytics: true,
  training: false,
  cookies: { preferences: true, analytics: false },
  updates: false,
  sessions: [
    {
      id: "s1",
      device: "laptop",
      name: "Chrome on macOS",
      meta: ["Vienna, Austria", "Signed in with Google", "82.214.130.34"],
      current: true,
    },
    {
      id: "s2",
      device: "phone",
      name: "Safari on iPhone",
      meta: ["Vienna, Austria", "Active 3 hours ago"],
    },
    {
      id: "s3",
      device: "desktop",
      name: "Desktop app on Windows",
      meta: ["Berlin, Germany", "Active 6 days ago"],
    },
  ],
  shared: [
    {
      id: "c1",
      title: "Q4 pricing review with Finance",
      scope: "workspace",
      shared: "Shared 2 days ago",
      views: 14,
    },
    {
      id: "c2",
      title: "Onboarding checklist for new hires",
      scope: "workspace",
      shared: "Shared last week",
      views: 31,
    },
    {
      id: "c3",
      title: "How we write release notes",
      scope: "public",
      shared: "Shared 3 weeks ago",
      views: 208,
    },
  ],
};

const deviceIcon = { laptop: LaptopIcon, phone: SmartPhone01Icon, desktop: ComputerIcon };
const shareLink = (id: string) => `https://app.workspace.ai/share/${id}`;
const num = new Intl.NumberFormat("en-US");

export type WorkspacePrivacyScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "workspace" | "className"
> & {
  privacy?: PrivacyValues;

  onSave?: (privacy: PrivacyValues) => void;

  onExport?: () => void;

  onDeleteChats?: () => void;

  loading?: boolean;

  empty?: boolean;
};

const skelSessions: [number, number, boolean][] = [
  [116, 288, false],
  [108, 172, true],
  [160, 168, true],
];
const skelChats = [
  [200, 168],
  [232, 172],
];

export function WorkspacePrivacyScreen({
  privacy = sample,
  onSave,
  onExport,
  onDeleteChats,
  loading,
  empty,
  ...props
}: WorkspacePrivacyScreenProps) {
  const start = (none?: boolean) =>
    none
      ? { ...privacy, sessions: privacy.sessions.filter((s) => s.current), shared: [] }
      : privacy;
  const [values, setValues] = useState(() => start(empty));

  const [wasEmpty, setWasEmpty] = useState(empty);
  if (wasEmpty !== empty) {
    setWasEmpty(empty);
    setValues(start(empty));
  }
  const [toast, showToast] = useToast();
  const [cookiesOpen, setCookiesOpen] = useState(false);
  const [tab, setTab] = useState<SharedChat["scope"]>("workspace");
  const [copied, setCopied] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exported, setExported] = useState(false);
  const focusBack = useFocusBack(deleting && "delete");

  const update = (patch: Partial<PrivacyValues>, note: string) => {
    const next = { ...values, ...patch };
    setValues(next);
    onSave?.(next);
    showToast(note);
  };
  const others = values.sessions.filter((s) => !s.current);
  const shared = values.shared.filter((c) => c.scope === tab);

  return (
    <WorkspaceShellScreen
      active="Privacy"
      nav={[]}
      groups={settingsGroups}
      back={{ title: "Settings" }}
      {...props}
    >
      <div className={"ui-as-page [padding:46px_32px_56px] ui-sg ui-ss ui-spv"}>
        <h1 className={"ui-as-page-title m-0 text-[22px] leading-7 font-semibold"}>Privacy</h1>
        <p className={"ui-as-page-sub text-[13.5px] leading-5"}>
          Decide what you share and where you're signed in.
        </p>

        <header className={"ui-sg-head mt-9"}>
          <h2>Data and cookies</h2>
          <p>
            Changes apply on all your devices. Your chats and files are never shared with ad
            partners.
          </p>
        </header>
        {loading ? (
          <SettingsSkeleton label="Loading data and cookies" className={"ui-sg-card relative mt-3"}>
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Ad measurement"
              note={
                <>
                  Shares a hashed email and sign-up events with ad partners, so we can tell which
                  ads work.{" "}
                  <span className={"ui-spv-link inline-flex items-center gap-0.5"}>
                    Privacy policy
                    <Icon icon={ArrowUpRight01Icon} size={11} />
                  </span>
                </>
              }
              control={<SkeletonSwitch />}
            />
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Product analytics"
              note="Counts which features you use – never what you type. Works without cookies."
              control={<SkeletonSwitch />}
            />
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Improve models with my chats"
              note="Lets anonymised chats help train future models. Off by default; workspace chats are never used."
              control={<SkeletonSwitch />}
            />
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Cookies on this browser"
              note="Choose which cookies this device may keep"
              control={
                <Button size="sm" variant="secondary" disabled>
                  Manage cookies
                </Button>
              }
            />
          </SettingsSkeleton>
        ) : (
          <section className={"ui-sg-card relative mt-3"} aria-label="Data and cookies">
            <Toggle
              title="Ad measurement"
              note={
                <>
                  Shares a hashed email and sign-up events with ad partners, so we can tell which
                  ads work.{" "}
                  <a
                    href="#privacy-policy"
                    className={"ui-spv-link inline-flex items-center gap-0.5"}
                  >
                    Privacy policy
                    <Icon icon={ArrowUpRight01Icon} size={11} />
                  </a>
                </>
              }
              on={values.adMeasurement}
              onChange={(on) =>
                update({ adMeasurement: on }, on ? "Ad measurement on" : "Ad measurement off")
              }
            />
            <Toggle
              title="Product analytics"
              note="Counts which features you use – never what you type. Works without cookies."
              on={values.analytics}
              onChange={(on) =>
                update({ analytics: on }, on ? "Product analytics on" : "Product analytics off")
              }
            />
            <Toggle
              title="Improve models with my chats"
              note="Lets anonymised chats help train future models. Off by default; workspace chats are never used."
              on={values.training}
              onChange={(on) =>
                update(
                  { training: on },
                  on ? "Your chats can help train models" : "Your chats stay out of training",
                )
              }
            />
            <div
              className={
                "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sg-label grid min-w-0"}>
                <b>Cookies on this browser</b>
                <small>Choose which cookies this device may keep</small>
              </span>
              <Button
                size="sm"
                variant="secondary"
                aria-expanded={cookiesOpen}
                onClick={() => setCookiesOpen((o) => !o)}
              >
                {cookiesOpen ? "Done" : "Manage cookies"}
              </Button>
            </div>
            {cookiesOpen && (
              <div
                className={
                  "ui-spv-cookies grid [margin:0_12px_12px_16px] py-1 px-3.5 [border-radius:var(--ui-radius-lg,_10px)] [background:var(--frame)] ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
                }
              >
                <CookieRow title="Necessary" note="Keep you signed in and secure" on locked />
                <CookieRow
                  title="Preferences"
                  note="Remember the theme, language and sidebar"
                  on={values.cookies.preferences}
                  onChange={(on) =>
                    update(
                      { cookies: { ...values.cookies, preferences: on } },
                      on ? "Preference cookies allowed" : "Preference cookies blocked",
                    )
                  }
                />
                <CookieRow
                  title="Analytics"
                  note="Measure page loads and errors on this browser"
                  on={values.cookies.analytics}
                  onChange={(on) =>
                    update(
                      { cookies: { ...values.cookies, analytics: on } },
                      on ? "Analytics cookies allowed" : "Analytics cookies blocked",
                    )
                  }
                />
              </div>
            )}
          </section>
        )}

        <header className={"ui-sg-head mt-9"}>
          <h2>Emails</h2>
        </header>
        {loading ? (
          <SettingsSkeleton label="Loading emails" className={"ui-sg-card relative mt-3"}>
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Product updates"
              note={<SkeletonLine width={380} bar={8} />}
              control={<SkeletonControl kind="button" width={76} />}
            />
          </SettingsSkeleton>
        ) : (
          <section className={"ui-sg-card relative mt-3"} aria-label="Emails">
            <div
              className={
                "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sg-label grid min-w-0"}>
                <b>Product updates</b>
                <small>
                  {values.updates
                    ? "About one email a month with new features and tips. Unsubscribe any time."
                    : "Occasional emails about new features and tips – never more than one a month."}
                </small>
              </span>
              {values.updates ? (
                <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
                  <span
                    className={
                      "ui-ss-badge flex-none rounded-full text-[11.5px] leading-[18px] font-medium"
                    }
                    data-tone="ok"
                  >
                    Subscribed
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => update({ updates: false }, "Unsubscribed")}
                  >
                    Unsubscribe
                  </Button>
                </span>
              ) : (
                <Button
                  size="sm"
                  onClick={() => update({ updates: true }, "Subscribed to product updates")}
                >
                  Subscribe
                </Button>
              )}
            </div>
          </section>
        )}

        <header className={"ui-sg-head mt-9 ui-ss-head flex items-end justify-between gap-6"}>
          <span>
            <h2>Active sessions</h2>
            <p>Devices signed in to your account. Sign out any you don't recognise.</p>
          </span>
          {others.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              icon={<Icon icon={Logout03Icon} size={15} />}
              disabled={loading}
              onClick={(e) => {
                refocusAfterRemove(
                  e.currentTarget
                    .closest(".ui-ss-head")
                    ?.nextElementSibling?.querySelector(".ui-spv-signout"),
                  ".ui-spv-signout",
                );
                update(
                  { sessions: values.sessions.filter((s) => s.current) },
                  "Signed out everywhere else",
                );
              }}
            >
              Sign out others
            </Button>
          )}
        </header>
        {loading ? (
          <SettingsSkeleton label="Loading sessions" className={"ui-sg-card relative mt-3"}>
            {skelSessions.map(([name, meta, signOut], i) => (
              <SettingsSkeletonRow
                key={i}
                row="ui-sg-row"
                className="ui-spv-session"
                control={signOut && <SkeletonControl kind="button" width={64} />}
              >
                <span className={"ui-ss-domain__name flex items-center gap-2.5 min-w-0"}>
                  <Skeleton width={32} height={32} radius={9} />
                  <span className={"ui-sg-label grid min-w-0"}>
                    <b>
                      <SkeletonLine width={name} />
                    </b>
                    <small>
                      <SkeletonLine width={meta} bar={8} />
                    </small>
                  </span>
                </span>
              </SettingsSkeletonRow>
            ))}
          </SettingsSkeleton>
        ) : (
          <section className={"ui-sg-card relative mt-3"} aria-label="Active sessions">
            {values.sessions.map((s) => (
              <div
                key={s.id}
                className={
                  "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px] ui-spv-session"
                }
              >
                <span className={"ui-ss-domain__name flex items-center gap-2.5 min-w-0"}>
                  <span
                    className={
                      "ui-ss-tile grid flex-none place-items-center w-7 h-7 rounded-[8px] [background:var(--ui-shell-logo-bg,_#fff)] [box-shadow:inset_0_0_0_0.5px_var(--ui-shell-line-strong),_0_1px_2px_rgba(0,_0,_0,_0.05)] [color:var(--ui-shell-muted)] ui-spv-tile w-8 h-8 rounded-[9px]"
                    }
                    aria-hidden="true"
                  >
                    <Icon icon={deviceIcon[s.device]} size={16} />
                  </span>
                  <span className={"ui-sg-label grid min-w-0"}>
                    <b>
                      {s.name}
                      {s.current && (
                        <span
                          className={
                            "ui-ss-badge flex-none rounded-full text-[11.5px] leading-[18px] font-medium"
                          }
                          data-tone="ok"
                        >
                          This device
                        </span>
                      )}
                    </b>
                    <small>{s.meta.join(" · ")}</small>
                  </span>
                </span>
                {!s.current && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="ui-spv-signout"
                    aria-label={`Sign out ${s.name}`}
                    onClick={(e) => {
                      refocusAfterRemove(e.currentTarget, ".ui-spv-signout");
                      update(
                        { sessions: values.sessions.filter((x) => x.id !== s.id) },
                        `${s.name} signed out`,
                      );
                    }}
                  >
                    Sign out
                  </Button>
                )}
              </div>
            ))}
          </section>
        )}

        <header className={"ui-sg-head mt-9"}>
          <h2>Shared chats</h2>
          <p>Every chat you've shared by link. Stopping a share breaks the link at once.</p>
        </header>
        <SegmentedControl
          className={"ui-spv-tabs mt-3"}
          size="sm"
          variant="tray"
          kind="tabs"
          aria-label="Shared with"
          value={tab}
          onChange={setTab}
          options={[
            {
              value: "workspace",
              label: "In the workspace",
              count: loading
                ? undefined
                : values.shared.filter((c) => c.scope === "workspace").length,
            },
            {
              value: "public",
              label: "Public links",
              count: loading ? undefined : values.shared.filter((c) => c.scope === "public").length,
            },
          ]}
        />
        {loading ? (
          <SettingsSkeleton label="Loading shared chats" className={"ui-sg-card relative mt-3"}>
            {skelChats.map(([title, meta], i) => (
              <SettingsSkeletonRow
                key={i}
                row="ui-sg-row"
                className={"ui-ss-domain min-h-[52px] ui-spv-chat"}
                control={<SkeletonControl kind="button" width={92} />}
              >
                <span className={"ui-ss-domain__name flex items-center gap-2.5 min-w-0"}>
                  <Skeleton width={28} height={28} radius={8} />
                  <span className={"ui-sg-label grid min-w-0"}>
                    <b>
                      <SkeletonLine width={title} />
                    </b>
                    <small>
                      <SkeletonLine width={meta} bar={8} />
                    </small>
                  </span>
                </span>
              </SettingsSkeletonRow>
            ))}
          </SettingsSkeleton>
        ) : shared.length === 0 ? (
          <EmptyState
            icon={tab === "public" ? Link01Icon : Share08Icon}
            title={tab === "public" ? "No public links" : "No shared chats"}
            text={
              tab === "public"
                ? "Nothing you've written is open to the web."
                : "Chats you share with the workspace show up here."
            }
            action={
              <Button
                variant="secondary"
                size="sm"
                icon={<Icon icon={BubbleChatIcon} size={15} />}
                onClick={() => props.onNavigate?.("Back to app")}
              >
                Open chats
              </Button>
            }
          />
        ) : (
          <section className={"ui-sg-card relative mt-3"} aria-label="Shared chats">
            {shared.map((c) => (
              <div
                key={c.id}
                className={
                  "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px] ui-ss-domain min-h-[52px] ui-spv-chat"
                }
              >
                <span className={"ui-ss-domain__name flex items-center gap-2.5 min-w-0"}>
                  <span
                    className={
                      "ui-ss-tile grid flex-none place-items-center w-7 h-7 rounded-[8px] [background:var(--ui-shell-logo-bg,_#fff)] [box-shadow:inset_0_0_0_0.5px_var(--ui-shell-line-strong),_0_1px_2px_rgba(0,_0,_0,_0.05)] [color:var(--ui-shell-muted)]"
                    }
                    aria-hidden="true"
                  >
                    <Icon icon={BubbleChatIcon} size={15} />
                  </span>
                  <span className={"ui-sg-label grid min-w-0"}>
                    <b title={c.title}>{c.title}</b>
                    <small>
                      <span>{c.shared}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          "ui-spv-views inline-flex items-center gap-1 whitespace-nowrap tabular-nums"
                        }
                      >
                        <Icon icon={ViewIcon} size={12} />
                        {num.format(c.views)} {c.views === 1 ? "view" : "views"}
                      </span>
                    </small>
                  </span>
                </span>
                <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
                  <AnimateIcon animateOnHover animateOnTap asChild>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="ui-spv-copy"
                      aria-label={`Copy link to ${c.title}`}
                      icon={
                        copied === c.id ? (
                          <Check animate size={15} strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <Copy01 size={15} strokeWidth={1.9} aria-hidden="true" />
                        )
                      }
                      onClick={() => {
                        navigator.clipboard?.writeText(shareLink(c.id)).catch(() => {});
                        setCopied(c.id);
                        setTimeout(() => setCopied((x) => (x === c.id ? null : x)), 1600);
                      }}
                    >
                      {copied === c.id ? "Copied" : "Copy link"}
                    </Button>
                  </AnimateIcon>
                  <button
                    type="button"
                    className={
                      "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-ss-remove flex-none w-7 h-7 opacity-0 [transition:opacity_140ms_ease]"
                    }
                    aria-label={`Stop sharing ${c.title}`}
                    onClick={(e) => {
                      refocusAfterRemove(e.currentTarget);
                      update(
                        { shared: values.shared.filter((x) => x.id !== c.id) },
                        `Stopped sharing “${c.title}”`,
                      );
                    }}
                  >
                    <Icon icon={Cancel01Icon} size={14} />
                  </button>
                </span>
              </div>
            ))}
          </section>
        )}

        <header className={"ui-sg-head mt-9"}>
          <h2>Danger zone</h2>
        </header>
        <section className={"ui-sg-card relative mt-3"} aria-label="Danger zone">
          <div
            className={
              "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
            }
          >
            <span className={"ui-sg-label grid min-w-0"}>
              <b>Export my data</b>
              <small>
                {exported
                  ? "We're putting it together – the link arrives by email within an hour"
                  : "Every chat and file you own, as a ZIP of Markdown and JSON"}
              </small>
            </span>
            <Button
              size="sm"
              variant="secondary"
              icon={
                exported ? (
                  <Check animate size={15} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Icon icon={Download04Icon} size={15} />
                )
              }
              disabled={exported || loading}
              onClick={() => {
                onExport?.();
                setExported(true);
                showToast("Export started – check your email");
              }}
            >
              {exported ? "Requested" : "Export"}
            </Button>
          </div>
          <div
            className={
              "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
            }
          >
            <span className={"ui-sg-label grid min-w-0"}>
              <b>Delete all chats</b>
              <small>
                Removes every chat you started, shared ones included. Files and agents stay.
              </small>
            </span>
            {!deleting ? (
              <AnimateIcon animateOnHover animateOnTap asChild>
                <button
                  ref={focusBack("delete")}
                  type="button"
                  className={
                    "ui-sg-danger inline-flex flex-none items-center gap-1.5 h-[30px] [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,_var(--ui-red,_#f04438)_35%,_transparent)] text-[13px] font-medium [color:var(--ui-red,_#f04438)] [transition:background-color_140ms_ease,_opacity_140ms_ease]"
                  }
                  disabled={loading}
                  onClick={() => setDeleting(true)}
                >
                  <Delete02 size={15} strokeWidth={1.9} aria-hidden="true" />
                  Delete all chats
                </button>
              </AnimateIcon>
            ) : (
              <span
                className={
                  "ui-sg-control flex flex-none items-center gap-2 min-w-0 ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
                }
                onKeyDown={(e) => e.key === "Escape" && setDeleting(false)}
              >
                <Button size="sm" variant="secondary" onClick={() => setDeleting(false)}>
                  Cancel
                </Button>
                <button
                  type="button"
                  className={
                    "ui-sg-danger inline-flex flex-none items-center gap-1.5 h-[30px] [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,_var(--ui-red,_#f04438)_35%,_transparent)] text-[13px] font-medium [color:var(--ui-red,_#f04438)] [transition:background-color_140ms_ease,_opacity_140ms_ease] ui-sg-danger--solid"
                  }
                  autoFocus
                  onClick={() => {
                    onDeleteChats?.();
                    setDeleting(false);
                    update({ shared: [] }, "All chats deleted");
                  }}
                >
                  Delete for good
                </button>
              </span>
            )}
          </div>
        </section>
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}

function Toggle({
  title,
  note,
  on,
  onChange,
}: {
  title: string;
  note: ReactNode;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div
      className={
        "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
      }
    >
      <span className={"ui-sg-label grid min-w-0"}>
        <b>{title}</b>
        <small>{note}</small>
      </span>
      <Switch aria-label={title} checked={on} onChange={(e) => onChange(e.target.checked)} />
    </div>
  );
}

function CookieRow({
  title,
  note,
  on,
  locked,
  onChange,
}: {
  title: string;
  note: string;
  on: boolean;
  locked?: boolean;
  onChange?: (on: boolean) => void;
}) {
  return (
    <div className={"ui-spv-cookie flex items-center justify-between gap-4 min-h-[52px]"}>
      <span className={"ui-sg-label grid min-w-0"}>
        <b>{title}</b>
        <small>{note}</small>
      </span>
      {locked ? (
        <span className={"ui-spv-always flex-none text-[12px]"}>Always on</span>
      ) : (
        <Switch
          aria-label={`${title} cookies`}
          checked={on}
          onChange={(e) => onChange?.(e.target.checked)}
        />
      )}
    </div>
  );
}
