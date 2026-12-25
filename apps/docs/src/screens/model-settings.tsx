"use client";

import "./model-settings.css";
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Add01Icon from "@hugeicons/core-free-icons/Add01Icon";
import AiBrain01Icon from "@hugeicons/core-free-icons/AiBrain01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import Globe02Icon from "@hugeicons/core-free-icons/Globe02Icon";
import Key01Icon from "@hugeicons/core-free-icons/Key01Icon";
import Key02Icon from "@hugeicons/core-free-icons/Key02Icon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Shield01Icon from "@hugeicons/core-free-icons/Shield01Icon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon";
import UserIcon from "@hugeicons/core-free-icons/UserIcon";
import UserMultiple02Icon from "@hugeicons/core-free-icons/UserMultiple02Icon";
import { Button } from "@voidmix/ui/components/button";
import { TextField } from "@voidmix/ui/components/text-field";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";
import { Select } from "@voidmix/ui/components/select";
import { Switch } from "@voidmix/ui/components/switch";
import {
  WorkspaceShellScreen,
  EmptyState,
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
  SkeletonLine,
  SkeletonSwitch,
  EmptySkeleton,
  refocusAfterRemove,
  settingsGroups,
  useFocusBack,
} from "./internal/settings-shared";
import {
  ModelSelectionWheel,
  defaultModels,
} from "@voidmix/ui/illustrations/model-selection-wheel";
import { ClaudeLogo, GeminiLogo } from "../../../../packages/ui/src/internal/model-logos";

const OpenAILogo = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ color: "#0d0d0d" }}>
    <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
  </svg>
);

const MistralLogo = () => {
  const rows: [number[], string][] = [
    [[0, 4], "#FFD800"],
    [[0, 1, 3, 4], "#FFAF00"],
    [[0, 1, 2, 3, 4], "#FF8205"],
    [[0, 2, 4], "#FA500F"],
    [[0, 4], "#E10500"],
  ];
  return (
    <svg viewBox="-2 -2 29 29" aria-hidden="true">
      {rows.flatMap(([cols, fill], y) =>
        cols.map((x) => (
          <rect key={`${x}-${y}`} x={x * 5} y={y * 5} width="5" height="5" fill={fill} />
        )),
      )}
    </svg>
  );
};

const EuFlag = () => (
  <svg
    viewBox="0 0 20 14"
    aria-hidden="true"
    className={"ui-sm-flag flex-none w-[18px] h-[13px] rounded-[3px]"}
  >
    <rect width="20" height="14" fill="#1c3f94" />
    {Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return (
        <circle
          key={i}
          cx={10 + Math.sin(a) * 4.2}
          cy={7 - Math.cos(a) * 4.2}
          r="0.75"
          fill="#ffcc00"
        />
      );
    })}
  </svg>
);

export type ModelKind = "chat" | "image";
export type Model = {
  id: string;
  name: string;
  kind: ModelKind;
  on: boolean;
  access: string;
  custom?: boolean;
};
export type Provider = {
  id: string;
  name: string;
  region: "eu" | "global" | "custom";
  logo?: ReactNode;
  models: Model[];
};
export type ApiKey = { provider: string; masked: string; added: string };

