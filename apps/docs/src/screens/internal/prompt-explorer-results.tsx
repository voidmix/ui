"use client";

import ArrowDown02Icon from "@hugeicons/core-free-icons/ArrowDown02Icon";
import ArrowUp02Icon from "@hugeicons/core-free-icons/ArrowUp02Icon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@voidmix/ui/components/button";
import { EmptyState, Icon, Loading, Skeleton } from "../workspace-shell";
import { percent, short, signed, type PexKeyword, type PexResult } from "./prompt-explorer-data";

const resultRow =
  "grid min-h-11 min-w-0 grid-cols-[minmax(0,1fr)_96px_80px_96px_150px] items-center gap-4 px-2 @max-[700px]/pex:grid-cols-[minmax(0,1fr)_minmax(60px,80px)_minmax(45px,65px)] @max-[520px]/pex:gap-2";
const fullResultColumn = "@max-[700px]/pex:hidden";
const keywordRow =
  "grid min-h-11 w-full min-w-0 grid-cols-[minmax(0,1fr)_72px_52px] items-center gap-3 px-2 text-left text-[13px] data-spark:grid-cols-[minmax(0,1fr)_56px_72px_52px] @max-[480px]/pex:grid-cols-[minmax(0,1fr)_58px_43px] @max-[480px]/pex:data-spark:grid-cols-[minmax(0,1fr)_58px_43px] @max-[480px]/pex:gap-2";

export function Change({ value, arrow = true }: { value: number; arrow?: boolean }) {
  return (
    <span
      className="inline-flex items-center justify-end gap-1 text-muted-foreground tabular-nums data-[dir=up]:text-success data-[dir=down]:text-destructive"
      data-dir={value > 0 ? "up" : value < 0 ? "down" : undefined}
    >
      {arrow && value !== 0 && (
        <Icon icon={value > 0 ? ArrowUp02Icon : ArrowDown02Icon} size={14} stroke={2} />
      )}
      {arrow ? short(value) : signed(value)}
    </span>
  );
}

export function Completion({ text, typed }: { text: string; typed: string }) {
  const index = text.toLowerCase().indexOf(typed.toLowerCase());
  if (index < 0) return text;
  return (
    <>
      {text.slice(0, index)}
      <span className="text-popover-foreground">{text.slice(index, index + typed.length)}</span>
      {text.slice(index + typed.length)}
    </>
  );
}

