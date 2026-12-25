"use client";

import "@voidmix/ui/prompt-glow.css";
import "./search-prompt-research.css";
import BubbleChatIcon from "@hugeicons/core-free-icons/BubbleChatIcon";
import ChartDecreaseIcon from "@hugeicons/core-free-icons/ChartDecreaseIcon";
import ChartIncreaseIcon from "@hugeicons/core-free-icons/ChartIncreaseIcon";
import DashboardSquare01Icon from "@hugeicons/core-free-icons/DashboardSquare01Icon";
import FlashIcon from "@hugeicons/core-free-icons/FlashIcon";
import Globe02Icon from "@hugeicons/core-free-icons/Globe02Icon";
import Link01Icon from "@hugeicons/core-free-icons/Link01Icon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Target02Icon from "@hugeicons/core-free-icons/Target02Icon";
import { AnimatePresence } from "motion/react";
import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import { Button } from "@voidmix/ui/components/button";
import { SegmentedControl } from "@voidmix/ui/components/segmented-control";
import { Switch } from "@voidmix/ui/components/switch";
import {
  WorkspaceShellScreen,
  Icon,
  useToast,
  type WorkspaceShellScreenProps,
  type ShellNavItem,
} from "./workspace-shell";
import {
  analyse,
  sampleFalling,
  samplePopular,
  samplePrompts,
  sampleRising,
  type PexKeyword,
  type PexMode,
  type PexResult,
} from "./internal/prompt-explorer-data";
import { AnalysisResults, KeywordList, RelevantSearches } from "./internal/prompt-explorer-results";

export type { PexKeyword, PexMode, PexResult } from "./internal/prompt-explorer-data";

const nav: ShellNavItem[] = [
  { label: "Overview", icon: DashboardSquare01Icon },
  { label: "Answer Engine Insights", icon: FlashIcon },
  { label: "My Website", icon: Globe02Icon },
  { label: "Conversations", icon: BubbleChatIcon },
  { label: "Actions", icon: Target02Icon },
];

const modes = [
  {
    value: "keyword",
    ariaLabel: "Prompts and keywords",
    icon: <Icon icon={Search01Icon} size={15} />,
  },
  { value: "url", ariaLabel: "A page's address", icon: <Icon icon={Link01Icon} size={15} /> },
] satisfies Array<{ value: PexMode; ariaLabel: string; icon: ReactNode }>;

const trends = [
  { value: "rising", ariaLabel: "Rising", icon: <Icon icon={ChartIncreaseIcon} size={16} /> },
  { value: "falling", ariaLabel: "Falling", icon: <Icon icon={ChartDecreaseIcon} size={16} /> },
] as const;

export type SearchPromptResearchScreenProps = Pick<
  WorkspaceShellScreenProps,
  "onNavigate" | "user" | "className"
> & {
  workspace?: string;
  title?: ReactNode;
  prompts?: PexKeyword[];
  popular?: PexKeyword[];
  rising?: PexKeyword[];
  falling?: PexKeyword[];
  /** Supply results for a single prompt, a page address, or multiple prompts in bulk mode. */
  onAnalyse?: (prompts: string[], mode: PexMode) => PexResult[] | Promise<PexResult[]>;
  loading?: boolean;
  empty?: boolean;
};

