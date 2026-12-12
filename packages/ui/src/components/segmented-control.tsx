"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Tabs } from "@base-ui/react/tabs";
import { motion, useReducedMotion } from "motion/react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { getEventTarget } from "../lib/dom";
import { cn } from "../lib/utils";
import { disabled as disabledStyles, focus, sizes, type Size } from "../ui/control-styles";
import { uniqueByValue } from "../ui/unique-by-value";

export type SegmentOption<T extends string = string> = {
  value: T;
  label?: ReactNode;
  icon?: ReactNode;
  count?: number | string;
  badge?: ReactNode;
  disabled?: boolean;
  ariaLabel?: string;
  controls?: string;
};

export type SegmentedControlProps<T extends string = string> = {
  options: SegmentOption<T>[];
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
  size?: Size;
  variant?: "tray" | "underline";
  fullWidth?: boolean;
  kind?: "radio" | "tabs";
  disabled?: boolean;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
};

export function SegmentedControl<T extends string = string>({
  options: rawOptions,
  value,
  defaultValue,
  onChange,
  size = "md",
  variant = "tray",
  fullWidth = false,
  kind = "radio",
  disabled = false,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
}: SegmentedControlProps<T>) {
  const options = uniqueByValue(rawOptions);
  const [selected, setSelected] = useState(
    defaultValue ?? options.find((option) => !option.disabled)?.value,
  );
  const current = value ?? selected ?? null;
  const id = useId();
  const reduceMotion = useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: number; start: number; last: T | null; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  function select(next: T) {
    if (
      next === current ||
      disabled ||
      !options.some((option) => option.value === next && !option.disabled)
    )
      return;
    if (value === undefined) setSelected(next);
    onChange?.(next);
  }

  useEffect(() => {
    const viewport = scroller.current;
    const option = viewport?.querySelector('[data-slot="segment-option"][data-selected]');
    if (!viewport || !option) return;
    const viewportBounds = viewport.getBoundingClientRect();
    const { left, right } = option.getBoundingClientRect();
    const delta =
      left < viewportBounds.left
        ? left - viewportBounds.left
        : Math.max(0, right - viewportBounds.right);
    if (delta) viewport.scrollBy({ left: delta, behavior: reduceMotion ? "instant" : "smooth" });
  }, [current, reduceMotion]);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    function updateEdges() {
      if (!element) return;
      const list = element.firstElementChild;
      if (!list) return;
      const viewport = element.getBoundingClientRect();
      const content = list.getBoundingClientRect();
      element.toggleAttribute("data-more-left", content.left < viewport.left - 1);
      element.toggleAttribute("data-more-right", content.right > viewport.right + 1);
    }
    const observer = new ResizeObserver(updateEdges);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    element.addEventListener("scroll", updateEdges, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", updateEdges);
    };
  }, [kind]);

  function move(event: PointerEvent<HTMLDivElement>) {
    const gesture = press.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    if (
      !gesture.moved &&
      Math.abs(gesture.start - event.clientX) < (event.pointerType === "touch" ? 8 : 3)
    )
      return;
    if (!gesture.moved) {
      gesture.moved = true;
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const target = [
      ...event.currentTarget.querySelectorAll<HTMLElement>('[data-slot="segment-option"]'),
    ].find((option) => {
      const { left, right } = option.getBoundingClientRect();
      return event.clientX >= left && event.clientX <= right;
    });
    const next = options.find((option) => option.value === target?.dataset.value);
    if (!next || next.disabled || next.value === gesture.last) return;
    gesture.last = next.value;
    select(next.value);
  }

  const groupProps = {
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-disabled": disabled || undefined,
    className: cn(
      "flex w-max min-w-full items-stretch gap-1",
      variant === "tray" ? "rounded-control bg-muted p-1" : "border-b border-border",
    ),
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      suppressClick.current = false;
      const target = getEventTarget(event.nativeEvent);
      if (disabled || event.button !== 0 || !(target instanceof Element)) return;
      const candidate = target.closest<HTMLElement>('[data-slot="segment-option"]');
      const option = options.find((entry) => entry.value === candidate?.dataset.value);
      if (!option || option.disabled || (event.pointerType === "touch" && option.value !== current))
        return;
      press.current = { id: event.pointerId, start: event.clientX, last: current, moved: false };
    },
    onPointerMove: move,
    onPointerUp() {
      press.current = null;
    },
    onPointerCancel() {
      press.current = null;
    },
    onLostPointerCapture() {
      press.current = null;
    },
    onClickCapture(event: MouseEvent<HTMLDivElement>) {
      if (!suppressClick.current || event.detail === 0) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };

  function getOptions() {
    return options.map((option) => {
      const active = option.value === current;
      const label = option.label ?? (option.icon ? null : option.value);
      const count =
        typeof option.count === "number" && Number.isFinite(option.count)
          ? option.count.toLocaleString("en-US")
          : typeof option.count === "string"
            ? option.count
            : null;
      const props = {
        "data-slot": "segment-option",
        "data-value": option.value,
        "data-selected": active || undefined,
        "aria-label": option.ariaLabel,
        disabled: disabled || option.disabled,
        value: option.value,
        className: cn(
          "relative isolate inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-control text-sm font-medium text-muted-foreground",
          sizes[size],
          active && "text-foreground",
          fullWidth && "flex-1",
          disabledStyles,
          focus,
        ),
      };
      const content = (
        <>
          {active && (
            <motion.span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute z-0",
                variant === "tray"
                  ? "inset-0 rounded-control bg-card"
                  : "inset-x-3 bottom-0 h-0.5 rounded-full bg-primary",
              )}
              layoutId={reduceMotion ? undefined : id}
              transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
            />
          )}
          {option.icon != null && (
            <span className="relative z-10 shrink-0 [&_svg]:size-4" aria-hidden="true">
              {option.icon}
            </span>
          )}
          {label != null && (
            <span className="relative z-10" dir="auto">
              {label}
            </span>
          )}
          {count != null && count !== "" && (
            <span className="relative z-10 rounded-full bg-muted px-1.5 text-xs tabular-nums">
              {count}
            </span>
          )}
          {option.badge}
        </>
      );
      return kind === "tabs" ? (
        <Tabs.Tab key={option.value} {...props} aria-controls={option.controls}>
          {content}
        </Tabs.Tab>
      ) : (
        <Radio.Root key={option.value} {...props} nativeButton render={<button type="button" />}>
          {content}
        </Radio.Root>
      );
    });
  }

  return (
    <div
      ref={scroller}
      className={cn(
        "no-scrollbar max-w-full overflow-x-auto overscroll-x-contain",
        "data-[more-left]:[--segment-left:16px] data-[more-right]:[--segment-right:16px] [mask-image:linear-gradient(to_right,transparent,#000_var(--segment-left,0px),#000_calc(100%-var(--segment-right,0px)),transparent)]",
        fullWidth ? "w-full" : "inline-block",
        className,
      )}
      data-slot="segmented-control"
      data-size={size}
      data-variant={variant}
      data-full={fullWidth || undefined}
      data-disabled={disabled || undefined}
    >
      {kind === "tabs" ? (
        <Tabs.Root
          value={current}
          onValueChange={(next) => {
            const option = options.find((entry) => entry.value === next);
            if (option) select(option.value);
          }}
        >
          <Tabs.List {...groupProps} activateOnFocus>
            {getOptions()}
          </Tabs.List>
        </Tabs.Root>
      ) : (
        <RadioGroup<T | null>
          {...groupProps}
          value={current}
          disabled={disabled}
          onValueChange={(next) => {
            if (next !== null) select(next);
          }}
        >
          {getOptions()}
        </RadioGroup>
      )}
    </div>
  );
}
