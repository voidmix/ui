"use client";

import { glide } from "../internal/layout";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type StepErrors = Partial<Record<string, string>>;

export type StepContext<V> = {
  values: V;
  setValues: (patch: Partial<V>) => void;
  errors: StepErrors;
  goTo: (id: string) => void;
  next: () => void;
};

export type Step<V> = {
  id: string;
  title: string;
  heading?: string;
  description?: string;
  render: (ctx: StepContext<V>) => ReactNode;
  validate?: (values: V) => StepErrors | null | undefined;
};

export type StepperFormProps<V extends Record<string, unknown>> = {
  steps: Step<V>[];
  initialValues: V;
  onComplete?: (values: V) => void | Promise<void>;
  initialStep?: number;
  step?: number;
  onStepChange?: (step: number) => void;
  submitLabel?: string;
  submittingLabel?: string;
  success?: (values: V, reset: () => void) => ReactNode;
  className?: string;
};

const hasErrors = (e: StepErrors | null | undefined) => !!e && Object.values(e).some(Boolean);
const text = (v: unknown) => (v == null ? "" : String(v));
const fmt = (x: number) => x.toLocaleString("en-US");

const lower = (t: string) => t.replace(/\p{Lu}\p{Ll}+/gu, (w) => w.toLowerCase());

function shake(el: HTMLElement | null) {
  if (!el || reduced() || !el.animate) return;
  el.animate(
    [
      { transform: "none" },
      { transform: "translateX(-4px)" },
      { transform: "translateX(4px)" },
      { transform: "translateX(-2px)" },
      { transform: "none" },
    ],
    { duration: 340, easing: "ease-out" },
  );
}

