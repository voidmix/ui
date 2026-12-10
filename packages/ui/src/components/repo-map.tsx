"use client";

import { type Rect, layout } from "../internal/treemap";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

export type RepoEdit = {
  agent: string;

  added?: number;
  removed?: number;
};

export type RepoFile = {
  path: string;

  lines: number;

  edits?: RepoEdit[];
};

export type RepoAgent = {
  id: string;
  name: string;

  color?: string;

  file?: string;

  action?: "edit" | "read";

  task?: string;
};

export type RepoMapProps = {
  files: RepoFile[];
  agents?: RepoAgent[];

  title?: string;

  branch?: string;

  depth?: number;
  className?: string;
};

const COLORS = [
  "var(--chart-5)",
  "var(--ui-cyan)",
  "var(--success)",
  "var(--ui-pink)",
  "var(--ui-indigo)",
  "var(--ui-teal)",
];
const ALONE = "var(--info)";

const n0 = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;

const short = (v: number) =>
  v >= 999_500
    ? `${(v / 1e6).toFixed(1).replace(/\.0$/, "")}M`
    : v >= 10_000
      ? `${Math.round(v / 1000)}k`
      : v >= 1000
        ? `${(v / 1000).toFixed(1).replace(/\.0$/, "")}k`
        : String(v);
const split = (path: string) => path.split("/").filter(Boolean);
const baseName = (path: string) => split(path).pop() || path || "untitled";

const BranchIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="block size-3 flex-none text-muted-foreground"
  >
    {[
      "M7 19H13C15.8284 19 17.2426 19 18.1213 18.1213C19 17.2426 19 15.8284 19 13V10M19 10C19.7002 10 21.0085 11.9943 21.5 12.5M19 10C18.2998 10 16.9915 11.9943 16.5 12.5",
      "M5 7L5 17",
      "M7 5a2 2 0 1 1-4 0a2 2 0 1 1 4 0",
      "M21 5a2 2 0 1 1-4 0a2 2 0 1 1 4 0",
      "M7 19a2 2 0 1 1-4 0a2 2 0 1 1 4 0",
    ].map((d) => (
      <path
        key={d}
        d={d}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ))}
  </svg>
);
const FolderIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="block size-[15px] flex-none">
    <path
      d="M8 7H16.75C18.8567 7 19.91 7 20.6667 7.50559C20.9943 7.72447 21.2755 8.00572 21.4944 8.33329C22 9.08996 22 10.1433 22 12.25C22 15.7612 22 17.5167 21.1573 18.7779C20.7926 19.3238 20.3238 19.7926 19.7779 20.1573C18.5167 21 16.7612 21 13.25 21H12C7.28595 21 4.92893 21 3.46447 19.5355C2 18.0711 2 15.714 2 11V7.94427C2 6.12802 2 5.2199 2.38032 4.53848C2.65142 4.05275 3.05275 3.65142 3.53848 3.38032C4.2199 3 5.12802 3 6.94427 3C8.10789 3 8.6897 3 9.19897 3.19054C10.3617 3.62509 10.8417 4.68134 11.3664 5.73074L12 7"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const Mark = ({ id, busy }: { id: string; busy?: boolean }) => (
  <span
    data-slot="repo-map-mark"
    className="grid size-4 flex-none grid-cols-[repeat(3,3px)] auto-rows-[3px] place-content-center gap-[1.5px]"
    data-busy={busy ? "" : undefined}
    aria-hidden="true"
  >
    {pixelPattern(id).map((on, i) => (
      <i
        key={i}
        data-on={on ? "" : undefined}
        className={cn(
          "rounded-[0.75px] bg-[var(--rpmc-c,var(--info))]",
          on ? "opacity-100" : "opacity-0",
          busy && on && "motion-safe:animate-[blink_1.2s_ease-in-out_infinite_both]",
        )}
        style={{ animationDelay: `${WAVE[i]}ms` }}
      />
    ))}
  </span>
);

