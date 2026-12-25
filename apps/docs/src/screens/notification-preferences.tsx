"use client";

import "./notification-preferences.css";
import { useState } from "react";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import InboxIcon from "@hugeicons/core-free-icons/InboxIcon";
import Mail01Icon from "@hugeicons/core-free-icons/Mail01Icon";
import Moon02Icon from "@hugeicons/core-free-icons/Moon02Icon";
import Notification01Icon from "@hugeicons/core-free-icons/Notification01Icon";
import SmartPhone01Icon from "@hugeicons/core-free-icons/SmartPhone01Icon";
import Sun03Icon from "@hugeicons/core-free-icons/Sun03Icon";
import { Select } from "@voidmix/ui/components/select";
import { Switch } from "@voidmix/ui/components/switch";
import {
  WorkspaceShellScreen,
  Dropdown,
  Icon,
  useToast,
  type WorkspaceShellScreenProps,
} from "./workspace-shell";
import {
  SettingsSkeleton,
  SettingsSkeletonRow,
  SkeletonControl,
  SkeletonLine,
  SkeletonSwitch,
  settingsGroups,
} from "./internal/settings-shared";

export type Channel = "both" | "email" | "mobile" | "inbox";
export type NotificationType = { id: string; title: string; note: string; channel: Channel };

export type NotificationValues = {
  digest: boolean;
  digestTime: string;
  weeklyReport: boolean;
  types: NotificationType[];
  quiet: boolean;
  quietFrom: string;
  quietTo: string;
};

const sample: NotificationValues = {
  digest: true,
  digestTime: "08:00",
  weeklyReport: false,
  types: [
    {
      id: "mentions",
      title: "Mentions",
      note: "Someone mentions you in a chat or a file",
      channel: "both",
    },
    { id: "replies", title: "Replies", note: "Answers to your comments", channel: "both" },
    {
      id: "approvals",
      title: "Approvals",
      note: "An agent waits for your OK before it acts",
      channel: "both",
    },
    { id: "runs", title: "Finished runs", note: "An agent you started is done", channel: "mobile" },
    {
      id: "failures",
      title: "Failed runs",
      note: "A run stopped with an error or ran out of budget",
      channel: "both",
    },
    {
      id: "shared",
      title: "Shared with you",
      note: "Chats, folders and agents others share",
      channel: "email",
    },
    {
      id: "invites",
      title: "Access requests",
      note: "People asking to join a folder or agent you own",
      channel: "email",
    },
    {
      id: "usage",
      title: "Usage limits",
      note: "Your plan reaches 80% and 100% of its credits",
      channel: "email",
    },
  ],
  quiet: false,
  quietFrom: "22:00",
  quietTo: "08:00",
};

const channels: { id: Channel; label: string; icon: typeof Mail01Icon }[] = [
  { id: "both", label: "Email and mobile", icon: Notification01Icon },
  { id: "email", label: "Email", icon: Mail01Icon },
  { id: "mobile", label: "Mobile", icon: SmartPhone01Icon },
  { id: "inbox", label: "Inbox only", icon: InboxIcon },
];
const morning = ["06:00", "07:00", "08:00", "09:00", "10:00"];
const evening = ["20:00", "21:00", "22:00", "23:00", "00:00"];

export type NotificationPreferencesScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "workspace" | "className"
> & {
  notifications?: NotificationValues;

  onSave?: (notifications: NotificationValues) => void;

  loading?: boolean;
};

const skelTitles = [72, 56, 76, 92, 80, 108, 104, 88];
const skelNotes = [232, 152, 248, 160, 264, 216, 256, 240];

