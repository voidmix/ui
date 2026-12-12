"use client";

import "./dictation-scene.css";
import { useEffect, useRef, useState } from "react";

import { observeTheme } from "../lib/observe-theme";

export type DictationSceneProps = {
  playing?: boolean;

  start?: number;
  className?: string;
};

const VOICE = [
  3, 6, 2, 10, 5, 13, 2, 2, 2, 5, 8, 11, 6, 16, 10, 5, 2, 2, 3, 2, 8, 14, 19, 13, 8, 18, 11, 5, 2,
  2, 2, 6, 10, 6, 13, 8, 3, 2, 2, 2, 2, 5, 11, 16, 21, 14, 10, 6, 11, 8, 3, 2, 2, 5, 8, 5, 2, 2, 6,
  13, 10, 16, 11, 6, 3, 2, 2, 2,
];

const BAR = 2;
const STEP = 5;
const LEFT = 20;

const level = (t: number, i: number) => {
  const p = ((t + i * 70) % (640 + ((i * 53) % 5) * 110)) / (640 + ((i * 53) % 5) * 110);
  return Math.min(
    1.1,
    Math.max(0.3, 0.66 + 0.36 * Math.sin(2 * Math.PI * p) + 0.12 * Math.sin(4 * Math.PI * p + 1)),
  );
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Voice({ moving }: { moving: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    let raf = 0;
    const draw = (t: number) => {
      const r = c.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const W = Math.round(r.width * dpr);
      const H = Math.round(r.height * dpr);
      if (c.width !== W || c.height !== H) {
        c.width = W;
        c.height = H;
      }

      const px = c.clientWidth ? W / c.clientWidth : dpr;
      const w = Math.max(1, Math.round(BAR * px));
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = getComputedStyle(c).color;
      VOICE.forEach((h, i) => {
        const tall = h > 3 ? Math.round(h * 1.6 * level(t, i) * px) : w;

        const bh = Math.max(w, tall + ((tall - w) % 2));
        const x = Math.round((LEFT + i * STEP) * px);
        const y = Math.round((H - bh) / 2);
        ctx.beginPath();
        ctx.roundRect(x, y, w, bh, w / 2);
        ctx.fill();
      });
      if (moving) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    function redrawStill() {
      if (moving) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => draw(0));
    }
    const stopTheme = moving ? undefined : observeTheme(c, redrawStill);
    const ro = new ResizeObserver(redrawStill);
    ro.observe(c);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      stopTheme?.();
    };
  }, [moving]);
  return <canvas ref={ref} className={"ui-vcp__voice absolute inset-0 block w-full h-full"} />;
}

export function DictationScene({ playing = true, start = 7, className }: DictationSceneProps) {
  const [time, setTime] = useState(start);
  const [still, setStill] = useState(!playing);

  useEffect(() => {
    setTime(start);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setStill(!playing || reduced);
    if (!playing || reduced) return;
    const t = window.setInterval(() => setTime((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [playing, start]);

  return (
    <div className="inline-grid w-full min-w-0 max-w-(--illustration-width) overflow-clip [container-type:inline-size] [--illustration-width:420px]">
      <div
        className={[
          "ui-vcp relative box-border inline-block w-(--illustration-width) overflow-hidden text-[12px] leading-4 text-left",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        data-still={still ? "" : undefined}
        aria-hidden="true"
      >
        <div className={"ui-vcp__stack relative"}>
          <span
            className={
              "ui-vcp__under absolute z-0 top-[55%] right-[-24px] bottom-[-68px] left-[-24px] pointer-events-none"
            }
          >
            <span className={"ui-vcp__glow absolute rounded-[40px] opacity-50"} />
          </span>
          <div className={"ui-vcp__panel relative z-1 grid gap-0.5 w-[480px] rounded-[20px]"}>
            <div className={"ui-vcp__well relative h-20 overflow-hidden rounded-[14px]"}>
              <Voice moving={!still} />
            </div>
            <div className={"ui-vcp__foot flex items-center gap-3 h-9 whitespace-nowrap"}>
              <span
                className={
                  "ui-vcp__rec inline-flex items-center gap-1.5 min-w-10 font-medium tabular-nums"
                }
              >
                <span className={"ui-vcp__dot w-1.5 h-1.5 rounded-[50%]"} />
                {clock(time)}
              </span>
              <span className={"ui-vcp__sep w-px h-3"} />
              <span
                className={
                  "ui-vcp__act inline-flex items-center gap-1 [font-weight:450] [color:var(--ui-vcp-ink)]"
                }
              >
                Done <kbd>⌥</kbd>
                <kbd>Space</kbd>
              </span>
              <span
                className={
                  "ui-vcp__act inline-flex items-center gap-1 [font-weight:450] [color:var(--ui-vcp-ink)] ui-vcp__act--quiet"
                }
              >
                Cancel <kbd>Esc</kbd>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