const Glyph = ({ d, className }: { d: string; className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    className={cn(
      "block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.65]",
      className,
    )}
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
const icons = {
  check: "M5.5 12.5l4 4L18.5 8",
  close: "M7 7l10 10M17 7 7 17",
  back: "M14.5 6l-6 6 6 6",
};

const DrawCheck = ({ className, delay }: { className?: string; delay?: number }) => (
  <svg
    viewBox="0 0 24 24"
    className={cn(
      "block size-3.5 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2.2]",
      className,
    )}
    aria-hidden="true"
  >
    <path
      d={icons.check}
      pathLength={1}
      className="[stroke-dasharray:1] [stroke-dashoffset:1] motion-safe:animate-[stroke-to-zero_360ms_cubic-bezier(0.22,1,0.36,1)_80ms_forwards] motion-reduce:[stroke-dashoffset:0]"
      style={delay !== undefined ? { animationDelay: `${delay}ms` } : undefined}
    />
  </svg>
);

type PaneState = {
  errors: StepErrors;
  shake: number;
  report: (name: string, message: string | null) => void;
};
const PaneContext = createContext<PaneState>({ errors: {}, shake: 0, report: () => {} });

type FieldState = {
  id: string;
  invalid: boolean;
  describedBy?: string;
  flag: (message: string | null) => void;
};
const FieldContext = createContext<FieldState | null>(null);

export function StepperForm<V extends Record<string, unknown>>({
  steps,
  initialValues,
  onComplete,
  initialStep = 0,
  step,
  onStepChange,
  submitLabel = "Finish",
  submittingLabel = "Creating…",
  success,
  className,
}: StepperFormProps<V>) {
  const n = steps.length;
  const safe = (i: number) =>
    Number.isFinite(i) ? Math.max(0, Math.min(Math.max(n - 1, 0), Math.trunc(i))) : 0;
  const [own, setOwn] = useState(initialStep);
  const index = safe(step ?? own);
  const [values, setValuesState] = useState<V>(initialValues);
  const valuesRef = useRef(values);
  const [reached, setReached] = useState(index);
  const furthest = Math.max(reached, index);
  const [attempted, setAttempted] = useState<Record<number, boolean>>({});
  const [shakes, setShakes] = useState(0);
  const [returnTo, setReturnTo] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [done, setDone] = useState(false);
  const [announce, setAnnounce] = useState("");

  const formRef = useRef<HTMLFormElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const btnInner = useRef<HTMLSpanElement>(null);
  const moved = useRef(false);
  const navigated = useRef(false);
  const local = useRef<StepErrors>({});
  const report = useCallback((name: string, message: string | null) => {
    local.current = { ...local.current, [name]: message ?? undefined };
  }, []);
  const uid = useId();

  const viewIndex = done ? n : index;
  const [view, setView] = useState<{ index: number; from: number | null; dir: 1 | -1 }>({
    index: viewIndex,
    from: null,
    dir: 1,
  });
  if (view.index !== viewIndex)
    setView({ index: viewIndex, from: view.index, dir: viewIndex > view.index ? 1 : -1 });

  useEffect(() => {
    if (view.from === null) return;
    const t = window.setTimeout(() => setView((v) => ({ ...v, from: null })), 420);
    return () => clearTimeout(t);
  }, [view.index, view.from]);

  const setValues = useCallback((patch: Partial<V>) => {
    valuesRef.current = { ...valuesRef.current, ...patch };
    setValuesState(valuesRef.current);
  }, []);

  const go = (to: number) => {
    const next = Math.max(0, Math.min(n - 1, to));
    if (next === index) return;
    moved.current = true;
    navigated.current = true;
    local.current = {};
    if (step === undefined) setOwn(next);
    onStepChange?.(next);
    setReached((r) => Math.max(r, next));
    setSubmitError("");
    setAnnounce(`Step ${fmt(next + 1)} of ${fmt(n)}: ${text(steps[next].title)}`);
  };

  const check = () => {
    const errs = { ...local.current, ...steps[index].validate?.(valuesRef.current) };
    if (!hasErrors(errs)) {
      setAttempted((a) => ({ ...a, [index]: false }));
      return true;
    }
    setAttempted((a) => ({ ...a, [index]: true }));
    setShakes((s) => s + 1);
    setAnnounce(Object.values(errs).find(Boolean) ?? "Check this step");
    return false;
  };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (submitting || done || !check()) return;
    if (index < n - 1) {
      if (returnTo !== null && returnTo > index) {
        setReturnTo(null);
        go(returnTo);
      } else go(index + 1);
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      await onComplete?.(valuesRef.current);
      moved.current = true;
      navigated.current = true;
      setDone(true);
      setAnnounce("All done");
    } catch (err) {
      const message =
        err instanceof Error && err.message ? err.message : "Something went wrong – try again";
      setSubmitError(message);
      setAnnounce(message);
    } finally {
      setSubmitting(false);
    }
  };

  const back = () => {
    setReturnTo(null);
    go(index - 1);
  };

  const goToIndex = (to: number) => {
    if (to < 0 || to >= n || to === index) return;
    if (to > index && !check()) return;
    setReturnTo(to < index ? index : null);
    go(to);
  };
  const goTo = (id: string) => goToIndex(steps.findIndex((s) => s.id === id));

  const reset = () => {
    valuesRef.current = initialValues;
    setValuesState(initialValues);
    setAttempted({});
    setReturnTo(null);
    setReached(safe(initialStep));
    setDone(false);
    setSubmitError("");
    moved.current = true;
    navigated.current = true;
    local.current = {};
    if (step === undefined) setOwn(safe(initialStep));
    onStepChange?.(safe(initialStep));
  };

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const pane = viewport.current?.querySelector<HTMLElement>('[data-pane="current"]');
    const field = pane?.querySelector<HTMLElement>(
      'input:not([type="hidden"]):not(:disabled), textarea, select',
    );
    (field ?? pane?.querySelector<HTMLElement>('[data-slot="stepper-heading"]'))?.focus({
      preventScroll: true,
    });
  }, [viewIndex]);

  useEffect(() => {
    if (!shakes) return;
    viewport.current
      ?.querySelector<HTMLElement>('[data-pane="current"] [aria-invalid="true"]')
      ?.focus({ preventScroll: true });
  }, [shakes]);

  useLayoutEffect(() => {
    const box = viewport.current;
    const pane = box?.querySelector<HTMLElement>('[data-pane="current"]');
    if (!box || !pane) return;
    const first = !box.dataset.ready;
    const set = () => (box.style.height = `${pane.offsetHeight}px`);
    if (first) box.style.transition = "none";
    set();
    if (first) {
      box.dataset.ready = "1";
      void box.offsetWidth;
      box.style.transition = "";
    }
    const ro = new ResizeObserver(set);
    ro.observe(pane);
    return () => ro.disconnect();
  }, [viewIndex]);

  useLayoutEffect(() => {
    const box = btn.current;
    const inner = btnInner.current;
    if (!box || !inner) return;
    const set = () => (box.style.width = `${inner.offsetWidth}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  if (!n) return null;
  const current = steps[index];
  const errors = attempted[index] ? (current.validate?.(values) ?? {}) : {};
  const valid = !hasErrors(current.validate?.(values));
  const last = index === n - 1;
  const label = submitting
    ? submittingLabel
    : last
      ? submitLabel
      : returnTo !== null && returnTo > index
        ? `Back to ${lower(text(steps[returnTo].title))}`
        : "Continue";

  const ctx: StepContext<V> = {
    values,
    setValues,
    errors,
    goTo,
    next: () => formRef.current?.requestSubmit(),
  };

  const renderPane = (i: number) => {
    if (i >= n) {
      return success ? (
        success(values, reset)
      ) : (
        <StepperSuccess
          title="All set"
          description="Everything is saved. You can change it any time."
        />
      );
    }
    const s = steps[i];
    const paneCtx = i === index ? ctx : { ...ctx, errors: {} };
    return (
      <>
        <h2
          data-slot="stepper-heading"
          className="m-0 text-[15px] leading-6 font-medium text-foreground outline-none [overflow-wrap:anywhere]"
          tabIndex={-1}
          id={`${uid}-h${i}`}
          dir="auto"
        >
          {s.heading ?? s.title}
        </h2>
        {s.description && (
          <p
            data-slot="stepper-description"
            className="m-0 text-pretty whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]"
            dir="auto"
          >
            {s.description}
          </p>
        )}
        <div data-slot="stepper-body" className="mt-4 grid gap-4">
          {s.render(paneCtx)}
        </div>
      </>
    );
  };

  const panes =
    view.from !== null && view.from !== view.index ? [view.from, view.index] : [view.index];

  return (
    <div
      data-slot="stepper-form"
      className={cn(
        "@container relative box-border grid w-full max-w-[520px] grid-cols-[minmax(0,1fr)] rounded-lg border border-border/70 bg-card font-sans text-[13px] leading-5 font-normal text-foreground antialiased shadow-xs forced-colors:border-[CanvasText]",
        className,
      )}
      style={{ "--ui-sfc-n": n } as CSSProperties}
    >
      <div data-slot="stepper-head" className="px-5 pt-4 @max-[420px]:px-4 @max-[420px]:pt-3.5">
        <div data-slot="stepper-steps" className="relative">
          <ol
            data-slot="stepper-list"
            className="m-0 grid list-none grid-cols-[repeat(var(--ui-sfc-n),minmax(0,1fr))] gap-2 p-0 @max-[420px]:gap-[min(8px,calc((100cqw-32px)/(var(--ui-sfc-n)*4)))]"
            aria-label="Progress"
          >
            {steps.map((s, i) => {
              const state =
                done || (i < furthest && i !== index)
                  ? "done"
                  : i === index
                    ? "current"
                    : "upcoming";
              const canJump = !done && !submitting && i !== index && i <= furthest;
              const inner = (
                <>
                  <span
                    data-slot="stepper-bar"
                    className={cn(
                      "relative col-span-full h-0.5 overflow-hidden rounded-[1px] bg-border after:absolute after:inset-0 after:origin-left after:rounded-[inherit] after:bg-info after:transition-transform after:duration-[360ms] after:ease-[cubic-bezier(0.22,1,0.36,1)] after:content-[''] motion-reduce:after:transition-none [&:dir(rtl)]:after:origin-right forced-colors:border forced-colors:border-[CanvasText] forced-colors:after:bg-[Highlight]",
                      state === "upcoming" ? "after:scale-x-0" : "after:scale-x-100",
                    )}
                    aria-hidden="true"
                  />
                  <span
                    data-slot="stepper-mark"
                    className={cn(
                      "inline-flex h-4 min-w-3 flex-none items-center justify-start text-[10px] leading-4 font-medium tabular-nums transition-colors duration-200 ease-out motion-reduce:transition-none @max-[420px]:sr-only",
                      state === "upcoming" ? "text-muted-foreground/55" : "text-info",
                    )}
                  >
                    {state === "done" ? (
                      <DrawCheck key="check" className="size-3 [stroke-width:2.4]" />
                    ) : (
                      <span
                        key="num"
                        className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
                      >
                        {i + 1}
                      </span>
                    )}
                  </span>
                  <span
                    data-slot="stepper-step-label"
                    className={cn(
                      "min-w-0 truncate text-[10px] leading-4 font-medium tracking-[0.5px] uppercase transition-colors duration-200 ease-out motion-reduce:transition-none @max-[420px]:sr-only",
                      state === "current"
                        ? "text-foreground"
                        : state === "done"
                          ? cn("text-foreground/75", canJump && "group-hover/step:text-foreground")
                          : "text-muted-foreground",
                    )}
                    dir="auto"
                  >
                    {s.title}
                  </span>
                  <span className="sr-only">
                    {state === "done" ? " (done)" : state === "current" ? " (current)" : ""}
                  </span>
                </>
              );
              const triggerBase =
                "group/step -m-1 grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-1.5 gap-y-1.5 rounded-sm border-0 bg-transparent px-1 pt-1 pb-0.5 text-start transition-colors duration-100 ease-out motion-reduce:transition-none @max-[420px]:gap-y-0 @max-[420px]:pb-1 [@media(hover:none)_and_(pointer:coarse)]:-mx-1 [@media(hover:none)_and_(pointer:coarse)]:-mt-2.5 [@media(hover:none)_and_(pointer:coarse)]:-mb-2 [@media(hover:none)_and_(pointer:coarse)]:pt-2.5 [@media(hover:none)_and_(pointer:coarse)]:pb-2";
              return (
                <li
                  key={`${s.id}#${i}`}
                  data-slot="stepper-step"
                  className="relative grid min-w-0"
                  data-state={state}
                  aria-current={!done && i === index ? "step" : undefined}
                >
                  {canJump ? (
                    <button
                      type="button"
                      data-slot="stepper-step-trigger"
                      className={cn(
                        triggerBase,
                        "cursor-pointer hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                      )}
                      title={text(s.title) || undefined}
                      onClick={() => goToIndex(i)}
                    >
                      {inner}
                    </button>
                  ) : (
                    <span
                      data-slot="stepper-step-trigger"
                      className={cn(triggerBase, "cursor-default")}
                      title={text(s.title) || undefined}
                    >
                      {inner}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        <div
          data-slot="stepper-compact"
          className="hidden @max-[420px]:mb-2 @max-[420px]:flex"
          aria-hidden="true"
        >
          <span
            className="flex min-w-0 text-[10px] leading-4 font-medium tracking-[0.5px] whitespace-nowrap uppercase text-muted-foreground tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[280ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
            key={done ? "done" : index}
          >
            {done ? (
              <>All {fmt(n)} steps done</>
            ) : (
              <>
                Step {fmt(index + 1)} of {fmt(n)}
                <span className="mx-1.5 text-muted-foreground/55">·</span>
                <span className="truncate text-foreground" dir="auto">
                  {current.title}
                </span>
              </>
            )}
          </span>
        </div>
      </div>

      <form
        ref={formRef}
        data-slot="stepper-card"
        className="grid min-w-0"
        noValidate
        onSubmit={submit}
        aria-labelledby={done ? undefined : `${uid}-h${index}`}
      >
        <div
          ref={viewport}
          data-slot="stepper-viewport"
          className="relative overflow-hidden transition-[height] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        >
          {panes.map((i) => {
            const isCurrent = i === view.index;
            const isFirst = !navigated.current;
            return (
              <div
                key={i}
                data-slot="stepper-pane"
                className={cn(
                  "p-5 @max-[420px]:p-4",
                  isCurrent
                    ? !isFirst &&
                        (view.dir === 1
                          ? "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-right-6 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
                          : "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-6 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both")
                    : cn(
                        "pointer-events-none absolute inset-x-0 top-0 motion-reduce:opacity-0",
                        view.dir === 1
                          ? "motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-left-6 motion-safe:animation-duration-[280ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
                          : "motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-right-6 motion-safe:animation-duration-[280ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
                      ),
                )}
                data-pane={isCurrent ? "current" : "leaving"}
                data-dir={view.dir}
                data-first={isFirst || undefined}
                inert={!isCurrent}
                aria-hidden={!isCurrent || undefined}
              >
                <PaneContext.Provider
                  value={{
                    errors: isCurrent && i === index ? errors : {},
                    shake: isCurrent ? shakes : 0,
                    report,
                  }}
                >
                  {renderPane(i)}
                </PaneContext.Provider>
              </div>
            );
          })}
        </div>

        <div
          data-slot="stepper-footer-fold"
          className={cn(
            "sticky bottom-0 z-3 grid rounded-b-lg bg-card [transition:grid-template-rows_340ms_cubic-bezier(0.22,1,0.36,1),opacity_200ms_ease] motion-reduce:transition-none",
            done ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
          )}
          data-hidden={done || undefined}
        >
          <div
            data-slot="stepper-footer"
            className="flex min-h-0 items-center gap-3 overflow-hidden border-t border-border/70 px-3 before:me-[-12px] before:h-12 before:w-0 before:flex-none before:content-[''] [@media(hover:none)_and_(pointer:coarse)]:before:h-14"
            inert={done}
          >
            <button
              type="button"
              data-slot="stepper-back"
              className={cn(
                "m-0 inline-flex h-7 flex-none cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-border/70 bg-card ps-2 pe-2.5 text-[13px] leading-5 font-medium whitespace-nowrap text-foreground shadow-xs [transition:background-color_100ms_ease,opacity_200ms_ease,transform_120ms_ease,visibility_200ms] hover:bg-muted/40 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9 forced-colors:border-[ButtonText]",
                index === 0 && "invisible opacity-0",
              )}
              data-hidden={index === 0 || undefined}
              disabled={index === 0 || submitting}
              onClick={back}
            >
              <Glyph d={icons.back} className="text-muted-foreground [&:dir(rtl)]:-scale-x-100" />
              Back
            </button>
            {submitError && (
              <span
                data-slot="stepper-submit-error"
                className="min-w-0 flex-1 text-xs leading-4 text-destructive [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[240ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
                role="alert"
                dir="auto"
              >
                {submitError}
              </span>
            )}
            <button
              ref={btn}
              type="submit"
              data-slot="stepper-submit"
              className={cn(
                "ms-auto m-0 inline-flex h-7 flex-none cursor-pointer items-center justify-center overflow-hidden rounded-sm border-0 bg-primary p-0 text-[13px] leading-5 font-medium whitespace-nowrap text-primary-foreground [transition:background-color_100ms_ease,opacity_200ms_ease,transform_120ms_ease,width_300ms_cubic-bezier(0.22,1,0.36,1),visibility_200ms] hover:bg-primary/90 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-9 forced-colors:border forced-colors:border-[ButtonText]",
                !valid && !submitting && "opacity-35",
                submitting && "cursor-progress opacity-70",
              )}
              aria-disabled={!valid || submitting || undefined}
              data-busy={submitting || undefined}
            >
              <span
                ref={btnInner}
                className="inline-flex max-w-[calc(100cqw-112px)] flex-none items-center gap-1.5 px-2.5"
              >
                {submitting && (
                  <span
                    className="size-3 rounded-full border-[1.5px] border-current border-r-transparent animate-[spin_700ms_linear_infinite] motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                )}
                <span
                  className="min-w-0 truncate motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[240ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
                  key={label}
                  title={label}
                >
                  {label}
                </span>
              </span>
            </button>
          </div>
        </div>
      </form>

      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

export type StepperFieldProps = {
  name: string;
  label: string;
  hint?: ReactNode;
  optional?: boolean;
  children: ReactNode;
};

export function StepperField({ name, label, hint, optional, children }: StepperFieldProps) {
  const { errors, shake: shakes, report } = useContext(PaneContext);
  const [local, setLocal] = useState<string | null>(null);
  const [localShake, setLocalShake] = useState(0);
  const id = useId();
  const control = useRef<HTMLDivElement>(null);
  const message = errors[name] ?? local ?? "";
  const lastMessage = useRef(message);
  if (message) lastMessage.current = message;
  const invalid = !!message;

  useEffect(() => {
    if (shakes && (errors[name] || local)) shake(control.current);
  }, [shakes]);
  useEffect(() => {
    if (localShake) shake(control.current);
  }, [localShake]);

  const flag = useCallback(
    (m: string | null) => {
      setLocal(m);
      report(name, m);
      if (m) setLocalShake((s) => s + 1);
    },
    [name, report],
  );

  return (
    <div data-slot="stepper-field" className="grid min-w-0" data-invalid={invalid || undefined}>
      <label
        data-slot="stepper-label"
        className="ms-0.5 mb-1.5 flex items-baseline justify-between gap-2 text-xs leading-4 font-medium text-foreground/80"
        htmlFor={id}
        dir="auto"
      >
        <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
        {optional && <span className="flex-none font-normal text-muted-foreground">Optional</span>}
      </label>
      <div ref={control} data-slot="stepper-control" className="min-w-0">
        <FieldContext.Provider
          value={{
            id,
            invalid,
            describedBy: invalid ? `${id}-msg` : hint ? `${id}-hint` : undefined,
            flag,
          }}
        >
          {children}
        </FieldContext.Provider>
      </div>
      <div
        className={cn(
          "grid [transition:grid-template-rows_260ms_cubic-bezier(0.22,1,0.36,1),opacity_200ms_ease] motion-reduce:transition-none",
          invalid ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
        data-open={invalid || undefined}
      >
        <div className="min-h-0 overflow-hidden">
          <p
            data-slot="stepper-error"
            className="m-0 ps-0.5 pt-1.5 text-xs leading-4 text-pretty text-destructive [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[240ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both"
            id={`${id}-msg`}
            key={lastMessage.current}
            dir="auto"
          >
            {lastMessage.current}
          </p>
        </div>
      </div>
      {hint && (
        <div
          className={cn(
            "grid [transition:grid-template-rows_260ms_cubic-bezier(0.22,1,0.36,1),opacity_200ms_ease] motion-reduce:transition-none",
            !invalid ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
          )}
          data-open={!invalid || undefined}
        >
          <div className="min-h-0 overflow-hidden">
            <p
              data-slot="stepper-hint"
              className="m-0 ps-0.5 pt-1.5 text-xs leading-4 text-pretty text-muted-foreground [overflow-wrap:anywhere]"
              id={`${id}-hint`}
              dir="auto"
            >
              {hint}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export type StepperInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "prefix"> & {
  prefix?: string;
};

export function StepperInput({ prefix, className, ...rest }: StepperInputProps) {
  const field = useContext(FieldContext);
  return (
    <div
      data-slot="stepper-input"
      className={cn(
        "flex h-8 min-w-0 cursor-text items-center rounded-md border bg-card shadow-xs transition-[border-color,box-shadow] duration-[120ms] ease-out focus-within:outline-2 focus-within:outline-offset-1 motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-10 forced-colors:border-[CanvasText]",
        field?.invalid
          ? "border-destructive hover:border-destructive focus-within:outline-destructive/40"
          : "border-border/80 hover:border-input focus-within:outline-ring",
        className,
      )}
      data-invalid={field?.invalid || undefined}
    >
      {prefix && (
        <span
          data-slot="stepper-prefix"
          className="max-w-[60%] min-w-0 flex-[0_1_auto] truncate ps-2.5 text-muted-foreground select-none [@media(hover:none)_and_(pointer:coarse)]:text-base"
          aria-hidden="true"
          title={prefix}
        >
          {prefix}
        </span>
      )}
      <input
        id={field?.id}
        aria-invalid={field?.invalid || undefined}
        aria-describedby={field?.describedBy}
        autoComplete="off"
        spellCheck={false}
        className={cn(
          "m-0 h-8 min-w-0 flex-1 border-0 bg-transparent px-2.5 [font:inherit] text-foreground outline-none placeholder:text-muted-foreground/60 [@media(hover:none)_and_(pointer:coarse)]:h-10 [@media(hover:none)_and_(pointer:coarse)]:text-base",
          prefix && "ps-0",
        )}
        {...rest}
      />
    </div>
  );
}

export type StepperTagsProps = {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  validate?: (entry: string, list: string[]) => string | null;
  max?: number;
};

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;

export function StepperTags({
  value,
  onChange,
  placeholder = "name@company.com",
  validate = (entry, list) =>
    !EMAIL.test(entry)
      ? "That doesn't look like an email address"
      : list.includes(entry)
        ? "Already on the list"
        : null,
  max,
}: StepperTagsProps) {
  const field = useContext(FieldContext);
  const [draft, setDraft] = useState("");
  const [leaving, setLeaving] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const box = useRef<HTMLDivElement>(null);
  const count = useRef(value.length);

  useLayoutEffect(() => {
    const el = box.current;
    if (el && value.length > count.current)
      el.scrollTo({ left: el.scrollWidth, behavior: reduced() ? "auto" : "smooth" });
    count.current = value.length;
  }, [value.length]);

  const commit = (text: string) => {
    const parts = text
      .split(/[\s,;]+/)
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    if (!parts.length) return true;
    const next = [...valueRef.current];
    const rest: string[] = [];
    let problem: string | null = null;
    for (const p of parts) {
      const m = max !== undefined && next.length >= max ? `Up to ${max}` : validate(p, next);
      if (m) {
        problem ??= m;
        rest.push(p);
      } else next.push(p);
    }
    if (next.length !== valueRef.current.length) {
      valueRef.current = next;
      onChange(next);
    }
    setDraft(rest.join(", "));
    field?.flag(problem);
    return !problem;
  };

  const remove = (entry: string) => {
    if (leaving.includes(entry)) return;
    setLeaving((l) => [...l, entry]);
    const el = list.current?.querySelector<HTMLElement>(`[data-entry="${CSS.escape(entry)}"]`);
    const finish = () => {
      setLeaving((l) => l.filter((x) => x !== entry));
      onChange(valueRef.current.filter((x) => x !== entry));
    };

    if (el && el.animate && !reduced()) {
      el.animate(
        [
          { width: `${el.offsetWidth}px`, marginRight: "0px", opacity: 1, transform: "none" },
          { width: "0px", marginRight: "-6px", opacity: 0, transform: "scale(0.85)" },
        ],
        { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
      ).onfinish = finish;
    } else finish();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
    if ((e.key === "Enter" && draft.trim()) || e.key === "," || e.key === ";") {
      e.preventDefault();
      commit(draft);
    } else if (e.key === "Backspace" && !draft && value.length) {
      e.preventDefault();
      remove(value[value.length - 1]);
    }
  };

  return (
    <div
      ref={box}
      data-slot="stepper-tags"
      className={cn(
        "no-scrollbar flex h-8 min-w-0 cursor-text items-center gap-1 overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-md border bg-card px-1 shadow-xs transition-[border-color,box-shadow] duration-[120ms] ease-out focus-within:outline-2 focus-within:outline-offset-1 motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-10 forced-colors:border-[CanvasText] [&::-webkit-scrollbar]:hidden",
        field?.invalid
          ? "border-destructive hover:border-destructive focus-within:outline-destructive/40"
          : "border-border/80 hover:border-input focus-within:outline-ring",
      )}
      data-invalid={field?.invalid || undefined}
      onClick={(e) => e.target === e.currentTarget && input.current?.focus()}
    >
      {value.length > 0 && (
        <ul ref={list} className="contents list-none p-0" aria-label="Added">
          {value.map((entry) => {
            const isLeaving = leaving.includes(entry);
            return (
              <li
                key={entry}
                data-slot="stepper-chip"
                className={cn(
                  "inline-flex h-6 max-w-[220px] flex-none items-center gap-0.5 overflow-hidden rounded-sm bg-muted ps-2 pe-[3px] text-xs leading-4 font-medium whitespace-nowrap text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-85 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both [@media(hover:none)_and_(pointer:coarse)]:h-[30px]",
                  isLeaving && "pointer-events-none",
                )}
                data-entry={entry}
                data-leaving={isLeaving || undefined}
              >
                <span className="truncate" title={entry}>
                  {entry}
                </span>
                <button
                  type="button"
                  className={cn(
                    "m-0 grid size-[18px] flex-none cursor-pointer place-items-center rounded-[4px] border-0 bg-transparent p-0 text-muted-foreground transition-colors duration-100 ease-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-[26px]",
                    !isLeaving && "hover:bg-foreground/10 hover:text-foreground",
                  )}
                  aria-label={`Remove ${entry}`}
                  onClick={() => remove(entry)}
                >
                  <Glyph d={icons.close} className="size-3 [stroke-width:1.9]" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <input
        ref={input}
        id={field?.id}
        type="email"
        inputMode="email"
        autoComplete="off"
        spellCheck={false}
        className="m-0 h-6 min-w-0 flex-[1_0_140px] border-0 bg-transparent px-1.5 [font:inherit] text-foreground outline-none placeholder:text-muted-foreground/60 [@media(hover:none)_and_(pointer:coarse)]:h-[30px] [@media(hover:none)_and_(pointer:coarse)]:text-base"
        placeholder={value.length ? "Add another" : placeholder}
        value={draft}
        aria-invalid={field?.invalid || undefined}
        aria-describedby={field?.describedBy}
        onChange={(e) => {
          setDraft(e.target.value);
          field?.flag(null);
        }}
        onKeyDown={onKeyDown}
        onPaste={(e) => {
          const text = e.clipboardData.getData("text");
          if (/[\s,;]/.test(text.trim())) {
            e.preventDefault();
            commit(`${draft} ${text}`);
          }
        }}
        onBlur={() => draft.trim() && commit(draft)}
      />
    </div>
  );
}

export type StepperChoice = {
  value: string;
  title: string;
  aside?: ReactNode;
  description?: ReactNode;
  badge?: string;
};

export type StepperChoicesProps = {
  value: string;
  onChange: (value: string) => void;
  options: StepperChoice[];
  label: string;
};

export function StepperChoices({ value, onChange, options, label }: StepperChoicesProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    glide(listRef.current, ring.current, '[aria-checked="true"]');
  });

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const ro = new ResizeObserver(() => glide(list, ring.current, '[aria-checked="true"]'));
    ro.observe(list);
    return () => ro.disconnect();
  }, []);

  const at = options.findIndex((o) => o.value === value);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!options.length) return;
    const step =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (step) {
      e.preventDefault();
      const to = (at + step + options.length) % options.length;
      onChange(options[to].value);
      listRef.current?.querySelector<HTMLElement>(`[data-index="${to}"]`)?.focus();
    } else if (e.key === "Enter") {
      e.preventDefault();
      (e.currentTarget.closest("form") as HTMLFormElement | null)?.requestSubmit();
    }
  };

  return (
    <div
      ref={listRef}
      data-slot="stepper-choices"
      className="relative grid auto-cols-[minmax(0,1fr)] grid-flow-col gap-2 @max-[420px]:grid-flow-row @max-[420px]:grid-cols-[minmax(0,1fr)]"
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      <span
        ref={ring}
        data-slot="stepper-choices-ring"
        className="pointer-events-none absolute top-0 left-0 z-2 rounded-md opacity-0 shadow-[0_0_0_1px_color-mix(in_srgb,var(--info)_45%,transparent)] [transition:transform_260ms_cubic-bezier(0.22,1,0.36,1),width_260ms_cubic-bezier(0.22,1,0.36,1),height_260ms_cubic-bezier(0.22,1,0.36,1),opacity_160ms_ease] motion-reduce:transition-none forced-colors:border-2 forced-colors:border-[Highlight]"
        aria-hidden="true"
      />
      {options.map((o, i) => {
        const on = i === at;
        return (
          <button
            key={`${o.value}#${i}`}
            type="button"
            role="radio"
            data-slot="stepper-choice"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            data-value={o.value}
            data-index={i}
            className={cn(
              "relative m-0 grid min-w-0 cursor-pointer content-start gap-0.5 rounded-md border border-border/70 px-3 pt-2.5 pb-3 text-start shadow-xs transition-colors duration-100 ease-out focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-ring motion-reduce:transition-none @max-[420px]:grid-cols-[minmax(0,1fr)_auto] @max-[420px]:gap-x-2.5 @max-[420px]:py-2.5 forced-colors:border-[CanvasText]",
              on ? "bg-info-soft/55 forced-colors:border-[Highlight]" : "bg-card hover:bg-muted/30",
            )}
            onClick={() => onChange(o.value)}
          >
            <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 @max-[420px]:col-start-1">
              <span
                className="min-w-[min(100%,72px)] truncate font-medium text-foreground"
                dir="auto"
                title={text(o.title)}
              >
                {o.title}
              </span>
              {o.badge && (
                <span
                  className="max-w-[50%] min-w-0 flex-[0_1_auto] truncate rounded-[5px] bg-info-soft px-[5px] text-[11px] leading-4 font-medium text-info"
                  title={o.badge}
                >
                  {o.badge}
                </span>
              )}
              <span
                className={cn(
                  "relative ms-auto size-3.5 flex-none rounded-full transition-shadow duration-200 ease-out after:absolute after:inset-[3.5px] after:rounded-full after:bg-info after:transition-transform after:duration-[280ms] after:ease-[cubic-bezier(0.34,1.56,0.64,1)] after:content-[''] motion-reduce:transition-none motion-reduce:after:transition-none @max-[420px]:-order-1 @max-[420px]:ms-0 @max-[420px]:me-0.5 forced-colors:border forced-colors:border-[ButtonText] forced-colors:after:bg-[Highlight]",
                  on
                    ? "shadow-[inset_0_0_0_1px_var(--info)] after:scale-100"
                    : "shadow-[inset_0_0_0_1px_var(--input)] after:scale-0",
                )}
                aria-hidden="true"
              />
            </span>
            {o.aside && (
              <span className="text-foreground tabular-nums @max-[420px]:col-start-2 @max-[420px]:row-start-1 @max-[420px]:self-center">
                {o.aside}
              </span>
            )}
            {o.description && (
              <span
                className="mt-0.5 text-xs leading-4 text-pretty text-muted-foreground [overflow-wrap:anywhere] @max-[420px]:col-span-full @max-[420px]:mt-0"
                dir="auto"
              >
                {o.description}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export type StepperReviewRow = {
  label: string;
  value: ReactNode;
  step?: string;
};

export function StepperReview({
  rows,
  onEdit,
}: {
  rows: StepperReviewRow[];
  onEdit?: (step: string) => void;
}) {
  return (
    <dl
      data-slot="stepper-review"
      className="m-0 grid rounded-md border border-border/70 bg-card shadow-xs forced-colors:border-[CanvasText]"
    >
      {rows.map((r, i) => (
        <div
          key={`${text(r.label)}#${i}`}
          data-slot="stepper-review-row"
          className={cn(
            "grid grid-cols-[96px_minmax(0,1fr)_auto] items-baseline gap-3 py-2.5 ps-3 pe-2 @max-[420px]:grid-cols-[minmax(0,1fr)_auto] @max-[420px]:gap-y-0",
            i > 0 && "border-t border-border/70",
          )}
        >
          <dt
            className="min-w-0 text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere] @max-[420px]:col-start-1"
            dir="auto"
          >
            {r.label}
          </dt>
          <dd
            className="m-0 min-w-0 text-foreground [overflow-wrap:anywhere] @max-[420px]:col-start-1 @max-[420px]:row-start-2"
            dir="auto"
          >
            {r.value}
          </dd>
          {r.step && onEdit && (
            <button
              type="button"
              data-slot="stepper-review-edit"
              className="-my-0.5 m-0 h-6 cursor-pointer rounded-sm border-0 bg-transparent px-2 text-xs leading-4 font-medium text-muted-foreground transition-colors duration-100 ease-out hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none @max-[420px]:col-start-2 @max-[420px]:row-span-2 @max-[420px]:row-start-1 @max-[420px]:my-0 @max-[420px]:self-center [@media(hover:none)_and_(pointer:coarse)]:h-[34px] [@media(hover:none)_and_(pointer:coarse)]:px-3"
              aria-label={`Edit ${lower(text(r.label))}`}
              onClick={() => onEdit(r.step!)}
            >
              Edit
            </button>
          )}
        </div>
      ))}
    </dl>
  );
}

export function StepperSuccess({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div data-slot="stepper-success" className="grid justify-items-center pt-4 pb-2 text-center">
      <span
        data-slot="stepper-success-check"
        className="mb-3 grid size-9 place-items-center rounded-full bg-success-soft text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:animation-duration-[520ms] motion-safe:ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-safe:delay-[120ms] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
      >
        <DrawCheck className="size-[18px] [stroke-width:2]" delay={320} />
      </span>
      <h2
        data-slot="stepper-heading"
        className="m-0 text-[15px] leading-6 font-medium text-foreground outline-none [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[340ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:delay-[220ms] motion-safe:fill-mode-both"
        tabIndex={-1}
      >
        {title}
      </h2>
      {description && (
        <p
          data-slot="stepper-description"
          className="m-0 max-w-[40ch] text-balance whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[340ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:delay-[290ms] motion-safe:fill-mode-both"
        >
          {description}
        </p>
      )}
      {children && (
        <div
          data-slot="stepper-success-actions"
          className="mt-4 flex flex-wrap justify-center gap-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:blur-in-2 motion-safe:animation-duration-[340ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:delay-[360ms] motion-safe:fill-mode-both"
        >
          {children}
        </div>
      )}
    </div>
  );
}
