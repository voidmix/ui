"use client";

import "./file-library.css";
import { useState, type CSSProperties } from "react";
import { PlusSignIcon, SquareLock02Icon, StaticIcon, UserMultiple02Icon } from "@voidmix/ui/icons";
import type { FilterGroup, FilterValue } from "@voidmix/ui/components/filter-menu";
import { Button } from "@voidmix/ui/components/button";
import { TranslucentFolder } from "@voidmix/ui/illustrations/translucent-folder";
import {
  WorkspaceShellScreen,
  EmptyState,
  FileCard,
  FilterButton,
  SearchField,
  SectionHead,
  SortButton,
  Tabs,
  ViewToggle,
  fileKind,
  type WorkspaceShellScreenProps,
  type SortDir,
  type ViewMode,
  type FileItem,
} from "./workspace-shell";

export type Folder = { name: string; access: "Shared" | "Private"; files: FileItem[] };

const folders: Folder[] = [
  {
    name: "Q3 Campaign",
    access: "Shared",
    files: [
      { name: "Campaign-Brief", type: "DOC", edited: "2 hours ago" },
      { name: "Launch-Plan", type: "PDF", edited: "Yesterday" },
      { name: "Media-Budget", type: "XLS", edited: "Yesterday" },
      { name: "Ad-Copy", type: "DOC", edited: "3 days ago" },
      { name: "Results-Q2", type: "XLS", edited: "Last week" },
    ],
  },
  {
    name: "Brand assets",
    access: "Shared",
    files: [
      { name: "Brand-Guidelines", type: "PDF", edited: "4 days ago" },
      { name: "Tone-of-Voice", type: "DOC", edited: "Last week" },
      { name: "Logo-Usage", type: "PDF", edited: "2 weeks ago" },
    ],
  },
  {
    name: "Hiring",
    access: "Private",
    files: [
      { name: "Job-Description", type: "DOC", edited: "Today" },
      { name: "Candidates", type: "XLS", edited: "Yesterday" },
      { name: "Interview-Guide", type: "PDF", edited: "5 days ago" },
      { name: "Offer-Template", type: "DOC", edited: "Last month" },
    ],
  },
  {
    name: "Research",
    access: "Private",
    files: [
      { name: "Market-Study", type: "PDF", edited: "3 days ago" },
      { name: "Survey-Results", type: "XLS", edited: "Last week" },
    ],
  },
];

export type Template = FileItem & { owner?: string; shared?: boolean };

const templates: Template[] = [
  { name: "Design-Book", type: "DOC", owner: "Alex Morgan" },
  { name: "Brand-Guidelines", type: "PDF", owner: "Jonas Weber", shared: true },
  { name: "Campaign-Budget", type: "XLS", owner: "Jonas Weber", shared: true },
  { name: "Weekly-Report", type: "XLS", owner: "Alex Morgan" },
];

const typeFilter: FilterGroup[] = [
  {
    id: "type",
    label: "Type",
    options: [
      { id: "DOC", label: "Document" },
      { id: "PDF", label: "PDF" },
      { id: "XLS", label: "Spreadsheet" },
    ],
  },
];

const byName = (dir: SortDir) => (a: { name: string }, b: { name: string }) =>
  (dir === "asc" ? 1 : -1) * a.name.localeCompare(b.name);
const count = new Intl.NumberFormat();
const matches = (name: string, query: string) =>
  name.toLowerCase().includes(query.trim().toLowerCase());

export type FileLibraryScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "user" | "className"
> & {
  folders?: Folder[];

  templates?: Template[];
};

