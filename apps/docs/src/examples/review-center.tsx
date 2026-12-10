import { ReviewCenter, type ReviewItem } from "@voidmix/ui/components/review-center";
import { DemoGlyph } from "./demo-glyph";
const NOW = Date.now();
const MIN = 60_000;

const ITEMS: ReviewItem[] = [
  {
    id: "pr-511",
    title: "Merge #511 – retries for webhook delivery",
    agent: "Coder",
    model: "GPT-6 Sol",
    icon: <DemoGlyph name="OpenAI" />,
    type: "Code change",
    risk: "high",
    confidence: 0.72,
    createdAt: NOW - 28 * MIN,
    reasoning:
      "Deliveries time out under load – I added retries with exponential backoff. Tests pass.",
    files: [
      {
        path: "src/webhooks/deliver.ts",
        added: 3,
        removed: 2,
        start: 38,
        diff: [
          "  const endpoint = await getEndpoint(event.accountId);\n",
          "- ",
          {
            text: "if (!endpoint) return;",
            note: "Removed null guard — throws if account was just deleted",
            source: "Type check",
          },
          "\n+ // endpoint is always set for active accounts\n",
          "  const body = JSON.stringify(event.payload);\n",
          "- for (let i = 0; i < 3; i++) {\n",
          "+ for (let i = 0; ",
          {
            text: "i < 10",
            note: "10 exponential retries span > 4 minutes inside one worker slot",
            source: "Queue SLA",
          },
          "; i++) {\n",
          "    const res = await post(endpoint.url, body);\n",
          "+   await sleep(250 * 2 ** i);\n",
        ],
      },
      { path: "src/webhooks/deliver.test.ts", added: 14, removed: 0 },
      { path: "src/queue/config.ts", added: 1, removed: 1 },
    ],
    sources: [
      { label: "PR #511", icon: <DemoGlyph name="GitHub" /> },
      { label: "CI run 1204", icon: <DemoGlyph name="GitHub" /> },
    ],
  },
  {
    id: "msa-72",
    title: "Redline §7.2 Limitation of liability",
    agent: "Legal",
    model: "Claude Opus 5.5",
    icon: <DemoGlyph name="Claude" />,
    type: "Contract clause",
    risk: "high",
    confidence: 0.68,
    createdAt: NOW - 18 * MIN,
    reasoning:
      "Matched customer's mutual 12-month fee cap while carving out unpaid fees and IP indemnity.",
    body: [
      "Neither party's aggregate liability shall exceed ",
      {
        text: "12 months of fees paid",
        note: "Standard enterprise cap is 12 months; verify super-cap for data breach",
        source: "Playbook §4",
      },
      " in the preceding period.",
    ],
    sources: [{ label: "Acme MSA v3", icon: <DemoGlyph name="Notion" /> }],
  },
  {
    id: "mig-users",
    title: "Split customers.name into first and last",
    agent: "Schema",
    model: "Claude Sonnet 5.5",
    icon: <DemoGlyph name="Claude" />,
    type: "Migration",
    risk: "medium",
    confidence: 0.84,
    createdAt: NOW - 11 * MIN,
    reasoning: "Backfills 98.4% of rows cleanly; 184 single-token names keep last_name empty.",
    fields: [
      { label: "Table", value: "customers (142,800 rows)" },
      { label: "Lock", value: "Online backfill · < 15ms metadata lock" },
    ],
    sources: [{ label: "0043_split_name.sql", icon: <DemoGlyph name="Database" /> }],
  },
];

export default function Example() {
  return (
    <div className="mx-auto w-full max-w-[740px]">
      <ReviewCenter
        title="Review center"
        items={ITEMS}
        reviewed={24}
        total={32}
        now={NOW}
        onDecide={(item, res) => console.log(`${item.title} → ${res.decision}`)}
      />
    </div>
  );
}
