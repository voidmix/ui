import { BillingSchedule } from "@voidmix/ui/components/billing-schedule";
export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[680px]">
      <BillingSchedule
        title="Create a billing schedule"
        phase="Build-out phase"
        currency="$"
        defaultLines={[
          {
            id: "seed-1",
            kind: "product",
            name: "Set-up fee",
            repeat: "once",
            price: 4999,
            timing: "advance",
          },
          {
            id: "seed-2",
            kind: "product",
            name: "Platform licence",
            repeat: "monthly",
            price: 1200,
            timing: "advance",
          },
          { id: "seed-3", kind: "discount", name: "Launch partner discount", percent: 15 },
        ]}
        onChange={(schedule) => console.log(`Updated schedule (${schedule.lines.length} lines)`)}
      />
    </div>
  );
}
