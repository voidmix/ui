"use client";

import { showFull } from "../internal/layout";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";

export type Testimonial = {
  quote: string;
  name: string;

  role?: string;

  company?: string;

  avatar?: string;

  rating?: number;

  verified?: boolean;
};

export type CustomerQuotesProps = {
  items: Testimonial[];

  columns?: 1 | 2 | 3;

  speed?: number;

  pauseOnHover?: boolean;

  label?: string;

  className?: string;
};

type ColState = {
  y: number;
  v: number;

  h: number;
  drag: null | { id: number; lastY: number; lastT: number; moved: number; captured: boolean };

  seek: number;
};

const PACE = [1, -0.84, 1.12];

const START = [0, 0.42, 0.18];

const mod = (n: number, m: number) => (m > 0 ? ((n % m) + m) % m : 0);
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

const firstChar = (word: string) =>
  (typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter().segment(word)[Symbol.iterator]().next().value?.segment
    : Array.from(word)[0]) ?? "";

const SUFFIX = /^(jr|sr|i{1,3}|iv|v|vi|phd|md|esq)\.?,?$/i;

const initials = (name: string) => {
  const words = name.split(/\s+/).filter(Boolean);

  const named = words.filter((w) => /^\p{L}/u.test(w));
  const list = named.length ? named : words;
  const core = list.length > 1 ? list.filter((w, i) => i === 0 || !SUFFIX.test(w)) : list;
  const picked = core.length > 1 ? [core[0], core[core.length - 1]] : core;
  return picked.map((p) => firstChar(p).toUpperCase()).join("") || "?";
};

