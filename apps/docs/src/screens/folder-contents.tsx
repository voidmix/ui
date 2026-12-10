"use client";

import "./folder-contents.css";
import {
  ArrowLeft02Icon,
  ChatEdit01Icon,
  Delete02IconData,
  Link01Icon,
  MoreHorizontalIcon,
  PencilEdit02Icon,
  StaticIcon,
  Upload04Icon,
  UserMultiple02Icon,
} from "@voidmix/ui/icons";
import { Button } from "@voidmix/ui/components/button";
import { TranslucentFolder } from "@voidmix/ui/illustrations/translucent-folder";
import { useRef, useState, type CSSProperties } from "react";
import {
  WorkspaceShellScreen,
  Dropdown,
  EmptyState,
  FileCard,
  fileKind,
  useToast,
  type WorkspaceShellScreenProps,
  type FileItem,
} from "./workspace-shell";

const folders: { name: string; files: FileItem[] }[] = [
  {
    name: "Q3 Campaign",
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
    files: [
      { name: "Brand-Guidelines", type: "PDF", edited: "4 days ago" },
      { name: "Tone-of-Voice", type: "DOC", edited: "Last week" },
      { name: "Logo-Usage", type: "PDF", edited: "2 weeks ago" },
    ],
  },
  {
    name: "Hiring",
    files: [
      { name: "Job-Description", type: "DOC", edited: "Today" },
      { name: "Candidates", type: "XLS", edited: "Yesterday" },
      { name: "Interview-Guide", type: "PDF", edited: "5 days ago" },
      { name: "Offer-Template", type: "DOC", edited: "Last month" },
    ],
  },
  {
    name: "Research",
    files: [
      { name: "Market-Study", type: "PDF", edited: "3 days ago" },
      { name: "Survey-Results", type: "XLS", edited: "Last week" },
    ],
  },
];

export type FolderContentsScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "user" | "className"
> & {
  folder?: string;

  folders?: { name: string; files: FileItem[] }[];
};

export function FolderContentsScreen({
  folder: name,
  folders: folderData = folders,
  ...props
}: FolderContentsScreenProps) {
  const folder =
    folderData.find((f) => f.name === name) ??
    (name || !folderData.length ? { name: name || "Untitled folder", files: [] } : folderData[0]);

  const [uploaded, setUploaded] = useState<{ folder: string; files: FileItem[] }>({
    folder: folder.name,
    files: [],
  });
  const added = uploaded.folder === folder.name ? uploaded.files : [];
  const files = [...added, ...folder.files];
  const input = useRef<HTMLInputElement>(null);
  const [toast, showToast] = useToast();

  const upload = (list: FileList | null) => {
    if (!list?.length) return;
    const picked: FileItem[] = [...list].map((file) => ({
      name: file.name.replace(/\.[^.]+$/, ""),
      type: /\.(xlsx?|csv|numbers)$/i.test(file.name)
        ? "XLS"
        : /\.pdf$/i.test(file.name)
          ? "PDF"
          : "DOC",
      edited: "Just now",
    }));
    setUploaded({ folder: folder.name, files: [...picked, ...added] });
    showToast(`${picked.length} ${picked.length === 1 ? "file" : "files"} uploaded`);
  };

  return (
    <WorkspaceShellScreen active={folder.name} {...props}>
      <nav className="ui-as-crumbs" aria-label="Breadcrumb">
        <button type="button" onClick={() => props.onNavigate?.("Folders")}>
          Files
        </button>
        <i>/</i>
        <span aria-current="page" title={folder.name}>
          {folder.name}
        </span>
      </nav>

      <div className={"ui-as-page [padding:46px_32px_56px] ui-as-page--folder"}>
        <button
          type="button"
          className={"ui-as-back inline-flex items-center gap-1.5 text-[13.5px]"}
          onClick={() => props.onNavigate?.("Folders")}
        >
          <StaticIcon icon={ArrowLeft02Icon} size={14} strokeWidth={1.9} aria-hidden />
          Files
        </button>

        <header className={"ui-as-folder-head flex items-center gap-3 mt-[22px]"}>
          <span className="ui-as-folder-head__icon">
            <TranslucentFolder label="" />
          </span>
          <h1 className={"ui-as-page-title m-0 text-[22px] leading-7 font-semibold"}>
            {folder.name}
          </h1>
          <span className={"ui-as-folder-head__actions flex items-center gap-2 ml-auto"}>
            <Dropdown
              align="end"
              items={[
                {
                  label: "Rename",
                  icon: PencilEdit02Icon,
                  onSelect: () => showToast("Rename is coming soon"),
                },
                {
                  label: "Copy link",
                  icon: Link01Icon,
                  onSelect: () => (
                    navigator.clipboard?.writeText(window.location.href).catch(() => {}),
                    showToast("Link copied")
                  ),
                },
                {
                  label: "Delete folder",
                  icon: Delete02IconData,
                  danger: true,
                  onSelect: () => props.onNavigate?.("Folders"),
                },
              ]}
              trigger={({ toggle }) => (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="More"
                  icon={
                    <StaticIcon icon={MoreHorizontalIcon} size={16} strokeWidth={1.9} aria-hidden />
                  }
                  onClick={toggle}
                />
              )}
            />
            <Button
              variant="secondary"
              size="sm"
              icon={
                <StaticIcon icon={UserMultiple02Icon} size={15} strokeWidth={1.9} aria-hidden />
              }
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href).catch(() => {});
                showToast("Link copied");
              }}
            >
              Share
            </Button>
            <Button
              size="sm"
              icon={<StaticIcon icon={Upload04Icon} size={15} strokeWidth={1.9} aria-hidden />}
              onClick={() => input.current?.click()}
            >
              Upload files
            </Button>
            <input
              ref={input}
              type="file"
              multiple
              hidden
              onChange={(e) => (upload(e.target.files), (e.target.value = ""))}
            />
          </span>
        </header>

        {files.length > 0 ? (
          <div
            className={"ui-as-folder-files flex flex-wrap gap-3 mt-5 ui-as-file-grid"}
            key={folder.name}
          >
            {files.map((f, i) => (
              <div
                key={f.name + i}
                className="ui-as-rise"
                style={{ "--i": added.includes(f) ? 0 : i } as CSSProperties}
                title={f.name}
              >
                <FileCard
                  file={f}
                  meta={
                    <span
                      className={
                        "ui-as-folder-meta overflow-hidden min-w-0 whitespace-nowrap text-ellipsis"
                      }
                    >
                      {fileKind[f.type]}
                      {f.edited?.trim() && <> · {f.edited}</>}
                    </span>
                  }
                />
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No files yet"
            text="Start a chat to work with files here. The AI can read, edit and create them alongside you."
            action={
              <Button
                variant="secondary"
                size="sm"
                icon={<StaticIcon icon={ChatEdit01Icon} size={15} strokeWidth={1.9} aria-hidden />}
                onClick={() => props.onNavigate?.("New chat")}
              >
                Work in folder
              </Button>
            }
          />
        )}
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}
