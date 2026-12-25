"use client";

import "./company-pipeline.css";
import { useMemo, useState, type CSSProperties } from "react";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import Building03Icon from "@hugeicons/core-free-icons/Building03Icon";
import Calendar03Icon from "@hugeicons/core-free-icons/Calendar03Icon";
import Dollar01Icon from "@hugeicons/core-free-icons/Dollar01Icon";
import FileAddIcon from "@hugeicons/core-free-icons/FileAddIcon";
import Folder01Icon from "@hugeicons/core-free-icons/Folder01Icon";
import GridViewIcon from "@hugeicons/core-free-icons/GridViewIcon";
import Home01Icon from "@hugeicons/core-free-icons/Home01Icon";
import KanbanIcon from "@hugeicons/core-free-icons/KanbanIcon";
import Link01Icon from "@hugeicons/core-free-icons/Link01Icon";
import RefreshIcon from "@hugeicons/core-free-icons/RefreshIcon";
import StarIcon from "@hugeicons/core-free-icons/StarIcon";
import Table01Icon from "@hugeicons/core-free-icons/Table01Icon";
import Tag01Icon from "@hugeicons/core-free-icons/Tag01Icon";
import Target02Icon from "@hugeicons/core-free-icons/Target02Icon";
import TextAlignLeftIcon from "@hugeicons/core-free-icons/TextAlignLeftIcon";
import UserIcon from "@hugeicons/core-free-icons/UserIcon";
import UserMultipleIcon from "@hugeicons/core-free-icons/UserMultipleIcon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import {
  DataTable,
  type DataColumn,
  type DataRow,
  type TagTone,
} from "@voidmix/ui/components/data-table";
import {
  WorkspaceShellScreen,
  Dropdown,
  FileCard,
  Icon,
  fileKind,
  useToast,
  type WorkspaceShellScreenProps,
  type FileItem,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";
import { FigmaLogo as FigmaMark } from "../../../../packages/ui/src/internal/integration-logos";

const nav: ShellNavItem[] = [
  { label: "Home", icon: Home01Icon },
  { label: "Companies", icon: Building03Icon, count: 284 },
  { label: "Contacts", icon: UserMultipleIcon },
  { label: "Deals", icon: Dollar01Icon },
  { label: "Reports", icon: Analytics01Icon },
];
const groups: ShellGroup[] = [
  {
    label: "Pipelines",
    items: [
      { label: "New business", icon: Target02Icon },
      { label: "Renewals", icon: RefreshIcon },
      { label: "Partnerships", icon: UserMultipleIcon },
    ],
  },
];

const LOGOS: Record<string, [string, string]> = {
  notion: [
    "#171717",
    "M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z",
  ],
  linear: [
    "#5E6AD2",
    "M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z",
  ],
  figma: [
    "#F24E1E",
    "M15.852 8.981h-4.588V0h4.588c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.491-4.49 4.491zM12.735 7.51h3.117c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-3.117V7.51zm0 1.471H8.148c-2.476 0-4.49-2.014-4.49-4.49S5.672 0 8.148 0h4.588v8.981zm-4.587-7.51c-1.665 0-3.019 1.355-3.019 3.019s1.354 3.02 3.019 3.02h3.117V1.471H8.148zm4.587 15.019H8.148c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h4.588v8.98zM8.148 8.981c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h3.117V8.981H8.148zM8.172 24c-2.489 0-4.515-2.014-4.515-4.49s2.014-4.49 4.49-4.49h4.588v4.441c0 2.503-2.047 4.539-4.563 4.539zm-.024-7.51a3.023 3.023 0 0 0-3.019 3.019c0 1.665 1.365 3.019 3.044 3.019 1.705 0 3.093-1.376 3.093-3.068v-2.97H8.148zm7.704 0h-.098c-2.476 0-4.49-2.014-4.49-4.49s2.014-4.49 4.49-4.49h.098c2.476 0 4.49 2.014 4.49 4.49s-2.014 4.49-4.49 4.49zm-.097-7.509c-1.665 0-3.019 1.355-3.019 3.019s1.355 3.019 3.019 3.019h.098c1.665 0 3.019-1.355 3.019-3.019s-1.355-3.019-3.019-3.019h-.098z",
  ],
  stripe: [
    "#635BFF",
    "M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z",
  ],
  shopify: [
    "#7AB55C",
    "M15.337 23.979l7.216-1.561s-2.604-17.613-2.625-17.73c-.018-.116-.114-.192-.211-.192s-1.929-.136-1.929-.136-1.275-1.274-1.439-1.411c-.045-.037-.075-.057-.121-.074l-.914 21.104h.023zM11.71 11.305s-.81-.424-1.774-.424c-1.447 0-1.504.906-1.504 1.141 0 1.232 3.24 1.715 3.24 4.629 0 2.295-1.44 3.76-3.406 3.76-2.354 0-3.54-1.465-3.54-1.465l.646-2.086s1.245 1.066 2.28 1.066c.675 0 .975-.545.975-.932 0-1.619-2.654-1.694-2.654-4.359-.034-2.237 1.571-4.416 4.827-4.416 1.257 0 1.875.361 1.875.361l-.945 2.715-.02.01zM11.17.83c.136 0 .271.038.405.135-.984.465-2.064 1.639-2.508 3.992-.656.213-1.293.405-1.889.578C7.697 3.75 8.951.84 11.17.84V.83zm1.235 2.949v.135c-.754.232-1.583.484-2.394.736.466-1.777 1.333-2.645 2.085-2.971.193.501.309 1.176.309 2.1zm.539-2.234c.694.074 1.141.867 1.429 1.755-.349.114-.735.231-1.158.366v-.252c0-.752-.096-1.371-.271-1.871v.002zm2.992 1.289c-.02 0-.06.021-.078.021s-.289.075-.714.21c-.423-1.233-1.176-2.37-2.508-2.37h-.115C12.135.209 11.669 0 11.265 0 8.159 0 6.675 3.877 6.21 5.846c-1.194.365-2.063.636-2.16.674-.675.213-.694.232-.772.87-.075.462-1.83 14.063-1.83 14.063L15.009 24l.927-21.166z",
  ],
  airtable: [
    "#18BFFF",
    "M11.992 1.966c-.434 0-.87.086-1.28.257L1.779 5.917c-.503.208-.49.908.012 1.116l8.982 3.558a3.266 3.266 0 0 0 2.454 0l8.982-3.558c.503-.196.503-.908.012-1.116l-8.957-3.694a3.255 3.255 0 0 0-1.272-.257zM23.4 8.056a.589.589 0 0 0-.222.045l-10.012 3.877a.612.612 0 0 0-.38.564v8.896a.6.6 0 0 0 .821.552L23.62 18.1a.583.583 0 0 0 .38-.551V8.653a.6.6 0 0 0-.6-.596zM.676 8.095a.644.644 0 0 0-.48.19C.086 8.396 0 8.53 0 8.69v8.355c0 .442.515.737.908.54l6.27-3.006.307-.147 2.969-1.436c.466-.22.43-.908-.061-1.092L.883 8.138a.57.57 0 0 0-.207-.044z",
  ],
  hubspot: [
    "#FF7A59",
    "M18.164 7.93V5.084a2.198 2.198 0 001.267-1.978v-.067A2.2 2.2 0 0017.238.845h-.067a2.2 2.2 0 00-2.193 2.193v.067a2.196 2.196 0 001.252 1.973l.013.006v2.852a6.22 6.22 0 00-2.969 1.31l.012-.01-7.828-6.095A2.497 2.497 0 104.3 4.656l-.012.006 7.697 5.991a6.176 6.176 0 00-1.038 3.446c0 1.343.425 2.588 1.147 3.607l-.013-.02-2.342 2.343a1.968 1.968 0 00-.58-.095h-.002a2.033 2.033 0 102.033 2.033 1.978 1.978 0 00-.1-.595l.005.014 2.317-2.317a6.247 6.247 0 104.782-11.134l-.036-.005zm-.964 9.378a3.206 3.206 0 113.215-3.207v.002a3.206 3.206 0 01-3.207 3.207z",
  ],
  webflow: [
    "#146EF5",
    "m24 4.515-7.658 14.97H9.149l3.205-6.204h-.144C9.566 16.713 5.621 18.973 0 19.485v-6.118s3.596-.213 5.71-2.435H0V4.515h6.417v5.278l.144-.001 2.622-5.277h4.854v5.244h.144l2.72-5.244H24Z",
  ],
  vercel: ["#171717", "m12 1.608 12 20.784H0Z"],
  clickup: [
    "#7B68EE",
    "M2 18.439l3.69-2.828c1.961 2.56 4.044 3.739 6.363 3.739 2.307 0 4.33-1.166 6.203-3.704L22 18.405C19.298 22.065 15.941 24 12.053 24 8.178 24 4.788 22.078 2 18.439zM12.04 6.15l-6.568 5.66-3.036-3.52L12.055 0l9.543 8.296-3.05 3.509z",
  ],
};

const firstChar = (s: string) => {
  const t = s.trim();
  if (!t) return "";
  const Segmenter = (
    Intl as unknown as {
      Segmenter?: new () => { segment: (s: string) => Iterable<{ segment: string }> };
    }
  ).Segmenter;
  if (Segmenter) for (const part of new Segmenter().segment(t)) return part.segment;
  return Array.from(t)[0];
};

const Logo = ({ id, name }: { id: string; name: string }) => (
  <span className={"ui-as-crm__logo grid place-items-center w-full h-full rounded-[5px]"}>
    {LOGOS[id] ? (
      <svg viewBox="0 0 24 24" fill={LOGOS[id][0]} aria-hidden="true">
        <path d={LOGOS[id][1]} />
      </svg>
    ) : (
      <b aria-hidden="true">{firstChar(name).toUpperCase()}</b>
    )}
  </span>
);

const TabMark = ({ id }: { id: string }) =>
  id === "figma" ? (
    <span
      className={
        "ui-as-crm__tab-logo grid flex-none place-items-center w-[18px] h-[18px] rounded-[5px]"
      }
      style={{ background: "#1e1e1e" }}
    >
      <FigmaMark />
    </span>
  ) : (
    <span
      className={
        "ui-as-crm__tab-logo grid flex-none place-items-center w-[18px] h-[18px] rounded-[5px]"
      }
      style={{ background: id === "notion" ? "#171717" : LOGOS[id][0] }}
    >
      <svg viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true">
        <path d={LOGOS[id][1]} />
      </svg>
    </span>
  );

export type CrmCompany = {
  id: string;
  name: string;
  category: string;
  domain: string;
  owner: string;
  value: number;
  stage: string;
  contact: string;
};
export type CrmDoc = FileItem & { owner: string };

const companies: CrmCompany[] = [
  {
    id: "maple-cycle",
    name: "Maple Cycle",
    category: "Repair shop",
    domain: "maple-cycle.example",
    owner: "Nora Ellis",
    value: 8400,
    stage: "Negotiation",
    contact: "Today",
  },
  {
    id: "bench-room",
    name: "Bench Room",
    category: "Workshop space",
    domain: "bench-room.example",
    owner: "Ivy Chen",
    value: 4200,
    stage: "Proposal",
    contact: "Yesterday",
  },
  {
    id: "parklane-outfitters",
    name: "Parklane Outfitters",
    category: "Retail",
    domain: "parklane-outfitters.example",
    owner: "Mateo Silva",
    value: 16800,
    stage: "Won",
    contact: "Sep 17",
  },
  {
    id: "juniper-coop",
    name: "Juniper Co-op",
    category: "Community partner",
    domain: "juniper-coop.example",
    owner: "Nora Ellis",
    value: 6400,
    stage: "Qualified",
    contact: "Sep 17",
  },
  {
    id: "riverside-cycle",
    name: "Riverside Cycle",
    category: "Repair shop",
    domain: "riverside-cycle.example",
    owner: "Theo Reed",
    value: 3800,
    stage: "New",
    contact: "Sep 16",
  },
  {
    id: "milepost-training",
    name: "Milepost Training",
    category: "Training",
    domain: "milepost-training.example",
    owner: "Ivy Chen",
    value: 12000,
    stage: "Proposal",
    contact: "Sep 15",
  },
  {
    id: "cobble-market",
    name: "Cobble Market",
    category: "Retail",
    domain: "cobble-market.example",
    owner: "Nora Ellis",
    value: 9100,
    stage: "Qualified",
    contact: "Sep 12",
  },
  {
    id: "terrace-makers",
    name: "Terrace Makers",
    category: "Workshop space",
    domain: "terrace-makers.example",
    owner: "Theo Reed",
    value: 7600,
    stage: "New",
    contact: "Sep 12",
  },
  {
    id: "daybreak-repair",
    name: "Daybreak Repair",
    category: "Repair shop",
    domain: "daybreak-repair.example",
    owner: "Mateo Silva",
    value: 2600,
    stage: "Lost",
    contact: "Sep 10",
  },
  {
    id: "spoke-club",
    name: "Spoke Club",
    category: "Community partner",
    domain: "spoke-club.example",
    owner: "Ivy Chen",
    value: 5300,
    stage: "Negotiation",
    contact: "Sep 9",
  },
];

const columns: DataColumn[] = [
  {
    key: "company",
    label: "Company",
    icon: <Icon icon={TextAlignLeftIcon} size={15} />,
    type: "title",
    width: "16%",
  },
  {
    key: "category",
    label: "Category",
    icon: <Icon icon={Tag01Icon} size={15} />,
    type: "tag",
    width: "14%",
  },
  {
    key: "domain",
    label: "Domain",
    icon: <Icon icon={Link01Icon} size={15} />,
    type: "link",
    width: "14%",
  },
  {
    key: "owner",
    label: "Owner",
    icon: <Icon icon={UserIcon} size={15} />,
    type: "text",
    width: "12%",
  },
  {
    key: "value",
    label: "Value",
    icon: <Icon icon={Dollar01Icon} size={15} />,
    type: "number",
    width: "12%",
  },
  {
    key: "stage",
    label: "Stage",
    icon: <Icon icon={KanbanIcon} size={15} />,
    type: "tag",
    width: "12%",
  },
  {
    key: "contact",
    label: "Last contact",
    icon: <Icon icon={Calendar03Icon} size={15} />,
    type: "text",
  },
];

const toRows = (companies: CrmCompany[]): DataRow[] =>
  companies.map((c) => ({
    id: c.id,
    company: c.name,
    logo: <Logo id={c.id} name={c.name} />,
    category: c.category,

    domain: !c.domain ? "" : /^https?:\/\//.test(c.domain) ? c.domain : `https://${c.domain}`,
    owner: c.owner,
    value: Number.isFinite(c.value) ? c.value : "",
    stage: c.stage,
    contact: c.contact,
  }));

const tones: Record<string, TagTone> = {
  Productivity: "gray",
  Planning: "blue",
  Design: "pink",
  Payments: "violet",
  "E-commerce": "amber",
  "Developer Tools": "gray",
  CRM: "blue",
  New: "gray",
  Qualified: "blue",
  Proposal: "violet",
  Negotiation: "amber",
  Won: "green",
  Lost: "pink",
};

const tabs = [
  { label: "Workshop pipeline", logo: "hubspot" },
  { label: "Partner board", logo: "linear" },
  { label: "Intake integration", logo: "figma" },
  { label: "Partner documents", logo: "notion" },
];

const stages = ["New", "Qualified", "Proposal", "Negotiation", "Won"];
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const money = (n: number) => usd.format(n);
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

const docs: CrmDoc[] = [
  { name: "Workshop-hosting-guide", type: "DOC", edited: "Today", owner: "Nora Ellis" },
  { name: "Partner-kit-pricing", type: "PDF", edited: "Yesterday", owner: "Ivy Chen" },
  { name: "Autumn-partner-forecast", type: "XLS", edited: "3 days ago", owner: "Mateo Silva" },
  { name: "First-session-checklist", type: "DOC", edited: "Last week", owner: "Theo Reed" },
];

const snippet = `<script async src="https://example.com/repair-studio/intake.js"></script>
<script>
  window.repairIntake = window.repairIntake || [];
  repairIntake.push(["init", "repair-studio-sandbox"]);
  repairIntake.push(["track", "workshop_interest"]);
</script>`;

export type CompanyPipelineScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "user" | "className"
> & {
  companies?: CrmCompany[];

  docs?: CrmDoc[];
};

export function CompanyPipelineScreen({
  companies: companyList = companies,
  docs: docList = docs,
  ...props
}: CompanyPipelineScreenProps) {
  const sourceRows = useMemo(() => toRows(companyList), [companyList]);
  const [edits, setEdits] = useState<{ source: DataRow[]; rows: DataRow[] } | null>(null);
  const rows = edits?.source === sourceRows ? edits.rows : sourceRows;
  const [tab, setTab] = useState(tabs[0].label);
  const [starred, setStarred] = useState(false);
  const [view, setView] = useState("Partnership lead");
  const [copied, setCopied] = useState(false);
  const [verify, setVerify] = useState<"idle" | "busy" | "ok">("idle");
  const [toast, showToast] = useToast();

  const copy = () => {
    navigator.clipboard?.writeText(snippet).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  const check = () => {
    setVerify("busy");
    window.setTimeout(() => setVerify("ok"), 1400);
  };

  return (
    <WorkspaceShellScreen active="Companies" nav={nav} groups={groups} {...props}>
      <div className={"ui-as-crm flex flex-col h-full min-h-0"}>
        <header className="ui-as-crm__top">
          <span className={"ui-as-crm__path flex items-center gap-2 text-[13.5px]"}>
            <Icon icon={Folder01Icon} size={15} />
            <span>Sales</span>
            <i>/</i>
            <Dropdown
              title="Views"
              items={["Partnership lead", "Shop coordinator", "Venue coordinator"].map((v) => ({
                label: v,
                checked: v === view,
                onSelect: () => setView(v),
              }))}
              trigger={({ open, toggle }) => (
                <button
                  type="button"
                  className={
                    "ui-as-crm__view inline-flex items-center gap-1 h-[26px] ml-[-6px] rounded-[7px] font-medium"
                  }
                  aria-expanded={open}
                  onClick={toggle}
                >
                  {view}
                  <Icon icon={ArrowDown01Icon} size={13} />
                </button>
              )}
            />
          </span>
          <button
            type="button"
            className={
              "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-as-crm__star w-[26px] h-[26px]"
            }
            aria-label={starred ? "Remove from favorites" : "Add to favorites"}
            aria-pressed={starred}
            onClick={() => {
              setStarred((s) => !s);
              showToast(starred ? "Removed from favorites" : "Added to favorites");
            }}
          >
            <Icon icon={StarIcon} size={15} />
          </button>
        </header>

        <nav
          className={"ui-as-crm__tabs flex flex-none items-center gap-1"}
          aria-label="Open views"
        >
          <button
            type="button"
            className={
              "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
            }
            aria-label="New view"
          >
            <Icon icon={FileAddIcon} size={16} />
          </button>
          <button
            type="button"
            className={
              "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
            }
            aria-label="All views"
          >
            <Icon icon={GridViewIcon} size={16} />
          </button>
          <span className={"ui-as-crm__sep w-px h-[18px]"} />
          {tabs.map((t) => (
            <button
              key={t.label}
              type="button"
              className={
                "ui-as-crm__tab inline-flex items-center gap-2 h-8 rounded-[9px] text-[13.5px]"
              }
              aria-current={tab === t.label ? "page" : undefined}
              onClick={(e) => {
                setTab(t.label);

                const el = e.currentTarget;
                const bar = el.parentElement;
                if (!bar || bar.scrollWidth <= bar.clientWidth) return;
                const left = Math.min(
                  el.offsetLeft - 14,
                  Math.max(bar.scrollLeft, el.offsetLeft + el.offsetWidth + 14 - bar.clientWidth),
                );
                bar.scrollTo({ left, behavior: "smooth" });
              }}
            >
              <TabMark id={t.logo} />
              {t.label}
            </button>
          ))}
        </nav>

        <div className={"ui-as-crm__table flex-1 min-h-0 overflow-auto rounded-[14px]"} key={tab}>
          {tab === "Workshop pipeline" && (
            <DataTable
              title="Workshop pipeline"
              icon={<Icon icon={Table01Icon} size={16} />}
              columns={columns}
              rows={rows}
              onRowsChange={(next) => setEdits({ source: sourceRows, rows: next })}
              tagTones={tones}
            />
          )}

          {tab === "Partner board" && (
            <div className={"ui-as-board grid gap-3 p-4"}>
              {stages.map((stage, si) => {
                const deals = rows.filter((c) => c.stage === stage);
                return (
                  <section
                    key={stage}
                    className={
                      "ui-as-board__col flex flex-col gap-2 min-w-0 p-2.5 rounded-[12px] [background:var(--ui-shell-chip)] ui-as-rise"
                    }
                    style={{ "--i": si } as CSSProperties}
                  >
                    <header>
                      <span
                        className={"ui-as-board__dot w-[7px] h-[7px] rounded-[50%]"}
                        data-tone={tones[stage]}
                      />
                      {stage}
                      <span className={"ui-as-board__count font-normal"}>{deals.length}</span>
                      <span
                        className={
                          "ui-as-board__sum flex-none ml-auto text-[12px] font-normal tabular-nums"
                        }
                      >
                        {money(deals.reduce((n, d) => n + (finite(d.value) ? d.value : 0), 0))}
                      </span>
                    </header>
                    {deals.length === 0 && (
                      <p className={"ui-as-board__empty m-0 text-[12.5px]"}>No deals</p>
                    )}
                    {deals.map((d) => {
                      const meta = [d.owner, d.contact]
                        .map((t) => String(t ?? "").trim())
                        .filter(Boolean)
                        .join(" · ");
                      return (
                        <article
                          key={d.id}
                          className={"ui-as-board__card grid gap-1 rounded-[10px]"}
                        >
                          <span
                            className={
                              "ui-as-board__name flex items-center gap-2 min-w-0 text-[13.5px] font-medium"
                            }
                          >
                            <span className={"ui-as-board__logo block flex-none w-5 h-5"}>
                              <Logo id={d.id} name={String(d.company ?? "")} />
                            </span>
                            <span title={String(d.company ?? "")}>{d.company}</span>
                          </span>
                          {finite(d.value) && <b>{money(d.value)}</b>}
                          {meta && (
                            <span className={"ui-as-board__meta text-[12px]"} title={meta}>
                              {meta}
                            </span>
                          )}
                        </article>
                      );
                    })}
                  </section>
                );
              })}
            </div>
          )}

          {tab === "Intake integration" && (
            <div className={"ui-as-pixel"}>
              <h2 className="ui-as-rise">Preview the intake event</h2>
              <p className="ui-as-rise" style={{ "--i": 1 } as CSSProperties}>
                This sample shows how a workshop interest event can appear in the pipeline.
              </p>
              <div
                className={
                  "ui-as-pixel__code relative mt-[18px] rounded-[12px] [background:var(--ui-shell-subtle)] [box-shadow:inset_0_0_0_1px_var(--ui-shell-line)] ui-as-rise"
                }
                style={{ "--i": 2 } as CSSProperties}
              >
                <button
                  type="button"
                  className={
                    "ui-as-tool flex items-center justify-center gap-1.5 min-w-8 h-8 rounded-[9px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_var(--ui-shell-shadow)] [color:var(--ui-shell-text)] [transition:box-shadow_140ms_ease,_color_140ms_ease] ui-as-tool--label"
                  }
                  onClick={copy}
                >
                  <Icon icon={copied ? Tick02Icon : Copy01Icon} size={14} />
                  {copied ? "Copied" : "Copy"}
                </button>
                <pre>{snippet}</pre>
              </div>
              <div
                className={
                  "ui-as-pixel__status flex items-center gap-3 mt-3.5 py-3 px-3.5 rounded-[12px] [box-shadow:inset_0_0_0_1px_var(--ui-shell-line)] text-[13px] [color:var(--ui-shell-muted)] ui-as-rise"
                }
                style={{ "--i": 3 } as CSSProperties}
                data-state={verify}
              >
                <span className={"ui-as-pixel__light w-[9px] h-[9px] rounded-[50%]"} />
                <span>
                  <b>
                    {verify === "ok"
                      ? "Sample event received"
                      : verify === "busy"
                        ? "Checking…"
                        : "Waiting for the first event"}
                  </b>
                  {verify === "ok"
                    ? "Last event: workshop_interest, just now"
                    : "Run the simulated connection check."}
                </span>
                <button
                  type="button"
                  className={
                    "ui-as-tool flex items-center justify-center gap-1.5 min-w-8 h-8 rounded-[9px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_var(--ui-shell-shadow)] [color:var(--ui-shell-text)] [transition:box-shadow_140ms_ease,_color_140ms_ease] ui-as-tool--label"
                  }
                  onClick={check}
                  disabled={verify === "busy"}
                >
                  {verify === "ok" ? "Check again" : "Check connection"}
                </button>
              </div>
            </div>
          )}

          {tab === "Partner documents" && (
            <div className={"ui-as-crm-docs flex flex-wrap gap-3 p-[18px] ui-as-file-grid"}>
              {docList.length === 0 && (
                <p className={"ui-as-crm-docs__empty m-0 text-[13px]"}>No documents yet</p>
              )}
              {docList.map((d, i) => (
                <div
                  key={d.name}
                  className="ui-as-rise"
                  style={{ "--i": i } as CSSProperties}
                  title={d.name}
                >
                  <FileCard
                    file={d}
                    meta={[fileKind[d.type], d.owner, d.edited]
                      .filter((t) => t?.trim())
                      .join(" · ")}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}