export function SearchPromptResearchScreen({
  workspace = "Repair Studio",
  title = (
    <>
      Explore how people ask <br className="@max-[520px]/pex:hidden" />
      about repairs
    </>
  ),
  prompts = samplePrompts,
  popular = samplePopular,
  rising = sampleRising,
  falling = sampleFalling,
  onAnalyse,
  loading = false,
  empty = false,
  ...props
}: SearchPromptResearchScreenProps) {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<PexMode>("keyword");
  const [bulkEnabled, setBulkEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [results, setResults] = useState<PexResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [trend, setTrend] = useState<"rising" | "falling">("rising");
  const [toast, showToast] = useToast();
  const field = useRef<HTMLTextAreaElement>(null);
  const pending = useRef(false);
  const id = useId();
  const bulk = bulkEnabled && mode === "keyword";
  const typed = (bulk ? (query.split("\n").at(-1) ?? "") : query).trim();
  const suggestions = useMemo(() => {
    if (!typed || mode === "url") return [];
    const text = typed.toLowerCase();
    const prefix: PexKeyword[] = [];
    const partial: PexKeyword[] = [];
    for (const prompt of prompts) {
      const candidate = prompt.text.toLowerCase();
      if (candidate.startsWith(text)) prefix.push(prompt);
      else if (candidate.includes(text)) partial.push(prompt);
    }
    return [...prefix, ...partial].slice(0, 5);
  }, [typed, prompts, mode]);
  const showList = open && !busy && suggestions.length > 0;
  const index = Math.min(active, suggestions.length - 1);
  const lines = bulk ? query.split("\n").filter((line) => line.trim()).length : 0;

  async function run(input: string[]) {
    if (pending.current) return;
    const clean = input.map((item) => item.trim()).filter(Boolean);
    if (!clean.length) {
      showToast(mode === "url" ? "Paste a page's address first" : "Type a prompt first");
      return;
    }
    pending.current = true;
    setOpen(false);
    setBusy(true);
    try {
      setResults(
        onAnalyse ? await onAnalyse(clean, mode) : clean.map((text) => analyse(text, prompts)),
      );
    } catch {
      showToast("Analysis could not finish. Try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function analyseNow() {
    void run(bulk ? query.split("\n") : [query]);
  }

  function pick(text: string) {
    if (pending.current) return;
    const next = bulk ? [...query.split("\n").slice(0, -1), text].join("\n") : text;
    setQuery(next);
    field.current?.focus();
    void run(bulk ? next.split("\n") : [text]);
  }

  function handleFieldKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing || pending.current) return;
    if (event.key === "ArrowDown" && suggestions.length) {
      event.preventDefault();
      setOpen(true);
      setActive(showList ? (index + 1) % suggestions.length : 0);
    } else if (event.key === "ArrowUp" && showList) {
      event.preventDefault();
      setActive((index - 1 + suggestions.length) % suggestions.length);
    } else if (event.key === "Escape" && showList) {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "Enter" && !event.shiftKey) {
      if (bulk && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        analyseNow();
      } else if (showList) {
        event.preventDefault();
        pick(suggestions[index].text);
      } else if (!bulk) {
        event.preventDefault();
        analyseNow();
      }
    }
  }

  useLayoutEffect(() => {
    const input = field.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, bulk ? 156 : 64)}px`;
  }, [query, bulk]);

  return (
    <WorkspaceShellScreen
      active="Conversations"
      nav={nav}
      groups={[]}
      workspace={workspace}
      workspaceMeta="Pro plan"
      {...props}
    >
      <div className="ui-pex @container/pex relative flex h-full min-h-0 min-w-0 flex-col gap-4 overflow-y-auto p-3 pb-6 @max-[560px]/ui-as:gap-3 @max-[560px]/ui-as:px-2 @max-[900px]/ui-as:pt-14">
        <h1 className="sr-only">Prompt explorer</h1>
        <section
          className="relative isolate z-10 grid shrink-0 justify-items-center gap-7 px-6 pt-[72px] pb-[88px] @max-[520px]/pex:gap-[22px] @max-[520px]/pex:px-3 @max-[520px]/pex:pt-10 @max-[520px]/pex:pb-9"
          aria-labelledby={`${id}-title`}
        >
          <span
            className="ui-prompt-glow ui-pex-hero__bg pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-t-panel"
            aria-hidden="true"
          >
            <i />
          </span>
          <h2
            id={`${id}-title`}
            className="m-0 max-w-[520px] text-center text-[28px] leading-[34px] font-medium tracking-[-0.035em] text-foreground @max-[520px]/pex:text-[22px] @max-[520px]/pex:leading-7"
          >
            {title}
          </h2>

          <div
            className="relative z-10 w-full min-w-0 max-w-[520px] rounded-panel bg-popover text-popover-foreground shadow-(--shadow-float) focus-within:ring-1 focus-within:ring-ring data-open:rounded-b-none"
            data-open={showList || undefined}
          >
            <label htmlFor={`${id}-field`} className="sr-only">
              {mode === "url"
                ? "A page's address"
                : bulk
                  ? "Prompts, one per line"
                  : "A prompt or keyword"}
            </label>
            <textarea
              ref={field}
              id={`${id}-field`}
              className="block min-h-11 w-full min-w-0 resize-none bg-transparent px-4 pt-3.5 pb-1 text-sm leading-5 text-popover-foreground outline-none placeholder:text-muted-foreground @max-[520px]/pex:text-base"
              rows={bulk ? 3 : 2}
              value={query}
              placeholder={
                mode === "url"
                  ? "Paste a page – see which prompts it answers"
                  : bulk
                    ? "One prompt per line…"
                    : "Type a prompt or keyword…"
              }
              role="combobox"
              aria-expanded={showList}
              aria-controls={showList ? `${id}-list` : undefined}
              aria-autocomplete={mode === "url" ? "none" : "list"}
              aria-activedescendant={showList ? `${id}-opt-${index}` : undefined}
              aria-keyshortcuts="Enter ArrowDown ArrowUp Escape"
              spellCheck={false}
              onChange={(event) => {
                setQuery(event.target.value);
                setOpen(true);
                setActive(0);
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setOpen(false)}
              onKeyDown={handleFieldKey}
            />
            <div className="flex flex-wrap items-center justify-end gap-2 px-3 pt-2 pb-2.5">
              <SegmentedControl
                aria-label="Analyse"
                size="sm"
                className="mr-auto shrink-0 [&_[data-slot=segment-option]]:px-2"
                options={modes}
                value={mode}
                onChange={(value) => {
                  setMode(value);
                  setOpen(false);
                  setActive(0);
                }}
              />
              {lines > 0 && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {lines === 1 ? "1 prompt" : `${lines} prompts`}
                </span>
              )}
              <Switch
                size="sm"
                label="Bulk analysis"
                disabled={mode === "url"}
                checked={bulk}
                onChange={(event) => {
                  setBulkEnabled(event.target.checked);
                  setActive(0);
                  field.current?.focus();
                }}
              />
              <Button size="sm" loading={busy} onClick={analyseNow}>
                {busy ? "Analysing…" : "Analyse"}
              </Button>
            </div>

            <AnimatePresence>
              {showList && (
                <RelevantSearches
                  key="suggestions"
                  id={id}
                  suggestions={suggestions}
                  index={index}
                  typed={typed}
                  onActive={setActive}
                  onPick={pick}
                />
              )}
            </AnimatePresence>
          </div>
        </section>

        <AnimatePresence>
          {(results || busy) && (
            <AnalysisResults
              key="analysis"
              results={results}
              busy={busy}
              workspace={workspace}
              onClear={() => setResults(null)}
            />
          )}
        </AnimatePresence>

        <section
          className="grid shrink-0 grid-cols-2 divide-x divide-border rounded-panel bg-card shadow-(--shadow-card) @max-[700px]/pex:grid-cols-1 @max-[700px]/pex:divide-x-0 @max-[700px]/pex:divide-y"
          aria-label="Keywords"
        >
          <div className="min-w-0 px-5 pt-4 pb-2.5 @max-[520px]/pex:px-3.5">
            <header className="mb-2 flex min-h-9 items-center">
              <h3 className="m-0 text-[15px] font-medium text-foreground">Popular Keywords</h3>
            </header>
            <KeywordList
              items={popular}
              loading={loading}
              empty={empty}
              label="Popular keywords"
              onPick={pick}
            />
          </div>
          <div className="min-w-0 px-5 pt-4 pb-2.5 @max-[520px]/pex:px-3.5">
            <header className="mb-2 flex min-h-9 items-center justify-between gap-2">
              <h3 className="m-0 text-[15px] font-medium text-foreground">Trending Keywords</h3>
              <SegmentedControl
                aria-label="Trend"
                size="sm"
                className="shrink-0 [&_[data-slot=segment-option]]:px-2"
                options={[...trends]}
                value={trend}
                onChange={setTrend}
              />
            </header>
            <KeywordList
              items={trend === "rising" ? rising : falling}
              loading={loading}
              empty={empty}
              label={`${trend === "rising" ? "Rising" : "Falling"} keywords`}
              spark
              none={trend === "rising" ? "Nothing rising right now" : "Nothing falling right now"}
              onPick={pick}
            />
          </div>
        </section>
        {toast}
      </div>
    </WorkspaceShellScreen>
  );
}
