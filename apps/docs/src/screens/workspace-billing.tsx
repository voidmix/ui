"use client";

import { money } from "./internal/format";
import "./workspace-billing.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import { useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import CreditCardIcon from "@hugeicons/core-free-icons/CreditCardIcon";
import Download04Icon from "@hugeicons/core-free-icons/Download04Icon";
import FlowIcon from "@hugeicons/core-free-icons/FlowIcon";
import InformationCircleIcon from "@hugeicons/core-free-icons/InformationCircleIcon";
import Invoice01Icon from "@hugeicons/core-free-icons/Invoice01Icon";
import PencilEdit02Icon from "@hugeicons/core-free-icons/PencilEdit02Icon";
import PlusSignIcon from "@hugeicons/core-free-icons/PlusSignIcon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import MinusSignIcon from "@hugeicons/core-free-icons/MinusSignIcon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import ViewIcon from "@hugeicons/core-free-icons/ViewIcon";
import Database01Icon from "@hugeicons/core-free-icons/Database01Icon";
import AiBrain01Icon from "@hugeicons/core-free-icons/AiBrain01Icon";
import { Button } from "@voidmix/ui/components/button";
import { TextField } from "@voidmix/ui/components/text-field";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";
import {
  WorkspaceShellScreen,
  Dropdown,
  EmptyState,
  Icon,
  Loading,
  Popover,
  Skeleton,
  useToast,
  type WorkspaceShellScreenProps,
} from "./workspace-shell";
import { SkeletonLine, settingsGroups, useFocusBack } from "./internal/settings-shared";

type Cycle = "monthly" | "yearly";
export type Plan = {
  id: string;
  name: string;
  blurb: string;
  price: number;
  features: { text: string; strong?: string; limited?: boolean }[];
  lead?: string;
};

const current = { id: "pro", name: "Pro", price: 49, seats: 6, renews: "Dec 6, 2026" };
const plans: Plan[] = [
  {
    id: "team",
    name: "Team",
    blurb: "Chat and agents for your whole team",
    price: 69,
    features: [
      { text: "Chat with the leading models in one place" },
      { text: "Your own agents, skills and integrations" },
      { strong: "Workflows", text: "2,500 runs per month" },
      { text: "SSO, SCIM and SAML" },
      { strong: "Meetings", text: "10 recordings per member a month", limited: true },
      { strong: "Apps", text: "share each app with up to 5 people", limited: true },
    ],
  },
  {
    id: "business",
    name: "Business",
    blurb: "Unlimited meetings and app sharing, for the whole company",
    price: 89,
    lead: "Everything in Team, plus:",
    features: [
      { strong: "Unlimited meetings", text: "record, transcribe and sum up every one" },
      { strong: "Unlimited app sharing", text: "with anyone, any group or the whole workspace" },
      { strong: "4× the workflow runs", text: "10,000 per month" },
      { strong: "Governance", text: "for compliance and access control" },
    ],
  },
];
const compare: { label: string; values: [string, string, string] }[] = [
  { label: "Members", values: ["Up to 10", "Unlimited", "Unlimited"] },
  { label: "Credits a month", values: ["50,000", "150,000", "400,000"] },
  { label: "Storage", values: ["100 GB", "1 TB", "5 TB"] },
  { label: "Workflow runs", values: ["1,000", "2,500", "10,000"] },
  { label: "Meeting recordings", values: ["3 per member", "10 per member", "Unlimited"] },
  { label: "SSO & SCIM", values: ["—", "✓", "✓"] },
  { label: "Audit log", values: ["—", "30 days", "1 year"] },
];
const tiers = [
  { id: "10k", label: "10k workflow runs / month", runs: 10_000, price: 189 },
  { id: "40k", label: "40k workflow runs / month", runs: 40_000, price: 539 },
  { id: "100k", label: "100k workflow runs / month", runs: 100_000, price: 1190 },
];
const usage = [
  {
    id: "seats",
    label: "Seats",
    icon: UserMultiple02Icon,
    used: 6,
    limit: 10,
    unit: "",
    add: true,
  },
  {
    id: "credits",
    label: "Credits",
    icon: SparklesIcon,
    used: 34_000,
    limit: 50_000,
    unit: "",
    info: "Model use draws on credits; they reset with every bill",
  },
  { id: "storage", label: "Storage", icon: Database01Icon, used: 42.6, limit: 100, unit: " GB" },
  { id: "runs", label: "Agent runs", icon: AiBrain01Icon, used: 2_310, limit: 2_500, unit: "" },
];
const invoices = [
  { id: "INV-2026-0011", total: 294, date: "Nov 6, 2026" },
  { id: "INV-2026-0010", total: 294, date: "Oct 6, 2026" },
  { id: "INV-2026-0009", total: 245, date: "Sep 6, 2026" },
  { id: "INV-2026-0008", total: 245, date: "Aug 6, 2026" },
];

