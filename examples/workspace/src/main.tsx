import "./styles.css";
import { preset } from "./preset";
import { Code2, MessagesSquare, Workflow, Wallet } from "lucide-react";
const Conversations = lazy(() =>
  import("./screens/conversations").then((m) => ({ default: m.Conversations })),
);
const Workflows = lazy(() => import("./screens/workflows").then((m) => ({ default: m.Workflows })));
const Developer = lazy(() => import("./screens/developer").then((m) => ({ default: m.Developer })));
const Subscription = lazy(() =>
  import("./screens/subscription").then((m) => ({ default: m.Subscription })),
);
const Login = lazy(() =>
  import("@voidmix/ui/blocks/auth-card").then((m) => ({ default: m.AuthCard })),
);
const presets: Record<string, string[]> = {
  saas: ["workspace", "members", "billing", "profile", "notifications", "keys", "appearance"],
  admin: ["members", "projects", "workspace", "keys", "appearance"],
  agent: ["inbox", "workflow", "chat", "models", "servers", "agent", "appearance"],
  chat: ["chat", "models", "appearance"],
  projects: ["projects", "members", "appearance"],
  developer: ["developer", "keys", "servers", "appearance"],
};
import { lazy, Suspense, useEffect, useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  ListChecks,
  Bot,
  Boxes,
  Bell,
  Building2,
  Clock3,
  Cpu,
  Inbox,
  KeyRound,
  Moon,
  Palette,
  Sun,
  User,
  Users,
} from "lucide-react";
import { VoidmixProvider } from "@voidmix/ui/ui/voidmix-provider";
import { ApplicationShell } from "@voidmix/ui/application-shell";
import { SettingsPage, SettingsSection, SettingsRow } from "@voidmix/ui/settings";
import { Button } from "@voidmix/ui/components/button";
import { Select } from "@voidmix/ui/components/select";
import { Switch } from "@voidmix/ui/components/switch";
import { AlertDialog } from "@voidmix/ui/components/dialog";
import type { KeyInfo } from "./blocks/settings-keys";
import { account, config, load, store, checkSlug, directory, reviewer } from "./demo";

const Projects = lazy(() => import("./screens/projects").then((m) => ({ default: m.Projects })));
const AccountSettings = lazy(() =>
  import("./blocks/settings-account").then((module) => ({ default: module.AccountSettings })),
);
const AgentSettings = lazy(() =>
  import("./blocks/settings-agent").then((module) => ({ default: module.AgentSettings })),
);
const AccessKeys = lazy(() =>
  import("./blocks/settings-keys").then((module) => ({ default: module.AccessKeys })),
);
const TeamDirectory = lazy(() =>
  import("./screens/team-directory").then((module) => ({ default: module.TeamDirectory })),
);
const AgentInbox = lazy(() =>
  import("./screens/agent-inbox").then((module) => ({ default: module.AgentInbox })),
);

