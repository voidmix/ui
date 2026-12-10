"use client";

import { Command as Cmdk } from "base-cmdk";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type SyntheticEvent,
} from "react";
import { cn } from "../lib/utils";
import { defaultGroups, SparkTile, type Command, type CommandGroup } from "../ui/command-menu-data";
import { usePortalContainer } from "../ui/overlay-container";

export { defaultGroups, type Command, type CommandGroup } from "../ui/command-menu-data";

export type CommandMenuProps = {
  /** Enable the global Command/Ctrl+K shortcut. */
  globalShortcut?: boolean;
  groups?: CommandGroup[];
  /** Offer a free-form assistant action when a query is entered. */
  askAssistant?: boolean;
  placeholder?: string;
  onRun?: (id: string, query?: string) => void;
  onClose?: () => void;
  autoFocus?: boolean;
  className?: string;
};

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const initial = (s: string) => (s.match(/[\p{L}\p{N}]/u)?.[0] ?? "").toUpperCase();

const kbdClass =
  "inline-grid h-5 min-w-5 place-items-center rounded-[5px] border border-border/80 bg-muted/40 px-[5px] font-sans text-[11px] leading-4 font-medium text-muted-foreground transition-colors duration-140 ease-out motion-reduce:transition-none";

function Highlight({ text, query }: { text: string; query: string }) {
  const folded = fold(text);
  const needle = fold(query);
  const i = needle && folded.length === text.length ? folded.indexOf(needle) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-[3px] bg-accent text-accent-foreground">
        {text.slice(i, i + needle.length)}
      </mark>
      {text.slice(i + needle.length)}
    </>
  );
}

type Row = Command & { key: string; n: number };

const onBroken = (e: SyntheticEvent<HTMLElement>) => {
  e.currentTarget.dataset.broken = "";
};

