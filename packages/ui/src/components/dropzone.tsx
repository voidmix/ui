"use client";

import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type UploadStatus = "uploading" | "done" | "error";

export type UploadItem = {
  id: string;
  name: string;
  size: number;
  status: UploadStatus;
  progress: number;
  error?: string;
  file?: File;
};

export type DropzoneProps = {
  accept?: string[];
  maxSize?: number;
  onUpload?: (file: File, onProgress: (progress: number) => void) => Promise<void>;
  onChange?: (items: UploadItem[]) => void;
  hint?: string;
  autoplay?: boolean;
  className?: string;
};

type Item = UploadItem & {
  failAt?: number;
  retryable?: boolean;
  simulated: boolean;
  startedAt: number;
  duration: number;
  removing?: boolean;
};

const MB = 1024 * 1024;

const ext = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

const GB = 1024 * MB;
const num = new Intl.NumberFormat("en");

const bytesOf = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
const formatSize = (bytes: number) => {
  const b = bytesOf(bytes);
  if (b < 1024) return `${Math.round(b)}\u00a0B`;
  if (b < MB) return `${num.format(Math.round(b / 1024))}\u00a0KB`;
  if (b < GB) return `${(b / MB).toFixed(b < 10 * MB ? 1 : 0)}\u00a0MB`;
  return `${num.format(Number((b / GB).toFixed(1)))}\u00a0GB`;
};

const formatPart = (done: number, total: number) => {
  const t = bytesOf(total);
  const d = Math.min(bytesOf(done), t);
  if (t < 1024) return `${Math.round(d)} of ${formatSize(t)}`;
  if (t < MB) return `${num.format(Math.round(d / 1024))} of ${formatSize(t)}`;
  if (t < GB) return `${(d / MB).toFixed(1)} of ${formatSize(t)}`;
  return `${(d / GB).toFixed(1)} of ${formatSize(t)}`;
};

const formatLeft = (s: number) =>
  !Number.isFinite(s)
    ? "starting"
    : s < 1
      ? "almost done"
      : s < 60
        ? `${Math.ceil(s)}s left`
        : s < 3600
          ? `${Math.ceil(s / 60)} min left`
          : s < 86400
            ? `${Math.ceil(s / 3600)} h left`
            : `${Math.ceil(s / 86400)} d left`;

const clamp01 = (p: number) => (Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0);

const splitName = (name: string) =>
  name.length > 24 && !/[\u0590-\u08ff]/.test(name) ? [name.slice(0, -14), name.slice(-14)] : null;

const KINDS: { exts: string[]; color: string }[] = [
  { exts: ["pdf"], color: "#e5484d" },
  { exts: ["xls", "xlsx", "csv", "numbers"], color: "#1a9a52" },
  { exts: ["doc", "docx", "txt", "md", "pages", "rtf"], color: "#0060e2" },
  { exts: ["png", "jpg", "jpeg", "gif", "webp", "svg", "heic", "avif"], color: "#5B5BD6" },
  { exts: ["mp4", "mov", "webm", "mp3", "wav"], color: "#e8a20c" },
  { exts: ["ppt", "pptx", "key"], color: "#e8590c" },
];
const kindColor = (name: string) =>
  KINDS.find((k) => k.exts.includes(ext(name)))?.color ?? "#8f8f8f";

const simDuration = (size: number) => Math.min(9000, Math.max(2600, (size / (1.2 * MB)) * 1000));

let counter = 0;
const newId = () => `f${Date.now().toString(36)}${(counter++).toString(36)}`;

