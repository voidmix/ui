"use client";

import "./task-progress-scene.css";
import { useEffect, useState, type CSSProperties } from "react";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

export type TaskProgressSceneProps = {
  title?: string;

  name?: string;

  steps?: string[];

  agent?: string;

  playing?: boolean;

  step?: number;

  hold?: number;
  className?: string;
};

const STEPS = ["Read 24 sources", "Pull the numbers", "Draft the report"];

const TOOK = [4, 11, 9, 6];

function AgentMark({ id, busy }: { id: string; busy: boolean }) {
  return (
    <span className={"ui-ppl__mark grid gap-[1.5px] w-4 h-4"} data-busy={busy ? "" : undefined}>
      {pixelPattern(id).map((on, i) => (
        <i key={i} data-on={on ? "" : undefined} style={{ animationDelay: `${WAVE[i]}ms` }} />
      ))}
    </span>
  );
}

export function TaskProgressScene({
  title = "Q3 revenue report",
  name = "Analyst",
  steps = STEPS,
  agent = "analyst",
  playing = true,
  step = 1,
  hold = 2600,
  className,
}: TaskProgressSceneProps) {
  const count = Math.max(1, steps.length);
  const first = Math.max(0, Math.min(count - 1, step));
  const [at, setAt] = useState(first);

  const [done, setDone] = useState(false);

  const [secs, setSecs] = useState(Math.round(TOOK[first % TOOK.length] * 0.7));

  useEffect(() => {
    setAt(first);
    setDone(false);
    setSecs(Math.round(TOOK[first % TOOK.length] * 0.7));
    if (!playing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0;
    let t = 0;
    const next = () => {
      if (i < count) {
        setDone(false);
        setAt(i);
        setSecs(0);
        i += 1;
        t = window.setTimeout(next, hold);
      } else {
        setDone(true);
        i = 0;
        t = window.setTimeout(next, hold * 0.8);
      }
    };
    next();
    const tick = window.setInterval(() => setSecs((s) => s + 1), 250);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(tick);
    };
  }, [playing, hold, count, first]);

  const fill = done
    ? 1
    : Math.min(0.97, (at + Math.min(1, secs / (TOOK[at % TOOK.length] + 2))) / count);
  const label = done ? "Report ready" : (steps[at] ?? "");

  return (
    <div className="inline-grid w-full min-w-0 max-w-(--illustration-width) overflow-clip [container-type:inline-size] [--illustration-width:420px]">
      <div
        className={[
          "ui-ppl relative box-border inline-block w-(--illustration-width) overflow-hidden text-[13px] leading-[18px] text-left",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        aria-hidden="true"
      >
        <div className={"ui-ppl__stack relative w-[470px]"}>
          <span
            className={
              "ui-ppl__under absolute z-0 top-[55%] right-[-24px] bottom-[-68px] left-[-24px] pointer-events-none"
            }
          >
            <span className={"ui-ppl__glow absolute rounded-[40px] opacity-50"} />
          </span>
          <div
            className={"ui-ppl__card relative z-1 flex items-center gap-3 h-[68px] rounded-full"}
            data-done={done ? "" : undefined}
          >
            <span
              className={"ui-ppl__tile grid flex-none place-items-center w-12 h-12 rounded-[50%]"}
            >
              <AgentMark id={agent} busy={!done} />
            </span>
            <span className={"ui-ppl__body grid flex-none w-[210px]"}>
              <span className={"ui-ppl__top flex items-baseline gap-3 min-w-0"}>
                <span
                  className={
                    "ui-ppl__title flex-1 min-w-0 overflow-hidden text-[13px] font-medium leading-[18px] whitespace-nowrap text-ellipsis"
                  }
                >
                  {title}
                </span>
                <span className={"ui-ppl__pct flex-none text-[11.5px] font-medium tabular-nums"}>
                  {Math.round(fill * 100)}%
                </span>
              </span>
              <span
                className={
                  "ui-ppl__now overflow-hidden text-[11.5px] leading-4 whitespace-nowrap text-ellipsis"
                }
              >
                {name} ·{" "}
                <span key={label} className={"ui-ppl__label inline-block text-transparent"}>
                  {label}
                </span>
              </span>
              <span className={"ui-ppl__track relative h-1 mt-[7px] overflow-hidden rounded-full"}>
                <span
                  className={"ui-ppl__bar absolute inset-0 overflow-hidden"}
                  style={{ "--ui-ppl-fill-to": fill } as CSSProperties}
                />
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