function Item({
  cmd,
  ran,
  mod,
  q,
  onRun,
}: {
  cmd: Row;
  ran: boolean;
  mod: string;
  q: string;
  onRun: (cmd: Row) => void;
}) {
  const keys = cmd.n ? [mod, String(cmd.n)] : cmd.keys;
  return (
    <Cmdk.Item
      value={cmd.key}
      data-slot="command-menu-item"
      data-shortcut={cmd.n || undefined}
      data-ran={ran || undefined}
      onSelect={() => onRun(cmd)}
      onMouseDown={(event) => event.preventDefault()}
      className={cn(
        "group/item relative flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2 text-start outline-none aria-selected:bg-secondary/80 dark:aria-selected:bg-secondary forced-colors:aria-selected:outline @max-[480px]:h-10 [@media(hover:none)_and_(pointer:coarse)]:h-11",
        ran && "motion-safe:animate-in motion-safe:zoom-in-95 motion-safe:duration-300",
      )}
    >
      {cmd.logo ? (
        <span
          data-slot="command-menu-logo"
          className="grid size-5 flex-none place-items-center overflow-hidden rounded-[5px] border border-border/80 bg-card text-foreground shadow-xs dark:bg-secondary [&_img]:size-3 [&_img]:object-contain [&_svg]:block [&_svg]:size-3 [&_svg]:flex-none data-[broken]:after:text-[10px] data-[broken]:after:leading-none data-[broken]:after:font-semibold data-[broken]:after:text-muted-foreground data-[broken]:after:content-[attr(data-letter)] [&[data-broken]>*]:hidden"
          data-letter={initial(cmd.label)}
          onErrorCapture={onBroken}
        >
          {cmd.logo}
        </span>
      ) : (
        <span
          data-slot="command-menu-icon"
          className="grid size-5 flex-none place-items-center overflow-hidden text-muted-foreground transition-colors duration-140 ease-out group-aria-selected/item:text-foreground motion-reduce:transition-none [&_img]:size-4 [&_img]:object-contain [&_svg]:block [&_svg]:flex-none data-[broken]:after:text-[10px] data-[broken]:after:leading-none data-[broken]:after:font-semibold data-[broken]:after:text-muted-foreground data-[broken]:after:content-[attr(data-letter)] [&[data-broken]>*]:hidden"
          data-letter={initial(cmd.label)}
          onErrorCapture={onBroken}
        >
          {cmd.icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="truncate text-foreground" dir="auto" title={cmd.label}>
          <Highlight text={cmd.label} query={q} />
        </span>
        {cmd.hint && (
          <span
            className="truncate text-muted-foreground @max-[480px]:hidden"
            dir="auto"
            title={cmd.hint}
          >
            <Highlight text={cmd.hint} query={q} />
          </span>
        )}
      </span>
      {keys && (
        <span className="inline-flex flex-none gap-0.5 @max-[480px]:hidden" aria-hidden="true">
          {keys.map((k, i) => (
            <kbd key={i} className={cn(kbdClass, "group-aria-selected/item:text-foreground")}>
              {k}
            </kbd>
          ))}
        </span>
      )}
    </Cmdk.Item>
  );
}

function useCommandShortcut(enabled: boolean, onShortcut: () => void) {
  useEffect(() => {
    if (!enabled) return;
    const listener = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        onShortcut();
      }
    };
    // Let focused controls handle the event first, then claim it before host window shortcuts.
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, [enabled, onShortcut]);
}

const rootClass =
  "@container box-border grid w-full max-w-[600px] grid-cols-[minmax(0,1fr)] font-sans text-[13px] leading-5 font-normal text-foreground antialiased";

function useCommandResults(groups = defaultGroups, askAssistant = true) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const all = useMemo(
    () =>
      (groups ?? []).filter(Boolean).map((g, gi) => ({
        key: `g${gi}`,
        id: g.id,
        label: String(g.label ?? ""),
        commands: (Array.isArray(g.commands) ? g.commands : []).filter(Boolean).map((c, ci) => {
          const label = String(c.label ?? "");
          const hint = c.hint == null || c.hint === "" ? undefined : String(c.hint);
          const row: Row = { ...c, label, hint, key: `${gi}-${ci}`, n: 0 };
          return { row, text: fold(`${label} ${hint ?? ""} ${c.keywords ?? ""}`) };
        }),
      })),
    [groups],
  );
  const q = query.trim();
  const shown = useMemo(() => {
    const needle = fold(q);
    const result = all
      .map((g) => ({
        ...g,
        commands: g.commands
          .filter((c) => !needle || c.text.includes(needle))
          .map((c, i) => (g.id === "suggestions" && i < 5 ? { ...c.row, n: i + 1 } : c.row)),
      }))
      .filter((g) => g.commands.length);
    if (!needle) return result;

    const exact = (row: Row) => fold(row.label) === needle;
    const matchIndex = result.findIndex((group) => group.commands.some(exact));
    if (matchIndex >= 0) {
      const [group] = result.splice(matchIndex, 1);
      const commands = group.commands;
      result.unshift({
        ...group,
        commands: [...commands.filter(exact), ...commands.filter((row) => !exact(row))],
      });
    }
    if (askAssistant) {
      const assistant = {
        key: "ask",
        id: "ask-about",
        label: "Assistant",
        commands: [
          {
            key: "ask",
            n: 0,
            id: "ask-about",
            label: `Ask assistant about “${q}”`,
            logo: <SparkTile />,
          },
        ],
      };
      if (matchIndex >= 0) result.push(assistant);
      else result.unshift(assistant);
    }
    return result;
  }, [all, q, askAssistant]);

  const active = shown.some((group) => group.commands.some((row) => row.key === selected))
    ? selected
    : (shown[0]?.commands[0]?.key ?? "");
  const search = useCallback((next: string) => {
    setSelected("");
    setQuery(next);
  }, []);
  return { query, search, shown, selection: { value: active, onValueChange: setSelected } };
}

export function CommandMenu({ className, ...props }: CommandMenuProps) {
  const results = useCommandResults(props.groups, props.askAssistant);
  return (
    <Cmdk
      label="Command"
      loop
      vimBindings={false}
      shouldFilter={false}
      {...results.selection}
      data-slot="command-menu"
      className={cn(rootClass, className)}
    >
      <CommandMenuContent {...props} results={results} />
    </Cmdk>
  );
}

export type CommandMenuDialogProps = Omit<CommandMenuProps, "onClose"> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label?: string;
};

