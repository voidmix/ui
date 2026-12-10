import { Spinner } from "@voidmix/ui/components/spinner";
export default function Example() {
  return (
    <div className="mx-auto flex w-full max-w-[360px] flex-col gap-3">
      <div className="flex items-center justify-between rounded-xl border border-border/70 bg-card px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2.5 text-[13px] text-foreground">
          <Spinner size={14} label="Running checks" className="text-info" />
          <span>Running 42 checkout tests…</span>
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">12s</span>
      </div>
      <div className="flex items-center justify-center gap-5 rounded-xl border border-border/70 bg-card px-4 py-3 text-muted-foreground shadow-xs">
        <Spinner size={12} />
        <Spinner size={16} />
        <Spinner size={20} className="text-foreground" />
        <Spinner size={24} className="text-info" />
      </div>
    </div>
  );
}
