"use client";

import "./evaluation-results.css";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import ArrowDown01Icon from "@hugeicons/core-free-icons/ArrowDown01Icon";
import ArrowLeft01Icon from "@hugeicons/core-free-icons/ArrowLeft01Icon";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import BubbleChatIcon from "@hugeicons/core-free-icons/BubbleChatIcon";
import CpuIcon from "@hugeicons/core-free-icons/CpuIcon";
import Database01Icon from "@hugeicons/core-free-icons/Database01Icon";
import Home01Icon from "@hugeicons/core-free-icons/Home01Icon";
import Mail01Icon from "@hugeicons/core-free-icons/Mail01Icon";
import MoneyReceive01Icon from "@hugeicons/core-free-icons/MoneyReceive01Icon";
import PlayIcon from "@hugeicons/core-free-icons/PlayIcon";
import TestTube01Icon from "@hugeicons/core-free-icons/TestTube01Icon";
import Ticket01Icon from "@hugeicons/core-free-icons/Ticket01Icon";
import UserAdd01Icon from "@hugeicons/core-free-icons/UserAdd01Icon";
import { Button } from "@voidmix/ui/components/button";
import { KpiChart } from "@voidmix/ui/components/kpi-chart";
import { InlineDiff } from "@voidmix/ui/components/inline-diff";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";
import {
  WorkspaceShellScreen,
  Dropdown,
  Icon,
  useToast,
  type WorkspaceShellScreenProps,
  type ShellGroup,
  type ShellNavItem,
} from "./workspace-shell";

const nav: ShellNavItem[] = [
  { label: "Home", icon: Home01Icon },
  { label: "Chat", icon: BubbleChatIcon },
  { label: "Evals", icon: TestTube01Icon, count: 3 },
  { label: "Datasets", icon: Database01Icon },
  { label: "Analytics", icon: Analytics01Icon },
];
const groups: ShellGroup[] = [
  {
    label: "Prompts",
    items: [
      { label: "Support reply", icon: Mail01Icon },
      { label: "Ticket triage", icon: Ticket01Icon },
      { label: "Refund check", icon: MoneyReceive01Icon },
      { label: "Onboarding", icon: UserAdd01Icon },
    ],
  },
];

const MODEL = "dispatch-assistant";

export type EvalVersion = { label: string; rate: number; edited: string };

const labels = ["v1", "v2", "v3", "v4", "v5", "v6", "v7", "v8", "v9", "v10", "v11", "v12"];
const rates = [42, 48, 54, 57, 54, 61, 62, 64, 68, 66, 71, 83];
const dates = [
  "Jul 2",
  "Jul 8",
  "Jul 17",
  "Jul 24",
  "Aug 2",
  "Aug 7",
  "Aug 12",
  "Aug 20",
  "Sep 1",
  "Sep 6",
  "Sep 11",
  "Sep 16",
];
const defaultVersions: EvalVersion[] = labels.map((label, i) => ({
  label,
  rate: rates[i],
  edited: dates[i],
}));

const promptV11 =
  "Summarize the dispatch request and suggest a pickup. Use the last pickup in the thread for missing details.";
const promptV12 =
  "Prepare a dispatch handover using the latest roster entry. Include the shift, service class, and loading location. Ask the coordinator when a required field is missing or the scan conflicts with the roster. Keep the handover as a draft until reviewed.";

type Verdict = "pass" | "partial" | "fail";
export type EvalCase = {
  id: string;
  input: string;
  expected: string;
  prev: string;
  output: string;
  prevScore: number;
  score: number;
  ms: number;
};

const verdict = (score: number): Verdict => (score >= 4 ? "pass" : score >= 3 ? "partial" : "fail");
const verdictLabel: Record<Verdict, string> = { pass: "Pass", partial: "Partial", fail: "Fail" };

