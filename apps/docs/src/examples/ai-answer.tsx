import { useState } from "react";
import { AIAnswer, type AnswerSource } from "@voidmix/ui/components/ai-answer";
import { DemoGlyph } from "./demo-glyph";
const SOURCES: AnswerSource[] = [
  {
    name: "Notion",
    title: "Offsite plan – shortlist and budget",
    icon: <DemoGlyph name="Notion" />,
    href: "https://notion.so/acme/lisbon-offsite",
    snippet:
      "Target cap is €1,450 per person for 3 nights including meeting space and two team dinners.",
  },
  {
    name: "Slack",
    title: "#team-offsite – who can make which dates",
    icon: <DemoGlyph name="Slack" />,
    href: "https://slack.com/archives/team-offsite",
    snippet: "All 12 teammates are free 14–16 May; Jonas flies in Tuesday evening from Zurich.",
  },
  {
    name: "Wikipedia",
    title: "Alfama – the oldest district of Lisbon",
    icon: <DemoGlyph name="Search" />,
    href: "https://en.wikipedia.org/wiki/Alfama",
    snippet:
      "Historic hillside neighborhood with quiet mornings, walkable alleys, and direct tram access.",
  },
  {
    name: "Gmail",
    title: "Quote: Casa do Pátio 12-person retreat",
    icon: <DemoGlyph name="Gmail" />,
    snippet: "€1,280 per person all-in for May 14–16 including sunlit studio room and fiber Wi-Fi.",
  },
  {
    name: "Calendar",
    title: "Q2 Engineering & Design calendar",
    icon: <DemoGlyph name="Calendar" />,
    snippet: "No customer launches scheduled between May 12 and May 19; v2.4 ships May 8.",
  },
  {
    name: "Chrome",
    title: "Direct flights to LIS from Berlin, London, NYC",
    icon: <DemoGlyph name="Chrome" />,
    snippet: "Non-stop morning arrivals available for all three hubs under €320 return.",
  },
];

const ANSWERS: Record<string, string> = {
  "Where should we hold the team offsite in Lisbon?": [
    "**Alfama** is the best fit for the 12-person offsite: walkable, quiet in the mornings and inside the budget you set [1, 3].",
    "- **Dates:** 14–16 May works for everyone, with Jonas joining Tuesday evening and zero launch conflicts [2, 5].",
    "- **Venue & cost:** Casa do Pátio quoted €1,280 per person including the meeting studio, leaving €170/head buffer [1, 4].",
    "- **Travel:** Non-stop morning flights from Berlin, London, and NYC all land before lunch [6].",
  ].join("\n\n"),
  "Break down the €1,280 per-person budget": [
    "At **€1,280 per person** (€15,360 total for 12 people), the quote stays €2,040 below the €17,400 cap [1, 4].",
    "- **Lodging & studio:** €760/head for 3 nights and private workshop space [4].",
    "- **Flights:** Average €290/head across Berlin, London, and NYC [6].",
    "- **Dinners & local transit:** €230/head reserved for two group dinners and tram passes [1].",
  ].join("\n\n"),
  "Draft the confirmation message for #team-offsite": [
    "Here is a ready-to-post summary for **#team-offsite** [2]:",
    "- **When:** May 14–16 (arrivals May 13 evening, v2.4 ships the week prior) [2, 5].",
    "- **Where:** Casa do Pátio in Alfama — walkable, quiet mornings, full studio Wi-Fi [3, 4].",
    "- **Next step:** Reply with dietary notes by Friday so we can lock the deposit [1].",
  ].join("\n\n"),
};

const FOLLOW_UPS = [
  "Break down the €1,280 per-person budget",
  "Draft the confirmation message for #team-offsite",
];

export default function Example() {
  const [question, setQuestion] = useState("Where should we hold the team offsite in Lisbon?");
  const [runKey, setRunKey] = useState(0);

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <AIAnswer
        key={`${question}-${runKey}`}
        question={question}
        sources={SOURCES}
        answer={ANSWERS[question] ?? ANSWERS["Where should we hold the team offsite in Lisbon?"]}
        animate
        followUps={FOLLOW_UPS.filter((q) => q !== question)}
        onFollowUp={(next: string) => setQuestion(next)}
        onRegenerate={() => setRunKey((k) => k + 1)}
      />
    </div>
  );
}
