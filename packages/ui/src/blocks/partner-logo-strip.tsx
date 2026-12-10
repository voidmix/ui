"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "../lib/utils";

export type MarqueeLogo = {
  name: string;

  svg?: ReactNode;

  src?: string;

  color?: string;

  scale?: number;

  href?: string;
};

export type PartnerLogoStripProps = {
  logos: MarqueeLogo[];

  speed?: number;

  direction?: "left" | "right";

  rows?: 1 | 2;

  gap?: number;

  pauseOnHover?: boolean;

  grayscale?: boolean;

  labels?: "none" | "below" | "beside";

  label?: string;
  className?: string;
};

type Row = {
  logos: MarqueeLogo[];

  dir: 1 | -1;
};

type RowState = {
  x: number;
  v: number;

  w: number;
  drag: null | { id: number; lastX: number; lastT: number; moved: number; captured: boolean };

  seek: number;
};

function initial(name: string) {
  const text = name.trim();
  if (!text) return "?";
  const first =
    typeof Intl !== "undefined" && "Segmenter" in Intl
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
          .segment(text)
          [Symbol.iterator]()
          .next().value?.segment
      : Array.from(text)[0];
  return (first ?? "?").toLocaleUpperCase();
}

function Mark({
  logo,
  named,
  grayscale,
}: {
  logo: MarqueeLogo;
  named: boolean;
  grayscale: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const mark =
    logo.svg ??
    (logo.src && !failed ? (
      <img src={logo.src} alt="" draggable={false} onError={() => setFailed(true)} />
    ) : null);
  if (!mark && named) return null;
  return (
    <span
      data-slot="logo-marquee-mark"
      className={cn(
        "grid h-[var(--lmc-h)] place-items-center transition-colors duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none [&>img]:pointer-events-none [&>img]:block [&>img]:h-[calc(var(--lmc-h)_*_var(--lmc-scale,1))] [&>img]:w-auto [&>img]:max-w-[calc(var(--lmc-h)_*_5)] [&>svg]:pointer-events-none [&>svg]:block [&>svg]:h-[calc(var(--lmc-h)_*_var(--lmc-scale,1))] [&>svg]:w-auto [&>svg]:max-w-[calc(var(--lmc-h)_*_5)]",
        grayscale
          ? "[@media(hover:hover)]:group-hover/link:text-[var(--lmc-brand,var(--foreground))] [@media(hover:hover)]:group-focus-visible/link:text-[var(--lmc-brand,var(--foreground))] [&>img]:opacity-50 [&>img]:grayscale [&>img]:transition-[filter,opacity] [&>img]:duration-[240ms] [&>img]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:[&>img]:transition-none [@media(hover:hover)]:group-hover/link:[&>img]:opacity-100 [@media(hover:hover)]:group-hover/link:[&>img]:grayscale-0"
          : "text-[var(--lmc-brand,var(--foreground))]",
      )}
      aria-hidden="true"
    >
      {mark ?? (
        <span
          data-slot="logo-marquee-tile"
          className="grid h-[var(--lmc-h)] w-[var(--lmc-h)] place-items-center rounded-sm border border-border/60 bg-card text-[calc(var(--lmc-h)_*_0.5)] leading-none font-medium text-muted-foreground shadow-xs forced-colors:border-[CanvasText]"
        >
          {initial(logo.name)}
        </span>
      )}
    </span>
  );
}

const mod = (n: number, m: number) => (m > 0 ? ((n % m) + m) % m : 0);
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

export function PartnerLogoStrip({
  logos,
  speed = 40,
  direction = "left",
  rows = 1,
  gap = 56,
  pauseOnHover = true,
  grayscale = true,
  labels = "none",
  label = "Logos of companies using the product",
  className,
}: PartnerLogoStripProps) {
  const root = useRef<HTMLDivElement>(null);
  const tracks = useRef<(HTMLDivElement | null)[]>([]);
  const sets = useRef<(HTMLUListElement | null)[]>([]);
  const views = useRef<(HTMLDivElement | null)[]>([]);
  const state = useRef<RowState[]>([]);
  const hover = useRef(false);
  const focus = useRef(false);
  const [copies, setCopies] = useState<number[]>([]);
  const [reduced, setReduced] = useState(false);

  const split: Row[] =
    rows === 2 && logos.length > 1
      ? [
          { logos: logos.filter((_, i) => i % 2 === 0), dir: direction === "left" ? 1 : -1 },
          { logos: logos.filter((_, i) => i % 2 === 1), dir: direction === "left" ? -1 : 1 },
        ]
      : [{ logos, dir: direction === "left" ? 1 : -1 }];

  const live = useRef({ speed, pauseOnHover, split });
  live.current = { speed, pauseOnHover, split };

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (reduced) return;
    const measure = () => {
      const next = split.map((_, i) => {
        const set = sets.current[i];
        const view = views.current[i];
        if (!set || !view) return 2;
        const w = set.getBoundingClientRect().width;
        const s = (state.current[i] ??= { x: i * w * 0.5, v: 0, w, drag: null, seek: 0 });

        if (s.w > 0 && w > 0 && s.w !== w) s.x = (s.x / s.w) * w;
        s.w = w;
        return w > 0 ? Math.ceil(view.clientWidth / w) + 1 : 2;
      });
      setCopies((prev) =>
        prev.length === next.length && prev.every((c, i) => c === next[i]) ? prev : next,
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    for (const el of [...sets.current, ...views.current]) if (el) ro.observe(el);
    return () => ro.disconnect();
  }, [reduced, split.length, logos, gap, labels]);

  useEffect(() => {
    const el = root.current;
    if (reduced || !el) return;
    let raf = 0;
    let last = 0;
    let visible = false;

    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const { speed, pauseOnHover, split } = live.current;
      const stopped = pauseOnHover && (hover.current || focus.current);
      split.forEach((row, i) => {
        const s = state.current[i];
        const track = tracks.current[i];
        if (!s || !track || s.w <= 0) return;
        if (!s.drag) {
          const target = stopped ? 0 : speed * row.dir;

          const fling = Math.abs(s.v - target) > Math.max(120, speed * 2);
          const tau = fling ? 0.55 : stopped ? 0.32 : 0.7;
          s.v += (target - s.v) * (1 - Math.exp(-dt / tau));
          s.x += s.v * dt;
          if (s.seek) {
            const step = s.seek * (1 - Math.exp(-dt / 0.12));
            s.x += step;
            s.seek = Math.abs(s.seek - step) < 0.5 ? 0 : s.seek - step;
          }
        }
        s.x = mod(s.x, s.w);
        track.style.transform = `translate3d(${-s.x}px, 0, 0)`;
      });
      raf = visible ? requestAnimationFrame(frame) : 0;
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [reduced]);

  const onPointerDown = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    const s = state.current[i];
    if (!s || (e.pointerType === "mouse" && e.button !== 0)) return;
    s.drag = { id: e.pointerId, lastX: e.clientX, lastT: e.timeStamp, moved: 0, captured: false };
    s.v = 0;
  };

  const onPointerMove = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    const s = state.current[i];
    const d = s?.drag;
    if (!s || !d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.lastX;
    const dt = Math.max(1, e.timeStamp - d.lastT) / 1000;
    d.moved += Math.abs(dx);

    if (!d.captured && d.moved > 4) {
      d.captured = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.setAttribute("data-dragging", "");
    }
    s.x -= dx;

    s.v = s.v * 0.6 + (-dx / dt) * 0.4;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
  };

  const onPointerUp = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    const s = state.current[i];
    const d = s?.drag;
    if (!s || !d || d.id !== e.pointerId) return;

    if (e.timeStamp - d.lastT > 80) s.v = 0;
    s.v = clamp(s.v, -2400, 2400);
    s.drag = null;
    e.currentTarget.removeAttribute("data-dragging");
    if (d.captured) {
      const view = e.currentTarget;
      const stop = (ev: MouseEvent) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      view.addEventListener("click", stop, { capture: true, once: true });
      setTimeout(() => view.removeEventListener("click", stop, { capture: true }), 0);
    }
  };

  const onFocusItem = (i: number) => (e: React.FocusEvent<HTMLElement>) => {
    const s = state.current[i];
    const view = views.current[i];
    if (reduced || !s || !view) return;
    const v = view.getBoundingClientRect();
    const r = e.currentTarget.getBoundingClientRect();
    const pad = Math.min(96, v.width * 0.15);
    if (r.left < v.left + pad) s.seek = r.left - (v.left + pad);
    else if (r.right > v.right - pad) s.seek = r.right - (v.right - pad);
  };

  const linkClass = cn(
    "group/link flex items-center rounded-sm no-underline [-webkit-user-drag:none] transition-[color,opacity] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
    labels === "below" ? "flex-col gap-2" : "gap-[calc(var(--lmc-h)_*_0.36)]",
    grayscale
      ? "text-foreground/40 [@media(hover:hover)]:hover:text-foreground [@media(hover:hover)]:focus-visible:text-foreground"
      : "text-foreground",
  );

  const item = (logo: MarqueeLogo, i: number, interactive: boolean, index: number) => {
    const body = (
      <>
        <Mark logo={logo} named={labels !== "none"} grayscale={grayscale} />
        {labels !== "none" ? (
          <span
            data-slot="logo-marquee-name"
            className={cn(
              "max-w-[calc(var(--lmc-h)_*_9)] truncate",
              labels === "below"
                ? "text-[12px] leading-4 font-normal tracking-normal text-muted-foreground"
                : "text-[calc(var(--lmc-h)_*_0.66)] leading-[1.2] font-medium tracking-[-0.01em]",
            )}
            title={logo.name}
          >
            {logo.name}
          </span>
        ) : (
          <span className="sr-only">{logo.name}</span>
        )}
      </>
    );
    return (
      <li
        key={`${index}-${logo.name}`}
        data-slot="logo-marquee-item"
        className={cn("flex-none", reduced ? "mx-[calc(var(--lmc-g)_*_0.5)]" : "me-[var(--lmc-g)]")}
        style={{ "--lmc-brand": logo.color, "--lmc-scale": logo.scale } as CSSProperties}
      >
        {logo.href ? (
          <a
            data-slot="logo-marquee-link"
            className={cn(
              linkClass,
              "[@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:px-1",
            )}
            href={logo.href}
            draggable={false}
            tabIndex={interactive ? undefined : -1}
            onFocus={interactive ? onFocusItem(i) : undefined}
          >
            {body}
          </a>
        ) : (
          <span data-slot="logo-marquee-link" className={linkClass}>
            {body}
          </span>
        )}
      </li>
    );
  };

  const hasLinks = logos.some((l) => l.href);
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const back = e.key === "ArrowLeft";
    if (e.target instanceof HTMLAnchorElement) {
      const list = Array.from(
        e.target.closest("ul")?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? [],
      );
      const next = list[list.indexOf(e.target) + (back ? -1 : 1)];
      if (next) {
        e.preventDefault();
        next.focus();
      }
      return;
    }
    if (reduced || e.target !== e.currentTarget) return;
    e.preventDefault();
    for (const s of state.current) if (s) s.seek += back ? -160 : 160;
  };

  if (logos.length === 0) return null;

  const vars = { "--lmc-gap": `${gap}px` } as CSSProperties;

  return (
    <div
      ref={root}
      data-slot="logo-marquee"
      className={cn(
        "@container/lmc box-border w-full min-w-0 font-sans text-[13px] leading-5 antialiased focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
        className,
      )}
      style={vars}
      role="region"
      aria-label={label}
      tabIndex={!hasLinks && !reduced ? 0 : undefined}
      onKeyDown={onKeyDown}
      data-labels={labels}
      data-grayscale={grayscale || undefined}
      data-static={reduced || undefined}
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") hover.current = true;
      }}
      onPointerLeave={() => (hover.current = false)}
      onFocus={(e) => (focus.current = e.target.matches(":focus-visible"))}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) focus.current = false;
      }}
    >
      <div className="grid gap-6 [--lmc-g:var(--lmc-gap,56px)] [--lmc-h:24px] @max-[520px]/lmc:gap-5 @max-[520px]/lmc:[--lmc-g:calc(var(--lmc-gap,56px)_*_0.62)] @max-[520px]/lmc:[--lmc-h:20px]">
        {reduced ? (
          <ul
            data-slot="logo-marquee-wrap"
            className="m-0 flex list-none flex-wrap items-center justify-center gap-y-[calc(var(--lmc-g)_*_0.5)] px-4 py-2"
          >
            {logos.map((l, k) => item(l, 0, true, k))}
          </ul>
        ) : (
          split.map((row, i) => (
            <div
              key={i}
              ref={(n) => {
                views.current[i] = n;
              }}
              data-slot="logo-marquee-row"
              className={cn(
                "cursor-grab touch-pan-y overflow-hidden py-2 select-none [--lmc-fade:min(20%,168px)] [mask-image:linear-gradient(90deg,transparent_0,rgba(0,0,0,0.35)_calc(var(--lmc-fade)_*_0.4),#000_var(--lmc-fade),#000_calc(100%_-_var(--lmc-fade)),rgba(0,0,0,0.35)_calc(100%_-_var(--lmc-fade)_*_0.4),transparent_100%)] [-webkit-mask-image:linear-gradient(90deg,transparent_0,rgba(0,0,0,0.35)_calc(var(--lmc-fade)_*_0.4),#000_var(--lmc-fade),#000_calc(100%_-_var(--lmc-fade)),rgba(0,0,0,0.35)_calc(100%_-_var(--lmc-fade)_*_0.4),transparent_100%)] data-[dragging]:cursor-grabbing",
                grayscale &&
                  "[@media(hover:hover)]:[&[data-dragging]_[data-slot=logo-marquee-link]]:text-foreground/40 [@media(hover:hover)]:[&[data-dragging]_[data-slot=logo-marquee-mark]]:text-inherit",
              )}
              onPointerDown={onPointerDown(i)}
              onPointerMove={onPointerMove(i)}
              onPointerUp={onPointerUp(i)}
              onPointerCancel={onPointerUp(i)}
            >
              <div
                ref={(n) => {
                  tracks.current[i] = n;
                }}
                data-slot="logo-marquee-track"
                className="flex w-max will-change-transform"
              >
                {Array.from({ length: Math.max(2, copies[i] ?? 2) }, (_, c) => (
                  <ul
                    key={c}
                    ref={
                      c === 0
                        ? (n) => {
                            sets.current[i] = n;
                          }
                        : undefined
                    }
                    data-slot="logo-marquee-set"
                    className={cn(
                      "m-0 flex flex-none list-none items-center p-0",
                      !grayscale &&
                        "[@media(hover:hover)]:[&:has([data-slot=logo-marquee-link]:hover)_[data-slot=logo-marquee-link]:not(:hover)]:opacity-60",
                    )}
                    aria-hidden={c > 0 || undefined}
                    inert={c > 0 || undefined}
                  >
                    {row.logos.map((l, k) => item(l, i, c === 0, k))}
                  </ul>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
