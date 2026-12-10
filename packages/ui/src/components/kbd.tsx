"use client";

import { useSyncExternalStore, type ComponentPropsWithRef } from "react";
import { cn } from "../lib/utils";

export type KbdPlatform = "mac" | "other";

export type KbdProps = ComponentPropsWithRef<"kbd"> & {
  keys?: string | readonly string[];
  size?: "sm" | "md";
  platform?: KbdPlatform;
};

export function Kbd({ keys, size = "sm", platform, className, children, ...rest }: KbdProps) {
  const detected = usePlatform();
  const os = platform === "mac" || platform === "other" ? platform : detected;
  const list =
    keys == null
      ? []
      : (typeof keys === "string" ? [keys] : [...keys]).filter(
          (k) => typeof k === "string" && k.trim() !== "",
        );
  const parts = list.map((k) => describe(k, os));

  if (!parts.length && (children == null || children === false || children === "")) return null;

  const isMd = size === "md";

  return (
    <kbd
      data-slot="kbd"
      data-size={isMd ? "md" : "sm"}
      data-os={os}
      className={cn(
        "relative m-0 inline-flex flex-none items-center justify-center align-middle font-sans leading-none font-medium tracking-[0.02em] whitespace-nowrap not-italic tabular-nums antialiased select-none",
        "bg-[color-mix(in_srgb,currentColor_7%,transparent)] shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,currentColor_6%,transparent)]",
        "dark:bg-[color-mix(in_srgb,currentColor_10%,transparent)] dark:shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,currentColor_8%,transparent)]",
        "forced-colors:border forced-colors:border-[CanvasText]",
        isMd
          ? "h-5 min-w-5 rounded-[5px] px-[5px] text-xs"
          : "h-4 min-w-4 rounded-[4px] px-1 text-[10.5px]",
        className,
      )}
      {...rest}
    >
      {parts.length ? (
        <>
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex items-center [direction:ltr] [unicode-bidi:isolate]",
              os === "other" ? "gap-[3px]" : "gap-px",
            )}
          >
            {parts.map((part, i) => (
              <span
                key={i}
                data-glyph={part.glyph ? "" : undefined}
                className={part.glyph ? "text-[1.1em]" : undefined}
              >
                {part.label}
              </span>
            ))}
          </span>
          <span className="sr-only">{parts.map((part) => part.spoken).join(" ")}</span>
        </>
      ) : (
        children
      )}
    </kbd>
  );
}

type Named = { mac: string; other: string; spoken: [mac: string, other: string]; glyph?: boolean };

const NAMED: Record<string, Named> = {
  mod: { mac: "⌘", other: "Ctrl", spoken: ["Command", "Control"], glyph: true },
  cmd: { mac: "⌘", other: "⌘", spoken: ["Command", "Command"], glyph: true },
  ctrl: { mac: "⌃", other: "Ctrl", spoken: ["Control", "Control"], glyph: true },
  alt: { mac: "⌥", other: "Alt", spoken: ["Option", "Alt"], glyph: true },
  shift: { mac: "⇧", other: "Shift", spoken: ["Shift", "Shift"], glyph: true },
  enter: { mac: "↵", other: "Enter", spoken: ["Return", "Enter"], glyph: true },
  esc: { mac: "Esc", other: "Esc", spoken: ["Escape", "Escape"] },
  tab: { mac: "Tab", other: "Tab", spoken: ["Tab", "Tab"] },
  space: { mac: "Space", other: "Space", spoken: ["Space", "Space"] },
  backspace: { mac: "⌫", other: "Backspace", spoken: ["Delete", "Backspace"], glyph: true },
  delete: { mac: "⌦", other: "Del", spoken: ["Forward delete", "Delete"], glyph: true },
  up: { mac: "↑", other: "↑", spoken: ["Up arrow", "Up arrow"], glyph: true },
  down: { mac: "↓", other: "↓", spoken: ["Down arrow", "Down arrow"], glyph: true },
  left: { mac: "←", other: "←", spoken: ["Left arrow", "Left arrow"], glyph: true },
  right: { mac: "→", other: "→", spoken: ["Right arrow", "Right arrow"], glyph: true },
  pageup: { mac: "PgUp", other: "PgUp", spoken: ["Page up", "Page up"] },
  pagedown: { mac: "PgDn", other: "PgDn", spoken: ["Page down", "Page down"] },
  home: { mac: "Home", other: "Home", spoken: ["Home", "Home"] },
  end: { mac: "End", other: "End", spoken: ["End", "End"] },
};

const ALIAS: Record<string, string> = {
  command: "cmd",
  meta: "cmd",
  "⌘": "cmd",
  control: "ctrl",
  option: "alt",
  opt: "alt",
  return: "enter",
  escape: "esc",
  del: "delete",
  arrowup: "up",
  arrowdown: "down",
  arrowleft: "left",
  arrowright: "right",
  pgup: "pageup",
  pgdn: "pagedown",
};

const SPOKEN: Record<string, string> = {
  ".": "Period",
  ",": "Comma",
  "/": "Slash",
  "\\": "Backslash",
  "?": "Question mark",
  "[": "Left bracket",
  "]": "Right bracket",
  "-": "Minus",
  "+": "Plus",
  "=": "Equals",
  ";": "Semicolon",
  "'": "Quote",
  "`": "Backtick",
};

const describe = (raw: string, os: KbdPlatform) => {
  const key = raw.trim();
  const id = ALIAS[key.toLowerCase()] ?? key.toLowerCase();
  const named = NAMED[id];
  if (named) {
    const mac = os === "mac";
    const label = mac ? named.mac : named.other;
    return { label, spoken: named.spoken[mac ? 0 : 1], glyph: !!named.glyph && label.length === 1 };
  }

  const label = key.length === 1 ? key.toUpperCase() : key;
  return { label, spoken: SPOKEN[key] ?? label, glyph: false };
};

const noop = () => () => {};
const isMac = () => {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad|ipod/i.test(
    nav.userAgentData?.platform || nav.platform || nav.userAgent || "",
  );
};

const usePlatform = (): KbdPlatform =>
  useSyncExternalStore(noop, isMac, () => false) ? "mac" : "other";
