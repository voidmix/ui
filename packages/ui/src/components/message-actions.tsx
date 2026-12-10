"use client";

import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { cn } from "../lib/utils";
import { readReducedMotion as reduced } from "../internal/reduced-motion";

export type MessageActionKey = "copy" | "regenerate" | "feedback" | "speak";
export type FeedbackKind = "up" | "down";

export type MessageActionsProps = {
  text?: string;
  actions?: MessageActionKey[];
  versions?: number | string[];
  version?: number;
  defaultVersion?: number;
  onVersionChange?: (index: number) => void;
  onCopy?: (text?: string) => void;
  onRegenerate?: () => void;
  regenerating?: boolean;
  onFeedback?: (kind: FeedbackKind | null, reason?: string) => void;
  reasons?: string[];
  onSpeak?: (playing: boolean) => void;
  speaking?: boolean;
  speakDuration?: number;
  quiet?: boolean;
  label?: string;
  className?: string;
};

function Swap({
  id,
  children,
  className,
  variant = "inline",
}: {
  id: string;
  children: ReactNode;
  className?: string;
  variant?: "inline" | "block";
}) {
  type Line = { id: string; node: ReactNode };
  const last = useRef<Line>({ id, node: children });
  const [shownId, setShownId] = useState(id);
  const [out, setOut] = useState<Line | null>(null);
  if (shownId !== id) {
    setShownId(id);
    setOut(last.current);
  }
  last.current = { id, node: children };
  useEffect(() => {
    if (!out) return;
    const timer = window.setTimeout(() => setOut(null), 300);
    return () => window.clearTimeout(timer);
  }, [out]);

  const itemLayout =
    variant === "block"
      ? "col-start-1 row-start-1 block min-w-0"
      : "col-start-1 row-start-1 inline-flex min-w-0 items-center justify-center gap-1";

  const enterAnim =
    variant === "block"
      ? "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-3 motion-safe:duration-420 motion-safe:ease-out motion-safe:fill-mode-both"
      : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-2 motion-safe:duration-300 motion-safe:ease-out motion-safe:fill-mode-both";

  const exitAnim =
    variant === "block"
      ? "motion-safe:animate-out motion-safe:fade-out-0 motion-safe:blur-out-2 motion-safe:duration-260 motion-safe:ease-out motion-safe:fill-mode-both motion-reduce:hidden"
      : "motion-safe:animate-out motion-safe:fade-out-0 motion-safe:blur-out-2 motion-safe:duration-220 motion-safe:ease-out motion-safe:fill-mode-both motion-reduce:hidden";

  return (
    <span className={cn(variant === "block" ? "grid min-w-0" : "inline-grid min-w-0", className)}>
      {out && (
        <span
          key={`out-${out.id}`}
          className={cn(itemLayout, exitAnim)}
          data-out=""
          aria-hidden="true"
        >
          {out.node}
        </span>
      )}
      <span key={id} className={cn(itemLayout, enterAnim)}>
        {children}
      </span>
    </span>
  );
}

export function MessageText({
  version,
  children,
  className,
}: {
  version: string | number;
  children: ReactNode;
  className?: string;
}) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | undefined>(undefined);
  useEffect(() => {
    const el = inner.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      data-slot="message-text"
      className={cn(
        "overflow-hidden transition-[height] duration-360 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        className,
      )}
      style={{ height }}
    >
      <div ref={inner} className="min-w-0 wrap-anywhere" dir="auto">
        <Swap id={String(version)} variant="block">
          {children}
        </Swap>
      </div>
    </div>
  );
}

