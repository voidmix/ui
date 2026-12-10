"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type ReactElement,
} from "react";
import { cn } from "../lib/utils";
import { pixelPattern, WAVE } from "../internal/pixel-pattern";

export type AvatarSize = 20 | 24 | 32 | 40;

export type AvatarProps = Omit<ComponentPropsWithRef<"span">, "children"> & {
  name?: string;
  src?: string;
  size?: AvatarSize;
  shape?: "circle" | "square";
  status?: "online" | "away" | "busy";
  kind?: "person" | "agent";
  seed?: string;
  color?: string;
  working?: boolean;
};

const SIZE_MAP: Record<
  AvatarSize,
  {
    box: string;
    minBox: string;
    text: string;
    dot: string;
    sq: string;
    gap: string;
    squareRadius: string;
    overlap: string;
  }
> = {
  20: {
    box: "size-5",
    minBox: "min-w-5 h-5",
    text: "text-[8.5px]",
    dot: "size-1.5",
    sq: "size-[3px]",
    gap: "gap-[1px]",
    squareRadius: "rounded-[5px]",
    overlap: "-ms-[5px]",
  },
  24: {
    box: "size-6",
    minBox: "min-w-6 h-6",
    text: "text-[10px]",
    dot: "size-[7px]",
    sq: "size-[3px]",
    gap: "gap-[1.5px]",
    squareRadius: "rounded-[6px]",
    overlap: "-ms-1.5",
  },
  32: {
    box: "size-8",
    minBox: "min-w-8 h-8",
    text: "text-xs",
    dot: "size-[9px]",
    sq: "size-1",
    gap: "gap-0.5",
    squareRadius: "rounded-lg",
    overlap: "-ms-2",
  },
  40: {
    box: "size-10",
    minBox: "min-w-10 h-10",
    text: "text-sm",
    dot: "size-2.5",
    sq: "size-[5px]",
    gap: "gap-[2.5px]",
    squareRadius: "rounded-[10px]",
    overlap: "-ms-2.5",
  },
};

const HUE_CLASSES = [
  "bg-[hsl(214_70%_92%)] text-[hsl(214_48%_36%)] dark:bg-[hsl(214_28%_24%)] dark:text-[hsl(214_60%_80%)]",
  "bg-[hsl(152_70%_92%)] text-[hsl(152_48%_36%)] dark:bg-[hsl(152_28%_24%)] dark:text-[hsl(152_60%_80%)]",
  "bg-[hsl(40_70%_92%)] text-[hsl(40_48%_36%)] dark:bg-[hsl(40_28%_24%)] dark:text-[hsl(40_60%_80%)]",
  "bg-[hsl(22_70%_92%)] text-[hsl(22_48%_36%)] dark:bg-[hsl(22_28%_24%)] dark:text-[hsl(22_60%_80%)]",
  "bg-[hsl(330_70%_92%)] text-[hsl(330_48%_36%)] dark:bg-[hsl(330_28%_24%)] dark:text-[hsl(330_60%_80%)]",
  "bg-[hsl(268_70%_92%)] text-[hsl(268_48%_36%)] dark:bg-[hsl(268_28%_24%)] dark:text-[hsl(268_60%_80%)]",
  "bg-[hsl(174_70%_92%)] text-[hsl(174_48%_36%)] dark:bg-[hsl(174_28%_24%)] dark:text-[hsl(174_60%_80%)]",
  "bg-[hsl(196_70%_92%)] text-[hsl(196_48%_36%)] dark:bg-[hsl(196_28%_24%)] dark:text-[hsl(196_60%_80%)]",
];

const STATUS_DOT: Record<"online" | "away" | "busy", string> = {
  online: "bg-success",
  away: "bg-warning",
  busy: "bg-destructive",
};

