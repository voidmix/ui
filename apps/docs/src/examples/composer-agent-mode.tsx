import { useState } from "react";
import { Switch } from "@voidmix/ui/components/switch";
import { ComposerAgentMode } from "@voidmix/ui/illustrations/composer-agent-mode";

export default function Example() {
  const [active, setActive] = useState(false);

  return (
    <div className="grid min-w-0 gap-4">
      <ComposerAgentMode active={active || undefined} />
      <Switch
        className="justify-self-start"
        size="sm"
        label="Keep agent mode on"
        checked={active}
        onChange={(event) => setActive(event.target.checked)}
      />
    </div>
  );
}
