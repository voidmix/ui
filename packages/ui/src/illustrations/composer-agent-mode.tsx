"use client";

import "../styles/prompt-glow.css";
import "./composer-agent-mode.css";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

/**
 * Agent Mode – a close crop of a chat composer on a soft gradient: a blinking caret, the placeholder, an attach clip and
 * an "Agent" pill with the agent's pixel mark. Point at it and a cursor glides straight over, presses the pill
 * and agent mode comes on – the pill turns blue, the mark twinkles and the placeholder asks for a task. Leave it and
 * the cursor glides away and the pill turns quiet again.
 *
 * The gradient is the one from the Prompt Explorer hero. Decoration, so hidden from screen readers.
 */

export type ComposerAgentModeProps = {
  /** The placeholder while agent mode is off */
  placeholder?: string;
  /** The placeholder once agent mode is on */
  agentPlaceholder?: string;
  /** The pill's label */
  label?: string;
  /** The agent's id – its pixel pattern comes from it */
  agent?: string;
  /** true holds it on, false holds it off – leave it out and it follows the pointer */
  active?: boolean;
  className?: string;
};

/* Icons: Hugeicons Free (MIT, © Hugeicons, hugeicons.com) */
const ClipIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M8 11.5v4.5a4 4 0 0 0 8 0V6.5a2.5 2.5 0 0 0-5 0V16a1 1 0 0 0 2 0V7.5" />
  </svg>
);

/** The pointer: the rounded one from the landing illustration – dark ink with a white edge */
const Cursor = () => (
  <svg viewBox="-2.186 -0.256 18.514 22.277" aria-hidden="true">
    <path
      transform="rotate(21.37)"
      d="M13.92 4.07c1.69.66 3.03 1.18 3.94 1.68.46.25.87.53 1.16.86.31.35.51.79.48 1.29-.03.51-.27.92-.62 1.23-.33.3-.77.53-1.25.74-.96.4-2.36.78-4.12 1.26-.56.15-.98.27-1.26.37-.26.1-.38.18-.47.27-.09.09-.17.21-.27.47-.1.28-.22.7-.37 1.26-.48 1.76-.86 3.16-1.26 4.12-.2.49-.44.93-.74 1.25-.32.35-.72.6-1.23.62-.51.03-.94-.17-1.29-.48-.33-.29-.61-.7-.86-1.16-.5-.91-1.02-2.25-1.68-3.94L1.66 7.76C.96 5.99.41 4.59.16 3.51-.09 2.44-.12 1.39.63.63 1.39-.12 2.44-.09 3.51.16c1.08.25 2.48.8 4.25 1.5l6.16 2.41Z"
    />
  </svg>
);

const PlusIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const MicIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="8.5" y="3" width="7" height="12" rx="3.5" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
  </svg>
);

/* ---------- Agent mark: the default agent icon, as in Collaboration Stream ---------- */

const glideEase = [0.22, 1, 0.36, 1] as const;

function AgentMark({ id, busy, delay }: { id: string; busy: boolean; delay: number }) {
  return (
    <span className="mx-0.5 grid size-4 shrink-0 grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px] scale-[1.25] @min-[32rem]/agmd:mx-1 @min-[32rem]/agmd:scale-[1.6]">
      {pixelPattern(id).map((on, index) => (
        <motion.i
          key={index}
          initial={false}
          className="rounded-[0.75px] bg-current"
          animate={{ opacity: busy ? (on ? [1, 0.4, 1] : [0.16, 0.05, 0.16]) : on ? 1 : 0 }}
          transition={
            busy
              ? { duration: 1.2, delay: delay + WAVE[index] / 1000, repeat: Infinity }
              : { duration: 0 }
          }
        />
      ))}
    </span>
  );
}

