"use client";

import "./account-security.css";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import Globe02Icon from "@hugeicons/core-free-icons/Globe02Icon";
import InformationCircleIcon from "@hugeicons/core-free-icons/InformationCircleIcon";
import Logout03Icon from "@hugeicons/core-free-icons/Logout03Icon";
import Shield01Icon from "@hugeicons/core-free-icons/Shield01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import { Button } from "@voidmix/ui/components/button";
import { TextField } from "@voidmix/ui/components/text-field";
import { Select } from "@voidmix/ui/components/select";
import { Switch } from "@voidmix/ui/components/switch";
import {
  WorkspaceShellScreen,
  EmptyState,
  Icon,
  Loading,
  Skeleton,
  Spinner,
  useToast,
  type WorkspaceShellScreenProps,
} from "./workspace-shell";
import {
  EmptySkeleton,
  SettingsSkeleton,
  SettingsSkeletonRow,
  SkeletonControl,
  SkeletonGhost,
  SkeletonLine,
  SkeletonSwitch,
  refocusAfterRemove,
  settingsGroups,
  useFocusBack,
} from "./internal/settings-shared";

export type SecurityDomain = { name: string; verified: boolean };

export type SecurityValues = {
  domains: SecurityDomain[];

  joinByDomain: boolean;

  sso: boolean;

  metadataUrl: string;
  twoStep: boolean;
  session: string;

  ipRanges: string[];
};

const sample: SecurityValues = {
  domains: [
    { name: "acme.com", verified: true },
    { name: "acme.io", verified: false },
  ],
  joinByDomain: true,
  sso: true,
  metadataUrl: "https://acme.okta.com/app/exk4p2/sso/saml/metadata",
  twoStep: false,
  session: "30 days",
  ipRanges: [],
};

const sessions = ["12 hours", "1 day", "7 days", "30 days", "90 days"];
const AUDIENCE = "https://app.workspace.ai/saml/acme";
const ACS_URL = "https://app.workspace.ai/saml/acme/acs";

export type AccountSecurityScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "workspace" | "className"
> & {
  security?: SecurityValues;

  onSave?: (security: SecurityValues) => void;

  onVerifyDomain?: (domain: string) => Promise<boolean>;

  onSignOutAll?: () => void;

  loading?: boolean;

  empty?: boolean;
};

const DOMAIN_RE = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const CIDR_RE = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}\/(3[0-2]|[12]?\d)$/;

const fakeVerify = () => new Promise<boolean>((done) => setTimeout(() => done(true), 1400));

