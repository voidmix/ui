import { ChangeSummary, type MetricChange } from "@voidmix/ui/components/change-summary";
const CHANGES: MetricChange[] = [
  { label: "Active users", change: "Up 6.1% to 18.2K", tone: "good", direction: "up" },
  { label: "Activation", change: "Climbed to 41%, up 3 pts", tone: "good", direction: "up" },
  { label: "Churn", change: "Down to 2.1% from 2.6%", tone: "good", direction: "down" },
  { label: "Support tickets", change: "Up 14% to 312", tone: "bad", direction: "up" },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[460px]">
      <ChangeSummary title="What's changed" period="This week" changes={CHANGES} />
    </div>
  );
}
