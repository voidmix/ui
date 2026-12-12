"use client";
import { useSchedule } from "../internal/use-schedule";

import { cva } from "class-variance-authority";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { getEventTarget } from "../lib/dom";
import { cn } from "../lib/utils";

export type IntegrationValues = {
  enabled: boolean;
  siteUrl: string;
  timeZone: string;
  apiKey: string | null;
};

export type IntegrationSettingsProps = {
  name: string;
  logo: ReactNode;

  count?: number;

  meta?: string;
  defaultValues?: Partial<IntegrationValues>;

  siteHint?: string;
  timeZones?: string[];

  onGenerateKey?: () => string | Promise<string>;

  onSave?: (values: IntegrationValues) => void | Promise<void>;
  onToggle?: (enabled: boolean) => void;
  className?: string;
};

const defaultZones = [
  "(GMT −08:00) Los Angeles",
  "(GMT −05:00) New York",
  "(GMT −03:00) São Paulo",
  "(GMT +00:00) London",
  "(GMT +01:00) Berlin",
  "(GMT +01:00) Amsterdam",
  "(GMT +01:00) Warsaw",
  "(GMT +02:00) Athens",
  "(GMT +04:00) Dubai",
  "(GMT +05:30) Mumbai",
  "(GMT +08:00) Singapore",
  "(GMT +09:00) Tokyo",
  "(GMT +10:00) Sydney",
];

const DOMAIN = /^(?!-)[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)*\.\p{L}{2,}$/iu;

const initial = (name: string) => name.match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? "";
const clean = (v: string) =>
  v
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");