export function AccountSecurityScreen({
  security = sample,
  onSave,
  onVerifyDomain = fakeVerify,
  onSignOutAll,
  loading,
  empty,
  ...props
}: AccountSecurityScreenProps) {
  const start = (none?: boolean) =>
    none
      ? { ...security, domains: [], ipRanges: [], joinByDomain: false, sso: false, metadataUrl: "" }
      : security;
  const [values, setValues] = useState(() => start(empty));

  const [wasEmpty, setWasEmpty] = useState(empty);
  if (wasEmpty !== empty) {
    setWasEmpty(empty);
    setValues(start(empty));
  }
  const [toast, showToast] = useToast();
  const [checking, setChecking] = useState<string | null>(null);
  const [adding, setAdding] = useState<"domain" | "range" | null>(null);
  const [draft, setDraft] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const metadataSaved = useRef(security.metadataUrl);
  const focusBack = useFocusBack(adding);
  const signOutBack = useFocusBack(signingOut && "signOut");

  const verified = values.domains.some((d) => d.verified);
  const update = (patch: Partial<SecurityValues>, note?: string) => {
    const next = { ...values, ...patch };
    setValues(next);
    onSave?.(next);
    if (note) showToast(note);
  };

  useEffect(() => {
    if (!verified && (values.joinByDomain || values.sso))
      setValues((v) => ({ ...v, joinByDomain: false, sso: false }));
  }, [verified, values.joinByDomain, values.sso]);

  const verify = async (name: string) => {
    setChecking(name);
    const ok = await onVerifyDomain(name);
    setChecking(null);
    if (!ok) return showToast(`No TXT record found for ${name} yet`);
    setValues((v) => {
      const next = {
        ...v,
        domains: v.domains.map((d) => (d.name === name ? { ...d, verified: true } : d)),
      };
      onSave?.(next);
      return next;
    });
    showToast(`${name} verified`);
  };

  const closeAdd = () => {
    setAdding(null);
    setDraft("");
  };
  const submitAdd = (e: FormEvent) => {
    e.preventDefault();
    const value = draft
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/\/$/, adding === "range" ? "/" : "");
    if (adding === "domain") {
      if (!DOMAIN_RE.test(value)) return showToast("Enter a domain like acme.com");
      if (values.domains.some((d) => d.name === value))
        return showToast(`${value} is already on the list`);
      update(
        { domains: [...values.domains, { name: value, verified: false }] },
        `${value} added – verify it next`,
      );
    } else {
      if (!CIDR_RE.test(value)) return showToast("Enter a range like 203.0.113.0/24");
      if (values.ipRanges.includes(value)) return showToast(`${value} is already on the list`);
      update({ ipRanges: [...values.ipRanges, value] }, "Range added");
    }
    closeAdd();
  };

  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    showToast("Copied");
  };

  return (
    <WorkspaceShellScreen
      active="Security"
      nav={[]}
      groups={settingsGroups}
      back={{ title: "Settings" }}
      {...props}
    >
      <div className={"ui-as-page [padding:46px_32px_56px] ui-sg ui-ss"}>
        <h1 className={"ui-as-page-title m-0 text-[22px] leading-7 font-semibold"}>Security</h1>
        <p className={"ui-as-page-sub text-[13.5px] leading-5"}>
          Decide who can sign in to your workspace and how.
        </p>

        <header className={"ui-sg-head mt-9 ui-ss-head flex items-end justify-between gap-6"}>
          <span>
            <h2>Email domains</h2>
            <p>
              Verify the domains your team signs in with. Verified domains unlock joining by domain
              and single sign-on.
            </p>
          </span>
          {adding !== "domain" && (
            <Button
              ref={focusBack("domain")}
              size="sm"
              variant="secondary"
              icon={<Icon icon={Add01Icon} size={15} />}
              disabled={loading}
              onClick={() => {
                setDraft("");
                setAdding("domain");
              }}
            >
              Add domain
            </Button>
          )}
        </header>
        {loading ? (
          <>
            <SettingsSkeleton
              label="Loading email domains"
              className={
                "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
              }
            >
              {[72, 64].map((w, i) => (
                <SettingsSkeletonRow
                  key={i}
                  row="ui-sg-row"
                  className={"ui-ss-domain min-h-[52px]"}
                >
                  <span className={"ui-ss-domain__name flex items-center gap-2.5 min-w-0"}>
                    <Skeleton width={28} height={28} radius={8} />
                    <b>
                      <SkeletonLine width={w} />
                    </b>
                    <Skeleton width={i ? 54 : 58} height={20} radius={999} />
                  </span>
                </SettingsSkeletonRow>
              ))}
              <p
                className={"ui-ss-dns flex items-start gap-2 m-0 text-[12.5px] leading-[18px]"}
                data-skel=""
              >
                <Icon icon={InformationCircleIcon} size={14} />
                <span>
                  Add a TXT record{" "}
                  <SkeletonGhost inline radius={5}>
                    <code>workspace-verify=000000</code>
                  </SkeletonGhost>{" "}
                  to the domain's DNS, then press Verify.
                </span>
              </p>
            </SettingsSkeleton>
            <SettingsSkeleton
              label="Loading joining"
              className={
                "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
              }
            >
              <SettingsSkeletonRow
                row="ui-sg-row"
                title="Join by domain"
                note={<SkeletonLine width={340} bar={8} />}
                control={<SkeletonSwitch />}
              />
            </SettingsSkeleton>
          </>
        ) : (
          <>
            {values.domains.length === 0 && adding !== "domain" ? (
              <EmptyState
                icon={Globe02Icon}
                title="No domains yet"
                text="Add your company's domain to unlock joining by domain and SSO."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Icon icon={Add01Icon} size={15} />}
                    onClick={() => {
                      setDraft("");
                      setAdding("domain");
                    }}
                  >
                    Add domain
                  </Button>
                }
              />
            ) : (
              <section
                className={
                  "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
                }
                aria-label="Email domains"
              >
                {values.domains.map((d) => (
                  <div
                    key={d.name}
                    className={
                      "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px] ui-ss-domain min-h-[52px]"
                    }
                  >
                    <span className={"ui-ss-domain__name flex items-center gap-2.5 min-w-0"}>
                      <span
                        className={
                          "ui-ss-tile grid flex-none place-items-center w-7 h-7 rounded-[8px]"
                        }
                        aria-hidden="true"
                      >
                        <Icon icon={Globe02Icon} size={15} />
                      </span>
                      <b title={d.name}>{d.name}</b>
                      <span
                        className={
                          "ui-ss-badge flex-none rounded-full text-[11.5px] leading-[18px] font-medium"
                        }
                        data-tone={d.verified ? "ok" : undefined}
                      >
                        {d.verified ? "Verified" : checking === d.name ? "Checking…" : "Pending"}
                      </span>
                    </span>
                    <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
                      {!d.verified && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={checking === d.name}
                          onClick={() => verify(d.name)}
                        >
                          {checking === d.name ? <Spinner size={12} label="Checking" /> : "Verify"}
                        </Button>
                      )}
                      <button
                        type="button"
                        className={
                          "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-ss-remove flex-none w-7 h-7 opacity-0 [transition:opacity_140ms_ease]"
                        }
                        aria-label={`Remove ${d.name}`}
                        onClick={(e) => {
                          refocusAfterRemove(e.currentTarget);
                          update(
                            { domains: values.domains.filter((x) => x.name !== d.name) },
                            `${d.name} removed`,
                          );
                        }}
                      >
                        <Icon icon={Cancel01Icon} size={14} />
                      </button>
                    </span>
                  </div>
                ))}
                {adding === "domain" && (
                  <AddRow
                    label="Domain"
                    placeholder="acme.com"
                    value={draft}
                    onChange={setDraft}
                    onSubmit={submitAdd}
                    onCancel={closeAdd}
                  />
                )}
                {values.domains.some((d) => !d.verified) && (
                  <p
                    className={"ui-ss-dns flex items-start gap-2 m-0 text-[12.5px] leading-[18px]"}
                  >
                    <Icon icon={InformationCircleIcon} size={14} />
                    <span>
                      Add a TXT record <code>workspace-verify=7f3a9c</code> to the domain's DNS,
                      then press Verify.
                    </span>
                  </p>
                )}
              </section>
            )}
            <section
              className={
                "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
              }
              aria-label="Joining"
            >
              <Toggle
                title="Join by domain"
                note={
                  verified
                    ? "Anyone with a verified address joins as a member without an invite"
                    : "Verify a domain first"
                }
                on={values.joinByDomain}
                disabled={!verified}
                onChange={(on) =>
                  update(
                    { joinByDomain: on },
                    on ? "Joining by domain on" : "Joining by domain off",
                  )
                }
              />
            </section>
          </>
        )}

        <header className={"ui-sg-head mt-9"}>
          <h2>Sign-in</h2>
        </header>
        {loading ? (
          <SettingsSkeleton
            label="Loading sign-in"
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
          >
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Require single sign-on (SAML)"
              note={<SkeletonLine width={360} bar={8} />}
              control={<SkeletonSwitch />}
            />
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Two-step verification"
              note="Everyone without SSO adds a code from an authenticator app"
              control={<SkeletonSwitch />}
            />
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Session length"
              note="How long people stay signed in without activity"
              control={<SkeletonControl className={"ui-ss-select w-[160px]"} />}
            />
          </SettingsSkeleton>
        ) : (
          <section
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
            aria-label="Sign-in"
          >
            <Toggle
              title="Require single sign-on (SAML)"
              note={
                verified
                  ? "Members at a verified domain sign in through your identity provider"
                  : "Verify a domain before turning on SSO"
              }
              on={values.sso}
              disabled={!verified}
              onChange={(on) =>
                update({ sso: on }, on ? "Single sign-on required" : "Single sign-on off")
              }
            />
            <Toggle
              title="Two-step verification"
              note="Everyone without SSO adds a code from an authenticator app"
              on={values.twoStep}
              onChange={(on) =>
                update(
                  { twoStep: on },
                  on ? "Two-step verification required" : "Two-step verification optional",
                )
              }
            />
            <div
              className={
                "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sg-label grid min-w-0"}>
                <b>Session length</b>
                <small>How long people stay signed in without activity</small>
              </span>
              <Select
                className={"ui-ss-select w-[160px]"}
                aria-label="Session length"
                value={values.session}
                options={sessions.map((s) => ({
                  value: s,
                  label: s,
                  icon: <Icon icon={Clock01Icon} size={16} />,
                }))}
                onChange={(s) => update({ session: s }, `Sessions last ${s}`)}
              />
            </div>
          </section>
        )}

        {loading ? (
          <>
            <header className={"ui-sg-head mt-9"}>
              <h2>Identity provider</h2>
              <p>
                Copy these into Okta, Entra ID or Google Workspace, then paste the metadata URL they
                give you.
              </p>
            </header>
            <SettingsSkeleton
              label="Loading identity provider"
              className={
                "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
              }
            >
              {(
                [
                  ["Audience URI", "SP entity ID"],
                  ["ACS URL", "Assertion consumer service"],
                ] as const
              ).map(([title, note]) => (
                <SettingsSkeletonRow
                  key={title}
                  row="ui-sg-row"
                  title={title}
                  note={note}
                  control={
                    <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
                      <SkeletonControl
                        className={"ui-sg-field flex-none w-[260px] ui-ss-readonly w-[220px]"}
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Icon icon={Copy01Icon} size={15} />}
                        disabled
                      >
                        Copy
                      </Button>
                    </span>
                  }
                />
              ))}
              <SettingsSkeletonRow
                row="ui-sg-row"
                title="Metadata URL"
                note="From your identity provider"
                control={<SkeletonControl className={"ui-sg-field flex-none w-[260px]"} />}
              />
            </SettingsSkeleton>
          </>
        ) : (
          values.sso && (
            <>
              <header
                className={
                  "ui-sg-head mt-9 ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
                }
              >
                <h2>Identity provider</h2>
                <p>
                  Copy these into Okta, Entra ID or Google Workspace, then paste the metadata URL
                  they give you.
                </p>
              </header>
              <section
                className={
                  "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
                }
                aria-label="Identity provider"
              >
                <CopyRow title="Audience URI" note="SP entity ID" value={AUDIENCE} onCopy={copy} />
                <CopyRow
                  title="ACS URL"
                  note="Assertion consumer service"
                  value={ACS_URL}
                  onCopy={copy}
                />
                <label
                  className={
                    "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
                  }
                >
                  <span className={"ui-sg-label grid min-w-0"}>
                    <b>Metadata URL</b>
                    <small>From your identity provider</small>
                  </span>
                  <TextField
                    className={"ui-sg-field flex-none w-[260px]"}
                    value={values.metadataUrl}
                    placeholder="https://idp.example.com/metadata"
                    spellCheck={false}
                    onChange={(e) => setValues((v) => ({ ...v, metadataUrl: e.target.value }))}
                    onBlur={() => {
                      if (values.metadataUrl === metadataSaved.current) return;
                      metadataSaved.current = values.metadataUrl;
                      update({}, "Metadata URL saved");
                    }}
                  />
                </label>
              </section>
            </>
          )
        )}

        <header className={"ui-sg-head mt-9 ui-ss-head flex items-end justify-between gap-6"}>
          <span>
            <h2>IP allowlist</h2>
            <p>
              Only let people in from these ranges. With none, every network can reach the
              workspace.
            </p>
          </span>
          {adding !== "range" && (
            <Button
              ref={focusBack("range")}
              size="sm"
              variant="secondary"
              icon={<Icon icon={Add01Icon} size={15} />}
              disabled={loading}
              onClick={() => {
                setDraft("");
                setAdding("range");
              }}
            >
              Add range
            </Button>
          )}
        </header>
        {loading ? (
          <EmptySkeleton label="Loading IP allowlist" title={88} text={300} action={92} />
        ) : values.ipRanges.length === 0 && adding !== "range" ? (
          <EmptyState
            icon={Shield01Icon}
            title="No IP ranges"
            text="Every network can reach the workspace until you add a range."
            action={
              <Button
                variant="secondary"
                size="sm"
                icon={<Icon icon={Add01Icon} size={15} />}
                onClick={() => {
                  setDraft("");
                  setAdding("range");
                }}
              >
                Add range
              </Button>
            }
          />
        ) : (
          <section
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
            aria-label="IP allowlist"
          >
            {values.ipRanges.map((r) => (
              <div
                key={r}
                className={
                  "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px] ui-ss-domain min-h-[52px]"
                }
              >
                <code className={"ui-ss-range flex-none whitespace-nowrap text-[12.5px]"}>{r}</code>
                <button
                  type="button"
                  className={
                    "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-ss-remove flex-none w-7 h-7 opacity-0 [transition:opacity_140ms_ease]"
                  }
                  aria-label={`Remove ${r}`}
                  onClick={(e) => {
                    refocusAfterRemove(e.currentTarget);
                    update({ ipRanges: values.ipRanges.filter((x) => x !== r) }, "Range removed");
                  }}
                >
                  <Icon icon={Cancel01Icon} size={14} />
                </button>
              </div>
            ))}
            {adding === "range" && (
              <AddRow
                label="IP range"
                placeholder="203.0.113.0/24"
                value={draft}
                onChange={setDraft}
                onSubmit={submitAdd}
                onCancel={closeAdd}
              />
            )}
          </section>
        )}

        <header className={"ui-sg-head mt-9"}>
          <h2>Danger zone</h2>
        </header>
        <section
          className={
            "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
          }
          aria-label="Danger zone"
        >
          <div
            className={
              "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
            }
          >
            <span className={"ui-sg-label grid min-w-0"}>
              <b>Sign out everyone</b>
              <small>
                Ends every session in the workspace, yours included. People sign in again.
              </small>
            </span>
            {!signingOut ? (
              <button
                ref={signOutBack("signOut")}
                type="button"
                className={
                  "ui-sg-danger inline-flex flex-none items-center gap-1.5 h-[30px] [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,_var(--ui-red,_#f04438)_35%,_transparent)] text-[13px] font-medium [color:var(--ui-red,_#f04438)] [transition:background-color_140ms_ease,_opacity_140ms_ease]"
                }
                disabled={loading}
                onClick={() => setSigningOut(true)}
              >
                <Icon icon={Logout03Icon} size={15} />
                Sign out everyone
              </button>
            ) : (
              <span
                className={
                  "ui-sg-control flex flex-none items-center gap-2 min-w-0 ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
                }
                onKeyDown={(e) => e.key === "Escape" && setSigningOut(false)}
              >
                <Button size="sm" variant="secondary" onClick={() => setSigningOut(false)}>
                  Cancel
                </Button>
                <button
                  type="button"
                  className={
                    "ui-sg-danger inline-flex flex-none items-center gap-1.5 h-[30px] [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,_var(--ui-red,_#f04438)_35%,_transparent)] text-[13px] font-medium [color:var(--ui-red,_#f04438)] [transition:background-color_140ms_ease,_opacity_140ms_ease] ui-sg-danger--solid"
                  }
                  autoFocus
                  onClick={() => {
                    onSignOutAll?.();
                    setSigningOut(false);
                    showToast("Everyone was signed out");
                  }}
                >
                  Sign out now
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
  disabled,
  onChange,
}: {
  title: string;
  note: string;
  on: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div
      className={
        "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
      }
      data-disabled={disabled || undefined}
    >
      <span className={"ui-sg-label grid min-w-0"}>
        <b>{title}</b>
        <small>{note}</small>
      </span>
      <Switch
        aria-label={title}
        checked={on}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </div>
  );
}

