"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { getActiveElement } from "../lib/dom";
import { cn } from "../lib/utils";

export type TreeNode = {
  id: string;
  label: string;
  icon?: ReactNode;
  openIcon?: ReactNode;
  meta?: ReactNode;
  disabled?: boolean;
  children?: TreeNode[];
};

export type TreeViewProps = {
  items: TreeNode[];
  expanded?: string[];
  defaultExpanded?: string[];
  onExpandedChange?: (expanded: string[]) => void;
  selected?: string | null;
  defaultSelected?: string | null;
  onSelect?: (id: string, node: TreeNode) => void;
  guides?: boolean;
  emptyText?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
};

type Entry = {
  node: TreeNode;
  id: string;
  n: number;
  depth: number;
  parent: string | null;
  pos: number;
  size: number;
  kids: Entry[] | null;
};

export function TreeView({
  items,
  expanded: expandedProp,
  defaultExpanded,
  onExpandedChange,
  selected: selectedProp,
  defaultSelected = null,
  onSelect,
  guides = true,
  emptyText = "Empty",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  className,
}: TreeViewProps) {
  const uid = useId();
  const root = useRef<HTMLUListElement>(null);
  const els = useRef(new Map<string, HTMLLIElement>());

  const { roots, byId } = useMemo(() => normalize(items), [items]);

  const [innerOpen, setInnerOpen] = useState<string[]>(() =>
    Array.isArray(defaultExpanded) ? defaultExpanded : [],
  );
  const openList =
    expandedProp !== undefined ? (Array.isArray(expandedProp) ? expandedProp : []) : innerOpen;
  const open = useMemo(() => new Set(openList.map(String)), [openList]);

  const [innerSel, setInnerSel] = useState<string | null>(defaultSelected);
  const selected = selectedProp !== undefined ? selectedProp : innerSel;

  const [focused, setFocused] = useState<string | null>(null);
  const seen = useRef(new Set<string>());

  const visible = useMemo(() => {
    const out: Entry[] = [];
    const walk = (list: Entry[]) => {
      for (const e of list) {
        out.push(e);
        if (e.kids && open.has(e.id)) walk(e.kids);
      }
    };
    walk(roots);
    return out;
  }, [roots, open]);
  const nav = visible.filter((e) => !e.node.disabled);

  const setOpen = (id: string, to: boolean) => {
    if (open.has(id) === to) return;
    const next = to ? [...openList, id] : openList.filter((x) => String(x) !== id);
    if (expandedProp === undefined) setInnerOpen(next);
    onExpandedChange?.(next);
  };
  const openMany = (ids: string[]) => {
    const add = ids.filter((id) => !open.has(id));
    if (!add.length) return;
    const next = [...openList, ...add];
    if (expandedProp === undefined) setInnerOpen(next);
    onExpandedChange?.(next);
  };
  const select = (e: Entry) => {
    if (e.node.disabled) return;
    if (selectedProp === undefined) setInnerSel(e.id);
    onSelect?.(e.id, e.node);
  };
  const focusId = (id: string | undefined) => {
    if (id) els.current.get(id)?.focus();
  };

  const stop = (nav.find((e) => e.id === focused) ?? nav.find((e) => e.id === selected) ?? nav[0])
    ?.id;

  useEffect(() => {
    const active = getActiveElement(root.current?.ownerDocument);
    if (
      !(active instanceof HTMLElement) ||
      !root.current?.contains(active) ||
      active.getAttribute("role") !== "treeitem"
    )
      return;
    let id: string | null | undefined = active.dataset.id;
    const shown = new Set(visible.map((e) => e.id));
    if (id && shown.has(id)) return;
    while (id && !shown.has(id)) id = byId.get(id)?.parent;
    if (id) focusId(id);
  }, [visible, byId]);

  const typed = useRef({ text: "", at: 0 });
  const typeAhead = (key: string, from: number) => {
    const now = Date.now();
    const t = typed.current;
    t.text = now - t.at > 700 ? key : t.text + key;
    t.at = now;
    const q = t.text.toLocaleLowerCase();

    const same = [...q].every((c) => c === q[0]);
    const needle = same ? q[0] : q;
    const start = same ? from + 1 : from;
    for (let k = 0; k < nav.length; k++) {
      const e = nav[(start + k + nav.length) % nav.length];
      if (
        String(e.node.label ?? "")
          .trimStart()
          .toLocaleLowerCase()
          .startsWith(needle)
      )
        return focusId(e.id);
    }
  };

  const onKeyDown = (ev: KeyboardEvent<HTMLUListElement>) => {
    const el = ev.target as HTMLElement;
    if (el.getAttribute("role") !== "treeitem" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const e = byId.get(el.dataset.id ?? "");
    if (!e) return;
    const at = nav.indexOf(e);

    const rtl = root.current ? getComputedStyle(root.current).direction === "rtl" : false;
    const inward = rtl ? "ArrowLeft" : "ArrowRight";
    const outward = rtl ? "ArrowRight" : "ArrowLeft";
    const isOpen = e.kids !== null && open.has(e.id);
    let done = true;
    switch (ev.key) {
      case "ArrowDown":
        focusId(nav[at + 1]?.id);
        break;
      case "ArrowUp":
        focusId(at > 0 ? nav[at - 1].id : undefined);
        break;
      case "Home":
        focusId(nav[0]?.id);
        break;
      case "End":
        focusId(nav[nav.length - 1]?.id);
        break;
      case inward:
        if (e.kids && !e.node.disabled) {
          if (!isOpen) setOpen(e.id, true);
          else focusId(e.kids.find((k) => !k.node.disabled)?.id);
        }
        break;
      case outward:
        if (isOpen) setOpen(e.id, false);
        else focusId(e.parent ?? undefined);
        break;
      case "Enter":
        select(e);
        if (e.kids && !e.node.disabled) setOpen(e.id, !isOpen);
        break;
      case " ":
        select(e);
        break;
      case "*": {
        const siblings = e.parent ? (byId.get(e.parent)?.kids ?? []) : roots;
        openMany(siblings.filter((s) => s.kids && !s.node.disabled).map((s) => s.id));
        break;
      }
      default:
        if (ev.key.length === 1 && /\S/.test(ev.key)) typeAhead(ev.key, at);
        else done = false;
    }
    if (done) ev.preventDefault();
  };

  const level = (list: Entry[]): ReactNode =>
    list.map((e) => {
      const branch = e.kids !== null;
      const isOpen = branch && open.has(e.id);
      if (isOpen) seen.current.add(e.id);
      const isSelected = e.id === selected;
      const disabled = !!e.node.disabled;
      const rowId = `${uid}-row-${e.n}`;
      const icon = isOpen && e.node.openIcon != null ? e.node.openIcon : e.node.icon;
      const hasSelectedChild = branch && e.kids!.some((k) => k.id === selected);

      return (
        <li
          key={e.id}
          ref={(el) => {
            if (el) els.current.set(e.id, el);
            else els.current.delete(e.id);
          }}
          data-slot="tree-view-item"
          role="treeitem"
          className="m-0 block p-0 focus:outline-none [&:focus-visible>[data-slot=tree-view-row]]:outline-2 [&:focus-visible>[data-slot=tree-view-row]]:-outline-offset-2 [&:focus-visible>[data-slot=tree-view-row]]:outline-ring"
          data-id={e.id}
          aria-level={e.depth + 1}
          aria-posinset={e.pos}
          aria-setsize={e.size}
          aria-expanded={branch ? isOpen : undefined}
          aria-selected={isSelected}
          aria-disabled={disabled || undefined}
          aria-labelledby={rowId}
          tabIndex={e.id === stop ? 0 : -1}
          onFocus={(ev) => {
            if (ev.target === ev.currentTarget) setFocused(e.id);
          }}
        >
          <div
            data-slot="tree-view-row"
            id={rowId}
            className={cn(
              "group/row flex h-[var(--tvc-h)] cursor-pointer items-center gap-1 overflow-hidden rounded-sm ps-[calc(var(--tvc-pad)_+_min(var(--tvc-d,0)_*_var(--tvc-indent),45%))] pe-[var(--tvc-pad)] transition-colors duration-[90ms] ease-out select-none [-webkit-tap-highlight-color:transparent] motion-reduce:transition-none",
              isSelected
                ? "bg-foreground/[0.06] dark:bg-foreground/[0.08]"
                : !disabled && "hover:bg-foreground/[0.03] dark:hover:bg-foreground/[0.04]",
              disabled && "cursor-not-allowed opacity-40",
            )}
            style={{ "--tvc-d": e.depth } as CSSProperties}
            onMouseDown={disabled ? (ev) => ev.preventDefault() : undefined}
            onClick={() => {
              if (disabled) return;
              select(e);
              if (branch) setOpen(e.id, !isOpen);
            }}
          >
            <span
              data-slot="tree-view-chevron"
              className={cn(
                "grid size-[var(--tvc-chev)] flex-none place-items-center text-muted-foreground/55 transition-[transform,color] duration-200 ease-[cubic-bezier(0.25,0.9,0.3,1)] group-hover/row:text-muted-foreground motion-reduce:transition-none",
                isOpen && "rotate-90 [&:dir(rtl)]:-rotate-90",
              )}
              aria-hidden="true"
              onClick={
                branch
                  ? (ev) => {
                      ev.stopPropagation();
                      if (!disabled) setOpen(e.id, !isOpen);
                    }
                  : undefined
              }
            >
              {branch && <Chevron />}
            </span>
            {icon != null && (
              <span
                data-slot="tree-view-icon"
                className={cn(
                  "me-1 grid size-4 flex-none place-items-center overflow-hidden [&_img]:block [&_img]:size-full [&_img]:object-contain [&_svg]:block [&_svg]:size-full [&_svg]:object-contain",
                  isSelected ? "text-foreground" : "text-muted-foreground",
                )}
                aria-hidden="true"
              >
                {icon}
              </span>
            )}
            <span
              data-slot="tree-view-label"
              className="min-w-0 flex-auto truncate"
              dir="auto"
              title={e.node.label}
            >
              {e.node.label}
            </span>
            {e.node.meta != null && (
              <span
                data-slot="tree-view-meta"
                className="ms-2 max-w-[45%] flex-none truncate text-[12px] leading-4 text-muted-foreground tabular-nums"
                dir="auto"
              >
                {e.node.meta}
              </span>
            )}
          </div>
          {branch && (
            <div
              data-slot="tree-view-fold"
              data-open={isOpen || undefined}
              className={cn(
                "grid",
                isOpen
                  ? "visible grid-rows-[1fr] motion-safe:[transition:grid-template-rows_220ms_cubic-bezier(0.25,0.9,0.3,1),visibility_0s]"
                  : "invisible grid-rows-[0fr] motion-safe:[transition:grid-template-rows_220ms_cubic-bezier(0.25,0.9,0.3,1),visibility_0s_linear_220ms]",
              )}
            >
              <ul
                role="group"
                data-slot="tree-view-group"
                className={cn(
                  "relative m-0 min-h-0 list-none overflow-hidden p-0",
                  guides &&
                    cn(
                      "before:pointer-events-none before:absolute before:inset-y-0.5 before:start-[calc(var(--tvc-pad)_+_min((var(--tvc-d)_-_1)_*_var(--tvc-indent),45%)_+_var(--tvc-chev)_/_2_-_0.5px)] before:w-px before:transition-colors before:duration-150 before:ease-out before:content-[''] motion-reduce:before:transition-none",
                      hasSelectedChild
                        ? "before:bg-foreground/20 dark:before:bg-foreground/24"
                        : "before:bg-foreground/[0.07] dark:before:bg-foreground/[0.08]",
                    ),
                )}
                style={{ "--tvc-d": e.depth + 1 } as CSSProperties}
              >
                {(isOpen || seen.current.has(e.id)) &&
                  (e.kids!.length ? (
                    level(e.kids!)
                  ) : (
                    <li
                      role="none"
                      data-slot="tree-view-empty"
                      className="flex h-[var(--tvc-h)] items-center ps-[calc(var(--tvc-pad)_+_min(var(--tvc-d,0)_*_var(--tvc-indent),45%)_+_var(--tvc-chev)_+_4px)] pe-[var(--tvc-pad)] text-[12px] whitespace-nowrap text-muted-foreground/55"
                      style={{ "--tvc-d": e.depth + 1 } as CSSProperties}
                    >
                      {emptyText}
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </li>
      );
    });

  return (
    <ul
      ref={root}
      data-slot="tree-view"
      role="tree"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledby}
      className={cn(
        "m-0 box-border block min-w-0 list-none p-0 font-sans text-[13px] leading-5 font-normal text-foreground antialiased [--tvc-chev:16px] [--tvc-h:28px] [--tvc-indent:16px] [--tvc-pad:6px] [@media(pointer:coarse)]:[--tvc-h:36px] [@media(pointer:coarse)]:[--tvc-indent:18px]",
        className,
      )}
      data-guides={guides || undefined}
      onKeyDown={onKeyDown}
    >
      {level(roots)}
    </ul>
  );
}

function normalize(items: TreeNode[]) {
  const byId = new Map<string, Entry>();
  let n = 0;
  const walk = (list: unknown, depth: number, parent: string | null): Entry[] => {
    const out: Entry[] = [];
    for (const node of Array.isArray(list) ? (list as TreeNode[]) : []) {
      if (!node || node.id == null) continue;
      const id = String(node.id);
      if (byId.has(id)) continue;
      const e: Entry = { node, id, n: n++, depth, parent, pos: 0, size: 0, kids: null };
      byId.set(id, e);
      out.push(e);
    }
    out.forEach((e, i) => {
      e.pos = i + 1;
      e.size = out.length;
      e.kids = Array.isArray(e.node.children) ? walk(e.node.children, depth + 1, e.id) : null;
    });
    return out;
  };
  return { roots: walk(items, 0, null), byId };
}

const Chevron = () => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block [&:dir(rtl)]:-scale-x-100"
  >
    <path
      d="M9 6c0 0 6 4.42 6 6s-6 6-6 6"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
