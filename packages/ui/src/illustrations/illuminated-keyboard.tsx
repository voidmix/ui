"use client";

import "./illuminated-keyboard.css";
import { useEffect, useId, useRef } from "react";
import { COLOR, LIGHT, shapePath } from "../internal/gradient-path";

export type IlluminatedKeyboardProps = {
  prompts?: string[];

  placeholder?: string;

  onSubmit?: (text: string) => void;
  className?: string;

  label?: string;
};

type Key = [string, string, number, number, number, number, string];
const KEYS: Key[] = [
  ["Escape", "esc", 24, 24, 149, 56, "mod sm"],
  ["F1", "F1", 183, 24, 96, 56, "fkey"],
  ["F2", "F2", 289, 24, 96, 56, "fkey"],
  ["F3", "F3", 395, 24, 96, 56, "fkey"],
  ["F4", "F4", 501, 24, 96, 56, "fkey"],
  ["F5", "F5", 607, 24, 96, 56, "fkey"],
  ["F6", "F6", 713, 24, 96, 56, "fkey"],
  ["F7", "F7", 819, 24, 96, 56, "fkey"],
  ["F8", "F8", 925, 24, 96, 56, "fkey"],
  ["F9", "F9", 1031, 24, 96, 56, "fkey"],
  ["F10", "F10", 1137, 24, 96, 56, "fkey"],
  ["F11", "F11", 1243, 24, 96, 56, "fkey"],
  ["F12", "F12", 1349, 24, 96, 56, "fkey"],
  ["", "", 1455, 24, 96, 56, "touchid"],
  ["^", "^", 24, 90, 96, 96, ""],
  ["1", "1", 130, 90, 96, 96, ""],
  ["2", "2", 236, 90, 96, 96, ""],
  ["3", "3", 342, 90, 96, 96, ""],
  ["4", "4", 448, 90, 96, 96, ""],
  ["5", "5", 554, 90, 96, 96, ""],
  ["6", "6", 660, 90, 96, 96, ""],
  ["7", "7", 766, 90, 96, 96, ""],
  ["8", "8", 872, 90, 96, 96, ""],
  ["9", "9", 978, 90, 96, 96, ""],
  ["0", "0", 1084, 90, 96, 96, ""],
  ["\u00df", "\u00df", 1190, 90, 96, 96, ""],
  ["\u00b4", "\u00b4", 1296, 90, 96, 96, ""],
  ["Backspace", "\u232b", 1402, 90, 149, 96, "mod"],
  ["Tab", "\u21e5", 24, 196, 149, 96, "mod"],
  ["q", "q", 183, 196, 96, 96, ""],
  ["w", "w", 289, 196, 96, 96, ""],
  ["e", "e", 395, 196, 96, 96, ""],
  ["r", "r", 501, 196, 96, 96, ""],
  ["t", "t", 607, 196, 96, 96, ""],
  ["z", "z", 713, 196, 96, 96, ""],
  ["u", "u", 819, 196, 96, 96, ""],
  ["i", "i", 925, 196, 96, 96, ""],
  ["o", "o", 1031, 196, 96, 96, ""],
  ["p", "p", 1137, 196, 96, 96, ""],
  ["\u00fc", "\u00fc", 1243, 196, 96, 96, ""],
  ["+", "+", 1349, 196, 96, 96, ""],
  ["Enter", "\u21a9", 1455, 196, 96, 202, "mod enter"],
  ["CapsLock", "\u21ea", 24, 302, 149, 96, "mod"],
  ["a", "a", 183, 302, 96, 96, ""],
  ["s", "s", 289, 302, 96, 96, ""],
  ["d", "d", 395, 302, 96, 96, ""],
  ["f", "f", 501, 302, 96, 96, ""],
  ["g", "g", 607, 302, 96, 96, ""],
  ["h", "h", 713, 302, 96, 96, ""],
  ["j", "j", 819, 302, 96, 96, ""],
  ["k", "k", 925, 302, 96, 96, ""],
  ["l", "l", 1031, 302, 96, 96, ""],
  ["\u00f6", "\u00f6", 1137, 302, 96, 96, ""],
  ["\u00e4", "\u00e4", 1243, 302, 96, 96, ""],
  ["#", "#", 1349, 302, 96, 96, ""],
  ["ShiftLeft", "\u21e7", 24, 408, 122.5, 96, "mod"],
  ["", "<", 156.5, 408, 96, 96, ""],
  ["y", "y", 262.5, 408, 96, 96, ""],
  ["x", "x", 368.5, 408, 96, 96, ""],
  ["c", "c", 474.5, 408, 96, 96, ""],
  ["v", "v", 580.5, 408, 96, 96, ""],
  ["b", "b", 686.5, 408, 96, 96, ""],
  ["n", "n", 792.5, 408, 96, 96, ""],
  ["m", "m", 898.5, 408, 96, 96, ""],
  [",", ",", 1004.5, 408, 96, 96, ""],
  [".", ".", 1110.5, 408, 96, 96, ""],
  ["-", "-", 1216.5, 408, 96, 96, ""],
  ["ShiftRight", "\u21e7", 1322.5, 408, 228.5, 96, "mod"],
  ["Fn", "fn", 24, 514, 96, 96, "mod sm"],
  ["ControlLeft", "\u2303", 130, 514, 96, 96, "mod"],
  ["AltLeft", "\u2325", 236, 514, 96, 96, "mod"],
  ["MetaLeft", "\u2318", 342, 514, 122.5, 96, "mod"],
  ["Space", "", 474.5, 514, 520, 96, "space"],
  ["MetaRight", "\u2318", 1004.5, 514, 122.5, 96, "mod"],
  ["AltRight", "\u2325", 1137, 514, 96, 96, "mod"],
  ["ArrowLeft", "\u2190", 1243, 514, 96, 96, "mod arrow"],
  ["ArrowUp", "\u2191", 1349, 514, 96, 45.5, "mod arrow half"],
  ["ArrowDown", "\u2193", 1349, 564.5, 96, 45.5, "mod arrow half"],
  ["ArrowRight", "\u2192", 1455, 514, 96, 96, "mod arrow"],
];

