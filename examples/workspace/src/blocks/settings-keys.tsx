import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { TextField } from "@voidmix/ui/components/text-field";
import { AlertDialog } from "@voidmix/ui/components/dialog";
import { SettingsPage, SettingsSection } from "@voidmix/ui/settings";
import { useVoidmix } from "@voidmix/ui/ui/voidmix-provider";

export type KeyInfo = { id: string; label: string; created: number };
export function AccessKeys({
  keys,
  issue,
  revoke,
}: {
  keys: KeyInfo[];
  issue: (label: string) => Promise<string>;
  revoke: (id: string) => Promise<void>;
}) {
  const { locale, formatDate } = useVoidmix();
  const t = (en: string, cn: string) => (locale.startsWith("zh") ? cn : en);
  const [label, setLabel] = useState("");
  const [token, showToken] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <SettingsPage
      title={t("API keys", "API 密钥")}
      description={t(
        "Demo keys work only as examples. Never enter a live secret.",
        "仅用于演示，请勿输入真实凭据。",
      )}
    >
      <SettingsSection title={t("Create a key", "创建密钥")}>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (pending || !label.trim()) return;
            setPending(true);
            setError("");
            showToken("");
            try {
              showToken(await issue(label.trim()));
              setLabel("");
            } catch {
              setError(t("Could not create key.", "创建失败。"));
            } finally {
              setPending(false);
            }
          }}
        >
          <TextField
            className="grow"
            label={t("Key name", "密钥名称")}
            value={label}
            maxLength={50}
            disabled={pending}
            onChange={(e) => setLabel(e.currentTarget.value)}
          />
          <Button matchField type="submit" disabled={!label.trim()} loading={pending}>
            {t("Create key", "创建密钥")}
          </Button>
        </form>
        {token && (
          <div className="mt-4 flex flex-wrap items-end gap-2">
            <TextField
              className="grow"
              label={t("Copy now. This value is shown once.", "请立即复制，只显示一次。")}
              copyable
              value={token}
              readOnly
            />
            <Button variant="outline" matchField onClick={() => showToken("")}>
              {t("Hide", "隐藏")}
            </Button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </SettingsSection>
      <SettingsSection title={t("Active keys", "有效密钥")}>
        {!keys.length && (
          <p className="text-sm text-muted-foreground">{t("No active keys", "暂无密钥")}</p>
        )}
        {keys.map((k) => (
          <div
            key={k.id}
            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
          >
            <div className="wrap-anywhere">
              {k.label}
              <p className="text-xs text-muted-foreground">
                {formatDate(k.created)} · …{k.id.slice(-6)}
              </p>
            </div>
            <AlertDialog
              title={t("Revoke key?", "撤销密钥？")}
              description={k.label}
              danger
              confirmLabel={t("Revoke", "撤销")}
              cancelLabel={t("Cancel", "取消")}
              trigger={<Button variant="outline">{t("Revoke", "撤销")}</Button>}
              onConfirm={async () => {
                await revoke(k.id);
                showToken("");
              }}
            />
          </div>
        ))}
      </SettingsSection>
    </SettingsPage>
  );
}