const actionButtonVariants = cva(
  "h-7 cursor-pointer appearance-none rounded-sm px-2.5 text-[13px] font-medium transition-[background-color,border-color,box-shadow,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9 forced-colors:border forced-colors:border-[ButtonText]",
  {
    variants: {
      variant: {
        secondary:
          "border border-border/80 bg-card text-foreground shadow-xs hover:border-border hover:bg-muted/40",
        primary:
          "min-w-14 border border-transparent bg-primary text-primary-foreground shadow-none hover:enabled:bg-primary/90 disabled:cursor-default disabled:opacity-40",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  },
);

const sectionClass =
  "border-t border-border/70 px-4 pt-3.5 pb-4 @max-[400px]:px-3 @max-[400px]:pt-3 @max-[400px]:pb-3.5";

const labelClass = "mb-1.5 block text-[13px] leading-5 font-medium text-foreground";

export function IntegrationSettings({
  name,
  logo,
  count,
  meta,
  defaultValues,
  siteHint = "Your store's primary domain, without https://",
  timeZones = defaultZones,
  onGenerateKey,
  onSave,
  onToggle,
  className,
}: IntegrationSettingsProps) {
  const schedule = useSchedule();

  const start: IntegrationValues = {
    enabled: true,
    siteUrl: "",
    timeZone: timeZones[0],
    apiKey: null,
    ...defaultValues,
  };
  const [saved, setSaved] = useState(start);
  const [values, setValues] = useState(start);
  const [keyState, setKeyState] = useState<"idle" | "busy">("idle");
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const urlId = useId();
  const hintId = useId();

  const url = clean(values.siteUrl);
  const urlValid = url === "" || DOMAIN.test(url);
  const dirty =
    values.siteUrl !== saved.siteUrl ||
    values.timeZone !== saved.timeZone ||
    values.apiKey !== saved.apiKey;

  const set = (patch: Partial<IntegrationValues>) => setValues((v) => ({ ...v, ...patch }));

  const generate = async () => {
    if (keyState === "busy") return;
    setFailed(false);
    setKeyState("busy");
    try {
      const key = await (onGenerateKey
        ? onGenerateKey()
        : new Promise<string>((r) =>
            schedule.delay(
              () =>
                r(
                  `sk_demo_${Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("")}`,
                ),
              700,
            ),
          ));
      set({ apiKey: key });
      setRevealed(true);
    } catch {
      setFailed(true);
    } finally {
      setKeyState("idle");
    }
  };

  const copy = async () => {
    if (!values.apiKey) return;
    try {
      await navigator.clipboard.writeText(values.apiKey);
      setCopied(true);
      schedule.delay(() => setCopied(false), 1400);
    } catch {
      // Clipboard access can be denied in restricted contexts.
    }
  };

  const save = async () => {
    if (!urlValid || saving) return;
    setFailed(false);
    setSaving(true);
    const next = { ...values, siteUrl: url };
    try {
      await onSave?.(next);
      setValues((current) => (current === values ? next : current));
      setSaved(next);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const masked = !values.apiKey
    ? ""
    : values.apiKey.length < 16
      ? "•".repeat(14)
      : `${values.apiKey.slice(0, 8)}${"•".repeat(14)}${values.apiKey.slice(-4)}`;

  return (
    <section
      data-slot="integration-settings"
      className={cn(
        "@container box-border w-full max-w-[560px] rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground antialiased shadow-card forced-colors:border-[CanvasText]",
        className,
      )}
      aria-label={`${name} settings`}
      data-off={!values.enabled || undefined}
    >
      {failed && <p role="alert">Action failed. Try again.</p>}
      <header
        data-slot="integration-settings-head"
        className="flex items-center gap-3 p-4 @max-[400px]:gap-2.5 @max-[400px]:py-3.5 @max-[400px]:ps-3 @max-[400px]:pe-3.5"
      >
        <span
          data-slot="integration-settings-logo"
          className="grid size-10 flex-none place-items-center overflow-hidden rounded-md border border-border/70 bg-card shadow-xs [&_img]:block [&_img]:size-[22px] [&_img]:object-contain [&_svg]:block [&_svg]:size-[22px] [&_svg]:flex-none @max-[400px]:size-9 @max-[400px]:[&_img]:size-5 @max-[400px]:[&_svg]:size-5"
          onErrorCapture={() => setLogoFailed(true)}
        >
          {logo == null || logo === false || logoFailed ? (
            <span className="text-[15px] font-semibold text-muted-foreground">{initial(name)}</span>
          ) : (
            logo
          )}
        </span>
        <span className="grid min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-2 text-[15px] leading-6 font-medium text-foreground">
            <span className="min-w-0 truncate" dir="auto" title={name}>
              {name}
            </span>
            {count !== undefined && Number.isFinite(count) && (
              <span className="flex-none rounded-[5px] bg-muted px-[5px] text-[11px] leading-4 font-medium text-muted-foreground tabular-nums">
                {count.toLocaleString("en-US")}
              </span>
            )}
          </span>
          <span
            className="truncate text-xs leading-4 text-muted-foreground"
            dir="auto"
            title={values.enabled ? meta : undefined}
          >
            {values.enabled ? meta : "Paused – no data is synced"}
          </span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={values.enabled}
          aria-label={`${name} sync`}
          data-slot="integration-settings-switch"
          className="group/switch relative h-4 w-7 flex-none cursor-pointer appearance-none rounded-full border-0 bg-input/60 transition-colors duration-[220ms] aria-checked:bg-info after:absolute after:-inset-x-1.5 after:-inset-y-2 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none dark:bg-input/80 forced-colors:border forced-colors:border-[ButtonText] forced-colors:aria-checked:bg-[Highlight]"
          onClick={() => {
            const enabled = !values.enabled;
            set({ enabled });
            setSaved((s) => ({ ...s, enabled }));
            onToggle?.(enabled);
          }}
        >
          <span className="pointer-events-none absolute top-0.5 start-0.5 size-3 rounded-full bg-card shadow-xs transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-aria-checked/switch:translate-x-3 group-aria-checked/switch:bg-info-foreground group-aria-checked/switch:[&:dir(rtl)]:-translate-x-3 motion-reduce:transition-none dark:bg-foreground" />
        </button>
      </header>

      <div
        data-slot="integration-settings-fold"
        className={cn(
          "grid grid-cols-[minmax(0,1fr)] [transition:grid-template-rows_420ms_cubic-bezier(0.22,1,0.36,1),opacity_260ms_ease] motion-reduce:transition-none",
          values.enabled ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
        data-open={values.enabled || undefined}
        inert={!values.enabled}
      >
        <div
          className={cn("min-h-0 min-w-0", values.enabled ? "overflow-visible" : "overflow-hidden")}
        >
          <div data-slot="integration-settings-section" className={sectionClass}>
            <span className={labelClass}>API key</span>
            {values.apiKey ? (
              <div
                data-slot="integration-settings-key"
                className={cn(
                  "flex h-9 items-center gap-0.5 rounded-md ps-2.5 pe-1 transition-colors duration-[240ms] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[320ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-11",
                  revealed
                    ? "border border-transparent bg-success-soft shadow-none"
                    : "border border-border/70 bg-card shadow-xs",
                )}
                data-new={revealed || undefined}
              >
                <code className="min-w-0 flex-1 truncate font-mono text-xs leading-4 text-foreground">
                  {revealed ? values.apiKey : masked}
                </code>
                <button
                  type="button"
                  className={cn(
                    "grid size-7 flex-none cursor-pointer appearance-none place-items-center rounded-sm border-0 bg-transparent text-muted-foreground transition-[background-color,color] duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-9",
                    revealed ? "hover:bg-foreground/10" : "hover:bg-muted/60",
                  )}
                  aria-label={revealed ? "Hide key" : "Show key"}
                  onClick={() => setRevealed((r) => !r)}
                >
                  <Icon
                    d={
                      revealed
                        ? "M2 8s2.2-4.5 6-4.5S14 8 14 8s-2.2 4.5-6 4.5S2 8 2 8ZM2.5 2.5l11 11"
                        : "M2 8s2.2-4.5 6-4.5S14 8 14 8s-2.2 4.5-6 4.5S2 8 2 8ZM8 9.8a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6Z"
                    }
                  />
                </button>
                <button
                  type="button"
                  className={cn(
                    "grid size-7 flex-none cursor-pointer appearance-none place-items-center rounded-sm border-0 bg-transparent text-muted-foreground transition-[background-color,color] duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-9",
                    revealed ? "hover:bg-foreground/10" : "hover:bg-muted/60",
                  )}
                  aria-label="Copy key"
                  onClick={copy}
                >
                  <Icon
                    d={
                      copied
                        ? "m3.5 8.5 3 3 6-7"
                        : "M5.5 5.5V3.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M3.5 5.5h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1Z"
                    }
                  />
                </button>
                <button
                  type="button"
                  className="ms-0.5 grid h-7 min-w-[88px] flex-none cursor-pointer appearance-none place-items-center rounded-sm border border-border/80 bg-card px-2.5 text-[13px] font-medium text-foreground shadow-xs transition-[border-color,box-shadow,background-color] duration-150 hover:enabled:border-border hover:enabled:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-progress motion-reduce:transition-none @max-[400px]:min-w-0 [@media(hover:none)_and_(pointer:coarse)]:h-9 forced-colors:border-[ButtonText]"
                  onClick={generate}
                  disabled={keyState === "busy"}
                >
                  {keyState === "busy" ? (
                    <span
                      className="size-3.5 rounded-full border-[1.5px] border-border border-t-foreground motion-safe:animate-spin motion-safe:[animation-duration:700ms]"
                      aria-hidden="true"
                    />
                  ) : (
                    "Regenerate"
                  )}
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-slot="integration-settings-generate"
                className="group/gen flex h-8 w-full cursor-pointer appearance-none items-center justify-between gap-2 rounded-md border border-border/70 bg-muted/40 ps-2.5 pe-2 text-start text-muted-foreground transition-[background-color,color] duration-150 hover:enabled:bg-muted hover:enabled:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-progress motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-10 forced-colors:border-[ButtonText]"
                onClick={generate}
                disabled={keyState === "busy"}
              >
                {keyState === "busy" ? (
                  <span
                    className="relative inline-block after:pointer-events-none after:absolute after:inset-0 after:bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.85)_50%,transparent_62%)] after:bg-[length:300%_100%] after:bg-[position:100%_0] after:bg-no-repeat after:bg-clip-text after:whitespace-nowrap after:text-transparent after:content-[attr(data-text)] motion-safe:after:animate-[shimmer_1.4s_linear_infinite]"
                    data-text="Generating…"
                  >
                    Generating…
                  </span>
                ) : (
                  <span>Generate a new API key</span>
                )}
                <KeyIcon />
              </button>
            )}
            {values.apiKey && revealed && (
              <p
                className="mt-1.5 mb-0 text-xs leading-4 text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[240ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
                role="status"
              >
                {copied
                  ? "Copied to the clipboard."
                  : "Copy it now – it is shown in full only once."}
              </p>
            )}
          </div>

          <div data-slot="integration-settings-section" className={sectionClass}>
            <label className={labelClass} htmlFor={urlId}>
              Site address
            </label>
            <div
              data-slot="integration-settings-field"
              className={cn(
                "flex h-8 w-full items-center gap-0.5 rounded-md border ps-2.5 pe-2 transition-[border-color,box-shadow,background-color] duration-150 focus-within:outline-2 focus-within:outline-offset-1 motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-10",
                urlValid
                  ? "border-border/80 bg-card shadow-xs hover:border-border focus-within:outline-ring"
                  : "border-destructive/40 bg-destructive-soft shadow-none focus-within:outline-destructive",
              )}
              data-invalid={!urlValid || undefined}
            >
              <span className="flex-none text-muted-foreground">https://</span>
              <input
                id={urlId}
                value={values.siteUrl}
                onChange={(e) => set({ siteUrl: e.target.value.replace(/^https?:\/\//i, "") })}
                placeholder="yourstore.com"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={!urlValid}
                aria-describedby={hintId}
                className="m-0 h-full min-w-0 flex-1 border-0 bg-transparent p-0 font-inherit text-foreground outline-none placeholder:text-muted-foreground/60 focus-visible:outline-none [@media(hover:none)_and_(pointer:coarse)]:text-base"
              />
              {url && urlValid && (
                <span
                  className="grid flex-none text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[240ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
                  aria-hidden="true"
                >
                  <Icon d="m3.5 8.5 3 3 6-7" />
                </span>
              )}
            </div>
            <p
              className={cn(
                "mt-1.5 mb-0 text-xs leading-4 [overflow-wrap:anywhere]",
                urlValid ? "text-muted-foreground" : "text-destructive",
              )}
              dir="auto"
              id={hintId}
              data-error={!urlValid || undefined}
            >
              {urlValid
                ? siteHint
                : "That doesn't look like a domain – try something like yourstore.com"}
            </p>
          </div>

          <div data-slot="integration-settings-section" className={sectionClass}>
            <span className={labelClass} id={`${urlId}-tz`}>
              Time zone
            </span>
            <ZonePicker
              zones={timeZones}
              value={values.timeZone}
              onChange={(timeZone) => set({ timeZone })}
              labelledBy={`${urlId}-tz`}
            />
          </div>

          <div
            data-slot="integration-settings-save"
            className={cn(
              "grid grid-cols-[minmax(0,1fr)] transition-[grid-template-rows] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              dirty ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
            data-open={dirty || undefined}
            inert={!dirty}
          >
            <div
              className={cn(
                "flex min-h-0 items-center justify-between gap-3 overflow-hidden border-t border-border/70 ps-4 pe-3 text-muted-foreground @max-[400px]:ps-3 @max-[400px]:pe-2.5",
                dirty ? "py-2.5" : "py-0",
              )}
            >
              <span className="min-w-0 truncate">Unsaved changes</span>
              <div className="flex flex-none gap-1.5">
                <button
                  type="button"
                  className={actionButtonVariants({ variant: "secondary" })}
                  onClick={() => setValues(saved)}
                >
                  Discard
                </button>
                <button
                  type="button"
                  className={actionButtonVariants({ variant: "primary" })}
                  onClick={save}
                  disabled={!urlValid || saving}
                >
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ZonePicker({
  zones,
  value,
  onChange,
  labelledBy,
}: {
  zones: string[];
  value: string;
  onChange: (v: string) => void;
  labelledBy: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const valueId = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) =>
      !ref.current?.contains(getEventTarget(e) as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const list = useMemo(
    () => zones.filter((z) => z.toLowerCase().includes(query.trim().toLowerCase())),
    [zones, query],
  );

  return (
    <div data-slot="integration-settings-zone" className="relative" ref={ref}>
      <button
        type="button"
        className="flex h-8 w-full cursor-pointer appearance-none items-center justify-between gap-2 rounded-md border border-border/80 bg-card ps-2.5 pe-2 text-start text-foreground shadow-xs transition-[border-color,box-shadow,background-color] duration-150 hover:border-border focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-10 [&_svg]:text-muted-foreground forced-colors:border-[ButtonText]"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${labelledBy} ${valueId}`}
        onClick={() => {
          setOpen((o) => !o);
          setQuery("");
        }}
      >
        <span id={valueId} className="min-w-0 truncate" dir="auto" title={value}>
          {value}
        </span>
        <ClockIcon />
      </button>
      {open && (
        <div
          data-slot="integration-settings-menu"
          className="absolute inset-x-0 top-[calc(100%+6px)] z-10 origin-top rounded-lg border border-border/70 bg-popover p-1 text-popover-foreground shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[200ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] forced-colors:border-[CanvasText]"
        >
          <div className="mb-1 flex h-8 items-center gap-2 border-b border-border/70 px-2 text-muted-foreground [@media(hover:none)_and_(pointer:coarse)]:h-10">
            <Icon d="M7 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM13.5 13.5 10.6 10.6" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city or offset"
              aria-label="Search time zones"
              className="m-0 h-full min-w-0 flex-1 border-0 bg-transparent p-0 font-inherit text-foreground outline-none placeholder:text-muted-foreground/60 focus-visible:outline-none [@media(hover:none)_and_(pointer:coarse)]:text-base"
            />
          </div>
          <div
            className="grid max-h-[200px] gap-px overflow-y-auto overscroll-contain [scrollbar-width:thin]"
            role="listbox"
            aria-labelledby={labelledBy}
          >
            {list.length === 0 && (
              <p className="m-0 px-2 py-2.5 text-center text-muted-foreground">
                No time zone matches.
              </p>
            )}
            {list.map((z, i) => (
              <button
                key={`${i}-${z}`}
                dir="auto"
                type="button"
                role="option"
                aria-selected={z === value}
                className="flex min-h-8 cursor-pointer appearance-none items-center justify-between gap-2 rounded-sm border-0 bg-transparent px-2 text-start text-foreground transition-colors duration-100 ease-out hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:min-h-11"
                onClick={() => {
                  onChange(z);
                  setOpen(false);
                }}
              >
                {z}
                {z === value && (
                  <Icon
                    d="m3.5 8.5 3 3 6-7"
                    className="text-info motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
                  />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const KeyIcon = () => (
  <svg
    className="block flex-none text-muted-foreground transition-colors duration-150 group-hover/gen:text-foreground motion-reduce:transition-none"
    viewBox="0 0 16 16"
    width="16"
    height="16"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M10.5 1.5a4 4 0 0 0-3.86 5.05L1.8 11.4a1 1 0 0 0-.3.7v1.9a.5.5 0 0 0 .5.5h1.9a.5.5 0 0 0 .5-.5V13h1v-1h1v-1l.95-.95A4 4 0 1 0 10.5 1.5Zm1 4a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
  </svg>
);
const ClockIcon = () => <Icon d="M8 14.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM8 4.5V8l2.5 1.5" />;
const Icon = ({ d, size = 16, className }: { d: string; size?: number; className?: string }) => (
  <svg
    className={cn("block flex-none", className)}
    viewBox="0 0 16 16"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
