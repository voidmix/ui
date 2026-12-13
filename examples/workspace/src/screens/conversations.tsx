import { useState } from "react";
import {
  Composer,
  useConversation,
  type History,
  type Message,
} from "@voidmix/ui/agent/conversation";
import {
  AgentWorkspace,
  MessageList,
  MessageBubble,
  MessageActions,
  ThinkingIndicator,
} from "@voidmix/ui/agent/workspace";
import { StreamingMarkdown } from "@voidmix/ui/integrations/markdown";
import { Editable } from "@voidmix/ui/controls";
import { Select } from "@voidmix/ui/components/select";
import { Button } from "@voidmix/ui/components/button";
import { SettingsPage } from "@voidmix/ui/settings";
import { useVoidmix } from "@voidmix/ui/ui/voidmix-provider";
type Reply = (
  path: Message[],
  files: File[],
  signal: AbortSignal,
  model: string,
) => AsyncIterable<string>;
async function* demo(path: Message[], files: File[], signal: AbortSignal, model: string) {
  const text = path.at(-1)?.text ?? "";
  for (const word of ["**" + model + "** · ", text, "\n\n", files.map((f) => f.name).join(", ")]) {
    await new Promise((resolve) => setTimeout(resolve, 120));
    signal.throwIfAborted();
    yield word;
  }
}
const empty = (): History => ({ messages: [], head: null });
export function Conversations({ respond = demo }: { respond?: Reply }) {
  const zh = useVoidmix().locale.startsWith("zh"),
    t = (en: string, cn: string) => (zh ? cn : en);
  const [sessions, save] = useState<History[]>([empty()]),
    [selected, choose] = useState(0),
    [model, pick] = useState("Orbit");
  const { history, path, send, pending, edit, regenerate, stop, error, branch } = useConversation({
    value: sessions[selected],
    onChange: (next) => save((old) => old.map((item, i) => (i === selected ? next : item))),
    respond: (path, files, signal) => respond(path, files, signal, model),
  });
  const title = t("Conversations", "会话");
  const leaves = history.messages.filter((m) => !history.messages.some((o) => o.parent === m.id));
  return (
    <SettingsPage
      title={title}
      description={t(
        "Local streaming demo. Messages stay in this page until you leave.",
        "本地流式示例。离开页面后会话将清空。",
      )}
    >
      <AgentWorkspace
        className="h-[clamp(32rem,75dvh,58rem)]"
        header={
          <div className="flex flex-wrap items-center gap-2 py-4">
            <Select
              aria-label={title}
              size="sm"
              disabled={pending}
              value={String(selected)}
              options={sessions.map((s, i) => ({
                label:
                  i +
                  1 +
                  " · " +
                  (s.messages[0]?.text?.slice(0, 24) || t("New conversation", "新会话")),
                value: String(i),
              }))}
              onChange={(v) => choose(Number(v))}
            />
            <Button
              disabled={pending}
              onClick={() => {
                save([...sessions, empty()]);
                choose(sessions.length);
              }}
            >
              {t("New conversation", "新会话")}
            </Button>
            <Select
              aria-label={t("Model", "模型")}
              size="sm"
              options={["Orbit", "Nova"].map((value) => ({ value, label: value }))}
              value={model}
              onChange={pick}
              disabled={pending}
            />
            {leaves.length > 1 && (
              <Select
                aria-label={t("Branch", "分支")}
                size="sm"
                disabled={pending}
                value={history.head}
                options={leaves.map((m, i) => ({
                  label: t("Branch ", "分支 ") + (i + 1),
                  value: m.id,
                }))}
                onChange={branch}
              />
            )}
          </div>
        }
        composer={
          <div className="space-y-2">
            {" "}
            {pending && (
              <Button variant="outline" onClick={stop}>
                {t("Stop", "停止")}
              </Button>
            )}
            {!!error && (
              <p role="alert">
                {t("Response interrupted. Retry your message.", "回答中断，请重试。")}
              </p>
            )}
            <Composer
              key={selected}
              disabled={pending}
              suggestions={["@reviewer", "@designer", "/summarize", "/plan"]}
              onSend={(payload) => send(payload)}
            />
          </div>
        }
      >
        <MessageList key={selected} label={title}>
          {path.map((m) => (
            <MessageBubble key={m.id} role={m.role}>
              <strong>{m.role === "user" ? t("You", "你") : t("Assistant", "助手")}</strong>
              {m.role === "user" ? (
                <Editable
                  label={t("Edit and fork", "编辑并创建分支")}
                  value={m.text}
                  disabled={pending}
                  onSave={async (text) => {
                    if (!text.trim() || !(await edit(m.id, { text, files: [] }))) throw Error();
                  }}
                />
              ) : (
                <StreamingMarkdown links="text">{m.text}</StreamingMarkdown>
              )}
              {m.attachments?.map((name, i) => (
                <span key={i} className="text-muted-foreground">
                  {name}
                </span>
              ))}
              {m.role === "assistant" && (
                <MessageActions>
                  <Button
                    variant="ghost"
                    className="justify-self-start"
                    disabled={pending}
                    onClick={() => void regenerate(m.id)}
                  >
                    {t("Regenerate", "重新生成")}
                  </Button>
                </MessageActions>
              )}
            </MessageBubble>
          ))}
          {pending && !path.at(-1)?.text && <ThinkingIndicator target={model} />}
        </MessageList>
      </AgentWorkspace>
    </SettingsPage>
  );
}