function Avatar({ src, name }: { src?: string; name: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  return src && broken !== src ? (
    <img
      data-slot="testimonial-wall-avatar"
      className="pointer-events-none size-8 flex-none rounded-full bg-muted object-cover shadow-[0_0_0_0.5px_var(--border)]"
      src={src}
      alt=""
      width={32}
      height={32}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setBroken(src)}
    />
  ) : (
    <span
      data-slot="testimonial-wall-avatar"
      className="pointer-events-none grid size-8 flex-none place-items-center rounded-full bg-muted text-[12px] font-medium leading-4 text-muted-foreground shadow-[0_0_0_0.5px_var(--border)]"
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

const fit = (width: number, max: number) => Math.min(max, width >= 740 ? 3 : width >= 480 ? 2 : 1);

const COL_HOVER_CLASS =
  "[@media(hover:hover)]:[&:not([data-dragging])_[data-slot=testimonial-wall-card]:hover]:-translate-y-0.5 [@media(hover:hover)]:[&:not([data-dragging])_[data-slot=testimonial-wall-card]:hover]:shadow-float";

export function CustomerQuotes({
  items,
  columns = 3,
  speed = 28,
  pauseOnHover = true,
  label = "What customers say",
  className,
}: CustomerQuotesProps) {
  const root = useRef<HTMLDivElement>(null);
  const cols = useRef<(HTMLDivElement | null)[]>([]);
  const tracks = useRef<(HTMLDivElement | null)[]>([]);
  const sets = useRef<(HTMLUListElement | null)[]>([]);
  const state = useRef<ColState[]>([]);
  const hover = useRef<boolean[]>([]);
  const hold = useRef<boolean[]>([]);
  const focus = useRef<boolean[]>([]);
  const [fitCount, setCount] = useState<number>(columns);

  const count = Math.max(1, Math.min(fitCount, items.length));
  const [copies, setCopies] = useState<number[]>([]);
  const [reduced, setReduced] = useState(false);

  const dealt: Testimonial[][] = Array.from({ length: count }, (_, c) =>
    items.filter((_, i) => i % count === c),
  );

  const live = useRef({ speed, pauseOnHover, count });
  live.current = { speed, pauseOnHover, count };

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => setCount(fit(el.clientWidth, columns));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [columns]);

  useEffect(() => {
    if (reduced) return;
    const measure = () => {
      const next = dealt.map((_, i) => {
        const set = sets.current[i];
        const col = cols.current[i];
        if (!set || !col) return 2;

        const scale = col.getBoundingClientRect().height / (col.offsetHeight || 1) || 1;
        const h = set.getBoundingClientRect().height / scale;
        const s = (state.current[i] ??= {
          y: h * (START[i] ?? 0),
          v: 0,
          h,
          drag: null,
          seek: 0,
        });

        if (s.h > 0 && h > 0 && s.h !== h) s.y = (s.y / s.h) * h;
        s.h = h;

        return h > 0 ? Math.min(12, Math.ceil(col.clientHeight / h) + 1) : 2;
      });
      state.current.length = dealt.length;
      setCopies((prev) =>
        prev.length === next.length && prev.every((c, i) => c === next[i]) ? prev : next,
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    for (const el of [...sets.current.slice(0, count), ...cols.current.slice(0, count)])
      if (el) ro.observe(el);
    return () => ro.disconnect();
  }, [reduced, count, items]);

  useEffect(() => {
    const el = root.current;
    if (reduced || !el) return;
    let raf = 0;
    let last = 0;
    let visible = false;

    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const { speed, pauseOnHover, count } = live.current;
      for (let i = 0; i < count; i++) {
        const s = state.current[i];
        const track = tracks.current[i];
        if (!s || !track || s.h <= 0) continue;
        const pace = count === 1 ? 1 : PACE[i % 3]!;
        const stopped = hold.current[i] || focus.current[i] || (pauseOnHover && hover.current[i]);
        if (!s.drag) {
          const target = stopped ? 0 : speed * pace;

          const fling = Math.abs(s.v - target) > Math.max(120, speed * 2);
          const tau = fling ? 0.55 : stopped ? 0.32 : 0.7;
          s.v += (target - s.v) * (1 - Math.exp(-dt / tau));
          s.y += s.v * dt;
          if (s.seek) {
            const step = s.seek * (1 - Math.exp(-dt / 0.12));
            s.y += step;
            s.seek = Math.abs(s.seek - step) < 0.5 ? 0 : s.seek - step;
          }
        }

        s.y = focus.current[i] ? clamp(s.y, -s.h, s.h * 2) : mod(s.y, s.h);
        track.style.transform = `translate3d(0, ${-(s.h + s.y)}px, 0)`;
      }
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
    if (!s) return;

    if (e.pointerType === "touch") {
      hold.current[i] = true;
      return;
    }
    if (e.button !== 0) return;
    s.drag = { id: e.pointerId, lastY: e.clientY, lastT: e.timeStamp, moved: 0, captured: false };
    s.v = 0;
  };

  const onPointerMove = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    const s = state.current[i];
    const d = s?.drag;
    if (!s || !d || d.id !== e.pointerId) return;
    const col = e.currentTarget;
    const scale = col.getBoundingClientRect().height / (col.offsetHeight || 1) || 1;
    const dy = (e.clientY - d.lastY) / scale;
    const dt = Math.max(1, e.timeStamp - d.lastT) / 1000;
    d.moved += Math.abs(dy);

    if (!d.captured && d.moved > 4) {
      d.captured = true;
      col.setPointerCapture(e.pointerId);
      col.setAttribute("data-dragging", "");
    }
    s.y -= dy;

    s.v = s.v * 0.6 + (-dy / dt) * 0.4;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
  };

  const onPointerUp = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    hold.current[i] = false;
    const s = state.current[i];
    const d = s?.drag;
    if (!s || !d || d.id !== e.pointerId) return;

    if (e.timeStamp - d.lastT > 80) s.v = 0;
    s.v = clamp(s.v, -2400, 2400);
    s.drag = null;
    e.currentTarget.removeAttribute("data-dragging");
    if (d.captured) {
      const col = e.currentTarget;
      const stop = (ev: MouseEvent) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      col.addEventListener("click", stop, { capture: true, once: true });
      setTimeout(() => col.removeEventListener("click", stop, { capture: true }), 0);
    }
  };

  const onFocusCard = (i: number) => (e: React.FocusEvent<HTMLElement>) => {
    const s = state.current[i];
    const col = cols.current[i];
    if (reduced || !s || !col || s.h <= 0 || !e.currentTarget.matches(":focus-visible")) return;

    const li = e.currentTarget.parentElement as HTMLElement;
    const top = li.offsetTop;
    const h = e.currentTarget.offsetHeight;
    const viewH = col.clientHeight;
    const pad = Math.min(56, viewH * 0.12);

    s.y = [s.y - s.h, s.y, s.y + s.h].reduce((best, y) =>
      Math.abs(top - y - viewH / 2) < Math.abs(top - best - viewH / 2) ? y : best,
    );
    const at = top - s.y;
    if (h > viewH - pad * 2 || at < pad) s.seek = at - pad;
    else if (at + h > viewH - pad) s.seek = at + h - (viewH - pad);
    else s.seek = 0;
  };

  const card = (t: Testimonial, i: number, interactive: boolean, key: string) => {
    const meta = [t.role?.trim(), t.company?.trim()].filter(Boolean).join("\u00a0· ");
    const stars = t.rating ? clamp(Math.round(t.rating), 1, 5) : 0;
    return (
      <li
        key={key}
        data-slot="testimonial-wall-item"
        className="m-0 mb-[var(--ui-testimonial-wall-clean-gap,16px)]"
      >
        <figure
          data-slot="testimonial-wall-card"
          className="m-0 flex flex-col gap-4 rounded-[12px] bg-card p-[18px] text-card-foreground shadow-card ring-1 ring-border/70 transition-[transform,box-shadow,opacity] duration-[320ms] ease-[var(--ui-ease)] focus:outline-none focus-visible:-translate-y-0.5 focus-visible:shadow-float focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring @[480px]:p-5 @[480px]:[@media(pointer:coarse)]:pb-[22px] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]"
          tabIndex={interactive ? 0 : undefined}
          onFocus={interactive ? onFocusCard(i) : undefined}
        >
          {stars && Number.isFinite(stars) ? (
            <div
              data-slot="testimonial-wall-stars"
              className="-mb-1.5 flex gap-0.5"
              role="img"
              aria-label={`Rated ${stars} out of 5`}
            >
              {Array.from({ length: 5 }, (_, n) => (
                <svg
                  key={n}
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  data-on={n < stars || undefined}
                  className={cn(
                    "block size-3",
                    n < stars
                      ? "fill-foreground/40 forced-colors:fill-[CanvasText]"
                      : "fill-foreground/10 forced-colors:fill-[GrayText]",
                  )}
                >
                  <path d="M8 1.6l1.9 3.95 4.35.6-3.17 3.03.78 4.32L8 11.43 4.14 13.5l.78-4.32L1.75 6.15l4.35-.6L8 1.6z" />
                </svg>
              ))}
            </div>
          ) : null}
          {t.quote.trim() && (
            <blockquote data-slot="testimonial-wall-quote" className="m-0">
              <p
                className="m-0 line-clamp-10 overflow-hidden whitespace-pre-line wrap-break-word text-[14px] font-normal leading-[22px] tracking-[-0.084px] text-foreground text-pretty"
                dir="auto"
                onPointerEnter={showFull}
              >
                {t.quote.trim()}
              </p>
            </blockquote>
          )}
          <figcaption
            data-slot="testimonial-wall-who"
            className="m-0 flex min-w-0 items-center gap-2.5"
          >
            <Avatar src={t.avatar} name={t.name} />
            <span className="grid min-w-0 gap-0">
              <span className="flex min-w-0 items-start gap-1 text-[13px] font-medium leading-5 text-foreground">
                <span
                  className="min-w-0 line-clamp-2 overflow-hidden wrap-anywhere"
                  dir="auto"
                  onPointerEnter={showFull}
                >
                  {t.name.trim()}
                </span>
                {t.verified ? (
                  <svg
                    className="mt-[3px] block size-3.5 flex-none fill-muted-foreground/50 forced-colors:fill-[CanvasText]"
                    viewBox="0 0 16 16"
                    role="img"
                    aria-label="Verified customer"
                  >
                    <circle cx="8" cy="8" r="7" />
                    <path
                      d="M5.2 8.1l1.9 1.9 3.7-3.8"
                      fill="none"
                      stroke="var(--card)"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
              </span>
              {meta ? (
                <span
                  className="min-w-0 line-clamp-2 overflow-hidden wrap-anywhere text-[12px] leading-4 text-muted-foreground"
                  dir="auto"
                  onPointerEnter={showFull}
                >
                  {meta}
                </span>
              ) : null}
            </span>
          </figcaption>
        </figure>
      </li>
    );
  };

  const isEmpty = items.length === 0;

  return (
    <div
      ref={root}
      data-slot="testimonial-wall"
      className={cn(
        "@container box-border grid w-full min-w-0 grid-cols-[repeat(var(--ui-testimonial-wall-clean-cols,3),minmax(0,1fr))] grid-rows-[minmax(0,1fr)] gap-[var(--ui-testimonial-wall-clean-gap,16px)] px-3 font-sans text-[13px] font-normal leading-5 antialiased [--ui-testimonial-wall-clean-dim:0.6] [--ui-testimonial-wall-clean-fade:120px] [--ui-testimonial-wall-clean-gap:16px]",
        isEmpty
          ? "h-auto min-h-[160px] place-items-center overflow-hidden [mask-image:none]"
          : reduced
            ? "h-auto grid-rows-[auto] overflow-visible [mask-image:none]"
            : "h-[var(--ui-testimonial-wall-clean-height,600px)] overflow-hidden [mask-image:linear-gradient(180deg,transparent_0,rgba(0,0,0,0.35)_calc(var(--ui-testimonial-wall-clean-fade,120px)*0.4),#000_var(--ui-testimonial-wall-clean-fade,120px),#000_calc(100%-var(--ui-testimonial-wall-clean-fade,120px)),rgba(0,0,0,0.35)_calc(100%-var(--ui-testimonial-wall-clean-fade,120px)*0.4),transparent_100%)]",
        "[@media(hover:hover)]:[&:has([data-slot=testimonial-wall-col]:not([data-dragging])_[data-slot=testimonial-wall-card]:hover)_[data-slot=testimonial-wall-card]:not(:hover)]:opacity-[var(--ui-testimonial-wall-clean-dim,0.6)]",
        className,
      )}
      role="region"
      aria-label={label}
      data-cols={count}
      data-static={reduced || undefined}
      style={{ "--ui-testimonial-wall-clean-cols": count } as CSSProperties}
      data-empty={isEmpty || undefined}
    >
      {isEmpty && (
        <p
          data-slot="testimonial-wall-empty"
          className="m-0 text-[13px] leading-5 text-muted-foreground"
        >
          No quotes yet
        </p>
      )}
      {!isEmpty &&
        dealt.map((list, i) =>
          reduced ? (
            <div
              key={i}
              data-slot="testimonial-wall-col"
              className={cn(
                "relative min-h-0 min-w-0 h-auto cursor-auto select-auto [--ui-testimonial-wall-clean-gap:12px] @[740px]:[--ui-testimonial-wall-clean-gap:16px]",
                COL_HOVER_CLASS,
              )}
            >
              <ul
                data-slot="testimonial-wall-set"
                className="relative m-0 flex list-none flex-col p-0"
              >
                {list.map((t, n) => card(t, i, true, String(n)))}
              </ul>
            </div>
          ) : (
            <div
              key={i}
              ref={(n) => {
                cols.current[i] = n;
              }}
              data-slot="testimonial-wall-col"
              className={cn(
                "relative h-full min-h-0 min-w-0 cursor-grab select-none [-webkit-touch-callout:none] data-[dragging]:cursor-grabbing [--ui-testimonial-wall-clean-gap:12px] @[740px]:[--ui-testimonial-wall-clean-gap:16px]",
                COL_HOVER_CLASS,
              )}
              onPointerEnter={(e) => {
                if (e.pointerType !== "touch") hover.current[i] = true;
              }}
              onPointerLeave={() => (hover.current[i] = false)}
              onPointerDown={onPointerDown(i)}
              onPointerMove={onPointerMove(i)}
              onPointerUp={onPointerUp(i)}
              onPointerCancel={onPointerUp(i)}
              onFocus={(e) => (focus.current[i] = e.target.matches(":focus-visible"))}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                  focus.current[i] = false;
              }}
            >
              <div
                ref={(n) => {
                  tracks.current[i] = n;
                }}
                data-slot="testimonial-wall-track"
                className="will-change-transform"
                style={{
                  transform: `translate3d(0, ${-((state.current[i]?.h ?? 0) + (state.current[i]?.y ?? 0))}px, 0)`,
                }}
              >
                {Array.from({ length: 1 + Math.max(2, copies[i] ?? 2) }, (_, c) => {
                  const real = c === 1;
                  return (
                    <ul
                      key={real ? "real" : c}
                      ref={
                        real
                          ? (n) => {
                              sets.current[i] = n;
                            }
                          : undefined
                      }
                      data-slot="testimonial-wall-set"
                      className="relative m-0 flex list-none flex-col p-0"
                      aria-hidden={!real || undefined}
                      inert={!real || undefined}
                    >
                      {list.map((t, n) => card(t, i, real, `${c}-${n}`))}
                    </ul>
                  );
                })}
              </div>
            </div>
          ),
        )}
    </div>
  );
}
