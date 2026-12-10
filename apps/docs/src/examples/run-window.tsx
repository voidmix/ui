import { useState } from "react";
import { RunWindow } from "@voidmix/ui/components/run-window";
import { Switch } from "@voidmix/ui/components/switch";

export default function Example() {
  const [[start, end], setWindow] = useState([540, 600]);
  const [overnight, setOvernight] = useState(false);
  const [details, setDetails] = useState(false);
  const offset = overnight ? 840 : 0;

  return (
    <div className="mx-auto grid w-full max-w-[500px] min-w-0 justify-items-start gap-4">
      <RunWindow
        range={[510 + offset, 690 + offset]}
        start={start + offset}
        end={end + offset}
        now={520 + offset}
        onChange={(nextStart, nextEnd) => setWindow([nextStart - offset, nextEnd - offset])}
        agent={{ id: "indexer", name: "Indexer" }}
        title="Nightly reindex"
        label="Reindex search"
        onAction={() => setDetails(!details)}
      />
      {details && (
        <p role="status" className="text-xs text-muted-foreground">
          Indexer · {end - start} minutes reserved for refreshing the search index.
        </p>
      )}
      <Switch
        size="sm"
        label="Cross midnight"
        checked={overnight}
        onChange={(event) => setOvernight(event.target.checked)}
      />
    </div>
  );
}
