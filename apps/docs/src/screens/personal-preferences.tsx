"use client";

import "./personal-preferences.css";
import { useMemo, useRef, useState } from "react";
import BubbleChatIcon from "@hugeicons/core-free-icons/BubbleChatIcon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import ComputerIcon from "@hugeicons/core-free-icons/ComputerIcon";
import GlobalSearchIcon from "@hugeicons/core-free-icons/GlobalSearchIcon";
import Image01Icon from "@hugeicons/core-free-icons/Image01Icon";
import InformationCircleIcon from "@hugeicons/core-free-icons/InformationCircleIcon";
import Moon02Icon from "@hugeicons/core-free-icons/Moon02Icon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import Brain01Icon from "@hugeicons/core-free-icons/Brain01Icon";
import Sun03Icon from "@hugeicons/core-free-icons/Sun03Icon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import type { IconSvgElement } from "@hugeicons/react";
import { Button } from "@voidmix/ui/components/button";
import { TextArea } from "@voidmix/ui/components/text-area";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";
import { Select } from "@voidmix/ui/components/select";
import { Switch } from "@voidmix/ui/components/switch";
import { Moon02 } from "@voidmix/ui/icons/moon-02";
import { Sun03 } from "@voidmix/ui/icons/sun-03";
import {
  WorkspaceShellScreen,
  EmptyState,
  Flag,
  Icon,
  Loading,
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
  SkeletonSwitch,
  SkeletonTextArea,
  refocusAfterRemove,
  settingsGroups,
  useFocusBack,
} from "./internal/settings-shared";
import { AutoExplainer, ModelPick, providerSample, type Provider } from "./model-settings";

export type Theme = "system" | "light" | "dark";
export type ChatTool = "web" | "images" | "memory";
export type Memory = { id: string; text: string; saved: string };

export type PreferenceValues = {
  chatModel: string;
  imageModel: string;
  language: string;
  theme: Theme;
  findActions: boolean;
  tools: ChatTool[];
  instructionsOn: boolean;
  about: string;
  style: string;
  memories: Memory[];
};

const sample: PreferenceValues = {
  chatModel: "claude-sonnet",
  imageModel: "gpt-image",
  language: "English",
  theme: "system",
  findActions: false,
  tools: ["web", "images"],
  instructionsOn: true,
  about:
    "I lead product design at Acme, a 40-person B2B SaaS company. I mostly ask about UX copy, research synthesis and planning.",
  style: "",
  memories: [
    {
      id: "m1",
      text: "Prefers answers in English, but German examples for customer-facing copy",
      saved: "2 days ago",
    },
    {
      id: "m2",
      text: "Works in Figma and Linear; the team ships every second Thursday",
      saved: "last week",
    },
    { id: "m3", text: "Likes short bullet points over long paragraphs", saved: "3 weeks ago" },
  ],
};

const languages: { label: string; flag: "gb" | "de" | "fr" | "es" }[] = [
  { label: "English", flag: "gb" },
  { label: "Deutsch", flag: "de" },
  { label: "Français", flag: "fr" },
  { label: "Español", flag: "es" },
];
const tools: { id: ChatTool; label: string; note: string; icon: IconSvgElement }[] = [
  {
    id: "web",
    label: "Web search",
    note: "Looks things up when it needs fresh facts",
    icon: GlobalSearchIcon,
  },
  {
    id: "images",
    label: "Image generation",
    note: "Draws pictures when you ask for one",
    icon: Image01Icon,
  },
  {
    id: "memory",
    label: "Memory",
    note: "Remembers things you tell it across chats",
    icon: Brain01Icon,
  },
];
const INSTRUCTIONS_MAX = 1500;

export type PersonalPreferencesScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "workspace" | "className"
> & {
  preferences?: PreferenceValues;
  /** Current theme preference when the host owns the document theme. */
  theme?: Theme;

  providers?: Provider[];

  onSave?: (preferences: PreferenceValues) => void;

  loading?: boolean;

  empty?: boolean;
};

