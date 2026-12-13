import { useState, useEffect } from "react";
import { useStore } from "@tanstack/react-form";
import { z } from "zod";
import { AppForm, useAppForm } from "@voidmix/ui/integrations/tanstack-form/extended";
import { FieldArray } from "@voidmix/ui/integrations/tanstack-form/advanced";
import {
  SettingsPage,
  SettingsRow,
  SettingsSection,
  SettingsSaveBar,
  useUnsavedChanges,
} from "@voidmix/ui/settings";
import { useVoidmix } from "@voidmix/ui/ui/voidmix-provider";

export type Endpoint = { id: string; name: string; url: string };
export type Config = {
  agent: string;
  model: string;
  provider: string;
  baseUrl: string;
  skills: string[];
  servers: Endpoint[];
};
export type ConfigPage = "models" | "agent" | "servers";
export function AgentSettings({
  page,
  initial,
  save,
  onDirty,
}: {
  page: ConfigPage;
  initial: Config;
  save: (value: Config) => Promise<void>;
  onDirty?: (dirty: boolean) => void;
}) {
  const zh = useVoidmix().locale.startsWith("zh");
  const t = (en: string, cn: string) => (zh ? cn : en);
  const [saved, setSaved] = useState(false);
  const form = useAppForm({
    defaultValues: initial,
    onSubmit: async ({ value, formApi }) => {
      await save(value);
      formApi.reset(value);
      setSaved(true);
    },
  });
  const dirty = useStore(form.store, (s) => !s.isDefaultValue);
  const pending = useStore(form.store, (s) => s.isSubmitting);
  useUnsavedChanges(dirty);
  useEffect(() => {
    onDirty?.(dirty);
    if (dirty) setSaved(false);
  }, [dirty, onDirty]);
  const required = z.string().trim().min(1, t("Enter a value.", "请填写此项。"));
  const url = z.url({
    protocol: /^https$/,
    error: t("Enter an HTTPS URL.", "请使用 HTTPS 地址。"),
  });
  return (
    <SettingsPage
      title={
        {
          agent: t("Agent settings", "智能体设置"),
          models: t("Model provider", "模型提供商"),
          servers: t("MCP servers", "MCP 服务"),
        }[page]
      }
      description={t(
        "Saved in this browser. No external services are contacted.",
        "保存在此浏览器中，不会连接外部服务。",
      )}
    >
      <AppForm form={form}>
        <fieldset disabled={pending} className="min-w-0">
          {page === "models" && (
            <SettingsSection title={t("Connection", "连接")}>
              <SettingsRow label={t("Provider name", "服务商")} htmlFor="provider">
                <form.AppField name="provider" validators={{ onChange: required }}>
                  {(f) => <f.TextField id="provider" />}
                </form.AppField>
              </SettingsRow>
              <SettingsRow label={t("Base URL", "服务地址")} htmlFor="url">
                <form.AppField name="baseUrl" validators={{ onChange: url }}>
                  {(f) => <f.TextField id="url" type="url" dir="ltr" />}
                </form.AppField>
              </SettingsRow>
              <SettingsRow label={t("Model ID", "模型标识")} htmlFor="model">
                <form.AppField name="model" validators={{ onChange: required }}>
                  {(f) => <f.TextField id="model" />}
                </form.AppField>
              </SettingsRow>
            </SettingsSection>
          )}
          {page === "agent" && (
            <SettingsSection
              title={t("Reviewer", "审核助手")}
              description={initial.provider + " / " + initial.model}
            >
              <SettingsRow label={t("Agent name", "智能体名称")} htmlFor="agent">
                <form.AppField name="agent" validators={{ onChange: required }}>
                  {(f) => <f.TextField id="agent" />}
                </form.AppField>
              </SettingsRow>
              <SettingsRow label={t("Skills", "技能")}>
                <form.AppField name="skills">
                  {(f) => (
                    <f.Combobox
                      placeholder={t("Find skills", "搜索技能")}
                      options={[
                        { value: "summarize", label: t("Summarize", "总结") },
                        { value: "review", label: t("Review", "审核") },
                        { value: "organize", label: t("Organize", "整理") },
                      ]}
                    />
                  )}
                </form.AppField>
              </SettingsRow>
            </SettingsSection>
          )}
          {page === "servers" && (
            <SettingsSection
              title={t("Connections", "连接")}
              description={t(
                "Add up to eight named endpoints. Keep credentials out of URLs.",
                "最多添加八个服务，地址中请勿包含凭据。",
              )}
            >
              <form.AppField name="servers" mode="array">
                {() => (
                  <FieldArray<Endpoint>
                    label={t("Server list", "服务列表")}
                    max={8}
                    getKey={(item) => item.id}
                    create={() => ({ id: crypto.randomUUID(), name: "", url: "" })}
                    addLabel={t("Add server", "添加服务")}
                  >
                    {(i, row) => (
                      <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
                        <form.AppField
                          name={`servers[${i}].name`}
                          validators={{ onChange: required }}
                        >
                          {(f) => <f.TextField label={t("Name", "名称") + " " + (i + 1)} />}
                        </form.AppField>
                        <form.AppField
                          name={`servers[${i}].url`}
                          validators={{
                            onChangeAsync: async ({ value, signal }) => {
                              // The demo stays offline. A host may replace the delay with an endpoint check.
                              await new Promise((resolve) => setTimeout(resolve, 180));
                              const current = form.state.values.servers;
                              if (
                                signal.aborted ||
                                current[i]?.id !== row.id ||
                                current[i].url !== value
                              )
                                return;
                              if (
                                current.some(
                                  (server) => server.id !== row.id && server.url === value,
                                )
                              )
                                return t("Duplicate endpoint.", "服务地址重复。");
                            },
                            onChange: url.refine(
                              (v) => {
                                try {
                                  const parsed = new URL(v);
                                  return !(
                                    parsed.username ||
                                    parsed.password ||
                                    parsed.search ||
                                    parsed.hash
                                  );
                                } catch {
                                  return false;
                                }
                              },
                              t(
                                "Remove credentials, query and fragment.",
                                "请移除凭据、查询参数和片段。",
                              ),
                            ),
                          }}
                        >
                          {(f) => (
                            <f.TextField
                              label={t("Endpoint", "服务地址") + " " + (i + 1)}
                              placeholder="https://example.org/mcp"
                              dir="ltr"
                            />
                          )}
                        </form.AppField>
                      </div>
                    )}
                  </FieldArray>
                )}
              </form.AppField>
            </SettingsSection>
          )}
        </fieldset>
        <SettingsSaveBar
          dirty={dirty}
          pending={pending}
          status={saved && !dirty ? t("Changes saved", "已保存") : undefined}
        />
      </AppForm>
    </SettingsPage>
  );
}