const Glyph = ({ d, solid, className }: { d: string; solid?: boolean; className?: string }) => (
  <svg
    viewBox={solid ? "0 0 16 16" : "0 0 24 24"}
    className={cn(
      "block size-4 flex-none [stroke-linecap:round] [stroke-linejoin:round]",
      solid ? "fill-current stroke-none" : "fill-none stroke-current [stroke-width:1.65]",
      className,
    )}
    data-solid={solid || undefined}
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

const icons = {
  upload: "M12 15V4M7.5 8.5 12 4l4.5 4.5M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15",
  close: "M7 7l10 10M17 7 7 17",
  retry: "M20 12a8 8 0 1 1-2.34-5.66L20 8.5M20 4v4.5h-4.5",
  checkCircle:
    "M1.5 8a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0Zm8.9-1.2a.5.5 0 0 0-.8-.6L7.44 9.23 6.35 8.15a.5.5 0 1 0-.7.7l1.5 1.5a.5.5 0 0 0 .76-.06l2.5-3.5Z",
  alertCircle:
    "M1.5 8a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0ZM8 4.6a.6.6 0 0 0-.6.6v3.2a.6.6 0 0 0 1.2 0V5.2a.6.6 0 0 0-.6-.6Zm0 6.9a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z",
};

function FileIcon({ name }: { name: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className="mt-0.5 block size-4 flex-none self-start overflow-visible"
      aria-hidden="true"
    >
      <path
        className="fill-card stroke-muted-foreground/80 [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1]"
        d="M4 1.75h5l3.25 3.25v8A1.25 1.25 0 0 1 11 14.25H4A1.25 1.25 0 0 1 2.75 13V3A1.25 1.25 0 0 1 4 1.75Z"
      />
      <path
        className="fill-none stroke-muted-foreground/80 [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1]"
        d="M9 1.75V4a1 1 0 0 0 1 1h2.25"
      />
      <rect x="1" y="8.5" width="9" height="4.5" rx="1.25" fill={kindColor(name)} />
    </svg>
  );
}

function FileBadge({ name, end }: { name: string; end?: boolean }) {
  const label = (ext(name) || "file").slice(0, 4).toUpperCase();
  const width = Math.max(18, label.length * 5.2 + 8);
  const x = end ? 30 - width : 0;
  return (
    <svg viewBox="0 0 30 36" className="block size-full flex-none" aria-hidden="true">
      <path
        d="M5 1h14l10 10v20a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4z"
        className="fill-card stroke-border [stroke-width:0.9]"
      />
      <path
        d="M19 1v6a4 4 0 0 0 4 4h6"
        className="fill-none stroke-border [stroke-linejoin:round] [stroke-width:0.9]"
      />
      <rect
        x={x}
        y="19"
        width={width}
        height="11"
        rx="3"
        fill={kindColor(name)}
        fillOpacity="0.12"
      />
      <text
        x={x + 4}
        y="27.2"
        className="font-sans text-[6.5px] font-medium tracking-[0.04em]"
        fill={kindColor(name)}
      >
        {label}
      </text>
    </svg>
  );
}

function Stack({ dragging }: { dragging: boolean }) {
  const glyphWrap = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = glyphWrap.current;
    if (!dragging || !el || reduced() || typeof el.animate !== "function") return;
    const anim = el.animate(
      [
        { transform: "translateY(0)" },
        { transform: "translateY(-3px)" },
        { transform: "translateY(0)" },
      ],
      { duration: 900, iterations: Infinity, easing: "ease-in-out" },
    );
    return () => anim.cancel();
  }, [dragging]);

  return (
    <span data-slot="dropzone-stack" className="relative mb-3 h-11 w-16" aria-hidden="true">
      <span
        className={cn(
          "absolute bottom-0 left-1/2 -ml-[15px] h-9 w-[30px] rounded-[6px] drop-shadow-[0_1px_1.5px_rgb(0_0_0/0.06)] transition-transform duration-[420ms] [transition-timing-function:var(--ui-ease)] motion-reduce:transition-none",
          dragging
            ? "-translate-x-7 translate-y-0 -rotate-16"
            : "-translate-x-3 translate-y-0.5 -rotate-10",
        )}
      >
        <FileBadge name="file.pdf" />
      </span>
      <span
        className={cn(
          "absolute bottom-0 left-1/2 -ml-[15px] h-9 w-[30px] rounded-[6px] drop-shadow-[0_1px_1.5px_rgb(0_0_0/0.06)] transition-transform duration-[420ms] [transition-timing-function:var(--ui-ease)] motion-reduce:transition-none",
          dragging
            ? "translate-x-7 translate-y-0 rotate-16"
            : "translate-x-3 translate-y-0.5 rotate-10",
        )}
      >
        <FileBadge name="file.png" end />
      </span>
      <span
        className={cn(
          "absolute bottom-0 left-1/2 -ml-[15px] grid h-9 w-[30px] place-items-center rounded-[6px] border border-border/80 bg-card shadow-xs transition-transform duration-[420ms] [transition-timing-function:var(--ui-ease)] motion-reduce:transition-none",
          dragging
            ? "-translate-y-2 scale-105"
            : "-translate-y-0.5 group-hover/area:-translate-y-1",
        )}
      >
        <span
          ref={glyphWrap}
          className={cn(
            "grid place-items-center transition-colors duration-160 motion-reduce:transition-none",
            dragging ? "text-info" : "text-muted-foreground group-hover/area:text-foreground",
          )}
        >
          <Glyph d={icons.upload} />
        </span>
      </span>
    </span>
  );
}

