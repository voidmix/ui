"use client";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { scrollOverflowWithKeys } from "../lib/scroll-overflow";
import { useRuleCardPosition } from "../lib/use-rule-card-position";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";
import { isReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Decision Table – an agent deciding by a DMN decision table, in a single self-contained file.
 *   · the request on top: who asked, where it came from, and its values as chips
 *   · the table: inputs on the left, outputs on the right of a quiet divider, one row per rule, the hit policy in the corner
 *   · when a request comes in, the agent checks the rules row by row – each cell ticks or crosses, the column's chip
 *     lights up while it is checked, rules that fail fade back, and the rule that matches lights up with its outputs
 *   · the result below with where the request goes next, and the last requests to check again
 *   · click, focus or Enter on a rule and a card explains it: every condition against the request's value
 * Conditions are written the DMN way – "-", "< 50", "<= 30", "[50..500]", "\"Gold\", \"Platinum\"", "not(\"Basic\")"
 */

export type DecisionInput = {
  id: string;
  /** The column's name – "Amount" */
  label: string;
  /** Its type, shown small under the name – "number", "string" */
  type?: string;
  /** How a request's value shows in its chip – "$240" for 240 */
  format?: (value: DecisionValue) => string;
  /** How wide its column is compared with the others – default 1 */
  width?: number;
};
export type DecisionOutput = {
  id: string;
  label: string;
  /** How wide its column is compared with the others – default 1 */
  width?: number;
};

/** What a rule gives for an output – text, or a badge with a tone, or a logo with its name */
export type DecisionCell =
  | string
  | {
      text: string;
      tone?: "ok" | "warn" | "bad" | "info";
      logo?: ReactNode;
    };
export type DecisionRule = {
  id: string;
  /** Input id → a DMN condition: "-" (anything), "< 50", "[50..500]", "\"Gold\", \"Platinum\"", "not(\"Basic\")" */
  when: Record<string, string>;
  /** Output id → what this rule gives */
  then: Record<string, DecisionCell>;
  /** A note in the last column */
  note?: string;
};
export type DecisionValue = string | number | boolean | null | undefined;
export type DecisionRequest = {
  id: string;
  /** Who it is about or who asked */
  name: string;
  /** A photo URL – without one, the person's initial */
  photo?: string;
  /** Where it came from – a logo and a name, "Intercom" */
  source?: {
    name: string;
    logo?: ReactNode;
  };
  /** A short line – "Order #4821" */
  detail?: string;
  /** Input id → the value the rules are checked against */
  values: Record<string, DecisionValue>;
};

/** U unique, F first, P priority, A any, C collect – shown in the corner, F stops at the first rule that matches */
export type HitPolicy = "U" | "F" | "P" | "A" | "C";
export type DecisionTableProps = {
  /** The decision's name – "Refund approval" */
  name: string;
  inputs: DecisionInput[];
  outputs: DecisionOutput[];
  rules: DecisionRule[];
  /** Default F */
  hitPolicy?: HitPolicy;
  /** The request being decided – a new one starts the check */
  request?: DecisionRequest;
  /** The agent that decides – its pixel mark twinkles while it checks */
  agent?: {
    id: string;
    name: string;
  };
  /** Small text beside the name – "v3" */
  version?: string;
  /** Earlier requests – shown as faces below; a click calls onPick */
  history?: DecisionRequest[];
  onPick?: (requestId: string) => void;
  /** Called once a check is finished, with the ids of the rules that matched */
  onDecide?: (ruleIds: string[]) => void;
  /** Milliseconds per rule while checking – default 420 */
  pace?: number;
  /** Rules shown before the table scrolls – the one being checked stays in view. Default 8 */
  rows?: number;
  className?: string;
};

/* ---------- Internal types & DMN conditions ---------- */

type Cell = boolean | null;

const POLICY: Record<HitPolicy, string> = {
  U: "Unique",
  F: "First",
  P: "Priority",
  A: "Any",
  C: "Collect",
};

const unquote = (t: string) => t.trim().replace(/^"(.*)"$/, "$1");
const toNum = (v: unknown) =>
  typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;

/** Splits "\"Gold\", \"Platinum\"" at the commas outside quotes and brackets */
function splitList(c: string) {
  const out: string[] = [];
  let depth = 0;
  let q = false;
  let cur = "";
  for (const ch of c) {
    if (ch === '"') q = !q;
    if (!q && (ch === "[" || ch === "(")) depth++;
    if (!q && (ch === "]" || ch === ")")) depth--;
    if (ch === "," && !q && depth <= 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

/** One DMN unary test against a value – true, false, or null when it can't tell (an unreadable condition or no value) */
export function test(condition: string | undefined, value: DecisionValue): boolean | null {
  const c = (condition ?? "-").trim();
  if (c === "" || c === "-") return true;
  if (value === null || value === undefined || value === "") return null;
  const not = /^not\s*\((.*)\)$/i.exec(c);
  if (not) {
    const r = test(not[1], value);
    return r === null ? null : !r;
  }
  // A list – "Gold", "Platinum" or 1, 2 – any of them
  const parts = splitList(c);
  if (parts.length > 1) {
    const rs = parts.map((p) => test(p, value));
    if (rs.some((r) => r === true)) return true;
    return rs.every((r) => r === null) ? null : false;
  }
  const range =
    /^([[\]()])\s*(-?[\d.]+(?:e[+-]?\d+)?)\s*\.\.\s*(-?[\d.]+(?:e[+-]?\d+)?)\s*([[\]()])$/i.exec(c);
  if (range) {
    const v = toNum(value);
    const lo = Number(range[2]);
    const hi = Number(range[3]);
    if (!Number.isFinite(v) || !Number.isFinite(lo) || !Number.isFinite(hi)) return null;
    const lok = range[1] === "[" ? v >= lo : v > lo;
    const hik = range[4] === "]" ? v <= hi : v < hi;
    return lok && hik;
  }
  const cmp = /^(<=|>=|<|>|=|!=)\s*(.+)$/.exec(c);
  if (cmp) {
    const rhs = cmp[2].trim();
    if (/^-?[\d.]+(?:e[+-]?\d+)?$/i.test(rhs)) {
      const v = toNum(value);
      const n = Number(rhs);
      if (!Number.isFinite(v)) return null;
      switch (cmp[1]) {
        case "<":
          return v < n;
        case "<=":
          return v <= n;
        case ">":
          return v > n;
        case ">=":
          return v >= n;
        case "=":
          return v === n;
        default:
          return v !== n;
      }
    }
    const s = unquote(rhs).toLowerCase();
    const sv = String(value).toLowerCase();
    if (cmp[1] === "=") return sv === s;
    if (cmp[1] === "!=") return sv !== s;
    return null;
  }
  if (/^-?[\d.]+(?:e[+-]?\d+)?$/i.test(c)) {
    const v = toNum(value);
    return Number.isFinite(v) ? v === Number(c) : null;
  }
  if (/^(true|false)$/i.test(c)) return String(value).toLowerCase() === c.toLowerCase();
  return String(value).toLowerCase() === unquote(c).toLowerCase();
}

/* ---------- Styles ---------- */

const outVariants = cva(
  "inline-flex min-h-6 max-w-full min-w-0 items-center gap-1.5 rounded-sm px-2 py-0.5 text-[12px] font-medium [&>span:last-child]:min-w-0 [&>span:last-child]:wrap-anywhere",
  {
    variants: {
      tone: {
        none: "pl-[3px] bg-transparent font-normal text-foreground",
        ok: "bg-success-soft text-success",
        warn: "bg-warning-soft text-warning",
        bad: "bg-destructive-soft text-destructive",
        info: "bg-info-soft text-info",
      },
    },
    defaultVariants: {
      tone: "none",
    },
  },
);

const resBadgeVariants = cva(
  "grid flex-none place-items-center size-4 rounded-full text-[10px] font-semibold",
  {
    variants: {
      res: {
        yes: "bg-success-soft text-success",
        no: "bg-destructive-soft text-destructive",
        unknown: "bg-warning-soft text-warning",
      },
    },
  },
);

const cellBase = "relative flex items-center gap-1.5 self-stretch min-w-0 py-1.5 px-2.5";

/* ---------- Condition & output cells ---------- */

/** A condition as it reads in a cell: ≤ and ≥, string lists as small chips, "-" as a quiet dash */
function Condition({ text }: { text: string | undefined }) {
  const c = (text ?? "-").trim();
  if (c === "" || c === "-") return <span className="text-muted-foreground">–</span>;
  const parts = splitList(c);
  if (parts.length > 1 && parts.every((p) => /^".*"$/.test(p)))
    return (
      <span className="flex flex-wrap gap-[3px] min-w-0">
        {parts.map((p, i) => (
          <span
            key={i}
            className="max-w-full overflow-hidden px-[5px] rounded-[5px] bg-muted text-foreground text-[11.5px] leading-5 whitespace-nowrap text-ellipsis"
            dir="auto"
          >
            {unquote(p)}
          </span>
        ))}
      </span>
    );
  if (/^".*"$/.test(c))
    return (
      <span
        className="max-w-full overflow-hidden px-[5px] rounded-[5px] bg-muted text-foreground text-[11.5px] leading-5 whitespace-nowrap text-ellipsis"
        dir="auto"
      >
        {unquote(c)}
      </span>
    );
  return (
    <span
      className="overflow-hidden whitespace-nowrap text-ellipsis text-foreground tabular-nums"
      dir="ltr"
    >
      {c.replace(/<=/g, "≤").replace(/>=/g, "≥").replace(/!=/g, "≠")}
    </span>
  );
}

/* ---------- Marks and icons ---------- */

function Mark({ id, busy }: { id: string; busy?: boolean }) {
  return (
    <span
      data-slot="decision-table-mark"
      className="grid flex-none [grid-template-columns:repeat(3,3px)] [grid-auto-rows:3px] gap-[1.5px] [place-content:center] size-4"
      data-busy={busy ? "" : undefined}
      aria-hidden="true"
    >
      {pixelPattern(id).map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "rounded-[0.75px] bg-info",
            busy
              ? on
                ? "opacity-100 motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]"
                : "opacity-[0.16]"
              : on
                ? "opacity-100"
                : "opacity-0",
          )}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
}

/* Check and cross – Hugeicons Free (MIT, © Hugeicons, hugeicons.com) */
const Tick = () => (
  <svg
    width="10"
    height="10"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 13l4 4L19 7" />
  </svg>
);
const Cross = () => (
  <svg
    width="9"
    height="9"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

function Face({
  r,
  small,
  active,
}: {
  r: Pick<DecisionRequest, "name" | "photo">;
  small?: boolean;
  active?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const letter = Array.from(String(r.name || "?").trim())[0]?.toUpperCase() || "?";
  return (
    <span
      data-slot="decision-table-face"
      className={cn(
        "grid flex-none place-items-center overflow-hidden rounded-full bg-muted text-muted-foreground font-medium [&>img]:block [&>img]:size-full [&>img]:object-cover",
        small ? "size-[22px] text-[10px]" : "size-8 text-[13px]",
        active
          ? "shadow-[0_0_0_1.5px_var(--card),0_0_0_3px_var(--info)]"
          : "ring-[0.5px] ring-border",
      )}
      data-small={small ? "" : undefined}
      aria-hidden="true"
    >
      {r.photo && !failed ? (
        <img src={r.photo} alt="" onError={() => setFailed(true)} />
      ) : (
        <span>{letter}</span>
      )}
    </span>
  );
}

function OutputCell({ cell }: { cell: DecisionCell | undefined }) {
  if (cell === undefined || cell === null || cell === "")
    return <span className="text-muted-foreground">–</span>;
  if (typeof cell === "string")
    return (
      <span className="min-w-0 wrap-anywhere text-foreground" dir="auto">
        {cell}
      </span>
    );
  return (
    <span className={outVariants({ tone: cell.tone ?? "none" })} data-tone={cell.tone}>
      {cell.logo ? (
        <span className="grid flex-none place-items-center size-5 rounded-sm bg-card shadow-xs ring-[0.5px] ring-border/70 [&>svg]:size-3">
          {cell.logo}
        </span>
      ) : null}
      <span dir="auto">{cell.text}</span>
    </span>
  );
}

/* ---------- Helpers ---------- */

const show = (input: DecisionInput | undefined, v: DecisionValue) => {
  if (v === null || v === undefined || v === "") return "–";
  if (typeof v === "number" && !Number.isFinite(v)) return "–";
  try {
    return input?.format ? input.format(v) : String(v);
  } catch {
    return String(v);
  }
};

/* ---------- Component ---------- */

export function DecisionTable({
  name,
  inputs: rawInputs,
  outputs: rawOutputs,
  rules: rawRules,
  hitPolicy = "F",
  request,
  agent = {
    id: "decide",
    name: "Agent",
  },
  version,
  history,
  onPick,
  onDecide,
  pace = 420,
  rows = 8,
  className,
}: DecisionTableProps) {
  const uniq = <T extends { id: string }>(list: T[] | undefined) => {
    const seen = new Set<string>();
    return (Array.isArray(list) ? list : []).filter(
      (x) => x && typeof x.id === "string" && !seen.has(x.id) && !!seen.add(x.id),
    );
  };
  const inputs = uniq(rawInputs);
  const outputs = uniq(rawOutputs);
  const rules = uniq(rawRules);
  const policy: HitPolicy = POLICY[hitPolicy] ? hitPolicy : "F";
  const hasNotes = rules.some((r) => r.note);

  // What every rule gives for this request – worked out at once, then shown row by row
  const results: Cell[][] = rules.map((r) =>
    inputs.map((i) => test(r.when?.[i.id], request?.values?.[i.id])),
  );
  const matches = results.map((cells) => cells.every((c) => c === true));
  const firstHit = matches.indexOf(true);
  // First and Unique stop at one rule; Priority, Any and Collect take every rule that matches
  const hits = request
    ? policy === "F"
      ? firstHit >= 0
        ? [firstHit]
        : []
      : matches.flatMap((m, i) => (m ? [i] : []))
    : [];
  const stopAt = policy === "F" && firstHit >= 0 ? firstHit : rules.length - 1;

  // The check runs row by row: `row` is the rule being checked, `col` its cell; done when it passes the last
  const [row, setRow] = useState(-1);
  const [col, setCol] = useState(-1);
  const [done, setDone] = useState(false);
  const decided = useRef<string | null>(null);
  const reqKey = request ? request.id : "";
  // A clean pace – NaN would never equal itself and restart the check on every render
  const per = Number.isFinite(pace) ? Math.min(4000, Math.max(120, pace)) : 420;
  useEffect(() => {
    setDone(false);
    if (!request || !rules.length) {
      setRow(-1);
      setCol(-1);
      // Nothing to check: a request with no rules is decided at once – no rule matched
      if (request) setDone(true);
      return;
    }
    if (reduced()) {
      setRow(stopAt);
      setCol(inputs.length);
      setDone(true);
      return;
    }
    const n = Math.max(1, inputs.length);
    const cellMs = Math.min(110, (per * 0.7) / n);
    const timers: number[] = [];
    let t = 260;
    for (let r = 0; r <= stopAt; r++) {
      for (let c = 0; c <= n; c++) {
        timers.push(
          window.setTimeout(() => {
            setRow(r);
            setCol(c);
          }, t),
        );
        // A rule stops being checked at its first failing cell
        if (c < inputs.length && results[r]?.[c] !== true) {
          t += cellMs;
          timers.push(window.setTimeout(() => setCol(n), t));
          break;
        }
        t += cellMs;
      }
      t += per - cellMs * n * 0.5;
    }
    timers.push(window.setTimeout(() => setDone(true), t));
    return () => timers.forEach((x) => window.clearTimeout(x));
  }, [reqKey, rules.length, inputs.length, policy, per]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!done || !request || decided.current === request.id) return;
    decided.current = request.id;
    onDecide?.(hits.map((i) => rules[i].id));
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  const checking = !!request && !done;
  // A rule's state: not reached yet, being checked, failed, matched – after the check, the ones past a First hit stay quiet
  const stateOf = (i: number) => {
    if (!request) return "idle";
    if (done) return hits.includes(i) ? "hit" : i <= stopAt ? "miss" : "skip";
    if (i < row) return matches[i] && policy !== "F" ? "hit" : "miss";
    if (i === row) return "now";
    return "wait";
  };
  // How far a rule's cells have been checked – a rule stops at its first cell that fails, the rest stay blank
  const failAt = results.map((cells) => {
    const k = cells.findIndex((c) => c !== true);
    return k < 0 ? inputs.length : k + 1;
  });
  const shownCells = (i: number) =>
    !request || (done && i > stopAt)
      ? 0
      : done || i < row
        ? failAt[i]
        : i === row
          ? Math.min(col, failAt[i])
          : 0;
  const liveCol = checking && col >= 0 && col < inputs.length ? inputs[col]?.id : undefined;

  // Keyboard: one stop for the rules, arrows move, Enter or a click opens the rule's card, Esc closes it
  const [focusIdx, setFocusIdx] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  // The card opens on click or Enter only – not on hover
  const card = open;
  const body = useRef<HTMLDivElement>(null);
  const popId = "dmnc-pop-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    let next = focusIdx;
    if (e.key === "ArrowDown") next = Math.min(rules.length - 1, focusIdx + 1);
    else if (e.key === "ArrowUp") next = Math.max(0, focusIdx - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = rules.length - 1;
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen((o) => (o === focusIdx ? null : focusIdx));
      return;
    } else if (e.key === "Escape") {
      if (open !== null) {
        e.stopPropagation();
        setOpen(null);
      }
      return;
    } else return;
    e.preventDefault();
    setFocusIdx(next);
    if (open !== null) setOpen(next);
    body.current?.querySelector<HTMLElement>(`[data-row="${next}"]`)?.focus();
  };
  useEffect(() => {
    if (open === null) return;
    const down = (e: PointerEvent) => {
      const t = getEventTarget(e) as Element | null;
      if (t?.closest?.('[data-slot="decision-table-row"], [data-slot="decision-table-pop"]'))
        return;
      setOpen(null);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  // Many rules: the frame scrolls, and the rule being checked (then the match) stays in view
  const frame = useRef<HTMLDivElement>(null);
  const focusRow = done ? (hits[0] ?? -1) : row;
  useEffect(() => {
    const f = frame.current;
    const el = f?.querySelector<HTMLElement>(`[data-row="${focusRow}"]`);
    if (!f || !el || card !== null) return;
    const top = el.offsetTop - 46;
    if (top < f.scrollTop || el.offsetTop + el.offsetHeight > f.scrollTop + f.clientHeight)
      f.scrollTo({
        top: Math.max(0, top - (f.clientHeight - 46) / 2 + el.offsetHeight / 2),
        behavior: reduced() ? "auto" : "smooth",
      });
  }, [focusRow]); // eslint-disable-line react-hooks/exhaustive-deps

  // The card sits under its row – placed from the card's own box, so the frame's scrolling never clips it
  const root = useRef<HTMLElement>(null);
  const ruleCard = useRef<HTMLDivElement>(null);
  const popAt = useRuleCardPosition(card, root, frame, ruleCard);

  // Every column as wide as its weight, never narrower than a short value
  const w = (n: number | undefined) =>
    typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.min(n, 6) : 1;
  const cols = [
    "34px",
    ...(inputs.length
      ? inputs.map((i) => `minmax(${Math.round(106 * w(i.width))}px, ${w(i.width)}fr)`)
      : ["minmax(106px, 1fr)"]),
    ...(outputs.length
      ? outputs.map((o) => `minmax(${Math.round(92 * w(o.width))}px, ${w(o.width)}fr)`)
      : ["minmax(92px, 1fr)"]),
  ];
  // Without the notes on narrower cards – they stay in each rule's card
  const grid = {
    "--dmnc-cols": cols.concat(hasNotes ? ["minmax(120px, 1.1fr)"] : []).join(" "),
    "--dmnc-cols-narrow": cols.join(" "),
  } as CSSProperties;
  const result = done && request ? hits.map((i) => rules[i]) : [];
  const first = result[0];
  const live = !request
    ? "Waiting for a request"
    : checking
      ? `Checking rule ${row + 1} of ${rules.length}`
      : policy === "U" && result.length > 1
        ? `Not unique – rules ${result.map((r) => rules.indexOf(r) + 1).join(", ")} all match`
        : result.length
          ? `Rule ${result.map((r) => rules.indexOf(r) + 1).join(", ")} matched`
          : "No rule matched";

  return (
    <section
      ref={root}
      data-slot="decision-table"
      className={cn(
        "@container relative box-border grid grid-cols-[minmax(0,1fr)] w-full rounded-panel bg-card shadow-card ring-[0.5px] ring-border/70 font-sans text-[13px] leading-5 text-start text-muted-foreground tabular-nums antialiased [&_svg]:block [&_svg]:flex-none [&_b]:font-medium [&_b]:text-foreground forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      aria-label={`Decision table: ${name}`}
      data-state={checking ? "checking" : done ? "done" : "idle"}
    >
      <header
        data-slot="decision-table-head"
        className="flex items-center gap-2 min-w-0 pt-3.5 pr-4 pb-0 pl-[18px] @max-[560px]:pl-3.5"
      >
        <Mark id={agent.id} busy={checking} />
        <span className="min-w-0 wrap-anywhere font-medium text-foreground" dir="auto">
          {name}
        </span>
        {version ? (
          <span className="flex-none h-5 px-1.5 rounded-[5px] bg-muted text-muted-foreground text-[11.5px] leading-5">
            {version}
          </span>
        ) : null}
        <span className="flex-none ml-auto text-[12px] whitespace-nowrap text-muted-foreground @max-[560px]:hidden">
          {rules.length} {rules.length === 1 ? "rule" : "rules"}
        </span>
        <span
          className="inline-flex flex-none items-center gap-1.5 h-6 pr-2 pl-[3px] rounded-[7px] bg-card shadow-xs ring-[0.5px] ring-border/70 text-[12px] whitespace-nowrap text-muted-foreground @max-[400px]:pr-[3px] @max-[400px]:text-[0px] @max-[400px]:gap-0"
          title={`Hit policy: ${POLICY[policy]}`}
        >
          <b className="grid place-items-center size-[18px] rounded-[5px] bg-foreground !text-card text-[11px] leading-none !font-semibold">
            {policy}
          </b>
          {POLICY[policy]}
        </span>
      </header>

      <div
        data-slot="decision-table-req"
        className="flex items-center flex-wrap gap-x-4 gap-y-2.5 min-h-16 mt-3 mx-3.5 px-3 py-2.5 rounded-[12px] bg-muted/50 shadow-[inset_0_0_0_0.5px_var(--border)] data-empty:justify-center @max-[560px]:mx-2.5"
        data-empty={request ? undefined : ""}
      >
        {request ? (
          <>
            <div
              className="flex flex-[0_1_auto] items-center gap-2.5 min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
              key={request.id}
            >
              <Face r={request} />
              <span className="grid min-w-0 leading-4 [&>*]:min-w-0 [&>*]:overflow-hidden [&>*]:whitespace-nowrap [&>*]:text-ellipsis [&>span]:flex [&>span]:items-center [&>span]:gap-2 [&>span]:text-[12px] [&>span]:text-muted-foreground">
                <b dir="auto">{request.name || "Someone"}</b>
                <span>
                  {request.source ? (
                    <span className="inline-flex flex-none items-center gap-[5px]">
                      {request.source.logo ? (
                        <span className="grid place-items-center size-[13px] [&>svg]:size-[13px]">
                          {request.source.logo}
                        </span>
                      ) : null}
                      <span dir="auto">{request.source.name}</span>
                    </span>
                  ) : null}
                  {request.detail ? <span dir="auto">{request.detail}</span> : null}
                </span>
              </span>
            </div>
            <div
              className="flex flex-1 flex-wrap justify-end gap-1.5 min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[360ms] motion-safe:delay-[80ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both @max-[560px]:basis-full @max-[560px]:justify-start"
              key={`v${request.id}`}
            >
              {inputs.map((i) => {
                const isLive = liveCol === i.id;
                return (
                  <span
                    key={i.id}
                    className={cn(
                      "inline-flex items-baseline gap-1.5 max-w-full h-[26px] px-[9px] rounded-[7px] text-[12px] leading-[26px] whitespace-nowrap transition-[background-color,box-shadow] duration-200 motion-reduce:transition-none [&>*]:min-w-0 [&>*]:overflow-hidden [&>*]:text-ellipsis [&>span]:flex-none [&>span]:text-muted-foreground",
                      isLive
                        ? "bg-info-soft shadow-[0_0_0_1px_color-mix(in_srgb,var(--info)_45%,transparent)]"
                        : "bg-card shadow-xs ring-[0.5px] ring-border/70",
                    )}
                    data-live={isLive ? "" : undefined}
                  >
                    <span dir="auto">{i.label}</span>
                    <b dir="auto">{show(i, request.values?.[i.id])}</b>
                  </span>
                );
              })}
            </div>
          </>
        ) : (
          <span className="text-[12.5px] text-muted-foreground">Waiting for a request…</span>
        )}
      </div>

      <div
        ref={frame}
        data-slot="decision-table-frame"
        tabIndex={0}
        role="region"
        aria-label="Decision rules"
        onKeyDown={scrollOverflowWithKeys}
        className="mt-3 mx-3.5 overflow-auto overscroll-contain rounded-[12px] bg-card shadow-xs ring-[0.5px] ring-border/70 [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 @max-[560px]:mx-2.5"
        style={{
          maxHeight: 46 + Math.max(2, Math.round(Number.isFinite(rows) ? rows : 8)) * 44 + 2,
        }}
      >
        <div
          ref={body}
          data-slot="decision-table-body"
          className="relative min-w-min"
          role="table"
          aria-label={name}
          style={grid}
          onKeyDown={onKey}
        >
          {/* Header row */}
          <div
            data-slot="decision-table-head-row"
            className="sticky top-0 z-2 grid grid-cols-[var(--dmnc-cols)] @max-[800px]:grid-cols-[var(--dmnc-cols-narrow)] items-center min-h-12 border-b-[0.5px] border-border bg-card cursor-default outline-none"
            role="row"
          >
            <span
              className="grid place-items-center self-stretch text-[11.5px] font-medium text-muted-foreground"
              role="columnheader"
              aria-label={`Hit policy ${POLICY[policy]}`}
            >
              {policy}
            </span>
            {inputs.map((i, k) => {
              const isLive = liveCol === i.id;
              return (
                <span
                  key={i.id}
                  className={cn(
                    cellBase,
                    "flex-col items-start justify-center gap-0 leading-4 transition-[background-color] duration-200 motion-reduce:transition-none [&>*]:max-w-full [&>*]:overflow-hidden [&>*]:whitespace-nowrap [&>*]:text-ellipsis [&>b]:text-[12.5px] [&>b]:transition-colors [&>b]:duration-200 [&>span]:text-[11px] [&>span]:text-muted-foreground",
                    "after:content-[''] after:absolute after:inset-x-2.5 after:-bottom-[0.5px] after:h-[2px] after:rounded-[2px] after:bg-info after:opacity-0 after:scale-x-40 after:transition-[opacity,transform] after:duration-200 after:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:after:transition-none",
                    isLive && "[&>b]:!text-info after:opacity-100 after:scale-x-100",
                  )}
                  role="columnheader"
                  data-kind="in"
                  data-first={k === 0 ? "" : undefined}
                  data-live={isLive ? "" : undefined}
                >
                  <b dir="auto">{i.label}</b>
                  {i.type ? <span>{i.type}</span> : null}
                </span>
              );
            })}
            {outputs.map((o, k) => (
              <span
                key={o.id}
                className={cn(
                  cellBase,
                  "flex-col items-start justify-center gap-0 leading-4 [&>*]:max-w-full [&>*]:overflow-hidden [&>*]:whitespace-nowrap [&>*]:text-ellipsis [&>b]:text-[12.5px]",
                  k === 0 && "border-s-[0.5px] border-foreground/15",
                )}
                role="columnheader"
                data-kind="out"
                data-first={k === 0 ? "" : undefined}
              >
                <b dir="auto">{o.label}</b>
              </span>
            ))}
            {hasNotes ? (
              <span
                className={cn(
                  cellBase,
                  "flex-col items-start justify-center gap-0 leading-4 border-s-[0.5px] border-border [&>b]:text-[12.5px] @max-[800px]:hidden",
                )}
                role="columnheader"
                data-kind="note"
              >
                <b>Note</b>
              </span>
            ) : null}
          </div>

          {/* Rule rows */}
          {rules.map((r, i) => {
            const st = stateOf(i);
            const upto = shownCells(i);
            const isOpen = card === i;
            return (
              <div
                key={r.id}
                data-slot="decision-table-row"
                data-row={i}
                className={cn(
                  "relative grid grid-cols-[var(--dmnc-cols)] @max-[800px]:grid-cols-[var(--dmnc-cols-narrow)] items-center min-h-11 outline-none cursor-pointer transition-[opacity,background-color] duration-300 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 focus-visible:rounded-lg",
                  i > 0 && "border-t-[0.5px] border-border",
                  st !== "now" && st !== "hit" && "hover:bg-muted/60",
                  isOpen && st !== "now" && st !== "hit" && "bg-muted/60",
                  st === "now" &&
                    "bg-info-soft/70 before:content-[''] before:absolute before:inset-y-1.5 before:left-0 before:w-[2px] before:rounded-[2px] before:bg-info",
                  st === "miss" && "text-muted-foreground",
                  st === "skip" && "bg-muted/25 text-muted-foreground",
                  st === "hit" &&
                    "bg-success-soft/80 before:content-[''] before:absolute before:inset-y-1.5 before:left-0 before:w-[2px] before:rounded-[2px] before:bg-success after:content-[''] after:absolute after:inset-0 after:[background:linear-gradient(100deg,transparent_30%,color-mix(in_srgb,var(--success)_30%,transparent)_50%,transparent_70%)_-100%_0/200%_100%_no-repeat] after:pointer-events-none motion-safe:after:animate-[shimmer-sweep_900ms_cubic-bezier(0.32,0.72,0.24,1)_both]",
                )}
                role="row"
                data-state={st}
                data-open={isOpen ? "" : undefined}
                tabIndex={i === focusIdx ? 0 : -1}
                aria-label={`Rule ${i + 1}${st === "hit" ? ", matched" : st === "miss" ? ", did not match" : ""}`}
                aria-describedby={isOpen ? popId : undefined}
                onFocus={() => setFocusIdx(i)}
                onClick={() => setOpen((o) => (o === i ? null : i))}
              >
                <span
                  data-slot="decision-table-n"
                  className={cn(
                    "grid place-items-center self-stretch text-[12px]",
                    st === "hit" ? "text-success font-semibold" : "text-muted-foreground",
                  )}
                  role="cell"
                >
                  {i + 1}
                </span>

                {inputs.map((inp, k) => {
                  const res = k < upto ? results[i]?.[k] : undefined;
                  const resKind =
                    res === true
                      ? "yes"
                      : res === false
                        ? "no"
                        : res === null
                          ? "unknown"
                          : undefined;
                  const isLiveCell = st === "now" && k === col;
                  return (
                    <span
                      key={inp.id}
                      className={cn(
                        cellBase,
                        res === false && "text-muted-foreground",
                        isLiveCell &&
                          "after:content-[''] after:absolute after:inset-y-1 after:inset-x-[3px] after:rounded-[7px] after:shadow-[0_0_0_1px_color-mix(in_srgb,var(--info)_55%,transparent)] after:pointer-events-none motion-safe:after:animate-in motion-safe:after:fade-in-0 motion-safe:after:slide-in-from-top-1 motion-safe:after:duration-150 motion-safe:after:fill-mode-both",
                      )}
                      role="cell"
                      data-kind="in"
                      data-first={k === 0 ? "" : undefined}
                      data-res={resKind}
                      data-live={isLiveCell ? "" : undefined}
                    >
                      <Condition text={r.when?.[inp.id]} />
                      {resKind ? (
                        <span
                          data-slot="decision-table-res"
                          className={cn(
                            resBadgeVariants({ res: resKind }),
                            "ml-0.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-[260ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both",
                          )}
                          role="img"
                          aria-label={
                            res === true ? "Match" : res === false ? "No match" : "Unknown"
                          }
                        >
                          {res === true ? <Tick /> : res === false ? <Cross /> : "?"}
                        </span>
                      ) : null}
                    </span>
                  );
                })}

                {outputs.map((o, k) => (
                  <span
                    key={o.id}
                    className={cn(
                      cellBase,
                      k === 0 && "border-s-[0.5px] border-foreground/15",
                      st === "hit" &&
                        "[&>*]:motion-safe:animate-in [&>*]:motion-safe:fade-in-0 [&>*]:motion-safe:zoom-in-75 [&>*]:motion-safe:duration-[420ms] [&>*]:motion-safe:delay-150 [&>*]:motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] [&>*]:motion-safe:fill-mode-both",
                    )}
                    role="cell"
                    data-kind="out"
                    data-first={k === 0 ? "" : undefined}
                  >
                    <OutputCell cell={r.then?.[o.id]} />
                  </span>
                ))}

                {hasNotes ? (
                  <span
                    className={cn(cellBase, "border-s-[0.5px] border-border @max-[800px]:hidden")}
                    role="cell"
                    data-kind="note"
                  >
                    <span
                      className="line-clamp-2 wrap-anywhere text-[12px] leading-4 text-muted-foreground"
                      dir="auto"
                    >
                      {r.note ?? ""}
                    </span>
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Rule detail card */}
      {card !== null && rules[card] ? (
        <div
          ref={ruleCard}
          id={popId}
          data-slot="decision-table-pop"
          className="absolute z-6 grid gap-2 w-[min(340px,calc(100%-16px))] p-3 rounded-[12px] bg-popover shadow-float ring-[0.5px] ring-border pointer-events-none motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:slide-in-from-top-1 motion-safe:duration-[180ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
          role="tooltip"
          style={{
            top: popAt.top,
            left: popAt.left,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <b>Rule {card + 1}</b>
            {request ? (
              <span
                className={cn(
                  "h-5 px-[7px] rounded-[5px] text-[11.5px] font-medium leading-5",
                  matches[card] ? "bg-success-soft text-success" : "bg-muted text-muted-foreground",
                )}
                data-state={matches[card] ? "hit" : "miss"}
              >
                {matches[card] ? "Matches" : "Doesn't match"}
              </span>
            ) : null}
          </div>
          <ul className="grid m-0 py-1 px-2.5 rounded-md list-none bg-muted/50 shadow-[inset_0_0_0_0.5px_var(--border)]">
            {inputs.map((inp) => {
              const cond = rules[card].when?.[inp.id];
              const isAny = !cond || cond.trim() === "-";
              const r = request ? test(cond, request.values?.[inp.id]) : undefined;
              const resKind =
                r === true ? "yes" : r === false ? "no" : r === null ? "unknown" : undefined;
              return (
                <li
                  key={inp.id}
                  className="flex items-center gap-2.5 min-w-0 min-h-7 text-[12px]"
                  data-res={resKind}
                  data-any={isAny ? "" : undefined}
                >
                  <span
                    className="flex-none w-[92px] overflow-hidden whitespace-nowrap text-ellipsis text-muted-foreground"
                    dir="auto"
                  >
                    {inp.label}
                  </span>
                  <span className="flex flex-1 items-center gap-2 min-w-0">
                    {request ? (
                      <b
                        className={cn(
                          "flex-none max-w-[58%] overflow-hidden whitespace-nowrap text-ellipsis after:font-normal after:text-muted-foreground",
                          isAny ? "after:content-['_–']" : "after:content-['_in']",
                        )}
                        dir="auto"
                      >
                        {show(inp, request.values?.[inp.id])}
                      </b>
                    ) : null}
                    {isAny ? (
                      <span className="text-muted-foreground">any</span>
                    ) : (
                      <Condition text={cond} />
                    )}
                  </span>
                  <span
                    className={cn(
                      resKind
                        ? resBadgeVariants({ res: resKind })
                        : "grid flex-none place-items-center size-4 rounded-full text-[10px] font-semibold",
                    )}
                    aria-hidden="true"
                  >
                    {r === true ? <Tick /> : r === false ? <Cross /> : r === null ? "?" : null}
                  </span>
                </li>
              );
            })}
          </ul>
          {rules[card].note ? (
            <p
              className="m-0 text-[12px] leading-[18px] wrap-anywhere text-muted-foreground"
              dir="auto"
            >
              {rules[card].note}
            </p>
          ) : null}
        </div>
      ) : null}

      <footer
        data-slot="decision-table-foot"
        className="flex items-center justify-between flex-wrap gap-x-3 gap-y-2 min-h-14 mt-3 py-2 pr-3.5 pl-[18px] border-t-[0.5px] border-border @max-[560px]:pl-3.5"
      >
        <div
          className="flex flex-1 items-center min-w-0 @max-[440px]:basis-full"
          aria-live="polite"
        >
          {!request ? (
            <span className="text-[12.5px] whitespace-nowrap text-muted-foreground">
              No request yet
            </span>
          ) : checking ? (
            <span className="text-[12.5px] whitespace-nowrap text-muted-foreground">
              Checking rule {Math.max(1, row + 1)} of {rules.length}…
            </span>
          ) : policy === "U" && result.length > 1 ? (
            <span
              className="flex items-center flex-wrap gap-2 min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
              key={request.id}
            >
              <span className={outVariants({ tone: "bad" })} data-tone="bad">
                Not unique
              </span>
              <span className="text-[12.5px] whitespace-nowrap text-muted-foreground">
                Rules {result.map((x) => rules.indexOf(x) + 1).join(", ")} all match
              </span>
            </span>
          ) : first ? (
            <span
              className="flex items-center flex-wrap gap-2 min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
              key={request.id}
            >
              <span className="text-[12.5px] whitespace-nowrap text-muted-foreground">
                {result.length > 1
                  ? `Rules ${result.map((x) => rules.indexOf(x) + 1).join(", ")}`
                  : `Rule ${rules.indexOf(first) + 1}`}
              </span>
              <span className="text-muted-foreground" aria-hidden="true">
                →
              </span>
              {outputs.map((o) => (
                <OutputCell key={o.id} cell={first.then?.[o.id]} />
              ))}
            </span>
          ) : (
            <span
              className="flex items-center flex-wrap gap-2 min-w-0 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both"
              key={request.id}
            >
              <span className={outVariants({ tone: "warn" })} data-tone="warn">
                No rule matched
              </span>
            </span>
          )}
          <span className="absolute size-px overflow-hidden [clip-path:inset(50%)] whitespace-nowrap">
            {live}
          </span>
        </div>

        {history && history.length ? (
          <div className="flex flex-none items-center gap-1.5">
            <span className="text-[12.5px] whitespace-nowrap text-muted-foreground">Recent</span>
            {history.slice(0, 4).map((h) => {
              const isOn = request?.id === h.id;
              return (
                <ControlButton
                  key={h.id}
                  type="button"
                  className={cn(
                    "grid place-items-center p-0 border-0 rounded-full bg-transparent cursor-pointer [-webkit-tap-highlight-color:transparent] transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none hover:not-disabled:bg-muted disabled:cursor-default",
                    !isOn && "text-muted-foreground",
                  )}
                  data-on={isOn ? "" : undefined}
                  aria-label={`Check ${h.name || "request"} again`}
                  title={h.name}
                  disabled={!onPick}
                  onClick={() => onPick?.(h.id)}
                >
                  <Face r={h} small active={isOn} />
                </ControlButton>
              );
            })}
          </div>
        ) : null}
      </footer>
    </section>
  );
}

export default DecisionTable;