export function CommandMenuDialog({
  open,
  onOpenChange,
  label = "Command menu",
  globalShortcut = true,
  className,
  onRun,
  ...props
}: CommandMenuDialogProps) {
  const container = usePortalContainer();
  const results = useCommandResults(props.groups, props.askAssistant);
  const { search } = results;
  useEffect(() => {
    if (!open) search("");
  }, [open, search]);
  const openFromShortcut = useCallback(() => onOpenChange(true), [onOpenChange]);
  useCommandShortcut(globalShortcut && !open, openFromShortcut);
  return (
    <Cmdk.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label={label}
      loop
      vimBindings={false}
      shouldFilter={false}
      {...results.selection}
      tabToGroup
      container={container}
      data-slot="command-menu"
      className={cn(rootClass, className)}
      overlayClassName="fixed inset-0 z-50 bg-black/12 dark:bg-black/45"
      contentClassName="fixed top-[min(15dvh,6rem)] left-1/2 z-50 max-h-[80dvh] w-[min(37.5rem,calc(100%-2rem))] -translate-x-1/2 overflow-auto rounded-xl shadow-float outline-none"
    >
      <CommandMenuContent
        {...props}
        results={results}
        dialog
        globalShortcut={globalShortcut}
        onRun={(id, query) => {
          onOpenChange(false);
          onRun?.(id, query);
        }}
      />
    </Cmdk.Dialog>
  );
}