function UploadRow({
  item,
  index,
  now,
  onRetry,
  onRemove,
}: {
  item: Item;
  index: number;
  now: number;
  onRetry: (item: Item) => void;
  onRemove: (id: string) => void;
}) {
  const innerRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = innerRef.current;
    if (item.status !== "error" || !el || reduced() || typeof el.animate !== "function") return;
    el.animate(
      [
        { transform: "none" },
        { transform: "translateX(-3px)", offset: 0.2 },
        { transform: "translateX(3px)", offset: 0.4 },
        { transform: "translateX(-3px)", offset: 0.6 },
        { transform: "translateX(3px)", offset: 0.8 },
        { transform: "none" },
      ],
      { duration: 380, easing: "ease" },
    );
  }, [item.status]);

  useEffect(() => {
    const el = flashRef.current;
    if (!item.removing || !el || reduced() || typeof el.animate !== "function") return;
    el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], {
      duration: 280,
      easing: "ease-out",
    });
  }, [item.removing]);

  const left =
    item.status === "uploading"
      ? ((1 - item.progress) * (now - item.startedAt)) / Math.max(0.05, item.progress) / 1000
      : 0;
  const parts = splitName(item.name);

  return (
    <li
      data-slot="dropzone-row"
      data-status={item.status}
      data-removing={item.removing || undefined}
      className={cn(
        "grid motion-reduce:transition-none",
        item.removing
          ? "pointer-events-none grid-rows-[0fr] opacity-0 [transition:grid-template-rows_260ms_var(--ui-ease)_200ms,opacity_220ms_ease_180ms]"
          : "grid-rows-[1fr] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-250 motion-safe:fill-mode-both",
      )}
    >
      <div
        ref={innerRef}
        data-slot="dropzone-row-inner"
        className={cn(
          "relative isolate flex min-h-0 items-center gap-2.5 overflow-hidden py-2 ps-2 pe-0",
          index > 0 && "border-t border-border/60",
        )}
      >
        <span
          ref={flashRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 inset-y-0.5 -z-[1] rounded-[6px] bg-foreground/[0.06] opacity-0 dark:bg-foreground/[0.08]"
        />
        <FileIcon name={item.name} />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className={cn(
                "overflow-hidden text-[13px] leading-5 font-medium whitespace-nowrap text-ellipsis text-foreground",
                parts && "flex min-w-0",
              )}
              title={item.name}
              dir="auto"
            >
              {parts ? (
                <>
                  <span className="min-w-0 truncate">{parts[0]}</span>
                  <span className="flex-none whitespace-pre">{parts[1]}</span>
                </>
              ) : (
                item.name
              )}
            </span>
            {item.status === "done" && (
              <span
                className="grid flex-none place-items-center text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-50 motion-safe:duration-300 motion-safe:fill-mode-both"
                aria-label="Uploaded"
              >
                <Glyph d={icons.checkCircle} solid className="size-3.5" />
              </span>
            )}
          </div>
          <div
            className="text-xs leading-4 text-muted-foreground tabular-nums motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:fill-mode-both"
            key={item.status}
          >
            {item.status === "uploading" && (
              <>
                {formatPart(item.size * item.progress, item.size)}
                <span className="mx-[5px] text-muted-foreground/50">·</span>
                {item.progress < 0.04 ? "starting" : formatLeft(left)}
              </>
            )}
            {item.status === "done" && formatSize(item.size)}
            {item.status === "error" && (
              <span className="text-destructive [overflow-wrap:anywhere]" dir="auto">
                {item.error}
              </span>
            )}
          </div>
          {(item.status !== "error" || item.retryable) && (
            <div
              data-slot="dropzone-progress"
              data-hidden={item.status === "done" || undefined}
              role="progressbar"
              aria-label={`${item.name} upload`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(item.progress * 100)}
              className={cn(
                "relative overflow-hidden rounded-[1px] bg-foreground/[0.08] [transition:height_320ms_var(--ui-ease)_250ms,margin_320ms_var(--ui-ease)_250ms,opacity_200ms_ease_200ms] motion-reduce:transition-none",
                item.status === "done" ? "my-0 h-0 opacity-0" : "mt-1.5 mb-0.5 h-0.5",
              )}
            >
              <span
                className={cn(
                  "absolute inset-0 origin-left rounded-[inherit] transition-[transform,background-color] duration-200 ease-linear motion-reduce:transition-none [&:dir(rtl)]:origin-right",
                  item.status === "error" ? "bg-destructive" : "bg-info",
                )}
                style={{ transform: `scaleX(${item.progress})` }}
              />
            </div>
          )}
        </div>
        <div className="flex flex-none gap-0.5">
          {item.status === "error" && item.retryable && (
            <button
              type="button"
              className={cn(
                "grid size-7 flex-none cursor-pointer place-items-center rounded-[6px] border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-120 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring active:[&_svg]:rotate-120 active:[&_svg]:transition-transform active:[&_svg]:duration-300 motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-9",
                !item.removing && "hover:bg-muted/70 hover:text-foreground",
              )}
              aria-label={`Retry ${item.name}`}
              onClick={() => onRetry(item)}
            >
              <Glyph d={icons.retry} />
            </button>
          )}
          <button
            type="button"
            className={cn(
              "grid size-7 flex-none cursor-pointer place-items-center rounded-[6px] border-0 bg-transparent p-0 text-muted-foreground transition-[background-color,color] duration-120 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-9",
              !item.removing && "hover:bg-muted/70 hover:text-foreground",
            )}
            aria-label={`Remove ${item.name}`}
            onClick={() => onRemove(item.id)}
          >
            <Glyph d={icons.close} />
          </button>
        </div>
      </div>
    </li>
  );
}

