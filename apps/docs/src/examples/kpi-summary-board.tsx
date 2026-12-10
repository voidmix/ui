import { KpiSummaryBoard, type KpiSummaryBoardData } from "@voidmix/ui/blocks/kpi-summary-board";
const LABELS_30D = [
  "13 Sep",
  "17 Sep",
  "21 Sep",
  "25 Sep",
  "29 Sep",
  "3 Oct",
  "7 Oct",
  "11 Oct",
  "Today",
];
const LABELS_7D = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Today"];

const DATA: Record<string, KpiSummaryBoardData> = {
  "30d": {
    stats: [
      {
        id: "revenue",
        label: "Total revenue",
        kind: "money",
        labels: LABELS_30D,
        values: [420, 490, 460, 520, 610, 515, 535, 540, 577.13],
        previous: 3873.14,
      },
      {
        id: "emails",
        label: "Emails sent",
        kind: "count",
        labels: LABELS_30D,
        values: [3900, 4200, 3850, 4600, 5200, 4300, 4450, 4207, 4400],
        previous: 35584,
      },
      {
        id: "refunds",
        label: "Refunds",
        kind: "count",
        labels: LABELS_30D,
        values: [8, 10, 12, 7, 11, 13, 9, 7, 5],
        previous: 110,
        lowerIsBetter: true,
      },
    ],
    overview: {
      title: "Sales overview",
      labels: LABELS_30D,
      current: [340, 380, 410, 435, 460, 475, 490, 495, 512.97],
      previous: [260, 275, 290, 310, 320, 315, 330, 340, 350],
      segments: {
        all: {
          current: [340, 380, 410, 435, 460, 475, 490, 495, 512.97],
          previous: [260, 275, 290, 310, 320, 315, 330, 340, 350],
        },
        pro: {
          current: [220, 250, 270, 285, 305, 315, 328, 335, 348],
          previous: [180, 190, 198, 210, 218, 215, 224, 232, 240],
        },
        enterprise: {
          current: [120, 130, 140, 150, 155, 160, 162, 160, 164.97],
          previous: [80, 85, 92, 100, 102, 100, 106, 108, 110],
        },
      },
    },
    focus: {
      title: "Pro annual plan",
      note: "Top-converting tier this month",
      metric: "New subscriptions",
      unit: "subscriptions",
      unitOne: "subscription",
      labels: LABELS_30D,
      values: [14, 18, 16, 21, 24, 22, 26, 25, 29],
      previous: 158,
    },
  },
  "7d": {
    stats: [
      {
        id: "revenue",
        label: "Total revenue",
        kind: "money",
        labels: LABELS_7D,
        values: [180, 210, 195, 240, 265, 220, 255],
        previous: 1380,
      },
      {
        id: "emails",
        label: "Emails sent",
        kind: "count",
        labels: LABELS_7D,
        values: [1320, 1480, 1410, 1620, 1590, 1290, 1440],
        previous: 9420,
      },
      {
        id: "refunds",
        label: "Refunds",
        kind: "count",
        labels: LABELS_7D,
        values: [2, 3, 2, 1, 3, 2, 1],
        previous: 19,
        lowerIsBetter: true,
      },
    ],
    overview: {
      title: "Sales overview",
      labels: LABELS_7D,
      current: [160, 182, 175, 204, 225, 198, 234],
      previous: [140, 150, 155, 168, 172, 160, 182],
    },
    focus: {
      title: "Pro annual plan",
      note: "Up 18% week over week",
      metric: "New subscriptions",
      unit: "subscriptions",
      unitOne: "subscription",
      labels: LABELS_7D,
      values: [6, 8, 7, 10, 11, 9, 12],
      previous: 53,
    },
  },
};

export default function Example() {
  return (
    <KpiSummaryBoard
      title="Dashboard"
      data={DATA}
      ranges={[
        { id: "30d", label: "Last 30 days" },
        { id: "7d", label: "Last 7 days" },
      ]}
      defaultRange="30d"
      segments={[
        { id: "all", label: "All items" },
        { id: "pro", label: "Pro plan" },
        { id: "enterprise", label: "Enterprise" },
      ]}
      action={{ label: "Export report", onClick: () => console.log("Exported KPI report") }}
    />
  );
}