function CommandMenuContent({
  globalShortcut = true,
  dialog = false,
  results,
  placeholder = "Type a command or search…",
  onRun,
  onClose,
  autoFocus,
}: CommandMenuProps & { dialog?: boolean; results: ReturnType<typeof useCommandResults> }) {
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const { query, search, shown } = results;
  const q = query.trim();
  const [ran, setRan] = useState<{ id: string; label: string } | null>(null);
  const [mod, setMod] = useState("Ctrl");

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setMod("⌘");
  }, []);
  const focusSearch = useCallback(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  useCommandShortcut(globalShortcut, focusSearch);
  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);
  useEffect(() => {
    if (!ran) return;
    const timer = window.setTimeout(() => setRan(null), 1800);
    return () => window.clearTimeout(timer);
  }, [ran]);

  function run(cmd: Row) {
    input.current?.focus({ preventScroll: true });
    setRan({
      id: cmd.key,
      label: cmd.key === "ask" ? `Asked the assistant about “${q}”` : cmd.label,
    });
    if (cmd.key === "ask") onRun?.("ask", q);
    else onRun?.(cmd.id);
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    if (event.key === "Escape") {
      if (!query && !onClose) return;
      event.preventDefault();
      event.stopPropagation();
      if (query) search("");
      else onClose?.();
    } else if ((event.metaKey || event.ctrlKey) && /^[1-5]$/.test(event.key)) {
      const item = list.current?.querySelector<HTMLElement>(`[data-shortcut="${event.key}"]`);
      if (item) {
        event.preventDefault();
        item.click();
      }
    }
  }

  return (
    <div
      data-slot="command-menu-card"
      className={cn(
        "overflow-hidden rounded-xl border border-border/70 bg-popover text-popover-foreground forced-colors:border-[CanvasText]",
        !dialog && "shadow-float",
      )}
    >
      <label
        data-slot="command-menu-search"
        className="flex h-12 cursor-text items-center gap-3 border-b border-border/60 ps-3.5 pe-3 focus-within:border-muted-foreground/30 [@media(hover:none)_and_(pointer:coarse)]:h-[52px]"
      >
        <svg
          viewBox="0 0 16 16"
          className="block size-4 flex-none fill-none stroke-muted-foreground [stroke-linecap:round] [stroke-width:1.1]"
          aria-hidden="true"
        >
          <circle cx="7.25" cy="7.25" r="4.75" />
          <path d="m13.5 13.5-2.9-2.9" />
        </svg>
        <Cmdk.Input
          ref={input}
          value={query}
          onValueChange={search}
          onKeyDown={handleKey}
          dir="auto"
          placeholder={placeholder}
          className="h-5 min-w-0 flex-1 border-0 bg-transparent p-0 font-inherit text-[13px] leading-5 text-foreground caret-ring outline-none placeholder:text-muted-foreground/60 focus-visible:outline-none [@media(hover:none)_and_(pointer:coarse)]:text-base"
        />
        <kbd className={cn(kbdClass, "flex-none px-1 @max-[480px]:hidden")} aria-hidden="true">
          <svg
            viewBox="0 0 16 16"
            className="block size-3 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1]"
          >
            <path d="M12.5 4v3a2 2 0 0 1-2 2h-7M6 6.5 3.5 9 6 11.5" />
          </svg>
        </kbd>
      </label>
      <Cmdk.List
        ref={list}
        label="Commands"
        data-slot="command-menu-list"
        className={cn(
          "h-[var(--cmdk-list-height,auto)] overflow-y-auto px-1 [scrollbar-width:thin] motion-safe:transition-[height] motion-safe:duration-200",
          dialog ? "max-h-[min(378px,52dvh)]" : "max-h-[min(360px,52dvh)]",
        )}
      >
        <div data-slot="command-menu-inner" className="pb-1">
          {shown.map((group) => (
            <Cmdk.Group
              key={group.key}
              value={group.key}
              data-slot="command-menu-group"
              className="first:has-[.sr-only]:pt-1"
              heading={
                <span
                  dir="auto"
                  data-slot="command-menu-group-label"
                  className={cn(
                    "block px-2 pt-2.5 pb-1 text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground uppercase wrap-anywhere",
                    (group.key === "ask" || !group.label) && "sr-only",
                  )}
                >
                  {group.label}
                </span>
              }
            >
              {group.commands.map((cmd) => (
                <Item
                  key={cmd.key}
                  cmd={cmd}
                  ran={ran?.id === cmd.key}
                  mod={mod}
                  q={q}
                  onRun={run}
                />
              ))}
            </Cmdk.Group>
          ))}
          {shown.length === 0 && (
            <p className="p-4 text-center text-muted-foreground">
              {q ? "No matching commands." : "No commands available."}
            </p>
          )}
        </div>
      </Cmdk.List>
      <footer
        data-slot="command-menu-footer"
        className={cn(
          "flex h-10 items-center justify-between gap-3 border-t border-border/70 px-3 text-xs leading-4 text-muted-foreground",
          !ran && "@max-[480px]:hidden",
        )}
        aria-live="polite"
      >
        {ran ? (
          <span
            data-slot="command-menu-done"
            className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-260 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
            key={ran.label}
          >
            <svg
              viewBox="0 0 16 16"
              className="block size-4 flex-none fill-none stroke-success [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.4]"
              aria-hidden="true"
            >
              <path d="m3.5 8.5 3 3 6-7" />
            </svg>
            <span className="truncate">{ran.label}</span>
          </span>
        ) : (
          <span
            data-slot="command-menu-tip"
            className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap @max-[480px]:hidden"
          >
            {dialog ? (
              <kbd className={kbdClass}>Tab</kbd>
            ) : (
              <>
                <kbd className={kbdClass}>Alt</kbd> + ↑ / ↓
              </>
            )}{" "}
            to jump between sections
          </span>
        )}
        {globalShortcut && (
          <span className="inline-flex flex-none items-center gap-1.5 whitespace-nowrap @max-[480px]:hidden">
            <span className="inline-flex flex-none gap-0.5">
              <kbd className={kbdClass}>{mod}</kbd>
              <kbd className={kbdClass}>K</kbd>
            </span>
            {dialog ? "to open" : "to focus"}
          </span>
        )}
      </footer>
    </div>
  );
}