function CopyRow({
  title,
  note,
  value,
  onCopy,
}: {
  title: string;
  note: string;
  value: string;
  onCopy: (value: string) => void;
}) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(t);
  }, [done]);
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
      <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
        <TextField
          className={"ui-sg-field flex-none w-[260px] ui-ss-readonly w-[220px]"}
          value={value}
          readOnly
          aria-label={title}
          onFocus={(e) => e.target.select()}
        />
        <Button
          size="sm"
          variant="secondary"
          icon={<Icon icon={done ? Tick02Icon : Copy01Icon} size={15} />}
          onClick={() => {
            onCopy(value);
            setDone(true);
          }}
        >
          {done ? "Copied" : "Copy"}
        </Button>
      </span>
    </div>
  );
}

function AddRow({
  label,
  placeholder,
  value,
  onChange,
  onSubmit,
  onCancel,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
}) {
  return (
    <form
      className={
        "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px] ui-ss-add ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
      }
      onSubmit={onSubmit}
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
    >
      <TextField
        className={"ui-sg-field flex-none w-[260px]"}
        value={value}
        placeholder={placeholder}
        aria-label={label}
        spellCheck={false}
        autoFocus
        onChange={(e) => onChange(e.target.value)}
      />
      <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
        <Button size="sm" variant="secondary" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" type="submit" disabled={!value.trim()}>
          Add
        </Button>
      </span>
    </form>
  );
}