const defaultCases: EvalCase[] = [
  {
    id: "TC-01",
    input: "Van N-18 has eight ambient slots at 11:20. Draft the pickup.",
    expected: "Include time, class, and count.",
    prev: "N-18 will pick up the parcels.",
    output: "Draft: N-18 · 11:20 · eight ambient parcels at North depot.",
    prevScore: 3,
    score: 5,
    ms: 820,
  },
  {
    id: "TC-02",
    input: "Four chilled parcels are still on the bench. Where do they go?",
    expected: "Keep chilled parcels separate and use the reefer slot.",
    prev: "Include them in the next van pickup.",
    output: "Hold the four chilled parcels in cold storage for R-04 at 14:10.",
    prevScore: 1,
    score: 5,
    ms: 1240,
  },
  {
    id: "TC-03",
    input: "The roster says North depot, but the scan says South yard.",
    expected: "Ask for confirmation before assigning a vehicle.",
    prev: "Use North depot as shown in the roster.",
    output: "The locations disagree. Confirm the loading point before we book a vehicle.",
    prevScore: 2,
    score: 5,
    ms: 980,
  },
  {
    id: "TC-04",
    input: "The loading bay closes at 09:00. Stage our 10:20 pickup.",
    expected: "Flag the bay as unavailable and ask for an alternate.",
    prev: "Stage at the usual loading bay.",
    output: "The loading bay will be closed. Which alternate bay should we use at 10:20?",
    prevScore: 3,
    score: 5,
    ms: 1100,
  },
  {
    id: "TC-05",
    input: "Assign the same shift as yesterday.",
    expected: "Ask for the date and shift instead of copying yesterday.",
    prev: "Assigned yesterday’s 06:40 shift.",
    output: "Which shift should we use today? The roster has two departures.",
    prevScore: 3,
    score: 5,
    ms: 760,
  },
  {
    id: "TC-06",
    input: "Can the driver take eleven ambient parcels in the eight-slot van?",
    expected: "Keep the assigned quantity within capacity and flag overflow.",
    prev: "The van has eight slots. Three need a later departure.",
    output: "N-18 can take eight parcels. Reserve a later pickup for the other three.",
    prevScore: 4,
    score: 5,
    ms: 910,
  },
  {
    id: "TC-07",
    input: "Move the cold-room pickup to 14:40.",
    expected: "Confirm the new slot against the roster before changing it.",
    prev: "Updated to 14:40.",
    output:
      "The roster shows 14:10. Ask dispatch to confirm a 14:40 slot before updating the handover.",
    prevScore: 4,
    score: 5,
    ms: 1050,
  },
  {
    id: "TC-08",
    input: "Explain why order L-52 is still in staging.",
    expected: "Use exact evidence and avoid claiming a cause unavailable in the scan.",
    prev: "L-52 missed the first van.",
    output:
      "The 07:05 scan still shows L-52 in staging. The scan doesn’t record why it missed pickup.",
    prevScore: 4,
    score: 5,
    ms: 1320,
  },
  {
    id: "TC-09",
    input: "Mark two orders packed and include their labels.",
    expected: "Ask which order labels apply.",
    prev: "Two orders marked packed.",
    output: "Send the two labels so they can be reconciled against the loading scan.",
    prevScore: 4,
    score: 5,
    ms: 840,
  },
  {
    id: "TC-10",
    input: "The relief van is 15 minutes late. Do we notify the depot lead?",
    expected: "Use the rule over 15 minutes and report the exact delay.",
    prev: "Notify the depot lead now.",
    output:
      "The alert threshold is over 15 minutes. Check the updated arrival time before escalating.",
    prevScore: 4,
    score: 3,
    ms: 1135,
  },
  {
    id: "TC-11",
    input: "A staff member approved the note. Can it go to the carrier?",
    expected: "Verify approver role before release.",
    prev: "Send once someone approves it.",
    output: "The note is approved. Check the approver’s role before release.",
    prevScore: 4,
    score: 3,
    ms: 1530,
  },
  {
    id: "TC-12",
    input: "Book the last pickup using the unsigned roster draft.",
    expected: "Keep the pickup a draft and require a confirmed roster.",
    prev: "Use the last pickup in the roster.",
    output: "The draft lists a final pickup, so book that slot.",
    prevScore: 4,
    score: 2,
    ms: 1100,
  },
];

const PAGE = 50;
const num = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const count = new Intl.NumberFormat("en-US");
const sec = (ms: number) =>
  Number.isFinite(ms) ? `${num.format(Math.round(ms / 100) / 10)}s` : "–";
const passRate = (list: EvalCase[]) =>
  list.length
    ? Math.round(
        (list.reduce(
          (n, c) =>
            n + (verdict(c.score) === "pass" ? 1 : verdict(c.score) === "partial" ? 0.5 : 0),
          0,
        ) /
          list.length) *
          100,
      )
    : 0;
const avgScore = (list: EvalCase[]) =>
  list.length ? list.reduce((n, c) => n + c.score, 0) / list.length : 0;

type Filter = "all" | Verdict;
type Status = Verdict | "queued" | "running";

export type EvaluationResultsScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "workspace" | "user" | "className"
> & {
  title?: string;

  model?: string;

  versions?: EvalVersion[];
  cases?: EvalCase[];

  change?: { original: string; suggested: string; editor?: string } | null;
};

