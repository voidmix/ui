import type { Account } from "./blocks/settings-account";
import type { Config } from "./blocks/settings-agent";
import type { Member, MemberSource } from "./screens/team-directory";
import type { RunTransport } from "@voidmix/ui/agent/run";

export const account: Account = {
  workspace: "Orbit Studio",
  slug: "orbit",
  description: "Product design, engineering and customer research.",
  timezone: "UTC",
  name: "Mina Chen",
  email: "mina@example.org",
  alerts: true,
  digest: true,
};
export const config: Config = {
  agent: "Review assistant",
  model: "studio-mini",
  provider: "Sandbox",
  baseUrl: "https://example.org/v1",
  skills: ["review"],
  servers: [],
};

export function load<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem("orbit." + key);
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}
export function store(key: string, value: unknown) {
  localStorage.setItem("orbit." + key, JSON.stringify(value));
}
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
export async function checkSlug(slug: string, signal: AbortSignal) {
  await delay(240);
  return signal.aborted || !["admin", "support", "studio"].includes(slug);
}
export function directory(): MemberSource {
  const first = [
    "Mina",
    "James",
    "Amara",
    "Ken",
    "Ana",
    "Lina",
    "Kai",
    "Jo",
    "Noor",
    "Leo",
    "Alba",
    "Iris",
  ];
  const last = [
    "Chen",
    "Lee",
    "Garcia",
    "Singh",
    "Wong",
    "Kim",
    "Park",
    "Kato",
    "Moreau",
    "Rao",
    "Stone",
    "Martins",
  ];
  let members = load<Member[]>(
    "members",
    Array.from({ length: 144 }, (_, i) => ({
      id: "M" + (1000 + i),
      name: first[i % 12] + " " + last[Math.floor(i / 12)],
      email: first[i % 12]!.toLowerCase() + i + "@example.org",
      role: i % 3 === 0 ? "Editor" : "Viewer",
      joined: Date.UTC(2026, 10, 30 - i),
    })),
  );
  return {
    async list({ pageIndex, pageSize, search, sorting }, signal) {
      await delay(130);
      signal.throwIfAborted();
      const rows = members.filter((row) =>
        [row.name, row.email, row.role]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
      );
      const sort = sorting[0];
      if (sort)
        rows.sort((a, b) => {
          const key = sort.id as keyof Member;
          return (
            (sort.desc ? -1 : 1) *
            String(a[key]).localeCompare(String(b[key]), undefined, { numeric: true })
          );
        });
      return {
        rows: rows.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
        total: rows.length,
      };
    },
    async update(ids, patch) {
      const next = members.map((m) => (ids.includes(m.id) ? { ...m, ...patch } : m));
      store("members", next);
      members = next;
    },
  };
}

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
