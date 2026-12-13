import type { RunTransport } from "@voidmix/ui/agent/run";
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
export function reviewer(zh: boolean): RunTransport {
  const failed = new Set<string>();
  return async function* (command, signal) {
    if (command.decision) {
      await delay(150);
      signal.throwIfAborted();
      yield {
        type: "text",
        delta: command.decision.approved
          ? zh
            ? " 摘要已保存到本地预览。"
            : " Summary saved to the local preview."
          : zh
            ? " 已拒绝，未执行任何操作。"
            : " Denied. No action taken.",
      };
      return;
    }
    const name = zh ? "读取工作区活动" : "Read workspace activity";
    yield { type: "tool", id: "activity", name, status: "running" };
    await delay(360);
    signal.throwIfAborted();
    if (command.prompt.includes("/retry") && !failed.has(command.id)) {
      failed.add(command.id);
      yield { type: "tool", id: "activity", name, status: "failed" };
      throw Error(zh ? "模拟连接中断，请重试。" : "Simulated interruption. Try again.");
    }
    yield {
      type: "tool",
      id: "activity",
      name,
      status: "done",
      detail: zh ? "3 条更新" : "3 updates",
    };
    for (const delta of zh
      ? ["已整理本周活动。", "两项审核已完成，", "一项仍在等待反馈。"]
      : ["Two reviews ", "are complete. ", "One is waiting for feedback."]) {
      await delay(130);
      signal.throwIfAborted();
      yield { type: "text", delta };
    }
    yield {
      type: "approval",
      requestId: crypto.randomUUID(),
      title: zh ? "保存活动摘要？" : "Save the activity summary?",
      description: command.prompt,
    };
  };
}