const PERIOD = 6000;
const PEAK = 60;
const VALLEY = 45;

const COLOR_OFF = { x: 581.3, y: 461.7 };
const LIGHT_OFF = { x: 310.5, y: 676.5 };
const KB = { left: 312.5, width: 1575 };

function envelope(t: number) {
  const A = 160;
  const D = 1200;
  if (t < A) return Math.sin((Math.PI / 2) * (t / A));
  if (t < A + D) return 0.5 * (1 + Math.cos((Math.PI * (t - A)) / D));
  return -1;
}

const BY_CODE: Record<string, string> = {
  ShiftLeft: "ShiftLeft",
  ShiftRight: "ShiftRight",
  ControlLeft: "ControlLeft",
  ControlRight: "ControlLeft",
  AltLeft: "AltLeft",
  AltRight: "AltRight",
  MetaLeft: "MetaLeft",
  MetaRight: "MetaRight",
  OSLeft: "MetaLeft",
  OSRight: "MetaRight",
  Space: "Space",
  Backspace: "Backspace",
  Delete: "Backspace",
  Tab: "Tab",
  Enter: "Enter",
  NumpadEnter: "Enter",
  CapsLock: "CapsLock",
  Escape: "Escape",
  ArrowLeft: "ArrowLeft",
  ArrowRight: "ArrowRight",
  ArrowUp: "ArrowUp",
  ArrowDown: "ArrowDown",
};

