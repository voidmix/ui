"use client";
import { useSchedule } from "../internal/use-schedule";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getActiveElement } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type OtpStatus = "idle" | "verifying" | "error" | "success";

export type OtpInputProps = {
  length?: number;
  separator?: boolean | number;
  numeric?: boolean;
  value?: string;
  defaultValue?: string;
  onChange?: (code: string) => void;
  onComplete?: (code: string) => void;
  status?: OtpStatus;
  errorMessage?: ReactNode;
  clearOnError?: boolean;
  successLabel?: string;
  onResend?: () => void;
  resendIn?: number;
  align?: "start" | "center";
  disabled?: boolean;
  autoFocus?: boolean;
  label?: string;
  className?: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

const clock = (s: number) => {
  if (s >= 86400) return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h`;
  if (s >= 3600)
    return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
};

const MAX_LENGTH = 24;

const normalize = (text: string) =>
  text
    .normalize("NFKC")
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x6f0));

const icons = {
  check: "M5.5 12.5l4 4L18.5 8",
  alert: "M12 8v4.5M12 16h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
};

export function OtpInput({
  length: lengthProp = 6,
  separator = false,
  numeric = true,
  value,
  defaultValue = "",
  onChange,
  onComplete,
  status = "idle",
  errorMessage = "That code didn't work. Try again.",
  clearOnError = true,
  successLabel = "Verified",
  onResend,
  resendIn: resendInProp = 30,
  align = "start",
  disabled = false,
  autoFocus = false,
  label = "Verification code",
  className,
}: OtpInputProps) {
  const schedule = useSchedule();

  const length = Number.isFinite(lengthProp)
    ? Math.min(MAX_LENGTH, Math.max(1, Math.floor(lengthProp)))
    : 6;
  const resendIn = Number.isFinite(resendInProp) && resendInProp > 0 ? Math.floor(resendInProp) : 0;

  const clean = (text: string) => {
    let out = "";
    for (const ch of normalize(String(text ?? ""))) {
      const c = numeric
        ? /[0-9]/.test(ch)
          ? ch
          : ""
        : /[a-z0-9]/i.test(ch)
          ? ch.toUpperCase()
          : "";
      if (c && out.length < length) out += c;
    }
    return out;
  };

  const [inner, setInner] = useState(() => clean(defaultValue));
  const code = clean(value ?? inner);
  const [idx, setIdx] = useState(Math.min(code.length, length - 1));
  const [focused, setFocused] = useState(false);
  const [errorShown, setErrorShown] = useState(false);
  const [left, setLeft] = useState(resendIn);
  const [announce, setAnnounce] = useState("");

  const input = useRef<HTMLInputElement>(null);
  const slots = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const pillInner = useRef<HTMLSpanElement>(null);
  const boxes = useRef<(HTMLSpanElement | null)[]>([]);
  const id = useId();

  const prevCode = useRef(code);
  const stamps = useRef<number[]>([]);
  const delays = useRef<number[]>([]);
  const counter = useRef(0);
  if (prevCode.current !== code) {
    const before = prevCode.current;
    const changed = [...code].map((c, i) => c !== before[i]);
    const first = changed.indexOf(true);
    const bulk = changed.filter(Boolean).length > 1;
    changed.forEach((ch, i) => {
      if (!ch) return;
      stamps.current[i] = ++counter.current;
      delays.current[i] = bulk ? (i - first) * 45 : 0;
    });
    prevCode.current = code;
  }

  const active = Math.min(idx, code.length, length - 1);

  const sepAt =
    separator === true ? Math.floor(length / 2) : typeof separator === "number" ? separator : 0;
  const busy = status === "verifying" || status === "success";
  const readOnly = busy || disabled;
  const showError = status === "error" && errorShown;
  const showRing = !busy && !disabled && (focused || (code.length > 0 && code.length < length));
  const showCaret = focused && !code[active] && !readOnly;

  const commit = (next: string, nextIdx: number, user = true) => {
    if (value === undefined) setInner(next);
    if (next !== code) onChange?.(next);
    setIdx(Math.max(0, Math.min(nextIdx, next.length, length - 1)));
    if (!user) return;
    if (errorShown && next.length) setErrorShown(false);
    if (next.length === length && next !== code) onComplete?.(next);
  };

  const onInput = (el: HTMLInputElement) => {
    if (readOnly) return;
    const raw = el.value;
    const caretRaw = el.selectionStart ?? raw.length;
    const next = clean(raw);
    const caret = clean(raw.slice(0, caretRaw)).length;
    if (next === code) {
      el.value = code;
      syncSelection();
      return;
    }
    commit(next, caret);
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (readOnly) return;
    const text = clean(e.clipboardData.getData("text"));
    if (!text) return;
    if (text.length >= length) return commit(text.slice(0, length), length - 1);
    const next = (code.slice(0, active) + text + code.slice(active + text.length)).slice(0, length);
    commit(next, active + text.length);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const last = Math.min(code.length, length - 1);
    const moves: Record<string, number> = {
      ArrowLeft: active - 1,
      ArrowRight: active + 1,
      Home: 0,
      End: last,
      ArrowUp: 0,
      ArrowDown: last,
    };
    if (e.key in moves && !e.shiftKey && !e.metaKey) {
      e.preventDefault();
      setIdx(Math.max(0, Math.min(moves[e.key], last)));
    }
  };

  const pick = (x: number) => {
    let i = boxes.current.findIndex((b) => b && x < b.getBoundingClientRect().right + 4);
    if (i < 0) i = length - 1;
    setIdx(Math.min(i, code.length, length - 1));
    schedule.frame(syncSelection);
  };

  const syncSelection = () => {
    const el = input.current;
    if (!el || getActiveElement() !== el) return;
    const i = Math.min(idx, code.length, length - 1);
    if (i < code.length) el.setSelectionRange(i, i + 1);
    else el.setSelectionRange(i, i);
  };
  useLayoutEffect(syncSelection);

  useEffect(() => {
    if (autoFocus) input.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  useLayoutEffect(() => {
    const r = ring.current;
    const box = boxes.current[active];
    if (r && box) {
      const first = !r.dataset.ready;
      if (first) r.style.transition = "none";
      r.style.width = `${box.offsetWidth}px`;
      r.style.height = `${box.offsetHeight}px`;
      r.style.transform = `translate(${box.offsetLeft}px, ${box.offsetTop}px)`;
      if (first) {
        r.dataset.ready = "1";
        void r.offsetWidth;
        r.style.transition = "";
      }
    }
    const p = pill.current;
    const s = slots.current;
    if (p && s && pillInner.current) {
      const w = status === "success" ? pillInner.current.offsetWidth : s.offsetWidth;
      p.style.width = `${w}px`;
      const root = s.parentElement?.parentElement;
      let shift = 0;
      if (root && w > s.offsetWidth) {
        const boxRect = root.getBoundingClientRect();
        const own = s.getBoundingClientRect();
        const leftEdge = own.left + own.width / 2 - w / 2;
        shift = Math.min(Math.max(leftEdge, boxRect.left), boxRect.right - w) - leftEdge;
      }
      p.style.marginLeft = shift ? `${shift}px` : "";
    }
  });

  useEffect(() => {
    const s = slots.current;
    if (!s) return;
    const ro = new ResizeObserver(() => {
      const r = ring.current;
      const box = boxes.current[active];
      if (r && box) {
        r.style.width = `${box.offsetWidth}px`;
        r.style.height = `${box.offsetHeight}px`;
        r.style.transform = `translate(${box.offsetLeft}px, ${box.offsetTop}px)`;
      }
      if (pill.current && status !== "success") pill.current.style.width = `${s.offsetWidth}px`;
    });
    ro.observe(s);
    return () => ro.disconnect();
  }, [active, status]);

  const prevStatus = useRef(status);
  useEffect(() => {
    const before = prevStatus.current;
    prevStatus.current = status;
    if (status === before) return;
    if (status === "verifying") setAnnounce("Verifying code");
    if (status === "success") setAnnounce(successLabel);
    if (status !== "error") {
      setErrorShown(false);
      return;
    }
    setErrorShown(true);
    setAnnounce(typeof errorMessage === "string" ? errorMessage : "That code didn't work");

    if (!reduced()) {
      slots.current?.animate?.(
        [
          { transform: "none" },
          { transform: "translateX(-6px)" },
          { transform: "translateX(5px)" },
          { transform: "translateX(-3px)" },
          { transform: "translateX(2px)" },
          { transform: "none" },
        ],
        { duration: 420, easing: "ease-out" },
      );
    }
    if (clearOnError) commit("", 0, false);
  }, [status]);

  useEffect(() => {
    if (left <= 0) {
      if (onResend && resendIn > 0) setAnnounce("You can resend the code now");
      return;
    }
    const t = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const resend = () => {
    onResend?.();
    setLeft(resendIn);
    setAnnounce("A new code is on its way");
  };

  const cells: ReactNode[] = [];
  for (let i = 0; i < length; i++) {
    if (sepAt > 0 && sepAt < length && i === sepAt) {
      cells.push(
        <span
          key="sep"
          data-slot="otp-input-separator"
          className={cn(
            "h-px w-2 flex-none rounded-[1px] bg-foreground/25 transition-opacity duration-200 motion-reduce:transition-none @max-[340px]:w-1.5",
            status === "success" && "opacity-0",
          )}
        />,
      );
    }
    const ch = code[i];
    cells.push(
      <span
        key={i}
        ref={(el) => {
          boxes.current[i] = el;
        }}
        data-slot="otp-input-slot"
        data-filled={ch ? "" : undefined}
        style={{ "--i": i } as CSSProperties}
        className={cn(
          "relative grid h-[calc(var(--size)*1.1)] w-(--size) flex-none place-items-center overflow-hidden rounded-[calc(var(--size)*0.2)] text-[min(15px,calc(var(--size)*0.375))] leading-6 font-medium tabular-nums forced-colors:border-[CanvasText] motion-reduce:transition-none",
          status === "success"
            ? "border border-border/80 bg-card text-foreground opacity-0 shadow-xs [transform:translateX(calc(((var(--n)_-_1)_/_2_-_var(--i))_*_(var(--size)_+_var(--otpc-gap))))_scale(0.7)] [transition:transform_340ms_var(--ui-ease),opacity_220ms_ease_120ms]"
            : status === "verifying"
              ? "border border-border/60 bg-muted/50 text-muted-foreground shadow-none transition-[box-shadow,border-color,background-color,color,transform,opacity] duration-220"
              : showError
                ? "border border-destructive/30 bg-destructive-soft text-destructive shadow-xs transition-[box-shadow,border-color,background-color,color,transform,opacity] duration-220"
                : "border border-border/80 bg-card text-foreground shadow-xs transition-[box-shadow,border-color,background-color,color,transform,opacity] duration-220",
        )}
      >
        {ch && (
          <span
            key={stamps.current[i]}
            data-slot="otp-input-char"
            className="block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-3 motion-safe:duration-250 motion-safe:fill-mode-both"
            style={{ animationDelay: `${delays.current[i] ?? 0}ms` }}
          >
            {ch}
          </span>
        )}
        {status === "verifying" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(100deg,transparent_20%,color-mix(in_srgb,var(--card)_85%,transparent)_50%,transparent_80%)] motion-safe:animate-skeleton-sweep motion-reduce:hidden dark:bg-[linear-gradient(100deg,transparent_20%,rgb(255_255_255/0.12)_50%,transparent_80%)]"
            style={{ animationDelay: `${i * 70}ms`, animationDuration: "1.3s" }}
          />
        )}
      </span>,
    );
  }

  return (
    <div
      data-slot="otp-input"
      data-status={status}
      data-error={showError || undefined}
      data-align={align}
      data-disabled={disabled || undefined}
      className={cn(
        "@container box-border grid w-full justify-self-stretch font-sans text-[13px] leading-5 font-normal text-foreground antialiased",
        align === "center" && "justify-items-center text-center",
        disabled && "opacity-55",
        className,
      )}
    >
      <div
        data-slot="otp-input-field"
        className={cn("flex min-w-0 py-[3px]", align === "center" && "justify-center")}
      >
        <div
          ref={slots}
          data-slot="otp-input-slots"
          dir="ltr"
          className="relative flex items-center gap-(--otpc-gap) [--otpc-box:40px] [--otpc-gap:8px] [--size:min(var(--otpc-box),calc((100cqi_-_6px_-_(var(--n)_-_1)_*_var(--otpc-gap)_-_var(--sep-w))_/_var(--n)))] @max-[340px]:[--otpc-gap:6px]"
          style={
            {
              "--n": length,
              "--sep-w": sepAt > 0 && sepAt < length ? "calc(var(--otpc-gap) + 8px)" : "0px",
            } as CSSProperties
          }
        >
          {cells}
          <span
            ref={ring}
            data-slot="otp-input-ring"
            data-show={showRing || undefined}
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-0 left-0 z-[1] grid place-items-center rounded-[calc(var(--size)*0.2)] opacity-0 [box-shadow:0_0_0_1px_var(--ring),0_0_0_3px_color-mix(in_srgb,var(--ring)_25%,transparent)] [transition:transform_260ms_var(--ui-ease),width_260ms_var(--ui-ease),opacity_180ms_ease,box-shadow_220ms_ease] forced-colors:outline-2 forced-colors:outline-[Highlight] motion-reduce:transition-none",
              showRing && "opacity-100",
            )}
          >
            <span
              data-slot="otp-input-caret"
              data-show={showCaret || undefined}
              className={cn(
                "h-[18px] max-h-[42%] w-px rounded-[1px] bg-ring opacity-0 forced-colors:bg-[CanvasText]",
                showCaret && "opacity-100 motion-safe:animate-caret-blink",
              )}
            />
          </span>
          <span
            ref={pill}
            data-slot="otp-input-pill"
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-1/2 left-1/2 z-[1] grid h-[calc(var(--size)*1.1)] -translate-x-1/2 -translate-y-1/2 place-items-center overflow-hidden rounded-[calc(var(--size)*0.2)] border shadow-xs motion-reduce:transition-none",
              status === "success"
                ? "border-success/25 bg-success-soft opacity-100 [transition:width_460ms_var(--ui-ease)_220ms,background-color_300ms_ease_300ms,border-color_300ms_ease_300ms,opacity_160ms_ease_120ms]"
                : "border-border/80 bg-card opacity-0 [transition:width_300ms_var(--ui-ease),background-color_300ms_ease,border-color_300ms_ease,opacity_160ms_ease_140ms]",
            )}
          >
            <span
              ref={pillInner}
              data-slot="otp-input-pill-inner"
              className={cn(
                "inline-flex max-w-[100cqi] items-center gap-1.5 ps-3 pe-3.5 text-[13px] leading-5 font-medium whitespace-nowrap text-foreground motion-reduce:transition-none",
                status === "success"
                  ? "opacity-100 [transition:opacity_240ms_ease_460ms]"
                  : "opacity-0 transition-opacity duration-160",
              )}
            >
              <svg
                viewBox="0 0 24 24"
                className="size-4 flex-none fill-none stroke-success [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2]"
                aria-hidden="true"
              >
                <path
                  d={icons.check}
                  pathLength={1}
                  className={cn(
                    "[stroke-dasharray:1] [stroke-dashoffset:1] transition-[stroke-dashoffset] duration-120 ease-out motion-reduce:transition-none",
                    status === "success" &&
                      "[stroke-dashoffset:0] [transition:stroke-dashoffset_380ms_var(--ui-ease)_560ms]",
                  )}
                />
              </svg>
              <span className="min-w-0 truncate" title={successLabel}>
                {successLabel}
              </span>
            </span>
          </span>
          {/* Keep the native caret hidden when the theme sets its color on inputs. */}
          <input
            ref={input}
            data-slot="otp-input-control"
            className={cn(
              "absolute inset-0 z-[2] m-0 h-full w-full appearance-none border-0 bg-transparent p-0 text-base tracking-[-1em] text-transparent caret-transparent! outline-none [-webkit-text-fill-color:transparent] selection:bg-transparent forced-colors:forced-color-adjust-none [&:-webkit-autofill]:shadow-[0_0_0_100px_transparent_inset] [&:-webkit-autofill]:transition-[background-color] [&:-webkit-autofill]:duration-[9999s]",
              readOnly ? "cursor-default" : "cursor-text",
            )}
            type="text"
            value={code}
            inputMode={numeric ? "numeric" : "text"}
            pattern={numeric ? "[0-9]*" : undefined}
            autoComplete="one-time-code"
            autoCapitalize={numeric ? "off" : "characters"}
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            aria-label={`${label}, ${length} ${numeric ? (length === 1 ? "digit" : "digits") : length === 1 ? "character" : "characters"}`}
            aria-invalid={showError || undefined}
            aria-describedby={showError ? `${id}-msg` : undefined}
            disabled={disabled}
            readOnly={busy}
            onChange={(e) => onInput(e.currentTarget)}
            onPaste={onPaste}
            onKeyDown={onKeyDown}
            onFocus={() => {
              setFocused(true);
              schedule.frame(syncSelection);
            }}
            onBlur={() => setFocused(false)}
            onPointerUp={(e) => pick(e.clientX)}
            onSelect={(e) => {
              const el = e.currentTarget;
              const want = active < code.length ? [active, active + 1] : [active, active];
              if (el.selectionStart !== want[0] || el.selectionEnd !== want[1]) syncSelection();
            }}
          />
        </div>
      </div>

      <div
        data-slot="otp-input-message"
        data-show={showError || undefined}
        className={cn(
          "grid w-full transition-[grid-template-rows] duration-300 [transition-timing-function:var(--ui-ease)] motion-reduce:transition-none",
          showError ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <p
            id={`${id}-msg`}
            className={cn(
              "m-0 pt-2 text-xs leading-4 text-balance text-muted-foreground [overflow-wrap:anywhere] [transition:opacity_200ms_ease,transform_300ms_var(--ui-ease)] motion-reduce:transition-none",
              showError ? "translate-y-0 opacity-100 delay-[60ms]" : "-translate-y-1 opacity-0",
            )}
          >
            <svg
              viewBox="0 0 24 24"
              className="me-1.5 inline-block size-3.5 fill-none stroke-destructive align-[-3px] [stroke-linecap:round] [stroke-width:1.7]"
              aria-hidden="true"
            >
              <path d={icons.alert} />
            </svg>
            <span>{errorMessage}</span>
          </p>
        </div>
      </div>

      {onResend && (
        <div
          data-slot="otp-input-resend"
          data-hidden={status === "success" || undefined}
          className={cn(
            "mt-3 flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-4 text-muted-foreground tabular-nums transition-opacity duration-220 motion-reduce:transition-none",
            align === "center" && "justify-center",
            status === "success" &&
              "invisible opacity-0 [transition:opacity_220ms_ease,visibility_0s_220ms]",
          )}
        >
          <span className="@max-[250px]:hidden">Didn't get a code?</span>{" "}
          {left > 0 ? (
            <span
              key="wait"
              className="inline-block text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:duration-250 motion-safe:fill-mode-both"
            >
              Resend in{"\u00a0"}
              <span className="inline-block min-w-[3.4ch] text-start text-foreground">
                {clock(left)}
              </span>
            </span>
          ) : (
            <button
              key="go"
              type="button"
              data-slot="otp-input-resend-button"
              className="relative inline-block cursor-pointer rounded-[6px] border border-border/80 bg-transparent px-2.5 py-1 text-[13px] leading-5 font-medium text-foreground/75 transition-[background-color,color,border-color] duration-150 hover:enabled:bg-muted/60 hover:enabled:text-foreground active:enabled:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default disabled:border-border/50 disabled:bg-transparent disabled:text-muted-foreground/50 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:duration-250 motion-safe:fill-mode-both motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:px-3 [@media(hover:none)_and_(pointer:coarse)]:py-[7px]"
              onClick={resend}
              disabled={disabled || busy}
            >
              Resend code
            </button>
          )}
        </div>
      )}

      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}
