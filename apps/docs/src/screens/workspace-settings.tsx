"use client";

import "./workspace-settings.css";
import { AnimateIcon } from "@animate-ui/react/icons";
import { useRef, useState, type ChangeEvent } from "react";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import Upload04Icon from "@hugeicons/core-free-icons/Upload04Icon";
import { Button } from "@voidmix/ui/components/button";
import { TextArea } from "@voidmix/ui/components/text-area";
import { TextField } from "@voidmix/ui/components/text-field";
import { Delete02 } from "@voidmix/ui/icons/delete-02";
import { AutoHeight } from "@voidmix/ui/motion/auto-height";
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
  SkeletonLine,
  SkeletonTextArea,
  settingsGroups,
} from "./internal/settings-shared";

export type WorkspaceValues = {
  name: string;

  slug: string;

  context: string;

  icon?: string;
};

const sample: WorkspaceValues = { name: "Acme", slug: "acme", context: "" };
const DOMAIN = "app.workspace.ai/";
const CONTEXT_MAX = 2000;

export type WorkspaceSettingsScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: WorkspaceValues;

  onSave?: (workspace: WorkspaceValues) => void;

  onDelete?: () => void;

  loading?: boolean;
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

const firstChar = (s: string) => Array.from(s.trim())[0]?.toUpperCase() ?? "";

