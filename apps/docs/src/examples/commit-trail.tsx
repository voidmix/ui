import { useState } from "react";
import { CommitTrail, type TrailCommit } from "@voidmix/ui/components/commit-trail";
const NOW = Date.now();
const MIN = 60_000;

const COMMITS_BY_BRANCH: Record<string, TrailCommit[]> = {
  main: [
    {
      id: "c9",
      message: "Bump version in package.json",
      author: { name: "Release bot", agent: true, color: "#0190FE" },
      time: NOW - 26 * MIN,
      kind: "release",
      files: 2,
      added: 4,
      removed: 4,
      body: "Prepared v2.4.0 release manifest and updated lockfile checksums.",
    },
    {
      id: "c8",
      message: "Merge invoice-pdf into main",
      author: { name: "Coder", agent: true, color: "#A651F0" },
      coAuthor: { name: "Maya Chen" },
      time: NOW - 38 * MIN,
      files: 5,
      added: 214,
      removed: 18,
      commits: [
        {
          id: "c8-1",
          message: "Render line items as a PDF table",
          author: { name: "Coder", agent: true, color: "#A651F0" },
          time: NOW - 41 * MIN,
          files: 2,
          added: 112,
          removed: 8,
        },
        {
          id: "c8-2",
          message: "Embed fonts in invoice exports",
          author: { name: "Coder", agent: true, color: "#A651F0" },
          time: NOW - 43 * MIN,
          files: 2,
          added: 64,
          removed: 6,
        },
        {
          id: "c8-3",
          message: "Add the PDF route in routes.ts",
          author: { name: "Coder", agent: true, color: "#A651F0" },
          time: NOW - 46 * MIN,
          files: 1,
          added: 38,
          removed: 4,
        },
      ],
    },
    {
      id: "c7",
      message: "Fix rounding in proration.ts",
      author: { name: "Fixer", agent: true, color: "#F28A2E" },
      time: NOW - 44 * MIN,
      kind: "fix",
      files: 2,
      added: 28,
      removed: 11,
      body: "Use integer minor units for EUR seat proration before formatting.",
    },
    {
      id: "c6",
      message: "Merge tax-rates into main",
      author: { name: "Schema", agent: true, color: "#2FAE64" },
      time: NOW - 48 * MIN,
      files: 4,
      added: 146,
      removed: 22,
      commits: [
        {
          id: "c6-1",
          message: "Sync EU VAT tables in tax-rates.json",
          author: { name: "Schema", agent: true, color: "#2FAE64" },
          time: NOW - 54 * MIN,
          files: 2,
          added: 96,
          removed: 14,
        },
        {
          id: "c6-2",
          message: "Add regression tests for reverse-charge invoices",
          author: { name: "Tester", agent: true, color: "#13B3A0" },
          time: NOW - 59 * MIN,
          files: 2,
          added: 50,
          removed: 8,
        },
      ],
    },
  ],
  "invoice-pdf": [
    {
      id: "ip-1",
      message: "Render line items as a PDF table",
      author: { name: "Coder", agent: true, color: "#A651F0" },
      time: NOW - 41 * MIN,
      kind: "feat",
      files: 2,
      added: 112,
      removed: 8,
    },
    {
      id: "ip-2",
      message: "Embed fonts in invoice exports",
      author: { name: "Coder", agent: true, color: "#A651F0" },
      time: NOW - 43 * MIN,
      files: 2,
      added: 64,
      removed: 6,
    },
    {
      id: "ip-3",
      message: "Add the PDF route in routes.ts",
      author: { name: "Coder", agent: true, color: "#A651F0" },
      time: NOW - 46 * MIN,
      files: 1,
      added: 38,
      removed: 4,
    },
  ],
  "tax-rates": [
    {
      id: "tr-1",
      message: "Sync EU VAT tables in tax-rates.json",
      author: { name: "Schema", agent: true, color: "#2FAE64" },
      time: NOW - 54 * MIN,
      kind: "feat",
      files: 2,
      added: 96,
      removed: 14,
    },
    {
      id: "tr-2",
      message: "Add regression tests for reverse-charge invoices",
      author: { name: "Tester", agent: true, color: "#13B3A0" },
      time: NOW - 59 * MIN,
      files: 2,
      added: 50,
      removed: 8,
    },
  ],
};

export default function Example() {
  const [branch, setBranch] = useState("main");

  return (
    <div className="mx-auto w-full max-w-[460px]">
      <CommitTrail
        branch={branch}
        branches={["main", "invoice-pdf", "tax-rates"]}
        onBranchChange={setBranch}
        commits={COMMITS_BY_BRANCH[branch] ?? COMMITS_BY_BRANCH.main}
        defaultExpanded={["c8"]}
        kinds={{
          release: { label: "Release", color: "#EE3E9E" },
          fix: { label: "Fix", color: "#F28A2E" },
          feat: { label: "Feat", color: "#0190FE" },
        }}
      />
    </div>
  );
}