export function RepoMap({
  files: fileList,
  agents: agentList,
  title = "Repository",
  branch,
  depth = 2,
  className,
}: RepoMapProps) {
  const label = useId();

  const files: RepoFile[] = [];
  const seenPath = new Set<string>();
  for (const f of Array.isArray(fileList) ? fileList : []) {
    if (!f || typeof f.path !== "string") continue;
    const path = split(f.path).join("/") || f.path.trim();
    if (!path || seenPath.has(path)) continue;
    seenPath.add(path);
    files.push({
      ...f,
      path,
      lines: n0(f.lines),
      edits: Array.isArray(f.edits) ? f.edits.filter((e) => e && typeof e.agent === "string") : [],
    });
  }

  const agents = (Array.isArray(agentList) ? agentList : []).filter(
    (a, i, all) =>
      a && typeof a.id === "string" && a.id && all.findIndex((x) => x?.id === a.id) === i,
  );
  const colorOf = new Map<string, string>(
    agents.map((a, i) => [
      a.id,
      a.color ?? (agents.length === 1 ? ALONE : COLORS[i % COLORS.length]),
    ]),
  );
  const nameOf = (id: string) => {
    const a = agents.find((x) => x.id === id);
    return (a && typeof a.name === "string" && a.name.trim()) || "Agent";
  };

  const deep = Math.max(1, Math.round(Number.isFinite(depth) ? depth : 2));
  const folderOf = (path: string) => split(path).slice(0, -1).slice(0, deep).join("/") || "/";
  const groups: { id: string; files: RepoFile[] }[] = [];
  for (const f of files) {
    const g = folderOf(f.path);
    const at = groups.find((x) => x.id === g);
    if (at) at.files.push(f);
    else groups.push({ id: g, files: [f] });
  }

  const areaRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const weight = (f: RepoFile) => Math.max(1, f.lines);
  const folderRects = new Map<string, Rect>();
  const fileRects = new Map<string, Rect>();
  const heads = new Map<string, boolean>();
  if (size.w && size.h) {
    layout(
      groups.map((g) => ({ id: g.id, value: g.files.reduce((s, f) => s + weight(f), 0) })),
      { x: 2, y: 2, w: size.w - 4, h: size.h - 4 },
      folderRects,
    );
    for (const g of groups) {
      const r = folderRects.get(g.id);
      if (!r) continue;

      const head = r.w >= 72 && r.h >= 56 && groups.length > 1;
      heads.set(g.id, head);
      const pad = groups.length > 1 ? 3 : 0;
      const top = head ? 22 : pad;
      layout(
        g.files.map((f) => ({ id: f.path, value: weight(f) })),
        {
          x: r.x + pad,
          y: r.y + top,
          w: Math.max(0, r.w - pad * 2),
          h: Math.max(0, r.h - top - pad),
        },
        fileRects,
      );
    }
  }

  const at = (path: string) => agents.filter((a) => a.file === path);
  const editing = (path: string) => at(path).filter((a) => (a.action ?? "edit") === "edit");
  const changed = files.filter((f) => f.edits!.length > 0 || editing(f.path).length > 0);
  const conflicts = files.filter((f) => editing(f.path).length > 1);

  const [focusAgent, setFocusAgent] = useState<string | null>(null);
  if (focusAgent && !agents.some((a) => a.id === focusAgent)) setFocusAgent(null);
  const touchedBy = (f: RepoFile, id: string) =>
    f.edits!.some((e) => e.agent === id) || at(f.path).some((a) => a.id === id);

  const [hover, setHover] = useState<string | null>(null);
  const [keyed, setKeyed] = useState<string | null>(null);
  if (keyed && !seenPath.has(keyed)) setKeyed(null);
  const showing = hover ?? keyed;
  const shownFile = showing ? files.find((f) => f.path === showing) : undefined;
  const tipRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const tip = tipRef.current;
    const r = showing ? fileRects.get(showing) : undefined;
    if (!tip || !r) return;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const x = Math.max(4, Math.min(r.x + r.w / 2 - w / 2, size.w - w - 4));
    const above = r.y - h - 8;
    const below = r.y + r.h + 8;
    const y = above >= -40 ? above : below + h <= size.h + 40 ? below : Math.max(4, r.y + 8);
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
  });

  const order = groups.flatMap((g) => g.files.map((f) => f.path));
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const current = focusKey && order.includes(focusKey) ? focusKey : order[0];
  const tiles = useRef(new Map<string, HTMLDivElement>());
  const onKey = (e: KeyboardEvent<HTMLDivElement>, path: string) => {
    const i = order.indexOf(path);
    const go = (j: number) => {
      const next = order[(j + order.length) % order.length];
      setFocusKey(next);
      tiles.current.get(next)?.focus();
    };
    if (e.key === "ArrowRight" || e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(order.length - 1);
    else if (e.key === "Escape" && (keyed || focusAgent)) {
      if (keyed) setKeyed(null);
      else setFocusAgent(null);
    } else return;
    e.preventDefault();
  };

  const [said, setSaid] = useState("");
  const where = useRef(new Map<string, string>());
  useEffect(() => {
    for (const a of agents) {
      const now = `${a.file ?? ""}:${a.action ?? "edit"}`;
      if (where.current.get(a.id) === now) continue;
      const first = !where.current.has(a.id);
      where.current.set(a.id, now);
      if (!first && a.file)
        setSaid(
          `${nameOf(a.id)} is ${(a.action ?? "edit") === "edit" ? "editing" : "reading"} ${a.file}`,
        );
    }
  });

  const slot = new Map<string, number>();
  for (const f of files) at(f.path).forEach((a, i) => slot.set(a.id, i));

  return (
    <section
      data-slot="repo-map"
      className={cn(
        "@container/rpmc relative box-border w-full min-w-0 font-sans text-[13px] leading-5 font-normal text-start text-muted-foreground antialiased",
        className,
      )}
      data-focus={focusAgent ? "" : undefined}
      aria-labelledby={label}
    >
      <header data-slot="repo-map-bar" className="mb-3.5 flex min-w-0 flex-wrap items-center gap-2">
        <span className="grid w-4 flex-none place-items-center text-info" aria-hidden="true">
          <FolderIcon />
        </span>
        <span
          className="min-w-0 flex-[0_1_auto] truncate font-medium text-foreground"
          id={label}
          dir="auto"
          title={title}
        >
          {title || "Repository"}
        </span>
        {branch ? (
          <span
            className="inline-flex h-5 min-w-0 max-w-[200px] flex-[0_1_auto] items-center gap-1 rounded-[6px] bg-muted pe-[7px] ps-[5px] text-[11.5px] font-medium text-muted-foreground"
            title={branch}
          >
            <BranchIcon />
            <span className="min-w-0 truncate" dir="auto">
              {branch}
            </span>
          </span>
        ) : null}
        <span className="ms-auto flex items-center gap-2.5 text-[12px] leading-4 whitespace-nowrap text-muted-foreground tabular-nums @max-[480px]/rpmc:ms-0 @max-[480px]/rpmc:basis-full @max-[480px]/rpmc:justify-between [&_b]:font-medium [&_b]:text-foreground">
          {conflicts.length > 0 && (
            <span className="h-5 rounded-[6px] bg-warning-soft px-[7px] text-[11.5px] leading-5 font-medium text-warning motion-safe:animate-[fade-in_240ms_ease_both]">
              {conflicts.length === 1 ? "1 conflict" : `${conflicts.length} conflicts`}
            </span>
          )}
          <span>
            <b>{short(changed.length)}</b> of {short(files.length)}{" "}
            {files.length === 1 ? "file" : "files"} changed
          </span>
        </span>
        {agents.length > 0 && (
          <span
            className="flex min-w-0 basis-full flex-wrap gap-1.5"
            role="group"
            aria-label="Agents"
          >
            {agents.map((a) => {
              const n = files.filter((f) => touchedBy(f, a.id)).length;
              return (
                <button
                  key={a.id}
                  type="button"
                  data-slot="repo-map-agent"
                  className="inline-flex h-[26px] min-w-0 max-w-[220px] cursor-pointer items-center gap-1.5 rounded-md border-0 bg-card pe-[5px] ps-1.5 font-[inherit] text-[12px] text-foreground shadow-card transition-[box-shadow,opacity] duration-200 hover:shadow-[0_0_0_0.5px_var(--input),0_1px_3px_rgb(0_0_0/0.08)] aria-pressed:shadow-[0_0_0_1px_color-mix(in_srgb,var(--rpmc-c)_60%,transparent),0_1px_3px_rgb(0_0_0/0.08)] data-[dim]:opacity-45 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 motion-reduce:transition-none forced-colors:border forced-colors:border-[ButtonText]"
                  aria-pressed={focusAgent === a.id}
                  data-dim={focusAgent && focusAgent !== a.id ? "" : undefined}
                  title={[nameOf(a.id), a.task].filter(Boolean).join(" – ")}
                  style={{ "--rpmc-c": colorOf.get(a.id) } as CSSProperties}
                  onClick={() => setFocusAgent((f) => (f === a.id ? null : a.id))}
                >
                  <Mark id={a.id} busy={!!a.file && (a.action ?? "edit") === "edit"} />
                  <span className="min-w-0 truncate font-medium" dir="auto">
                    {nameOf(a.id)}
                  </span>
                  <span className="h-[18px] min-w-[18px] flex-none rounded-[4px] bg-muted px-[5px] text-center text-[11px] leading-[18px] font-medium text-muted-foreground tabular-nums">
                    {short(n)}
                  </span>
                </button>
              );
            })}
          </span>
        )}
      </header>

      <div
        ref={areaRef}
        data-slot="repo-map-area"
        className="relative h-[340px] overflow-hidden rounded-lg bg-card shadow-card @max-[480px]/rpmc:h-[380px] forced-colors:border forced-colors:border-[CanvasText]"
        role="group"
        aria-labelledby={label}
        onMouseLeave={() => setHover(null)}
      >
        {files.length === 0 ? (
          <p className="m-0 grid h-full place-items-center text-[12.5px] text-muted-foreground">
            No files yet
          </p>
        ) : null}

        {groups.map((g) => {
          const r = folderRects.get(g.id);
          if (!r || groups.length < 2) return null;
          return (
            <div
              key={g.id}
              data-slot="repo-map-folder"
              className="absolute top-0 left-0 h-[max(0px,calc(var(--h)-2px))] w-[max(0px,calc(var(--w)-2px))] translate-x-[calc(var(--x)+1px)] translate-y-[calc(var(--y)+1px)] rounded-md bg-foreground/[0.022] transition-opacity duration-300 data-[dim]:opacity-40 dark:bg-foreground/[0.03] motion-reduce:transition-none"
              data-dim={
                focusAgent && !g.files.some((f) => touchedBy(f, focusAgent)) ? "" : undefined
              }
              style={
                {
                  "--x": `${r.x}px`,
                  "--y": `${r.y}px`,
                  "--w": `${r.w}px`,
                  "--h": `${r.h}px`,
                } as CSSProperties
              }
              aria-hidden="true"
            >
              {heads.get(g.id) && (
                <span
                  className="absolute top-[3px] right-2 left-2 truncate text-[11px] leading-4 font-medium text-muted-foreground"
                  dir="auto"
                  title={g.id}
                >
                  {g.id}
                </span>
              )}
            </div>
          );
        })}

        {files.map((f) => {
          const r = fileRects.get(f.path);
          if (!r) return null;
          const here = at(f.path);
          const writers = editing(f.path);
          const readers = here.filter((a) => a.action === "read");
          const conflict = writers.length > 1;
          const last = f.edits![f.edits!.length - 1];

          const by = writers[0]?.id ?? last?.agent;
          const color = by ? colorOf.get(by) : undefined;
          const added = f.edits!.reduce((s, e) => s + n0(e.added), 0);
          const removed = f.edits!.reduce((s, e) => s + n0(e.removed), 0);

          const name = r.w >= 56 && r.h >= (here.length ? 50 : 28);
          const second = name && r.h >= (here.length ? 66 : 44);
          const state = conflict
            ? "conflict"
            : writers.length
              ? "editing"
              : f.edits!.length
                ? "changed"
                : "idle";
          const isReadOnly = readers.length > 0 && !writers.length;
          const who = [...new Set([...f.edits!.map((e) => e.agent), ...here.map((a) => a.id)])].map(
            nameOf,
          );
          return (
            <div
              key={f.path}
              data-slot="repo-map-tile"
              ref={(el) => {
                if (el) tiles.current.set(f.path, el);
                else tiles.current.delete(f.path);
              }}
              role="img"
              tabIndex={f.path === current ? 0 : -1}
              className={cn(
                "absolute top-0 left-0 h-[max(0px,calc(var(--h)-3px))] w-[max(0px,calc(var(--w)-3px))] translate-x-[calc(var(--x)+1.5px)] translate-y-[calc(var(--y)+1.5px)] overflow-hidden rounded-[min(6px,calc(var(--w)/4),calc(var(--h)/4))] bg-foreground/[0.035] outline-none transition-[opacity,box-shadow] duration-300 data-[dim]:opacity-40 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 dark:bg-foreground/[0.05] motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                isReadOnly
                  ? "shadow-none outline-1 outline-dashed outline-[color-mix(in_srgb,var(--rpmc-c)_45%,transparent)] -outline-offset-2 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-ring"
                  : state === "conflict"
                    ? "shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--chart-1)_70%,transparent)] dark:shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--warning)_70%,transparent)]"
                    : state === "editing"
                      ? "shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--rpmc-c)_50%,transparent)]"
                      : state === "changed"
                        ? "shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--rpmc-c)_26%,transparent)]"
                        : "shadow-[inset_0_0_0_0.5px_var(--border)]",
              )}
              data-state={state}
              data-read={isReadOnly ? "" : undefined}
              data-dim={focusAgent && !touchedBy(f, focusAgent) ? "" : undefined}
              aria-label={`${f.path}, ${f.lines} lines${conflict ? ", conflict" : ""}${writers.length ? `, ${writers.map((a) => nameOf(a.id)).join(" and ")} editing` : ""}${readers.length ? `, ${readers.map((a) => nameOf(a.id)).join(" and ")} reading` : ""}${f.edits!.length ? `, changed by ${who.join(", ")}, +${added} −${removed}` : ""}`}
              style={
                {
                  "--x": `${r.x}px`,
                  "--y": `${r.y}px`,
                  "--w": `${r.w}px`,
                  "--h": `${r.h}px`,
                  "--rpmc-c": color ?? (readers[0] ? colorOf.get(readers[0].id) : undefined),
                } as CSSProperties
              }
              onMouseEnter={() => setHover(f.path)}
              onFocus={(e) => {
                setFocusKey(f.path);
                if (e.currentTarget.matches(":focus-visible")) setKeyed(f.path);
              }}
              onBlur={() => setKeyed(null)}
              onKeyDown={(e) => onKey(e, f.path)}
            >
              {color && state !== "idle" ? (
                <span
                  key={by}
                  className={cn(
                    "absolute inset-0 origin-bottom",
                    state === "conflict"
                      ? "bg-[color-mix(in_srgb,var(--chart-1)_16%,transparent)] dark:bg-[color-mix(in_srgb,var(--warning)_16%,transparent)] motion-safe:animate-[pulse-soft_1600ms_ease-in-out_infinite]"
                      : state === "editing"
                        ? "bg-[color-mix(in_srgb,var(--rpmc-c)_15%,transparent)] motion-safe:animate-[scale-y_900ms_cubic-bezier(0.32,0.72,0.24,1)_both]"
                        : "bg-[color-mix(in_srgb,var(--rpmc-c)_10%,transparent)] motion-safe:animate-[scale-y_900ms_cubic-bezier(0.32,0.72,0.24,1)_both]",
                  )}
                  aria-hidden="true"
                />
              ) : null}
              {state === "editing" ? (
                <span
                  className="pointer-events-none absolute inset-0 bg-[linear-gradient(100deg,transparent_15%,rgb(255_255_255/0.38)_50%,transparent_85%)] bg-[length:90%_100%] bg-no-repeat dark:bg-[linear-gradient(100deg,transparent_15%,rgb(255_255_255/0.08)_50%,transparent_85%)] motion-safe:animate-[shimmer-sweep_2.8s_cubic-bezier(0.45,0,0.55,1)_infinite] motion-reduce:hidden"
                  aria-hidden="true"
                />
              ) : null}
              <span
                className="pointer-events-none absolute top-1.5 right-0 left-2 grid min-w-0"
                aria-hidden="true"
              >
                <span
                  className={cn(
                    "overflow-hidden text-[11.5px] leading-[15px] font-medium whitespace-nowrap [mask-image:linear-gradient(90deg,#000_calc(100%-18px),transparent_calc(100%-4px))] [&:dir(rtl)]:[mask-image:linear-gradient(270deg,#000_calc(100%-18px),transparent_calc(100%-4px))] transition-opacity duration-220 motion-reduce:transition-none",
                    conflict ? "text-warning" : "text-foreground",
                    name ? "opacity-100" : "opacity-0",
                  )}
                  data-show={name ? "" : undefined}
                  dir="auto"
                >
                  {baseName(f.path)}
                </span>
                <span
                  className={cn(
                    "overflow-hidden text-[11px] leading-[15px] whitespace-nowrap tabular-nums [mask-image:linear-gradient(90deg,#000_calc(100%-18px),transparent_calc(100%-4px))] [&:dir(rtl)]:[mask-image:linear-gradient(270deg,#000_calc(100%-18px),transparent_calc(100%-4px))] transition-opacity duration-220 motion-reduce:transition-none",
                    conflict ? "text-warning" : "text-muted-foreground",
                    second ? "opacity-100" : "opacity-0",
                  )}
                  data-show={second ? "" : undefined}
                >
                  {conflict ? (
                    "Conflict"
                  ) : f.edits!.length ? (
                    <>
                      <span className="text-success">+{short(added)}</span>{" "}
                      <span className="text-destructive">−{short(removed)}</span>
                    </>
                  ) : (
                    `${short(f.lines)} lines`
                  )}
                </span>
              </span>
            </div>
          );
        })}

        {agents.map((a) => {
          const r = a.file ? fileRects.get(a.file) : undefined;
          if (!r) return null;
          const i = slot.get(a.id) ?? 0;
          const fits = r.w >= 30 && r.h >= 28;

          const count = at(a.file!).length;
          const room = Math.max(0, r.w - 12 - 22);
          const step = count > 1 ? Math.max(6, Math.min(22, room / (count - 1))) : 0;
          const x0 = fits ? r.x + 6 + i * step : r.x + r.w / 2 - 11 + i * step;

          const x = Math.max(2, Math.min(x0, size.w - 24));
          const y = Math.max(2, Math.min(fits ? r.y + r.h - 28 : r.y + r.h / 2 - 11, size.h - 24));
          return (
            <span
              key={a.id}
              data-slot="repo-map-pin"
              className="pointer-events-none absolute top-0 left-0 z-[3] size-[22px] [transition:transform_560ms_cubic-bezier(0.32,0.72,0.24,1),opacity_300ms_ease] data-[dim]:opacity-35 motion-reduce:transition-none"
              data-action={a.action ?? "edit"}
              data-dim={focusAgent && focusAgent !== a.id ? "" : undefined}
              style={
                {
                  "--rpmc-c": colorOf.get(a.id),
                  transform: `translate(${Math.round(x)}px, ${Math.round(y)}px)`,
                } as CSSProperties
              }
              title={`${nameOf(a.id)} – ${(a.action ?? "edit") === "edit" ? "editing" : "reading"} ${a.file}`}
              aria-hidden="true"
            >
              <span className="grid size-full place-items-center rounded-[6px] bg-[color-mix(in_srgb,var(--rpmc-c,var(--info))_12%,var(--card))] shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--rpmc-c,var(--info))_28%,transparent),0_1px_2px_rgb(0_0_0/0.06),0_2px_6px_-2px_rgb(0_0_0/0.08)] dark:bg-[color-mix(in_srgb,var(--rpmc-c,var(--info))_18%,var(--popover))] dark:shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--rpmc-c,var(--info))_40%,transparent),0_2px_6px_rgb(0_0_0/0.4)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-75 motion-safe:duration-250 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]">
                <Mark id={a.id} busy={(a.action ?? "edit") === "edit"} />
              </span>
            </span>
          );
        })}

        {shownFile && (
          <div
            ref={tipRef}
            data-slot="repo-map-tip"
            className="pointer-events-none absolute top-0 left-0 z-[5] grid w-max min-w-[180px] max-w-[min(300px,calc(100%-8px))] gap-[3px] rounded-lg bg-popover px-3 pt-[9px] pb-2.5 shadow-float motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:duration-160 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both forced-colors:border forced-colors:border-[CanvasText]"
            key={shownFile.path}
            role="tooltip"
          >
            <span
              className="block overflow-hidden text-[12.5px] leading-[17px] text-foreground [overflow-wrap:anywhere] [&_b]:font-medium"
              dir="auto"
            >
              {split(shownFile.path).length > 1 && (
                <span className="text-muted-foreground">
                  {split(shownFile.path).slice(0, -1).join("/")}/
                </span>
              )}
              <b>{baseName(shownFile.path)}</b>
            </span>
            <span className="mb-[3px] text-[11.5px] leading-[15px] text-muted-foreground tabular-nums">
              {short(shownFile.lines)} lines
            </span>
            {at(shownFile.path).map((a) => (
              <span
                key={`now-${a.id}`}
                data-slot="repo-map-tip-row"
                className="flex min-w-0 items-center gap-1.5 pt-1 text-[12px] leading-4 [[data-slot=repo-map-tip-row]+&]:pt-0.5"
                style={{ "--rpmc-c": colorOf.get(a.id) } as CSSProperties}
              >
                <Mark id={a.id} busy={(a.action ?? "edit") === "edit"} />
                <bdi className="min-w-0 truncate font-medium text-foreground">{nameOf(a.id)}</bdi>
                <span className="ms-auto flex-none ps-2.5 text-muted-foreground tabular-nums">
                  {editing(shownFile.path).length > 1 && (a.action ?? "edit") === "edit"
                    ? "Conflict"
                    : (a.action ?? "edit") === "edit"
                      ? "Editing"
                      : "Reading"}
                </span>
              </span>
            ))}
            {[...new Set(shownFile.edits!.map((e) => e.agent))].map((id) => {
              const mine = shownFile.edits!.filter((e) => e.agent === id);
              return (
                <span
                  key={`ed-${id}`}
                  data-slot="repo-map-tip-row"
                  className="flex min-w-0 items-center gap-1.5 pt-1 text-[12px] leading-4 [[data-slot=repo-map-tip-row]+&]:pt-0.5"
                  style={
                    { "--rpmc-c": colorOf.get(id) ?? "var(--muted-foreground)" } as CSSProperties
                  }
                >
                  <Mark id={id} />
                  <bdi className="min-w-0 truncate font-medium text-foreground">{nameOf(id)}</bdi>
                  <span className="ms-auto flex-none ps-2.5 text-muted-foreground tabular-nums">
                    <span className="text-success">
                      +{short(mine.reduce((s, e) => s + n0(e.added), 0))}
                    </span>{" "}
                    <span className="text-destructive">
                      −{short(mine.reduce((s, e) => s + n0(e.removed), 0))}
                    </span>
                  </span>
                </span>
              );
            })}
            {editing(shownFile.path).length > 1 && (
              <span className="mt-1 text-[11.5px] leading-[15px] text-warning">
                Two agents are editing this file at once
              </span>
            )}
          </div>
        )}
      </div>

      <div className="sr-only" aria-live="polite">
        {said}
      </div>
    </section>
  );
}
