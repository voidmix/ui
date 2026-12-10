import { useEffect, useState } from "react";
import {
  DeepResearchProgress,
  type ResearchSection,
  type ResearchSource,
} from "@voidmix/ui/components/deep-research-progress";
import { DemoGlyph } from "./demo-glyph";
const BASE_SOURCES: ResearchSource[] = [
  {
    id: "stripe",
    title: "Billing for AI products",
    domain: "stripe.com",
    logo: <DemoGlyph name="Stripe" />,
    status: "read",
    sections: ["s1", "s4"],
    quote: "Hybrid plans pair a predictable seat fee with metered credit overages.",
    mark: "metered credit overages",
  },
  {
    id: "github",
    title: "Premium requests in Copilot",
    domain: "github.blog",
    logo: <DemoGlyph name="GitHub" />,
    status: "read",
    sections: ["s1", "s2"],
    quote: "Every plan includes a monthly allowance of premium requests.",
    mark: "monthly allowance",
  },
  {
    id: "figma",
    title: "AI credits on every plan",
    domain: "figma.com",
    logo: <DemoGlyph name="Chrome" />,
    status: "read",
    sections: ["s1", "s2"],
  },
  {
    id: "vercel",
    title: "v0 moves to credits",
    domain: "vercel.com",
    logo: <DemoGlyph name="Vercel" />,
    status: "read",
    sections: ["s1", "s2"],
  },
  {
    id: "intercom",
    title: "Fin's price per resolution",
    domain: "intercom.com",
    logo: <DemoGlyph name="Intercom" />,
    status: "reading",
    sections: ["s3"],
    quote: "Customers pay $0.99 only when Fin resolves a conversation end-to-end.",
    mark: "$0.99",
  },
  {
    id: "hubspot",
    title: "Breeze agents and credits",
    domain: "hubspot.com",
    logo: <DemoGlyph name="HubSpot" />,
    status: "queued",
    sections: ["s2", "s3"],
  },
  {
    id: "notion",
    title: "Notion AI in Business",
    domain: "notion.so",
    logo: <DemoGlyph name="Notion" />,
    status: "queued",
    sections: ["s2", "s5"],
  },
  {
    id: "linear",
    title: "Agents in Linear",
    domain: "linear.app",
    logo: <DemoGlyph name="Linear" />,
    status: "queued",
    sections: ["s4", "s5"],
  },
  {
    id: "benchmarks",
    title: "2026 inference margin report",
    domain: "tokenwise.dev",
    logo: <DemoGlyph name="Database" />,
    status: "queued",
    sections: ["s4", "s5"],
  },
];

const BASE_SECTIONS: ResearchSection[] = [
  {
    id: "s1",
    title: "Pricing models in use",
    summary: "Seats give way to included credits plus usage",
    status: "done",
    words: 580,
    cites: ["stripe", "github", "figma", "vercel"],
  },
  {
    id: "s2",
    title: "What the big platforms charge",
    status: "writing",
    words: 240,
    cites: ["github", "figma", "vercel"],
  },
  { id: "s3", title: "Paying per outcome", status: "queued", cites: ["intercom"] },
  { id: "s4", title: "Model costs and margins", status: "queued", cites: ["stripe"] },
  { id: "s5", title: "What to recommend", status: "queued" },
];

export default function Example() {
  const [elapsed, setElapsed] = useState(75);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  return (
    <div className="mx-auto w-full max-w-[700px]">
      <DeepResearchProgress
        question="How are SaaS companies pricing AI agents in 2026?"
        agent={{ id: "research", name: "Research agent", model: "Claude Opus 5.5" }}
        sources={BASE_SOURCES}
        sections={BASE_SECTIONS}
        elapsed={elapsed}
        status={running ? "running" : "done"}
        onStop={() => {
          setRunning(false);
          console.log("Research paused");
        }}
        onDeeper={() => {
          setRunning(true);
          console.log("Queued deeper pass on pricing margins");
        }}
      />
    </div>
  );
}
