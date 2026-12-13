import { requireEditor } from "./service";
import { matchesFilters, type FilterGroup } from "@voidmix/ui/fields";
import type { Member, MemberSource } from "../screens/team-directory";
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
export function directory(scope: string, filters: FilterGroup): MemberSource {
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
  const defaults = load<Member[]>(
    scope + ".members",
    Array.from({ length: 144 }, (_, i) => ({
      id: "M" + (1000 + i),
      name: first[i % 12] + " " + last[Math.floor(i / 12)],
      email: first[i % 12]!.toLowerCase() + i + "@example.org",
      role: i % 3 === 0 ? "Editor" : "Viewer",
      joined: Date.UTC(2026, 10, 30 - i),
    })),
  );
  let members = defaults;
  return {
    async list({ pageIndex, pageSize, search, sorting }, signal) {
      await delay(130);
      signal.throwIfAborted();
      members = load(scope + ".members", defaults);
      const rows = members.filter(
        (row) =>
          matchesFilters(row, filters, (r, k) => r[k as keyof Member]) &&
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
      const bases = new Map(members.map((m) => [m.id, JSON.stringify(m)]));
      function commit() {
        requireEditor(scope);
        const current = load<Member[]>(scope + ".members", defaults);
        const failed = ids.filter(
          (id) =>
            !bases.has(id) || JSON.stringify(current.find((m) => m.id === id)) !== bases.get(id),
        );
        const next = current.map((m) =>
          ids.includes(m.id) && !failed.includes(m.id) ? { ...m, ...patch } : m,
        );
        if (failed.length < ids.length) store(scope + ".members", next);
        if (failed.length) throw Object.assign(Error("Changed or deleted"), { failed });
        members = next;
      }
      if (navigator.locks) await navigator.locks.request(scope + ".members", commit);
      else commit();
    },
  };
}
