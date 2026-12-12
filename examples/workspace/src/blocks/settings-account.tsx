import { useEffect, useState } from "react";
import { useStore } from "@tanstack/react-form";
import { z } from "zod";
import { AppForm, useAppForm } from "@voidmix/ui/integrations/tanstack-form/extended";
import { serverValidation } from "@voidmix/ui/integrations/tanstack-form/advanced";
import {
  SettingsPage,
  SettingsRow,
  SettingsSection,
  SettingsSaveBar,
  useUnsavedChanges,
} from "@voidmix/ui/settings";
import { useVoidmix } from "@voidmix/ui/ui/voidmix-provider";

export type Account = {
  workspace: string;
  slug: string;
  description: string;
  timezone: string;
  name: string;
  email: string;
  digest: boolean;
  alerts: boolean;
};
export type AccountPage = "workspace" | "profile" | "notifications";
export function AccountSettings({
  page,
  initial,
  save,
  onDirty,
  checkSlug,
}: {
  page: AccountPage;
  initial: Account;
  save: (value: Account) => Promise<void>;
  onDirty?: (dirty: boolean) => void;
  checkSlug: (slug: string, signal: AbortSignal) => Promise<boolean>;
}) {
  const zh = useVoidmix().locale.startsWith("zh");
  const t = (en: string, cn: string) => (zh ? cn : en);
  const [saved, setSaved] = useState(false);
  const form = useAppForm({
    defaultValues: initial,
    validators: {
      onSubmitAsync: serverValidation<Account>(async (value, signal) => {
        if (page === "workspace" && !(await checkSlug(value.slug, signal)))
          return { slug: t("This address is taken. Choose another.", "此地址已被占用，请更换。") };
      }),
    },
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
  const required = z.string().trim().min(1, t("Enter a name.", "请输入名称。"));
  const title = {
    workspace: t("Workspace settings", "工作区设置"),
    profile: t("Your profile", "个人资料"),
    notifications: t("Notifications", "通知"),
  }[page];
  return (
    <SettingsPage
      title={title}
      description={
        page === "workspace"
          ? t(
              "Manage how your team finds and recognizes this workspace.",
              "管理团队看到的工作区名称、地址与时区。",
            )
          : undefined
      }
    >
      <AppForm
        form={form}
        submitError={t(
          "Could not save. Check browser storage and try again.",
          "保存失败，请检查浏览器存储后重试。",
        )}
      >
        <fieldset disabled={pending} className="min-w-0">
          {page === "workspace" && (
            <>
              <SettingsSection title={t("Identity", "基本信息")}>
                <SettingsRow
                  label={t("Workspace name", "工作区名称")}
                  htmlFor="workspace-name"
                  description={t("Shown in navigation and invitations.", "显示在导航栏和邀请中。")}
                >
                  <form.AppField name="workspace" validators={{ onChange: required }}>
                    {(f) => <f.TextField id="workspace-name" maxLength={60} />}
                  </form.AppField>
                </SettingsRow>
                <SettingsRow
                  label={t("Workspace address", "工作区地址")}
                  htmlFor="address"
                  description={t(
                    "Use lowercase letters, numbers and hyphens.",
                    "使用小写字母、数字和短横线。",
                  )}
                >
                  <form.AppField
                    name="slug"
                    validators={{
                      onChange: z
                        .string()
                        .regex(
                          /^[a-z0-9]+(-[a-z0-9]+)*$/,
                          t("Enter a valid address.", "地址格式不正确。"),
                        ),
                    }}
                  >
                    {(f) => (
                      <f.TextField
                        id="address"
                        prefix={<span dir="ltr">orbit.test/</span>}
                        maxLength={42}
                      />
                    )}
                  </form.AppField>
                </SettingsRow>
                <SettingsRow
                  label={t("Description", "简介")}
                  htmlFor="description"
                  description={t(
                    "Help new teammates understand your work.",
                    "让新成员了解团队的工作。",
                  )}
                >
                  <form.AppField name="description">
                    {(f) => <f.TextArea id="description" minRows={3} maxLength={240} counter />}
                  </form.AppField>
                </SettingsRow>
              </SettingsSection>
              <SettingsSection title={t("Regional preferences", "区域偏好")}>
                <SettingsRow
                  label={t("Time zone", "时区")}
                  htmlFor="timezone"
                  description={t(
                    "Used for activity and approval timestamps.",
                    "用于活动记录和审批时间。",
                  )}
                >
                  <form.AppField name="timezone">
                    {(f) => (
                      <f.Select
                        id="timezone"
                        options={[
                          "UTC",
                          "America/New_York",
                          "Europe/London",
                          "Asia/Shanghai",
                          "Asia/Tokyo",
                        ].map((value) => ({ value, label: value.replaceAll("_", " ") }))}
                      />
                    )}
                  </form.AppField>
                </SettingsRow>
              </SettingsSection>
            </>
          )}
          {page === "profile" && (
            <SettingsSection title={t("Contact details", "联系方式")}>
              <SettingsRow label={t("Display name", "显示名称")} htmlFor="profile-name">
                <form.AppField name="name" validators={{ onChange: required }}>
                  {(f) => <f.TextField id="profile-name" autoComplete="name" />}
                </form.AppField>
              </SettingsRow>
              <SettingsRow label={t("Email", "邮箱")} htmlFor="email">
                <form.AppField
                  name="email"
                  validators={{ onChange: z.email(t("Enter a valid email.", "请输入有效邮箱。")) }}
                >
                  {(f) => <f.TextField type="email" id="email" autoComplete="email" />}
                </form.AppField>
              </SettingsRow>
            </SettingsSection>
          )}
          {page === "notifications" && (
            <SettingsSection title={t("Email preferences", "邮件偏好")} description={initial.email}>
              <form.AppField name="digest">
                {(f) => (
                  <f.Switch
                    className="block py-3"
                    placement="end"
                    label={t("Weekly activity digest", "每周活动摘要")}
                  />
                )}
              </form.AppField>
              <form.AppField name="alerts">
                {(f) => (
                  <f.Switch
                    className="block py-3"
                    placement="end"
                    label={t("Approval requests", "审批请求")}
                  />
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