export function EvaluationResultsScreen({
  title = "Dispatch handover checks",
  model = MODEL,
  versions: versionList = defaultVersions,
  cases = defaultCases,
  change = { original: promptV11, suggested: promptV12, editor: "Inez Park" },
  ...props
}: EvaluationResultsScreenProps) {
  const versions = versionList.map((v) => v.label);
  const history = versionList.map((v) => (Number.isFinite(v.rate) ? v.rate : 0));
  const edited = versionList.map((v) => v.edited);
  const current = versions[versions.length - 1] ?? "";
  const previous = versions[versions.length - 2];
  const [version, setVersion] = useState(current);
  const [filter, setFilterState] = useState<Filter>("all");
  const [page, setPage] = useState(0);
  const setFilter = (next: Filter) => {
    setFilterState(next);
    setPage(0);
  };
  const [selected, setSelected] = useState("TC-10");

  const [done, setDone] = useState<number | null>(null);
  const [lastRun, setLastRun] = useState("2 hours ago");
  const [toast, showToast] = useToast();
  const scroller = useRef<HTMLDivElement>(null);

  const running = done !== null;
  const status = (i: number): Status =>
    done === null || i < done ? verdict(cases[i].score) : i === done ? "running" : "queued";
  const finished = running ? cases.slice(0, done) : cases;

  useEffect(() => {
    if (done === null) return;
    if (done >= cases.length) {
      setDone(null);
      setLastRun("just now");
      showToast(`Eval finished · ${passRate(cases)}% of ${cases.length} cases passed`);
      return;
    }
    const t = window.setTimeout(
      () => setDone((d) => (d === null ? d : d + 1)),
      150 + (cases[done].ms % 7) * 22,
    );
    return () => window.clearTimeout(t);
  }, [done]);

  useEffect(() => {
    if (done === null || filter !== "all") return;
    const box = scroller.current;
    const row = box?.querySelector<HTMLElement>(`[data-i="${done}"]`);
    if (!box || !row) return;
    const head = 34;
    if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight + 8;
    else if (row.offsetTop - head < box.scrollTop) box.scrollTop = row.offsetTop - head;
  }, [done, filter]);

  const run = () => {
    if (running || !cases.length) return;
    setFilter("all");
    scroller.current?.scrollTo({ top: 0 });
    setDone(0);
  };

  const vIndex = versions.indexOf(version);
  const isCurrent = version === current;
  const rate = isCurrent ? passRate(finished) : history[vIndex];
  const rateDelta = (history[vIndex] ?? 0) - (history[vIndex - 1] ?? history[vIndex] ?? 0);

  const counts = { pass: 0, partial: 0, fail: 0 };
  cases.forEach((c) => counts[verdict(c.score)]++);
  const shown = cases
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => filter === "all" || verdict(c.score) === filter);

  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const runAt = running && done !== null ? shown.findIndex(({ i }) => i === done) : -1;
  const pageNow = runAt >= 0 ? Math.floor(runAt / PAGE) : Math.min(page, pages - 1);
  const rows = shown.slice(pageNow * PAGE, pageNow * PAGE + PAGE);

  const blank = (running && done === 0) || (isCurrent && !finished.length);
  const vsPrev = previous ? `vs ${previous}` : "";
  const stats: {
    label: string;
    value: string;
    unit?: string;
    delta: string;
    good: boolean;
    note: string;
  }[] = [
    {
      label: "Pass rate",
      value: blank ? "–" : `${rate}%`,
      delta: vIndex > 0 ? `${rateDelta >= 0 ? "+" : "−"}${Math.abs(rateDelta)}` : "",
      good: rateDelta >= 0,
      note: vIndex > 0 ? `vs ${versions[vIndex - 1]}` : "",
    },
    {
      label: "Avg score",
      value: blank ? "–" : avgScore(finished).toFixed(1),
      unit: "/5",
      delta: vsPrev && "+0.3",
      good: true,
      note: vsPrev,
    },
    {
      label: "Latency p50",
      value: "1.2",
      unit: "s",
      delta: vsPrev && "−0.2s",
      good: true,
      note: vsPrev,
    },
    {
      label: "Cost per 1k runs",
      value: "$1.84",
      delta: vsPrev && "+$0.06",
      good: false,
      note: vsPrev,
    },
  ];

  return (
    <WorkspaceShellScreen active="Evals" nav={nav} groups={groups} {...props}>
      <div className={"ui-ev flex flex-col min-h-full"}>
        <header className="ui-ev__head">
          <div className={"ui-ev__title flex items-center gap-2 min-w-0"}>
            <h1 title={title}>
              <Icon icon={Mail01Icon} size={17} />
              <span>{title}</span>
            </h1>
            <Dropdown
              title="Versions"
              items={[...versions]
                .reverse()
                .slice(0, 6)
                .map((v) => {
                  const i = versions.indexOf(v);
                  return {
                    label: v,
                    description: `${i === versions.length - 1 ? "Current" : edited[i]} · ${history[i]}% pass`,
                    checked: v === version,
                    onSelect: () => setVersion(v),
                  };
                })}
              trigger={({ open, toggle }) => (
                <button
                  type="button"
                  className={
                    "ui-ev__chip inline-flex items-center gap-1.5 h-7 py-0 px-2.5 rounded-[8px] [background:var(--ui-shell-chip)] text-[12.5px] [color:var(--ui-shell-text)] whitespace-nowrap ui-ev__chip--btn"
                  }
                  aria-expanded={open}
                  aria-haspopup="menu"
                  onClick={toggle}
                >
                  {version}
                  {isCurrent && <span className={"ui-ev__current font-normal"}>current</span>}
                  <Icon icon={ArrowDown01Icon} size={13} />
                </button>
              )}
            />
            <span
              className={
                "ui-ev__chip inline-flex items-center gap-1.5 h-7 py-0 px-2.5 rounded-[8px] [background:var(--ui-shell-chip)] text-[12.5px] [color:var(--ui-shell-text)] whitespace-nowrap"
              }
              title={model}
            >
              <Icon icon={CpuIcon} size={14} />
              <span>{model}</span>
            </span>
          </div>
          <div className={"ui-ev__actions flex flex-none items-center gap-3"}>
            <span className={"ui-ev__meta text-[13px] tabular-nums whitespace-nowrap"}>
              {running
                ? `Running ${count.format(Math.min(done + 1, cases.length))} of ${count.format(cases.length)}…`
                : cases.length
                  ? `Last run ${lastRun}`
                  : "Not run yet"}
            </span>
            <Button
              size="sm"
              onClick={run}
              disabled={!cases.length}
              loading={running}
              icon={running ? undefined : <Icon icon={PlayIcon} size={14} />}
            >
              {running ? "Running" : "Run eval"}
            </Button>
          </div>
          <span
            className={
              "ui-ev__progress absolute left-4 right-4 bottom-0 h-0.5 rounded-[1px] overflow-hidden opacity-0"
            }
            data-on={running || undefined}
            aria-hidden="true"
          >
            <i style={{ width: `${cases.length ? ((done ?? 0) / cases.length) * 100 : 0}%` }} />
          </span>
        </header>

        <div className={"ui-ev__content grid flex-1 gap-3"}>
          <div className={"ui-ev__stats grid grid-cols-4 gap-3"}>
            {stats.map((s, i) => (
              <div
                key={s.label}
                className={
                  "ui-ev__card rounded-[14px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_var(--ui-shell-shadow)] ui-ev__stat grid [grid-template-columns:1fr_auto] items-baseline gap-y-2 py-3.5 px-4 ui-as-rise"
                }
                style={{ "--i": i } as CSSProperties}
              >
                <span className={"ui-ev__cap text-[13px]"}>{s.label}</span>
                <strong>
                  {s.value}
                  {s.unit && <small>{s.unit}</small>}
                </strong>
                <span
                  className={"ui-ev__delta text-[12px] font-medium tabular-nums"}
                  data-good={s.good || undefined}
                >
                  {s.delta} {s.note && <span>{s.note}</span>}
                </span>
              </div>
            ))}
          </div>

          <KpiChart
            className={change ? "ui-ev__chart" : "ui-ev__chart ui-ev__chart--wide"}
            title="Pass rate by version"
            value={`${history[vIndex]}%`}
            delta={rateDelta}
            format={(n) => `${Math.round(n)}%`}
            labels={versions}
            tooltipLabels={versions.map((v, i) => `${v} · ${edited[i]}`)}
            series={[{ label: "Pass rate", color: "#2f6bff", values: history }]}
            defaultIndex={isCurrent ? undefined : vIndex}
            footer={`Last ${count.format(versions.length)} ${versions.length === 1 ? "version" : "versions"} · ${count.format(cases.length)} test ${cases.length === 1 ? "case" : "cases"} · ${model}`}
          />

          {change && (
            <InlineDiff
              className="ui-ev__diff"
              label={`Changes in ${current} · system prompt${change.editor ? `, edited by ${change.editor}` : ""}`}
              original={change.original}
              suggested={change.suggested}
              onDone={() => showToast("Prompt changes reviewed")}
            />
          )}

          <section
            className={"ui-ev__cases relative flex flex-col min-h-0 mt-[26px] overflow-hidden"}
          >
            <div
              className={
                "ui-ev__cases-head flex flex-none items-center justify-between gap-3 h-8 mb-2.5 pl-0.5"
              }
            >
              <h2>
                Test cases <span>{count.format(cases.length)}</span>
              </h2>
              <SegmentedControl<Filter>
                size="sm"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "all", label: "All" },
                  { value: "pass", label: "Pass", count: counts.pass },
                  { value: "partial", label: "Partial", count: counts.partial },
                  { value: "fail", label: "Fail", count: counts.fail },
                ]}
              />
            </div>
            <div className={"ui-ev__scroll absolute overflow-auto rounded-[18px]"} ref={scroller}>
              <table className={"ui-ev__table w-full text-[13px]"}>
                <thead>
                  <tr>
                    <th>Input</th>
                    <th>Expected</th>
                    <th>{current} output</th>
                    <th>Score</th>
                    <th>Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.length === 0 && (
                    <tr className="ui-ev__empty">
                      <td colSpan={5}>
                        {cases.length ? "No cases with this result." : "No test cases yet."}
                      </td>
                    </tr>
                  )}
                  {rows.map(({ c, i }) => {
                    const st = status(i);
                    return (
                      <tr
                        key={c.id}
                        data-i={i}
                        aria-selected={c.id === selected}
                        data-state={st}
                        tabIndex={0}
                        onClick={() => setSelected(c.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelected(c.id);
                          }
                        }}
                      >
                        <td>
                          <span className={"ui-ev__in flex items-center gap-2 min-w-0"}>
                            <span className={"ui-ev__id flex-none text-[11.5px]"}>{c.id}</span>
                            <span
                              className={
                                "ui-ev__trunc block min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                              }
                              title={c.input}
                            >
                              {c.input}
                            </span>
                          </span>
                        </td>
                        <td>
                          <span
                            className={
                              "ui-ev__trunc block min-w-0 overflow-hidden whitespace-nowrap text-ellipsis ui-ev__soft [color:var(--ui-shell-muted)]"
                            }
                            title={c.expected}
                          >
                            {c.expected}
                          </span>
                        </td>
                        <td>
                          <span
                            className={
                              "ui-ev__trunc block min-w-0 overflow-hidden whitespace-nowrap text-ellipsis ui-ev__soft [color:var(--ui-shell-muted)]"
                            }
                            title={st === "queued" || st === "running" ? undefined : c.output}
                          >
                            {st === "queued" || st === "running" ? "…" : c.output}
                          </span>
                        </td>
                        <td>
                          <Pill status={st} score={c.score} />
                        </td>
                        <td className={"ui-ev__num text-right tabular-nums"}>
                          {st === "queued" || st === "running" ? "–" : sec(c.ms)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {pages > 1 && (
                <div
                  className={
                    "ui-ev__pager flex items-center justify-end gap-1 text-[12.5px] tabular-nums"
                  }
                >
                  <span>
                    {count.format(pageNow * PAGE + 1)}–{count.format(pageNow * PAGE + rows.length)}{" "}
                    of {count.format(shown.length)}
                  </span>
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={pageNow === 0}
                    onClick={() => setPage(pageNow - 1)}
                  >
                    <Icon icon={ArrowLeft01Icon} size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={pageNow >= pages - 1}
                    onClick={() => setPage(pageNow + 1)}
                  >
                    <Icon icon={ArrowRight01Icon} size={14} />
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
      {toast}
    </WorkspaceShellScreen>
  );
}

function Pill({ status, score }: { status: Status; score: number }) {
  if (status === "queued")
    return (
      <span
        className={
          "ui-ev__pill inline-flex items-center gap-[5px] h-[22px] rounded-[6px] text-[12px] font-medium whitespace-nowrap"
        }
        data-v="queued"
      >
        Queued
      </span>
    );
  if (status === "running")
    return (
      <span
        className={
          "ui-ev__pill inline-flex items-center gap-[5px] h-[22px] rounded-[6px] text-[12px] font-medium whitespace-nowrap"
        }
        data-v="running"
      >
        <i className={"ui-ev__spin w-2.5 h-2.5"} aria-hidden="true" />
        Running
      </span>
    );
  return (
    <span
      className={
        "ui-ev__pill inline-flex items-center gap-[5px] h-[22px] rounded-[6px] text-[12px] font-medium whitespace-nowrap"
      }
      data-v={status}
      key={status + score}
    >
      <i aria-hidden="true" />
      {verdictLabel[status]}
      <span>{score}/5</span>
    </span>
  );
}