export function Avatar({
  name,
  src,
  size = 32,
  shape,
  status,
  kind = "person",
  seed,
  color,
  working,
  className,
  style,
  ...rest
}: AvatarProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);

  const agent = kind === "agent";
  const scale: AvatarSize = SIZES.includes(size) ? size : 32;
  const metrics = SIZE_MAP[scale];
  const form = shape === "circle" || shape === "square" ? shape : agent ? "square" : "circle";
  const key = (seed ?? name ?? "").trim();
  const showImage = !!src && failed !== src;
  const ready = showImage && loaded === src;
  const who = name?.trim();
  const label =
    rest["aria-label"] ??
    (who ? (status && STATUS_LABEL[status] ? `${who}, ${STATUS_LABEL[status]}` : who) : undefined);
  const hueIndex = !agent && key ? hueOf(key) : null;
  const radiusClass = form === "square" ? metrics.squareRadius : "rounded-full";

  return (
    <span
      data-slot="avatar"
      data-size={scale}
      data-shape={form}
      data-kind={agent ? "agent" : "person"}
      data-hue={hueIndex ?? undefined}
      data-ready={ready ? "" : undefined}
      data-working={agent && working ? "" : undefined}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "relative inline-grid shrink-0 box-border align-middle select-none antialiased",
        metrics.box,
        className,
      )}
      style={agent && color ? ({ "--avatar-mark": color, ...style } as CSSProperties) : style}
      {...rest}
    >
      <span
        data-slot="avatar-face"
        className={cn(
          "relative grid place-items-center overflow-hidden size-full",
          radiusClass,
          agent
            ? "bg-card text-foreground"
            : hueIndex != null
              ? HUE_CLASSES[hueIndex]
              : "bg-muted text-muted-foreground",
          (ready || agent) &&
            "after:content-[''] after:absolute after:inset-0 after:rounded-[inherit] after:ring-[0.5px] after:ring-inset after:ring-foreground/10 after:pointer-events-none",
        )}
      >
        {agent ? (
          <Mark cells={pixelPattern(key || "agent")} size={scale} working={Boolean(working)} />
        ) : (
          <Initials name={name ?? ""} size={scale} hidden={ready} />
        )}
        {showImage && (
          <img
            data-slot="avatar-image"
            className={cn(
              "col-start-1 row-start-1 block size-full object-cover motion-safe:transition-opacity motion-safe:duration-150",
              ready ? "opacity-100" : "opacity-0",
            )}
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onLoad={() => setLoaded(src)}
            onError={() => setFailed(src)}
            ref={(el) => {
              if (el?.complete && el.naturalWidth > 0 && loaded !== src) setLoaded(src);
            }}
          />
        )}
      </span>
      {status && STATUS_LABEL[status] && (
        <span
          data-slot="avatar-status"
          data-status={status}
          className={cn(
            "absolute rounded-full ring-[1.5px] ring-card",
            metrics.dot,
            STATUS_DOT[status],
            form === "square" ? "-end-0.5 -bottom-0.5" : "end-0 bottom-0",
          )}
          aria-hidden="true"
        />
      )}
    </span>
  );
}

export type AvatarGroupProps = ComponentPropsWithRef<"div"> & {
  max?: number;
  size?: AvatarSize;
  total?: number;
};

export function AvatarGroup({
  max = 4,
  size = 32,
  total,
  className,
  children,
  ...rest
}: AvatarGroupProps) {
  const items = Children.toArray(children).filter(isValidElement) as ReactElement<AvatarProps>[];
  const scale: AvatarSize = SIZES.includes(size) ? size : 32;
  const metrics = SIZE_MAP[scale];
  const limit = Math.max(1, Math.floor(Number.isFinite(max) ? max : 4));
  const all = Math.max(items.length, Math.floor(Number.isFinite(total) ? (total as number) : 0));
  const shown = items.slice(0, limit);
  const more = all - shown.length;
  const last =
    shown[shown.length - 1]?.props.shape ??
    (shown[shown.length - 1]?.props.kind === "agent" ? "square" : "circle");
  const moreRadius = last === "square" ? metrics.squareRadius : "rounded-full";

  return (
    <div
      role="group"
      data-slot="avatar-group"
      data-size={scale}
      className={cn(
        "inline-flex items-center align-middle isolate",
        "[&_[data-slot=avatar-face]]:ring-2 [&_[data-slot=avatar-face]]:ring-card",
        className,
      )}
      {...rest}
    >
      {shown.map((item, idx) => {
        const isAvatar = item.type === Avatar;
        const overlap = idx > 0 ? metrics.overlap : undefined;
        return isAvatar
          ? cloneElement(item, {
              size: scale,
              className: cn(overlap, item.props.className),
            })
          : item;
      })}
      {more > 0 && (
        <span
          data-slot="avatar-more"
          data-shape={last}
          className={cn(
            "inline-grid place-items-center box-border px-1 font-semibold leading-none whitespace-nowrap tabular-nums bg-muted text-muted-foreground ring-2 ring-card antialiased",
            metrics.minBox,
            metrics.text,
            shown.length > 0 && metrics.overlap,
            moreRadius,
          )}
          role="img"
          aria-label={`${new Intl.NumberFormat().format(more)} more`}
        >
          {more > 99 ? "99+" : `+${more}`}
        </span>
      )}
    </div>
  );
}

