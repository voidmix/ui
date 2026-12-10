"use client";

import { nonNegativeNumber as num } from "../internal/values";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { cancelMotionFrame, scheduleMotionFrame } from "../lib/motion-frame";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { ControlButton } from "../ui/control-button";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

/*
 * Model Router – how a gateway splits its traffic across models, in a single self-contained file.
 *   · the blended cost per 1K tokens on top, and how it compares to what's live
 *   · Cost, Balanced or Quality: pick a strategy and the split changes – the lines widen and narrow, the numbers roll
 *   · requests run as streaks of light from the gateway into each model's line, as many as its share
 *   · every route below with its share, p95 latency and price – point at one and its line stands out
 *   · a fallback: if one model fails, retry on another; deploy the policy when it's right
 */

export type RouterModel = {
  id: string;
  name: string;
  /** "Anthropic", "OpenAI", "Self-hosted" */
  provider?: string;
  logo?: ReactNode;
  /** Its color – the palette's next one when left out */
  color?: string;
  /** Latency at the 95th percentile, in seconds */
  p95: number;
  /** Price per 1K tokens in dollars */
  cost: number;
};

export type RouterStrategy = {
  id: string;
  label: string;
  /** Each model's share of the traffic, by id – they're scaled to add up to 100% */
  shares: Record<string, number>;
};

export type RouterFallback = {
  enabled: boolean;
  from: string;
  to: string;
};

export type RouterPolicy = {
  strategy: string;
  fallback: RouterFallback;
};

export type ModelRouterProps = {
  models: RouterModel[];
  strategies: RouterStrategy[];
  /** The policy that's live now – the one the picked strategy is compared to */
  live: RouterPolicy;
  /** Its version – "Policy v14" */
  version?: number;
  /** Where it runs – "chat-prod" */
  environment?: string;
  /** Deploy the policy – while the promise runs the button says Deploying… */
  onDeploy?: (policy: RouterPolicy) => void | Promise<void>;
  onChange?: (policy: RouterPolicy) => void;
  title?: string;
  className?: string;
};

/* ---------- Helpers ---------- */

const PALETTE = [
  "var(--destructive)",
  "var(--chart-4)",
  "var(--success)",
  "var(--info)",
  "var(--ui-violet)",
  "var(--ui-pink)",
];

const money = (n: number) => `$${n >= 1 ? n.toFixed(2) : n >= 0.1 ? n.toFixed(3) : n.toFixed(4)}`;

/** A fallback always names two different models that exist – unknown ids fall back to the first ones */
const fix = (p: RouterPolicy, models: RouterModel[]): RouterPolicy => {
  const ids = models.map((m) => m.id);
  const from = ids.includes(p.fallback.from)
    ? p.fallback.from
    : (ids.find((id) => id !== p.fallback.to) ?? ids[0] ?? "");
  const to =
    ids.includes(p.fallback.to) && p.fallback.to !== from
      ? p.fallback.to
      : (ids.find((id) => id !== from) ?? from);
  return {
    ...p,
    fallback: { ...p.fallback, from, to },
  };
};

/** Shares scaled to add up to 1 – a strategy that names no model gets an even split */
const normalize = (models: RouterModel[], shares: Record<string, number> | undefined) => {
  const raw = models.map((m) => num(shares?.[m.id]));
  const sum = raw.reduce((a, b) => a + b, 0);
  return Object.fromEntries(
    models.map((m, i) => [m.id, sum ? raw[i] / sum : 1 / Math.max(1, models.length)]),
  );
};

const blend = (models: RouterModel[], shares: Record<string, number>) =>
  models.reduce((a, m) => a + shares[m.id] * num(m.cost), 0);

const same = (a: RouterPolicy, b: RouterPolicy) =>
  a.strategy === b.strategy &&
  a.fallback.enabled === b.fallback.enabled &&
  a.fallback.from === b.fallback.from &&
  a.fallback.to === b.fallback.to;

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com) */
const Chevron = () => (
  <svg
    className="block flex-none text-muted-foreground"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M6 9l6 6 6-6" />
  </svg>
);

