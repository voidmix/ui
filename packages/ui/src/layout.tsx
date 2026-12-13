"use client";
import { isChineseLocale } from "./internal/locale";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "./lib/utils";
import { getEventTarget, getElementFromPoint } from "./lib/dom";
import { focus } from "./ui/control-styles";
import { useVoidmix } from "./ui/voidmix-provider";
import { Resizable, ResizableHandle, ResizablePanel } from "./components/resizable";
type Box = ComponentProps<"div">;
export function Stack({ horizontal, className, ...rest }: Box & { horizontal?: boolean }) {
  return (
    <div
      {...rest}
      className={cn(
        "flex min-w-0 gap-3",
        horizontal ? "flex-wrap items-center" : "flex-col",
        className,
      )}
    />
  );
}
export function Grid({ min = 240, style, className, ...rest }: Box & { min?: number }) {
  return (
    <div
      {...rest}
      style={{
        gridTemplateColumns: "repeat(auto-fit,minmax(min(100%," + min + "px),1fr))",
        ...style,
      }}
      className={cn("grid min-w-0 gap-4", className)}
    />
  );
}
export function Container({ className, ...rest }: Box) {
  return <div {...rest} className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6", className)} />;
}
export function AspectRatio({ ratio = 16 / 9, style, ...rest }: Box & { ratio?: number }) {
  return <div {...rest} style={{ aspectRatio: ratio, ...style }} />;
}
export function SplitPane({
  first,
  second,
  initial = 35,
  ...rest
}: ComponentProps<typeof Resizable> & { first: ReactNode; second: ReactNode; initial?: number }) {
  return (
    <Resizable {...rest}>
      <ResizablePanel defaultSize={initial}>{first}</ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel defaultSize={100 - initial}>{second}</ResizablePanel>
    </Resizable>
  );
}
type Navigation = Omit<ComponentProps<"nav">, "children"> & {
  label: string;
  items: readonly { id: string; label: string; icon?: ReactNode; href: string }[];
  active?: string;
};
export function NavigationMenu({ label, items, active, className, ...props }: Navigation) {
  return (
    <nav
      {...props}
      aria-label={label}
      className={cn("flex gap-1 overflow-auto text-sm", className)}
    >
      {items.map((item) => (
        <a
          className={cn(
            focus,
            "flex min-h-10 shrink-0 items-center gap-2 rounded-control px-3 text-muted-foreground hover:bg-muted focus-visible:outline-offset-[-2px] aria-[current=page]:bg-muted aria-[current=page]:font-medium aria-[current=page]:text-foreground",
          )}
          key={item.id}
          href={item.href}
          aria-current={active === item.id ? "page" : undefined}
        >
          {item.icon}
          {item.label}
        </a>
      ))}
    </nav>
  );
}
export function Sidebar({ className, ...props }: Navigation) {
  return <NavigationMenu {...props} className={cn("flex-col", className)} />;
}
export function Dock({ className, ...props }: Navigation) {
  return (
    <NavigationMenu
      {...props}
      className={cn(
        "mx-auto w-fit max-w-full rounded-panel border border-border bg-card p-1",
        className,
      )}
    />
  );
}
export function BottomNavigation({ className, ...props }: Navigation) {
  return (
    <NavigationMenu
      {...props}
      className={cn(
        "sticky bottom-0 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] [&>a]:flex-1 [&>a]:flex-col [&>a]:gap-1 [&>a]:py-2",
        className,
      )}
    />
  );
}
export function useShortcut(
  key: string,
  action: (event: KeyboardEvent) => void,
  { enabled = true, mod = true, shift = false, allowInput = false } = {},
) {
  useEffect(() => {
    if (!enabled) return;
    function handle(e: KeyboardEvent) {
      const el = getEventTarget(e);
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.isComposing ||
        e.altKey ||
        e.shiftKey !== shift ||
        (e.metaKey || e.ctrlKey) !== mod ||
        e.key.toLowerCase() !== key.toLowerCase()
      )
        return;
      if (
        !allowInput &&
        el instanceof Element &&
        el.closest(
          "input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox]",
        )
      )
        return;
      e.preventDefault();
      action(e);
    }
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [action, enabled, key, mod, shift, allowInput]);
}
export function moveItem<T>(items: readonly T[], from: number, to: number) {
  const next = items.slice();
  if (
    Number.isInteger(from) &&
    Number.isInteger(to) &&
    Math.min(from, to) >= 0 &&
    Math.max(from, to) < items.length
  )
    next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
export function Sortable<T>({
  items,
  getId,
  label,
  onChange,
  children,
}: {
  items: readonly T[];
  getId: (item: T) => string;
  label: (item: T) => string;
  onChange: (next: T[]) => void;
  children: (item: T) => ReactNode;
}) {
  const zh = isChineseLocale(useVoidmix().locale),
    list = useRef<HTMLOListElement>(null);
  const [over, mark] = useState(-1),
    [notice, say] = useState("");
  function move(i: number, to: number) {
    if (i === to || to < 0 || to >= items.length) return;
    onChange(moveItem(items, i, to));
    say(label(items[i]) + " " + (to + 1) + " / " + items.length);
  }
  return (
    <>
      <ol ref={list} className="divide-y divide-border">
        {items.map((item, i) => (
          <li
            key={getId(item)}
            data-sort={i}
            className={cn("flex min-w-0 items-center gap-2 py-1", i === over && "bg-muted")}
          >
            <button
              type="button"
              className={cn(
                focus,
                "grid size-10 shrink-0 touch-none cursor-grab place-items-center rounded-control text-muted-foreground hover:bg-muted",
              )}
              aria-label={(zh ? "排序 " : "Reorder ") + label(item)}
              aria-keyshortcuts="ArrowUp ArrowDown Home End"
              onKeyDown={(e) => {
                const target = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: items.length - 1 }[
                  e.key
                ];
                if (target !== undefined) {
                  e.preventDefault();
                  move(i, target);
                }
              }}
              onPointerDown={(e) => {
                if (e.button === 0 && e.isPrimary) e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const row = getElementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>(
                  "[data-sort]",
                );
                mark(row && row.parentElement === list.current ? Number(row.dataset.sort) : -1);
              }}
              onPointerUp={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) move(i, over);
                mark(-1);
              }}
              onLostPointerCapture={() => mark(-1)}
            >
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                {[4, 9, 14].flatMap((y) =>
                  [6, 12].map((x) => (
                    <circle key={x + "-" + y} cx={x} cy={y} r="1.4" fill="currentColor" />
                  )),
                )}
              </svg>
            </button>
            <div className="min-w-0 flex-1">{children(item)}</div>
          </li>
        ))}
      </ol>
      <span className="sr-only" role="status">
        {notice}
      </span>
    </>
  );
}
