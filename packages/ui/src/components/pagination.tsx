"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
} from "react";
import { getActiveElement } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { Select } from "./select";

export type PaginationProps = Omit<ComponentPropsWithRef<"nav">, "children" | "onChange"> & {
  page: number;
  onPageChange: (page: number) => void;
  total?: number;
  pageSize?: number;
  pageCount?: number;
  pageSizes?: number[];
  onPageSizeChange?: (pageSize: number) => void;
  siblings?: number;
  compact?: boolean;
  disabled?: boolean;
};

const fmt = new Intl.NumberFormat("en-US");

export function Pagination({
  page: pageProp,
  onPageChange,
  total,
  pageSize = 20,
  pageCount,
  pageSizes,
  onPageSizeChange,
  siblings = 1,
  compact = false,
  disabled = false,
  className,
  "aria-label": ariaLabel = "Pagination",
  ref,
  ...rest
}: PaginationProps) {
  const uid = useId();
  const size = Number.isFinite(pageSize) ? Math.max(1, Math.floor(pageSize)) : 1;
  const rows = total != null && Number.isFinite(total) ? Math.max(0, Math.floor(total)) : null;
  const count = Math.max(
    1,
    rows != null
      ? Math.ceil(rows / size)
      : Number.isFinite(pageCount)
        ? Math.floor(pageCount ?? 1)
        : 1,
  );
  const page = Math.min(count, Math.max(1, Math.floor(pageProp) || 1));
  const sib = Number.isFinite(siblings) ? Math.max(0, Math.floor(siblings)) : 0;

  const nav = useRef<HTMLElement | null>(null);
  const [tight, setTight] = useState(false);
  const tightAt = useRef(0);

  const sig = `${count}|${sib}|${compact}`;
  const [seen, setSeen] = useState(sig);
  if (seen !== sig) {
    setSeen(sig);
    setTight(false);
  }

  useLayoutEffect(() => {
    const el = nav.current;
    if (!el || tight || compact) return;
    if (el.scrollWidth > el.clientWidth + 1) {
      tightAt.current = el.clientWidth;
      setTight(true);
    }
  });

  useEffect(() => {
    const el = nav.current;
    if (!el || compact || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (el.scrollWidth > el.clientWidth + 1) {
        tightAt.current = el.clientWidth;
        setTight(true);
      } else if (el.clientWidth > tightAt.current + 1) {
        setTight(false);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [compact]);

  const follow = useRef(false);
  useLayoutEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    nav.current
      ?.querySelector<HTMLElement>(`[data-page="${page}"]`)
      ?.focus({ preventScroll: true });
  }, [page]);

  const go = (to: number, fromNumber = false) => {
    if (disabled) return;
    const next = Math.min(count, Math.max(1, to));
    if (next === page) return;
    follow.current = fromNumber && !!nav.current?.contains(getActiveElement());
    onPageChange(next);
  };

  const first = rows === 0 ? 0 : (page - 1) * size + 1;
  const last = rows == null ? 0 : Math.min(page * size, rows);
  const numbers = !compact && !tight;
  const sizes = pageSizes?.length
    ? [...new Set([...pageSizes, size])]
        .filter((s) => Number.isSafeInteger(s) && s > 0)
        .sort((a, b) => a - b)
    : null;
  const digits = fmt.format(count).length;

  const btnHeight = "h-7 [@media(pointer:coarse)]:h-9";
  const btnBase = cn(
    "relative inline-grid place-items-center m-0 rounded-control font-normal select-none cursor-pointer motion-safe:transition-[background-color,color] motion-safe:duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    btnHeight,
    disabled && "cursor-default",
  );
  const stepClass = cn(
    btnBase,
    "w-7 [@media(pointer:coarse)]:w-9 text-muted-foreground hover:not-aria-disabled:bg-muted/70 hover:not-aria-disabled:text-foreground [&_svg]:size-3.5",
    "aria-disabled:opacity-45 aria-disabled:shadow-none aria-disabled:cursor-default [&_svg]:block [&_svg]:shrink-0 [&_svg]:rtl:-scale-x-100",
  );
  const numClass = cn(
    btnBase,
    "px-[7px] text-muted-foreground",
    "hover:not-aria-disabled:bg-muted/70 hover:not-aria-disabled:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground aria-[current=page]:font-medium aria-[current=page]:cursor-default",
  );

  return (
    <nav
      {...rest}
      ref={(el) => {
        nav.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      data-slot="pagination"
      aria-label={ariaLabel}
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 min-w-0 text-[13.5px] leading-5 font-normal text-muted-foreground tabular-nums whitespace-nowrap antialiased [@media(pointer:coarse)]:text-[15px]",
        className,
      )}
      data-disabled={disabled || undefined}
      style={{ ...rest.style, "--pgn-digits": digits } as CSSProperties}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
        {sizes && (
          <div className={cn("inline-flex items-center gap-2", disabled && "opacity-50")}>
            <label htmlFor={`${uid}-size`}>Rows per page</label>
            <Select
              id={`${uid}-size`}
              value={String(size)}
              options={sizes.map((number) => ({
                value: String(number),
                label: fmt.format(number),
              }))}
              aria-label="Rows per page"
              disabled={disabled || !onPageSizeChange}
              size="sm"
              triggerClassName="h-7 w-auto gap-1.5 rounded-control px-2 text-xs tabular-nums"
              onChange={(value) => {
                const next = Number(value);
                onPageSizeChange?.(next);
                const keep = rows == null ? 1 : Math.floor(((page - 1) * size) / next) + 1;
                if (keep !== page) onPageChange(keep);
              }}
            />
          </div>
        )}
        <span className="text-foreground/85" aria-live="polite" aria-atomic="true">
          {rows != null ? (
            rows === 0 ? (
              "0 of 0"
            ) : (
              <>
                {fmt.format(first)}–{fmt.format(last)}{" "}
                <span className="text-muted-foreground">of</span> {fmt.format(rows)}
              </>
            )
          ) : (
            <>
              Page {fmt.format(page)} <span className="text-muted-foreground">of</span>{" "}
              {fmt.format(count)}
            </>
          )}
        </span>
      </div>

      <ul
        className={cn(
          "flex items-center gap-1 ms-auto my-0 p-0 list-none",
          disabled && "opacity-50",
        )}
      >
        <li className="flex">
          <button
            type="button"
            className={stepClass}
            aria-label="Previous page"
            disabled={disabled}
            aria-disabled={disabled || page <= 1 || undefined}
            onClick={() => go(page - 1)}
          >
            <ChevronIcon dir="left" />
          </button>
        </li>
        {numbers &&
          slots(page, count, sib).map((p, i) =>
            p === 0 ? (
              <li
                key={i}
                className={cn(
                  "grid place-items-center min-w-5 text-muted-foreground/65 select-none",
                  btnHeight,
                )}
                aria-hidden="true"
              >
                …
              </li>
            ) : (
              <li key={i} className="flex">
                <button
                  type="button"
                  className={numClass}
                  style={{
                    minWidth: "max(1.75rem, calc(var(--pgn-digits, 1) * 1ch + 14px))",
                  }}
                  data-page={p}
                  aria-label={`Page ${fmt.format(p)}`}
                  aria-current={p === page ? "page" : undefined}
                  disabled={disabled}
                  aria-disabled={disabled || undefined}
                  onClick={() => go(p, true)}
                >
                  {fmt.format(p)}
                </button>
              </li>
            ),
          )}
        <li className="flex">
          <button
            type="button"
            className={stepClass}
            aria-label="Next page"
            disabled={disabled}
            aria-disabled={disabled || page >= count || undefined}
            onClick={() => go(page + 1)}
          >
            <ChevronIcon dir="right" />
          </button>
        </li>
      </ul>
    </nav>
  );
}

function slots(page: number, count: number, sib: number): number[] {
  const n = 2 * sib + 5;
  const run = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (count <= n) return run(1, count);
  if (page - sib <= 3) return [...run(1, n - 2), 0, count];
  if (page + sib >= count - 2) return [1, 0, ...run(count - (n - 3), count)];
  return [1, 0, ...run(page - sib, page + sib), 0, count];
}

function ChevronIcon({ dir }: { dir: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      aria-hidden="true"
    >
      <path d={dir === "left" ? "M15 6s-6 4.42-6 6 6 6 6 6" : "M9 6s6 4.42 6 6-6 6-6 6"} />
    </svg>
  );
}