const embedded = window.parent !== window && new URLSearchParams(location.search).has("studio");
const defaults = {
  mode: "light",
  palette: "default",
  compact: false,
  rtl: false,
  locale: "en-US",
  radius: "8",
};
function Workspace() {
  const [preferences, setPreferences] = useState(() => load("preferences", defaults));
  const [profile, setProfile] = useState(() => load("account", account));
  const [settings, setSettings] = useState(() => load("config", config));
  const [keys, setKeys] = useState<KeyInfo[]>(() => load("keys", []));
  const [dirty, setDirty] = useState(false);
  const [destination, request] = useState("");
  const [storageError, setStorageError] = useState(false);
  const { mode, locale, palette, compact, rtl, radius } = preferences;
  const zh = locale === "zh-CN",
    dark = mode === "dark";
  const t = (en: string, cn: string) => (zh ? cn : en);
  const source = useMemo(directory, []);
  const transport = useMemo(() => reviewer(zh), [zh]);
  const personal = t("Personal", "个人"),
    team = t("Workspace", "工作区"),
    automation = t("Automation", "自动化");
  const pages = [
    { id: "profile", label: t("Profile", "个人资料"), icon: <User />, group: personal },
    { id: "notifications", label: t("Notifications", "通知"), icon: <Bell />, group: personal },
    { id: "appearance", label: t("Appearance", "外观"), icon: <Palette />, group: personal },
    { id: "workspace", label: t("General", "常规"), icon: <Building2 />, group: team },
    { id: "projects", label: t("Projects", "项目"), icon: <ListChecks />, group: team },
    { id: "members", label: t("Members", "成员"), icon: <Users />, group: team },
    { id: "keys", label: t("API keys", "API 密钥"), icon: <KeyRound />, group: team },
    { id: "models", label: t("Model provider", "模型提供商"), icon: <Cpu />, group: automation },
    { id: "servers", label: t("MCP servers", "MCP 服务"), icon: <Boxes />, group: automation },
    { id: "agent", label: t("Agent settings", "智能体设置"), icon: <Bot />, group: automation },
    { id: "inbox", label: t("Approval inbox", "审批收件箱"), icon: <Inbox />, group: automation },
    { id: "billing", label: t("Subscription", "订阅"), icon: <Wallet />, group: team },
    { id: "chat", label: t("Conversations", "会话"), icon: <MessagesSquare />, group: automation },
    { id: "workflow", label: t("Workflows", "工作流"), icon: <Workflow />, group: automation },
    {
      id: "developer",
      label: t("Developer tools", "开发工具"),
      icon: <Code2 />,
      group: automation,
    },
  ];
  const menu = presets[preset];
  const items = menu ? menu.map((id) => pages.find((p) => p.id === id)!) : pages;
  const [page, setPage] = useState(
    () => items.find((i) => i.id === location.hash.slice(1))?.id ?? menu?.[0] ?? "workspace",
  );
  function go(id: string) {
    setDirty(false);
    setPage(id);
    request("");
    history.replaceState(history.state, "", "#" + id);
    window.scrollTo(0, 0);
  }
  function update(change: Partial<typeof defaults>) {
    const next = { ...preferences, ...change };
    setPreferences(next);
    try {
      store("preferences", next);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }
  useEffect(() => {
    const html = document.documentElement;
    html.lang = locale;
    html.dir = rtl ? "rtl" : "ltr";
    if (embedded) return;
    html.dataset.theme = mode;
    html.dataset.palette = palette;
    html.style.setProperty("--radius-control", radius + "px");
    html.style.setProperty("--radius-panel", Number(radius) + 4 + "px");
  }, [preferences]);
  const brand = (
    <>
      <span className="grid size-8 shrink-0 place-items-center rounded-control bg-primary text-primary-foreground">
        <Clock3 size={19} />
      </span>
      <span className="truncate">{profile.workspace}</span>
    </>
  );
  return (
    <VoidmixProvider locale={locale} dir={rtl ? "rtl" : "ltr"} timeZone={profile.timezone}>
      <ApplicationShell
        brand={brand}
        items={embedded ? items.filter((i) => i.id !== "appearance") : items}
        value={page}
        density={!embedded && compact ? "compact" : "comfortable"}
        onNavigate={(id) => (dirty ? request(id) : go(id))}
        footer={
          <div className="flex items-center gap-2 text-sm">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent font-semibold text-accent-foreground">
              {profile.name[0]}
            </span>
            <div className="truncate">
              {profile.name}
              <div className="truncate text-xs text-muted-foreground">{profile.email}</div>
            </div>
          </div>
        }
        actions={
          <>
            <Button
              variant="ghost"
              aria-label={t("中文 · Change language", "English · 切换语言")}
              onClick={() => update({ locale: zh ? "en-US" : "zh-CN" })}
            >
              {zh ? "English" : "中文"}
            </Button>
            {!embedded && (
              <Button
                variant="outline"
                aria-label={dark ? t("Light mode", "浅色模式") : t("Dark mode", "深色模式")}
                onClick={() => update({ mode: dark ? "light" : "dark" })}
              >
                {dark ? <Sun size={15} /> : <Moon size={15} />}
              </Button>
            )}
          </>
        }
      >
        {storageError && (
          <p role="alert">{t("Preferences could not be saved.", "偏好保存失败。")}</p>
        )}
        <Suspense fallback={<p role="status">{t("Loading…", "加载中…")}</p>}>
          {page === "workspace" || page === "profile" || page === "notifications" ? (
            <AccountSettings
              page={page}
              initial={profile}
              onDirty={setDirty}
              checkSlug={checkSlug}
              save={async (value) => {
                store("account", value);
                setProfile(value);
              }}
            />
          ) : page === "agent" || page === "servers" || page === "models" ? (
            <AgentSettings
              page={page}
              initial={settings}
              onDirty={setDirty}
              save={async (value) => {
                store("config", value);
                setSettings(value);
              }}
            />
          ) : page === "projects" ? (
            <Projects
              save={async (rows) => localStorage.setItem("demo.tasks", JSON.stringify(rows))}
            />
          ) : page === "members" ? (
            <TeamDirectory source={source} />
          ) : page === "keys" ? (
            <AccessKeys
              keys={keys}
              issue={async (label) => {
                const id = crypto.randomUUID();
                const next = [...keys, { id, label, created: Date.now() }];
                store("keys", next);
                setKeys(next);
                return "demo_" + id;
              }}
              revoke={async (id) => {
                const next = keys.filter((k) => k.id !== id);
                store("keys", next);
                setKeys(next);
              }}
            />
          ) : page === "chat" ? (
            <Conversations />
          ) : page === "workflow" ? (
            <Workflows />
          ) : page === "billing" ? (
            <Subscription />
          ) : page === "developer" ? (
            <Developer dark={dark} />
          ) : page === "inbox" ? (
            <AgentInbox name={settings.agent} transport={transport} />
          ) : (
            <SettingsPage
              title={t("Appearance", "外观")}
              description={t(
                "Preview the theme across all pages. Preferences stay in this browser.",
                "即时预览整个应用，偏好仅保存在此浏览器。",
              )}
            >
              <SettingsSection title={t("Theme", "主题")}>
                <SettingsRow htmlFor="palette" label={t("Color palette", "配色")}>
                  <Select
                    id="palette"
                    value={palette}
                    onChange={(palette) => update({ palette })}
                    options={[
                      { value: "default", label: t("Studio", "默认") },
                      { value: "lagoon", label: t("Lagoon", "潟湖") },
                      { value: "iris", label: t("Iris", "鸢尾") },
                    ]}
                  />
                </SettingsRow>
                <SettingsRow htmlFor="radius" label={t("Corner radius", "圆角")}>
                  <Select
                    id="radius"
                    value={radius}
                    onChange={(radius) => update({ radius })}
                    options={["0", "4", "8", "12", "16"].map((value) => ({
                      label: value + " px",
                      value,
                    }))}
                  />
                </SettingsRow>
                <Switch
                  className="block py-4"
                  placement="end"
                  checked={compact}
                  onChange={(e) => update({ compact: e.currentTarget.checked })}
                  label={t("Compact controls", "紧凑控件")}
                />
                <Switch
                  className="block py-4"
                  placement="end"
                  checked={rtl}
                  onChange={(e) => update({ rtl: e.currentTarget.checked })}
                  label={t("Right-to-left layout", "从右向左布局")}
                />
                <Button variant="outline" onClick={() => update(defaults)}>
                  {t("Restore defaults", "恢复默认值")}
                </Button>
              </SettingsSection>
            </SettingsPage>
          )}
        </Suspense>
      </ApplicationShell>
      <AlertDialog
        open={!!destination}
        onOpenChange={(open) => {
          if (!open) request("");
        }}
        danger
        title={t("Discard unsaved changes?", "放弃未保存的更改？")}
        description={t(
          "Your edits will be lost if you leave this page.",
          "离开当前页面会丢失修改。",
        )}
        confirmLabel={t("Discard and leave", "放弃并离开")}
        cancelLabel={t("Keep editing", "继续编辑")}
        onConfirm={() => go(destination)}
      />
    </VoidmixProvider>
  );
}
function Starter() {
  const [ready, enter] = useState(preset !== "saas");
  return ready ? (
    <Workspace />
  ) : (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <p className="p-4 text-center text-sm">Sample sign-in. Use fictional details only.</p>
      <Login
        variant="card"
        providers={[]}
        brand="Orbit Studio"
        defaultMode="magic"
        onSubmit={() => enter(true)}
      />
    </Suspense>
  );
}
createRoot(document.getElementById("root")!).render(<Starter />);