const SAMPLE = [
  { name: "Q3-Board-Report.pdf", size: 4.2 * MB },
  { name: "Hero-Shot.png", size: 2.6 * MB },
  { name: "Budget-2027.xlsx", size: 1.3 * MB, failAt: 0.62 },
  { name: "Product-Demo.mp4", size: 48 * MB },
];

export function Dropzone({
  accept,
  maxSize = 25 * MB,
  onUpload,
  onChange,
  hint,
  autoplay = false,
  className,
}: DropzoneProps) {
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(0);
  const [announce, setAnnounce] = useState("");
  const [, setTick] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const depth = useRef(0);
  const demoTimers = useRef<number[]>([]);
  const interacted = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const inputId = useId();

  const accepted = accept?.map((a) => a.replace(/^\./, "").toLowerCase());
  const typeText = accepted?.length
    ? accepted.length <= 3
      ? accepted.map((a) => a.toUpperCase()).join(", ")
      : `${accepted
          .slice(0, 3)
          .map((a) => a.toUpperCase())
          .join(", ")} and more`
    : "Any file";

  const limit = Number.isFinite(maxSize) && maxSize > 0 ? maxSize : Infinity;
  const hintText =
    hint ?? (limit < Infinity ? `${typeText} · up to ${formatSize(limit)} each` : typeText);

  useEffect(() => {
    onChange?.(
      items
        .filter((i) => !i.removing)
        .map(({ id, name, size, status, progress, error, file }) => ({
          id,
          name,
          size,
          status,
          progress,
          error,
          file,
        })),
    );
  }, [items]);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    const inner = innerRef.current;
    if (!body || !inner) return;
    const set = () => {
      body.style.height = `${inner.offsetHeight}px`;
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  const update = (id: string, patch: Partial<Item>) =>
    setItems((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  const start = (entry: { name: string; size: number; file?: File; failAt?: number }) => {
    const id = newId();
    let error: string | undefined;
    if (accepted?.length && !accepted.includes(ext(entry.name))) {
      error = ext(entry.name)
        ? `.${ext(entry.name)} files aren't supported`
        : "This file type isn't supported";
    } else if (entry.size > limit) {
      error = `Too large – max ${formatSize(limit)}`;
    }
    const item: Item = {
      id,
      name: entry.name,
      size: bytesOf(entry.size),
      file: entry.file,
      status: error ? "error" : "uploading",
      progress: 0,
      error,
      failAt: entry.failAt,
      simulated: !onUpload || !entry.file,
      startedAt: performance.now(),
      duration: simDuration(bytesOf(entry.size)),
    };
    setItems((list) => [...list, item]);
    if (error) setAnnounce(`${entry.name}: ${error}`);
    else if (!item.simulated) void run(item);
  };

  const pending = useRef(new Map<string, symbol>());
  const removals = useRef(new Set<number>());
  useEffect(
    () => () => {
      pending.current.clear();
      removals.current.forEach(clearTimeout);
      removals.current.clear();
    },
    [],
  );

  const run = async (item: Item) => {
    if (!onUpload || !item.file || pending.current.has(item.id)) return;
    const attempt = Symbol();
    pending.current.set(item.id, attempt);
    const isCurrent = () => pending.current.get(item.id) === attempt;
    try {
      await onUpload(item.file, (p) => {
        if (!isCurrent()) return;
        setItems((list) =>
          list.map((i) =>
            i.id === item.id && i.status === "uploading"
              ? { ...i, progress: Math.max(i.progress, clamp01(p)) }
              : i,
          ),
        );
      });
      if (!isCurrent()) return;
      update(item.id, { status: "done", progress: 1 });
      setAnnounce(item.name + " uploaded");
    } catch (error) {
      if (!isCurrent()) return;
      const message = error instanceof Error && error.message ? error.message : "Upload failed";
      update(item.id, { status: "error", error: message, retryable: true });
      setAnnounce(item.name + ": " + message);
    } finally {
      if (isCurrent()) pending.current.delete(item.id);
    }
  };

  const stopDemo = () => {
    if (!autoplay || interacted.current) return;
    interacted.current = true;
    demoTimers.current.forEach(clearTimeout);
    setDragging(0);
    setItems((list) => list.filter((item) => item.file));
    setAnnounce("");
  };

  const addFiles = (files: FileList) => {
    if (!files.length) return;
    stopDemo();
    Array.from(files).forEach((file) => start({ name: file.name, size: file.size, file }));
  };

  const simulated = items.some((i) => i.status === "uploading" && i.simulated && !i.removing);
  useEffect(() => {
    if (!simulated) return;
    const t = window.setInterval(() => {
      const now = performance.now();
      setItems((list) =>
        list.map((i) => {
          if (i.status !== "uploading" || !i.simulated || i.removing) return i;
          const raw = Math.min(1, (now - i.startedAt) / i.duration);
          const progress = Math.max(i.progress, raw < 1 ? raw * (0.92 + Math.random() * 0.08) : 1);
          if (i.failAt !== undefined && progress >= i.failAt) {
            setAnnounce(`${i.name}: upload failed`);
            return {
              ...i,
              progress: i.failAt,
              status: "error",
              error: "Connection lost",
              retryable: true,
            };
          }
          if (progress >= 1) {
            setAnnounce(`${i.name} uploaded`);
            return { ...i, progress: 1, status: "done" };
          }
          return { ...i, progress };
        }),
      );
    }, 90);
    return () => clearInterval(t);
  }, [simulated]);

  const realUpload = items.some((i) => i.status === "uploading" && !i.simulated && !i.removing);
  useEffect(() => {
    if (!realUpload) return;
    const t = window.setInterval(() => setTick((n) => n + 1), 500);
    return () => clearInterval(t);
  }, [realUpload]);

  useEffect(() => {
    if (!autoplay || interacted.current) return;
    demoTimers.current = [
      window.setTimeout(() => setDragging(SAMPLE.length), 700),
      window.setTimeout(() => setDragging(0), 1900),
      ...SAMPLE.map((sample, index) => window.setTimeout(() => start(sample), 1900 + index * 140)),
    ];
    return () => demoTimers.current.forEach(clearTimeout);
  }, [autoplay]);

  const retry = (item: Item) => {
    if (!item.simulated && !onUpload) return;
    update(item.id, {
      status: "uploading",
      progress: 0,
      error: undefined,
      retryable: false,
      failAt: undefined,
      startedAt: performance.now(),
    });
    if (!item.simulated) void run(item);
  };
  const remove = (id: string) => {
    update(id, { removing: true });
    pending.current.delete(id);
    const timer = window.setTimeout(() => {
      removals.current.delete(timer);
      setItems((list) => list.filter((i) => i.id !== id));
    }, 480);
    removals.current.add(timer);
  };
  const clearDone = () => {
    stopDemo();
    itemsRef.current.filter((i) => i.status !== "uploading").forEach((i) => remove(i.id));
  };

  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");
  const onDragEnter = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    stopDemo();
    depth.current += 1;
    setDragging(Math.max(1, e.dataTransfer.items.length));
  };
  const onDragOver = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };
  const onDragLeave = () => {
    depth.current = Math.max(0, depth.current - 1);
    if (!depth.current) setDragging(0);
  };
  const onDrop = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth.current = 0;
    setDragging(0);
    addFiles(e.dataTransfer.files);
  };

  const visible = items.filter((i) => !i.removing);
  const uploading = visible.filter((i) => i.status === "uploading");
  const done = visible.filter((i) => i.status === "done");
  const failed = visible.filter((i) => i.status === "error");
  const now = performance.now();

  let summary: ReactNode = null;
  if (visible.length) {
    if (uploading.length) {
      const total = uploading.reduce((s, i) => s + i.size, 0);
      const sent = uploading.reduce((s, i) => s + i.size * i.progress, 0);
      const label = `Uploading ${num.format(uploading.length)} of ${num.format(visible.length)}`;
      summary = (
        <span className="min-w-0 truncate text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:fill-mode-both">
          <span className="relative inline-block">
            {label}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 whitespace-nowrap bg-[linear-gradient(90deg,transparent_38%,var(--card)_50%,transparent_62%)] bg-[length:300%_100%] bg-clip-text bg-no-repeat text-transparent motion-safe:animate-[shimmer_1.6s_linear_infinite] motion-reduce:hidden dark:bg-[linear-gradient(90deg,transparent_38%,rgba(255,255,255,0.82)_50%,transparent_62%)]"
            >
              {label}
            </span>
          </span>
          <span className="mx-[5px] text-muted-foreground/50">·</span>
          {formatPart(sent, total)}
        </span>
      );
    } else {
      summary = (
        <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:fill-mode-both">
          {failed.length ? (
            <Glyph d={icons.alertCircle} solid className="size-4 text-warning" />
          ) : (
            <Glyph d={icons.checkCircle} solid className="size-4 text-success" />
          )}
          <span className="min-w-0 truncate">
            {visible.some((i) => i.simulated) && "Demo · "}
            {failed.length
              ? `${num.format(done.length)} of ${num.format(visible.length)} uploaded`
              : `${num.format(done.length)} ${done.length === 1 ? "file" : "files"} uploaded`}
          </span>
        </span>
      );
    }
  }

  return (
    <div
      data-slot="dropzone"
      data-simulated={visible.some((i) => i.simulated) || undefined}
      className={cn(
        "@container relative box-border grid w-full max-w-[520px] font-sans text-[13px] leading-5 font-normal text-foreground antialiased",
        className,
      )}
    >
      <div
        data-slot="dropzone-card"
        className="overflow-hidden rounded-lg border border-border/80 bg-card shadow-xs forced-colors:border-[CanvasText]"
      >
        <div
          ref={bodyRef}
          data-slot="dropzone-body"
          className="overflow-hidden transition-[height] duration-[360ms] [transition-timing-function:var(--ui-ease)] motion-reduce:transition-none"
        >
          <div ref={innerRef} data-slot="dropzone-inner" className="flow-root px-2 pt-2 pb-1">
            <input
              ref={input}
              id={inputId}
              type="file"
              multiple
              accept={accept?.join(",")}
              hidden
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              data-slot="dropzone-area"
              data-dragging={dragging > 0 || undefined}
              aria-describedby={`${inputId}-hint`}
              className={cn(
                "group/area relative mb-1 grid w-full cursor-pointer justify-items-center rounded-lg border border-dashed px-4 pt-6 pb-5 text-center transition-[background-color,border-color] duration-160 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none @max-[420px]:px-3 @max-[420px]:pt-5 @max-[420px]:pb-4",
                dragging > 0
                  ? "border-info bg-info-soft/45 dark:bg-info-soft/30"
                  : "border-border bg-card hover:border-input hover:bg-muted/35",
              )}
              onClick={() => {
                stopDemo();
                input.current?.click();
              }}
              onDragEnter={onDragEnter}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
            >
              <Stack dragging={dragging > 0} />
              <span
                data-slot="dropzone-title"
                className="text-[13px] leading-5 font-medium text-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-250 motion-safe:fill-mode-both"
                key={dragging ? "drop" : "idle"}
              >
                {dragging ? (
                  `Release to upload ${dragging === 1 ? "1 file" : `${num.format(dragging)} files`}`
                ) : (
                  <>
                    <span className="[@media(hover:none)_and_(pointer:coarse)]:hidden">
                      Drop files here or <span className="text-info">browse</span>
                    </span>
                    <span className="hidden [@media(hover:none)_and_(pointer:coarse)]:inline">
                      Tap to <span className="text-info">choose files</span>
                    </span>
                  </>
                )}
              </span>
              <span
                data-slot="dropzone-hint"
                className="text-xs leading-4 text-muted-foreground [overflow-wrap:anywhere]"
                id={`${inputId}-hint`}
              >
                {hintText}
              </span>
            </button>

            <ul
              data-slot="dropzone-list"
              className="m-0 grid max-h-[360px] list-none overflow-y-auto overscroll-contain p-0"
              aria-label="Uploads"
            >
              {items.map((item, index) => (
                <UploadRow
                  key={item.id}
                  item={item}
                  index={index}
                  now={now}
                  onRetry={retry}
                  onRemove={remove}
                />
              ))}
            </ul>
          </div>
        </div>

        <div
          data-slot="dropzone-foot"
          className="flex h-11 items-center justify-between gap-3 border-t border-border/60 ps-4 pe-2 text-xs leading-4 text-muted-foreground tabular-nums @max-[420px]:ps-3 [@media(hover:none)_and_(pointer:coarse)]:h-[52px]"
        >
          {summary ?? (
            <span className="min-w-0 truncate motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:fill-mode-both">
              No files yet
            </span>
          )}
          {(done.length > 0 || failed.length > 0) && !uploading.length && (
            <button
              type="button"
              data-slot="dropzone-clear"
              className="h-7 flex-none cursor-pointer rounded-[6px] border border-border/80 bg-card px-2.5 text-[13px] leading-5 font-medium text-foreground shadow-xs transition-colors duration-120 hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:fill-mode-both motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-[34px] [@media(hover:none)_and_(pointer:coarse)]:px-3"
              onClick={clearDone}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}