const skelMemories = [
  [392, 88],
  [348, 96],
  [264, 104],
];
const instructionFields = [
  {
    key: "about",
    label: "About you",
    placeholder: "What should the model know about you to answer better?",
  },
  {
    key: "style",
    label: "How it should answer",
    placeholder: "E.g. Short and direct. Bullet points for lists. Say when you're unsure.",
  },
] as const;

export function PersonalPreferencesScreen({
  preferences = sample,
  theme,
  providers = providerSample,
  onSave,
  loading,
  empty,
  ...props
}: PersonalPreferencesScreenProps) {
  const start = (none?: boolean) =>
    none ? { ...preferences, about: "", style: "", memories: [] } : preferences;
  const [values, setValues] = useState(() => start(empty));
  const [savedText, setSavedText] = useState(() => ({
    about: start(empty).about,
    style: start(empty).style,
  }));

  const [wasEmpty, setWasEmpty] = useState(empty);
  if (wasEmpty !== empty) {
    const next = start(empty);
    setWasEmpty(empty);
    setValues(next);
    setSavedText({ about: next.about, style: next.style });
  }
  const [wide, setWide] = useState<"about" | "style" | null>(null);
  const [toast, showToast] = useToast();

  const [clearing, setClearing] = useState(false);
  const focusBack = useFocusBack(clearing && "clear");
  const memoryList = useRef<HTMLElement>(null);

  const activeTheme = theme ?? values.theme;
  const update = (patch: Partial<PreferenceValues>, note?: string) => {
    const next = { ...values, theme: activeTheme, ...patch };
    setValues(next);
    onSave?.(next);
    if (note) showToast(note);
  };

  const all = useMemo(
    () =>
      providers.flatMap((p) => p.models.filter((m) => m.on).map((m) => ({ ...m, provider: p }))),
    [providers],
  );
  const chatModels = useMemo(() => all.filter((m) => m.kind === "chat"), [all]);
  const imageModels = all.filter((m) => m.kind === "image");
  const name = (id: string) => all.find((m) => m.id === id)?.name ?? id;
  const lang = languages.find((l) => l.label === values.language) ?? languages[0];

  const saveText = (key: "about" | "style") => {
    if (values[key] === savedText[key]) return;
    setSavedText((s) => ({ ...s, [key]: values[key] }));
    update({}, "Instructions saved");
  };
  const toggleTool = (id: ChatTool) => {
    const on = !values.tools.includes(id);
    const label = tools.find((t) => t.id === id)?.label;
    update(
      { tools: on ? [...values.tools, id] : values.tools.filter((t) => t !== id) },
      `${label} ${on ? "on" : "off"}`,
    );
  };

  return (
    <WorkspaceShellScreen
      active="Preferences"
      nav={[]}
      groups={settingsGroups}
      back={{ title: "Settings" }}
      {...props}
    >
      <div className={"ui-as-page [padding:46px_32px_56px] ui-sg ui-ss ui-sm ui-spf"}>
        <h1 className={"ui-as-page-title m-0 text-[22px] leading-7 font-semibold"}>Preferences</h1>
        <p className={"ui-as-page-sub text-[13.5px] leading-5"}>
          Make the assistant work the way you do.
        </p>

        <header className={"ui-sg-head mt-9"}>
          <h2>Models</h2>
        </header>
        {loading ? (
          <SettingsSkeleton
            label="Loading models"
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
          >
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Default model"
              note="Picked whenever you start a new chat"
              control={<SkeletonControl className={"ui-sm-pick w-[200px]"} />}
            />
            <div
              className={
                "ui-spf-nudge flex items-center gap-3.5 [margin:0_12px_12px_16px] [padding:14px_14px_14px_16px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--frame)]"
              }
              data-skel=""
            >
              <span
                className={
                  "ui-spf-nudge__mark grid flex-none place-items-center w-8 h-8 rounded-[9px]"
                }
                aria-hidden="true"
              >
                <Icon icon={SparklesIcon} size={16} />
              </span>
              <span className={"ui-sg-label grid min-w-0"}>
                <b>Get more out of your plan with Auto</b>
                <small>
                  It picks the right model for each message, so quick questions don't use up your
                  credits.
                </small>
              </span>
              <Button size="sm" disabled>
                Switch to Auto
              </Button>
            </div>
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Image model"
              note="Used when you ask for a picture"
              control={<SkeletonControl className={"ui-sm-pick w-[200px]"} />}
            />
          </SettingsSkeleton>
        ) : (
          <section
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
            aria-label="Models"
          >
            <div
              className={
                "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sg-label grid min-w-0"}>
                <b>Default model</b>
                <small>Picked whenever you start a new chat</small>
              </span>
              <ModelPick
                label="Default model"
                value={values.chatModel}
                options={[
                  { id: "auto", name: "Auto", icon: SparklesIcon },
                  ...chatModels.map((m) => ({ id: m.id, name: m.name, logo: m.provider.logo })),
                ]}
                onChange={(id) =>
                  update({ chatModel: id }, `New chats use ${id === "auto" ? "Auto" : name(id)}`)
                }
              />
            </div>
            {values.chatModel === "auto" ? (
              <AutoExplainer models={chatModels} />
            ) : (
              <div
                className={
                  "ui-spf-nudge flex items-center gap-3.5 [margin:0_12px_12px_16px] [padding:14px_14px_14px_16px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--frame)] ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
                }
              >
                <span
                  className={
                    "ui-spf-nudge__mark grid flex-none place-items-center w-8 h-8 rounded-[9px]"
                  }
                  aria-hidden="true"
                >
                  <Icon icon={SparklesIcon} size={16} />
                </span>
                <span className={"ui-sg-label grid min-w-0"}>
                  <b>Get more out of your plan with Auto</b>
                  <small>
                    It picks the right model for each message, so quick questions don't use up your
                    credits.
                  </small>
                </span>
                <Button
                  size="sm"
                  onClick={() => update({ chatModel: "auto" }, "New chats use Auto")}
                >
                  Switch to Auto
                </Button>
              </div>
            )}
            <div
              className={
                "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sg-label grid min-w-0"}>
                <b>Image model</b>
                <small>Used when you ask for a picture</small>
              </span>
              <ModelPick
                label="Image model"
                value={values.imageModel}
                empty="None turned on"
                options={imageModels.map((m) => ({
                  id: m.id,
                  name: m.name,
                  logo: m.provider.logo,
                }))}
                onChange={(id) => update({ imageModel: id }, `Pictures use ${name(id)}`)}
              />
            </div>
          </section>
        )}

        {loading ? (
          <>
            <SettingsSkeleton
              label="Loading language and appearance"
              className={
                "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-spf-gap mt-3"
              }
            >
              <SettingsSkeletonRow
                row="ui-sg-row"
                title="Language"
                note="For menus and the assistant's answers"
                control={<SkeletonControl className={"ui-spf-lang w-[160px]"} />}
              />
              <SettingsSkeletonRow
                row="ui-sg-row"
                title="Appearance"
                note="System follows your device"
                control={
                  <SkeletonGhost>
                    <SegmentedControl
                      size="sm"
                      variant="tray"
                      aria-label="Appearance"
                      value="system"
                      onChange={() => {}}
                      options={[
                        {
                          value: "system",
                          label: "System",
                          icon: <Icon icon={ComputerIcon} size={14} />,
                        },
                        {
                          value: "light",
                          label: "Light",
                          icon: <Icon icon={Sun03Icon} size={14} />,
                        },
                        {
                          value: "dark",
                          label: "Dark",
                          icon: <Icon icon={Moon02Icon} size={14} />,
                        },
                      ]}
                    />
                  </SkeletonGhost>
                }
              />
            </SettingsSkeleton>
            <SettingsSkeleton
              label="Loading app actions"
              className={
                "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-spf-gap mt-3"
              }
            >
              <SettingsSkeletonRow
                row="ui-sg-row"
                title={
                  <>
                    Find app actions on its own{" "}
                    <span
                      className={
                        "ui-ss-badge flex-none [padding:1px_7px] rounded-full [background:var(--ui-shell-chip)] text-[11.5px] leading-[18px] font-medium [color:var(--ui-shell-muted)] ui-spf-beta text-[11px] leading-4"
                      }
                    >
                      Beta
                    </span>
                  </>
                }
                note="The chat can use connected apps without you tagging them first"
                control={<SkeletonSwitch />}
              />
            </SettingsSkeleton>
          </>
        ) : (
          <>
            <section
              className={
                "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-spf-gap mt-3"
              }
              aria-label="Language and appearance"
            >
              <div
                className={
                  "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
                }
              >
                <span className={"ui-sg-label grid min-w-0"}>
                  <b>Language</b>
                  <small>For menus and the assistant's answers</small>
                </span>
                <Select
                  className={"ui-spf-lang w-[160px]"}
                  aria-label="Language"
                  value={lang.label}
                  options={languages.map((l) => ({
                    value: l.label,
                    label: l.label,
                    icon: <Flag code={l.flag} />,
                  }))}
                  onChange={(v) => update({ language: v }, `Language: ${v}`)}
                />
              </div>
              <div
                className={
                  "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
                }
              >
                <span className={"ui-sg-label grid min-w-0"}>
                  <b>Appearance</b>
                  <small>System follows your device</small>
                </span>
                <SegmentedControl
                  size="sm"
                  variant="tray"
                  aria-label="Appearance"
                  value={activeTheme}
                  onChange={(theme) =>
                    update(
                      { theme },
                      theme === "system"
                        ? "Following your system"
                        : `${theme === "light" ? "Light" : "Dark"} mode`,
                    )
                  }
                  options={[
                    {
                      value: "system",
                      label: "System",
                      icon: <Icon icon={ComputerIcon} size={14} />,
                    },
                    {
                      value: "light",
                      label: "Light",
                      icon: (
                        <Sun03
                          size={14}
                          strokeWidth={1.9}
                          animate={activeTheme === "light"}
                          animateOnHover
                          aria-hidden="true"
                        />
                      ),
                    },
                    {
                      value: "dark",
                      label: "Dark",
                      icon: (
                        <Moon02
                          size={14}
                          strokeWidth={1.9}
                          animate={activeTheme === "dark"}
                          animateOnHover
                          aria-hidden="true"
                        />
                      ),
                    },
                  ]}
                />
              </div>
            </section>
            <section
              className={
                "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-spf-gap mt-3"
              }
              aria-label="App actions"
            >
              <div
                className={
                  "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
                }
              >
                <span className={"ui-sg-label grid min-w-0"}>
                  <b>
                    Find app actions on its own{" "}
                    <span
                      className={
                        "ui-ss-badge flex-none [padding:1px_7px] rounded-full [background:var(--ui-shell-chip)] text-[11.5px] leading-[18px] font-medium [color:var(--ui-shell-muted)] ui-spf-beta text-[11px] leading-4"
                      }
                    >
                      Beta
                    </span>
                  </b>
                  <small>The chat can use connected apps without you tagging them first</small>
                </span>
                <Switch
                  aria-label="Find app actions on its own"
                  checked={values.findActions}
                  onChange={() =>
                    update(
                      { findActions: !values.findActions },
                      values.findActions
                        ? "App actions only when tagged"
                        : "App actions found on their own",
                    )
                  }
                />
              </div>
            </section>
          </>
        )}

        <header className={"ui-sg-head mt-9"}>
          <h2>Chat tools</h2>
          <p>Extra tools for your own chats. Agents bring their own.</p>
        </header>
        {loading ? (
          <Loading
            label="Loading chat tools"
            className={"ui-spf-tools grid grid-cols-3 gap-2 mt-3"}
          >
            {tools.map((t) => (
              <div key={t.id} className={"ui-spf-tool grid gap-0.5 text-left"} data-skel="">
                <span className={"ui-spf-tool__top flex items-center justify-between mb-2.5"}>
                  <Icon icon={t.icon} size={16} />
                  <Skeleton width={16} height={16} radius={5} />
                </span>
                <b>{t.label}</b>
                <small>{t.note}</small>
              </div>
            ))}
          </Loading>
        ) : (
          <div
            className={"ui-spf-tools grid grid-cols-3 gap-2 mt-3"}
            role="group"
            aria-label="Chat tools"
          >
            {tools.map((t) => {
              const on = values.tools.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  className={"ui-spf-tool grid gap-0.5 text-left"}
                  onClick={() => toggleTool(t.id)}
                >
                  <span className={"ui-spf-tool__top flex items-center justify-between mb-2.5"}>
                    <Icon icon={t.icon} size={16} />
                    <span
                      className={"ui-spf-check grid place-items-center w-4 h-4 rounded-[5px]"}
                      aria-hidden="true"
                    >
                      {on && <Icon icon={Tick02Icon} size={11} />}
                    </span>
                  </span>
                  <b>{t.label}</b>
                  <small>{t.note}</small>
                </button>
              );
            })}
          </div>
        )}

        <header className={"ui-sg-head mt-9"}>
          <h2>Custom instructions</h2>
          <p>Added to every message you send, so you don't have to repeat yourself.</p>
        </header>
        {loading ? (
          <SettingsSkeleton
            label="Loading custom instructions"
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
          >
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Use my instructions"
              note="Turn them off for a while without losing them"
              control={<SkeletonSwitch />}
            />
            <div className={"ui-spf-fields grid gap-3.5"}>
              {instructionFields.map((f, i) => (
                <SkeletonTextArea key={f.key} lines={i ? ["48%"] : ["94%", "62%"]} labelled inside>
                  <TextArea
                    className="ui-spf-field"
                    label={f.label}
                    minRows={5}
                    maxRows={12}
                    expandable
                    maxLength={INSTRUCTIONS_MAX}
                    counter
                    defaultValue=""
                  />
                </SkeletonTextArea>
              ))}
            </div>
          </SettingsSkeleton>
        ) : (
          <section
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
            aria-label="Custom instructions"
          >
            <div
              className={
                "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sg-label grid min-w-0"}>
                <b>Use my instructions</b>
                <small>Turn them off for a while without losing them</small>
              </span>
              <Switch
                aria-label="Use my instructions"
                checked={values.instructionsOn}
                onChange={() =>
                  update(
                    { instructionsOn: !values.instructionsOn },
                    values.instructionsOn ? "Instructions paused" : "Instructions on",
                  )
                }
              />
            </div>
            <div
              className={"ui-spf-fields grid gap-3.5"}
              data-off={!values.instructionsOn || undefined}
            >
              {instructionFields.map((f) => (
                <TextArea
                  key={f.key}
                  className="ui-spf-field"
                  label={f.label}
                  minRows={5}
                  maxRows={12}
                  expandable
                  expandedRows={14}
                  expanded={wide === f.key}
                  onExpandedChange={(open) => setWide(open ? f.key : null)}
                  maxLength={INSTRUCTIONS_MAX}
                  counter
                  value={values[f.key]}
                  placeholder={f.placeholder}
                  disabled={!values.instructionsOn}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  onBlur={() => saveText(f.key)}
                />
              ))}
            </div>
          </section>
        )}

        <header className={"ui-sg-head mt-9 ui-ss-head flex items-end justify-between gap-6"}>
          <span>
            <h2>Memory</h2>
            <p>What the assistant has kept from your chats. Only you can see it.</p>
          </span>
          {values.memories.length > 0 &&
            (clearing ? (
              <span
                className={
                  "ui-sg-control flex flex-none items-center gap-2 min-w-0 ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
                }
                onKeyDown={(e) => e.key === "Escape" && setClearing(false)}
              >
                <Button size="sm" variant="secondary" onClick={() => setClearing(false)}>
                  Cancel
                </Button>
                <button
                  type="button"
                  className={
                    "ui-sg-danger inline-flex flex-none items-center gap-1.5 h-[30px] [padding:0_12px_0_10px] [border-radius:calc(var(--ui-radius,_7px)_+_1px)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,_var(--ui-red,_#f04438)_35%,_transparent)] text-[13px] font-medium [color:var(--ui-red,_#f04438)] [transition:background-color_140ms_ease,_opacity_140ms_ease] ui-sg-danger--solid"
                  }
                  autoFocus
                  onClick={() => {
                    refocusAfterRemove(memoryList.current?.querySelector(".ui-ss-remove"));
                    setClearing(false);
                    update({ memories: [] }, "Memory cleared");
                  }}
                >
                  Forget everything
                </button>
              </span>
            ) : (
              <Button
                ref={focusBack("clear")}
                size="sm"
                variant="secondary"
                disabled={loading}
                onClick={() => setClearing(true)}
              >
                Clear all
              </Button>
            ))}
        </header>
        {!values.tools.includes("memory") && (
          <p className={"ui-spf-note flex items-start gap-2 text-[12.5px] leading-[18px]"}>
            <Icon icon={InformationCircleIcon} size={15} />
            <span>Memory is off, so nothing new is kept. Turn it on under Chat tools.</span>
          </p>
        )}
        {loading ? (
          <SettingsSkeleton
            label="Loading memories"
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
          >
            {skelMemories.map(([text, saved], i) => (
              <SettingsSkeletonRow
                key={i}
                row="ui-sg-row"
                className={"ui-ss-domain min-h-[52px] ui-spf-memory"}
                title={<SkeletonLine width={text} />}
                note={<SkeletonLine width={saved} bar={8} />}
              />
            ))}
          </SettingsSkeleton>
        ) : values.memories.length === 0 ? (
          <EmptyState
            icon={Brain01Icon}
            title="No memories yet"
            text="What the assistant keeps from your chats shows up here."
            action={
              values.tools.includes("memory") ? (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Icon icon={BubbleChatIcon} size={15} />}
                  onClick={() => props.onNavigate?.("Back to app")}
                >
                  Start a chat
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Icon icon={Brain01Icon} size={15} />}
                  onClick={() => update({ tools: [...values.tools, "memory"] }, "Memory on")}
                >
                  Turn on memory
                </Button>
              )
            }
          />
        ) : (
          <section
            ref={memoryList}
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
            aria-label="Memories"
          >
            {values.memories.map((m) => (
              <div
                key={m.id}
                className={
                  "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px] ui-ss-domain min-h-[52px] ui-spf-memory"
                }
              >
                <span className={"ui-sg-label grid min-w-0"}>
                  <b>{m.text}</b>
                  <small>Saved {m.saved}</small>
                </span>
                <button
                  type="button"
                  className={
                    "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-ss-remove flex-none w-7 h-7 opacity-0 [transition:opacity_140ms_ease]"
                  }
                  aria-label={`Forget: ${m.text}`}
                  onClick={(e) => {
                    refocusAfterRemove(e.currentTarget);
                    update({ memories: values.memories.filter((x) => x.id !== m.id) }, "Forgotten");
                  }}
                >
                  <Icon icon={Cancel01Icon} size={14} />
                </button>
              </div>
            ))}
          </section>
        )}
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}
