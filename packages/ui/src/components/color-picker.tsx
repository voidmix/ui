"use client";

import { useControllable } from "../internal/use-controllable";
import { Popover as BasePopover } from "@animate-ui/react/primitives/base-ui/popover";
import {
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { cn } from "../lib/utils";
import { usePortalContainer } from "../ui/overlay-container";
import { animatedPanelOrigin, availableWidth } from "../ui/positioned-surface";

export type ColorPreset = string | { value: string; label: string };

type ValueProps = {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  alpha?: boolean;
  presets?: ColorPreset[];
};

export type ColorPickerPanelProps = Omit<
  ComponentPropsWithRef<"div">,
  "defaultValue" | "onChange" | "children"
> &
  ValueProps;

export type ColorPickerProps = Omit<
  ComponentPropsWithRef<"button">,
  "value" | "defaultValue" | "onChange" | "children" | "name"
> &
  ValueProps & {
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    label?: string;
    showValue?: boolean;
    size?: "sm" | "md";
    side?: "bottom" | "top";
    align?: "start" | "end";
    name?: string;
  };

const FALLBACK = "#0190fe";
const CHECKER_8 =
  "repeating-conic-gradient(color-mix(in srgb, var(--foreground) 12%, var(--card)) 0 25%, var(--card) 0 50%) 0 0 / 8px 8px";
const CHECKER_6 =
  "repeating-conic-gradient(color-mix(in srgb, var(--foreground) 12%, var(--card)) 0 25%, var(--card) 0 50%) 0 0 / 6px 6px";

export function ColorPicker({
  value: valueProp,
  defaultValue,
  onValueChange,
  alpha,
  presets,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  label = "Color",
  showValue = true,
  size = "md",
  side = "bottom",
  align = "start",
  name,
  className,
  disabled,
  ref,
  onClick,
  ...rest
}: ColorPickerProps) {
  const [value, setValue] = useControllable(valueProp, defaultValue ?? FALLBACK, onValueChange);
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
  const container = usePortalContainer();

  const scale = size === "sm" ? "sm" : "md";
  const rgba = parse(value);
  const shown = rgba ? format(rgba, false).toUpperCase() : value;
  const opacity = rgba && alpha && rgba.a < 1 ? `${Math.round(rgba.a * 100)}%` : null;
  const swatchColor = rgba ? paint(rgba) : value;

  return (
    <span
      data-slot="color-picker"
      data-size={scale}
      className={cn(
        "relative inline-flex min-w-0 align-middle font-sans text-[13px] leading-5 text-foreground antialiased",
        className,
      )}
    >
      <BasePopover.Root open={open} onOpenChange={(next) => setOpen(next)}>
        <BasePopover.Trigger
          nativeButton
          disabled={disabled}
          render={
            <button
              {...rest}
              ref={ref}
              type="button"
              data-slot="color-picker-trigger"
              data-bare={!showValue || undefined}
              onClick={
                onClick
                  ? (e) => {
                      onClick(e);
                      if (e.defaultPrevented && "preventBaseUIHandler" in e) {
                        (
                          e as typeof e & { preventBaseUIHandler?: () => void }
                        ).preventBaseUIHandler?.();
                      }
                    }
                  : undefined
              }
              className={cn(
                "m-0 inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-sm border border-border/80 bg-card font-sans text-foreground shadow-xs transition-[border-color,box-shadow,background-color] duration-140 [-webkit-tap-highlight-color:transparent] hover:enabled:border-input data-popup-open:border-input focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 forced-colors:border-[CanvasText] motion-reduce:transition-none",
                scale === "sm"
                  ? showValue
                    ? "h-6 ps-1 pe-2 [@media(pointer:coarse)]:h-8"
                    : "size-6 justify-center p-0 [@media(pointer:coarse)]:size-8"
                  : showValue
                    ? "h-7 ps-1.5 pe-2.5 [@media(pointer:coarse)]:h-9"
                    : "size-7 justify-center p-0 [@media(pointer:coarse)]:size-9",
              )}
            />
          }
        >
          <span
            data-slot="color-picker-swatch"
            className={cn(
              "flex-none shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.12)] dark:shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.16)]",
              scale === "sm" ? "size-3.5 rounded-[3px]" : "size-4 rounded-[4px]",
            )}
            style={{ background: `linear-gradient(${swatchColor}, ${swatchColor}), ${CHECKER_8}` }}
            aria-hidden="true"
          />
          <span
            data-slot="color-picker-value"
            className={
              showValue
                ? "min-w-0 truncate font-mono text-xs font-medium tracking-normal"
                : "sr-only"
            }
          >
            <span className="sr-only">{label}: </span>
            {shown}
            {opacity && <span className="text-muted-foreground"> {opacity}</span>}
          </span>
        </BasePopover.Trigger>

        <BasePopover.Portal container={container}>
          <BasePopover.Positioner
            side={side}
            align={align}
            sideOffset={6}
            collisionPadding={8}
            className="z-50"
          >
            <BasePopover.Popup
              data-slot="color-picker-popover"
              role="dialog"
              aria-label={label}
              initialFocus
              finalFocus
              className={cn(
                availableWidth,
                "box-border max-h-[min(var(--available-height),calc(100vh_-_1rem))] overflow-auto overscroll-contain rounded-panel border border-border bg-popover p-3 font-sans text-[13px] leading-5 text-popover-foreground antialiased shadow-float outline-none forced-colors:border-[CanvasText]",
                animatedPanelOrigin,
              )}
            >
              <Panel value={value} onChange={setValue} alpha={alpha} presets={presets} />
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
      {name && <input type="hidden" name={name} value={rgba ? format(rgba, !!alpha) : value} />}
    </span>
  );
}

export function ColorPickerPanel({
  value: valueProp,
  defaultValue,
  onValueChange,
  alpha,
  presets,
  className,
  ...rest
}: ColorPickerPanelProps) {
  const [value, setValue] = useControllable(valueProp, defaultValue ?? FALLBACK, onValueChange);
  return (
    <div
      {...rest}
      data-slot="color-picker-panel"
      className={cn(
        "relative block min-w-0 font-sans text-[13px] leading-5 text-foreground antialiased",
        className,
      )}
    >
      <Panel value={value} onChange={setValue} alpha={alpha} presets={presets} inline />
    </div>
  );
}

function Panel({
  value,
  onChange,
  alpha,
  presets,
  inline = false,
}: {
  value: string;
  onChange: (v: string) => void;
  alpha?: boolean;
  presets?: ColorPreset[];
  inline?: boolean;
}) {
  const [c, setC] = useState<Hsva>(() => toHsva(parse(value) ?? parse(FALLBACK)!, 0, alpha));
  const [seen, setSeen] = useState(value);
  const [draft, setDraft] = useState<string | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const hue = useRef<HTMLDivElement>(null);
  const opa = useRef<HTMLDivElement>(null);

  if (value !== seen) {
    setSeen(value);
    const p = parse(value);
    if (p && format(p, !!alpha) !== format(toRgba(c), !!alpha)) setC(toHsva(p, c.h, alpha, c.s));
  }

  const rgb = toRgba(c);
  const hex = format(rgb, !!alpha);
  const set = (next: Hsva) => {
    setC(next);
    const out = format(toRgba(next), !!alpha);
    if (out !== value) onChange(out);
  };

  const S = Math.round(c.s * 100);
  const V = Math.round(c.v * 100);
  const H = Math.round(c.h);
  const A = Math.round(c.a * 100);

  const currentColor = paint(rgb);
  const solidColor = paint({ ...rgb, a: 1 });
  const hueColor = `hsl(${H} 100% 50%)`;

  const list = (presets ?? []).map((p) =>
    typeof p === "string" ? { value: p, label: p.toUpperCase() } : p,
  );
  const picked = list.findIndex((p) => {
    const q = parse(p.value);
    return !!q && format(q, !!alpha) === hex;
  });

  const [bad, setBad] = useState(false);
  const commit = (t: string) => {
    const p = parse(t);
    if (p) set(toHsva(alpha ? p : { ...p, a: 1 }, c.h, alpha, c.s));
    return !!p;
  };

  const sliderTrackClass =
    "relative h-2.5 cursor-pointer touch-none select-none rounded-full shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.16)] forced-colors:border forced-colors:border-[CanvasText] [@media(pointer:coarse)]:h-3.5";
  const sliderKnobClass =
    "pointer-events-none absolute top-1/2 -mt-[7px] -ml-[7px] size-3.5 rounded-full shadow-[0_0_0_2px_#fff,0_0_0_2.5px_rgb(0_0_0/0.18),0_1px_4px_1px_rgb(0_0_0/0.24)] [left:calc(5px_+_(100%_-_10px)_*_var(--p))] forced-colors:outline-2 forced-colors:outline-[CanvasText] [@media(pointer:coarse)]:-mt-2.5 [@media(pointer:coarse)]:-ml-2.5 [@media(pointer:coarse)]:size-5 [@media(pointer:coarse)]:[left:calc(7px_+_(100%_-_14px)_*_var(--p))]";

  return (
    <div
      data-slot="color-picker-content"
      className={cn(
        "grid max-w-full gap-3 [@media(pointer:coarse)]:gap-3.5",
        inline ? "w-full" : "w-[232px]",
      )}
    >
      <div
        ref={area}
        data-slot="color-picker-area"
        className="relative h-[148px] cursor-crosshair touch-none select-none rounded-sm shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.16)] forced-colors:border forced-colors:border-[CanvasText] [@media(pointer:coarse)]:h-[168px]"
        style={{
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), ${hueColor}`,
        }}
        role="slider"
        tabIndex={0}
        dir="ltr"
        aria-label="Saturation and brightness"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={S}
        aria-valuetext={`Saturation ${S}%, brightness ${V}%`}
        {...drag(area, (x, y) => set({ ...c, s: x, v: 1 - y }), true)}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 1;
          const moves: Record<string, [number, number]> = {
            ArrowRight: [step, 0],
            ArrowLeft: [-step, 0],
            ArrowUp: [0, step],
            ArrowDown: [0, -step],
            PageUp: [0, 10],
            PageDown: [0, -10],
            Home: [-100, 0],
            End: [100, 0],
          };
          const m = moves[e.key];
          if (!m) return;
          e.preventDefault();
          set({ ...c, s: clamp(S + m[0], 0, 100) / 100, v: clamp(V + m[1], 0, 100) / 100 });
        }}
      >
        <span
          data-slot="color-picker-thumb"
          className="pointer-events-none absolute -mt-1.5 -ml-1.5 size-3 rounded-full shadow-[0_0_0_2px_#fff,0_0_0_2.5px_rgb(0_0_0/0.18),0_1px_4px_1px_rgb(0_0_0/0.24)] forced-colors:outline-2 forced-colors:outline-[CanvasText] [@media(pointer:coarse)]:-mt-2 [@media(pointer:coarse)]:-ml-2 [@media(pointer:coarse)]:size-4"
          style={{ left: `${c.s * 100}%`, top: `${(1 - c.v) * 100}%`, background: solidColor }}
        />
      </div>

      <div
        ref={hue}
        data-slot="color-picker-hue"
        className={sliderTrackClass}
        style={{
          background:
            "linear-gradient(to right, #f00 0%, #ff0 16.67%, #0f0 33.33%, #0ff 50%, #00f 66.67%, #f0f 83.33%, #f00 100%)",
        }}
        role="slider"
        tabIndex={0}
        dir="ltr"
        aria-label="Hue"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={H}
        aria-valuetext={`${H}°, ${hueName(H)}`}
        {...drag(hue, (x) => set({ ...c, h: x * 360 }))}
        onKeyDown={(e) => {
          const v = keyStep(e, H, 360);
          if (v != null) set({ ...c, h: v });
        }}
      >
        <span
          data-slot="color-picker-knob"
          className={sliderKnobClass}
          style={{ "--p": c.h / 360, background: hueColor } as CSSProperties}
        />
      </div>

      {alpha && (
        <div
          ref={opa}
          data-slot="color-picker-alpha"
          className={sliderTrackClass}
          style={{
            background: `linear-gradient(to right, transparent, ${solidColor}), ${CHECKER_8}`,
          }}
          role="slider"
          tabIndex={0}
          dir="ltr"
          aria-label="Opacity"
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={A}
          aria-valuetext={`${A}%`}
          {...drag(opa, (x) => set({ ...c, a: Math.round(x * 100) / 100 }))}
          onKeyDown={(e) => {
            const v = keyStep(e, A, 100);
            if (v != null) set({ ...c, a: v / 100 });
          }}
        >
          <span
            data-slot="color-picker-knob"
            className={sliderKnobClass}
            style={
              {
                "--p": c.a,
                background: `linear-gradient(${currentColor}, ${currentColor}), ${CHECKER_6}`,
              } as CSSProperties
            }
          />
        </div>
      )}

      <div data-slot="color-picker-fields" className="flex min-w-0 items-center gap-2">
        <span
          data-slot="color-picker-preview"
          className="size-7 flex-none rounded-sm shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.12)] dark:shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.16)] [@media(pointer:coarse)]:size-9"
          style={{ background: `linear-gradient(${currentColor}, ${currentColor}), ${CHECKER_8}` }}
          aria-hidden="true"
        />
        <label
          data-slot="color-picker-hex"
          data-invalid={bad || undefined}
          className={cn(
            "flex h-7 min-w-0 flex-1 cursor-text items-center gap-0.5 rounded-sm bg-card px-2 shadow-xs transition-[border-color,box-shadow] duration-140 forced-colors:border-[CanvasText] motion-reduce:transition-none [@media(pointer:coarse)]:h-9",
            bad
              ? "border border-destructive"
              : "border border-border/80 hover:border-input focus-within:border-foreground/35",
          )}
        >
          <span className="flex-none font-mono text-xs text-muted-foreground" aria-hidden="true">
            #
          </span>
          <input
            data-slot="color-picker-input"
            className="m-0 h-full w-0 min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-xs font-medium text-foreground outline-none [@media(pointer:coarse)]:text-base"
            value={draft ?? hex.slice(1).toUpperCase()}
            aria-label="Hex color"
            aria-invalid={bad || undefined}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            onChange={(e) => {
              const t = e.target.value;
              setDraft(t);
              setBad(false);
              if (COMPLETE.test(t.trim())) commit(t);
            }}
            onBlur={() => {
              if (draft != null) commit(draft);
              setDraft(null);
              setBad(false);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || draft == null) return;
              e.preventDefault();
              if (commit(draft)) setDraft(null);
              else setBad(true);
            }}
          />
        </label>
        {alpha && (
          <span className="w-9 flex-none text-end text-xs leading-4 text-muted-foreground tabular-nums">
            {A}%
          </span>
        )}
      </div>

      {list.length > 0 && (
        <div
          data-slot="color-picker-presets"
          className="flex flex-wrap gap-2 p-0.5 [@media(pointer:coarse)]:gap-2.5"
          role="radiogroup"
          aria-label="Presets"
        >
          {list.map((p, i) => {
            const isPicked = i === picked;
            return (
              <button
                key={`${p.value}-${i}`}
                type="button"
                role="radio"
                data-slot="color-picker-preset"
                aria-checked={isPicked}
                aria-label={p.label}
                title={p.label}
                tabIndex={i === (picked >= 0 ? picked : 0) ? 0 : -1}
                className="m-0 size-5 flex-none cursor-pointer rounded-full border-0 p-0 transition-[transform,box-shadow] duration-140 [transition-timing-function:var(--ui-ease)] [-webkit-tap-highlight-color:transparent] hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring forced-colors:aria-checked:outline-2 forced-colors:aria-checked:outline-offset-2 forced-colors:aria-checked:outline-[Highlight] motion-reduce:transition-none motion-reduce:hover:scale-100 [@media(pointer:coarse)]:size-7"
                style={{
                  background: `linear-gradient(${p.value}, ${p.value}), ${CHECKER_8}`,
                  boxShadow: isPicked
                    ? `inset 0 0 0 0.5px color-mix(in srgb, var(--foreground) 14%, transparent), 0 0 0 2px var(--popover), 0 0 0 3.5px ${p.value}`
                    : "inset 0 0 0 0.5px color-mix(in srgb, var(--foreground) 14%, transparent)",
                }}
                onClick={() => {
                  const q = parse(p.value);
                  if (q) set(toHsva(alpha ? q : { ...q, a: 1 }, c.h, alpha, c.s));
                }}
                onKeyDown={(e) => {
                  const back = getComputedStyle(e.currentTarget).direction === "rtl";
                  const d = {
                    ArrowRight: back ? -1 : 1,
                    ArrowDown: 1,
                    ArrowLeft: back ? 1 : -1,
                    ArrowUp: -1,
                  }[e.key];
                  const to =
                    e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? list.length - 1
                        : d != null
                          ? (i + d + list.length) % list.length
                          : null;
                  if (to == null) return;
                  e.preventDefault();
                  const next = e.currentTarget.parentElement?.children[to] as
                    | HTMLButtonElement
                    | undefined;
                  next?.focus();
                  next?.click();
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function drag(
  ref: { current: HTMLElement | null },
  to: (x: number, y: number) => void,
  area = false,
) {
  const at = (e: ReactPointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const inset = area ? 0 : r.height / 2;
    const x = clamp((e.clientX - r.left - inset) / Math.max(1, r.width - inset * 2), 0, 1);
    const y = clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1);
    to(x, y);
  };
  return {
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.button !== 0) return;
      ref.current?.setPointerCapture(e.pointerId);
      ref.current?.focus({ preventScroll: true });
      e.preventDefault();
      at(e);
    },
    onPointerMove: (e: ReactPointerEvent) => {
      if (ref.current?.hasPointerCapture(e.pointerId)) at(e);
    },
    onPointerUp: (e: ReactPointerEvent) => {
      if (ref.current?.hasPointerCapture(e.pointerId))
        ref.current.releasePointerCapture(e.pointerId);
    },
  };
}

function keyStep(e: ReactKeyboardEvent, now: number, max: number) {
  const step = e.shiftKey ? 10 : 1;
  const next: Record<string, number> = {
    ArrowRight: now + step,
    ArrowUp: now + step,
    ArrowLeft: now - step,
    ArrowDown: now - step,
    PageUp: now + 10,
    PageDown: now - 10,
    Home: 0,
    End: max,
  };
  if (!(e.key in next)) return null;
  e.preventDefault();
  return clamp(next[e.key], 0, max);
}

type Rgba = { r: number; g: number; b: number; a: number };
type Hsva = { h: number; s: number; v: number; a: number };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const hex2 = (n: number) =>
  Math.round(clamp(n, 0, 255))
    .toString(16)
    .padStart(2, "0");
const COMPLETE = /^(#?([0-9a-f]{6}|[0-9a-f]{8})|rgba?\(.*\))$/i;
const NUM = /^-?(\d+\.?\d*|\.\d+)%?$/;

function parse(input: string): Rgba | null {
  const s = String(input ?? "")
    .trim()
    .toLowerCase();
  const h = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s)?.[1];
  if (h) {
    const full = h.length <= 4 ? [...h].map((ch) => ch + ch).join("") : h;
    const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: full.length === 8 ? n(6) / 255 : 1 };
  }
  const body = /^rgba?\(([^)]*)\)$/.exec(s)?.[1];
  if (body == null) return null;
  const parts = body
    .trim()
    .split(/\s*[,/]\s*|\s+/)
    .filter(Boolean);
  if ((parts.length !== 3 && parts.length !== 4) || !parts.every((p) => NUM.test(p))) return null;
  const ch = (p: string) =>
    clamp(Math.round(p.endsWith("%") ? parseFloat(p) * 2.55 : parseFloat(p)), 0, 255);
  const a =
    parts[3] == null
      ? 1
      : clamp(parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]), 0, 1);
  return { r: ch(parts[0]), g: ch(parts[1]), b: ch(parts[2]), a };
}

const format = (c: Rgba, withAlpha: boolean) =>
  `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${withAlpha && c.a < 1 ? hex2(c.a * 255) : ""}`;
const paint = (c: Rgba) => `rgb(${Math.round(c.r)} ${Math.round(c.g)} ${Math.round(c.b)} / ${c.a})`;

function toRgba({ h, s, v, a }: Hsva): Rgba {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
  };
  return { r: f(5), g: f(3), b: f(1), a };
}

function toHsva({ r, g, b, a }: Rgba, keepH: number, alpha?: boolean, keepS = 0): Hsva {
  const R = r / 255;
  const G = g / 255;
  const B = b / 255;
  const max = Math.max(R, G, B);
  const d = max - Math.min(R, G, B);
  let h = keepH;
  if (d > 0) {
    h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s: max === 0 ? keepS : d / max, v: max, a: alpha ? a : 1 };
}

const hueName = (h: number) =>
  h < 15
    ? "red"
    : h < 45
      ? "orange"
      : h < 70
        ? "yellow"
        : h < 165
          ? "green"
          : h < 195
            ? "cyan"
            : h < 255
              ? "blue"
              : h < 290
                ? "purple"
                : h < 335
                  ? "pink"
                  : "red";
