import { SegmentedControl } from "@voidmix/ui/components/segmented-control";

export default function Example() {
  return (
    <div className="mx-auto grid w-full max-w-[440px] gap-5 text-[13px]">
      <div className="grid min-w-0 gap-2">
        Dashboard
        <SegmentedControl
          aria-label="Dashboard"
          className="max-sm:[&_[data-slot=segment-option]]:px-1.5 max-sm:[&_[data-slot=segment-option]]:text-xs"
          variant="underline"
          size="sm"
          fullWidth
          options={[
            { value: "overview", label: "Overview" },
            { value: "analytics", label: "Analytics" },
            { value: "reports", label: "Reports" },
            {
              value: "notifications",
              label: (
                <>
                  <span className="sm:hidden">Alerts</span>
                  <span className="hidden sm:inline">Notifications</span>
                </>
              ),
              count: 3,
              ariaLabel: "Notifications, 3",
            },
          ]}
        />
      </div>
      <div className="grid gap-2">
        Layout
        <SegmentedControl
          aria-label="Layout"
          fullWidth
          defaultValue="board"
          options={[
            { value: "list", label: "List" },
            { value: "board", label: "Board" },
            { value: "calendar", label: "Calendar" },
          ]}
        />
      </div>
      <div className="grid gap-2">
        Billing
        <SegmentedControl
          aria-label="Billing"
          fullWidth
          options={[
            { value: "monthly", label: "Monthly" },
            { value: "yearly", label: "Yearly", badge: "Save 20%" },
          ]}
        />
      </div>
    </div>
  );
}
