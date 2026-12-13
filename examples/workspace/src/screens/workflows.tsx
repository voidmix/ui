import { useRef, useEffect, useState } from "react";
import { FlowBuilder, type FlowStep } from "@voidmix/ui/components/flow-builder";
import { executeWorkflow, replay, type WorkflowEvent } from "@voidmix/ui/agent/workflow";
import { Slider } from "@voidmix/ui/controls";
import { Switch } from "@voidmix/ui/components/switch";
import { SettingsPage } from "@voidmix/ui/settings";
import { useVoidmix } from "@voidmix/ui/ui/voidmix-provider";
export function Workflows() {
  const zh = useVoidmix().locale.startsWith("zh"),
    t = (en: string, cn: string) => (zh ? cn : en);
  const [steps, set] = useState<FlowStep[]>([
    { id: "start", kind: "trigger", title: t("New request", "收到请求") },
    { id: "review", kind: "agent", title: t("Review changes", "检查变更") },
    {
      id: "branch",
      kind: "branch",
      title: t("Needs approval?", "需要审批？"),
      paths: [
        {
          id: "yes",
          label: t("Yes", "是"),
          steps: [{ id: "ask", kind: "wait", title: t("Request approval", "请求审批") }],
        },
        {
          id: "no",
          label: t("No", "否"),
          steps: [{ id: "pass", kind: "action", title: t("Save draft", "保存草稿") }],
        },
      ],
    },
  ]);
  const [approve, toggle] = useState(true),
    [events, log] = useState<WorkflowEvent[]>([]),
    [pos, seek] = useState<number | null>(null),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function run() {
    if (active.current) return;
    const ctrl = new AbortController();
    active.current = ctrl;
    lock(true);
    log([]);
    seek(null);
    warn("");
    try {
      await executeWorkflow(
        steps,
        async (step) => {
          await new Promise((r) => setTimeout(r, 350));
          return step.paths?.[approve ? 0 : step.paths.length - 1]?.id;
        },
        { signal: ctrl.signal, onEvent: (e) => log((list) => [...list, e]) },
      );
    } catch {
      warn(
        ctrl.signal.aborted
          ? t("Stopped", "已停止")
          : t("Check the branch paths and retry.", "请检查分支路径并重试。"),
      );
    } finally {
      active.current = null;
      lock(false);
    }
  }
  return (
    <SettingsPage
      title={t("Workflows", "工作流")}
      description={t(
        "Simulate a route, then scrub through its recorded steps.",
        "模拟运行分支，再拖动滑块回放步骤。",
      )}
    >
      <Switch
        className="py-4"
        label={t("Require approval", "需要审批")}
        checked={approve}
        disabled={busy}
        onChange={(e) => toggle(e.currentTarget.checked)}
      />
      <FlowBuilder
        steps={steps}
        onStepsChange={(next) => {
          if (!busy) {
            set(next);
            log([]);
            seek(null);
          }
        }}
        status={replay(events, pos ?? events.length)}
        onRun={run}
        onStop={() => active.current?.abort()}
      />
      {error && <p role="status">{error}</p>}
      {events.length > 0 && (
        <Slider
          label={t("Replay", "回放") + " · " + (pos ?? events.length) + " / " + events.length}
          min={0}
          max={events.length}
          value={pos ?? events.length}
          disabled={busy}
          onChange={(e) => seek(e.currentTarget.valueAsNumber)}
        />
      )}
    </SettingsPage>
  );
}