export function FileLibraryScreen({
  folders: folderData = folders,
  templates: templateData = templates,
  ...props
}: FileLibraryScreenProps) {
  const me = props.user?.name ?? "Alex Morgan";

  const [folderList, setFolderList] = useState(folderData);
  const [folderTab, setFolderTab] = useState("All");
  const [folderSort, setFolderSort] = useState<SortDir>("asc");
  const [view, setView] = useState<ViewMode>("grid");
  const [folderQuery, setFolderQuery] = useState("");
  const shownFolders = folderList
    .filter((f) => folderTab === "All" || f.access === folderTab)
    .filter((f) => matches(f.name, folderQuery))
    .sort(byName(folderSort));
  const createFolder = () => {
    const taken = new Set(folderList.map((f) => f.name));
    let name = "Untitled folder";
    for (let n = 2; taken.has(name); n++) name = `Untitled folder ${n}`;
    setFolderList((list) => [...list, { name, access: "Private", files: [] }]);
    setFolderTab("All");
    setFolderQuery("");
  };

  const [templateList, setTemplateList] = useState(templateData);
  const [templateTab, setTemplateTab] = useState("All");
  const [types, setTypes] = useState<FilterValue>({});
  const [templateSort, setTemplateSort] = useState<SortDir>("asc");
  const [templateQuery, setTemplateQuery] = useState("");
  const picked = types.type ?? [];
  const shownTemplates = templateList
    .filter(
      (t) => templateTab === "All" || (templateTab === "Mine" ? t.owner === me : t.owner !== me),
    )
    .filter((t) => !picked.length || picked.includes(t.type))
    .filter((t) => matches(t.name, templateQuery))
    .sort(byName(templateSort));
  const addTemplate = () => {
    const taken = new Set(templateList.map((t) => t.name));
    let name = "Untitled";
    for (let n = 2; taken.has(name); n++) name = `Untitled-${n}`;
    setTemplateList((list) => [...list, { name, type: "DOC", owner: me }]);
    setTemplateTab("All");
    setTypes({});
    setTemplateQuery("");
  };

  return (
    <WorkspaceShellScreen active="Folders" {...props}>
      <div className={"ui-as-page"}>
        <h1 className={"ui-as-page-title m-0 text-[22px] leading-7 font-semibold"}>Files</h1>
        <p className={"ui-as-page-sub text-[13.5px] leading-5"}>
          See files you recently used in chats and manage files saved in folders.{" "}
          <a href="#learn-more">Learn more</a>
        </p>

        <SectionHead
          title="Folders"
          left={
            <Tabs items={["All", "Shared", "Private"]} value={folderTab} onChange={setFolderTab} />
          }
          right={
            <>
              <SortButton value={folderSort} onChange={setFolderSort} />
              <ViewToggle value={view} onChange={setView} />
              <SearchField
                placeholder="Search folders..."
                width={172}
                value={folderQuery}
                onChange={setFolderQuery}
              />
              <Button
                size="sm"
                icon={<StaticIcon icon={PlusSignIcon} size={15} strokeWidth={1.9} aria-hidden />}
                onClick={createFolder}
              >
                Create folder
              </Button>
            </>
          }
        />
        {shownFolders.length ? (
          <div
            className={"ui-as-folders grid grid-cols-4 gap-[11px] mt-4"}
            data-view={view}
            key={`${folderTab}|${folderSort}|${view}|${folderQuery}`}
          >
            {shownFolders.map((f, i) => (
              <button
                key={`${f.name}-${i}`}
                type="button"
                className={
                  "ui-as-folder-card flex items-center gap-3 h-[59px] [padding:0_14px_0_12px] rounded-[12px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_var(--ui-shell-shadow)] [text-decoration:none] [transition:box-shadow_160ms_ease] ui-as-rise"
                }
                style={{ "--i": i } as CSSProperties}
                onClick={() => props.onNavigate?.(f.name)}
              >
                <span className="ui-as-folder-card__icon">
                  <TranslucentFolder label="" />
                </span>
                <span className={"ui-as-folder-card__text grid gap-0.5 min-w-0"}>
                  <b title={f.name}>{f.name}</b>
                  <span
                    className={
                      "ui-as-meta inline-flex items-center gap-1 text-[12.5px] leading-[17px]"
                    }
                  >
                    <StaticIcon
                      icon={f.access === "Shared" ? UserMultiple02Icon : SquareLock02Icon}
                      size={12}
                      strokeWidth={1.9}
                      aria-hidden
                    />
                    {f.access} · {count.format(f.files.length)}{" "}
                    {f.files.length === 1 ? "file" : "files"}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className={"ui-as-rise ui-as-files-empty mt-4"}>
            <EmptyState
              title="No folders found"
              text={
                folderQuery
                  ? `Nothing matches “${folderQuery}”.`
                  : folderTab === "All"
                    ? "There are no folders yet."
                    : `There are no ${folderTab.toLowerCase()} folders yet.`
              }
            />
          </div>
        )}

        <SectionHead
          title="File templates"
          left={
            <Tabs
              items={["All", "Mine", "Shared with me"]}
              value={templateTab}
              onChange={setTemplateTab}
            />
          }
          right={
            <>
              <FilterButton label="Type" groups={typeFilter} value={types} onChange={setTypes} />
              <SortButton value={templateSort} onChange={setTemplateSort} />
              <SearchField
                placeholder="Search templates..."
                width={172}
                value={templateQuery}
                onChange={setTemplateQuery}
              />
              <Button
                size="sm"
                variant="secondary"
                icon={<StaticIcon icon={PlusSignIcon} size={15} strokeWidth={1.9} aria-hidden />}
                onClick={addTemplate}
              >
                Add template
              </Button>
            </>
          }
        />
        {shownTemplates.length ? (
          <div
            className={"ui-as-templates flex flex-wrap gap-3 mt-4 ui-as-file-grid"}
            key={`${templateTab}|${picked.join()}|${templateSort}|${templateQuery}`}
          >
            {shownTemplates.map((t, i) => (
              <div
                key={`${t.name}-${i}`}
                className="ui-as-rise"
                style={{ "--i": i } as CSSProperties}
                title={t.name}
              >
                <FileCard
                  file={t}
                  meta={
                    <>
                      <span
                        className={
                          "ui-as-files-meta overflow-hidden min-w-0 whitespace-nowrap text-ellipsis"
                        }
                      >
                        {fileKind[t.type]} · {t.owner?.trim() && <>{t.owner} · </>}
                      </span>
                      <StaticIcon
                        icon={t.shared ? UserMultiple02Icon : SquareLock02Icon}
                        size={12}
                        strokeWidth={1.9}
                        aria-hidden
                      />{" "}
                      {t.shared ? "Shared" : "Private"}
                    </>
                  }
                />
              </div>
            ))}
          </div>
        ) : (
          <div className={"ui-as-rise ui-as-files-empty mt-4"}>
            <EmptyState
              title="No templates found"
              text={
                templateList.length
                  ? "Try another tab, type or search."
                  : "There are no templates yet."
              }
            />
          </div>
        )}
      </div>
    </WorkspaceShellScreen>
  );
}