export function NotificationPreferencesScreen({
  notifications = sample,
  onSave,
  loading,
  ...props
}: NotificationPreferencesScreenProps) {
  const [values, setValues] = useState(notifications);
  const [toast, showToast] = useToast();

  const update = (patch: Partial<NotificationValues>, note: string) => {
    const next = { ...values, ...patch };
    setValues(next);
    onSave?.(next);
    showToast(note);
  };
  const setChannel = (id: string, channel: Channel) => {
    const type = values.types.find((t) => t.id === id);
    if (!type || type.channel === channel) return;
    update(
      { types: values.types.map((t) => (t.id === id ? { ...t, channel } : t)) },
      `${type.title}: ${channels.find((c) => c.id === channel)?.label.toLowerCase()}`,
    );
  };

  const shared = values.types.every((t) => t.channel === values.types[0]?.channel)
    ? values.types[0]?.channel
    : undefined;

  return (
    <WorkspaceShellScreen
      active="Notifications"
      nav={[]}
      groups={settingsGroups}
      back={{ title: "Settings" }}
      {...props}
    >
      <div className={"ui-as-page [padding:46px_32px_56px] ui-sg ui-ss ui-sn"}>
        <h1 className={"ui-as-page-title m-0 text-[22px] leading-7 font-semibold"}>
          Notifications
        </h1>
        <p className={"ui-as-page-sub text-[13.5px] leading-5"}>
          Choose what you hear about and where. Everything still lands in your inbox.
        </p>

        <header className={"ui-sg-head mt-9"}>
          <h2>Digest</h2>
          <p>One email instead of many – what happened while you were away.</p>
        </header>
        {loading ? (
          <SettingsSkeleton label="Loading digest" className={"ui-sg-card relative mt-3"}>
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Daily digest"
              note="Approvals waiting, runs that finished or failed, and mentions"
              control={<SkeletonSwitch />}
            />
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Send at"
              note="In your time zone, Europe/Vienna"
              control={<SkeletonControl className={"ui-sn-time w-[112px] tabular-nums"} />}
            />
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Weekly usage report"
              note="Credits spent, the busiest agents and the models used, every Monday"
              control={<SkeletonSwitch />}
            />
          </SettingsSkeleton>
        ) : (
          <section className={"ui-sg-card relative mt-3"} aria-label="Digest">
            <Toggle
              title="Daily digest"
              note="Approvals waiting, runs that finished or failed, and mentions"
              on={values.digest}
              onChange={(on) => update({ digest: on }, on ? "Daily digest on" : "Daily digest off")}
            />
            {values.digest && (
              <div
                className={
                  "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px] ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
                }
              >
                <span className={"ui-sg-label grid min-w-0"}>
                  <b>Send at</b>
                  <small>In your time zone, Europe/Vienna</small>
                </span>
                <Pick
                  label="Digest time"
                  value={values.digestTime}
                  icon={Sun03Icon}
                  options={morning}
                  onChange={(t) => update({ digestTime: t }, `Digest at ${t}`)}
                />
              </div>
            )}
            <Toggle
              title="Weekly usage report"
              note="Credits spent, the busiest agents and the models used, every Monday"
              on={values.weeklyReport}
              onChange={(on) =>
                update({ weeklyReport: on }, on ? "Weekly report on" : "Weekly report off")
              }
            />
          </section>
        )}

        <header className={"ui-sg-head mt-9"}>
          <h2>Notification types</h2>
          <p>Choose where each one is delivered.</p>
        </header>
        {loading ? (
          <SettingsSkeleton
            label="Loading notification types"
            className={"ui-sg-card relative mt-3"}
          >
            <div
              className={"ui-sn-thead flex items-center justify-between gap-6 h-10 text-[12px]"}
              data-skel=""
            >
              <span className="ui-sn-thead__label">Notify me about</span>
              <button
                type="button"
                className={
                  "ui-sn-all inline-flex items-center gap-1 w-[176px] h-7 mr-[-6px] text-left"
                }
                disabled
              >
                Notify on
                <Icon icon={ArrowDown01Icon} size={13} />
              </button>
            </div>
            {skelTitles.map((w, i) => (
              <SettingsSkeletonRow
                key={i}
                row="ui-sg-row"
                className={"ui-sn-type min-h-14"}
                title={<SkeletonLine width={w} />}
                note={<SkeletonLine width={skelNotes[i]} bar={8} />}
                control={<SkeletonControl className={"ui-sn-select w-[176px]"} />}
              />
            ))}
          </SettingsSkeleton>
        ) : (
          <section className={"ui-sg-card relative mt-3"} aria-label="Notification types">
            <div className={"ui-sn-thead flex items-center justify-between gap-6 h-10 text-[12px]"}>
              <span className="ui-sn-thead__label">Notify me about</span>
              <Dropdown
                align="end"
                items={channels.map((c) => ({
                  label: c.label,
                  icon: c.icon,
                  checked: c.id === shared,
                  onSelect: () =>
                    update(
                      { types: values.types.map((t) => ({ ...t, channel: c.id })) },
                      `Everything: ${c.label.toLowerCase()}`,
                    ),
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-sn-all inline-flex items-center gap-1 w-[176px] h-7 mr-[-6px] text-left"
                    }
                    aria-label="Notify on – for every type"
                    aria-expanded={open}
                    onClick={toggle}
                  >
                    Notify on
                    <Icon icon={ArrowDown01Icon} size={13} />
                  </button>
                )}
              />
            </div>
            {values.types.map((t) => {
              return (
                <div
                  key={t.id}
                  className={
                    "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px] ui-sn-type min-h-14"
                  }
                >
                  <span className={"ui-sg-label grid min-w-0"}>
                    <b>{t.title}</b>
                    <small>{t.note}</small>
                  </span>
                  <Select
                    className={"ui-sn-select w-[176px]"}
                    aria-label={`Where to send ${t.title}`}
                    value={t.channel}
                    options={channels.map((x) => ({
                      value: x.id,
                      label: x.label,
                      icon: <Icon icon={x.icon} size={16} />,
                    }))}
                    onChange={(id) => setChannel(t.id, id as typeof t.channel)}
                  />
                </div>
              );
            })}
          </section>
        )}

        <header className={"ui-sg-head mt-9"}>
          <h2>Quiet hours</h2>
        </header>
        {loading ? (
          <SettingsSkeleton label="Loading quiet hours" className={"ui-sg-card relative mt-3"}>
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Hold pushes at night"
              note={<SkeletonLine width={296} bar={8} />}
              control={<SkeletonSwitch />}
            />
          </SettingsSkeleton>
        ) : (
          <section className={"ui-sg-card relative mt-3"} aria-label="Quiet hours">
            <Toggle
              title="Hold pushes at night"
              note={
                values.quiet
                  ? `No pushes from ${values.quietFrom} to ${values.quietTo} – approvals and failed runs still get through`
                  : "Mobile pushes wait until morning; emails are sent as usual"
              }
              on={values.quiet}
              onChange={(on) => update({ quiet: on }, on ? "Quiet hours on" : "Quiet hours off")}
            />
            {values.quiet && (
              <div
                className={
                  "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px] ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
                }
              >
                <span className={"ui-sg-label grid min-w-0"}>
                  <b>From – to</b>
                  <small>Every day, in your time zone</small>
                </span>
                <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
                  <Pick
                    label="Quiet from"
                    value={values.quietFrom}
                    icon={Moon02Icon}
                    options={evening}
                    onChange={(t) => update({ quietFrom: t }, `Quiet from ${t}`)}
                  />
                  <span className={"ui-sn-dash"} aria-hidden="true">
                    –
                  </span>
                  <Pick
                    label="Quiet until"
                    value={values.quietTo}
                    icon={Sun03Icon}
                    options={morning}
                    onChange={(t) => update({ quietTo: t }, `Quiet until ${t}`)}
                  />
                </span>
              </div>
            )}
          </section>
        )}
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
  note: string;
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

function Pick({
  label,
  value,
  icon,
  options,
  onChange,
}: {
  label: string;
  value: string;
  icon: typeof Clock01Icon;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <Select
      className={"ui-sn-time w-[112px] tabular-nums"}
      aria-label={label}
      value={value}
      options={options.map((o) => ({ value: o, label: o, icon: <Icon icon={icon} size={16} /> }))}
      onChange={onChange}
    />
  );
}
