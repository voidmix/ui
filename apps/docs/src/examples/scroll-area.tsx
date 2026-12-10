import { ScrollArea } from "@voidmix/ui/components/scroll-area";

const sources = [
  ["Usage-based billing models", "stripe.com", 4],
  ["How teams budget for inference", "a16z.com", 9],
  ["Comparing token prices", "artificialanalysis.ai", 6],
  ["When to switch from seats to usage", "openviewpartners.com", 7],
  ["Caching repeated prompts", "platform.openai.com", 5],
  ["Tracking spend by project", "cloud.google.com", 3],
  ["Choosing a billing metric", "metronome.com", 8],
  ["Managing rate limits", "docs.anthropic.com", 4],
  ["Measuring model latency", "huggingface.co", 6],
  ["Batch inference costs", "aws.amazon.com", 9],
  ["Forecasting recurring revenue", "stripe.com", 5],
  ["A guide to cost allocation", "finops.org", 7],
] as const;
export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[380px] rounded-xl border border-border/70 bg-card p-3">
      <div className="mb-2 flex justify-between px-2 text-xs text-muted-foreground">
        <span>Sources</span>
        {sources.length} read
      </div>
      <ScrollArea maxHeight={284} fade aria-label="Sources">
        <ol className="divide-y divide-border/60">
          {sources.map(([title, domain, minutes]) => (
            <li key={title} className="grid gap-1 px-2 py-2.5 text-[13px]">
              <span>{title}</span>
              <span className="flex justify-between text-xs text-muted-foreground">
                {domain}
                <span>{minutes} min</span>
              </span>
            </li>
          ))}
        </ol>
      </ScrollArea>
    </div>
  );
}
