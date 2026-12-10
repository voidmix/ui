import { CoverCarousel, type CoverCarouselItem } from "@voidmix/ui/illustrations/cover-carousel";
const CARDS: { id: string; title: string; subtitle: string; gradient: string; badge: string }[] = [
  {
    id: "c1",
    title: "Mission Control",
    subtitle: "Fleet & approvals",
    gradient: "from-sky-500/20 via-blue-500/10 to-indigo-500/20",
    badge: "Agents",
  },
  {
    id: "c2",
    title: "Trace Waterfall",
    subtitle: "Latency & token cost",
    gradient: "from-violet-500/20 via-purple-500/10 to-fuchsia-500/20",
    badge: "Observability",
  },
  {
    id: "c3",
    title: "Guardrail Funnel",
    subtitle: "Policy stages",
    gradient: "from-emerald-500/20 via-teal-500/10 to-cyan-500/20",
    badge: "Safety",
  },
  {
    id: "c4",
    title: "Voice Session",
    subtitle: "Live duplex call",
    gradient: "from-amber-500/20 via-orange-500/10 to-rose-500/20",
    badge: "Voice",
  },
  {
    id: "c5",
    title: "Case Model",
    subtitle: "Adaptive workflows",
    gradient: "from-blue-500/20 via-cyan-500/10 to-sky-500/20",
    badge: "Orchestration",
  },
  {
    id: "c6",
    title: "Token Flow",
    subtitle: "Model routing Sankey",
    gradient: "from-pink-500/20 via-rose-500/10 to-amber-500/20",
    badge: "Spend",
  },
  {
    id: "c7",
    title: "Review Center",
    subtitle: "Human-in-the-loop",
    gradient: "from-indigo-500/20 via-sky-500/10 to-emerald-500/20",
    badge: "Review",
  },
];

const ITEMS: CoverCarouselItem[] = CARDS.map((c) => ({
  id: c.id,
  title: c.title,
  subtitle: c.subtitle,
  cover: (
    <div
      className={`flex h-full w-full flex-col justify-between bg-gradient-to-br ${c.gradient} bg-card p-5 text-foreground`}
    >
      <span className="self-start rounded-full border border-border/60 bg-card/85 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
        {c.badge}
      </span>
      <div>
        <div className="text-base font-semibold tracking-tight">{c.title}</div>
        <div className="mt-0.5 text-xs text-muted-foreground">{c.subtitle}</div>
      </div>
    </div>
  ),
}));

export default function Example() {
  return (
    <CoverCarousel
      items={ITEMS}
      defaultIndex={3}
      controls
      ticks
      caption
      onSelect={(item) => console.log(`Opened ${item.title}`)}
    />
  );
}
