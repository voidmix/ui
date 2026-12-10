import { useEffect, useState } from "react";
import {
  VoiceSession,
  type VoiceStatus,
  type VoiceTurn,
} from "@voidmix/ui/components/voice-session";
const INITIAL_TURNS: VoiceTurn[] = [
  {
    id: "t1",
    speaker: "person",
    text: "Hi, I switched from Pro to Starter last week but my card still got charged the Pro rate.",
  },
  {
    id: "t2",
    speaker: "agent",
    text: "I see your workspace acme-prod switched on April 2nd. Let me check the renewal invoice.",
    responseMs: 610,
    latency: [
      { label: "Endpoint", ms: 165 },
      { label: "Transcribe", ms: 75 },
      { label: "Model", ms: 215 },
      { label: "Voice", ms: 110 },
      { label: "Network", ms: 45 },
    ],
  },
  {
    id: "t3",
    speaker: "person",
    text: "Great, I just want the difference refunded to the Visa ending in 4242.",
  },
  {
    id: "t4",
    speaker: "agent",
    text: "The renewal ran before the switch was applied. I'll issue a $48 prorated refund right now.",
    responseMs: 650,
    latency: [
      { label: "Endpoint", ms: 180 },
      { label: "Transcribe", ms: 70 },
      { label: "Model", ms: 235 },
      { label: "Voice", ms: 120 },
      { label: "Network", ms: 45 },
    ],
  },
  {
    id: "t5",
    speaker: "person",
    text: "Thanks. I think April was charged twice too — can you check?",
  },
  {
    id: "t6",
    speaker: "agent",
    text: "Confirmed — there is only one settled charge, and the $48 credit is already queued for Visa 4242.",
    responseMs: 625,
    latency: [
      { label: "Endpoint", ms: 175 },
      { label: "Transcribe", ms: 70 },
      { label: "Model", ms: 220 },
      { label: "Voice", ms: 115 },
      { label: "Network", ms: 45 },
    ],
  },
];

const INITIAL_LEVELS = Array.from({ length: 42 }, (_, i) => {
  if (i < 16) return { person: 0, agent: 0.22 + ((i * 37) % 62) / 100 };
  if (i < 28) return { person: 0, agent: 0 };
  return { person: 0.25 + ((i * 29) % 58) / 100, agent: 0 };
});

export default function Example() {
  const [status, setStatus] = useState<VoiceStatus>("listening");
  const [paused, setPaused] = useState(false);
  const [bargeEnabled, setBargeEnabled] = useState(true);
  const [showTranscript, setShowTranscript] = useState(true);
  const [tick, setTick] = useState(0);
  const [startedAt] = useState(() => Date.now() - 98_000);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 160);
    return () => window.clearInterval(id);
  }, [paused]);

  const wave = 0.28 + Math.abs(Math.sin(tick * 0.7)) * 0.56;
  const levels =
    status === "speaking"
      ? { person: 0, agent: wave }
      : status === "listening"
        ? { person: wave, agent: 0 }
        : { person: 0, agent: 0 };

  return (
    <div className="mx-auto w-full max-w-[460px]">
      <VoiceSession
        agent={{ id: "atlas", name: "Atlas" }}
        subtitle="Billing support"
        personName="Maya"
        status={status}
        turns={INITIAL_TURNS}
        levels={levels}
        initialLevels={INITIAL_LEVELS}
        startedAt={startedAt}
        budgetMs={800}
        paused={paused}
        showTranscript={showTranscript}
        onPauseChange={(next) => {
          setPaused(next);
          console.log(next ? "Call paused" : "Call resumed");
        }}
        onBargeIn={() => {
          setStatus((s) => (s === "speaking" ? "listening" : "speaking"));
          console.log("Barged in on Atlas");
        }}
        settings={[
          {
            title: "Call audio",
            items: [
              {
                id: "barge",
                label: "Allow barge-in",
                checked: bargeEnabled,
                onSelect: () => setBargeEnabled((v) => !v),
              },
              {
                id: "transcript",
                label: "Live transcript",
                checked: showTranscript,
                onSelect: () => setShowTranscript((v) => !v),
              },
            ],
          },
        ]}
      />
    </div>
  );
}