const SIZES: AvatarSize[] = [20, 24, 32, 40];
const STATUS_LABEL: Record<string, string> = { online: "online", away: "away", busy: "busy" };

const hueOf = (key: string) => {
  let h = 7;
  for (const c of key) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return h % 8;
};

type Segmenter = { segment: (text: string) => Iterable<{ segment: string }> };
let segmenter: Segmenter | null | undefined;

const graphemes = (text: string): string[] => {
  if (segmenter === undefined) {
    const S = (
      Intl as unknown as {
        Segmenter?: new (locale?: string, options?: { granularity: string }) => Segmenter;
      }
    ).Segmenter;
    segmenter = S ? new S(undefined, { granularity: "grapheme" }) : null;
  }
  return segmenter ? Array.from(segmenter.segment(text), (s) => s.segment) : Array.from(text);
};
const LETTER = /[\p{L}\p{N}]/u;
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const SUFFIX = /^(jr|sr|ii|iii|iv|vi|phd|md|esq)\.?$/i;

function initialsOf(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  const lead = graphemes(words[0])[0];
  if (lead && EMOJI.test(lead) && !LETTER.test(lead)) return lead;
  const firsts = words
    .filter((w, i, all) => !(i > 0 && i === all.length - 1 && SUFFIX.test(w)))
    .map((w) => graphemes(w).find((g) => LETTER.test(g)))
    .filter((g): g is string => !!g);
  if (!firsts.length) return lead ?? "";
  const pair = firsts.length > 1 ? firsts[0] + firsts[firsts.length - 1] : firsts[0];
  return pair.toLocaleUpperCase();
}

function Initials({ name, size, hidden }: { name: string; size: AvatarSize; hidden: boolean }) {
  const text = initialsOf(name);
  return (
    <span
      data-slot="avatar-initials"
      className={cn(
        "col-start-1 row-start-1 font-semibold leading-none tracking-normal whitespace-nowrap",
        SIZE_MAP[size].text,
        hidden && "invisible",
      )}
      dir="auto"
      aria-hidden="true"
    >
      {text || (
        <svg
          className="block"
          style={{ width: size * 0.55, height: size * 0.55 }}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 21C19.713 17.269 16.729 14.315 12.995 14.066L12 14C11.645 14.01 11.313 14.023 11.001 14.038C7.3 14.219 4.284 17.306 4 21" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      )}
    </span>
  );
}

function Mark({ cells, size, working }: { cells: number[]; size: AvatarSize; working: boolean }) {
  const metrics = SIZE_MAP[size];
  return (
    <span
      data-slot="avatar-mark"
      className={cn("col-start-1 row-start-1 grid grid-cols-3", metrics.gap)}
      aria-hidden="true"
    >
      {cells.map((on, i) => (
        <i
          key={i}
          data-on={on ? "" : undefined}
          className={cn(
            "block rounded-[1px] bg-[var(--avatar-mark,var(--info))] motion-safe:transition-opacity motion-safe:duration-200",
            metrics.sq,
            on ? "opacity-100" : working ? "opacity-15 motion-reduce:opacity-0" : "opacity-0",
            working && "motion-safe:animate-thinking-dot",
          )}
          style={{ animationDelay: `${WAVE[i]}ms` }}
        />
      ))}
    </span>
  );
}