const Check = () => (
  <svg
    className="block flex-none"
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 13l4 4L19 7" />
  </svg>
);

const Arrow = () => (
  <svg
    className="block flex-none [&:dir(rtl)]:-scale-x-100"
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 12h16M14 6l6 6-6 6" />
  </svg>
);

const Spinner = () => (
  <svg
    className="block flex-none motion-safe:animate-[spin_800ms_linear_infinite]"
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2.5" />
    <path
      d="M12 3.5A8.5 8.5 0 0 1 20.5 12"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2.5"
    />
  </svg>
);

/* ---------- The flow ---------- */

const ROW = 30;
const TOP = 26;
const LABELS = 186;
const POOL = 18;
const LAYERS = 12;
const STREAK = 36;
const RATE = 3.6; // streaks per second, all models together

function Flow({
  models,
  shares,
  color,
  hover,
  setHover,
}: {
  models: RouterModel[];
  shares: Record<string, number>;
  color: (m: RouterModel, i: number) => string;
  hover: string | null;
  setHover: (id: string | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const h = TOP + Math.max(1, models.length) * ROW;
  const mid = TOP + ((models.length - 1) * ROW) / 2;
  const x0 = 4;
  // The names get up to 186px on the right; on a narrow card they take less, so the lines keep room to branch
  const xe = Math.max(90, w - Math.min(LABELS, Math.max(118, w * 0.44)));
  const xs = Math.round(x0 + (xe - x0) * 0.26);
  const bend = Math.min(64, (xe - xs) * 0.4);
  const paths = models.map((_, i) => {
    const y = TOP + i * ROW;
    return `M${x0} ${mid}H${xs}C${xs + bend * 0.55} ${mid} ${xs + bend * 0.45} ${y} ${xs + bend} ${y}H${xe}`;
  });

  // Requests as streaks of light: each model gets them as often as its share; they run the whole way, gateway to
  // model. A streak is stacked dashes of growing length around one centre, so it fades in, is full in the middle and
  // fades out again – 0% → 100% → 0%
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const streakRefs = useRef<(SVGGElement | null)[]>([]);
  const live = useRef({ shares, models, hover });
  live.current = { shares, models, hover };

  useEffect(() => {
    if (!w || reduced()) return;
    const streaks: {
      i: number;
      t0: number;
      len: number;
      dur: number;
      g: SVGGElement;
    }[] = [];
    const credit = models.map(() => Math.random());
    let last = performance.now();
    let raf = 0;
    const free = () => streakRefs.current.find((g) => g && !streaks.some((x) => x.g === g)) ?? null;
    const tick = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      const { shares, models, hover } = live.current;
      models.forEach((m, i) => {
        credit[i] = (credit[i] ?? 0) + dt * RATE * (shares[m.id] ?? 0);
        while (credit[i] >= 1) {
          credit[i] -= 1;
          const p = pathRefs.current[i];
          const g = free();
          const len = p?.getTotalLength() ?? 0;
          if (!len || !g || !p) continue;
          const d = p.getAttribute("d") ?? "";
          g.querySelectorAll("path").forEach((el, k) => {
            const l = (STREAK * (k + 1)) / LAYERS;
            el.setAttribute("d", d);
            el.style.strokeDasharray = `${l} ${len + STREAK * 2}`;
          });
          g.style.stroke = color(models[i], i);
          g.style.color = color(models[i], i);
          streaks.push({
            i,
            t0: t + Math.random() * 160,
            len,
            dur: (len + STREAK) * (7 + Math.random() * 2),
            g,
          });
        }
      });
      for (let k = streaks.length - 1; k >= 0; k--) {
        const x = streaks[k];
        if (t - x.t0 > x.dur) {
          x.g.style.opacity = "0";
          streaks.splice(k, 1);
          continue;
        }
        if (t < x.t0) continue;
        // The centre runs from half a streak before the start to half a streak past the end
        const c = ((t - x.t0) / x.dur) * (x.len + STREAK) - STREAK / 2;
        x.g.querySelectorAll("path").forEach((el, n) => {
          const l = (STREAK * (n + 1)) / LAYERS;
          el.style.strokeDashoffset = String(-(c - l / 2));
        });
        x.g.style.opacity = hover && hover !== models[x.i]?.id ? "0.15" : "1";
      }
      raf = scheduleMotionFrame(tick);
    };
    raf = scheduleMotionFrame(tick);
    return () => cancelMotionFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, models.length]);

  return (
    <div
      ref={box}
      data-slot="model-router-flow"
      className="relative mt-3.5 mb-1.5"
      style={{ height: h + 8 }}
      data-hover={hover ? "" : undefined}
    >
      {w ? (
        <svg
          className="absolute inset-0 block overflow-visible"
          width={w}
          height={h + 8}
          viewBox={`0 0 ${w} ${h + 8}`}
          aria-hidden="true"
        >
          {models.map((m, i) => {
            const dimmed = hover !== null && hover !== m.id;
            return (
              <g
                key={m.id}
                className={cn(
                  "transition-opacity duration-200 motion-reduce:transition-none",
                  dimmed && "opacity-30",
                )}
                style={{ "--route-c": color(m, i) } as CSSProperties}
                data-on={hover === m.id ? "" : undefined}
              >
                <path
                  d={paths[i]}
                  className="fill-none stroke-[color-mix(in_srgb,var(--route-c)_11%,transparent)] [stroke-linecap:round] transition-[stroke-width] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none"
                  style={{ strokeWidth: 2 + (shares[m.id] ?? 0) * 16 }}
                />
                <path
                  ref={(el) => {
                    pathRefs.current[i] = el;
                  }}
                  d={paths[i]}
                  className="fill-none stroke-[color-mix(in_srgb,var(--route-c)_38%,transparent)] [stroke-width:1.25]"
                />
                <circle
                  cx={xe}
                  cy={TOP + i * ROW}
                  r={3.5}
                  className="fill-[var(--route-c)] stroke-card [stroke-width:1.5]"
                />
              </g>
            );
          })}
          {Array.from({ length: POOL }, (_, k) => (
            <g
              key={k}
              ref={(el) => {
                streakRefs.current[k] = el;
              }}
              className="[filter:drop-shadow(0_0_2.5px_color-mix(in_srgb,currentColor_70%,transparent))] motion-reduce:hidden"
              style={{ opacity: 0 }}
            >
              {Array.from({ length: LAYERS }, (_, n) => (
                <path
                  key={n}
                  className="fill-none [stroke-width:2.75] [stroke-opacity:0.14] [stroke-linecap:butt]"
                />
              ))}
            </g>
          ))}
          <circle
            cx={x0}
            cy={mid}
            r={3.5}
            className="fill-card stroke-muted-foreground [stroke-width:1.5]"
          />
        </svg>
      ) : null}
      <ul className="absolute top-0 right-0 m-0 list-none p-0" style={{ left: xe + 10 }}>
        {models.map((m, i) => {
          const dimmed = hover !== null && hover !== m.id;
          return (
            <li
              key={m.id}
              className={cn(
                "absolute right-0 left-0 flex h-[22px] items-center gap-2 text-[12px] transition-opacity duration-200 motion-reduce:transition-none",
                dimmed && "opacity-30",
              )}
              style={{ top: TOP + i * ROW - 11 }}
              data-on={hover === m.id ? "" : undefined}
              onPointerEnter={() => setHover(m.id)}
              onPointerLeave={() => setHover(null)}
            >
              <span className="grid size-4 flex-none place-items-center [&_img]:size-3.5 [&_svg]:size-3.5">
                {m.logo ?? (
                  <i className="size-2 rounded-full" style={{ background: color(m, i) }} />
                )}
              </span>
              <span
                className="min-w-0 flex-1 overflow-hidden text-foreground/90 whitespace-nowrap text-ellipsis"
                dir="auto"
                title={m.name}
              >
                {m.name}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- A model picker ---------- */

function Pick({
  label,
  models,
  color,
  value,
  disabled,
  onChange,
}: {
  label: string;
  models: RouterModel[];
  color: (m: RouterModel, i: number) => string;
  value: string;
  disabled?: boolean;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const root = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const id = `model-router-pick-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const i = Math.max(
    0,
    models.findIndex((m) => m.id === value),
  );
  const m = models[i];

  useEffect(() => {
    if (!open) return;
    items.current[at]?.focus();
  }, [open, at]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!root.current?.contains(getEventTarget(e) as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  const close = () => {
    setOpen(false);
    btn.current?.focus();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") return close();
    const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (d) {
      e.preventDefault();
      setAt((a) => (a + d + models.length) % models.length);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setAt(e.key === "Home" ? 0 : models.length - 1);
    } else if (e.key === "Tab") setOpen(false);
  };

  if (!m) return null;

  return (
    <span ref={root} data-slot="model-router-pick" className="relative inline-flex min-w-0">
      <ControlButton
        ref={btn}
        type="button"
        className="inline-flex h-[26px] max-w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-[7px] border-0 bg-card ps-[7px] pe-1.5 text-foreground shadow-xs ring-1 ring-border/70 disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-8 forced-colors:border forced-colors:border-[CanvasText]"
        aria-label={`${label}: ${m.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={disabled}
        onClick={() => {
          setAt(i);
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setAt(i);
            setOpen(true);
          }
        }}
      >
        <span className="grid size-4 flex-none place-items-center [&_img]:size-3.5 [&_svg]:size-3.5">
          {m.logo ?? <i className="size-2 rounded-full" style={{ background: color(m, i) }} />}
        </span>
        <span className="min-w-0 overflow-hidden whitespace-nowrap text-ellipsis @max-[380px]/mrc:hidden">
          {m.name}
        </span>
        <Chevron />
      </ControlButton>
      {open ? (
        <span
          id={id}
          role="menu"
          aria-label={label}
          data-slot="model-router-menu"
          className="absolute bottom-[calc(100%+6px)] left-0 z-5 grid w-max min-w-[220px] origin-bottom-left rounded-lg bg-popover p-1 shadow-float ring-1 ring-border/80 @max-[380px]/mrc:right-0 @max-[380px]/mrc:left-auto @max-[380px]/mrc:origin-bottom-right motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:animation-duration-[160ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
          onKeyDown={onKey}
        >
          <span className="px-2 py-1 text-[11px] text-muted-foreground" aria-hidden="true">
            {label}
          </span>
          {models.map((o, k) => (
            <ControlButton
              key={o.id}
              ref={(el) => {
                items.current[k] = el;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={o.id === value}
              tabIndex={k === at ? 0 : -1}
              className="flex h-[30px] cursor-pointer items-center gap-2 rounded-sm border-0 bg-transparent px-2 text-start text-foreground outline-none hover:bg-muted focus-visible:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:min-h-9"
              onClick={() => {
                onChange(o.id);
                close();
              }}
              onPointerMove={() => setAt(k)}
            >
              <span className="grid size-4 flex-none place-items-center [&_img]:size-3.5 [&_svg]:size-3.5">
                {o.logo ?? (
                  <i className="size-2 rounded-full" style={{ background: color(o, k) }} />
                )}
              </span>
              <span className="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-ellipsis">
                {o.name}
              </span>
              <em className="flex-none text-[12px] not-italic text-muted-foreground">
                {money(num(o.cost))}
              </em>
              <span className="grid w-3.5 flex-none place-items-center text-info">
                {o.id === value ? <Check /> : null}
              </span>
            </ControlButton>
          ))}
        </span>
      ) : null}
    </span>
  );
}

/* A number that rolls to its new value – the old one lifts out as the new one rises in */
function Roll({
  text,
  align = "end",
  className,
}: {
  text: string;
  align?: "start" | "end";
  className?: string;
}) {
  const [items, setItems] = useState([{ t: text, k: 0, out: false }]);
  const n = useRef(0);
  const last = useRef(text);

  useLayoutEffect(() => {
    if (text === last.current) return;
    last.current = text;
    if (reduced()) return setItems([{ t: text, k: ++n.current, out: false }]);
    setItems((list) => [
      ...list.filter((i) => !i.out).map((i) => ({ ...i, out: true })),
      { t: text, k: ++n.current, out: false },
    ]);
  }, [text]);

  useEffect(() => {
    if (!items.some((i) => i.out)) return;
    const t = window.setTimeout(() => setItems((list) => list.filter((i) => !i.out)), 460);
    return () => window.clearTimeout(t);
  }, [items]);

  return (
    <span
      className={cn(
        "inline-grid overflow-hidden align-bottom",
        align === "start" ? "justify-items-start" : "justify-items-end",
        className,
      )}
    >
      {items.map((i) => {
        const entering = i.k > 0 && !i.out;
        return (
          <span
            key={i.k}
            className={cn(
              "col-start-1 row-start-1 whitespace-nowrap",
              entering &&
                "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:blur-in-2 motion-safe:animation-duration-[460ms] motion-safe:ease-[cubic-bezier(0.65,0,0.35,1)] motion-safe:fill-mode-both",
              i.out &&
                "motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-top-2 motion-safe:blur-out-2 motion-safe:animation-duration-[460ms] motion-safe:ease-[cubic-bezier(0.65,0,0.35,1)] motion-safe:fill-mode-both",
            )}
            data-out={i.out ? "" : undefined}
            data-in={entering ? "" : undefined}
            aria-hidden={i.out || undefined}
          >
            {i.t}
          </span>
        );
      })}
    </span>
  );
}

/* ---------- The router ---------- */

export function ModelRouter({
  models,
  strategies,
  live,
  version = 1,
  environment,
  onDeploy,
  onChange,
  title = "Model router",
  className,
}: ModelRouterProps) {
  const color = (m: RouterModel, i: number) => m.color ?? PALETTE[i % PALETTE.length];
  const [deployed, setDeployed] = useState<{
    policy: RouterPolicy;
    version: number;
  }>(() => ({
    policy: fix(live, models),
    version,
  }));
  const [policy, setPolicy] = useState<RouterPolicy>(() => fix(live, models));
  const [deploying, setDeploying] = useState(false);
  const [justDeployed, setJustDeployed] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const deployRef = useRef<HTMLButtonElement>(null);

  const strategy = strategies.find((s) => s.id === policy.strategy) ?? strategies[0];
  const liveStrategy = strategies.find((s) => s.id === deployed.policy.strategy) ?? strategies[0];
  const shares = useMemo(() => normalize(models, strategy?.shares), [models, strategy]);
  const liveShares = useMemo(() => normalize(models, liveStrategy?.shares), [models, liveStrategy]);
  const now = blend(models, shares);
  const was = blend(models, liveShares);
  const change = was ? Math.round(((now - was) / was) * 100) : 0;
  const dirty = !same(policy, deployed.policy);

  const update = (next: RouterPolicy) => {
    setPolicy(next);
    setJustDeployed(false);
    onChange?.(next);
  };

  const deploy = async () => {
    if (!dirty || deploying) return;
    setDeploying(true);
    try {
      await Promise.all([
        onDeploy?.(policy),
        new Promise((r) => window.setTimeout(r, reduced() ? 0 : 900)),
      ]);
      setDeployed((d) => ({
        policy,
        version: d.version + 1,
      }));
      setJustDeployed(true);
    } finally {
      setDeploying(false);
    }
  };

  // The strategy switch: one tab stop, arrows move between them
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const j = (i + d + strategies.length) % strategies.length;
    tabs.current[j]?.focus();
    update({ ...policy, strategy: strategies[j].id });
  };

  const statusState = deploying ? "busy" : dirty ? "dirty" : "live";

  return (
    <section
      data-slot="model-router"
      className={cn(
        "@container/mrc relative box-border grid w-full rounded-panel bg-card px-[18px] pt-4 pb-3.5 text-start font-sans text-[13px] leading-5 text-muted-foreground antialiased tabular-nums shadow-card ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText]",
        className,
      )}
      aria-label={title}
    >
      <div
        data-slot="model-router-head"
        className="mb-3.5 flex min-w-0 items-center justify-between gap-3"
      >
        <b className="min-w-0 overflow-hidden font-medium text-foreground whitespace-nowrap text-ellipsis">
          {title}
        </b>
        {environment ? (
          <span
            className="inline-flex h-6 max-w-[55%] min-w-0 flex-initial items-center gap-1.5 rounded-sm bg-muted/60 px-2 text-[12px] text-foreground whitespace-nowrap ring-1 ring-inset ring-border forced-colors:border forced-colors:border-[CanvasText]"
            title={`Live on ${environment}`}
          >
            <i
              className="size-1.5 flex-none rounded-full bg-success shadow-[0_0_0_3px_color-mix(in_srgb,var(--success)_18%,transparent)]"
              aria-hidden="true"
            />
            <span className="min-w-0 overflow-hidden text-ellipsis">{environment}</span>
          </span>
        ) : null}
      </div>

      <div
        data-slot="model-router-summary"
        className="flex min-w-0 items-start justify-between gap-3 @max-[440px]/mrc:flex-col"
      >
        <div className="grid min-w-0 gap-0.5">
          <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] leading-5 text-muted-foreground">
            Blended cost
            {change === 0 || !dirty ? (
              <span className="text-muted-foreground before:me-2 before:content-['·']">
                {dirty ? "Same as live" : "Live policy"}
              </span>
            ) : (
              <span
                className={cn(
                  "rounded-[5px] px-1.5 leading-5 font-medium whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
                  change > 0
                    ? "bg-destructive-soft text-destructive"
                    : "bg-success-soft text-success",
                )}
                data-up={change > 0 ? "" : undefined}
              >
                <Roll text={`${change > 0 ? "+" : "−"}${Math.abs(change)}%`} /> vs live
              </span>
            )}
          </p>
          <p className="m-0 flex flex-wrap items-baseline gap-1.5">
            <b className="text-[22px] leading-[30px] font-medium tracking-[-0.02em] text-foreground">
              <Roll text={money(now)} align="start" />
            </b>
            <span className="text-[12px] text-muted-foreground">/ 1K tokens</span>
          </p>
        </div>

        <div
          data-slot="model-router-tabs"
          className="flex min-w-0 flex-initial flex-wrap justify-end gap-0.5"
          role="radiogroup"
          aria-label="Strategy"
        >
          {strategies.map((s, i) => {
            const on = s.id === strategy?.id;
            return (
              <ControlButton
                key={s.id}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                className="h-[26px] max-w-[150px] cursor-pointer rounded-sm border-0 bg-transparent px-2.5 text-muted-foreground whitespace-nowrap transition-[color,background-color] duration-150 hover:text-foreground aria-checked:bg-muted aria-checked:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:h-8 [@media(pointer:coarse)]:px-3 motion-reduce:transition-none forced-colors:aria-checked:border forced-colors:aria-checked:border-[CanvasText]"
                onClick={() => update({ ...policy, strategy: s.id })}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                <span className="block overflow-hidden text-ellipsis" title={s.label}>
                  {s.label}
                </span>
              </ControlButton>
            );
          })}
        </div>
      </div>

      {models.length ? (
        <Flow models={models} shares={shares} color={color} hover={hover} setHover={setHover} />
      ) : (
        <p className="mt-5 mb-2 rounded-lg bg-muted/60 px-3 py-[22px] text-center text-muted-foreground ring-1 ring-inset ring-border">
          No models to route to
        </p>
      )}

      {models.length ? (
        <table
          data-slot="model-router-routes"
          className="mt-2 w-full table-auto border-collapse text-[12px]"
          data-hover={hover ? "" : undefined}
        >
          <thead>
            <tr>
              <th
                scope="col"
                className="h-7 w-full max-w-0 p-0 text-start text-[13px] font-medium text-foreground whitespace-nowrap"
              >
                Routes
              </th>
              <th
                scope="col"
                className="h-7 ps-3 text-end text-[11px] font-normal text-muted-foreground whitespace-nowrap"
              >
                Share
              </th>
              <th
                scope="col"
                className="h-7 ps-3 text-end text-[11px] font-normal text-muted-foreground whitespace-nowrap @max-[440px]/mrc:hidden"
              >
                p95
              </th>
              <th
                scope="col"
                className="h-7 ps-3 text-end text-[11px] font-normal text-muted-foreground whitespace-nowrap"
              >
                $ / 1K
              </th>
            </tr>
          </thead>
          <tbody>
            {models.map((m, i) => {
              const share = Math.round(shares[m.id] * 100);
              const dimmed = hover !== null && hover !== m.id;
              return (
                <tr
                  key={m.id}
                  className={cn(
                    "h-8 transition-opacity duration-200 motion-reduce:transition-none",
                    dimmed && "opacity-35",
                  )}
                  style={{ "--route-c": color(m, i) } as CSSProperties}
                  data-on={hover === m.id ? "" : undefined}
                  onPointerEnter={() => setHover(m.id)}
                  onPointerLeave={() => setHover(null)}
                >
                  <th
                    scope="row"
                    className="w-full max-w-0 p-0 text-start font-normal whitespace-nowrap"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="grid size-4 flex-none place-items-center [&_img]:size-3.5 [&_svg]:size-3.5">
                        {m.logo ?? <i className="size-2 rounded-full bg-[var(--route-c)]" />}
                      </span>
                      <span
                        className="min-w-0 overflow-hidden text-[13px] text-foreground/90 text-ellipsis"
                        dir="auto"
                        title={m.provider ? `${m.name} · ${m.provider}` : m.name}
                      >
                        {m.name}
                      </span>
                    </span>
                  </th>
                  <td className="ps-3 text-end font-normal text-foreground/90 whitespace-nowrap">
                    <span className="inline-flex items-center justify-end gap-2">
                      <span
                        className="h-1 w-7 overflow-hidden rounded-[2px] bg-foreground/[0.07] dark:bg-foreground/10"
                        aria-hidden="true"
                      >
                        <i
                          className="block h-full rounded-[inherit] bg-[var(--route-c)] transition-[width] duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none"
                          style={{ width: `${shares[m.id] * 100}%` }}
                        />
                      </span>
                      <Roll text={`${share}%`} className="min-w-[30px]" />
                    </span>
                  </td>
                  <td className="ps-3 text-end font-normal text-foreground/90 whitespace-nowrap @max-[440px]/mrc:hidden">
                    {num(m.p95).toFixed(2)} s
                  </td>
                  <td className="ps-3 text-end font-normal text-foreground/90 whitespace-nowrap">
                    {money(num(m.cost))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : null}

      {models.length > 1 ? (
        <div
          data-slot="model-router-fallback"
          className="mt-2.5 flex min-w-0 items-center gap-2.5 rounded-lg bg-muted/60 px-2.5 py-2 ring-1 ring-inset ring-border forced-colors:border forced-colors:border-[CanvasText]"
          data-off={policy.fallback.enabled ? undefined : ""}
        >
          <ControlButton
            type="button"
            role="switch"
            aria-checked={policy.fallback.enabled}
            aria-label="Fallback"
            className="relative m-0 h-4 w-7 flex-none cursor-pointer rounded-full border-0 bg-foreground/16 p-0 transition-colors duration-200 aria-checked:bg-info focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:bg-foreground/20 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
            onClick={() =>
              update({
                ...policy,
                fallback: { ...policy.fallback, enabled: !policy.fallback.enabled },
              })
            }
          >
            <i
              className={cn(
                "absolute top-0.5 left-0.5 size-3 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.2)] transition-transform duration-[220ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                policy.fallback.enabled && "translate-x-3",
              )}
              aria-hidden="true"
            />
          </ControlButton>
          <b className="flex-none font-medium text-foreground">Fallback</b>
          <span
            className={cn(
              "flex min-w-0 flex-1 items-center justify-end gap-1.5 text-[12px] text-muted-foreground transition-opacity duration-200 motion-reduce:transition-none",
              !policy.fallback.enabled && "opacity-50",
            )}
          >
            <Pick
              label="If this model fails"
              models={models}
              color={color}
              value={policy.fallback.from}
              disabled={!policy.fallback.enabled}
              onChange={(id) =>
                update({
                  ...policy,
                  fallback: {
                    ...policy.fallback,
                    from: id,
                    to: id === policy.fallback.to ? policy.fallback.from : policy.fallback.to,
                  },
                })
              }
            />
            <span className="flex-none text-muted-foreground" aria-hidden="true">
              <Arrow />
            </span>
            <Pick
              label="Retry on"
              models={models}
              color={color}
              value={policy.fallback.to}
              disabled={!policy.fallback.enabled}
              onChange={(id) =>
                update({
                  ...policy,
                  fallback: {
                    ...policy.fallback,
                    to: id,
                    from: id === policy.fallback.from ? policy.fallback.to : policy.fallback.from,
                  },
                })
              }
            />
          </span>
        </div>
      ) : null}

      <div data-slot="model-router-foot" className="mt-3.5 flex min-w-0 items-center gap-2">
        <p
          className="m-0 flex min-w-0 flex-1 items-center gap-2 text-[12px] text-muted-foreground whitespace-nowrap"
          aria-live="polite"
        >
          <i
            data-state={statusState}
            className={cn(
              "size-1.5 flex-none rounded-full transition-colors duration-200 motion-reduce:transition-none",
              statusState === "busy"
                ? "bg-info motion-safe:animate-[pulse-soft_900ms_ease-in-out_infinite]"
                : statusState === "dirty"
                  ? "bg-warning"
                  : "bg-success",
            )}
            aria-hidden="true"
          />
          <span className="min-w-0 overflow-hidden text-ellipsis">
            Policy v{deployed.version}
            {deploying
              ? " · Deploying…"
              : dirty
                ? " · Unsaved changes"
                : environment
                  ? ` · ${justDeployed ? "Deployed to" : "Live on"} ${environment}`
                  : " · Live"}
          </span>
        </p>
        {dirty && !deploying ? (
          <ControlButton
            type="button"
            className="inline-flex h-[30px] flex-none cursor-pointer items-center gap-1.5 rounded-md border-0 bg-transparent px-3 text-muted-foreground whitespace-nowrap transition-[opacity,background-color,color] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:min-h-9 motion-reduce:transition-none"
            onClick={() => {
              update(deployed.policy);
              deployRef.current?.focus();
            }}
          >
            Revert
          </ControlButton>
        ) : null}
        <ControlButton
          ref={deployRef}
          type="button"
          className="inline-flex h-[30px] flex-none cursor-pointer items-center gap-1.5 rounded-md border-0 bg-primary px-3 font-medium text-primary-foreground whitespace-nowrap transition-[opacity,background-color] duration-200 hover:opacity-90 aria-disabled:cursor-default aria-disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:min-h-9 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
          aria-disabled={!dirty || deploying}
          onClick={deploy}
        >
          {deploying ? <Spinner /> : justDeployed && !dirty ? <Check /> : null}
          {deploying ? "Deploying" : justDeployed && !dirty ? "Deployed" : "Deploy policy"}
        </ControlButton>
      </div>
    </section>
  );
}

export default ModelRouter;
