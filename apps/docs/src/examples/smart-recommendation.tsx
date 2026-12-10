import {
  SmartRecommendation,
  type Recommendation,
} from "@voidmix/ui/components/smart-recommendation";
const OPTIONS: Recommendation[] = [
  {
    id: "incremental",
    label: "Incremental sync",
    reason: (
      <>
        Only 4% of rows changed since yesterday – switching to{" "}
        <strong className="font-medium text-foreground">Incremental sync</strong> saves about 40
        minutes.
      </>
    ),
    signal: 3,
  },
  {
    id: "nightly-full",
    label: "Nightly full refresh",
    reason: (
      <>
        Rebuilds every table from scratch at 02:00 UTC. Safer after schema migrations, but uses 9x
        more warehouse credits.
      </>
    ),
    signal: 2,
  },
  {
    id: "manual",
    label: "Manual trigger",
    reason: (
      <>
        Keeps downstream dashboards paused until you trigger a sync explicitly from the pipeline
        bar.
      </>
    ),
    signal: 1,
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[440px]">
      <SmartRecommendation
        title="Smart recommendation"
        options={OPTIONS}
        onAccept={(option) => console.log(`Accepted ${option.label}`)}
        onUndo={(option) => console.log(`Undid ${option.label}`)}
      />
    </div>
  );
}