export function ComposerAgentMode({
  placeholder = "Ask anything",
  agentPlaceholder = "Give the agent a task",
  label = "Agent",
  agent = "agent",
  active,
  className,
}: ComposerAgentModeProps) {
  const [hovered, setHovered] = useState(false);
  const reduceMotion = useReducedMotion();
  const on = active ?? hovered;
  const hoverSequence = active === undefined && !reduceMotion;
  const delay = hoverSequence && on ? 0.7 : 0;

  return (
    <div
      className={[
        "ui-agmd @container/agmd relative isolate block h-full min-h-[clamp(15rem,55vw,25rem)] w-full min-w-0 overflow-hidden rounded-[var(--ui-agmd-radius,calc(var(--radius-panel)+6px))] bg-(--ui-agmd-base) font-sans text-left text-foreground antialiased select-none",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      data-active={on}
      aria-hidden="true"
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <span className="ui-prompt-glow ui-agmd__bg -z-10">
        <i />
      </span>
      <div className="ui-agmd__composer absolute top-1/2 left-(--ui-agmd-start) w-[calc(100%+30rem)] -translate-y-1/2 rounded-[clamp(1.25rem,5.4cqi,2.5rem)] bg-(--ui-agmd-composer) pt-[clamp(1.25rem,4.8cqi,2.25rem)] pb-[clamp(1rem,4cqi,1.875rem)] pl-(--ui-agmd-padding) shadow-(--ui-agmd-shadow)">
        <div className="flex h-[clamp(1.625rem,5.3cqi,2.5rem)] w-(--ui-agmd-visible) items-center gap-0.5">
          <motion.span
            className="h-[90%] w-[2.5px] shrink-0 rounded-[1px] bg-foreground"
            initial={false}
            animate={{ opacity: reduceMotion ? 1 : [1, 1, 0, 0, 1] }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : {
                    duration: 1.06,
                    ease: "linear",
                    repeat: Infinity,
                    times: [0, 0.49, 0.5, 0.99, 1],
                  }
            }
          />
          <span className="grid min-w-0 text-[clamp(1rem,4.2cqi,1.9375rem)] leading-tight tracking-[-0.013em] text-muted-foreground">
            <motion.span
              initial={false}
              className="col-start-1 row-start-1 truncate"
              animate={{
                opacity: on ? 0 : 1,
                y: on && !reduceMotion ? -8 : 0,
                filter: on && !reduceMotion ? "blur(3px)" : "blur(0px)",
              }}
              transition={{ duration: reduceMotion ? 0 : 0.32, delay, ease: glideEase }}
            >
              {placeholder}
            </motion.span>
            <motion.span
              initial={false}
              className="col-start-1 row-start-1 truncate"
              animate={{
                opacity: on ? 1 : 0,
                y: !on && !reduceMotion ? 8 : 0,
                filter: !on && !reduceMotion ? "blur(3px)" : "blur(0px)",
              }}
              transition={{
                duration: reduceMotion ? 0 : 0.38,
                delay: delay ? delay + 0.06 : 0,
                ease: glideEase,
              }}
            >
              {agentPlaceholder}
            </motion.span>
          </span>
        </div>
        <div className="mt-[clamp(1.25rem,6.2cqi,2.875rem)] flex w-(--ui-agmd-visible) items-center gap-[clamp(0.5rem,2.4cqi,1.125rem)]">
          <span className="ui-agmd__icon">
            <PlusIcon />
          </span>
          <span className="ui-agmd__icon">
            <ClipIcon />
          </span>
          <motion.span
            className="ui-agmd__pill relative inline-flex h-[clamp(2.125rem,7.2cqi,3.375rem)] min-w-0 items-center gap-[clamp(0.375rem,1.6cqi,0.75rem)] rounded-full px-[clamp(0.5rem,3cqi,1.5rem)] text-[clamp(0.875rem,3cqi,1.375rem)] font-semibold tracking-[-0.01em]"
            initial={false}
            animate={{
              color: on ? "var(--ui-agmd-on)" : "var(--ui-agmd-off)",
              backgroundColor: on ? "var(--ui-agmd-on-bg)" : "rgba(0,0,0,0)",
              boxShadow: on
                ? "inset 0 0 0 1.5px transparent"
                : "inset 0 0 0 1.5px var(--ui-agmd-pill-edge)",
              scale: hoverSequence && on ? [1, 0.95, 1] : 1,
            }}
            transition={{
              duration: reduceMotion ? 0 : 0.22,
              delay,
              scale: { duration: 0.34, delay: delay ? 0.64 : 0 },
            }}
          >
            <AgentMark id={agent} busy={on && !reduceMotion} delay={delay ? 0.9 : 0} />
            <span className="truncate">{label}</span>
            <motion.span
              className="ui-agmd__cursor pointer-events-none absolute top-[56%] right-3 z-2"
              initial={false}
              animate={{ x: on ? "0%" : "340%", y: on ? "0%" : "325%" }}
              transition={{ duration: hoverSequence ? 0.7 : 0, ease: glideEase }}
            >
              <motion.span
                className="block origin-[3px_1px] [&>svg]:block [&>svg]:h-[clamp(1.375rem,4.5cqi,2.125rem)] [&>svg]:w-[clamp(1.125rem,3.8cqi,1.75rem)] [&>svg]:overflow-visible [&>svg]:drop-shadow-md"
                initial={false}
                animate={{ scale: hoverSequence && on ? [1, 0.86, 1] : 1 }}
                transition={{ delay: delay ? 0.64 : 0, duration: 0.3 }}
              >
                <Cursor />
              </motion.span>
            </motion.span>
          </motion.span>
          <span className="ui-agmd__icon">
            <MicIcon />
          </span>
        </div>
      </div>
    </div>
  );
}