function Sparkline({
  values,
  width = 48,
  height = 16,
}: {
  values: number[];
  width?: number;
  height?: number;
}) {
  if (values.length < 2) return null;
  const low = Math.min(...values);
  const high = Math.max(...values);
  const commands = values.map((value, index) => {
    const x = (index / (values.length - 1)) * (width - 2) + 1;
    const y =
      low === high ? height / 2 : height - 1.5 - ((value - low) / (high - low)) * (height - 3);
    return `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="max-w-full justify-self-center overflow-visible"
      aria-hidden="true"
    >
      <path
        d={commands.join("")}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-muted-foreground"
      />
    </svg>
  );
}

export function RelevantSearches({
  id,
  suggestions,
  index,
  typed,
  onActive,
  onPick,
}: {
  id: string;
  suggestions: PexKeyword[];
  index: number;
  typed: string;
  onActive: (index: number) => void;
  onPick: (text: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      id={`${id}-list`}
      role="listbox"
      aria-label="Relevant searches"
      className="absolute inset-x-0 top-full z-20 max-h-56 overflow-y-auto rounded-b-panel border border-t-0 border-border bg-popover p-1.5 text-popover-foreground shadow-(--shadow-float)"
      initial={reduceMotion ? false : { opacity: 0, y: -3 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.14, ease: [0.16, 1, 0.3, 1] }}
    >
      <p className="m-0 px-2.5 pt-2 pb-1.5 text-xs text-muted-foreground" aria-hidden="true">
        Relevant searches
      </p>
      {suggestions.map((suggestion, optionIndex) => (
        <div
          key={suggestion.id}
          id={`${id}-opt-${optionIndex}`}
          role="option"
          aria-selected={optionIndex === index}
          className="flex min-h-[34px] min-w-0 cursor-pointer items-center justify-between gap-2 rounded-control px-2.5 text-[13px] aria-selected:bg-accent"
          onPointerMove={() => onActive(optionIndex)}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => onPick(suggestion.text)}
        >
          <span className="min-w-0 truncate text-muted-foreground" dir="auto">
            <Completion text={suggestion.text} typed={typed} />
          </span>
          <span className="inline-flex shrink-0 gap-1.5 tabular-nums">
            {short(suggestion.volume)} <Change value={suggestion.change} arrow={false} />
          </span>
        </div>
      ))}
    </motion.div>
  );
}

export function AnalysisResults({
  results,
  busy,
  workspace,
  onClear,
}: {
  results: PexResult[] | null;
  busy: boolean;
  workspace: string;
  onClear: () => void;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.section
      className="shrink-0 rounded-panel bg-card shadow-(--shadow-card)"
      aria-label="Analysis"
      aria-busy={busy || undefined}
      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? undefined : { opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.26, ease: [0.16, 1, 0.3, 1] }}
    >
      <header className="flex min-h-11 items-center justify-between gap-3 px-5 pt-3.5 pb-1 @max-[520px]/pex:px-3.5">
        <h3 className="m-0 text-[15px] leading-6 font-medium text-card-foreground">
          {busy
            ? "Analysing…"
            : (results?.length ?? 0) > 1
              ? `${results!.length} prompts`
              : "Analysis"}
        </h3>
        {results && !busy && (
          <Button
            size="sm"
            variant="ghost"
            aria-label="Clear the analysis"
            icon={<Icon icon={Cancel01Icon} size={15} />}
            onClick={onClear}
          />
        )}
      </header>
      <div className="px-3 pb-2 @max-[520px]/pex:px-2" role="table" aria-label="Prompt metrics">
        <div
          className={`${resultRow} min-h-7 text-[10px] font-medium tracking-wide text-muted-foreground uppercase`}
          role="row"
        >
          <span role="columnheader">Prompt</span>
          <span role="columnheader" className="text-right">
            Prompts / mo
          </span>
          <span role="columnheader" className="text-right">
            Change
          </span>
          <span role="columnheader" className={`justify-self-center ${fullResultColumn}`}>
            12 months
          </span>
          <span role="columnheader" className={fullResultColumn}>
            Mentions you
          </span>
        </div>
        <div className="divide-y divide-border" role="rowgroup">
          {busy
            ? [220, 160].map((width) => (
                <div key={width} className={resultRow} aria-hidden="true">
                  <Skeleton width={width} height={9} />
                  <Skeleton width={44} height={9} />
                  <Skeleton width={40} height={9} />
                  <span className={fullResultColumn}>
                    <Skeleton width={72} height={9} />
                  </span>
                  <span className={fullResultColumn}>
                    <Skeleton width={96} height={6} />
                  </span>
                </div>
              ))
            : results?.map((item, index) => (
                <div
                  key={`${item.text}-${index}`}
                  className={`${resultRow} text-[13px] text-card-foreground`}
                  role="row"
                >
                  <span role="cell" className="min-w-0 truncate" dir="auto" title={item.text}>
                    {item.text}
                  </span>
                  <span role="cell" className="justify-self-end tabular-nums">
                    {short(item.volume)}
                  </span>
                  <span role="cell" className="justify-self-end">
                    <Change value={item.change} />
                  </span>
                  <span role="cell" className={`justify-self-center ${fullResultColumn}`}>
                    <Sparkline values={item.trend} width={72} height={18} />
                  </span>
                  <span
                    role="cell"
                    className={`flex items-center gap-2.5 ${fullResultColumn}`}
                    title={`${percent(item.share)} of answers to this prompt mention ${workspace}`}
                  >
                    <span
                      className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
                      aria-hidden="true"
                    >
                      <motion.span
                        className="block h-full rounded-full bg-info"
                        initial={reduceMotion ? false : { width: 0 }}
                        animate={{ width: percent(item.share) }}
                        transition={{ duration: reduceMotion ? 0 : 0.56, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </span>
                    <span className="tabular-nums">{percent(item.share)}</span>
                  </span>
                </div>
              ))}
        </div>
        {!busy && results?.length === 0 && (
          <p className="px-2 py-3 text-sm text-muted-foreground">No analysis results</p>
        )}
      </div>
    </motion.section>
  );
}

export function KeywordList({
  items,
  loading,
  empty,
  label,
  spark,
  none,
  onPick,
}: {
  items: PexKeyword[];
  loading?: boolean;
  empty?: boolean;
  label: string;
  spark?: boolean;
  none?: string;
  onPick: (text: string) => void;
}) {
  if (loading) {
    return (
      <Loading label={`Loading ${label.toLowerCase()}`} className="-mx-2 grid">
        {[180, 140, 200, 120, 160, 110, 150].map((width) => (
          <div key={width} className={keywordRow} data-spark={spark || undefined}>
            <Skeleton width={width} height={10} />
            {spark && (
              <span className="@max-[480px]/pex:hidden">
                <Skeleton width={48} height={8} />
              </span>
            )}
            <Skeleton width={44} height={10} />
            <Skeleton width={36} height={10} />
          </div>
        ))}
      </Loading>
    );
  }
  if (empty || !items.length) {
    return empty || !none ? (
      <EmptyState
        bare
        title="No keywords yet"
        text="Once your prompts are tracked for a few days, the keywords people ask most show up here."
      />
    ) : (
      <EmptyState bare title={none} text="Check back in a few days – it updates every morning." />
    );
  }
  return (
    <ul className="-mx-2 m-0 list-none divide-y divide-border p-0" aria-label={label}>
      {items.map((item) => (
        <li key={item.id}>
          <Button
            variant="ghost"
            size="sm"
            className={`${keywordRow} [&>[data-slot=button-label]]:contents`}
            data-spark={spark || undefined}
            aria-label={`${item.text}, ${short(item.volume)} prompts a month, ${item.change >= 0 ? "up" : "down"} ${short(item.change)} – analyse`}
            onClick={() => onPick(item.text)}
          >
            <span className="min-w-0 truncate font-normal" dir="auto" title={item.text}>
              {item.text}
            </span>
            {spark && (
              <span className="grid justify-center @max-[480px]/pex:hidden">
                <Sparkline values={item.trend ?? []} />
              </span>
            )}
            <Change value={item.change} />
            <span className="text-right font-normal tabular-nums">{short(item.volume)}</span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
