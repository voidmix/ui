"use client";

import { cva } from "class-variance-authority";
import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type PromptTone = "blue" | "violet" | "amber" | "green" | "red" | "gray";

export type PromptVariable = {
  description?: string;

  default?: string;
};

export type PromptTemplate = {
  id: string;
  title: string;

  category?: string;

  tone?: PromptTone;

  body: string;

  variables?: Record<string, PromptVariable>;
};

export type PromptLibraryProps = {
  templates: PromptTemplate[];

  value?: string;

  defaultValue?: string;
  onSelect?: (id: string) => void;

  onUse?: (prompt: string, template: PromptTemplate, values: Record<string, string>) => void;

  onCopy?: (prompt: string) => void;
  title?: string;

  useLabel?: string;
  className?: string;
};

const TONES: PromptTone[] = ["blue", "violet", "amber", "green", "red", "gray"];
const VAR = /\{([A-Za-z0-9_-]+)\}/g;

type Part = { text: string } | { name: string; tail: string };
const parse = (body: string): Part[] => {
  const parts: Part[] = [];
  let last = 0;
  for (const m of body.matchAll(VAR)) {
    if (m.index > last) parts.push({ text: body.slice(last, m.index) });
    const end = m.index + m[0].length;
    const tail = /^[.,;:!?)\]"'’…]+/.exec(body.slice(end))?.[0] ?? "";
    parts.push({ name: m[1], tail });
    last = end + tail.length;
  }
  if (last < body.length) parts.push({ text: body.slice(last) });
  return parts;
};
const namesOf = (body: string) => [...new Set([...body.matchAll(VAR)].map((m) => m[1]))];
const fill = (body: string, values: Record<string, string>) =>
  body.replace(VAR, (whole, name: string) => (values[name]?.trim() ? values[name] : whole));

const num = new Intl.NumberFormat("en");
const estimate = (text: string) => Math.max(1, Math.round(text.length / 4));
const defaults = (t: PromptTemplate) => {
  const v: Record<string, string> = {};
  for (const name of namesOf(t.body)) v[name] = t.variables?.[name]?.default ?? "";
  return v;
};
const ease = (t: number) => 1 - Math.pow(1 - t, 4);

const tagVariants = cva(
  "h-[18px] min-w-0 max-w-[50%] flex-[0_1_auto] truncate rounded-[5px] px-1.5 text-[11px] leading-[18px] font-medium whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      tone: {
        blue: "bg-info-soft text-info",
        violet: "bg-[color-mix(in_srgb,var(--chart-5)_14%,transparent)] text-[var(--chart-5)]",
        amber: "bg-warning-soft text-warning",
        green: "bg-success-soft text-success",
        red: "bg-destructive-soft text-destructive",
        gray: "bg-muted text-muted-foreground",
      },
    },
    defaultVariants: {
      tone: "gray",
    },
  },
);

