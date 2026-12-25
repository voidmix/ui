"use client";

import "./member-management.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from "react";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import Delete02Icon from "@hugeicons/core-free-icons/Delete02Icon";
import Download04Icon from "@hugeicons/core-free-icons/Download04Icon";
import InformationCircleIcon from "@hugeicons/core-free-icons/InformationCircleIcon";
import Mail01Icon from "@hugeicons/core-free-icons/Mail01Icon";
import MoreHorizontalIcon from "@hugeicons/core-free-icons/MoreHorizontalIcon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Shield01Icon from "@hugeicons/core-free-icons/Shield01Icon";
import UserAdd01Icon from "@hugeicons/core-free-icons/UserAdd01Icon";
import UserGroupIcon from "@hugeicons/core-free-icons/UserGroupIcon";
import UserIcon from "@hugeicons/core-free-icons/UserIcon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import ViewIcon from "@hugeicons/core-free-icons/ViewIcon";
import { Button } from "@voidmix/ui/components/button";
import { TextField } from "@voidmix/ui/components/text-field";
import type { FilterValue } from "@voidmix/ui/components/filter-menu";
import { Checkbox } from "@voidmix/ui/components/checkbox";
import {
  WorkspaceShellScreen,
  Dropdown,
  EmptyState,
  FilterButton,
  Icon,
  Loading,
  Popover,
  SearchField,
  Skeleton,
  Tabs,
  useToast,
  type WorkspaceShellScreenProps,
} from "./workspace-shell";
import { SkeletonLine, refocusAfterRemove, settingsGroups } from "./internal/settings-shared";

export type MemberRole = "Admin" | "Member" | "Viewer";
export type MemberPlan = "Business" | "Pro" | "Free";
export type Member = {
  id: string;
  name?: string;
  email: string;
  role: MemberRole;
  plan: MemberPlan;

  usage: number;

  invited?: boolean;
};
export type Team = { id: string; name: string; members: string[] };

const sampleMembers: Member[] = [
  {
    id: "alex",
    name: "Alex Morgan",
    email: "alex@acme.com",
    role: "Admin",
    plan: "Business",
    usage: 0.68,
  },
  {
    id: "jonas",
    name: "Jonas Weber",
    email: "jonas@acme.com",
    role: "Admin",
    plan: "Business",
    usage: 0.42,
  },
  {
    id: "mara",
    name: "Mara Klein",
    email: "mara@acme.com",
    role: "Member",
    plan: "Pro",
    usage: 0.81,
  },
  { id: "lea", name: "Lea Braun", email: "lea@acme.com", role: "Member", plan: "Pro", usage: 0.23 },
  {
    id: "tom",
    name: "Tom Fischer",
    email: "tom@acme.com",
    role: "Viewer",
    plan: "Free",
    usage: 0.05,
  },
  { id: "sam", email: "sam@acme.com", role: "Member", plan: "Pro", usage: 0, invited: true },
];
const sampleTeams: Team[] = [
  { id: "product", name: "Product", members: ["alex", "jonas", "mara"] },
  { id: "marketing", name: "Marketing", members: ["lea", "tom"] },
  { id: "engineering", name: "Engineering", members: ["jonas", "mara"] },
];

const roles: MemberRole[] = ["Admin", "Member", "Viewer"];
const plans: MemberPlan[] = ["Business", "Pro", "Free"];
const roleIcon = { Admin: Shield01Icon, Member: UserIcon, Viewer: ViewIcon };
const SEATS = 10;

const num = new Intl.NumberFormat("en-US");
const label = (m: Member) => m.name?.trim() || m.email;

const initials = (m: Member) => {
  const words = (m.name ?? "")
    .trim()
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w));
  const letters = words
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join("");
  return (letters || Array.from(m.name?.trim() || m.email)[0] || "?").toUpperCase();
};

const hue = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

export type MemberManagementScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "user" | "className"
> & {
  members?: Member[];

  teams?: Team[];

  me?: string;

  defaultTab?: "Members" | "Teams";

  loading?: boolean;

  empty?: boolean;
};

const skelMembers = [
  [84, 96, 40, 60],
  [88, 104, 40, 60],
  [76, 96, 52, 32],
  [68, 88, 52, 32],
  [80, 92, 44, 36],
  [100, 0, 52, 32],
];

