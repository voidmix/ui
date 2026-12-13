import { useMemo, useState } from "react";
import { Filters, type FilterGroup } from "@voidmix/ui/fields";
import { Button } from "@voidmix/ui/components/button";
import { TeamDirectory, type MemberSource } from "../screens/team-directory";
import { directory } from "./directory";
import type { Route } from "./core";
const empty: FilterGroup = { match: "all", rules: [] };
export function DataWorkspace({ source, scope = "studio" }: Route & { source?: MemberSource }) {
  const key = scope + ".filters";
  const [filters, edit] = useState<FilterGroup>(
    () => JSON.parse(localStorage.getItem(key) ?? "null") ?? empty,
  );
  const data = useMemo(() => source ?? directory(scope, filters), [source, scope, filters]);
  return (
    <>
      {!source && (
        <details className="rounded-lg border border-border p-3">
          <summary>Advanced filters</summary>
          <Filters
            label="Conditions"
            fields={["name", "email", "role"].map((value) => ({ value, label: value }))}
            value={filters}
            onChange={edit}
          />
          <Button onClick={() => localStorage.setItem(key, JSON.stringify(filters))}>
            Save conditions
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              localStorage.removeItem(key);
              edit(empty);
            }}
          >
            Reset
          </Button>
        </details>
      )}
      <TeamDirectory source={data} viewKey={scope + ".members.view"} />
    </>
  );
}