function useRolling(target: number, duration: number) {
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    if (reduced() || from === target) {
      current.current = target;
      setShown(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      current.current = from + (target - from) * ease(t);
      setShown(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return shown;
}

function Swap({ id, tone, children }: { id: string; tone?: string; children: ReactNode }) {
  type Line = { id: string; tone?: string; node: ReactNode };
  const last = useRef<Line>({ id, tone, node: children });
  const [shownId, setShownId] = useState(id);
  const [out, setOut] = useState<Line | null>(null);
  if (shownId !== id) {
    setShownId(id);
    setOut(last.current);
  }
  last.current = { id, tone, node: children };
  useEffect(() => {
    if (!out) return;
    const timer = window.setTimeout(() => setOut(null), 260);
    return () => window.clearTimeout(timer);
  }, [out]);
  return (
    <span className="grid min-w-0">
      {out && (
        <span
          key={`out-${out.id}`}
          className={cn(
            "[grid-area:1/1] min-w-0 truncate motion-safe:animate-out motion-safe:fade-out-0 motion-safe:blur-out-2 motion-safe:animation-duration-[220ms] motion-safe:ease-out motion-safe:fill-mode-both",
            out.tone === "ok" && "text-success",
          )}
          data-out=""
          data-tone={out.tone}
          aria-hidden="true"
        >
          {out.node}
        </span>
      )}
      <span
        key={id}
        className={cn(
          "[grid-area:1/1] min-w-0 truncate motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-2 motion-safe:animation-duration-[320ms] motion-safe:ease-out motion-safe:fill-mode-both",
          tone === "ok" && "text-success",
        )}
        data-tone={tone}
      >
        {children}
      </span>
    </span>
  );
}

const line = {
  stroke: "currentColor",
  strokeWidth: 1.1,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;
const SearchIcon = () => (
  <svg
    className="block flex-none"
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="7.25" cy="7.25" r="4.25" {...line} />
    <path d="m10.5 10.5 3 3" {...line} />
  </svg>
);
const CopyIcon = () => (
  <svg
    className="block flex-none"
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
  >
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.75" {...line} />
    <path
      d="M10.5 5.5V4.25A1.75 1.75 0 0 0 8.75 2.5h-4.5A1.75 1.75 0 0 0 2.5 4.25v4.5c0 .97.78 1.75 1.75 1.75H5.5"
      {...line}
    />
  </svg>
);
const DoneIcon = () => (
  <svg
    className="block flex-none"
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
  >
    <path d="m3.5 8.25 3 3 6-6.5" {...line} strokeWidth={1.4} />
  </svg>
);
const ArrowIcon = ({ className }: { className?: string }) => (
  <svg
    className={cn("block flex-none [&:dir(rtl)]:-scale-x-100", className)}
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
  >
    <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" {...line} strokeWidth={1.25} />
  </svg>
);

type PanelProps = {
  template: PromptTemplate;
  tone: PromptTone;
  values: Record<string, string>;
  flash: { name: string; n: number } | null;
  idBase: string;
  onChange?: (name: string, value: string) => void;
  onHint?: (name: string | null) => void;
  onEnter?: (name: string) => void;
  out?: boolean;
};

function Panel({
  template,
  tone,
  values,
  flash,
  idBase,
  onChange,
  onHint,
  onEnter,
  out,
}: PanelProps) {
  const parts = parse(template.body);
  const names = namesOf(template.body);
  const filled = names.filter((n) => values[n]?.trim()).length;
  const flashOf = (name: string) =>
    flash && flash.name === name ? (flash.n % 2 ? "a" : "b") : undefined;

  return (
    <div
      data-slot="prompt-library-panel"
      className={cn(
        "[grid-area:1/1] min-w-0 px-4 pt-3 pb-4 @max-[360px]:px-3 @max-[360px]:pb-3.5",
        out
          ? "pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:blur-out-2 motion-safe:animation-duration-[240ms] motion-safe:ease-out motion-safe:fill-mode-both"
          : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-2 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
      )}
      data-out={out ? "" : undefined}
      aria-hidden={out || undefined}
      inert={out}
    >
      <div className="flex min-h-5 flex-wrap items-center gap-2 gap-y-1">
        <span
          className="min-w-0 flex-auto truncate text-start font-medium text-foreground"
          dir="auto"
          title={template.title}
        >
          {template.title}
        </span>
        {template.category && (
          <span
            className={tagVariants({ tone })}
            data-tone={tone}
            dir="auto"
            title={template.category}
          >
            {template.category}
          </span>
        )}
        {names.length > 0 && (
          <span className="ms-auto inline-flex flex-none items-center gap-2 text-xs leading-4 whitespace-nowrap text-muted-foreground tabular-nums">
            {names.length <= 12 && (
              <span className="inline-flex gap-0.5 @max-[360px]:hidden" aria-hidden="true">
                {names.map((n) => (
                  <span
                    key={n}
                    className="size-1.5 rounded-[1.5px] bg-muted transition-colors duration-300 data-[on]:bg-info motion-reduce:transition-none forced-colors:border forced-colors:border-[GrayText] forced-colors:data-[on]:bg-[Highlight]"
                    data-on={values[n]?.trim() ? "" : undefined}
                  />
                ))}
              </span>
            )}
            {filled} of {names.length} filled
          </span>
        )}
      </div>

      <p
        className="mt-2.5 mb-0 text-start text-[13px] leading-7 whitespace-pre-line text-foreground [overflow-wrap:anywhere] [@media(pointer:coarse)]:leading-8"
        dir="auto"
      >
        {parts.map((p, i) =>
          "text" in p ? (
            <Fragment key={i}>{p.text}</Fragment>
          ) : (
            <span key={i} className="whitespace-nowrap">
              <span
                className={cn(
                  "relative my-[3px] inline-grid h-[22px] max-w-full cursor-text rounded-[5px] px-1.5 align-top leading-[22px] text-foreground transition-[background-color,box-shadow,border-color,color] focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[26px] [@media(pointer:coarse)]:leading-[26px] forced-colors:border forced-colors:border-[ButtonText]",
                  values[p.name]?.trim()
                    ? "border border-transparent bg-info-soft hover:bg-info/15"
                    : "border border-border/80 bg-muted/50 hover:bg-muted",
                  flash?.name === p.name ? "bg-info/25 duration-100" : "duration-500",
                )}
                data-filled={values[p.name]?.trim() ? "" : undefined}
                data-flash={flashOf(p.name)}
                onPointerEnter={(e) => e.pointerType === "mouse" && onHint?.(p.name)}
                onPointerLeave={(e) => e.pointerType === "mouse" && onHint?.(null)}
              >
                <span
                  className="[grid-area:1/1] invisible min-w-[2ch] overflow-hidden pe-px text-[13px] leading-[22px] font-medium whitespace-pre [@media(pointer:coarse)]:h-[26px] [@media(pointer:coarse)]:leading-[26px]"
                  aria-hidden="true"
                >
                  {values[p.name] || p.name}
                </span>
                <input
                  data-slot="prompt-library-input"
                  className="[grid-area:1/1] m-0 h-[22px] w-full min-w-[2ch] border-0 bg-transparent p-0 font-inherit text-[13px] leading-[22px] font-medium text-ellipsis whitespace-pre text-inherit caret-ring outline-none placeholder:font-normal placeholder:text-muted-foreground placeholder:opacity-100 focus-visible:outline-none [@media(pointer:coarse)]:h-[26px] [@media(pointer:coarse)]:leading-[26px]"
                  data-var={p.name}
                  size={1}
                  value={values[p.name] ?? ""}
                  placeholder={p.name}
                  aria-label={
                    template.variables?.[p.name]?.description
                      ? `${p.name} – ${template.variables[p.name].description}`
                      : p.name
                  }
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(e) => onChange?.(p.name, e.target.value)}
                  onFocus={() => onHint?.(p.name)}
                  onBlur={() => onHint?.(null)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      onEnter?.(p.name);
                    }
                  }}
                />
              </span>
              {p.tail}
            </span>
          ),
        )}
      </p>

      <div
        className="mt-3 text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground uppercase"
        id={`${idBase}-preview`}
      >
        Preview
      </div>
      <div
        data-slot="prompt-library-preview"
        className="mt-1 max-h-[168px] overflow-y-auto overscroll-contain rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-start text-[13px] leading-5 whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]"
        dir="auto"
        aria-labelledby={`${idBase}-preview`}
        role="region"
      >
        {parts.map((p, i) =>
          "text" in p ? (
            <Fragment key={i}>{p.text}</Fragment>
          ) : (
            <span key={i}>
              {values[p.name]?.trim() ? (
                <span
                  className={cn(
                    "rounded-[4px] font-medium text-foreground [box-decoration-break:clone] [-webkit-box-decoration-break:clone] transition-[background-color,box-shadow] ease-out motion-reduce:transition-none",
                    flash?.name === p.name
                      ? "bg-info/20 shadow-[0_0_0_2px_color-mix(in_srgb,var(--info)_20%,transparent)] duration-100"
                      : "bg-transparent shadow-none duration-700",
                  )}
                  data-flash={flashOf(p.name)}
                >
                  {values[p.name]}
                </span>
              ) : (
                <span className="text-muted-foreground/55">{`{${p.name}}`}</span>
              )}
              {p.tail}
            </span>
          ),
        )}
      </div>
    </div>
  );
}

type OptionProps = {
  id: string;
  title: string;
  category?: string;
  tone: PromptTone;
  on: boolean;
  focusable: boolean;
  pick: (id: string) => void;
  register: (id: string, el: HTMLDivElement | null) => void;
};

const Option = memo(function Option({
  id,
  title,
  category,
  tone,
  on,
  focusable,
  pick,
  register,
}: OptionProps) {
  return (
    <div
      ref={(el) => register(id, el)}
      data-slot="prompt-library-option"
      className="relative flex h-8 cursor-pointer items-center gap-2 rounded-sm ps-2 pe-1.5 text-muted-foreground select-none [-webkit-tap-highlight-color:transparent] transition-colors duration-150 before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:transition-colors before:duration-150 before:content-[''] hover:text-foreground hover:aria-[selected=false]:before:bg-muted/50 aria-selected:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:before:transition-none [@media(pointer:coarse)]:h-10"
      role="option"
      aria-selected={on}
      tabIndex={focusable ? 0 : -1}
      onClick={() => pick(id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          pick(id);
        }
      }}
    >
      <span className="min-w-0 flex-1 truncate text-start" dir="auto" title={title}>
        {title}
      </span>
      {category && (
        <span className={tagVariants({ tone })} data-tone={tone} dir="auto" title={category}>
          {category}
        </span>
      )}
    </div>
  );
});

