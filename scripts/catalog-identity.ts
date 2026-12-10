import rawGroups from "./catalog-groups.json" with { type: "json" };
import rawOverrides from "./catalog-overrides.json" with { type: "json" };

const overrides: Record<string, Record<string, { title?: string }>> = rawOverrides;
const acronyms = new Set(["ai", "api", "crm", "cta", "faq", "kpi", "otp"]);

export const catalogGroups: Record<string, Record<string, readonly string[]>> = rawGroups;
export const catalogFolders: Record<string, Record<string, string>> = {
  components: { Agents: "agent" },
};

export const componentCategoryFolders: Record<string, string> = {
  Agents: catalogFolders.components.Agents,
  "Actions and navigation": "actions",
  "Forms and input": "forms",
  "Overlays and feedback": "overlays",
  "Data display and layout": "data-display",
  "Chat and content": "chat",
  "Models, context and integrations": "models",
  "Build and Run Workflows": "workflows",
  "Inspect Runs and Changes": "run-inspection",
  "Review and Approve Actions": "approvals",
};

export function componentCategoryName(folder: string) {
  return Object.keys(componentCategoryFolders).find(
    (name) => componentCategoryFolders[name] === folder,
  );
}

export function isCatalogFolder(section: string, folder: string) {
  if (section === "components") return componentCategoryName(folder) !== undefined;
  return Object.values(catalogFolders[section] ?? {}).includes(folder);
}

export function catalogDocPath(section: string, slug: string) {
  for (const [group, folder] of Object.entries(catalogFolders[section] ?? {})) {
    if (catalogGroups[section]?.[group]?.includes(slug)) return `${section}/${folder}/${slug}`;
  }
  return `${section}/${slug}`;
}

function titleFromSlug(slug: string) {
  return slug
    .split("-")
    .map((word) =>
      acronyms.has(word) ? word.toUpperCase() : word[0]?.toUpperCase() + word.slice(1),
    )
    .join(" ");
}

export function catalogExportName(section: string, slug: string) {
  const name = slug
    .split("-")
    .map((word) => (word === "ai" ? "AI" : word.charAt(0).toUpperCase() + word.slice(1)))
    .join("");
  return section === "screens" ? name + "Screen" : name;
}

export function catalogTitle(section: string, slug: string) {
  return overrides[section]?.[slug]?.title ?? titleFromSlug(slug);
}