export const providerSample: Provider[] = [
  {
    id: "anthropic",
    name: "Anthropic",
    region: "eu",
    logo: <ClaudeLogo />,
    models: [
      { id: "claude-opus", name: "Claude Opus 5.5", kind: "chat", on: true, access: "Everyone" },
      {
        id: "claude-sonnet",
        name: "Claude Sonnet 5.5",
        kind: "chat",
        on: true,
        access: "Everyone",
      },
      { id: "claude-haiku", name: "Claude Haiku 5.5", kind: "chat", on: true, access: "Everyone" },
    ],
  },
  {
    id: "openai",
    name: "OpenAI",
    region: "eu",
    logo: <OpenAILogo />,
    models: [
      { id: "gpt-6", name: "GPT-6", kind: "chat", on: true, access: "Everyone" },
      { id: "gpt-6-mini", name: "GPT-6 mini", kind: "chat", on: true, access: "Everyone" },
      { id: "gpt-5-6", name: "GPT-5.6", kind: "chat", on: false, access: "Everyone" },
      { id: "gpt-image", name: "GPT Image 2", kind: "image", on: true, access: "Everyone" },
    ],
  },
  {
    id: "mistral",
    name: "Mistral",
    region: "eu",
    logo: <MistralLogo />,
    models: [
      { id: "mistral-large", name: "Mistral Large 3", kind: "chat", on: false, access: "Everyone" },
      {
        id: "mistral-medium",
        name: "Mistral Medium 3",
        kind: "chat",
        on: false,
        access: "Everyone",
      },
    ],
  },
  {
    id: "google",
    name: "Google",
    region: "global",
    logo: <GeminiLogo />,
    models: [
      { id: "gemini-pro", name: "Gemini 3 Pro", kind: "chat", on: true, access: "Engineering" },
      { id: "gemini-flash", name: "Gemini 3 Flash", kind: "chat", on: false, access: "Everyone" },
      { id: "imagen", name: "Imagen 5", kind: "image", on: false, access: "Everyone" },
    ],
  },
];

const accessOptions = [
  { label: "Everyone", icon: UserMultiple02Icon },
  { label: "Admins only", icon: Shield01Icon },
  { label: "Engineering", icon: UserIcon },
  { label: "Design", icon: UserIcon },
  { label: "Sales", icon: UserIcon },
];

const wheelMark: Record<string, string> = {
  anthropic: "Claude",
  openai: "ChatGPT",
  google: "Gemini",
  mistral: "Mistral",
};
const regions = [
  { id: "eu", title: "Hosted in the EU", note: "Zero data retention, data stays in Frankfurt" },
  { id: "global", title: "Global", note: "Runs where the provider runs it, mostly in the US" },
  { id: "custom", title: "Your own", note: "Models on your own endpoints" },
] as const;
type Filter = "all" | "chat" | "image" | "custom";

export type ModelSettingsScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "workspace" | "className"
> & {
  providers?: Provider[];

  defaultChat?: string;

  defaultImage?: string;
  keys?: ApiKey[];

  onSave?: (state: {
    providers: Provider[];
    defaultChat: string;
    defaultImage: string;
    keys: ApiKey[];
  }) => void;

  loading?: boolean;

  empty?: boolean;
};

const skelRegions: {
  region: (typeof regions)[number];
  providers: { name: number; models?: number[] }[];
}[] = [
  {
    region: regions[0],
    providers: [{ name: 76, models: [112, 124, 108] }, { name: 56 }, { name: 60 }],
  },
  { region: regions[1], providers: [{ name: 52 }] },
];
const skelNotes = [168, 176, 160];

const keyProvider = (key: string) =>
  /^sk-ant-/.test(key)
    ? "anthropic"
    : /^sk-/.test(key)
      ? "openai"
      : /^AIza/.test(key)
        ? "google"
        : /^[A-Za-z0-9]{32}$/.test(key)
          ? "mistral"
          : null;
const mask = (key: string) => `${key.slice(0, key.startsWith("sk-ant-") ? 7 : 3)}…${key.slice(-4)}`;
const URL_RE = /^https:\/\/[^\s/]+\.[^\s]+$/;

