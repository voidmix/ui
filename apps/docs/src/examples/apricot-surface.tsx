import { ApricotSurface } from "@voidmix/ui/motion/apricot-surface";
export default function Example() {
  return (
    <ApricotSurface className="w-full rounded-panel text-foreground">
      <div className="grid min-h-64 place-items-center px-4 py-10 sm:min-h-80">
        <h2 className="m-0 text-center text-3xl font-semibold tracking-tight">Apricot gradient</h2>
      </div>
    </ApricotSurface>
  );
}
