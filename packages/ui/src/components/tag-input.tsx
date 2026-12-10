"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type TagInputProps = {
  value?: string[];
  defaultValue?: string[];
  onChange?: (tags: string[]) => void;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  placeholder?: string;
  validate?: (tag: string) => true | string;
  normalize?: (tag: string) => string;
  splitOnSpace?: boolean;
  max?: number;
  avatar?: boolean;
  disabled?: boolean;
  name?: string;
  id?: string;
  className?: string;
  "aria-label"?: string;
  ref?: Ref<HTMLInputElement>;
};

export function TagInput({
  value,
  defaultValue = [],
  onChange,
  label,
  hint,
  error,
  optional = false,
  placeholder = "Add…",
  validate,
  normalize = (t) => t.trim(),
  splitOnSpace = false,
  max,
  avatar = false,
  disabled = false,
  name,
  id,
  className,
  "aria-label": ariaLabel,
  ref,
}: TagInputProps) {
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const labelId = `${autoId}-label`;
  const messageId = `${autoId}-message`;
  const liveId = `${autoId}-live`;

  const [own, setOwn] = useState<string[]>(defaultValue);
  const tags = value ?? own;
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState("");
  const [armed, setArmed] = useState(false);
  const [flash, setFlash] = useState<{ tag: string; n: number } | null>(null);
  const [said, setSaid] = useState("");
  const input = useRef<HTMLInputElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);

  const full = max != null && tags.length >= max;
  const shownError =
    error != null && typeof error !== "boolean" && error !== "" ? error : problem || null;
  const invalid = Boolean(error) || Boolean(problem);
  const message =
    shownError ?? (hint != null && typeof hint !== "boolean" && hint !== "" ? hint : null);
  const split = splitOnSpace ? /[\s,;]+/ : /[,;\n]+/;

  useEffect(() => {
    if (!flash) return;
    const el = box.current?.querySelector<HTMLElement>('[data-slot="tag-input-chip"][data-flash]');
    if (!el || reduced() || typeof el.animate !== "function") {
      const t = window.setTimeout(() => setFlash(null), 150);
      return () => clearTimeout(t);
    }
    const anim = el.animate(
      [
        { backgroundColor: "transparent" },
        { backgroundColor: "color-mix(in srgb, var(--ring) 20%, transparent)", offset: 0.2 },
        { backgroundColor: "color-mix(in srgb, var(--ring) 20%, transparent)", offset: 0.6 },
        { backgroundColor: "transparent" },
      ],
      { duration: 700, easing: "ease" },
    );
    const done = () => setFlash(null);
    anim.addEventListener("finish", done);
    anim.addEventListener("cancel", done);
    return () => {
      anim.removeEventListener("finish", done);
      anim.removeEventListener("cancel", done);
      anim.cancel();
    };
  }, [flash]);

  const set = (next: string[]) => {
    if (value === undefined) setOwn(next);
    onChange?.(next);
  };

  const commit = (text: string, rest = "") => {
    const parts = text.split(split).map(normalize).filter(Boolean);
    if (!parts.length) {
      setDraft(rest);
      return;
    }
    const added: string[] = [];
    const left: string[] = [];
    let why = "";
    for (const p of parts) {
      const check = validate ? validate(p) : true;
      if (check !== true) {
        left.push(p);
        why ||= check;
      } else if (tags.includes(p) || added.includes(p)) {
        setFlash({ tag: p, n: Date.now() });
      } else if (max != null && tags.length + added.length >= max) {
        left.push(p);
        why ||= `Up to ${max} at a time.`;
      } else added.push(p);
    }
    if (added.length) {
      set([...tags, ...added]);
      setSaid(added.length === 1 ? `${added[0]} added` : `${added.length} added`);
    }
    setDraft(
      [left.join(splitOnSpace ? " " : ", "), rest].filter(Boolean).join(splitOnSpace ? " " : ", "),
    );
    setProblem(why);
  };

  const remove = (tag: string, focusInput = true) => {
    set(tags.filter((t) => t !== tag));
    setSaid(`${tag} removed`);
    if (focusInput) input.current?.focus();
  };

  const chips = () => [
    ...(box.current?.querySelectorAll<HTMLElement>('[data-slot="tag-input-chip"]') ?? []),
  ];

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
    const sep = e.key === "," || e.key === ";" || (splitOnSpace && e.key === " ");
    if (!full && (e.key === "Enter" || sep) && draft.trim()) {
      e.preventDefault();
      commit(draft);
      return;
    }
    if (sep) {
      e.preventDefault();
      return;
    }
    if (e.key === "Backspace" && !draft && tags.length) {
      e.preventDefault();
      if (armed) {
        remove(tags[tags.length - 1]);
        setArmed(false);
      } else setArmed(true);
      return;
    }
    if (e.key === "ArrowLeft" && e.currentTarget.selectionStart === 0 && tags.length) {
      e.preventDefault();
      chips().at(-1)?.focus();
      return;
    }
    if (e.key === "Escape" && draft) {
      e.preventDefault();
      setDraft("");
      setProblem("");
    }
    setArmed(false);
  };

  const onChipKey = (e: KeyboardEvent<HTMLElement>, i: number) => {
    const list = chips();
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      list[Math.max(0, i - 1)]?.focus();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (i + 1 < list.length) list[i + 1].focus();
      else input.current?.focus();
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      const next = list[i + 1] ?? null;
      remove(tags[i], false);
      window.setTimeout(() => (next && next.isConnected ? next.focus() : input.current?.focus()));
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    if (full) return;
    const text = e.clipboardData.getData("text");
    if (!split.test(text.trim())) return;
    e.preventDefault();
    commit(draft + (draft ? (splitOnSpace ? " " : ",") : "") + text);
  };

  return (
    <div
      data-slot="tag-input"
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      className={cn(
        "flex min-w-0 flex-col gap-1.5 font-sans text-[13px] leading-5 text-foreground antialiased",
        disabled && "opacity-55",
        className,
      )}
    >
      {label != null && (
        <div data-slot="tag-input-head" className="flex min-w-0 items-baseline gap-1.5">
          <label
            className="min-w-0 cursor-default font-medium text-foreground [overflow-wrap:anywhere]"
            id={labelId}
            htmlFor={inputId}
          >
            {label}
          </label>
          {optional && (
            <span className="flex-none text-xs leading-4 text-muted-foreground">Optional</span>
          )}
        </div>
      )}
      <div
        ref={box}
        data-slot="tag-input-box"
        className={cn(
          "box-border flex max-h-[156px] min-h-8 min-w-0 flex-wrap items-center gap-1 overflow-y-auto overscroll-contain rounded-[7px] px-1 py-[3px] transition-[border-color,box-shadow,background-color] duration-140 [scrollbar-width:thin] forced-colors:border-[CanvasText] motion-reduce:transition-none [@media(pointer:coarse)]:min-h-10",
          disabled
            ? "cursor-not-allowed border border-border/60 bg-muted/40 shadow-none"
            : invalid
              ? "cursor-text border border-destructive/60 bg-card shadow-xs focus-within:border-destructive"
              : "cursor-text border border-border/80 bg-card shadow-xs hover:border-input focus-within:border-foreground/35",
        )}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault();
            input.current?.focus();
          }
        }}
      >
        {tags.map((t, i) => {
          const isArmed = armed && i === tags.length - 1;
          return (
            <span
              key={t}
              data-slot="tag-input-chip"
              tabIndex={-1}
              title={t}
              data-armed={isArmed || undefined}
              data-flash={flash?.tag === t ? flash.n : undefined}
              onKeyDown={(e) => onChipKey(e, i)}
              className={cn(
                "box-border inline-flex h-6 max-w-full items-center gap-[5px] rounded-[5px] border border-border/70 text-[12.5px] text-foreground outline-none transition-colors duration-140 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-85 motion-safe:blur-in-2 motion-safe:duration-200 motion-safe:fill-mode-both motion-reduce:transition-none [@media(pointer:coarse)]:h-[30px] [@media(pointer:coarse)]:text-sm",
                avatar ? "ps-[3px] pe-[3px]" : "ps-2 pe-[3px]",
                isArmed
                  ? "border-foreground/20 bg-foreground/10 dark:bg-foreground/14"
                  : "bg-foreground/[0.045] dark:bg-foreground/[0.07]",
              )}
            >
              {avatar && (
                <span
                  data-slot="tag-input-avatar"
                  className="grid size-[18px] flex-none place-items-center rounded-full bg-foreground/[0.08] text-[10px] leading-none font-medium text-muted-foreground dark:bg-foreground/[0.12]"
                  aria-hidden="true"
                >
                  {(Array.from(t)[0] ?? "").toUpperCase()}
                </span>
              )}
              <span data-slot="tag-input-text" className="min-w-0 truncate">
                {t}
              </span>
              {!disabled && (
                <button
                  type="button"
                  data-slot="tag-input-remove"
                  className="relative m-0 grid size-[18px] flex-none cursor-pointer place-items-center rounded-[4px] border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-140 before:absolute before:-inset-1 before:content-[''] hover:bg-foreground/10 hover:text-foreground dark:hover:bg-foreground/14 motion-reduce:transition-none [@media(pointer:coarse)]:size-6"
                  tabIndex={full ? 0 : -1}
                  aria-label={`Remove ${t}`}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => remove(t)}
                >
                  <svg
                    viewBox="0 0 12 12"
                    width="10"
                    height="10"
                    className="block fill-none stroke-current [stroke-linecap:round] [stroke-width:1.5]"
                    aria-hidden="true"
                  >
                    <path d="M3 3l6 6M9 3l-6 6" />
                  </svg>
                </button>
              )}
            </span>
          );
        })}
        <input
          ref={(el) => {
            input.current = el;
            if (typeof ref === "function") ref(el);
            else if (ref) ref.current = el;
          }}
          id={inputId}
          data-slot="tag-input-input"
          className="m-0 h-6 min-w-20 flex-[1_0_80px] border-0 bg-transparent px-1.5 font-sans text-[13px] text-foreground outline-none placeholder:text-muted-foreground/60 placeholder:opacity-100 disabled:cursor-not-allowed [@media(pointer:coarse)]:h-[30px] [@media(pointer:coarse)]:text-base"
          value={draft}
          placeholder={full ? "" : tags.length ? "Add more…" : placeholder}
          disabled={disabled}
          readOnly={full}
          dir="auto"
          autoComplete="off"
          spellCheck={false}
          aria-label={ariaLabel}
          aria-invalid={invalid || undefined}
          aria-describedby={[message ? messageId : null, liveId].filter(Boolean).join(" ")}
          onChange={(e) => {
            const v = e.target.value;
            setArmed(false);
            if (problem) setProblem("");
            const parts = v.split(split);
            if (parts.length > 1) commit(parts.slice(0, -1).join(","), parts[parts.length - 1]);
            else setDraft(v);
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onBlur={() => {
            setArmed(false);
            if (!full && draft.trim()) commit(draft);
          }}
        />
      </div>
      {name && tags.map((t) => <input key={t} type="hidden" name={name} value={t} />)}
      {(message || max != null) && (
        <div data-slot="tag-input-foot" className="flex min-w-0 items-start gap-3">
          {message && (
            <p
              id={messageId}
              data-slot="tag-input-message"
              key={shownError ? "error" : "hint"}
              aria-live={shownError ? "polite" : undefined}
              className={cn(
                "m-0 min-w-0 flex-1 text-xs leading-4 [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:blur-in-2 motion-safe:duration-250 motion-safe:fill-mode-both",
                invalid ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {message}
            </p>
          )}
          {max != null && (
            <span
              data-slot="tag-input-count"
              data-full={full || undefined}
              className="ms-auto flex-none text-xs leading-4 tabular-nums text-muted-foreground"
            >
              {tags.length}/{max}
            </span>
          )}
        </div>
      )}
      <span className="sr-only" id={liveId} role="status">
        {said}
      </span>
    </div>
  );
}
