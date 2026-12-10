import { ThinkingLoader } from "@voidmix/ui/components/thinking-loader";
export default function Example() {
  return (
    <div className="mx-auto flex w-full max-w-[420px] flex-col gap-3 py-6">
      <div className="self-end max-w-[82%] rounded-xl bg-muted/75 px-3.5 py-2 text-[13px] leading-5 text-foreground">
        Which CRM fits a 10-person sales team best?
      </div>
      <div className="self-start">
        <ThinkingLoader
          phases={["Thinking", "Searching the web", "Comparing 4 CRMs", "Drafting recommendation"]}
          interval={1800}
          loop
        />
      </div>
    </div>
  );
}
