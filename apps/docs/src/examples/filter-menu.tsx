import { FilterMenu, type FilterGroup } from "@voidmix/ui/components/filter-menu";
const GROUPS: FilterGroup[] = [
  {
    id: "stage",
    label: "Stage",
    options: [
      { id: "new-lead", label: "New lead" },
      { id: "qualified", label: "Qualified" },
      { id: "proposal", label: "Proposal sent" },
      { id: "negotiation", label: "Negotiation" },
    ],
  },
  {
    id: "deal",
    label: "Deal size",
    chipPrefix: "Deal",
    options: [
      { id: "under-5k", label: "<$5k" },
      { id: "5k-20k", label: "$5k–20k" },
      { id: "20k-50k", label: "$20k–50k" },
      { id: "50k-plus", label: "$50k+" },
    ],
  },
  {
    id: "region",
    label: "Region",
    options: [
      { id: "na", label: "North America" },
      { id: "dach", label: "DACH" },
      { id: "uk", label: "UK & Ireland" },
      { id: "nordics", label: "Nordics" },
      { id: "apac", label: "APAC" },
    ],
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[340px]">
      <FilterMenu
        title="Filters"
        groups={GROUPS}
        defaultOpen={["stage"]}
        defaultValue={{
          stage: ["qualified"],
          deal: ["5k-20k"],
          region: ["dach"],
        }}
        onChange={(value) => {
          const count = Object.values(value).reduce((sum, list) => sum + list.length, 0);
          console.log(`${count} active filter${count === 1 ? "" : "s"}`);
        }}
      />
    </div>
  );
}
