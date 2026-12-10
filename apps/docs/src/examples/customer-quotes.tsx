import { CustomerQuotes, type Testimonial } from "@voidmix/ui/blocks/customer-quotes";
const ITEMS: Testimonial[] = [
  {
    quote:
      "We replaced four stitched-together monitoring screens with Mission Control in an afternoon. Our on-call team immediately knew which agent needed approval.",
    name: "Mara Lindqvist",
    role: "VP of Engineering",
    company: "Northwind",
    rating: 5,
    verified: true,
  },
  {
    quote:
      "The Clean style gets the hairline contrast right on the first try — light and dark mode both feel quiet, crisp, and intentional.",
    name: "Jonas Weber",
    role: "Staff Design Engineer",
    company: "Kestrel Labs",
    rating: 5,
    verified: true,
  },
  {
    quote:
      "Voice Session and Trace Waterfall saved us weeks of custom canvas work. Every latency breakdown was readable by non-engineers too.",
    name: "Priya Raman",
    role: "Product Lead",
    company: "Signalway",
    rating: 5,
    verified: true,
  },
  {
    quote:
      "Keyboard navigation and reduced-motion handling actually work out of the box. Zero surprises in our accessibility audit.",
    name: "Sam Rivera",
    role: "Frontend Architect",
    company: "Cinder",
    rating: 5,
    verified: true,
  },
  {
    quote:
      "Our customers used to treat AI runs like a black box. Adding Approval Gates and Guardrail Funnel cut escalations by 40%.",
    name: "Elena Novak",
    role: "Head of Support Ops",
    company: "Veridian",
    rating: 5,
    verified: true,
  },
  {
    quote:
      "Copying individual components without pulling in a massive runtime library kept our bundle lean while making the console feel cohesive.",
    name: "David Kim",
    role: "CTO",
    company: "Helio",
    rating: 5,
    verified: true,
  },
  {
    quote:
      "Data Table and Billing Schedule handled our messy edge cases cleanly — undo, range selection, and proration all just worked.",
    name: "Hannah Brooks",
    role: "Principal Engineer",
    company: "Ledgerly",
    rating: 5,
    verified: true,
  },
  {
    quote:
      "Every micro-interaction feels calm instead of noisy. Our product finally looks like software built by a single obsessed team.",
    name: "Lucas Meyer",
    role: "Design Director",
    company: "Monolith",
    rating: 5,
    verified: true,
  },
  {
    quote:
      "The Base UI foundation + pure Tailwind v4 tokens made migrating our existing shadcn screens completely painless.",
    name: "Aisha Patel",
    role: "Lead UI Engineer",
    company: "Arcadia",
    rating: 5,
    verified: true,
  },
];

export default function Example() {
  return <CustomerQuotes items={ITEMS} columns={3} pauseOnHover />;
}
