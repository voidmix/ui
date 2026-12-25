import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import CircleIcon from "@hugeicons/core-free-icons/CircleIcon";
import Clock01Icon from "@hugeicons/core-free-icons/Clock01Icon";
import Loading03Icon from "@hugeicons/core-free-icons/Loading03Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { useState } from "react";
import {
  TaskBoardBlock,
  type Task,
  type TaskLabel,
  type TaskPerson,
  type TaskStatus,
} from "@voidmix/ui/blocks/task-board-block";
const STATUSES: TaskStatus[] = [
  { id: "todo", label: "Todo", icon: <HugeiconsIcon icon={CircleIcon} size={13} aria-hidden /> },
  {
    id: "review",
    label: "In review",
    icon: <HugeiconsIcon icon={Clock01Icon} size={13} aria-hidden />,
  },
  {
    id: "progress",
    label: "In progress",
    icon: <HugeiconsIcon icon={Loading03Icon} size={13} aria-hidden />,
  },
  {
    id: "done",
    label: "Done",
    icon: <HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} aria-hidden />,
  },
];

const LABELS: TaskLabel[] = [
  { id: "website", label: "Website", color: "#2563EB" },
  { id: "feature", label: "Feature", color: "#7C3AED" },
  { id: "billing", label: "Billing", color: "#D97706" },
  { id: "bug", label: "Bug", color: "#DC2626" },
  { id: "mobile", label: "Mobile", color: "#059669" },
];

const PEOPLE: TaskPerson[] = [
  { id: "maya", name: "Maya Lin" },
  { id: "jonas", name: "Jonas Weber" },
  { id: "priya", name: "Priya Nair" },
  { id: "sam", name: "Sam Rivera" },
];

const INITIAL_TASKS: Task[] = [
  {
    id: "t1",
    key: "NW-214",
    title: "Add the launch banner to the marketing site",
    status: "todo",
    priority: 2,
    estimate: "M",
    labels: ["website", "feature"],
    assignee: "maya",
    created: "Oct 2",
  },
  {
    id: "t2",
    key: "NW-209",
    title: "Currency rounding in annual invoices",
    status: "todo",
    priority: 4,
    labels: ["billing", "bug"],
    assignee: "jonas",
    dueIn: 2,
    created: "Sep 28",
  },
  {
    id: "t3",
    key: "NW-197",
    title: "Follow up with the beta customers about pricing",
    status: "todo",
    priority: 1,
    labels: [],
    assignee: "priya",
    subtasks: [2, 4],
    created: "Sep 24",
  },
  {
    id: "t4",
    key: "NW-221",
    title: "Review the onboarding copy for the new plans",
    status: "review",
    priority: 2,
    labels: ["website"],
    assignee: "maya",
    dueIn: 1,
    created: "Oct 2",
  },
  {
    id: "t5",
    key: "NW-205",
    title: "Add usage limits to the plan comparison table",
    status: "review",
    priority: 3,
    estimate: "L",
    labels: ["website", "feature"],
    assignee: "sam",
    created: "Sep 27",
  },
  {
    id: "t6",
    key: "NW-188",
    title: "Push notification opt-in on iOS",
    status: "review",
    priority: 2,
    labels: ["mobile"],
    assignee: "priya",
    pullRequest: 412,
    created: "Sep 21",
  },
  {
    id: "t7",
    key: "NW-230",
    title: "Export guide for the help center",
    status: "progress",
    priority: 1,
    labels: ["website"],
    assignee: "maya",
    created: "Sep 30",
  },
  {
    id: "t8",
    key: "NW-201",
    title: "Proration when teams add seats mid-month",
    status: "progress",
    priority: 3,
    labels: ["billing"],
    assignee: "jonas",
    dueIn: 4,
    created: "Sep 23",
  },
  {
    id: "t9",
    key: "NW-176",
    title: "Offline mode for the task list",
    status: "progress",
    priority: 2,
    estimate: "XL",
    labels: ["mobile", "feature"],
    assignee: "sam",
    pullRequest: 396,
    created: "Sep 16",
  },
  {
    id: "t10",
    key: "NW-160",
    title: "Dark mode for the dashboard",
    status: "done",
    priority: 2,
    labels: ["website", "feature"],
    assignee: "maya",
    created: "Sep 12",
  },
  {
    id: "t11",
    key: "NW-171",
    title: "Fix crash when uploading large avatars",
    status: "done",
    priority: 4,
    labels: ["mobile", "bug"],
    assignee: "priya",
    created: "Sep 15",
  },
];

export default function Example() {
  const [tasks, setTasks] = useState(INITIAL_TASKS);

  return (
    <TaskBoardBlock
      path={["Northwind", "Launch", "Sprint 12"]}
      tasks={tasks}
      statuses={STATUSES}
      labels={LABELS}
      people={PEOPLE}
      onChange={(next) => {
        setTasks(next);
        console.log(`Updated board (${next.length} tasks)`);
      }}
    />
  );
}
