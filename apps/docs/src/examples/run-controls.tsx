import { useEffect, useState } from "react";
import {
  RunControls,
  type RunMode,
  type RunPermission,
  type RunQueued,
  type RunStatus,
  type RunSteer,
} from "@voidmix/ui/components/run-controls";
const FULL_ANSWER =
  "Day 1: Morning coffee in Graça, walk downhill through Alfama's back lanes, lunch at a tasca near Santa Apolónia, and sunset from Miradouro da Senhora do Monte. Day 2: Take the 08:40 train to Setúbal for grilled fish by the harbor and a quiet ferry across to Tróia. Day 3: Tile museum, Príncipe Real bookshops, and dinner in Campo de Ourique. Day 4: Slow riverside walk to Belém before your flight.";

export default function Example() {
  const [status, setStatus] = useState<RunStatus>("running");
  const [mode, setMode] = useState<RunMode>("act");
  const [permission, setPermission] = useState<RunPermission>("ask");
  const [chars, setChars] = useState(48);
  const [steers, setSteers] = useState<RunSteer[]>([]);
  const [queue, setQueue] = useState<RunQueued[]>([
    { id: "q1", text: "Add a packing list for March weather" },
  ]);

  useEffect(() => {
    if (status !== "running") return;
    const timer = window.setInterval(() => {
      setChars((n) => {
        if (n >= FULL_ANSWER.length) {
          setStatus("done");
          return FULL_ANSWER.length;
        }
        return Math.min(FULL_ANSWER.length, n + 9);
      });
    }, 110);
    return () => window.clearInterval(timer);
  }, [status]);

  return (
    <div className="mx-auto w-full max-w-[500px]">
      <RunControls
        agent={{ id: "trip-planner", name: "Trip planner" }}
        prompt="Plan four days in Lisbon in March – good food, one day trip, nothing too touristy."
        answer={FULL_ANSWER.slice(0, chars)}
        status={status}
        steers={steers}
        queue={queue}
        mode={mode}
        onModeChange={setMode}
        permission={permission}
        onPermissionChange={setPermission}
        context={0.34}
        took={3.4}
        onStop={() => setStatus("stopped")}
        onResume={() => setStatus("running")}
        onRetry={() => {
          setChars(12);
          setStatus("running");
        }}
        onSteer={(text: string) => setSteers((prev) => [...prev, { at: chars, text }])}
        onQueue={(text: string) => setQueue((prev) => [...prev, { id: `q-${Date.now()}`, text }])}
        onUnqueue={(id: string) => setQueue((prev) => prev.filter((q) => q.id !== id))}
        onSend={() => {
          setChars(12);
          setStatus("running");
        }}
      />
    </div>
  );
}