const skelTeams = [
  [56, 64, 3],
  [72, 64, 2],
  [88, 64, 2],
];

export function MemberManagementScreen({
  members: memberData = sampleMembers,
  teams: teamData = sampleTeams,
  me = "alex",
  defaultTab = "Members",
  loading,
  empty,
  ...props
}: MemberManagementScreenProps) {
  const [tab, setTab] = useState<string>(defaultTab);
  const [members, setMembers] = useState(empty ? [] : memberData);
  const [teams, setTeams] = useState(empty ? [] : teamData);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterValue>({});
  const [picked, setPicked] = useState<Set<string>>(() => new Set());

  const [wasEmpty, setWasEmpty] = useState(empty);
  if (wasEmpty !== empty) {
    setWasEmpty(empty);
    setMembers(empty ? [] : memberData);
    setTeams(empty ? [] : teamData);
    setPicked(new Set());
  }
  const [toast, showToast] = useToast();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<MemberRole>("Member");
  const inviteBtn = useRef<HTMLButtonElement>(null);
  const table = useRef<HTMLDivElement>(null);

  const closeInvite = () => {
    const inside = inviteBtn.current?.parentElement?.contains(getActiveElement());
    setInviteOpen(false);
    if (inside) setTimeout(() => inviteBtn.current?.focus());
  };

  const roleKeys = (e: KeyboardEvent<HTMLElement>) => {
    const step =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const next = roles[(roles.indexOf(inviteRole) + step + roles.length) % roles.length];
    setInviteRole(next);
    e.currentTarget.querySelector<HTMLElement>(`[data-role="${next}"]`)?.focus();
  };

  const focusSelectAll = () =>
    setTimeout(() => table.current?.querySelector<HTMLElement>(".ui-smb-check input")?.focus());
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const invite = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const address = email.trim().toLowerCase();
    if (members.some((m) => m.email === address))
      return showToast(`${address} is already in the workspace`);
    setMembers((list) => [
      ...list,
      {
        id: `inv-${Date.now()}`,
        email: address,
        role: inviteRole,
        plan: "Pro",
        usage: 0,
        invited: true,
      },
    ]);
    setEmail("");
    closeInvite();
    showToast(`Invite sent to ${address}`);
  };

  const update = (id: string, change: Partial<Member>, note: string) => {
    setMembers((list) => list.map((m) => (m.id === id ? { ...m, ...change } : m)));
    showToast(note);
  };
  const remove = (ids: string[]) => {
    const gone = members.filter((m) => ids.includes(m.id) && m.id !== me);
    if (!gone.length) return showToast("You can't remove yourself");
    setMembers((list) => list.filter((m) => !gone.some((g) => g.id === m.id)));
    setTeams((list) =>
      list.map((t) => ({
        ...t,
        members: t.members.filter((id) => !gone.some((g) => g.id === id)),
      })),
    );
    setPicked(new Set());
    showToast(
      gone.length === 1
        ? `${label(gone[0])} removed`
        : `${num.format(gone.length)} members removed`,
    );
  };

  const roleFilter = filter.role ?? [];
  const shown = members
    .filter((m) => !roleFilter.length || roleFilter.includes(m.role))
    .filter((m) => `${m.name ?? ""} ${m.email}`.toLowerCase().includes(query.trim().toLowerCase()));
  const allPicked = shown.length > 0 && shown.every((m) => picked.has(m.id));
  const toggle = (id: string) =>
    setPicked((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const joined = members.filter((m) => !m.invited);
  const admins = members.filter((m) => m.role === "Admin").length;
  const byId = new Map(members.map((m) => [m.id, m]));

  const newTeam = () => {
    const taken = new Set(teams.map((t) => t.name));
    let name = "New team";
    for (let n = 2; taken.has(name); n++) name = `New team ${n}`;
    setTeams((list) => [...list, { id: `team-${Date.now()}`, name, members: [me] }]);
    showToast(`${name} created`);
  };

  const exportCsv = () => {
    const rows = [
      ["Name", "Email", "Role", "Plan", "Status"],
      ...members.map((m) => [
        m.name ?? "",
        m.email,
        m.role,
        m.plan,
        m.invited ? "Invited" : "Active",
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "members.csv";
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${num.format(members.length)} members exported`);
  };

  return (
    <WorkspaceShellScreen
      active="Members"
      nav={[]}
      groups={settingsGroups}
      back={{ title: "Settings" }}
      {...props}
    >
      <div className={"ui-as-page [padding:46px_32px_56px] ui-smb max-w-[880px] my-0 mx-auto"}>
        <h1 className={"ui-as-page-title m-0 text-[22px] leading-7 font-semibold"}>
          Members & teams
        </h1>
        <p className={"ui-as-page-sub text-[13.5px] leading-5"}>
          Invite people, set what they can do and group them into teams.{" "}
          <a href="#learn-more">Learn more</a>
        </p>

        <div className={"ui-smb-tabs mt-6"}>
          <Tabs items={["Members", "Teams"]} value={tab} onChange={setTab} />
        </div>

        {tab === "Members" ? (
          <div className={"ui-smb-panel flex flex-col"} key="members">
            {loading ? (
              <Loading label="Loading overview" className={"ui-smb-stats grid grid-cols-3 mt-5"}>
                <div data-skel="">
                  <span>Members</span>
                  <b>
                    <SkeletonLine width={28} bar={14} />
                  </b>
                  <small>
                    <SkeletonLine width={104} bar={8} />
                  </small>
                </div>
                <div data-skel="">
                  <span>Seats</span>
                  <b>
                    <SkeletonLine width={64} bar={14} />
                  </b>
                  <span
                    className={"ui-smb-seats block h-1 mt-1.5 rounded-[2px] overflow-hidden"}
                    aria-hidden="true"
                  />
                </div>
                <div data-skel="">
                  <span>Admins</span>
                  <b>
                    <SkeletonLine width={20} bar={14} />
                  </b>
                  <small>Can invite, remove and bill</small>
                </div>
              </Loading>
            ) : (
              <section className={"ui-smb-stats grid grid-cols-3 mt-5"} aria-label="Overview">
                <div>
                  <span>Members</span>
                  <b>{num.format(members.length)}</b>
                  <small>
                    {num.format(joined.length)} active
                    {members.length > joined.length &&
                      ` · ${num.format(members.length - joined.length)} invited`}
                  </small>
                </div>
                <div>
                  <span>Seats</span>
                  <b>
                    {num.format(members.length)} <i>of {num.format(SEATS)}</i>
                  </b>
                  <span
                    className={"ui-smb-seats block h-1 mt-1.5 rounded-[2px] overflow-hidden"}
                    aria-hidden="true"
                  >
                    <i style={{ width: `${Math.min(100, (members.length / SEATS) * 100)}%` }} />
                  </span>
                </div>
                <div>
                  <span>Admins</span>
                  <b>{num.format(admins)}</b>
                  <small>Can invite, remove and bill</small>
                </div>
              </section>
            )}

            <p className={"ui-smb-note flex items-start gap-2 text-[13px] leading-5"}>
              <Icon icon={InformationCircleIcon} size={15} />
              <span>
                Extra usage and spending limits are set on{" "}
                <button type="button" onClick={() => props.onNavigate?.("Usage & limits")}>
                  Usage & limits
                </button>
                .
              </span>
            </p>

            <div className={"ui-smb-toolbar flex items-center gap-2 mt-7"}>
              <SearchField
                placeholder="Search name or email"
                width={240}
                value={query}
                onChange={setQuery}
              />
              <FilterButton
                label="Role"
                groups={[
                  { id: "role", label: "Role", options: roles.map((r) => ({ id: r, label: r })) },
                ]}
                value={filter}
                onChange={setFilter}
                align="start"
              />
              <span className={"ui-smb-toolbar__end flex items-center gap-1.5 ml-auto"}>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={Download04Icon} size={15} />}
                  disabled={loading || members.length === 0}
                  onClick={exportCsv}
                >
                  Export
                </Button>
                <span className={"ui-as-anchor relative inline-flex"}>
                  <Button
                    ref={inviteBtn}
                    size="sm"
                    icon={<Icon icon={UserAdd01Icon} size={15} />}
                    aria-expanded={inviteOpen}
                    disabled={loading}
                    onClick={() => setInviteOpen((o) => !o)}
                  >
                    Invite members
                  </Button>
                  <Popover
                    open={inviteOpen}
                    onClose={closeInvite}
                    align="end"
                    className={
                      "ui-as-menu min-w-[168px] p-1 rounded-[12px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_0_12px_32px_-8px_rgba(0,_0,_0,_0.16)] ui-smb-invite w-[300px] p-3.5"
                    }
                  >
                    <form onSubmit={invite}>
                      <b>Invite to the workspace</b>
                      <span>They get an email with a link to join.</span>
                      <TextField
                        className={"ui-smb-field mt-1.5"}
                        autoFocus
                        type="email"
                        value={email}
                        placeholder="name@company.com"
                        aria-label="Email address"
                        onChange={(e) => setEmail(e.target.value)}
                      />
                      <span
                        className={"ui-smb-invite__roles flex gap-1 p-0.5"}
                        role="radiogroup"
                        aria-label="Role"
                        onKeyDown={roleKeys}
                      >
                        {roles.map((r) => (
                          <button
                            key={r}
                            type="button"
                            role="radio"
                            data-role={r}
                            aria-checked={inviteRole === r}
                            tabIndex={inviteRole === r ? 0 : -1}
                            onClick={() => setInviteRole(r)}
                          >
                            {r}
                          </button>
                        ))}
                      </span>
                      <Button size="sm" type="submit" disabled={!valid}>
                        Send invite
                      </Button>
                    </form>
                  </Popover>
                </span>
              </span>
            </div>

            {picked.size > 0 && (
              <div className="ui-smb-bulk">
                <b>{num.format(picked.size)} selected</b>
                <Dropdown
                  items={roles.map((r) => ({
                    label: r,
                    icon: roleIcon[r],
                    onSelect: () => {
                      setMembers((list) =>
                        list.map((m) => (picked.has(m.id) ? { ...m, role: r } : m)),
                      );
                      showToast(`${num.format(picked.size)} set to ${r}`);
                      setPicked(new Set());
                      focusSelectAll();
                    },
                  }))}
                  trigger={({ open, toggle: t }) => (
                    <button
                      type="button"
                      className={"ui-smb-bulk__btn inline-flex items-center gap-1 h-7 text-[13px]"}
                      aria-expanded={open}
                      onClick={t}
                    >
                      Change role
                      <Icon icon={ArrowDown01Icon} size={13} />
                    </button>
                  )}
                />
                <button
                  type="button"
                  className={"ui-smb-bulk__btn inline-flex items-center gap-1 h-7 text-[13px]"}
                  data-danger=""
                  onClick={() => {
                    remove([...picked]);
                    focusSelectAll();
                  }}
                >
                  Remove
                </button>
                <button
                  type="button"
                  className={"ui-smb-bulk__clear ml-auto h-7 text-[13px]"}
                  onClick={() => {
                    setPicked(new Set());
                    focusSelectAll();
                  }}
                >
                  Clear
                </button>
              </div>
            )}

            {loading ? (
              <Loading label="Loading members" className={"ui-smb-table mt-3"}>
                <div
                  className={
                    "ui-smb-tr grid [grid-template-columns:36px_minmax(0,_1fr)_120px_110px_120px_36px] items-center gap-2 min-h-14 [padding:0_10px_0_14px] [transition:background-color_140ms_ease] ui-smb-tr--head"
                  }
                  data-skel=""
                >
                  <span>
                    <Checkbox
                      className="ui-smb-check"
                      aria-label="Select all"
                      checked={false}
                      disabled
                      onChange={() => {}}
                    />
                  </span>
                  <span>Name</span>
                  <span>Role</span>
                  <span>Plan</span>
                  <span>Usage</span>
                  <span />
                </div>
                {skelMembers.map(([name, email, role, plan], i) => (
                  <div
                    key={i}
                    className={
                      "ui-smb-tr grid [grid-template-columns:36px_minmax(0,_1fr)_120px_110px_120px_36px] items-center gap-2 min-h-14 [padding:0_10px_0_14px] [transition:background-color_140ms_ease]"
                    }
                    data-skel=""
                  >
                    <span>
                      <Skeleton width={16} height={16} radius={4.5} />
                    </span>
                    <span className={"ui-smb-person gap-2.5"}>
                      <Skeleton width={28} height={28} radius="50%" />
                      <span className={"ui-smb-person__text grid flex-1 min-w-0"}>
                        <b>
                          <SkeletonLine width={name} />
                        </b>
                        {email > 0 && (
                          <small>
                            <SkeletonLine width={email} bar={8} />
                          </small>
                        )}
                      </span>
                    </span>
                    <span>
                      <Skeleton width={role} height={10} />
                    </span>
                    <span>
                      <Skeleton width={plan + 20} height={24} radius={6} />
                    </span>
                    <span className={"ui-smb-usage gap-2"}>
                      <span
                        className={
                          "ui-smb-usage__bar block flex-none w-14 h-1 rounded-[2px] overflow-hidden"
                        }
                      />
                      <Skeleton width={24} height={8} />
                    </span>
                    <span />
                  </div>
                ))}
              </Loading>
            ) : members.length === 0 ? (
              <EmptyState
                icon={UserGroupIcon}
                title="No members yet"
                text="People you invite show up here with their role, plan and usage."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Icon icon={UserAdd01Icon} size={15} />}
                    onClick={() => setInviteOpen(true)}
                  >
                    Invite members
                  </Button>
                }
              />
            ) : shown.length === 0 ? (
              <EmptyState
                icon={Search01Icon}
                title="No one found"
                text={
                  query.trim()
                    ? `No one matches “${query.trim()}”${roleFilter.length ? " with this role" : ""}.`
                    : "No members have this role."
                }
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setFilter({});
                    }}
                  >
                    Clear search
                  </Button>
                }
              />
            ) : (
              <div ref={table} className={"ui-smb-table mt-3"} role="table" aria-label="Members">
                <div
                  className={
                    "ui-smb-tr grid [grid-template-columns:36px_minmax(0,_1fr)_120px_110px_120px_36px] items-center gap-2 min-h-14 [padding:0_10px_0_14px] [transition:background-color_140ms_ease] ui-smb-tr--head"
                  }
                  role="row"
                >
                  <span role="columnheader">
                    <Checkbox
                      className="ui-smb-check"
                      aria-label="Select all"
                      checked={allPicked}
                      indeterminate={picked.size > 0 && !allPicked}
                      onChange={() =>
                        setPicked(allPicked ? new Set() : new Set(shown.map((m) => m.id)))
                      }
                    />
                  </span>
                  <span role="columnheader">Name</span>
                  <span role="columnheader">Role</span>
                  <span role="columnheader">Plan</span>
                  <span role="columnheader">Usage</span>
                  <span role="columnheader" aria-label="Actions" />
                </div>
                {shown.map((m, i) => (
                  <div
                    key={m.id}
                    className={
                      "ui-smb-tr grid [grid-template-columns:36px_minmax(0,_1fr)_120px_110px_120px_36px] items-center gap-2 min-h-14 [padding:0_10px_0_14px] [transition:background-color_140ms_ease] ui-as-rise"
                    }
                    role="row"
                    data-picked={picked.has(m.id) || undefined}
                    style={{ "--i": i } as CSSProperties}
                  >
                    <span role="cell">
                      <Checkbox
                        className="ui-smb-check"
                        aria-label={`Select ${label(m)}`}
                        checked={picked.has(m.id)}
                        onChange={() => toggle(m.id)}
                      />
                    </span>
                    <span role="cell" className={"ui-smb-person gap-2.5"}>
                      <span
                        className={
                          "ui-smb-avatar grid leading-none flex-none place-items-center w-7 h-7 rounded-[50%] text-[11px] font-medium"
                        }
                        style={{ "--h": hue(m.id) } as CSSProperties}
                        aria-hidden="true"
                      >
                        {m.invited ? <Icon icon={Mail01Icon} size={13} /> : initials(m)}
                      </span>
                      <span className={"ui-smb-person__text grid flex-1 min-w-0"}>
                        <b>
                          <span title={label(m)}>{label(m)}</span>
                          {m.id === me && <i>(You)</i>}
                          {m.invited && <em>Invited</em>}
                        </b>
                        {m.name && <small title={m.email}>{m.email}</small>}
                      </span>
                    </span>
                    <span role="cell">
                      <Dropdown
                        items={roles.map((r) => ({
                          label: r,
                          icon: roleIcon[r],
                          checked: m.role === r,
                          onSelect: () =>
                            m.role !== r && update(m.id, { role: r }, `${label(m)} is now ${r}`),
                        }))}
                        trigger={({ open, toggle: t }) => (
                          <button
                            type="button"
                            className={
                              "ui-smb-pick inline-flex items-center gap-1.5 h-7 ml-[-8px] py-0 px-2 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[13px] [color:var(--ui-shell-text)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                            }
                            aria-label={`Role of ${label(m)}`}
                            aria-expanded={open}
                            onClick={t}
                          >
                            <Icon icon={roleIcon[m.role]} size={14} />
                            {m.role}
                          </button>
                        )}
                      />
                    </span>
                    <span role="cell">
                      <Dropdown
                        items={plans.map((p) => ({
                          label: p,
                          checked: m.plan === p,
                          onSelect: () =>
                            m.plan !== p && update(m.id, { plan: p }, `${label(m)} moved to ${p}`),
                        }))}
                        trigger={({ open, toggle: t }) => (
                          <button
                            type="button"
                            className={
                              "ui-smb-pick inline-flex items-center gap-1.5 h-7 ml-[-8px] py-0 px-2 [border-radius:calc(var(--ui-radius-sm,_5px)_+_1px)] text-[13px] [color:var(--ui-shell-text)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-smb-pick--chip"
                            }
                            data-plan={m.plan}
                            aria-label={`Plan of ${label(m)}`}
                            aria-expanded={open}
                            onClick={t}
                          >
                            {m.plan}
                            <Icon icon={ArrowDown01Icon} size={12} />
                          </button>
                        )}
                      />
                    </span>
                    <span
                      role="cell"
                      className={"ui-smb-usage gap-2"}
                      title={
                        m.invited
                          ? "Hasn't joined yet"
                          : `${Math.round(m.usage * 100)}% of this month's usage`
                      }
                    >
                      {m.invited ? (
                        <small>—</small>
                      ) : (
                        <>
                          <span
                            className={
                              "ui-smb-usage__bar block flex-none w-14 h-1 rounded-[2px] overflow-hidden"
                            }
                            data-high={m.usage >= 0.8 || undefined}
                          >
                            <i
                              style={{
                                width: `${Math.round(Math.min(1, Math.max(0, m.usage)) * 100)}%`,
                              }}
                            />
                          </span>
                          <small>{Math.round(m.usage * 100)}%</small>
                        </>
                      )}
                    </span>
                    <span role="cell">
                      <Dropdown
                        align="end"
                        items={[
                          ...(m.invited
                            ? [
                                {
                                  label: "Resend invite",
                                  icon: Mail01Icon,
                                  onSelect: () => showToast(`Invite sent again to ${m.email}`),
                                },
                              ]
                            : []),
                          {
                            label: m.invited ? "Cancel invite" : "Remove from workspace",
                            icon: Delete02Icon,
                            danger: true,
                            onSelect: () => {
                              refocusAfterRemove(
                                document.getElementById(`member-more-${m.id}`),
                                ".ui-smb-more",
                              );
                              remove([m.id]);
                            },
                          },
                        ]}
                        trigger={({ open, toggle: t }) => (
                          <button
                            type="button"
                            id={`member-more-${m.id}`}
                            className={
                              "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-smb-more"
                            }
                            aria-label={`More for ${label(m)}`}
                            aria-expanded={open}
                            onClick={t}
                          >
                            <Icon icon={MoreHorizontalIcon} size={15} />
                          </button>
                        )}
                      />
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className={"ui-smb-panel flex flex-col"} key="teams">
            <div className={"ui-smb-toolbar flex items-center gap-2 mt-7"}>
              {!loading && (
                <span className={"ui-smb-count text-[13px]"}>
                  {teams.length === 1 ? "1 team" : `${num.format(teams.length)} teams`}
                </span>
              )}
              <span className={"ui-smb-toolbar__end flex items-center gap-1.5 ml-auto"}>
                <Button
                  size="sm"
                  icon={<Icon icon={PlusSignIcon} size={15} />}
                  disabled={loading}
                  onClick={newTeam}
                >
                  New team
                </Button>
              </span>
            </div>
            {loading ? (
              <Loading label="Loading teams" className={"ui-smb-table mt-3"}>
                {skelTeams.map(([name, count, faces], i) => (
                  <div
                    key={i}
                    className={
                      "ui-smb-team flex items-center gap-3 min-h-[60px] [padding:0_10px_0_14px]"
                    }
                    data-skel=""
                  >
                    <Skeleton width={30} height={30} radius={8} />
                    <span className={"ui-smb-person__text grid flex-1 min-w-0"}>
                      <b>
                        <SkeletonLine width={name} />
                      </b>
                      <small>
                        <SkeletonLine width={count} bar={8} />
                      </small>
                    </span>
                    <span className={"ui-smb-faces flex items-center"}>
                      {Array.from({ length: faces }, (_, j) => (
                        <Skeleton
                          key={j}
                          className={"ui-smb-skel-face"}
                          width={26}
                          height={26}
                          radius="50%"
                        />
                      ))}
                    </span>
                    <span className={"ui-smb-skel-more flex-none w-7"} />
                  </div>
                ))}
              </Loading>
            ) : teams.length === 0 ? (
              <EmptyState
                icon={UserMultiple02Icon}
                title="No teams yet"
                text="Teams group people, so you can add or change them together."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Icon icon={PlusSignIcon} size={15} />}
                    onClick={newTeam}
                  >
                    New team
                  </Button>
                }
              />
            ) : (
              <div className={"ui-smb-table mt-3"} role="list" aria-label="Teams">
                {teams.map((t, i) => {
                  const people = t.members
                    .map((id) => byId.get(id))
                    .filter((m): m is Member => !!m);
                  return (
                    <div
                      key={t.id}
                      className={
                        "ui-smb-team flex items-center gap-3 min-h-[60px] [padding:0_10px_0_14px] ui-as-rise"
                      }
                      role="listitem"
                      style={{ "--i": i } as CSSProperties}
                    >
                      <span
                        className={
                          "ui-smb-team__mark grid flex-none place-items-center w-[30px] h-[30px] rounded-[8px] text-[12px] font-medium"
                        }
                        aria-hidden="true"
                      >
                        {Array.from(t.name)[0]?.toUpperCase()}
                      </span>
                      <span className={"ui-smb-person__text grid flex-1 min-w-0"}>
                        <b title={t.name}>{t.name}</b>
                        <small>
                          {people.length === 1
                            ? "1 member"
                            : `${num.format(people.length)} members`}
                        </small>
                      </span>
                      <span
                        className={"ui-smb-faces flex items-center"}
                        role="img"
                        aria-label={people.map(label).join(", ") || "No members"}
                      >
                        {people.slice(0, 4).map((m) => (
                          <span
                            key={m.id}
                            className={
                              "ui-smb-avatar grid leading-none flex-none place-items-center w-7 h-7 rounded-[50%] text-[11px] font-medium"
                            }
                            style={{ "--h": hue(m.id) } as CSSProperties}
                            title={label(m)}
                          >
                            {initials(m)}
                          </span>
                        ))}
                        {people.length > 4 && (
                          <span className={"ui-smb-faces__more ml-1.5 text-[12px]"}>
                            +{people.length - 4}
                          </span>
                        )}
                      </span>
                      <Dropdown
                        align="end"
                        items={[
                          {
                            label: "Delete team",
                            icon: Delete02Icon,
                            danger: true,
                            onSelect: () => {
                              refocusAfterRemove(
                                document.getElementById(`team-more-${t.id}`),
                                ".ui-smb-more",
                              );
                              setTeams((list) => list.filter((x) => x.id !== t.id));
                              showToast(`${t.name} deleted`);
                            },
                          },
                        ]}
                        trigger={({ open, toggle: tg }) => (
                          <button
                            type="button"
                            id={`team-more-${t.id}`}
                            className={
                              "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-smb-more"
                            }
                            aria-label={`More for ${t.name}`}
                            aria-expanded={open}
                            onClick={tg}
                          >
                            <Icon icon={MoreHorizontalIcon} size={15} />
                          </button>
                        )}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}