export function WorkspaceSettingsScreen({
  workspace = sample,
  onSave,
  onDelete,
  loading,
  ...props
}: WorkspaceSettingsScreenProps) {
  const [values, setValues] = useState(workspace);
  const saved = useRef(workspace);
  const [toast, showToast] = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [wide, setWide] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState("");
  const deleteBtn = useRef<HTMLButtonElement>(null);

  const closeDelete = () => {
    setDeleting(false);
    setConfirm("");
    setTimeout(() => deleteBtn.current?.focus());
  };

  const set = <K extends keyof WorkspaceValues>(key: K, value: WorkspaceValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const commit = (next: WorkspaceValues = values, note = "Workspace updated") => {
    if (!next.name.trim()) {
      setValues((v) => ({ ...v, name: saved.current.name }));
      return showToast("A workspace needs a name");
    }
    if (JSON.stringify(next) === JSON.stringify(saved.current)) return;
    saved.current = next;
    onSave?.(next);
    showToast(note);
  };

  const pickIcon = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 512 * 1024) return showToast("Pick an image under 512 KB");
    const next = { ...values, icon: URL.createObjectURL(file) };
    setValues(next);
    commit(next, "Icon updated");
  };
  const uploadBtn = useRef<HTMLButtonElement>(null);
  const removeIcon = () => {
    const next = { ...values, icon: undefined };
    setValues(next);
    commit(next, "Icon removed");

    setTimeout(() => uploadBtn.current?.focus());
  };

  const tokens = Math.ceil(values.context.trim().length / 4);
  const canDelete = confirm.trim() === saved.current.name.trim();

  return (
    <WorkspaceShellScreen
      active="General"
      nav={[]}
      groups={settingsGroups}
      back={{ title: "Settings" }}
      workspace={values.name || "Workspace"}
      {...props}
    >
      <div className={"ui-as-page [padding:46px_32px_56px] ui-sg"}>
        <h1 className={"ui-as-page-title m-0 text-[22px] leading-7 font-semibold"}>General</h1>
        <p className={"ui-as-page-sub text-[13.5px] leading-5"}>
          Set up the basics of your workspace.
        </p>

        {loading ? (
          <SettingsSkeleton
            label="Loading workspace"
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
          >
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Workspace icon"
              note="Square, PNG or JPEG, up to 512 KB"
              control={
                <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
                  <Skeleton width={36} height={36} radius={10} />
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
              row="ui-sg-row"
              title="Workspace name"
              note="Shown in the sidebar and in invites"
              control={<SkeletonControl className={"ui-sg-field flex-none w-[260px]"} />}
            />
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Workspace URL"
              note="Changing it breaks links people have saved"
              control={<SkeletonControl className={"ui-sg-field flex-none w-[260px]"} />}
            />
          </SettingsSkeleton>
        ) : (
          <section
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
            aria-label="Workspace"
          >
            <div
              className={
                "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sg-label grid min-w-0"}>
                <b>Workspace icon</b>
                <small>Square, PNG or JPEG, up to 512 KB</small>
              </span>
              <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
                <span
                  className={
                    "ui-sg-icon relative grid flex-none place-items-center w-9 h-9 rounded-[10px] text-[14px] font-medium"
                  }
                >
                  {values.icon ? (
                    <img src={values.icon} alt="" />
                  ) : (
                    <span aria-hidden="true">{firstChar(values.name) || "?"}</span>
                  )}
                  {values.icon && (
                    <button
                      type="button"
                      className={
                        "ui-sg-icon__remove absolute top-[-4px] right-[-4px] grid place-items-center w-[18px] h-[18px] rounded-[50%]"
                      }
                      aria-label="Remove icon"
                      onClick={removeIcon}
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
                  {values.icon ? "Replace" : "Upload"}
                </Button>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/jpeg"
                  hidden
                  onChange={pickIcon}
                />
              </span>
            </div>

            <label
              className={
                "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sg-label grid min-w-0"}>
                <b>Workspace name</b>
                <small>Shown in the sidebar and in invites</small>
              </span>
              <TextField
                className={"ui-sg-field flex-none w-[260px]"}
                value={values.name}
                maxLength={60}
                onChange={(e) => set("name", e.target.value)}
                onBlur={() => commit()}
              />
            </label>

            <label
              className={
                "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sg-label grid min-w-0"}>
                <b>Workspace URL</b>
                <small>Changing it breaks links people have saved</small>
              </span>
              <TextField
                className={"ui-sg-field flex-none w-[260px]"}
                prefix={DOMAIN}
                value={values.slug}
                aria-label="Workspace URL"
                spellCheck={false}
                onChange={(e) => set("slug", slugify(e.target.value) || "")}
                onBlur={() =>
                  commit(
                    { ...values, slug: values.slug || slugify(values.name) || "workspace" },
                    "Address updated",
                  )
                }
              />
            </label>
          </section>
        )}

        <header className={"ui-sg-head mt-9"}>
          <h2>Company context</h2>
          <p>
            Added to every chat in this workspace, so the assistant already knows how your company
            works. Keep it short – it counts toward every message.
          </p>
        </header>
        {loading ? (
          <SkeletonTextArea label="Loading company context" lines={["92%", "84%", "58%"]}>
            <TextArea
              minRows={6}
              maxRows={14}
              expandable
              maxLength={CONTEXT_MAX}
              counter
              defaultValue=""
              aria-label="Company context"
              hint="Two or three short paragraphs work best: what the company does, how it's organised and the terms people use. Leave out slogans and history."
            />
          </SkeletonTextArea>
        ) : (
          <TextArea
            minRows={6}
            maxRows={14}
            expandable
            expandedRows={16}
            expanded={wide}
            onExpandedChange={setWide}
            maxLength={CONTEXT_MAX}
            counter
            value={values.context}
            placeholder="E.g. We have three business units – Sales, Operations and Finance. Common terms: CRM (customer relationship management), SLA (service level agreement). Regional leads escalate to the COO."
            aria-label="Company context"
            hint={
              (values.context.length > 0 ? `About ${tokens} tokens per message. ` : "") +
              "Two or three short paragraphs work best: what the company does, how it's organised and the terms people use. Leave out slogans and history."
            }
            onChange={(e) => set("context", e.target.value)}
            onBlur={() => commit(values, "Context saved")}
          />
        )}

        <header className={"ui-sg-head mt-9"}>
          <h2>Danger zone</h2>
        </header>
        <section
          className={
            "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-sg-card--danger"
          }
          aria-label="Danger zone"
        >
          <div
            className={
              "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
            }
          >
            <span className={"ui-sg-label grid min-w-0"}>
              <b>Delete workspace</b>
              <small>
                {loading ? (
                  <SkeletonLine width={300} bar={8} />
                ) : (
                  `All chats, files and agents of ${saved.current.name} go for good, for every member.`
                )}
              </small>
            </span>
            {!deleting && (
              <AnimateIcon animateOnHover animateOnTap asChild>
                <button
                  ref={deleteBtn}
                  type="button"
                  className={
                    "ui-sg-danger inline-flex flex-none items-center gap-1.5 h-[30px] [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,_var(--ui-red,_#f04438)_35%,_transparent)] text-[13px] font-medium [color:var(--ui-red,_#f04438)] [transition:background-color_140ms_ease,_opacity_140ms_ease]"
                  }
                  disabled={loading}
                  onClick={() => setDeleting(true)}
                >
                  <Delete02 size={15} strokeWidth={1.9} aria-hidden="true" />
                  Delete workspace
                </button>
              </AnimateIcon>
            )}
          </div>
          <AutoHeight deps={[deleting]}>
            {deleting && (
              <form
                className={"ui-sg-confirm flex items-end justify-between gap-4"}
                onKeyDown={(e) => e.key === "Escape" && closeDelete()}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!canDelete) return;
                  onDelete?.();
                  showToast(`${saved.current.name} deleted`);
                  closeDelete();
                }}
              >
                <label>
                  <span>
                    Type <b>{saved.current.name}</b> to confirm
                  </span>
                  <TextField
                    className={"ui-sg-field flex-none w-[260px]"}
                    value={confirm}
                    autoFocus
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </label>
                <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
                  <Button size="sm" variant="secondary" type="button" onClick={closeDelete}>
                    Cancel
                  </Button>
                  <button
                    type="submit"
                    className={
                      "ui-sg-danger inline-flex flex-none items-center gap-1.5 h-[30px] [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,_var(--ui-red,_#f04438)_35%,_transparent)] text-[13px] font-medium [color:var(--ui-red,_#f04438)] [transition:background-color_140ms_ease,_opacity_140ms_ease] ui-sg-danger--solid"
                    }
                    disabled={!canDelete}
                  >
                    Delete for good
                  </button>
                </span>
              </form>
            )}
          </AutoHeight>
        </section>
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}
