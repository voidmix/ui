export type Run = {
  id: string;
  model: string;
  project: string;
  cents: number;
  failed: boolean;
  parent?: string;
  cause?: string;
  flagged?: boolean;
  matched?: string;
  events?: { name: string; at: string; detail: string }[];
  owner: string;
  days: number;
};
export type Ops = {
  runs: Run[];
  memory: Record<string, { text: string; deleted: boolean }>;
  tools: Record<string, boolean>;
  providers: string[];
  route: string[];
  rules?: Record<string, string[]>;
  rollout: number;
  previous: number;
  budget: number;
  audit: string[];
};
export const seed: Ops = {
  runs: [
    {
      id: "run-42",
      project: "Finance",
      model: "Orbit",
      cents: 96,
      failed: true,
      cause: "Timeouts",
      events: [
        { name: "Load Finance context", at: "09:12:00", detail: "Finance / report-42 · 3 sources" },
        { name: "Orbit · Generate report", at: "09:12:02", detail: "report-42.csv · 128 rows" },
        {
          name: "Export · Timeout (30s)",
          at: "09:12:32",
          detail: "Delivery timed out · no receipt · review required",
        },
      ],
      owner: "",
      days: 0,
    },
    {
      id: "run-41",
      project: "Research",
      model: "Nova",
      cents: 118,
      failed: false,
      owner: "Ana",
      days: 2,
    },
    {
      id: "run-40",
      project: "Finance",
      model: "Nova",
      cents: 42,
      failed: false,
      owner: "Lee",
      days: 12,
    },
  ],
  providers: ["Orbit", "Nova"],
  route: ["Orbit", "Nova"],
  memory: {
    Finance: { text: "Round expenses to cents", deleted: false },
    Research: { text: "Cite primary sources", deleted: false },
  },
  tools: {
    "Reviewer / Export": true,
    "Viewer / Export": false,
    "Reviewer / Search": true,
    "Viewer / Search": true,
  },
  rollout: 10,
  previous: 0,
  budget: 200,
  audit: [],
};
type Action = {
  type:
    | "retry"
    | "flag"
    | "assign"
    | "memory"
    | "delete"
    | "permission"
    | "provider"
    | "route"
    | "rollout"
    | "rollback"
    | "budget";
  key: string;
  value?: string;
};
export function resolveRoute(s: Ops, project: string, offline?: string) {
  const chain = s.rules?.[project] ?? s.route;
  const model = chain.find((m) => s.providers.includes(m) && m !== offline);
  return { model, rule: s.rules?.[project] ? project : "Default", chain };
}
export function operate(s: Ops, a: Action, approved: boolean, canEdit = true): Ops {
  if (!canEdit) throw Error("Editor access required");
  const key = a.key,
    value = a.value?.trim() ?? "";
  const next = { ...s, audit: [a.type + " · " + key, ...s.audit] };
  switch (a.type) {
    case "flag":
      if (!s.runs.some((r) => r.id === key && r.failed)) throw Error("Unknown failure");
      next.runs = s.runs.map((r) => (r.id === key ? { ...r, flagged: !r.flagged } : r));
      break;
    case "assign":
      if (!value || !s.runs.some((r) => r.id === key)) throw Error("Choose an owner");
      next.runs = s.runs.map((r) => (r.id === key ? { ...r, owner: value } : r));
      break;
    case "retry": {
      const old = s.runs.find((r) => r.id === key);
      if (
        !old?.failed ||
        !approved ||
        !s.tools["Reviewer / Export"] ||
        s.runs.some((r) => r.parent === key)
      )
        throw Error("Retry requires approval, export permission and an unresolved run");
      const { model, rule } = resolveRoute(s, old.project);
      if (!model) throw Error("No active provider");
      next.audit[0] += " · " + rule + " → " + model;
      next.runs = [
        {
          ...old,
          events: undefined,
          cause: undefined,
          flagged: false,
          matched: rule,
          id: key + "-retry",
          model,
          failed: false,
          parent: key,
          cents: 36,
          days: 0,
        },
        ...s.runs,
      ];
      break;
    }
    case "memory":
    case "delete": {
      const current = s.memory[key];
      if (!current || (!value && a.type === "memory")) throw Error("Enter a note");
      next.memory = {
        ...s.memory,
        [key]:
          a.type === "delete"
            ? { ...current, deleted: !current.deleted }
            : { text: value, deleted: false },
      };
      break;
    }
    case "permission":
      if (!Object.hasOwn(s.tools, key)) throw Error("Unknown permission");
      next.tools = { ...s.tools, [key]: !s.tools[key] };
      break;
    case "provider":
      if (!/^[a-zA-Z0-9_-]{1,40}$/.test(key)) throw Error("Invalid provider name");
      next.providers = s.providers.includes(key)
        ? s.providers.filter((m) => m !== key)
        : [...s.providers, key];
      break;
    case "route": {
      const chain = key.split(",").map((x) => x.trim());
      if (new Set(chain).size !== chain.length || chain.some((m) => !s.providers.includes(m)))
        throw Error("Use unique, enabled providers");
      if (value && value !== "Default") {
        if (!Object.hasOwn(s.memory, value)) throw Error("Unknown project");
        next.rules = { ...s.rules, [value]: chain };
        next.audit[0] += " · " + value;
      } else next.route = chain;
      break;
    }
    case "rollout":
      if (!key || !Number.isInteger(+key) || +key < 0 || +key > 100)
        throw Error("Use a percentage from 0 to 100");
      next.previous = s.rollout;
      next.rollout = +key;
      break;
    case "rollback":
      next.rollout = s.previous;
      next.previous = s.rollout;
      break;
    case "budget":
      if (!key || !Number.isSafeInteger(+key) || +key <= 0) throw Error("Enter a budget in cents");
      next.budget = +key;
      break;
  }
  return next;
}
export type Operation = Action;