const Glyph = ({ d, solid, className }: { d: string; solid?: boolean; className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    className={cn(
      "block size-4 flex-none [stroke-linecap:round] [stroke-linejoin:round]",
      solid ? "fill-current stroke-none" : "fill-none stroke-current [stroke-width:1.1]",
      className,
    )}
    data-solid={solid || undefined}
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

const Speaker = () => (
  <svg
    viewBox="0 0 16 16"
    className="block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1]"
    aria-hidden="true"
  >
    <path
      className="fill-current stroke-none"
      d="M7.4 3.2a.6.6 0 0 1 1 .46v8.68a.6.6 0 0 1-1 .46L4.6 10.5H3A1.5 1.5 0 0 1 1.5 9V7A1.5 1.5 0 0 1 3 5.5h1.6l2.8-2.3Z"
    />
    <path d="M10.6 6.2a2.6 2.6 0 0 1 0 3.6M12.4 4.4a5.2 5.2 0 0 1 0 7.2" />
  </svg>
);

const icons = {
  copy: "M5.5 2A1.5 1.5 0 0 0 4 3.5V4h5A3 3 0 0 1 12 7v5h.5a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 12.5 2h-7ZM3.5 5A1.5 1.5 0 0 0 2 6.5v6A1.5 1.5 0 0 0 3.5 14H9a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 9 5H3.5Z",
  check:
    "M1.5 8a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0Zm8.9-1.2a.5.5 0 0 0-.8-.6L7.44 9.23 6.35 8.15a.5.5 0 1 0-.7.7l1.5 1.5a.5.5 0 0 0 .76-.06l2.5-3.5Z",
  tick: "M3.5 8.5 6.5 11.5 12.5 4.5",
  redo: "M13 8a5 5 0 1 1-1.46-3.54M13 2.5v2.5h-2.5",
  thumb:
    "M4.5 7v6.5H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h1.5Zm1 6.5h5.95a1.5 1.5 0 0 0 1.47-1.2l.86-4.3A1.5 1.5 0 0 0 12.31 6.2H9.5l.42-2.08A1.4 1.4 0 0 0 7.3 3.1L5.5 6.8v6.7Z",
  next: "M10.85 7.65a.5.5 0 0 1 0 .7L7.2 12a.5.5 0 0 1-.7-.7L9.79 8 6.5 4.7a.5.5 0 1 1 .7-.7l3.65 3.65Z",
  close: "m4.5 4.5 7 7m0-7-7 7",
};

const DEFAULT_ACTIONS: MessageActionKey[] = ["copy", "regenerate", "feedback", "speak"];
const cleanActions = (list: unknown): MessageActionKey[] =>
  Array.isArray(list)
    ? [...new Set(list)].filter((k): k is MessageActionKey => DEFAULT_ACTIONS.includes(k))
    : DEFAULT_ACTIONS;
const whole = (n: unknown, fallback: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.floor(n) : fallback;
const fmt = (n: number) => n.toLocaleString("en-US");
const DEFAULT_REASONS = ["Not accurate", "Too long", "Didn't follow instructions", "Other"];

const iconWrapClass =
  "relative grid size-4 place-items-center transition-transform duration-160 ease-[cubic-bezier(0.22,1,0.36,1)] group-active/btn:scale-90 motion-reduce:transition-none";

const morphLayerBase =
  "col-start-1 row-start-1 grid place-items-center [transition:opacity_200ms_ease,transform_300ms_cubic-bezier(0.22,1,0.36,1),filter_200ms_ease] motion-reduce:transition-none";

const morphLayerState = (on: boolean) =>
  on ? "scale-100 opacity-100 blur-none" : "scale-60 opacity-0 blur-[2px]";

export function MessageActions({
  text,
  actions: actionsProp = DEFAULT_ACTIONS,
  versions,
  version,
  defaultVersion,
  onVersionChange,
  onCopy,
  onRegenerate,
  regenerating = false,
  onFeedback,
  reasons = DEFAULT_REASONS,
  onSpeak,
  speaking,
  speakDuration,
  quiet = true,
  label = "Message actions",
  className,
}: MessageActionsProps) {
  const uid = useId();
  const actions = cleanActions(actionsProp);
  const count = Math.max(
    1,
    whole(
      typeof versions === "number" ? versions : Array.isArray(versions) ? versions.length : 1,
      1,
    ),
  );

  const [inner, setInner] = useState(() =>
    Math.min(count - 1, Math.max(0, whole(defaultVersion, count - 1))),
  );
  const [seenCount, setSeenCount] = useState(count);
  const [vote, setVote] = useState<FeedbackKind | null>(null);
  const [panel, setPanel] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [other, setOther] = useState("");
  const [sent, setSent] = useState(false);
  if (seenCount !== count) {
    if (count > seenCount) {
      setInner(count - 1);
      setVote(null);
      setPanel(false);
    }
    setSeenCount(count);
  }
  const index = Math.min(count - 1, Math.max(0, whole(version, inner)));
  const goTo = (i: number) => {
    const next = Math.min(count - 1, Math.max(0, i));
    if (next === index) return;
    if (version === undefined) setInner(next);
    onVersionChange?.(next);
    announce(`Version ${fmt(next + 1)} of ${fmt(count)}`);
  };

  const [status, setStatus] = useState("");
  const announce = (s: string) => setStatus((old) => (old === s ? `${s}\u00a0` : s));

  const [copied, setCopied] = useState(0);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(0), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);
  const copy = () => {
    try {
      if (text !== undefined) navigator.clipboard?.writeText(text).catch(() => {});
    } catch {
      // Ignore clipboard permission errors in restricted contexts.
    }
    onCopy?.(text);
    setCopied(Date.now());
    announce("Copied");
  };

  const [spin, setSpin] = useState(0);
  const regenerate = () => {
    setSpin((s) => s + 1);
    onRegenerate?.();
    announce("Regenerating");
  };

  const thumbsUp = () => {
    if (vote === "up") {
      setVote(null);
      onFeedback?.(null);
      return;
    }
    setVote("up");
    setPanel(false);
    onFeedback?.("up");
    announce("Marked as good response");
  };
  const thumbsDown = () => {
    if (vote === "down") {
      setVote(null);
      setPanel(false);
      onFeedback?.(null);
      return;
    }
    setVote("down");
    setPanel(true);
    setSent(false);
    setReason(null);
    setOther("");
    onFeedback?.("down");
    announce("Marked as bad response. Tell us what went wrong below");
  };
  const send = () => {
    if (!reason || sent) return;
    onFeedback?.("down", reason === "Other" ? other.trim() || "Other" : reason);
    setSent(true);
    announce("Thanks for the feedback");
  };
  useEffect(() => {
    if (!sent) return;
    const t = window.setTimeout(() => setPanel(false), reduced() ? 1200 : 1500);
    return () => window.clearTimeout(t);
  }, [sent]);
  const downRef = useRef<HTMLButtonElement>(null);
  const closePanel = () => {
    setPanel(false);
    downRef.current?.focus();
  };

  const [innerSpeaking, setInnerSpeaking] = useState(false);
  const playing = speaking ?? innerSpeaking;
  const words = text ? text.trim().split(/\s+/).length : 0;
  const duration =
    typeof speakDuration === "number" && speakDuration > 0
      ? speakDuration
      : Math.max(2600, words * 380);
  useEffect(() => {
    if (speaking !== undefined || !innerSpeaking) return;
    const t = window.setTimeout(() => {
      setInnerSpeaking(false);
      onSpeak?.(false);
      announce("Finished reading");
    }, duration);
    return () => window.clearTimeout(t);
  }, [innerSpeaking, speaking, duration]);
  const speak = () => {
    const next = !playing;
    if (speaking === undefined) setInnerSpeaking(next);
    onSpeak?.(next);
    announce(next ? "Reading aloud" : "Stopped reading");
  };

  const active = Boolean(copied) || panel || playing || regenerating;

  const button = (o: {
    key: string;
    tip: string;
    labelText: string;
    onClick: () => void;
    children: ReactNode;
    pressed?: boolean;
    flash?: boolean;
    btnClass?: string;
    extra?: Record<string, string | undefined>;
    expanded?: boolean;
    controls?: string;
    refEl?: Ref<HTMLButtonElement>;
  }) => (
    <span
      data-slot="message-action-item"
      className="group/item relative inline-flex flex-none"
      key={o.key}
      data-flash={o.flash ? "" : undefined}
    >
      <button
        ref={o.refEl}
        type="button"
        data-slot="message-action-button"
        className={cn(
          "peer/btn group/btn grid size-7 cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color,box-shadow] duration-160 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-pressed:border aria-pressed:border-border/70 aria-pressed:bg-muted aria-pressed:text-foreground aria-pressed:hover:bg-muted motion-reduce:transition-none [@media(pointer:coarse)]:size-9",
          o.btnClass,
        )}
        aria-label={o.labelText}
        aria-pressed={o.pressed}
        aria-expanded={o.expanded}
        aria-controls={o.controls}
        onClick={o.onClick}
        {...o.extra}
      >
        {o.children}
      </button>
      <span
        data-slot="message-action-tooltip"
        className={cn(
          "pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-3 block w-max -translate-x-1/2 translate-y-[3px] rounded-sm border border-border/70 bg-popover px-2 py-0.5 text-xs leading-5 font-medium whitespace-nowrap text-popover-foreground opacity-0 shadow-float [transition:opacity_140ms_ease,transform_200ms_cubic-bezier(0.22,1,0.36,1)] peer-focus-visible/btn:translate-y-0 peer-focus-visible/btn:opacity-100 peer-focus-visible/btn:[transition-delay:0ms] motion-reduce:transition-none forced-colors:border-[CanvasText] [@media(hover:hover)]:group-hover/item:translate-y-0 [@media(hover:hover)]:group-hover/item:opacity-100 [@media(hover:hover)]:group-hover/item:[transition-delay:380ms]",
          o.flash && "translate-y-0 opacity-100 [transition-delay:0ms]",
        )}
        aria-hidden="true"
      >
        <Swap id={o.tip}>{o.tip}</Swap>
      </span>
    </span>
  );

  const parts: ReactNode[] = actions.map((key) => {
    if (key === "copy")
      return button({
        key: "copy",
        tip: copied ? "Copied" : "Copy",
        labelText: copied ? "Copied" : "Copy message",
        onClick: copy,
        flash: Boolean(copied),
        btnClass: copied ? "text-success hover:text-success" : undefined,
        extra: { "data-done": copied ? "" : undefined },
        children: (
          <span className={iconWrapClass}>
            <span
              className={cn(morphLayerBase, morphLayerState(!copied))}
              data-on={copied ? undefined : ""}
            >
              <Glyph d={icons.copy} solid />
            </span>
            <span
              className={cn(morphLayerBase, morphLayerState(Boolean(copied)))}
              data-on={copied ? "" : undefined}
            >
              <Glyph d={icons.check} solid />
            </span>
          </span>
        ),
      });
    if (key === "regenerate")
      return (
        <span className="inline-flex flex-none items-center" key="regenerate">
          {button({
            key: "regenerate",
            tip: regenerating ? "Writing…" : "Regenerate",
            labelText: "Regenerate response",
            onClick: regenerate,
            btnClass: regenerating ? "text-foreground" : undefined,
            extra: { "data-busy": regenerating ? "" : undefined },
            children: (
              <span className={iconWrapClass}>
                <span
                  className={cn(
                    "grid place-items-center",
                    regenerating
                      ? "motion-safe:animate-[spin_900ms_linear_infinite]"
                      : spin > 0 &&
                          "motion-safe:animate-[spin_640ms_cubic-bezier(0.22,1,0.36,1)_1]",
                  )}
                  key={spin}
                  data-spin={spin ? "" : undefined}
                >
                  <Glyph d={icons.redo} />
                </span>
              </span>
            ),
          })}
          <span
            data-slot="message-actions-versions"
            className={cn(
              "grid motion-reduce:transition-none",
              count > 1
                ? "grid-cols-[1fr] opacity-100 [transition:grid-template-columns_420ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms_ease_100ms]"
                : "grid-cols-[0fr] opacity-0 [transition:grid-template-columns_420ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease]",
            )}
            data-open={count > 1 ? "" : undefined}
            inert={count < 2}
          >
            <span
              className="flex min-w-0 items-center overflow-hidden pe-0.5"
              role="group"
              aria-label="Versions"
            >
              <button
                type="button"
                className="grid h-7 w-5 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color,opacity] duration-160 ease-out [-webkit-tap-highlight-color:transparent] hover:enabled:bg-muted/60 hover:enabled:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default disabled:opacity-45 motion-reduce:transition-none [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:w-7"
                data-dir="prev"
                aria-label="Previous version"
                disabled={index === 0}
                onClick={() => goTo(index - 1)}
              >
                <Glyph d={icons.next} solid className="-scale-x-100 [&:dir(rtl)]:scale-x-100" />
              </button>
              <span
                className="inline-flex items-center gap-0.5 px-0.5 text-xs leading-4 whitespace-nowrap text-muted-foreground/55 tabular-nums"
                aria-label={`Version ${fmt(index + 1)} of ${fmt(count)}`}
              >
                <Swap id={String(index)} className="font-medium text-foreground">
                  {fmt(index + 1)}
                </Swap>
                <span aria-hidden="true">/</span>
                <Swap id={String(count)} className="text-muted-foreground">
                  {fmt(count)}
                </Swap>
              </span>
              <button
                type="button"
                className="grid h-7 w-5 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color,opacity] duration-160 ease-out [-webkit-tap-highlight-color:transparent] hover:enabled:bg-muted/60 hover:enabled:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default disabled:opacity-45 motion-reduce:transition-none [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:w-7"
                data-dir="next"
                aria-label="Next version"
                disabled={index >= count - 1}
                onClick={() => goTo(index + 1)}
              >
                <Glyph d={icons.next} solid className="[&:dir(rtl)]:-scale-x-100" />
              </button>
            </span>
          </span>
        </span>
      );
    if (key === "feedback")
      return (
        <Fragment key="feedback">
          {button({
            key: "up",
            tip: vote === "up" ? "Thanks!" : "Good response",
            labelText: "Good response",
            pressed: vote === "up",
            onClick: thumbsUp,
            children: (
              <span
                className={cn(
                  iconWrapClass,
                  vote === "up" &&
                    "motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:-spin-in-12 motion-safe:duration-300 motion-safe:fill-mode-both",
                )}
              >
                <Glyph d={icons.thumb} solid />
              </span>
            ),
          })}
          {button({
            key: "down",
            tip: "Bad response",
            labelText: "Bad response",
            pressed: vote === "down",
            expanded: panel,
            controls: `${uid}-feedback`,
            onClick: thumbsDown,
            refEl: downRef,
            children: (
              <span
                className={cn(
                  iconWrapClass,
                  vote === "down" &&
                    "motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:spin-in-12 motion-safe:duration-300 motion-safe:fill-mode-both",
                )}
              >
                <Glyph d={icons.thumb} solid className="-scale-y-100" />
              </span>
            ),
          })}
        </Fragment>
      );
    return button({
      key: "speak",
      tip: playing ? "Stop" : "Read aloud",
      labelText: playing ? "Stop reading" : "Read aloud",
      pressed: playing,
      onClick: speak,
      children: (
        <span className={iconWrapClass}>
          <span
            className={cn(morphLayerBase, morphLayerState(!playing))}
            data-on={playing ? undefined : ""}
          >
            <Speaker />
          </span>
          <span
            className={cn(
              "col-start-1 row-start-1 flex size-4 items-center justify-center gap-0.5 text-info [transition:opacity_200ms_ease,transform_300ms_cubic-bezier(0.22,1,0.36,1),filter_200ms_ease] motion-reduce:transition-none",
              morphLayerState(playing),
            )}
            data-on={playing ? "" : undefined}
          >
            <i
              className={cn(
                "block h-[11px] w-0.5 rounded-[1px] bg-current",
                playing
                  ? "scale-y-100 motion-safe:animate-[scale-y_450ms_ease-in-out_infinite_alternate] motion-reduce:scale-y-80"
                  : "scale-y-30",
              )}
            />
            <i
              className={cn(
                "block h-[11px] w-0.5 rounded-[1px] bg-current",
                playing
                  ? "scale-y-100 motion-safe:animate-[scale-y_380ms_ease-in-out_-300ms_infinite_alternate] motion-reduce:scale-y-50"
                  : "scale-y-30",
              )}
            />
            <i
              className={cn(
                "block h-[11px] w-0.5 rounded-[1px] bg-current",
                playing
                  ? "scale-y-100 motion-safe:animate-[scale-y_500ms_ease-in-out_-520ms_infinite_alternate] motion-reduce:scale-y-80"
                  : "scale-y-30",
              )}
            />
            <i
              className={cn(
                "block h-[11px] w-0.5 rounded-[1px] bg-current",
                playing
                  ? "scale-y-100 motion-safe:animate-[scale-y_410ms_ease-in-out_-140ms_infinite_alternate] motion-reduce:scale-y-50"
                  : "scale-y-30",
              )}
            />
          </span>
        </span>
      ),
    });
  });

  const onPanelKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      closePanel();
    }
  };

  return (
    <div
      data-slot="message-actions"
      className={cn(
        "@container group/mac box-border block w-full min-w-0 font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased",
        className,
      )}
      data-quiet={quiet ? "" : undefined}
      data-active={active ? "" : undefined}
    >
      <div
        data-slot="message-actions-bar"
        className={cn(
          "flex min-h-7 flex-wrap items-center gap-0.5 transition-opacity duration-240 ease-out motion-reduce:transition-none",
          quiet &&
            !active &&
            "opacity-60 group-hover/mac:opacity-100 group-focus-within/mac:opacity-100 [[data-ui-message]:hover_&]:opacity-100 [[data-ui-message]:focus-within_&]:opacity-100 [@media(pointer:coarse)]:opacity-100",
        )}
        role="group"
        aria-label={label}
      >
        {parts}
      </div>

      {actions.includes("feedback") && (
        <div
          id={`${uid}-feedback`}
          data-slot="message-actions-feedback"
          className={cn(
            "grid motion-reduce:transition-none",
            panel
              ? "grid-rows-[1fr] opacity-100 [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms_ease_80ms]"
              : "grid-rows-[0fr] opacity-0 [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease]",
          )}
          data-open={panel ? "" : undefined}
          inert={!panel}
        >
          <div className="-m-[3px] min-h-0 overflow-hidden p-[3px]">
            <div
              className="px-2 pt-2.5 pb-2"
              role="group"
              aria-labelledby={`${uid}-ask`}
              onKeyDown={onPanelKey}
            >
              <div className="flex min-h-6 items-center justify-between gap-2">
                <span
                  id={`${uid}-ask`}
                  className="text-[13px] leading-5 font-medium text-foreground"
                >
                  What went wrong?
                </span>
                <button
                  type="button"
                  data-slot="message-actions-close"
                  className="-me-1 grid size-6 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted-foreground transition-colors duration-160 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:size-8"
                  aria-label="Close feedback"
                  onClick={closePanel}
                >
                  <Glyph d={icons.close} />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {(Array.isArray(reasons) ? reasons : []).map((r, i) => {
                  const selected = reason === r;
                  return (
                    <button
                      key={`${r}-${i}`}
                      type="button"
                      data-slot="message-actions-chip"
                      className={cn(
                        "h-7 max-w-full cursor-pointer truncate rounded-sm border border-border/80 bg-transparent px-2.5 py-1 text-[13px] leading-5 font-medium whitespace-nowrap text-muted-foreground transition-[background-color,color,opacity] duration-140 ease-out [-webkit-tap-highlight-color:transparent] hover:enabled:bg-muted/60 hover:enabled:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-pressed:bg-muted aria-pressed:text-foreground aria-pressed:hover:enabled:bg-muted disabled:cursor-default motion-reduce:transition-none forced-colors:border-[CanvasText] [@media(pointer:coarse)]:h-[34px] [@media(pointer:coarse)]:py-[7px]",
                        sent && !selected && "opacity-45",
                      )}
                      aria-pressed={selected}
                      disabled={sent}
                      onClick={() => setReason(selected ? null : r)}
                      title={r}
                      dir="auto"
                    >
                      {r}
                    </button>
                  );
                })}
                <button
                  type="button"
                  data-slot="message-actions-send"
                  className={cn(
                    "ms-auto inline-flex h-7 min-w-[60px] cursor-pointer items-center justify-center rounded-sm border-0 px-2.5 text-[13px] leading-5 font-medium whitespace-nowrap transition-[background-color,color,opacity] duration-220 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default disabled:opacity-30 motion-reduce:transition-none @max-[320px]:basis-full [@media(pointer:coarse)]:h-[34px] [@media(pointer:coarse)]:py-[7px]",
                    sent
                      ? "cursor-default bg-success-soft text-success"
                      : "bg-primary text-primary-foreground hover:enabled:bg-primary/90",
                  )}
                  data-sent={sent ? "" : undefined}
                  disabled={!reason}
                  aria-disabled={sent || undefined}
                  onClick={send}
                >
                  <Swap id={sent ? "sent" : "send"}>
                    {sent ? (
                      <>
                        <Glyph d={icons.tick} className="size-3.5 [stroke-width:1.5]" />
                        Thanks!
                      </>
                    ) : (
                      "Send"
                    )}
                  </Swap>
                </button>
              </div>
              {Array.isArray(reasons) && reasons.includes("Other") && (
                <div
                  className={cn(
                    "grid motion-reduce:transition-none",
                    reason === "Other" && !sent
                      ? "grid-rows-[1fr] opacity-100 [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_320ms_ease_80ms]"
                      : "grid-rows-[0fr] opacity-0 [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_220ms_ease]",
                  )}
                  data-open={reason === "Other" && !sent ? "" : undefined}
                  inert={reason !== "Other" || sent}
                >
                  <div className="-m-[3px] min-h-0 overflow-hidden p-[3px]">
                    <input
                      data-slot="message-actions-input"
                      className="mt-2 block h-8 w-full rounded-sm border border-border/80 bg-card px-2.5 font-inherit text-[13px] leading-5 text-foreground shadow-xs outline-none placeholder:text-muted-foreground/55 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring forced-colors:border-[CanvasText] [@media(pointer:coarse)]:h-[38px]"
                      value={other}
                      placeholder="Tell us more (optional)"
                      dir="auto"
                      aria-label="What went wrong, in your words"
                      onChange={(e) => setOther(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") send();
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <span className="sr-only" aria-live="polite">
        {status}
      </span>
    </div>
  );
}