const CODE_CHAR: Record<string, string> = {
  Minus: "ß",
  Equal: "´",
  BracketLeft: "ü",
  BracketRight: "+",
  Semicolon: "ö",
  Quote: "ä",
  Backslash: "#",
  Comma: ",",
  Period: ".",
  Slash: "-",
  Backquote: "^",
  IntlBackslash: "^",
  KeyY: "z",
  KeyZ: "y",
};
const KEY_IDS = new Set(KEYS.map((k) => k[0]).filter(Boolean));
function resolveKey(e: { code: string; key: string }) {
  if (BY_CODE[e.code]) return BY_CODE[e.code];
  if (/^F([1-9]|1[0-2])$/.test(e.code)) return e.code;
  if (e.key.length === 1 && KEY_IDS.has(e.key.toLowerCase())) return e.key.toLowerCase();
  if (/^Digit\d$/.test(e.code)) return e.code.slice(5);
  if (CODE_CHAR[e.code]) return CODE_CHAR[e.code];
  if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3).toLowerCase();
  return null;
}

const defaultPrompts = [
  "Find a quiet hike near Zermatt",
  "Plan a sunrise climb for Saturday",
  "What should I pack for two days?",
];

export function IlluminatedKeyboard({
  prompts = defaultPrompts,
  placeholder = "Ask AI anything...",
  onSubmit,
  className,
  label = "AI chat input above a glass keyboard and a moving colour gradient",
}: IlluminatedKeyboardProps) {
  const id = "ui-gk" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const color = useRef<SVGPathElement>(null);
  const light = useRef<SVGPathElement>(null);

  const latest = useRef({ prompts, onSubmit });
  latest.current = { prompts, onSubmit };

  useEffect(() => {
    const el = root.current;
    const field = input.current;
    const pathC = color.current;
    const pathL = light.current;
    if (!el || !field || !pathC || !pathL) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const svgC = pathC.ownerSVGElement!;
    const svgL = pathL.ownerSVGElement!;
    const composer = el.querySelector<HTMLElement>(".ui-gk-composer")!;
    const glowHard = el.querySelector<HTMLElement>(".ui-gk-glow--hard")!;
    const keyEls = new Map<string, HTMLElement>();
    el.querySelectorAll<HTMLElement>("[data-k]").forEach((k) => keyEls.set(k.dataset.k!, k));
    const unit = () => el.clientWidth / 2200;

    const NS = "http://www.w3.org/2000/svg";
    const bumps: { c: SVGEllipseElement; l: SVGEllipseElement; t0: number }[] = [];
    const addBump = (frameX: number) => {
      if (still) return;
      const c = document.createElementNS(NS, "ellipse");
      c.setAttribute("fill", `url(#${id}-floor)`);
      c.setAttribute("rx", "230");
      c.setAttribute("ry", "320");
      c.setAttribute("cx", String(frameX + COLOR_OFF.x));
      c.setAttribute("cy", String(1361.7 - COLOR_OFF.y));
      const l = document.createElementNS(NS, "ellipse");
      l.setAttribute("fill", "#fff");
      l.setAttribute("fill-opacity", "0.8");
      l.setAttribute("rx", "200");
      l.setAttribute("ry", "260");
      l.setAttribute("cx", String(frameX + LIGHT_OFF.x));
      l.setAttribute("cy", String(1401.7 - LIGHT_OFF.y));
      svgC.appendChild(c);
      svgL.appendChild(l);
      bumps.push({ c, l, t0: performance.now() });
      if (bumps.length > 14) {
        const b = bumps.shift()!;
        b.c.remove();
        b.l.remove();
      }
    };

    let frame = 0;
    let visible = false;
    let drawn = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);

      if (now - drawn < 32) return;
      drawn = now;
      const t = (now / PERIOD) * Math.PI * 2;
      pathC.setAttribute("d", shapePath(COLOR, t, PEAK, VALLEY));
      pathL.setAttribute("d", shapePath(LIGHT, t, PEAK, VALLEY));
      for (let i = bumps.length - 1; i >= 0; i--) {
        const b = bumps[i];
        const a = envelope(now - b.t0);
        if (a < 0) {
          b.c.remove();
          b.l.remove();
          bumps.splice(i, 1);
          continue;
        }

        b.c.setAttribute("cy", (1361.7 - a * 470 - COLOR_OFF.y).toFixed(1));
        b.l.setAttribute("cy", (1401.7 - a * 330 - LIGHT_OFF.y).toFixed(1));
      }
    };

    const swapPhase = () => {
      const a = glowHard
        .getAnimations({ subtree: true })
        .find((x) => (x as CSSAnimation).animationName === "ui-gk-swap");
      const ms = Number(a?.currentTime ?? 0);
      return (1 - Math.cos((2 * Math.PI * (ms % 6000)) / 6000)) / 2;
    };
    const flashGlow = (rel: number) => {
      if (still) return;
      const p = swapPhase();
      const pink = rel * (1 - p) + (1 - rel) * p;
      const g = Math.round(119 * (1 - pink));
      const b = Math.round(85 * pink);
      const s = unit();
      const hit = document.createElement("div");
      hit.className = "ui-gk-hit";
      hit.style.left = `${(578.36 + rel * 1037.79 - 170) * s}px`;
      hit.style.background = `radial-gradient(closest-side, rgba(255,${g},${b},.95), rgba(255,${g},${b},0))`;
      composer.insertBefore(hit, glowHard);
      hit.animate(
        [
          { opacity: 0, transform: "scale(.8, 1)", filter: `blur(${14 * s}px)` },
          {
            opacity: 0.6,
            transform: `translateY(${-2 * s}px) scale(1.1, 1.35)`,
            filter: `blur(${22 * s}px)`,
            offset: 0.15,
          },
          { opacity: 0, transform: "scale(1.2, 1.15)", filter: `blur(${30 * s}px)` },
        ],
        { duration: 1100, easing: "ease-out" },
      ).onfinish = () => hit.remove();
    };

    const downAt = new Map<string, number>();
    const press = (k: string) => {
      const key = keyEls.get(k);
      if (!key) return;
      key.setAttribute("data-down", "");
      downAt.set(k, performance.now());
    };
    const release = (k: string) => {
      const key = keyEls.get(k);
      if (!key) return;
      const wait = Math.max(0, 150 - (performance.now() - (downAt.get(k) ?? 0)));
      downAt.delete(k);
      window.setTimeout(() => {
        if (!downAt.has(k)) key.removeAttribute("data-down");
      }, wait);
    };
    const releaseAll = () => [...downAt.keys()].forEach(release);
    const surge = (k: string) => {
      const key = keyEls.get(k);
      if (!key || !visible) return;
      const rel = Math.min(
        1,
        Math.max(0, (key.offsetLeft + key.offsetWidth / 2) / (KB.width * unit())),
      );
      addBump(120 + rel * 1960);
      flashGlow(rel);
    };
    const submit = () => {
      const text = field.value.trim();
      if (text) latest.current.onSubmit?.(text);
      field.value = "";
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };

    let userTook = false;
    const onDown = (e: KeyboardEvent) => {
      if (e.isTrusted) userTook = true;
      const k = resolveKey(e);
      if (k) press(k);
      if (k && !e.repeat) surge(k);
      if (e.key === "Enter") {
        e.preventDefault();
        submit();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const k = resolveKey(e);
      if (k) release(k);

      if (k === "MetaLeft" || k === "MetaRight") releaseAll();
    };
    const takeOver = () => {
      userTook = true;
    };
    field.addEventListener("keydown", onDown);
    field.addEventListener("keyup", onUp);
    field.addEventListener("blur", releaseAll);
    field.addEventListener("focus", takeOver);

    let alive = true;
    const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
    const rand = (min: number, max: number) => min + Math.random() * (max - min);
    const stop = () => !alive || userTook;
    const set = (v: string) => {
      field.value = v;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const tap = async (k: string, hold = rand(130, 180)) => {
      press(k);
      surge(k);
      await sleep(hold);
      release(k);
    };
    const typeChar = async (ch: string) => {
      if (ch === " ") {
        await tap("Space");
        set(field.value + " ");
        return;
      }
      const lower = ch.toLowerCase();
      if (!KEY_IDS.has(lower)) {
        set(field.value + ch);
        return;
      }
      if (ch !== lower) {
        press("ShiftLeft");
        await sleep(rand(60, 90));
        press(lower);
        surge(lower);
        set(field.value + ch);
        await sleep(rand(130, 170));
        release(lower);
        await sleep(60);
        release("ShiftLeft");
        return;
      }
      press(lower);
      surge(lower);
      set(field.value + ch);
      await sleep(rand(130, 180));
      release(lower);
    };
    const runDemo = async () => {
      await sleep(1700);
      for (let round = 0; !stop(); round++) {
        const list = latest.current.prompts;
        if (!list.length) return;
        const text = list[round % list.length];

        const typoAt = round === 0 ? Math.min(text.length - 1, text.indexOf(" ") + 4 || 4) : -1;
        for (let i = 0; i < text.length; i++) {
          if (stop()) return;
          if (i === typoAt) {
            await typeChar("w");
            await sleep(rand(320, 420));
            await tap("Backspace");
            set(field.value.slice(0, -1));
            await sleep(rand(160, 220));
          }
          await typeChar(text[i]);
          await sleep(text[i] === " " ? rand(220, 380) : rand(110, 260));
        }
        await sleep(1600);
        if (stop()) return;
        await tap("Enter");
        submit();
        await sleep(1100);
      }
    };

    const start = () => {
      el.setAttribute("data-in", "");
      if (!still) void runDemo();
    };
    let started = false;
    const io =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([e]) => {
            visible = e.isIntersecting;
            cancelAnimationFrame(frame);
            el.toggleAttribute("data-paused", !visible);
            if (!visible) return;
            if (!started) {
              started = true;
              start();
            }
            if (!still) frame = requestAnimationFrame(tick);
          });
    if (io) io.observe(el);
    else {
      visible = true;
      started = true;
      start();
      if (!still) frame = requestAnimationFrame(tick);
    }

    return () => {
      alive = false;
      io?.disconnect();
      cancelAnimationFrame(frame);
      field.removeEventListener("keydown", onDown);
      field.removeEventListener("keyup", onUp);
      field.removeEventListener("blur", releaseAll);
      field.removeEventListener("focus", takeOver);
      bumps.forEach((b) => {
        b.c.remove();
        b.l.remove();
      });
    };
  }, [id]);

  return (
    <div
      ref={root}
      className={[
        "ui-gk [container-type:inline-size] w-full [font-family:inherit] cursor-text",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      role="group"
      aria-label={label}

      onPointerDown={(e) => {
        if (e.target !== input.current) {
          e.preventDefault();
          input.current?.focus();
        }
      }}
    >
      <div className={"ui-gk-frame relative overflow-hidden isolate"}>
        <div className="ui-gk-floor ui-gk-floor--color" aria-hidden="true">
          <div className={"ui-gk-bleed absolute"}>
            <svg viewBox="0 0 3447.1 1514.1" preserveAspectRatio="none">
              <defs>
                <linearGradient
                  id={`${id}-floor`}
                  x1="1723.8"
                  y1="423.3"
                  x2="1723.8"
                  y2="894.3"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor="#FF7700" />
                  <stop offset="0.302885" stopColor="#FF0055" />
                  <stop offset="0.673077" stopColor="#0073FF" />
                </linearGradient>
              </defs>
              <path ref={color} d={shapePath(COLOR, 0, PEAK, VALLEY)} fill={`url(#${id}-floor)`} />
            </svg>
          </div>
        </div>
        <div className="ui-gk-floor ui-gk-floor--light" aria-hidden="true">
          <div className={"ui-gk-bleed absolute"}>
            <svg viewBox="0 0 2904.96 1275.97" preserveAspectRatio="none">
              <path
                ref={light}
                d={shapePath(LIGHT, 0, PEAK, VALLEY)}
                fill="#fff"
                fillOpacity="0.8"
              />
            </svg>
          </div>
        </div>

        <div className={"ui-gk-composer inset-0"}>
          <div
            className={
              "ui-gk-glow [left:calc(578.36_*_var(--ui-gk-u))] [top:calc(230_*_var(--ui-gk-u))] [width:calc(1037.79_*_var(--ui-gk-u))] [height:calc(152.94_*_var(--ui-gk-u))] [border-radius:calc(163.86_*_var(--ui-gk-u))] ui-gk-glow--soft"
            }
            aria-hidden="true"
          />
          <div className={"ui-gk-glow-mid"} aria-hidden="true" />
          <div
            className={
              "ui-gk-glow [left:calc(578.36_*_var(--ui-gk-u))] [top:calc(230_*_var(--ui-gk-u))] [width:calc(1037.79_*_var(--ui-gk-u))] [height:calc(152.94_*_var(--ui-gk-u))] [border-radius:calc(163.86_*_var(--ui-gk-u))] ui-gk-glow--hard"
            }
            aria-hidden="true"
          />
          <div className={"ui-gk-ring"} aria-hidden="true" />
          <div className={"ui-gk-input flex items-center"}>
            <div
              className={"ui-gk-glass absolute inset-0 [border-radius:inherit] pointer-events-none"}
              aria-hidden="true"
            />
            <svg
              className={"ui-gk-orb relative flex-none"}
              viewBox="0 0 95.5862 95.5862"
              aria-hidden="true"
            >
              <defs>
                <radialGradient
                  id={`${id}-orb`}
                  cx="0"
                  cy="0"
                  r="1"
                  gradientUnits="userSpaceOnUse"
                  gradientTransform="translate(47.7931 9.55862) rotate(90) scale(86.0276)"
                >
                  <stop offset="0.221154" stopColor="#FF7700" />
                  <stop offset="1" stopColor="#FF2A91" />
                </radialGradient>
                <filter
                  id={`${id}-orb-glow`}
                  x="0"
                  y="0"
                  width="95.5862"
                  height="95.5862"
                  filterUnits="userSpaceOnUse"
                  colorInterpolationFilters="sRGB"
                >
                  <feColorMatrix
                    in="SourceAlpha"
                    type="matrix"
                    values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
                    result="alpha"
                  />
                  <feGaussianBlur stdDeviation="21.3703" />
                  <feComposite in2="alpha" operator="arithmetic" k2="-1" k3="1" />
                  <feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0" />
                  <feBlend mode="normal" in2="SourceGraphic" />
                </filter>
              </defs>
              <circle
                cx="47.7931"
                cy="47.7931"
                r="47.7931"
                fill={`url(#${id}-orb)`}
                filter={`url(#${id}-orb-glow)`}
              />
            </svg>
            <span className={"ui-gk-field relative flex-1 flex items-center min-w-0"}>
              <span className={"ui-gk-caret flex-none"} aria-hidden="true" />
              <input
                ref={input}
                className={"ui-gk-prompt flex-1 min-w-0 m-0 p-0 border-0 bg-transparent"}
                type="text"
                placeholder={placeholder}
                aria-label={placeholder}
                autoComplete="off"
                spellCheck={false}
              />
            </span>
            <div
              className={
                "ui-gk-glass absolute inset-0 [border-radius:inherit] pointer-events-none ui-gk-glass--inner"
              }
              aria-hidden="true"
            />
          </div>
        </div>

        <div className={"ui-gk-keyboard"} aria-hidden="true">
          {KEYS.map(([k, legend, left, top, width, height, cls], i) => (
            <span
              key={i}
              className={[
                "ui-gk-key absolute flex items-center justify-center leading-[1] select-none",
                ...cls
                  .split(" ")
                  .filter(Boolean)
                  .map((c) => `ui-gk-key--${c}`),
              ].join(" ")}
              data-k={k || undefined}
              style={{ left: u(left), top: u(top), width: u(width), height: u(height) }}
            >
              {legend}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function u(n: number) {
  return `calc(${n} * var(--ui-gk-u))`;
}
