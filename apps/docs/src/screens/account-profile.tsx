"use client";

import "./account-profile.css";
import { useRef, useState, type ChangeEvent } from "react";
import Briefcase01Icon from "@hugeicons/core-free-icons/Briefcase01Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import ChartIncreaseIcon from "@hugeicons/core-free-icons/ChartIncreaseIcon";
import CodeIcon from "@hugeicons/core-free-icons/CodeIcon";
import Globe02Icon from "@hugeicons/core-free-icons/Globe02Icon";
import Megaphone01Icon from "@hugeicons/core-free-icons/Megaphone01Icon";
import PackageIcon from "@hugeicons/core-free-icons/PackageIcon";
import PaintBoardIcon from "@hugeicons/core-free-icons/PaintBoardIcon";
import Settings02Icon from "@hugeicons/core-free-icons/Settings02Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import InformationCircleIcon from "@hugeicons/core-free-icons/InformationCircleIcon";
import Upload04Icon from "@hugeicons/core-free-icons/Upload04Icon";
import UserIcon from "@hugeicons/core-free-icons/UserIcon";
import type { IconSvgElement } from "@hugeicons/react";
import { Button } from "@voidmix/ui/components/button";
import { TextArea } from "@voidmix/ui/components/text-area";
import { TextField } from "@voidmix/ui/components/text-field";
import { Select as LibrarySelect } from "@voidmix/ui/components/select";
import {
  WorkspaceShellScreen,
  Icon,
  Skeleton,
  useToast,
  type WorkspaceShellScreenProps,
} from "./workspace-shell";
import {
  SettingsSkeleton,
  SettingsSkeletonRow,
  SkeletonControl,
  SkeletonGhost,
  SkeletonLine,
  SkeletonTextArea,
  settingsGroups,
} from "./internal/settings-shared";

const roles = ["Engineering", "Design", "Product", "Marketing", "Sales", "Operations", "Other"];

const roleIcons: Record<string, IconSvgElement> = {
  Engineering: CodeIcon,
  Design: PaintBoardIcon,
  Product: PackageIcon,
  Marketing: Megaphone01Icon,
  Sales: ChartIncreaseIcon,
  Operations: Settings02Icon,
  Other: Briefcase01Icon,
};
const timezones = [
  "Europe/Vienna",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
  "Asia/Tokyo",
];
const weekStarts = ["Monday", "Sunday", "Saturday"];
const CONTEXT_MAX = 500;

export type ProfileValues = {
  firstName: string;
  lastName: string;
  email: string;
  role?: string;
  timezone: string;
  weekStart: string;
  context: string;

  avatar?: string;
  hasPassword?: boolean;
};

const sample: ProfileValues = {
  firstName: "Alex",
  lastName: "Morgan",
  email: "alex@acme.com",
  timezone: "Europe/Vienna",
  weekStart: "Monday",
  context: "",
  hasPassword: false,
};

export type AccountProfileScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "className"
> & {
  profile?: ProfileValues;

  onSave?: (profile: ProfileValues) => void;

  loading?: boolean;
};

const initials = (first: string, last: string) =>
  [first, last]
    .map((part) => Array.from(part.trim())[0] ?? "")
    .join("")
    .toUpperCase();