export function ModelSettingsScreen({
  providers: initial = providerSample,
  defaultChat = "auto",
  defaultImage = "gpt-image",
  keys: initialKeys = [],
  onSave,
  loading,
  empty,
  ...props
}: ModelSettingsScreenProps) {
  const [providers, setProviders] = useState(empty ? [] : initial);
  const [chat, setChat] = useState(empty ? "auto" : defaultChat);
  const [image, setImage] = useState(empty ? "" : defaultImage);
  const [keys, setKeys] = useState(empty ? [] : initialKeys);
  const [open, setOpen] = useState<Set<string>>(() => new Set([initial[0]?.id]));
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState<"model" | "key" | null>(null);
  const [draft, setDraft] = useState({ name: "", url: "", key: "" });

  const [wasEmpty, setWasEmpty] = useState(empty);
  if (wasEmpty !== empty) {
    setWasEmpty(empty);
    setProviders(empty ? [] : initial);
    setChat(empty ? "auto" : defaultChat);
    setImage(empty ? "" : defaultImage);
    setKeys(empty ? [] : initialKeys);
  }
  const [toast, showToast] = useToast();
  const focusBack = useFocusBack(adding);
  const searchInput = useRef<HTMLInputElement>(null);

  const save = (
    patch: Partial<{
      providers: Provider[];
      defaultChat: string;
      defaultImage: string;
      keys: ApiKey[];
    }>,
    note?: string,
  ) => {
    onSave?.({ providers, defaultChat: chat, defaultImage: image, keys, ...patch });
    if (note) showToast(note);
  };
  const all = providers.flatMap((p) => p.models.map((m) => ({ ...m, provider: p })));
  const find = (id: string) => all.find((m) => m.id === id);

  const setModel = (id: string, patch: Partial<Model>, note?: string) => {
    const next = providers.map((p) => ({
      ...p,
      models: p.models.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
    setProviders(next);

    let nextChat = chat;
    let nextImage = image;
    if (patch.on === false && id === chat) nextChat = "auto";
    if (patch.on === false && id === image)
      nextImage = next.flatMap((p) => p.models).find((m) => m.kind === "image" && m.on)?.id ?? "";
    setChat(nextChat);
    setImage(nextImage);
    const fell =
      nextChat !== chat
        ? " – default chat is Auto again"
        : nextImage !== image
          ? " – default image model changed"
          : "";
    save({ providers: next, defaultChat: nextChat, defaultImage: nextImage }, note && note + fell);
  };

  const q = query.trim().toLowerCase();
  const matches = (m: Model, p: Provider) =>
    (filter === "all" || (filter === "custom" ? m.custom : m.kind === filter && !m.custom)) &&
    (!q || m.name.toLowerCase().includes(q) || p.name.toLowerCase().includes(q));
  const toggleOpen = (id: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const closeAdd = () => {
    setAdding(null);
    setDraft({ name: "", url: "", key: "" });
  };
  const addModel = (e: FormEvent) => {
    e.preventDefault();
    const name = draft.name.trim();
    if (!name) return showToast("Give the model a name");
    if (!URL_RE.test(draft.url.trim())) return showToast("Enter an https:// endpoint");
    const model: Model = {
      id: `custom-${Date.now()}`,
      name,
      kind: "chat",
      on: true,
      access: "Admins only",
      custom: true,
    };
    const existing = providers.find((p) => p.region === "custom");
    const next = existing
      ? providers.map((p) => (p === existing ? { ...p, models: [...p.models, model] } : p))
      : [
          ...providers,
          { id: "custom", name: "Custom endpoints", region: "custom" as const, models: [model] },
        ];
    setProviders(next);
    setOpen((s) => new Set(s).add("custom"));
    if (filter !== "all" && filter !== "custom") setFilter("all");
    save({ providers: next }, `${name} added – admins can use it`);
    closeAdd();
  };
  const addKey = (e: FormEvent) => {
    e.preventDefault();
    const key = draft.key.trim();
    const provider = keyProvider(key);
    if (!provider)
      return showToast("That doesn't look like an Anthropic, OpenAI, Google or Mistral key");
    const next = [
      ...keys.filter((k) => k.provider !== provider),
      { provider, masked: mask(key), added: "Just now" },
    ];
    setKeys(next);
    save(
      { keys: next },
      `${providers.find((p) => p.id === provider)?.name ?? "Provider"} key saved`,
    );
    closeAdd();
  };

  const chatModels = all.filter((m) => m.kind === "chat" && m.on);
  const imageModels = all.filter((m) => m.kind === "image" && m.on);
  const visible = providers
    .map((p) => ({ p, models: p.models.filter((m) => matches(m, p)) }))
    .filter((g) => g.models.length > 0);

  return (
    <WorkspaceShellScreen
      active="Models"
      nav={[]}
      groups={settingsGroups}
      back={{ title: "Settings" }}
      {...props}
    >
      <div className={"ui-as-page [padding:46px_32px_56px] ui-sg ui-ss ui-sm"}>
        <h1 className={"ui-as-page-title m-0 text-[22px] leading-7 font-semibold"}>Models</h1>
        <p className={"ui-as-page-sub text-[13.5px] leading-5"}>
          Choose the models people in your workspace can use.
        </p>

        <header className={"ui-sg-head mt-9"}>
          <h2>Defaults</h2>
        </header>
        {loading ? (
          <SettingsSkeleton
            label="Loading defaults"
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
          >
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Chat model"
              note="Every new chat starts with it. People can pick their own in their preferences."
              control={<SkeletonControl className={"ui-sm-pick w-[200px]"} />}
            />
            <AutoExplainer models={[]} loading />
            <SettingsSkeletonRow
              row="ui-sg-row"
              title="Image model"
              note="Used when someone asks for a picture"
              control={<SkeletonControl className={"ui-sm-pick w-[200px]"} />}
            />
          </SettingsSkeleton>
        ) : (
          <section
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
            aria-label="Defaults"
          >
            <div
              className={
                "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sg-label grid min-w-0"}>
                <b>Chat model</b>
                <small>
                  Every new chat starts with it. People can pick their own in their preferences.
                </small>
              </span>
              <ModelPick
                label="Default chat model"
                value={chat}
                options={[
                  { id: "auto", name: "Auto", icon: SparklesIcon },
                  ...chatModels.map((m) => ({ id: m.id, name: m.name, logo: m.provider.logo })),
                ]}
                onChange={(id) => {
                  setChat(id);
                  save(
                    { defaultChat: id },
                    `New chats use ${id === "auto" ? "Auto" : find(id)?.name}`,
                  );
                }}
              />
            </div>
            {chat === "auto" && <AutoExplainer models={chatModels} />}
            <div
              className={
                "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px]"
              }
            >
              <span className={"ui-sg-label grid min-w-0"}>
                <b>Image model</b>
                <small>Used when someone asks for a picture</small>
              </span>
              <ModelPick
                label="Default image model"
                value={image}
                empty="No image model on"
                options={imageModels.map((m) => ({
                  id: m.id,
                  name: m.name,
                  logo: m.provider.logo,
                }))}
                onChange={(id) => {
                  setImage(id);
                  save({ defaultImage: id }, `Pictures use ${find(id)?.name}`);
                }}
              />
            </div>
          </section>
        )}

        <div className={"ui-sm-bar flex items-center gap-2 mt-9"}>
          <SegmentedControl
            size="sm"
            variant="tray"
            aria-label="Filter models"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "chat", label: "Chat" },
              { value: "image", label: "Image" },
              { value: "custom", label: "Custom" },
            ]}
          />
          <TextField
            ref={searchInput}
            className={"ui-sm-search flex-none w-[220px]"}
            type="search"
            prefix={<Icon icon={Search01Icon} size={15} />}
            value={query}
            placeholder="Search models…"
            aria-label="Search models"
            onChange={(e) => setQuery(e.target.value)}
            clearable
          />
          <Button
            ref={focusBack("model")}
            size="sm"
            variant="secondary"
            icon={<Icon icon={Add01Icon} size={15} />}
            aria-expanded={adding === "model"}
            disabled={loading}
            onClick={() => setAdding((a) => (a === "model" ? null : "model"))}
          >
            Custom model
          </Button>
        </div>

        {adding === "model" && (
          <form
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-sm-form grid gap-0.5 mt-3 [padding:14px_12px_12px_16px] ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
            }
            onSubmit={addModel}
            onKeyDown={(e) => e.key === "Escape" && closeAdd()}
          >
            <b>Add a custom model</b>
            <span>
              Any endpoint that speaks the OpenAI chat format works. Only admins can use it until
              you share it.
            </span>
            <div className={"ui-sm-form__fields flex items-center gap-2 mt-2.5"}>
              <TextField
                className={"ui-sg-field flex-none w-[260px]"}
                value={draft.name}
                placeholder="Name, e.g. Acme Llama"
                aria-label="Model name"
                autoFocus
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              />
              <TextField
                className={"ui-sg-field flex-none w-[260px]"}
                value={draft.url}
                placeholder="https://llm.acme.com/v1"
                aria-label="Endpoint"
                spellCheck={false}
                onChange={(e) => setDraft((d) => ({ ...d, url: e.target.value }))}
              />
              <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
                <Button size="sm" variant="secondary" type="button" onClick={closeAdd}>
                  Cancel
                </Button>
                <Button size="sm" type="submit" disabled={!draft.name.trim() || !draft.url.trim()}>
                  Add model
                </Button>
              </span>
            </div>
          </form>
        )}

        {loading && (
          <Loading label="Loading models">
            {skelRegions.map(({ region: r, providers: list }) => (
              <section key={r.id} className={"ui-sm-region mt-7"} aria-label={r.title}>
                <h3
                  className={
                    "ui-sm-region__head flex items-center gap-2 text-[13px] leading-5 font-medium"
                  }
                >
                  {r.id === "eu" ? <EuFlag /> : <Icon icon={Globe02Icon} size={15} />}
                  {r.title}
                  <small>{r.note}</small>
                </h3>
                {list.map((p, i) => (
                  <div
                    key={i}
                    className={
                      "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-sm-provider"
                    }
                    data-open={p.models ? "" : undefined}
                    data-skel=""
                  >
                    <div
                      className={
                        "ui-sm-provider__head flex items-center gap-2.5 w-full min-h-14 text-left"
                      }
                    >
                      <Skeleton width={28} height={28} radius={8} />
                      <b>
                        <SkeletonLine width={p.name} />
                      </b>
                      <Skeleton width={52} height={20} radius={999} />
                      <Icon icon={ArrowDown01Icon} size={15} />
                    </div>
                    {p.models && (
                      <div className={"ui-sm-models grid"}>
                        <div>
                          {p.models.map((w, j) => (
                            <SettingsSkeletonRow
                              key={j}
                              row="ui-sg-row"
                              className={
                                "ui-sm-model min-h-14 [box-shadow:inset_0_0.5px_0_var(--ui-shell-line)]"
                              }
                              title={<SkeletonLine width={w} />}
                              note={<SkeletonLine width={skelNotes[j]} bar={8} />}
                              control={
                                <span
                                  className={
                                    "ui-sg-control flex flex-none items-center gap-2 min-w-0"
                                  }
                                >
                                  <SkeletonControl className={"ui-sm-access w-[150px]"} />
                                  <SkeletonSwitch />
                                </span>
                              }
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </section>
            ))}
          </Loading>
        )}

        {!loading &&
          regions.map((r) => {
            const groups = visible.filter((g) => g.p.region === r.id);
            if (!groups.length) return null;
            return (
              <section key={r.id} className={"ui-sm-region mt-7"} aria-label={r.title}>
                <h3
                  className={
                    "ui-sm-region__head flex items-center gap-2 text-[13px] leading-5 font-medium"
                  }
                >
                  {r.id === "eu" ? (
                    <EuFlag />
                  ) : (
                    <Icon icon={r.id === "global" ? Globe02Icon : Key01Icon} size={15} />
                  )}
                  {r.title}
                  <small>{r.note}</small>
                </h3>
                {groups.map(({ p, models }) => {
                  const isOpen = open.has(p.id) || !!q;
                  const on = p.models.filter((m) => m.on).length;
                  return (
                    <div
                      key={p.id}
                      className={
                        "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)] ui-sm-provider"
                      }
                      data-open={isOpen || undefined}
                    >
                      <button
                        type="button"
                        className={
                          "ui-sm-provider__head flex items-center gap-2.5 w-full min-h-14 text-left"
                        }
                        aria-expanded={isOpen}
                        onClick={() => toggleOpen(p.id)}
                      >
                        <span
                          className={
                            "ui-ss-tile grid flex-none place-items-center w-7 h-7 rounded-[8px] [background:var(--ui-shell-logo-bg,_#fff)] [box-shadow:inset_0_0_0_0.5px_var(--ui-shell-line-strong),_0_1px_2px_rgba(0,_0,_0,_0.05)] [color:var(--ui-shell-muted)] ui-sm-logo"
                          }
                          aria-hidden="true"
                        >
                          {p.logo ?? <Icon icon={Key01Icon} size={15} />}
                        </span>
                        <b title={p.name}>{p.name}</b>
                        <span
                          className={
                            "ui-ss-badge flex-none rounded-full text-[11.5px] leading-[18px] font-medium"
                          }
                        >
                          {on}/{p.models.length} on
                        </span>
                        <Icon icon={ArrowDown01Icon} size={15} />
                      </button>
                      <div className={"ui-sm-models grid"} inert={!isOpen}>
                        <div>
                          {models.map((m) => (
                            <div
                              key={m.id}
                              className={
                                "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px] ui-sm-model min-h-14 [box-shadow:inset_0_0.5px_0_var(--ui-shell-line)]"
                              }
                              data-off={!m.on || undefined}
                            >
                              <span className={"ui-sg-label grid min-w-0"}>
                                <b>
                                  {m.name}
                                  {m.kind === "image" && (
                                    <span
                                      className={
                                        "ui-ss-badge flex-none rounded-full text-[11.5px] leading-[18px] font-medium"
                                      }
                                    >
                                      Image
                                    </span>
                                  )}
                                  {(m.id === chat || m.id === image) && (
                                    <span
                                      className={
                                        "ui-ss-badge flex-none rounded-full text-[11.5px] leading-[18px] font-medium"
                                      }
                                    >
                                      Default
                                    </span>
                                  )}
                                </b>
                                <small>
                                  {m.custom
                                    ? "Your endpoint"
                                    : `Hosted by ${p.name}${p.region === "eu" ? " in the EU" : ""}`}
                                </small>
                              </span>
                              <span
                                className={
                                  "ui-sg-control flex flex-none items-center gap-2 min-w-0"
                                }
                              >
                                <Select
                                  className={"ui-sm-access w-[150px]"}
                                  aria-label={`Who can use ${m.name}`}
                                  value={m.access}
                                  options={accessOptions.map((a) => ({
                                    value: a.label,
                                    label: a.label,
                                    icon: <Icon icon={a.icon} size={16} />,
                                  }))}
                                  onChange={(v) =>
                                    setModel(
                                      m.id,
                                      { access: v as typeof m.access },
                                      `${m.name}: ${v.toLowerCase()}`,
                                    )
                                  }
                                />
                                <Switch
                                  aria-label={m.name}
                                  checked={m.on}
                                  onChange={() =>
                                    setModel(
                                      m.id,
                                      { on: !m.on },
                                      `${m.name} ${m.on ? "off" : "on"}`,
                                    )
                                  }
                                />
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </section>
            );
          })}
        {!loading &&
          visible.length === 0 &&
          adding !== "model" &&
          (all.length === 0 || (filter === "custom" && !q) ? (
            <EmptyState
              icon={AiBrain01Icon}
              title={all.length === 0 ? "No models yet" : "No custom models yet"}
              text={
                all.length === 0
                  ? "Models from your providers show up here, each with who may use it."
                  : "Add a model that runs on your own endpoint."
              }
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Icon icon={Add01Icon} size={15} />}
                  onClick={() => setAdding("model")}
                >
                  Custom model
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Search01Icon}
              title="No models found"
              text={q ? `No models match “${query.trim()}”.` : "No models of this kind."}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  Clear search
                </Button>
              }
            />
          ))}

        <header className={"ui-sg-head mt-9 ui-ss-head flex items-end justify-between gap-6"}>
          <span>
            <h2>API keys</h2>
            <p>
              Bring your own key and that provider bills you directly – its usage no longer counts
              toward your plan.
            </p>
          </span>
          {adding !== "key" && (
            <Button
              ref={focusBack("key")}
              size="sm"
              variant="secondary"
              icon={<Icon icon={Add01Icon} size={15} />}
              disabled={loading}
              onClick={() => setAdding("key")}
            >
              Add key
            </Button>
          )}
        </header>
        {loading ? (
          <EmptySkeleton label="Loading API keys" title={80} text={300} action={80} />
        ) : keys.length === 0 && adding !== "key" ? (
          <EmptyState
            icon={Key02Icon}
            title="No API keys"
            text="Usage runs on your plan until you add a provider's key."
            action={
              <Button
                variant="secondary"
                size="sm"
                icon={<Icon icon={Add01Icon} size={15} />}
                onClick={() => setAdding("key")}
              >
                Add key
              </Button>
            }
          />
        ) : (
          <section
            className={
              "ui-sg-card relative mt-3 [border-radius:calc(var(--ui-radius-lg,_10px)_+_2px)] [background:var(--ui-shell-card)] [box-shadow:var(--card-shadow)]"
            }
            aria-label="API keys"
          >
            {keys.map((k) => {
              const p = providers.find((x) => x.id === k.provider);
              return (
                <div
                  key={k.provider}
                  className={
                    "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px] ui-ss-domain min-h-[52px]"
                  }
                >
                  <span className={"ui-ss-domain__name flex items-center gap-2.5 min-w-0"}>
                    <span
                      className={
                        "ui-ss-tile grid flex-none place-items-center w-7 h-7 rounded-[8px] [background:var(--ui-shell-logo-bg,_#fff)] [box-shadow:inset_0_0_0_0.5px_var(--ui-shell-line-strong),_0_1px_2px_rgba(0,_0,_0,_0.05)] [color:var(--ui-shell-muted)] ui-sm-logo"
                      }
                      aria-hidden="true"
                    >
                      {p?.logo}
                    </span>
                    <b title={p?.name}>{p?.name}</b>
                    <code className={"ui-ss-range flex-none whitespace-nowrap text-[12.5px]"}>
                      {k.masked}
                    </code>
                  </span>
                  <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
                    <span className={"ui-sm-added flex-none text-[12px] whitespace-nowrap"}>
                      {k.added}
                    </span>
                    <button
                      type="button"
                      className={
                        "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-ss-remove flex-none w-7 h-7 opacity-0 [transition:opacity_140ms_ease]"
                      }
                      aria-label={`Remove ${p?.name} key`}
                      onClick={(e) => {
                        refocusAfterRemove(e.currentTarget);
                        const next = keys.filter((x) => x !== k);
                        setKeys(next);
                        save({ keys: next }, `${p?.name} key removed`);
                      }}
                    >
                      <Icon icon={Cancel01Icon} size={14} />
                    </button>
                  </span>
                </div>
              );
            })}
            {adding === "key" && (
              <form
                className={
                  "ui-sg-row flex items-center justify-between gap-6 min-h-[60px] [padding:10px_12px_10px_16px] ui-ss-add ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
                }
                onSubmit={addKey}
                onKeyDown={(e) => e.key === "Escape" && closeAdd()}
              >
                <TextField
                  className={"ui-sg-field flex-none w-[260px]"}
                  inputClassName="ui-sm-keyfield"
                  value={draft.key}
                  placeholder="sk-ant-… or sk-…"
                  aria-label="API key"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  autoFocus
                  onChange={(e) => setDraft((d) => ({ ...d, key: e.target.value }))}
                />
                <span className={"ui-sg-control flex flex-none items-center gap-2 min-w-0"}>
                  <Button size="sm" variant="secondary" type="button" onClick={closeAdd}>
                    Cancel
                  </Button>
                  <Button size="sm" type="submit" disabled={!draft.key.trim()}>
                    Save key
                  </Button>
                </span>
              </form>
            )}
          </section>
        )}
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}

export function ModelPick({
  label,
  value,
  options,
  empty,
  onChange,
}: {
  label: string;
  value: string;
  options: { id: string; name: string; logo?: ReactNode; icon?: typeof SparklesIcon }[];
  empty?: string;
  onChange: (id: string) => void;
}) {
  return (
    <Select
      className={"ui-sm-pick w-[200px]"}
      aria-label={label}
      value={options.some((o) => o.id === value) ? value : null}
      placeholder={empty ?? "None"}
      disabled={!options.length}
      options={options.map((o) => ({
        value: o.id,
        label: o.name,
        icon: o.logo ? (
          <span className={"ui-sm-mark grid flex-none place-items-center w-[15px] h-[15px]"}>
            {o.logo}
          </span>
        ) : (
          <Icon icon={o.icon ?? SparklesIcon} size={16} />
        ),
      }))}
      onChange={onChange}
    />
  );
}

export function AutoExplainer({
  models,
  loading,
}: {
  models: (Model & { provider: Provider })[];
  loading?: boolean;
}) {
  const key = models.map((m) => m.id).join();
  const wheel = useMemo(
    () =>
      models.flatMap((m) => {
        const mark = defaultModels.find((w) => w.name === wheelMark[m.provider.id]);
        return mark ? [{ ...mark, name: m.name }] : [];
      }),

    [key],
  );
  return (
    <div
      className={
        "ui-sm-auto flex items-center gap-8 [margin:0_12px_12px_16px] [padding:18px_20px] [border-radius:var(--ui-radius-lg,_10px)] [background:var(--frame)] ui-ss-rise [animation:ui-as-rise_260ms_var(--ui-shell-ease)_both]"
      }
    >
      <div className={"ui-sm-auto__text flex-1 min-w-0"}>
        <b>How Auto works</b>
        <p>
          Auto picks the model and how long it thinks for each message – the strongest one for hard
          questions, a fast one for quick replies.
        </p>
        <ul>
          <li>
            <Icon icon={Tick02Icon} size={14} />
            The best answer for what it costs
          </li>
          <li>
            <Icon icon={Tick02Icon} size={14} />
            Only models you've turned on, hosted in the EU first
          </li>
        </ul>
      </div>
      {loading ? (
        <div
          className={
            "ui-sm-wheel flex-none w-[240px] [margin:-14px_0] ui-sm-skel-wheel grid [place-content:center_stretch] [justify-items:center] gap-[22px] h-[196px]"
          }
          data-skel=""
        >
          <Skeleton width="56%" height={8} />
          <Skeleton width="100%" height={44} radius={10} />
          <Skeleton width="56%" height={8} />
        </div>
      ) : (
        wheel.length > 0 && (
          <div className={"ui-sm-wheel flex-none w-[240px] [margin:-14px_0]"}>
            <ModelSelectionWheel
              models={wheel}
              hold={1800}
              label="The chat models Auto can pick from, turning one after another into the middle"
            />
          </div>
        )
      )}
    </div>
  );
}