const num = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const perCycle = (price: number, cycle: Cycle) =>
  cycle === "yearly" ? Math.round(price * 0.8) : price;

type Address = { email: string; company: string; address: string; vat: string };

export type WorkspaceBillingScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "user" | "className"
> & {
  loading?: boolean;

  empty?: boolean;
};

const skelUsage = [48, 80, 76, 72];

const skelFacts = [[112], [64], [220, 128], [80]];

const skelInvoices = [
  [64, 40, 72],
  [96, 40, 72],
  [96, 40, 72],
  [96, 40, 68],
  [96, 40, 72],
];

function Area({
  loading,
  label,
  className,
  children,
}: {
  loading?: boolean;
  label: string;
  className: string;
  children: ReactNode;
}) {
  return loading ? (
    <Loading label={`Loading ${label.toLowerCase()}`} className={className}>
      {children}
    </Loading>
  ) : (
    <section className={className} aria-label={label}>
      {children}
    </section>
  );
}

export function WorkspaceBillingScreen({ loading, empty, ...props }: WorkspaceBillingScreenProps) {
  const [toast, showToast] = useToast();
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const [billOpen, setBillOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [tier, setTier] = useState(tiers[1]);
  const [cancelOpen, setCancelOpen] = useState(false);

  const [address, setAddress] = useState<Address>({
    email: "billing@acme.com",
    company: "Acme Inc.",
    address: "Mariahilfer Straße 1, 1060 Vienna, Austria",
    vat: "",
  });
  const [editing, setEditing] = useState<Address | null>(null);

  const focusBack = useFocusBack(!!editing && "address");
  const cancelBtn = useRef<HTMLButtonElement>(null);
  const closeCancel = () => {
    const inside = cancelBtn.current?.parentElement?.contains(getActiveElement());
    setCancelOpen(false);
    if (inside) setTimeout(() => cancelBtn.current?.focus());
  };
  const saveAddress = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setAddress(editing);
    setEditing(null);
    showToast("Billing address saved");
  };

  const bill = current.price * current.seats;
  const scrollTo = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <WorkspaceShellScreen
      active="Billing"
      nav={[]}
      groups={settingsGroups}
      back={{ title: "Settings" }}
      {...props}
    >
      <div className={"ui-as-page [padding:46px_32px_56px] ui-sb2 max-w-[880px] my-0 mx-auto"}>
        <header className={"ui-sb2-top flex items-start justify-between gap-4"}>
          <div>
            <h1 className={"ui-as-page-title m-0 text-[22px] leading-7 font-semibold"}>Billing</h1>
            <p className={"ui-as-page-sub text-[13.5px] leading-5"}>
              See your plan, what you pay and what you've used.
            </p>
          </div>
          <a
            className={
              "ui-sb2-docs inline-flex flex-none items-center gap-1 min-h-7 mt-0.5 text-[13px]"
            }
            href="#billing-docs"
          >
            Open docs
            <Icon icon={ArrowUpRight01Icon} size={14} />
          </a>
        </header>

        <Area
          loading={loading}
          className={
            "ui-sb2-overview grid [grid-template-columns:minmax(0,_1.25fr)_minmax(0,_1fr)] mt-7 p-[3px] [border-radius:calc(var(--ui-radius-lg,_10px)_+_4px)] [background:var(--frame)] [box-shadow:inset_0_0_0_0.5px_var(--ui-shell-line)]"
          }
          label="Current plan"
        >
          <div className={"ui-sb2-overview__main items-start"}>
            <div className={"ui-sb2-plan flex items-center gap-3"}>
              <span className="ui-sb2-plan__mark" aria-hidden="true">
                <Icon icon={SparklesIcon} size={18} />
              </span>
              {loading ? (
                <span data-skel="">
                  <b>
                    <SkeletonLine width={84} bar={11} />
                  </b>
                  <small>
                    <SkeletonLine inline width={232} />
                  </small>
                </span>
              ) : (
                <span>
                  <b>{current.name} plan</b>
                  <small>
                    {money(current.price)} per member / month, billed{" "}
                    {cycle === "yearly" ? "yearly" : "monthly"}
                  </small>
                </span>
              )}
            </div>
            <Button size="sm" onClick={() => scrollTo("ui-sb2-plans")}>
              Explore plans
            </Button>
          </div>
          <div className={"ui-sb2-overview__bill gap-0.5"}>
            <span className={"ui-sb2-bill__head flex items-center gap-1.5"}>
              <b>Upcoming bill</b>
              <span
                title="Seats and add-ons for the next period, before tax"
                role="img"
                aria-label="Seats and add-ons for the next period, before tax"
              >
                <Icon icon={InformationCircleIcon} size={14} />
              </span>
            </span>
            <small>{loading ? <SkeletonLine width={128} /> : `Renews on ${current.renews}`}</small>
            <span className={"ui-sb2-bill__row flex items-center justify-between mt-auto pt-5"}>
              <button
                type="button"
                className={
                  "ui-sb2-link inline-flex items-center gap-1 min-h-7 text-[13px] [color:var(--ui-shell-text)]"
                }
                aria-expanded={billOpen && !loading}
                disabled={loading}
                onClick={() => setBillOpen((o) => !o)}
              >
                {billOpen && !loading ? "Hide details" : "Show details"}
                <Icon icon={ArrowDown01Icon} size={13} />
              </button>
              <b className={"ui-sb2-bill__total text-[22px] leading-7 font-medium tabular-nums"}>
                {loading ? <SkeletonLine width={72} bar={14} /> : money(bill)}
              </b>
            </span>
            {billOpen && !loading && (
              <dl className={"ui-sb2-bill__lines grid gap-1.5 pt-3 text-[12.5px]"}>
                <div>
                  <dt>
                    {current.name} · {current.seats} seats × {money(current.price)}
                  </dt>
                  <dd>{money(bill)}</dd>
                </div>
                <div>
                  <dt>Workflows · Starter</dt>
                  <dd>Included</dd>
                </div>
                <div>
                  <dt>Tax</dt>
                  <dd>Added at checkout</dd>
                </div>
              </dl>
            )}
          </div>
          <div className={"ui-sb2-usage grid grid-cols-4 gap-5"}>
            {usage.map((u, ui) => {
              const share = Math.min(1, u.used / u.limit);
              return (
                <div key={u.id} className={"ui-sb2-usage__item grid gap-2 min-w-0"}>
                  <span className={"ui-sb2-usage__head flex items-center gap-1.5 h-6"}>
                    <Icon icon={u.icon} size={15} />
                    <b>{u.label}</b>
                    {u.info && (
                      <span title={u.info} role="img" aria-label={u.info}>
                        <Icon icon={InformationCircleIcon} size={13} />
                      </span>
                    )}
                    {u.add && (
                      <button
                        type="button"
                        className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
                        aria-label="Add seats"
                        onClick={() => props.onNavigate?.("Members")}
                      >
                        <Icon icon={PlusSignIcon} size={14} />
                      </button>
                    )}
                  </span>
                  {loading ? (
                    <>
                      <span
                        className={"ui-sb2-usage__value text-[12.5px] tabular-nums"}
                        data-skel=""
                      >
                        <SkeletonLine width={skelUsage[ui]} bar={8} />
                      </span>
                      <span
                        className={"ui-sb2-usage__bar block h-1 rounded-[2px] overflow-hidden"}
                      />
                    </>
                  ) : (
                    <>
                      <span className={"ui-sb2-usage__value text-[12.5px] tabular-nums"}>
                        <b>
                          {num.format(u.used)}
                          {u.unit}
                        </b>{" "}
                        / {num.format(u.limit)}
                        {u.unit}
                      </span>
                      <span
                        className={"ui-sb2-usage__bar block h-1 rounded-[2px] overflow-hidden"}
                        data-high={share >= 0.9 || undefined}
                        role="img"
                        aria-label={`${Math.round(share * 100)}% used`}
                      >
                        <i style={{ width: `${share * 100}%` }} />
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </Area>

        <div className={"ui-sb2-head mt-11 ui-sb2-head--row"} id="ui-sb2-plans">
          <span>
            <h2>Plans & add-ons</h2>
            <p>Change your plan any time – we prorate the difference.</p>
          </span>
          <SegmentedControl<Cycle>
            size="sm"
            aria-label="Billing period"
            value={cycle}
            onChange={setCycle}
            options={[
              { value: "monthly", label: "Monthly" },
              { value: "yearly", label: "Yearly", badge: "−20%" },
            ]}
          />
        </div>

        <section className={"ui-sb2-tray flex flex-col gap-3 mt-3.5 p-4"} aria-label="Plans">
          <div className={"ui-sb2-tray__head flex items-center gap-3 [padding:2px_2px_4px]"}>
            <span
              className={"ui-sb2-tray__mark w-[34px] h-[34px] rounded-[9px]"}
              aria-hidden="true"
            >
              <Icon icon={SparklesIcon} size={16} />
            </span>
            <span>
              <small>Plan</small>
              <b>Chat, agents, meetings & apps</b>
            </span>
            <span className={"ui-sb2-tray__end flex items-center gap-3 ml-auto text-[13px]"}>
              {!loading && (
                <span className={"ui-sb2-muted [color:var(--ui-shell-muted)]"}>
                  {current.seats} members
                </span>
              )}
              <Button size="sm" variant="secondary" onClick={() => props.onNavigate?.("Members")}>
                Manage members
              </Button>
            </span>
          </div>

          {loading ? (
            <Loading
              label="Loading current plan"
              className={"ui-sb2-current flex items-center gap-2.5"}
            >
              <b>
                <SkeletonLine width={32} bar={11} />
              </b>
              <span
                className={
                  "ui-sb2-tag inline-flex flex-none items-center h-5 text-[11.5px] font-medium"
                }
              >
                Current plan
              </span>
              <span className={"ui-sb2-current__price ml-auto text-[13px]"}>
                <SkeletonLine inline width={164} />
              </span>
            </Loading>
          ) : (
            <div className={"ui-sb2-current flex items-center gap-2.5"}>
              <b>{current.name}</b>
              <span
                className={
                  "ui-sb2-tag inline-flex flex-none items-center h-5 text-[11.5px] font-medium"
                }
              >
                Current plan
              </span>
              <span className={"ui-sb2-current__price ml-auto text-[13px]"}>
                <b>{money(perCycle(current.price, cycle))}</b> per member / month
              </span>
            </div>
          )}

          <div className={"ui-sb2-cards grid grid-cols-2 gap-3"}>
            {plans.map((p, i) => (
              <article
                key={p.id}
                className={"ui-sb2-card relative flex flex-col overflow-hidden"}
                data-pick={i === plans.length - 1 || undefined}
              >
                <h3>{p.name}</h3>
                <p className={"ui-sb2-card__blurb text-[13px] leading-[19px]"}>{p.blurb}</p>
                <b
                  className={
                    "ui-sb2-card__price mt-4 text-[26px] leading-8 font-medium [letter-spacing:-0.02em] tabular-nums [color:var(--strong)] [animation:ui-as-rise_320ms_var(--ui-shell-ease)_both]"
                  }
                  key={cycle}
                >
                  {money(perCycle(p.price, cycle))}
                </b>
                <small className={"ui-sb2-muted [color:var(--ui-shell-muted)]"}>
                  per member / month{cycle === "yearly" && ", billed yearly"} · models included
                </small>
                {p.lead && <span className={"ui-sb2-card__lead mt-4 text-[13px]"}>{p.lead}</span>}
                <ul>
                  {p.features.map((f, j) => (
                    <li key={j} data-limited={f.limited || undefined}>
                      <Check limited={f.limited} />
                      <span>
                        {f.strong && <b>{f.strong}: </b>}
                        {f.text}
                      </span>
                    </li>
                  ))}
                </ul>
                <Button
                  size="sm"
                  variant={i === plans.length - 1 ? "primary" : "secondary"}
                  onClick={() => showToast(`Upgrading to ${p.name} – opening checkout`)}
                >
                  Upgrade to {p.name}
                </Button>
              </article>
            ))}
          </div>

          <p
            className={
              "ui-sb2-muted [color:var(--ui-shell-muted)] ui-sb2-byok m-0 py-0 px-0.5 text-[13px]"
            }
          >
            Using your own model keys? <a href="#byok">See pricing for your own keys</a>
          </p>

          <div className={"ui-sb2-enterprise flex items-center gap-4"}>
            <span>
              <b>Enterprise</b>
              <small>
                For large rollouts: volume pricing, a dedicated deployment and personal support
              </small>
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => showToast("We'll be in touch within a day")}
            >
              Contact sales
            </Button>
          </div>

          <button
            type="button"
            className={
              "ui-sb2-link inline-flex items-center gap-1 min-h-7 text-[13px] [color:var(--ui-shell-text)] ui-sb2-compare-toggle self-start py-0 px-0.5"
            }
            aria-expanded={compareOpen}
            onClick={() => setCompareOpen((o) => !o)}
          >
            <Icon icon={ArrowDown01Icon} size={13} />
            Compare plans
          </button>
          {compareOpen && (
            <div className={"ui-sb2-compare"} role="table" aria-label="Compare plans">
              <div
                className={
                  "ui-sb2-compare__row grid [grid-template-columns:minmax(0,_1.4fr)_repeat(3,_minmax(0,_1fr))] items-center gap-3 min-h-10 [padding:0_18px] text-[13px] tabular-nums [color:var(--ui-shell-text)] ui-sb2-compare__row--head"
                }
                role="row"
              >
                <span role="columnheader" />
                <span role="columnheader">{current.name}</span>
                {plans.map((p) => (
                  <span key={p.id} role="columnheader">
                    {p.name}
                  </span>
                ))}
              </div>
              {compare.map((c) => (
                <div
                  key={c.label}
                  className={
                    "ui-sb2-compare__row grid [grid-template-columns:minmax(0,_1.4fr)_repeat(3,_minmax(0,_1fr))] items-center gap-3 min-h-10 [padding:0_18px] text-[13px] tabular-nums [color:var(--ui-shell-text)]"
                  }
                  role="row"
                >
                  <span role="rowheader">{c.label}</span>
                  {c.values.map((v, i) => (
                    <span key={i} role="cell">
                      {v}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          )}

          <div
            className={
              "ui-sb2-tray__head flex items-center gap-3 [padding:2px_2px_4px] ui-sb2-tray__head--addon"
            }
          >
            <span
              className={"ui-sb2-tray__mark w-[34px] h-[34px] rounded-[9px]"}
              aria-hidden="true"
            >
              <Icon icon={FlowIcon} size={16} />
            </span>
            <span>
              <small>Add-on</small>
              <b>Workflows</b>
            </span>
            <span className={"ui-sb2-tray__end flex items-center gap-3 ml-auto text-[13px]"}>
              <Button size="sm" variant="secondary" onClick={() => props.onNavigate?.("Workflows")}>
                Manage workflows
              </Button>
            </span>
          </div>
          <div className={"ui-sb2-cards grid grid-cols-2 gap-3"}>
            <article className={"ui-sb2-card relative flex flex-col overflow-hidden"}>
              <h3>Starter</h3>
              <b
                className={
                  "ui-sb2-card__price mt-4 text-[26px] leading-8 font-medium [letter-spacing:-0.02em] tabular-nums [color:var(--strong)] [animation:ui-as-rise_320ms_var(--ui-shell-ease)_both] ui-sb2-card__price--quiet"
                }
              >
                Included
              </b>
              <ul>
                <li>
                  <Check />
                  <span>2,500 runs / month</span>
                </li>
                <li>
                  <Check />
                  <span>Model use in workflows is billed at API prices</span>
                </li>
              </ul>
              <Button size="sm" variant="secondary" disabled>
                Current plan
              </Button>
            </article>
            <article className={"ui-sb2-card relative flex flex-col overflow-hidden"} data-pick="">
              <h3>Business</h3>
              <b
                className={
                  "ui-sb2-card__price mt-4 text-[26px] leading-8 font-medium [letter-spacing:-0.02em] tabular-nums [color:var(--strong)] [animation:ui-as-rise_320ms_var(--ui-shell-ease)_both]"
                }
              >
                {money(tier.price)}
              </b>
              <small className={"ui-sb2-muted [color:var(--ui-shell-muted)]"}>
                per workspace / month
              </small>
              <Dropdown
                items={tiers.map((t) => ({
                  label: t.label,
                  icon: FlowIcon,
                  checked: t.id === tier.id,
                  onSelect: () => setTier(t),
                }))}
                trigger={({ open, toggle }) => (
                  <button
                    type="button"
                    className={
                      "ui-sb2-select flex items-center justify-between gap-2 w-full h-8 mt-3.5 text-[13px]"
                    }
                    aria-label="Workflow runs"
                    aria-expanded={open}
                    onClick={toggle}
                  >
                    <span className="truncate" title={tier.label}>
                      {tier.label}
                    </span>
                    <Icon icon={ArrowDown01Icon} size={14} />
                  </button>
                )}
              />
              <ul>
                <li>
                  <Check />
                  <span>{num.format(tier.runs)} runs / month</span>
                </li>
                <li>
                  <Check />
                  <span>Model use in workflows is billed at API prices</span>
                </li>
              </ul>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => showToast(`Workflows Business – ${tier.label} – opening checkout`)}
              >
                Upgrade
              </Button>
            </article>
          </div>
        </section>

        <div className={"ui-sb2-head mt-11"}>
          <h2>Billing details</h2>
          <p>Where the invoices go and how they're paid.</p>
        </div>
        <div className={"ui-sb2-details grid grid-cols-2 gap-3 mt-3.5"}>
          <Area loading={loading} className={"ui-sb2-box flex flex-col"} label="Billing address">
            <header>
              <span>
                <b>Address</b>
                <small>Shown on every invoice</small>
              </span>
              {!editing && (
                <button
                  ref={focusBack("address")}
                  type="button"
                  className={
                    "ui-as-tool flex items-center justify-center gap-1.5 min-w-8 h-8 rounded-[9px]"
                  }
                  aria-label="Edit address"
                  disabled={loading}
                  onClick={() => setEditing(address)}
                >
                  <Icon icon={PencilEdit02Icon} size={15} />
                </button>
              )}
            </header>
            {loading ? (
              <dl className={"ui-sb2-facts grid gap-2.5 text-[13px]"} data-skel="">
                {["Email", "Company", "Address", "VAT number"].map((label, i) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      {skelFacts[i].map((w, j) => (
                        <SkeletonLine key={j} width={w} />
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : editing ? (
              <form
                className={"ui-sb2-form grid gap-2.5 mt-3.5"}
                onSubmit={saveAddress}
                onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
              >
                {(["email", "company", "address", "vat"] as const).map((k, i) => (
                  <TextField
                    key={k}
                    label={
                      { email: "Email", company: "Company", address: "Address", vat: "VAT number" }[
                        k
                      ]
                    }
                    optional={k === "vat"}
                    value={editing[k]}
                    autoFocus={i === 0}
                    type={k === "email" ? "email" : "text"}
                    autoComplete={
                      {
                        email: "email",
                        company: "organization",
                        address: "street-address",
                        vat: "off",
                      }[k]
                    }
                    onChange={(e) => setEditing({ ...editing, [k]: e.target.value })}
                  />
                ))}
                <span className={"ui-sb2-form__end flex justify-end gap-1.5 mt-1"}>
                  <Button size="sm" variant="ghost" type="button" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                  <Button size="sm" type="submit">
                    Save
                  </Button>
                </span>
              </form>
            ) : (
              <dl className={"ui-sb2-facts grid gap-2.5 text-[13px]"}>
                <div>
                  <dt>Email</dt>
                  <dd>{address.email}</dd>
                </div>
                <div>
                  <dt>Company</dt>
                  <dd>{address.company}</dd>
                </div>
                <div>
                  <dt>Address</dt>
                  <dd>{address.address}</dd>
                </div>
                <div>
                  <dt>VAT number</dt>
                  <dd data-empty={address.vat ? undefined : ""}>{address.vat || "Not provided"}</dd>
                </div>
              </dl>
            )}
          </Area>

          <Area loading={loading} className={"ui-sb2-box flex flex-col"} label="Payment method">
            <header>
              <span>
                <b>Payment</b>
                <small>Charged on every renewal</small>
              </span>
              <button
                type="button"
                className={
                  "ui-as-tool flex items-center justify-center gap-1.5 min-w-8 h-8 rounded-[9px]"
                }
                aria-label="Add payment method"
                disabled={loading}
                onClick={() => showToast("Opening a secure form to add a card")}
              >
                <Icon icon={PlusSignIcon} size={15} />
              </button>
            </header>
            {loading ? (
              <div className={"ui-sb2-card-row flex items-center gap-3 mt-4"} data-skel="">
                <Skeleton width={40} height={26} radius={5} />
                <span>
                  <b>
                    <SkeletonLine width={96} />
                  </b>
                  <small>
                    <SkeletonLine width={88} bar={8} />
                  </small>
                </span>
                <Skeleton width={50} height={20} radius={5} />
              </div>
            ) : (
              <div className={"ui-sb2-card-row flex items-center gap-3 mt-4"}>
                <span
                  className={
                    "ui-sb2-visa grid flex-none place-items-center w-10 h-[26px] rounded-[5px] text-[10px] font-bold italic"
                  }
                  aria-hidden="true"
                >
                  VISA
                </span>
                <span>
                  <b>Visa •••• 4242</b>
                  <small>Expires 08/2028</small>
                </span>
                <span
                  className={
                    "ui-sb2-tag inline-flex flex-none items-center h-5 text-[11.5px] font-medium"
                  }
                >
                  Default
                </span>
              </div>
            )}
            <p
              className={
                "ui-sb2-muted [color:var(--ui-shell-muted)] ui-sb2-box__note flex items-center gap-1.5 [margin:auto_0_0] pt-4 text-[12px]"
              }
            >
              <Icon icon={CreditCardIcon} size={14} />
              Cards are stored by our payment provider – never on our servers.
            </p>
          </Area>
        </div>

        <div className={"ui-sb2-head mt-11"}>
          <h2>History</h2>
          <p>Your past invoices and payments.</p>
        </div>
        {loading ? (
          <Loading label="Loading invoices" className={"ui-sb2-history mt-3.5"}>
            <div
              className={
                "ui-sb2-history__row grid [grid-template-columns:minmax(0,_1.2fr)_minmax(0,_1fr)_minmax(0,_1fr)_120px] items-center gap-3 min-h-12 [padding:0_10px_0_18px] text-[13px] tabular-nums [color:var(--ui-shell-ink)] ui-sb2-history__row--head"
              }
              data-skel=""
            >
              <span>Reference</span>
              <span>Total incl. tax</span>
              <span>Date</span>
              <span />
            </div>
            {skelInvoices.map(([ref, total, date], i) => (
              <div
                key={i}
                className={
                  "ui-sb2-history__row grid [grid-template-columns:minmax(0,_1.2fr)_minmax(0,_1fr)_minmax(0,_1fr)_120px] items-center gap-3 min-h-12 [padding:0_10px_0_18px] text-[13px] tabular-nums [color:var(--ui-shell-ink)]"
                }
                data-skel=""
                data-upcoming={i === 0 ? "" : undefined}
              >
                <span>
                  <Skeleton width={ref} height={10} />
                </span>
                <span>
                  <Skeleton width={total} height={10} />
                </span>
                <span>
                  <Skeleton width={date} height={10} />
                </span>
                <span className={"ui-sb2-history__end flex items-center justify-end gap-1"}>
                  <Skeleton
                    className="ui-sb2-skel-tag"
                    width={i ? 38 : 62}
                    height={20}
                    radius={5}
                  />
                  <span className={"ui-sb2-skel-icon flex-none w-7"} />
                </span>
              </div>
            ))}
          </Loading>
        ) : empty ? (
          <EmptyState
            icon={Invoice01Icon}
            title="No invoices yet"
            text={`Invoices show up here after your first bill on ${current.renews}.`}
            action={
              <Button
                variant="secondary"
                size="sm"
                icon={<Icon icon={ViewIcon} size={15} />}
                onClick={(e) => {
                  setBillOpen(true);
                  e.currentTarget
                    .closest(".ui-sb2")
                    ?.querySelector(".ui-sb2-overview")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                Preview first bill
              </Button>
            }
          />
        ) : (
          <div className={"ui-sb2-history mt-3.5"} role="table" aria-label="Invoices">
            <div
              className={
                "ui-sb2-history__row grid [grid-template-columns:minmax(0,_1.2fr)_minmax(0,_1fr)_minmax(0,_1fr)_120px] items-center gap-3 min-h-12 [padding:0_10px_0_18px] text-[13px] tabular-nums [color:var(--ui-shell-ink)] ui-sb2-history__row--head"
              }
              role="row"
            >
              <span role="columnheader">Reference</span>
              <span role="columnheader">Total incl. tax</span>
              <span role="columnheader">Date</span>
              <span role="columnheader" aria-label="Status" />
            </div>
            <div
              className={
                "ui-sb2-history__row grid [grid-template-columns:minmax(0,_1.2fr)_minmax(0,_1fr)_minmax(0,_1fr)_120px] items-center gap-3 min-h-12 [padding:0_10px_0_18px] text-[13px] tabular-nums [color:var(--ui-shell-ink)]"
              }
              role="row"
              data-upcoming=""
            >
              <span role="cell">Upcoming</span>
              <span role="cell">{money(bill)}</span>
              <span role="cell">{current.renews}</span>
              <span
                role="cell"
                className={"ui-sb2-history__end flex items-center justify-end gap-1"}
              >
                <span
                  className={
                    "ui-sb2-tag inline-flex flex-none items-center h-5 text-[11.5px] font-medium"
                  }
                >
                  Upcoming
                </span>
                <button
                  type="button"
                  className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
                  aria-label="Preview upcoming invoice"
                  onClick={() => setBillOpen(true)}
                >
                  <Icon icon={ViewIcon} size={15} />
                </button>
              </span>
            </div>
            {invoices.map((inv, i) => (
              <div
                key={inv.id}
                className={
                  "ui-sb2-history__row grid [grid-template-columns:minmax(0,_1.2fr)_minmax(0,_1fr)_minmax(0,_1fr)_120px] items-center gap-3 min-h-12 [padding:0_10px_0_18px] text-[13px] tabular-nums [color:var(--ui-shell-ink)] ui-as-rise"
                }
                role="row"
                style={{ "--i": i } as CSSProperties}
              >
                <span role="cell" title={inv.id}>
                  {inv.id}
                </span>
                <span role="cell">{money(inv.total)}</span>
                <span role="cell">{inv.date}</span>
                <span
                  role="cell"
                  className={"ui-sb2-history__end flex items-center justify-end gap-1"}
                >
                  <span
                    className={
                      "ui-sb2-tag inline-flex flex-none items-center h-5 text-[11.5px] font-medium"
                    }
                    data-tone="paid"
                  >
                    Paid
                  </span>
                  <button
                    type="button"
                    className={"ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px]"}
                    aria-label={`Download ${inv.id}`}
                    onClick={() => showToast(`${inv.id}.pdf downloaded`)}
                  >
                    <Icon icon={Download04Icon} size={15} />
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}

        <span className={"ui-as-anchor relative inline-flex ui-sb2-cancel inline-flex mt-8"}>
          <Button
            ref={cancelBtn}
            size="sm"
            variant="secondary"
            icon={<Icon icon={Cancel01Icon} size={14} />}
            aria-expanded={cancelOpen}
            disabled={loading}
            onClick={() => setCancelOpen((o) => !o)}
          >
            Cancel subscription
          </Button>
          <Popover
            open={cancelOpen}
            onClose={closeCancel}
            side="top"
            className={
              "ui-as-menu min-w-[168px] p-1 rounded-[12px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_0_12px_32px_-8px_rgba(0,_0,_0,_0.16)] ui-sb2-confirm grid gap-1.5 w-[300px] p-3.5"
            }
          >
            <b>Cancel your subscription?</b>
            <span>
              You keep {current.name} until {current.renews}, then the workspace moves to Free.
            </span>
            <span className={"ui-sb2-form__end flex justify-end gap-1.5 mt-1"}>
              <Button size="sm" variant="ghost" autoFocus onClick={closeCancel}>
                Keep plan
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  closeCancel();
                  showToast(`Cancelled – ${current.name} stays until ${current.renews}`);
                }}
              >
                Cancel subscription
              </Button>
            </span>
          </Popover>
        </span>
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}

function Check({ limited }: { limited?: boolean }) {
  return (
    <span
      className={"ui-sb2-check grid flex-none place-items-center w-4 h-4 mt-[1.5px] rounded-[50%]"}
      data-limited={limited || undefined}
      aria-hidden="true"
    >
      <Icon icon={limited ? MinusSignIcon : Tick02Icon} size={11} />
    </span>
  );
}
