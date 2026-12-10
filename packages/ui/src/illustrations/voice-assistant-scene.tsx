"use client";

import "./voice-assistant-scene.css";
import { useEffect, useRef, type CSSProperties } from "react";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type VoiceAssistantSceneState = "idle" | "listening" | "thinking" | "speaking";

export type VoiceAssistantSceneProps = {
  state?: VoiceAssistantSceneState;

  level?: number;

  size?: number;

  dots?: number;

  accent?: string;

  label?: boolean | Partial<Record<VoiceAssistantSceneState, string>>;

  interactive?: boolean;

  onPress?: () => void;
  className?: string;
  style?: CSSProperties;
};

const LABELS: Record<VoiceAssistantSceneState, string> = {
  idle: "Tap to speak",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
};
const STATES: VoiceAssistantSceneState[] = ["idle", "listening", "thinking", "speaking"];

const SPIN: Record<VoiceAssistantSceneState, number> = {
  idle: 0.16,
  listening: 0.3,
  thinking: 1.9,
  speaking: 0.42,
};

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

function toRgb(color: string, probe: HTMLElement): [number, number, number] {
  probe.style.color = color;
  const m = getComputedStyle(probe).color.match(/[\d.]+/g);
  return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : [23, 23, 23];
}

export function VoiceAssistantScene({
  state = "idle",
  level,
  size = 220,
  dots = 520,
  accent,
  label = true,
  interactive = true,
  onPress,
  className,
  style,
}: VoiceAssistantSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const live = useRef({ state, level, interactive });
  live.current = { state, level, interactive };

  const redraw = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const count = Math.max(60, Math.round(dots));
    const points = new Float32Array(count * 3);
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      points[i * 3] = Math.cos(golden * i) * r;
      points[i * 3 + 1] = y;
      points[i * 3 + 2] = Math.sin(golden * i) * r;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    const probe = document.createElement("span");
    probe.style.display = "none";
    canvas.parentElement?.appendChild(probe);
    let ink: [number, number, number] = [23, 23, 23];
    let tint: [number, number, number] = [47, 107, 255];
    const readColors = () => {
      const cs = getComputedStyle(canvas);
      ink = toRgb(cs.color, probe);
      tint = toRgb(cs.getPropertyValue("--ui-vo-accent").trim() || "#2f6bff", probe);
    };
    readColors();

    const weight: Record<VoiceAssistantSceneState, number> = {
      idle: 0,
      listening: 0,
      thinking: 0,
      speaking: 0,
    };
    weight[live.current.state] = 1;
    let angle = 0;
    let shownLevel = 0;
    const pointer = { x: 0, y: 0, on: false, strength: 0 };
    let last = performance.now();
    let frame = 0;
    let frames = 0;
    let visible = true;
    const still = reduced();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      const cur = live.current;
      if (++frames % 30 === 0) readColors();

      let spin = 0;
      for (const s of STATES) {
        weight[s] += ((s === cur.state ? 1 : 0) - weight[s]) * Math.min(1, dt * 5);
        spin += weight[s] * SPIN[s];
      }
      angle += spin * dt;

      const fake =
        cur.state === "listening"
          ? clamp(
              0.35 +
                0.35 * Math.sin(t * 2.1) * Math.sin(t * 5.3) +
                0.3 * Math.sin(t * 9.7 + 1) * Math.sin(t * 0.9),
            )
          : clamp(0.3 + 0.7 * Math.abs(Math.sin(t * 4.1)) * (0.5 + 0.5 * Math.sin(t * 1.3 + 2)));
      const target = cur.level !== undefined ? clamp(cur.level) : fake;
      shownLevel += (target - shownLevel) * Math.min(1, dt * 12);
      pointer.strength +=
        ((pointer.on && cur.interactive ? 1 : 0) - pointer.strength) * Math.min(1, dt * 8);

      const w = size;
      const c = w / 2;
      const R = w * 0.32;
      const tilt = 0.32 + weight.thinking * 0.55;
      const sinT = Math.sin(tilt);
      const cosT = Math.cos(tilt);
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);
      const reach = w * 0.2;
      const base = Math.max(0.9, w / 190);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, w);

      const glow =
        (weight.listening + weight.speaking) * shownLevel * 0.16 + weight.thinking * 0.05;
      if (glow > 0.004) {
        const g = ctx.createRadialGradient(c, c, R * 0.2, c, c, R * 1.55);
        g.addColorStop(0, `rgba(${tint[0]}, ${tint[1]}, ${tint[2]}, ${glow})`);
        g.addColorStop(1, `rgba(${tint[0]}, ${tint[1]}, ${tint[2]}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, w);
      }

      for (let i = 0; i < count; i++) {
        const bx = points[i * 3];
        const by = points[i * 3 + 1];
        const bz = points[i * 3 + 2];

        const noise =
          (Math.sin(bx * 3.1 + t * 2.3) +
            Math.sin(by * 4.3 - t * 1.7) +
            Math.sin(bz * 5.2 + t * 2.9)) /
          3;
        const breathe = weight.idle * 0.022 * Math.sin(t * 1.3 + by * 2);
        const hear = weight.listening * shownLevel * 0.3 * Math.max(0, noise) ** 1.4;
        const speak = weight.speaking * shownLevel * 0.13 * Math.sin(by * 7.5 - t * 7);
        const out = breathe + hear + speak;
        let x = bx * (1 + out);
        let y = by * (1 + out);
        let z = bz * (1 + out);

        let scan = 0;

        let keep = 1;
        if (weight.thinking > 0.001) {
          const len = Math.hypot(bx, bz) || 1;
          const wobble = 1 + 0.035 * Math.sin(t * 3 + i * 0.7);
          const k = weight.thinking;
          x += ((bx / len) * wobble - x) * k;
          y += (by * 0.2 - y) * k;
          keep = 1 - k * (1 - clamp((Math.hypot(bx, bz) - 0.25) * 2.2));
          z += ((bz / len) * wobble - z) * k;

          const a = Math.atan2(bz, bx) + angle;
          scan = k * Math.max(0, Math.cos(a - t * 2.2)) ** 6;
        }

        const rx = x * cosA + z * sinA;
        const rz = -x * sinA + z * cosA;
        const ry = y * cosT - rz * sinT;
        const depth = y * sinT + rz * cosT;

        const persp = 3.4 / (3.4 - depth);
        let sx = c + rx * R * persp;
        let sy = c + ry * R * persp;

        if (pointer.strength > 0.01) {
          const dx = sx - pointer.x;
          const dy = sy - pointer.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < reach) {
            const push = (1 - d / reach) ** 2 * w * 0.07 * pointer.strength;
            sx += (dx / d) * push;
            sy += (dy / d) * push;
          }
        }

        const front = (depth + 1.3) / 2.6;
        const active = clamp(Math.abs(hear + speak) * 9 + scan);
        const radius = base * (0.55 + 0.75 * front) * persp * (1 + active * 0.5);
        const alpha = clamp(0.12 + 0.88 * front ** 1.6 + active * 0.3) * keep;
        if (alpha < 0.01) continue;
        const r = Math.round(ink[0] + (tint[0] - ink[0]) * active);
        const g = Math.round(ink[1] + (tint[1] - ink[1]) * active);
        const b = Math.round(ink[2] + (tint[2] - ink[2]) * active);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!still && visible) frame = requestAnimationFrame(draw);
    };

    redraw.current = () => {
      if (!still) return;
      for (const s of STATES) weight[s] = s === live.current.state ? 1 : 0;
      shownLevel = live.current.level ?? 0.6;
      last = performance.now();
      draw(last);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const io =
      "IntersectionObserver" in window
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting && !document.hidden;
            if (visible) start();
          })
        : null;
    io?.observe(canvas);
    const onVisibility = () => {
      visible = !document.hidden;
      if (visible) start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    start();

    const move = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();

      const k = size / (box.width || size);
      pointer.x = (e.clientX - box.left) * k;
      pointer.y = (e.clientY - box.top) * k;
      pointer.on = e.pointerType === "mouse";
    };
    const leave = () => (pointer.on = false);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", leave);

    return () => {
      cancelAnimationFrame(frame);
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
      probe.remove();
    };
  }, [size, dots]);

  useEffect(() => redraw.current(), [state, level]);

  const text =
    label === false ? null : { ...LABELS, ...(typeof label === "object" ? label : {}) }[state];
  const vars = {
    ...style,
    ["--ui-vo-size" as string]: `${size}px`,
    ...(accent ? { ["--ui-vo-accent" as string]: accent } : {}),
  };
  const body = (
    <>
      <canvas ref={canvasRef} className={"ui-vo__canvas block"} aria-hidden="true" />
      {text !== null && (
        <span
          className={
            "ui-vo__label h-5 overflow-hidden text-[13px] font-medium leading-5 whitespace-nowrap"
          }
          aria-live="polite"
        >
          <span key={state}>
            {text}
            {state !== "idle" && (
              <span className={"ui-vo__dots inline-flex gap-0.5 ml-0.5"} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            )}
          </span>
        </span>
      )}
    </>
  );

  return (
    <>
      {onPress ? (
        <button
          type="button"
          className={["ui-vo inline-grid gap-0.5 m-0 p-0 border-0 bg-transparent", className]
            .filter(Boolean)
            .join(" ")}
          data-state={state}
          style={vars}
          aria-label={text ? undefined : `Voice assistant: ${LABELS[state]}`}
          onClick={onPress}
        >
          {body}
        </button>
      ) : (
        <div
          className={["ui-vo inline-grid gap-0.5 m-0 p-0 border-0 bg-transparent", className]
            .filter(Boolean)
            .join(" ")}
          data-state={state}
          style={vars}
          role="img"
          aria-label={`Voice assistant: ${text ?? LABELS[state]}`}
        >
          {body}
        </div>
      )}
    </>
  );
}
