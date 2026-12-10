import { ApprovalCard } from "@voidmix/ui/components/approval-card";
import { CompactBreakdown, type BreakdownItem } from "@voidmix/ui/components/compact-breakdown";
import { DataTable, type DataColumn, type DataRow } from "@voidmix/ui/components/data-table";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";
import { focus } from "@voidmix/ui/ui/control-styles";
import { Suspense, useState } from "react";
import { ClientShadowPreview } from "./client-shadow-preview";
import { useDesignSystemTheme } from "./design-system-theme";

const titleSample = {
  title: "Approval Card",
  slug: "approval-card",
  rule: "Let essential text wrap",
  description:
    "Keep the complete request and route name visible. Let the header grow while the risk label keeps its own space.",
  utility: "min-w-0 wrap-anywhere",
  Sample: LongApproval,
};

const samples = {
  title: titleSample,
  controls: {
    title: "Compact Breakdown",
    slug: "compact-breakdown",
    rule: "Wrap control groups",
    description:
      "When the heading and period buttons need more room, move the whole group below the heading. The buttons can wrap too.",
    utility: "flex flex-wrap gap-2",
    Sample: PeriodBreakdown,
  },
  table: {
    title: "Data Table",
    slug: "data-table",
    rule: "Scroll inside the table",
    description:
      "Keep columns readable and let the table scroll horizontally without moving the page. Focus the grid to navigate by keyboard.",
    utility: "min-w-0 overflow-x-auto",
    Sample: ScheduleTable,
  },
};

type Pattern = keyof typeof samples;
type Width = "fit" | "390" | "320";

export function DesignSystemResponsive() {
  const { appearance, palette } = useDesignSystemTheme();
  const [pattern, setPattern] = useState<Pattern>("title");
  const [width, setWidth] = useState<Width>("320");
  const { title, slug, rule, description, utility, Sample } = samples[pattern];
  const fallback = <p className="px-3 py-5 text-sm text-muted-foreground">Loading example…</p>;

  return (
    <section aria-label="Narrow layouts">
      <div className="@container min-w-0 rounded-panel border border-border">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-t-panel border-b border-border bg-card p-3">
          <SegmentedControl
            size="sm"
            aria-label="Layout example"
            options={[
              { value: "title", label: "Titles" },
              { value: "controls", label: "Periods" },
              { value: "table", label: "Tables" },
            ]}
            value={pattern}
            onChange={setPattern}
          />
          <SegmentedControl
            size="sm"
            aria-label="Example width"
            options={[
              { value: "fit", label: "Fit" },
              { value: "390", label: "390 px" },
              { value: "320", label: "320 px" },
            ]}
            value={width}
            onChange={setWidth}
          />
        </div>
        <div className="grid min-w-0 grid-cols-1 overflow-hidden rounded-b-panel @min-[640px]:grid-cols-[minmax(0,1fr)_14rem]">
          <div
            data-theme={appearance}
            data-palette={palette}
            className="min-w-0 bg-muted px-3 py-5 sm:px-5"
          >
            <div
              data-layout-example=""
              className="mx-auto w-full min-w-0"
              style={{ maxWidth: width === "fit" ? undefined : Number(width) }}
            >
              <Suspense fallback={fallback}>
                <ClientShadowPreview
                  key={pattern}
                  entry={{ id: `components/${slug}`, section: "components", slug }}
                  appearance={appearance}
                  palette={palette}
                  fallback={fallback}
                >
                  <Sample />
                </ClientShadowPreview>
              </Suspense>
            </div>
          </div>
          <div className="min-w-0 border-t border-border bg-card p-4 @min-[640px]:border-t-0 @min-[640px]:border-s">
            <h3 className="text-sm font-semibold">{rule}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{description}</p>
            <code className="mt-3 inline-block max-w-full rounded-control bg-muted px-2 py-1 font-mono text-xs wrap-anywhere">
              {utility}
            </code>
            <a
              href={`/docs/components/${slug}`}
              className={`mt-4 block w-fit rounded-sm text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-current ${focus}`}
            >
              View {title}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function LongApproval() {
  return (
    <ApprovalCard
      title="Publish the revised timetable for the North Harbor weekend service?"
      description="April service change · North Harbor and Market Pier"
      risk="medium"
      actions="card"
      allowAlways={false}
      shortcuts={false}
    />
  );
}

const departures = [
  { id: "7d", label: "Last 7 days", values: [64, 22, 16] },
  { id: "30d", label: "Last 30 days", values: [267, 107, 75] },
  { id: "90d", label: "Last 90 days", values: [812, 319, 190] },
];
const routeNames = ["North Harbor", "Market Pier", "South Bank"];

function PeriodBreakdown() {
  const [period, setPeriod] = useState("7d");
  const selected = departures.find(({ id }) => id === period) ?? departures[0];
  const items: BreakdownItem[] = routeNames.map((label, index) => ({
    label,
    value: selected.values[index],
  }));

  return (
    <CompactBreakdown
      title="Departures by route"
      totalLabel="Scheduled departures"
      items={items}
      periods={departures}
      period={period}
      onPeriodChange={setPeriod}
      className="mx-auto"
    />
  );
}

const scheduleColumns: DataColumn[] = [
  { key: "route", label: "Route", type: "title" },
  { key: "departure", label: "Departure" },
  { key: "boarding", label: "Boarding" },
  { key: "status", label: "Status", type: "tag" },
];
const scheduleRows: DataRow[] = [
  { id: "142", route: "North Harbor", departure: "16:40", boarding: "Pier 2", status: "Confirmed" },
  { id: "143", route: "Market Pier", departure: "17:20", boarding: "Pier 1", status: "Confirmed" },
  { id: "144", route: "North Harbor", departure: "18:10", boarding: "Pier 3", status: "Review" },
];

function ScheduleTable() {
  return (
    <DataTable
      title="Weekend departure checks"
      columns={scheduleColumns}
      rows={scheduleRows}
      tagTones={{ Confirmed: "green", Review: "amber" }}
      editable={false}
    />
  );
}