export function PromptLibrary({
  templates,
  value,
  defaultValue,
  onSelect,
  onUse,
  onCopy,
  title = "Prompts",
  useLabel = "Use prompt",
  className,
}: PromptLibraryProps) {
  const uid = useId();
  const [inner, setInner] = useState(defaultValue ?? templates[0]?.id);
  const selectedId = value ?? inner;
  const selected = templates.find((t) => t.id === selectedId) ?? templates[0];

  const [query, setQuery] = useState("");
  const [all, setAll] = useState<Record<string, Record<string, string>>>({});
  const valuesOf = (t: PromptTemplate) => ({ ...defaults(t), ...all[t.id] });
  const [flash, setFlash] = useState<{ name: string; n: number } | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [useHover, setUseHover] = useState(false);
  const [note, setNote] = useState<{ id: number; kind: "copied" | "used" } | null>(null);
  const [said, setSaid] = useState("");

  const toneOf = (() => {
    const map = new Map<string, PromptTone>();
    for (const t of templates)
      if (t.category && !map.has(t.category)) map.set(t.category, TONES[map.size % TONES.length]);
    return (t: PromptTemplate): PromptTone => t.tone ?? map.get(t.category ?? "") ?? "gray";
  })();

  const q = query.trim().toLowerCase();
  const shown = q
    ? templates.filter((t) =>
        [t.title, t.category ?? "", t.body].some((s) => s.toLowerCase().includes(q)),
      )
    : templates;

  const select = (id: string) => {
    if (id === selectedId) return;
    if (value === undefined) setInner(id);
    onSelect?.(id);
  };

  const [leaving, setLeaving] = useState<{ id: string; key: number } | null>(null);
  const [lastId, setLastId] = useState(selected?.id);
  if (selected && lastId !== selected.id) {
    if (lastId && !reduced()) setLeaving({ id: lastId, key: Date.now() });
    setLastId(selected.id);
    setHint(null);
    setFlash(null);
  }
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(null), 260);
    return () => window.clearTimeout(timer);
  }, [leaving]);
  const leavingTemplate = leaving ? templates.find((t) => t.id === leaving.id) : undefined;

  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), 220);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const listRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef(new Map<string, HTMLDivElement>());

  const selectRef = useRef(select);
  selectRef.current = select;
  const pick = useCallback((id: string) => selectRef.current(id), []);
  const register = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) optionRefs.current.set(id, el);
    else optionRefs.current.delete(id);
  }, []);
  const [glide, setGlide] = useState<{ y: number; h: number; on: boolean; moved: boolean }>({
    y: 0,
    h: 0,
    on: false,
    moved: false,
  });
  const shownKey = shown.map((t) => t.id).join("|");

  const selectedShown = shown.some((s) => s.id === selected?.id);
  useLayoutEffect(() => {
    const measure = () => {
      const el = selected ? optionRefs.current.get(selected.id) : undefined;
      setGlide((g) =>
        el
          ? { y: el.offsetTop, h: el.offsetHeight, on: true, moved: g.on }
          : { ...g, on: false, moved: false },
      );
    };
    measure();
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [selected?.id, shownKey]);

  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!shown.length) return;
    const at = shown.findIndex((t) => t.id === selected?.id);
    let next = -1;
    if (e.key === "ArrowDown") next = at < 0 ? 0 : Math.min(shown.length - 1, at + 1);
    else if (e.key === "ArrowUp") next = at < 0 ? shown.length - 1 : Math.max(0, at - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = shown.length - 1;
    else return;
    e.preventDefault();
    select(shown[next].id);
    optionRefs.current.get(shown[next].id)?.focus();
  };

  const values = selected ? valuesOf(selected) : {};
  const names = selected ? namesOf(selected.body) : [];
  const missing = names.filter((n) => !values[n]?.trim());
  const ready = Boolean(selected) && missing.length === 0;
  const prompt = selected ? fill(selected.body, values) : "";
  const count = useRolling(estimate(prompt), 420);

  const change = (name: string, v: string) => {
    if (!selected) return;
    const id = selected.id;
    setAll((a) => ({ ...a, [id]: { ...valuesOf(selected), ...a[id], [name]: v } }));
    setFlash((f) => ({ name, n: (f?.n ?? 0) + 1 }));
  };

  const [pulse, setPulse] = useState(0);
  const [pulsing, setPulsing] = useState(false);
  const wasReady = useRef(ready);
  const wasId = useRef(selected?.id);
  useEffect(() => {
    if (ready && !wasReady.current && wasId.current === selected?.id) {
      setPulse((p) => p + 1);
      setPulsing(true);
      setSaid("All variables filled");
    }
    wasReady.current = ready;
    wasId.current = selected?.id;
  }, [ready, selected?.id]);

  useEffect(() => {
    if (!pulsing) return;
    const timer = window.setTimeout(() => setPulsing(false), 380);
    return () => window.clearTimeout(timer);
  }, [pulsing]);

  const rootRef = useRef<HTMLDivElement>(null);
  const enter = (name: string) => {
    const inputs = [
      ...(rootRef.current?.querySelectorAll<HTMLInputElement>(
        '[data-slot="prompt-library-panel"]:not([data-out]) [data-slot="prompt-library-input"]',
      ) ?? []),
    ];
    const from = inputs.findIndex((i) => i.dataset.var === name);
    const next = [...inputs.slice(from + 1), ...inputs.slice(0, from)].find((i) => !i.value.trim());
    if (next) next.focus();
    else if (ready) use();
  };

  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(prompt);
    } catch {
      // Clipboard access can be denied in restricted contexts.
    }
    onCopy?.(prompt);
    setNote({ id: Date.now(), kind: "copied" });
    setSaid("Prompt copied");
  };
  const use = () => {
    if (!ready || !selected) return;
    onUse?.(prompt, selected, values);
    setNote({ id: Date.now(), kind: "used" });
    setSaid(`${selected.title} used`);
  };
  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(null), 1800);
    return () => window.clearTimeout(timer);
  }, [note]);
  useEffect(() => {
    if (!said) return;
    const timer = window.setTimeout(() => setSaid(""), 2000);
    return () => window.clearTimeout(timer);
  }, [said]);

  const tokens = Math.round(count);
  let caption: ReactNode = selected ? (
    <>
      ~{num.format(tokens)} {tokens === 1 ? "token" : "tokens"}
    </>
  ) : null;
  let captionKey = "tokens";
  let captionTone: string | undefined;
  const hinted = hint && names.includes(hint) ? hint : null;
  if (note) {
    caption = note.kind === "copied" ? "Copied to clipboard" : "Prompt sent";
    captionKey = `${note.kind}-${note.id}`;
    captionTone = "ok";
  } else if (hinted) {
    const d = selected?.variables?.[hinted]?.description;
    caption = (
      <>
        <b className="font-medium text-foreground">{hinted}</b> ·{" "}
        {d ?? (values[hinted]?.trim() ? "filled" : "fill this in")}
      </>
    );
    captionKey = `hint-${hinted}`;
  } else if (useHover && !ready) {
    caption = `Fill ${missing.length} more to use`;
    captionKey = "missing";
  }

  const scrollable = shown.length > 12;

  return (
    <div
      ref={rootRef}
      data-slot="prompt-library"
      className={cn(
        "@container box-border w-full max-w-[640px] min-w-0 font-sans text-[13px] leading-5 font-normal text-start text-foreground antialiased",
        className,
      )}
      role="group"
      aria-labelledby={`${uid}-title`}
    >
      <div
        data-slot="prompt-library-card"
        className="overflow-hidden rounded-lg border border-border/70 bg-card shadow-card forced-colors:border-[CanvasText]"
      >
        <div className="grid grid-cols-[220px_minmax(0,1fr)] @max-[540px]:grid-cols-[minmax(0,1fr)]">
          <div
            data-slot="prompt-library-side"
            className="min-w-0 border-e border-border/70 px-2 pt-3 pb-2 @max-[540px]:border-e-0 @max-[540px]:border-b"
          >
            <div className="flex h-5 items-center gap-1.5 px-2">
              <span
                id={`${uid}-title`}
                className="truncate font-medium text-foreground"
                title={title}
              >
                {title}
              </span>
              <span className="text-xs leading-4 text-muted-foreground/70 tabular-nums">
                {num.format(templates.length)}
              </span>
            </div>
            <label
              data-slot="prompt-library-search"
              className="mt-2.5 flex h-7 cursor-text items-center gap-1.5 rounded-sm border border-border/80 ps-1.5 pe-2 text-muted-foreground transition-[border-color,box-shadow] duration-150 hover:border-border focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-9"
            >
              <SearchIcon />
              <input
                type="search"
                value={query}
                dir="auto"
                placeholder="Search templates"
                aria-label="Search templates"
                aria-controls={`${uid}-list`}
                className="m-0 h-full min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 font-inherit text-[13px] text-foreground caret-ring outline-none placeholder:text-muted-foreground/60 focus-visible:outline-none [&::-webkit-search-cancel-button]:appearance-none"
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown" && shown.length) {
                    e.preventDefault();
                    const target = shown.find((t) => t.id === selected?.id) ?? shown[0];
                    select(target.id);
                    optionRefs.current.get(target.id)?.focus();
                  } else if (e.key === "Escape" && query) {
                    e.preventDefault();
                    setQuery("");
                  }
                }}
              />
            </label>

            <div
              ref={listRef}
              id={`${uid}-list`}
              data-slot="prompt-library-list"
              className={cn(
                "relative isolate flex flex-col gap-0.5",
                scrollable
                  ? "-mx-[3px] mt-[5px] -mb-[3px] max-h-[400px] overflow-y-auto overscroll-contain p-[3px]"
                  : "mt-2",
              )}
              data-scroll={scrollable ? "" : undefined}
              role="listbox"
              aria-label="Templates"
              onKeyDown={onListKey}
            >
              <span
                data-slot="prompt-library-glide"
                className={cn(
                  "pointer-events-none absolute top-0 -z-1 rounded-sm bg-muted opacity-0 transition-opacity duration-150 data-[on]:opacity-100 data-[moved]:[transition:transform_90ms_ease-out,height_90ms_ease-out,opacity_140ms_ease] motion-reduce:transition-none forced-colors:border forced-colors:border-[Highlight]",
                  scrollable ? "inset-x-[3px]" : "inset-x-0",
                )}
                aria-hidden="true"
                data-on={glide.on ? "" : undefined}
                data-moved={glide.moved ? "" : undefined}
                style={{ transform: `translateY(${glide.y}px)`, height: glide.h }}
              />
              {shown.map((t) => {
                const isOn = t.id === selected?.id;
                const focusable = isOn || (!selectedShown && t === shown[0]);
                return (
                  <Option
                    key={t.id}
                    id={t.id}
                    title={t.title}
                    category={t.category}
                    tone={toneOf(t)}
                    on={isOn}
                    focusable={focusable}
                    pick={pick}
                    register={register}
                  />
                );
              })}
              {shown.length === 0 && (
                <div className="h-8 px-2 leading-8 text-muted-foreground">
                  {templates.length ? "No templates match" : "No templates yet"}
                </div>
              )}
            </div>
          </div>

          <div data-slot="prompt-library-main" className="grid min-w-0">
            {leavingTemplate && (
              <Panel
                key={`out-${leaving!.key}`}
                template={leavingTemplate}
                tone={toneOf(leavingTemplate)}
                values={valuesOf(leavingTemplate)}
                flash={null}
                idBase={`${uid}-out`}
                out
              />
            )}
            {selected && (
              <Panel
                key={selected.id}
                template={selected}
                tone={toneOf(selected)}
                values={values}
                flash={flash}
                idBase={uid}
                onChange={change}
                onHint={setHint}
                onEnter={enter}
              />
            )}
          </div>
        </div>

        <div
          data-slot="prompt-library-footer"
          className="flex h-11 items-center gap-2 border-t border-border/70 ps-4 pe-2 @max-[360px]:ps-3 [@media(pointer:coarse)]:h-[50px]"
        >
          <span className="min-w-0 flex-1 truncate text-xs leading-4 text-muted-foreground tabular-nums">
            <Swap id={captionKey} tone={captionTone}>
              {caption}
            </Swap>
          </span>
          <button
            type="button"
            data-slot="prompt-library-copy"
            className="inline-flex h-7 flex-none cursor-pointer appearance-none items-center gap-1.5 rounded-sm border border-border/80 bg-card ps-2 pe-2.5 text-[13px] font-medium whitespace-nowrap text-foreground shadow-xs [-webkit-tap-highlight-color:transparent] transition-colors duration-150 hover:enabled:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-50 motion-reduce:transition-none @max-[360px]:w-7 @max-[360px]:justify-center @max-[360px]:px-0 [@media(pointer:coarse)]:h-[34px] [@media(pointer:coarse)]:pe-3 forced-colors:border-[ButtonText]"
            onClick={copy}
            aria-label="Copy prompt"
            disabled={!selected}
          >
            <span
              className="grid size-4 place-items-center text-muted-foreground data-[done]:text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:blur-in-2 motion-safe:animation-duration-[300ms] motion-safe:ease-out motion-safe:fill-mode-both"
              key={note?.kind === "copied" ? "done" : "copy"}
              data-done={note?.kind === "copied" ? "" : undefined}
            >
              {note?.kind === "copied" ? <DoneIcon /> : <CopyIcon />}
            </span>
            <span className="@max-[360px]:hidden">Copy</span>
          </button>
          <button
            type="button"
            data-slot="prompt-library-use"
            className={cn(
              "group/use relative inline-flex h-7 max-w-[60%] min-w-0 flex-[0_1_auto] cursor-pointer appearance-none items-center gap-1.5 rounded-sm border-0 bg-primary ps-2.5 pe-2 text-[13px] font-medium whitespace-nowrap text-primary-foreground [-webkit-tap-highlight-color:transparent] transition-[background-color,color,box-shadow] duration-200 hover:aria-[disabled=false]:bg-primary/90 aria-disabled:cursor-default aria-disabled:bg-muted aria-disabled:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(pointer:coarse)]:h-[34px] forced-colors:border forced-colors:border-[ButtonText]",
              pulsing && "ring-4 ring-primary/25 duration-500",
            )}
            aria-disabled={!ready}
            data-pulse={pulse ? (pulse % 2 ? "a" : "b") : undefined}
            onClick={use}
            onPointerEnter={() => setUseHover(true)}
            onPointerLeave={() => setUseHover(false)}
            onFocus={() => setUseHover(true)}
            onBlur={() => setUseHover(false)}
            title={useLabel}
          >
            <span className="min-w-0 truncate">{useLabel}</span>
            <ArrowIcon
              className={cn(
                "transition-transform duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                ready &&
                  "group-hover/use:translate-x-0.5 [&:dir(rtl)]:group-hover/use:-translate-x-0.5",
              )}
            />
          </button>
        </div>
      </div>
      <span className="sr-only" role="status" aria-live="polite">
        {said}
      </span>
    </div>
  );
}