export function AccountProfileScreen({
  profile = sample,
  onSave,
  loading,
  ...props
}: AccountProfileScreenProps) {
  const [values, setValues] = useState(profile);
  const saved = useRef(profile);
  const [toast, showToast] = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadBtn = useRef<HTMLButtonElement>(null);

  const set = <K extends keyof ProfileValues>(key: K, value: ProfileValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const commit = (next: ProfileValues = values, note = "Profile updated") => {
    if (JSON.stringify(next) === JSON.stringify(saved.current)) return;
    saved.current = next;
    onSave?.(next);
    showToast(note);
  };
  const choose = <K extends keyof ProfileValues>(key: K, value: ProfileValues[K]) => {
    const next = { ...values, [key]: value };
    setValues(next);
    commit(next);
  };

  const pickImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return showToast("Pick an image under 10 MB");
    choose("avatar", URL.createObjectURL(file));
  };

  const name = `${values.firstName} ${values.lastName}`.trim();

  return (
    <WorkspaceShellScreen
      active="Profile"
      nav={[]}
      groups={settingsGroups}
      back={{ title: "Settings" }}
      user={{ name: name || "You", avatar: values.avatar }}
      {...props}
    >
      <div className={"ui-as-page [padding:46px_32px_56px] ui-sp max-w-[760px] my-0 mx-auto"}>
        <h1 className={"ui-as-page-title m-0 text-[22px] leading-7 font-semibold"}>Profile</h1>
        <p className={"ui-as-page-sub text-[13.5px] leading-5"}>
          Manage your personal details. <a href="#learn-more">Learn more</a>
        </p>

        <p className={"ui-sp-note flex items-center gap-2 text-[13px] leading-5"}>
          <Icon icon={InformationCircleIcon} size={15} />
          Changes to your profile apply to all of your workspaces.
        </p>

        {loading ? (
          <SettingsSkeleton label="Loading profile">
            <SettingsSkeletonRow
              title="Profile picture"
              note="PNG, JPEG or GIF, under 10 MB"
              control={
                <span className={"ui-sp-control flex flex-none items-center gap-2 min-w-0"}>
                  <Skeleton width={40} height={40} radius="50%" />
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Icon icon={Upload04Icon} size={15} />}
                    disabled
                  >
                    Upload
                  </Button>
                </span>
              }
            />
            <SettingsSkeletonRow
              title="First name"
              control={<SkeletonControl className={"ui-sp-field flex-none w-[240px]"} />}
            />
            <SettingsSkeletonRow
              title="Last name"
              control={<SkeletonControl className={"ui-sp-field flex-none w-[240px]"} />}
            />
            <SettingsSkeletonRow
              title="Role"
              note="Helps tailor suggestions to your work"
              control={<SkeletonControl className={"ui-sp-field flex-none w-[240px]"} />}
            />
            <SettingsSkeletonRow
              title="Email"
              control={
                <span className={"ui-sp-control flex flex-none items-center gap-2 min-w-0"}>
                  <SkeletonControl
                    className={"ui-sp-field flex-none w-[240px] ui-sp-field--quiet"}
                  />
                  <Button size="sm" variant="secondary" disabled>
                    Change
                  </Button>
                </span>
              }
            />
          </SettingsSkeleton>
        ) : (
          <section
            className={
              "ui-sp-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
            aria-label="Profile"
          >
            <div
              className={
                "ui-sp-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sp-label grid min-w-0"}>
                <b>Profile picture</b>
                <small>PNG, JPEG or GIF, under 10 MB</small>
              </span>
              <span className={"ui-sp-control flex flex-none items-center gap-2 min-w-0"}>
                <span
                  className={
                    "ui-sp-avatar relative grid flex-none place-items-center w-10 h-10 rounded-[50%] text-[13px] font-medium"
                  }
                >
                  {values.avatar ? (
                    <img src={values.avatar} alt="" />
                  ) : (
                    <span aria-hidden="true">
                      {initials(values.firstName, values.lastName) || "?"}
                    </span>
                  )}
                  {values.avatar && (
                    <button
                      type="button"
                      className={
                        "ui-sp-avatar__remove absolute top-[-3px] right-[-3px] grid place-items-center w-[18px] h-[18px] rounded-[50%]"
                      }
                      aria-label="Remove picture"
                      onClick={() => {
                        choose("avatar", undefined);

                        setTimeout(() => uploadBtn.current?.focus());
                      }}
                    >
                      <Icon icon={Cancel01Icon} size={10} />
                    </button>
                  )}
                </span>
                <Button
                  ref={uploadBtn}
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={Upload04Icon} size={15} />}
                  onClick={() => fileInput.current?.click()}
                >
                  {values.avatar ? "Replace" : "Upload"}
                </Button>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/jpeg,image/gif"
                  hidden
                  onChange={pickImage}
                />
              </span>
            </div>

            <label
              className={
                "ui-sp-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sp-label grid min-w-0"}>
                <b>First name</b>
              </span>
              <TextField
                className={"ui-sp-field flex-none w-[240px]"}
                value={values.firstName}
                autoComplete="given-name"
                onChange={(e) => set("firstName", e.target.value)}
                onBlur={() => commit()}
              />
            </label>

            <label
              className={
                "ui-sp-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sp-label grid min-w-0"}>
                <b>Last name</b>
              </span>
              <TextField
                className={"ui-sp-field flex-none w-[240px]"}
                value={values.lastName}
                autoComplete="family-name"
                onChange={(e) => set("lastName", e.target.value)}
                onBlur={() => commit()}
              />
            </label>

            <div
              className={
                "ui-sp-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sp-label grid min-w-0"}>
                <b>Role</b>
                <small>Helps tailor suggestions to your work</small>
              </span>
              <Select
                label="Role"
                value={values.role}
                placeholder="Choose your role"
                options={roles}
                icon={(o) => roleIcons[o] ?? UserIcon}
                onChange={(v) => choose("role", v)}
              />
            </div>

            <div
              className={
                "ui-sp-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sp-label grid min-w-0"}>
                <b>Email</b>
              </span>
              <span className={"ui-sp-control flex flex-none items-center gap-2 min-w-0"}>
                <TextField
                  className={"ui-sp-field flex-none w-[240px] ui-sp-field--quiet"}
                  value={values.email}
                  readOnly
                  aria-label="Email"
                  title={values.email}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => showToast(`We sent a link to change it to ${values.email}`)}
                >
                  Change
                </Button>
              </span>
            </div>
          </section>
        )}

        <header className={"ui-sp-head mt-9"}>
          <h2>Time preferences</h2>
          <p>Used for reminders, schedules and reports.</p>
        </header>
        {loading ? (
          <SettingsSkeleton label="Loading time preferences">
            <SettingsSkeletonRow
              title="Timezone"
              control={<SkeletonControl className={"ui-sp-field flex-none w-[240px]"} />}
            />
            <SettingsSkeletonRow
              title="Start week on"
              control={<SkeletonControl className={"ui-sp-field flex-none w-[240px]"} />}
            />
          </SettingsSkeleton>
        ) : (
          <section
            className={
              "ui-sp-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
            aria-label="Time preferences"
          >
            <div
              className={
                "ui-sp-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sp-label grid min-w-0"}>
                <b>Timezone</b>
              </span>
              <Select
                label="Timezone"
                value={values.timezone}
                options={timezones}
                icon={() => Globe02Icon}
                onChange={(v) => choose("timezone", v)}
              />
            </div>
            <div
              className={
                "ui-sp-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sp-label grid min-w-0"}>
                <b>Start week on</b>
              </span>
              <Select
                label="Start week on"
                value={values.weekStart}
                options={weekStarts}
                icon={() => Calendar03Icon}
                onChange={(v) => choose("weekStart", v)}
              />
            </div>
          </section>
        )}

        <header className={"ui-sp-head mt-9"}>
          <h2>Personal context</h2>
          <p>Describe what you do and how you work, so the assistant can adapt to you.</p>
        </header>
        {loading ? (
          <SkeletonTextArea label="Loading personal context" lines={["88%", "64%"]}>
            <TextArea
              className="ui-sp-context"
              minRows={4}
              maxRows={12}
              maxLength={CONTEXT_MAX}
              counter
              defaultValue=""
              aria-label="Personal context"
            />
          </SkeletonTextArea>
        ) : (
          <TextArea
            className="ui-sp-context"
            minRows={4}
            maxRows={12}
            maxLength={CONTEXT_MAX}
            counter
            value={values.context}
            placeholder="E.g. I lead product at a small team, prefer short answers and write in British English."
            aria-label="Personal context"
            onChange={(e) => set("context", e.target.value)}
            onBlur={() => commit(values, "Context saved")}
          />
        )}

        {loading ? (
          <SettingsSkeleton
            label="Loading password"
            className={
              "ui-sp-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-sp-card--alone"
            }
          >
            <SettingsSkeletonRow
              title="Password"
              note={<SkeletonLine width={220} bar={8} />}
              control={<SkeletonControl kind="button" width={108} />}
            />
          </SettingsSkeleton>
        ) : (
          <section
            className={
              "ui-sp-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-sp-card--alone"
            }
            aria-label="Password"
          >
            <div
              className={
                "ui-sp-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sp-label grid min-w-0"}>
                <b>Password</b>
                <small>
                  {values.hasPassword
                    ? "Last changed 3 months ago"
                    : "You sign in with a link sent to your email"}
                </small>
              </span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  showToast(
                    `Check ${values.email} to ${values.hasPassword ? "change" : "set"} your password`,
                  )
                }
              >
                {values.hasPassword ? "Change password" : "Add password"}
              </Button>
            </div>
          </section>
        )}
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}

function Select({
  label,
  value,
  placeholder,
  options,
  icon,
  onChange,
}: {
  label: string;
  value?: string;
  placeholder?: string;
  options: string[];
  icon: (option: string) => IconSvgElement;
  onChange: (value: string) => void;
}) {
  return (
    <LibrarySelect
      className={"ui-sp-field flex-none w-[240px]"}
      aria-label={label}
      value={value ?? null}
      placeholder={placeholder}
      options={options.map((o) => ({
        value: o,
        label: o,
        icon: <Icon icon={icon(o)} size={16} />,
      }))}
      onChange={onChange}
    />
  );
}
