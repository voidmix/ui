import { useState } from "react";
import { useAgentRun, type RunTransport } from "@voidmix/ui/agent/run";
import { ApprovalCard } from "@voidmix/ui/components/approval-card";
import { TextArea } from "@voidmix/ui/components/text-area";
import { Button } from "@voidmix/ui/components/button";
import { SettingsPage, SettingsSection } from "@voidmix/ui/settings";
import { useVoidmix } from "@voidmix/ui/ui/voidmix-provider";

export function AgentInbox({ name, transport }: { name: string; transport: RunTransport }) {
  const { locale } = useVoidmix();
  const t = (en: string, cn: string) => (locale.startsWith("zh") ? cn : en);
  const { state, send, retry, decide, stop } = useAgentRun(transport);
  const [draft, edit] = useState("");
  const locked = state.status === "running" || state.status === "waiting";
  const approval = state.approval;
  const statuses = {
    idle: t("Ready", "就绪"),
    running: t("Running", "执行中"),
    waiting: t("Waiting for approval", "等待审批"),
    done: t("Finished", "已完成"),
    stopped: t("Stopped", "已停止"),
    failed: t("Failed", "失败"),
  };
  return (
    <SettingsPage
      title={name}
      description={t(
        "Local simulation. Requests and decisions stay in this tab.",
        "本地模拟，任务和决策仅保留在当前标签页。",
      )}
      actions={
        <span role="status" className="text-sm">
          {statuses[state.status]}
        </span>
      }
    >
      {state.prompt && (
        <SettingsSection title={state.prompt}>
          <p className="whitespace-pre-wrap wrap-anywhere">{state.text}</p>
          <ul className="my-3 divide-y divide-border">
            {state.tools.map((tool) => (
              <li
                key={tool.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  {tool.name}
                  <div className="text-muted-foreground">{tool.detail}</div>
                </div>
                {statuses[tool.status]}
              </li>
            ))}
          </ul>
          {approval && (
            <ApprovalCard
              key={approval.requestId}
              title={approval.title}
              description={approval.description}
              status="pending"
              allowAlways={false}
              onApprove={() => decide(approval.requestId, true)}
              onDeny={() => void decide(approval.requestId, false)}
            />
          )}
          {state.error && (
            <p role="alert" className="text-destructive">
              {state.error}{" "}
              <Button variant="outline" onClick={() => void retry()}>
                {t("Retry", "重试")}
              </Button>
            </p>
          )}
          {locked && (
            <Button variant="outline" className="mt-4" onClick={stop}>
              {t("Stop", "停止")}
            </Button>
          )}
        </SettingsSection>
      )}
      <form
        className="grid gap-3 py-6"
        onSubmit={async (e) => {
          e.preventDefault();
          const prompt = draft;
          if (await send(prompt)) edit((current) => (current === prompt ? "" : current));
        }}
      >
        <TextArea
          label={t("Task", "任务")}
          value={draft}
          onChange={(e) => edit(e.currentTarget.value)}
          placeholder={t("Prepare a weekly activity summary", "生成本周活动摘要")}
        />
        <Button className="justify-self-start" disabled={locked || !draft.trim()} type="submit">
          {t("Run task", "执行任务")}
        </Button>
      </form>
    </SettingsPage>
  );
}
