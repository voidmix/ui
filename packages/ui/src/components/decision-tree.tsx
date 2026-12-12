"use client";
import { useSchedule } from "../internal/use-schedule";

import { cva } from "class-variance-authority";
import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { getActiveElement } from "../lib/dom";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { prefersReducedMotion as reduced } from "../internal/reduced-motion";

export type DecisionRisk = "high" | "medium" | "low";

export type DecisionFlag = { text: string; note: string; source?: string };

export type DecisionText = string | (string | DecisionFlag)[];

export type DecisionOption = {
  label: string;

  icon?: ReactNode;

  effects?: DecisionText[];

  apps?: ReactNode[];

  pick?: boolean;

  next?: DecisionStep;
};

export type DecisionStep = { question: string; options: DecisionOption[] };

export type Decision = {
  id: string;

  question: string;

  context?: string;

  agent: string;

  model?: string;

  icon?: ReactNode;

  risk?: DecisionRisk;

  options: DecisionOption[];
};

export type DecisionChoice =
  | { index: number; option: DecisionOption; then?: { index: number; option: DecisionOption } }
  | { other: string };

export type DecisionTreeHandle = {
  hover: (index: number | null) => void;

  choose: (index: number) => void;

  setOther: (text: string) => void;

  send: () => void;
  next: () => void;
  previous: () => void;

  peek: (index: number | null) => void;
};

export type DecisionTreeProps = {
  decisions: Decision[];

  onChoose?: (decision: Decision, choice: DecisionChoice) => string | void | Promise<string | void>;

  allowOther?: boolean;
  title?: string;
  ref?: Ref<DecisionTreeHandle>;
  className?: string;
};

const RISK: Record<DecisionRisk, string> = {
  high: "High risk",
  medium: "Medium risk",
  low: "Low risk",
};

const initial = (name: string) => (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "").toUpperCase() || "AI";
const fmt = new Intl.NumberFormat("en-US");

const HOLD = 1500;
const ANSWER_HOLD = 2600;
const FADE = 280;
const partsOf = (t?: DecisionText): (string | DecisionFlag)[] =>
  t === undefined ? [] : typeof t === "string" ? [t] : t;

type Link = {
  id: string;
  d: string;
  b: number;
  s?: number;
  kind: "branch" | "leaf" | "sub" | "out";
};

type Picked = {
  id: string;
  i: number;
  j?: number;
  other?: string;
  answer?: string;
  leaving?: boolean;
};

const effectsOf = (d: Decision) =>
  d.options.flatMap((o) =>
    o.next ? o.next.options.flatMap((s) => s.effects ?? []) : (o.effects ?? []),
  );

const riskBadgeVariants = cva(
  "absolute bottom-[calc(100%+6px)] start-0.5 inline-flex flex-none items-center h-5 px-[7px] rounded-sm text-[11.5px] font-medium leading-4 whitespace-nowrap forced-colors:border forced-colors:border-[CanvasText]",
  {
    variants: {
      risk: {
        high: "bg-destructive-soft text-destructive",
        medium: "bg-warning-soft text-warning",
      },
    },
  },
);

const NODE_ENTER_CLASS =
  "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-2 [&:dir(rtl)]:motion-safe:slide-in-from-right-2 motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards motion-reduce:animate-none";

const KBD_CLASS =
  "inline-grid place-items-center min-w-4 h-4 px-1 rounded-[4px] bg-muted text-muted-foreground font-sans text-[10.5px] font-medium leading-none tracking-normal [@media(pointer:coarse)]:hidden";

const PICK_SHADOW_CLASS =
  "shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--info)_32%,transparent),0_3px_8px_-4px_color-mix(in_srgb,var(--info)_18%,transparent),0_1px_2px_0_rgb(0_0_0/0.06)]";

const PICK_HOT_SHADOW_CLASS =
  "shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--info)_50%,transparent),0_8px_22px_-6px_color-mix(in_srgb,var(--info)_35%,transparent),0_2px_4px_-1px_color-mix(in_srgb,var(--info)_18%,transparent)]";

const Tick = ({ className }: { className?: string }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    className={cn("block flex-none", className)}
    aria-hidden="true"
  >
    <path
      d="M5 14L8.5 17.5L19 6.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
  </svg>
);

const Alert = ({ className }: { className?: string }) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    className={cn("block flex-none", className)}
    aria-hidden="true"
  >
    <path
      d="M13.9248 21H10.0752C5.44476 21 3.12955 21 2.27636 19.4939C1.42317 17.9879 2.60736 15.9914 4.97574 11.9985L6.90057 8.75333C9.17559 4.91778 10.3131 3 12 3C13.6869 3 14.8244 4.91777 17.0994 8.75332L19.0243 11.9985C21.3926 15.9914 22.5768 17.9879 21.7236 19.4939C20.8704 21 18.5552 21 13.9248 21Z"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    />
    <path
      d="M12 9V13"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    />
    <path
      d="M12 16.8V17"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.4"
    />
  </svg>
);

const Branches = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <circle cx="3.5" cy="8" r="2" stroke="currentColor" strokeWidth="1.4" />
    <circle cx="12.5" cy="3.5" r="2" stroke="currentColor" strokeWidth="1.4" />
    <circle cx="12.5" cy="12.5" r="2" stroke="currentColor" strokeWidth="1.4" />
    <path
      d="M5.5 8H7.5C8.3 8 8.5 7.6 8.5 6.8V5C8.5 4 9 3.5 10 3.5H10.5M8.5 8.2V11C8.5 12 9 12.5 10 12.5H10.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="1.4"
    />
  </svg>
);

const Badge = ({ size = 16 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className="block flex-none"
    aria-hidden="true"
  >
    <path
      d="M18.9905 19H19M18.9905 19C18.3678 19.6175 17.2393 19.4637 16.4479 19.4637C15.4765 19.4637 15.0087 19.6537 14.3154 20.347C13.7251 20.9374 12.9337 22 12 22C11.0663 22 10.2749 20.9374 9.68457 20.347C8.99128 19.6537 8.52349 19.4637 7.55206 19.4637C6.76068 19.4637 5.63218 19.6175 5.00949 19C4.38181 18.3776 4.53628 17.2444 4.53628 16.4479C4.53628 15.4414 4.31616 14.9786 3.59938 14.2618C2.53314 13.1956 2.00002 12.6624 2 12C2.00001 11.3375 2.53312 10.8044 3.59935 9.73817C4.2392 9.09832 4.53628 8.46428 4.53628 7.55206C4.53628 6.76065 4.38249 5.63214 5 5.00944C5.62243 4.38178 6.7556 4.53626 7.55208 4.53626C8.46427 4.53626 9.09832 4.2392 9.73815 3.59937C10.8044 2.53312 11.3375 2 12 2C12.6625 2 13.1956 2.53312 14.2618 3.59937C14.9015 4.23907 15.5355 4.53626 16.4479 4.53626C17.2393 4.53626 18.3679 4.38247 18.9906 5C19.6182 5.62243 19.4637 6.75559 19.4637 7.55206C19.4637 8.55858 19.6839 9.02137 20.4006 9.73817C21.4669 10.8044 22 11.3375 22 12C22 12.6624 21.4669 13.1956 20.4006 14.2618C19.6838 14.9786 19.4637 15.4414 19.4637 16.4479C19.4637 17.2444 19.6182 18.3776 18.9905 19Z"
      stroke="currentColor"
      strokeWidth="1.6"
    />
    <path
      d="M9 12.8929C9 12.8929 10.2 13.5447 10.8 14.5C10.8 14.5 12.6 10.75 15 9.5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.6"
    />
  </svg>
);

export function DecisionTree({
  decisions,
  onChoose,
  allowOther = true,
  title = "Decisions",
  ref,
  className,
}: DecisionTreeProps) {
  const schedule = useSchedule();

  const tipId = `${useId()}-tip`;
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const otherRef = useRef<HTMLTextAreaElement>(null);
  const growRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLSpanElement>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const flagEls = useRef(new Map<number, HTMLElement>());
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const tref = (k: string) => (el: HTMLElement | null) => {
    if (el) els.current.set(k, el);
    else els.current.delete(k);
  };

  const [done, setDone] = useState<Record<string, true>>({});
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [otherOpen, setOtherOpen] = useState(false);
  const [other, setOther] = useState("");
  const [peek, setPeek] = useState<number | null>(null);
  const [hoverFlag, setHoverFlag] = useState<number | null>(null);
  const [pressed, setPressed] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [narrow, setNarrow] = useState(false);

  const keys = new Map<Decision, string>();
  const seenIds = new Map<string, number>();
  for (const d of decisions) {
    const n = seenIds.get(d.id) ?? 0;
    seenIds.set(d.id, n + 1);
    keys.set(d, n ? `${d.id}#${n}` : d.id);
  }
  const keyOf = (d: Decision) => keys.get(d) ?? d.id;
  const list = decisions.filter((d) => !done[keyOf(d)]);
  const lastIndex = useRef(0);
  const found = list.findIndex((d) => keyOf(d) === currentId);
  const index = found >= 0 ? found : Math.min(lastIndex.current, list.length - 1);
  const current = index >= 0 ? list[index] : undefined;
  const total = decisions.length;
  const decided = Object.keys(done).length;
  useLayoutEffect(() => {
    lastIndex.current = Math.max(0, index);
    if (current && keyOf(current) !== currentId) setCurrentId(keyOf(current));
  });

  useLayoutEffect(() => {
    setHover(null);
    setPicked(null);
    setOtherOpen(false);
    setOther("");
    setPeek(null);
    setHoverFlag(null);
  }, [current && keyOf(current)]);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    setNarrow(root.clientWidth < 640);
    const ro = new ResizeObserver(() => setNarrow(root.clientWidth < 640));
    ro.observe(root);
    return () => ro.disconnect();
  }, []);

  const flash = (name: string) => {
    setPressed(name);
    later(() => setPressed((p) => (p === name ? null : p)), 220);
  };

  const finish = (d: Decision, hold: number) => {
    const fade = reduced() ? 0 : FADE;
    later(() => setPicked((p) => (p && p.id === keyOf(d) ? { ...p, leaving: true } : p)), hold);
    later(() => {
      setDone((x) => ({ ...x, [keyOf(d)]: true }));
      const keep = rootRef.current?.contains(getActiveElement());
      if (keep) schedule.frame(() => rootRef.current?.focus({ preventScroll: true }));
    }, hold + fade);
  };

  const waiting =
    current && picked?.id === keyOf(current) && picked.other === undefined && picked.j === undefined
      ? current.options[picked.i]?.next
      : undefined;
  const choose = (i: number) => {
    if (!current) return;
    const d = current;
    if (waiting && picked) {
      const s = waiting.options[i];
      if (!s) return;
      flash(`sopt:${picked.i}:${i}`);
      setHover(null);
      setPeek(null);
      setPicked({ ...picked, j: i });
      setSaid(`${s.label} – picked. ${d.agent.trim() || "The agent"} goes ahead.`);
      void onChoose?.(d, {
        index: picked.i,
        option: d.options[picked.i],
        then: { index: i, option: s },
      });
      finish(d, HOLD);
      return;
    }
    if (picked) return;
    if (allowOther && i === d.options.length) {
      flash("other");
      setOtherOpen(true);
      setHover(i);
      schedule.frame(() => otherRef.current?.focus({ preventScroll: true }));
      return;
    }
    const o = d.options[i];
    if (!o) return;
    flash(`opt:${i}`);
    setHover(null);
    setPeek(null);
    setPicked({ id: keyOf(d), i });
    if (o.next) {
      setSaid(`${o.label} – picked. Next: ${o.next.question}`);
      return;
    }
    setSaid(`${o.label} – picked. ${d.agent.trim() || "The agent"} goes ahead.`);
    void onChoose?.(d, { index: i, option: o });
    finish(d, HOLD);
  };
  const send = () => {
    const text = other.trim();
    if (!current || !text || picked) return;
    const d = current;
    flash("send");
    setPicked({ id: keyOf(d), i: d.options.length, other: text });
    setSaid(`Sent to the ${(d.agent.trim() || "Agent").toLowerCase()}: ${text}`);
    Promise.resolve(onChoose?.(d, { other: text })).then((answer) => {
      later(() => {
        const reply = answer || "Got it – I'll take it from here.";
        setPicked((p) => (p && p.id === keyOf(d) ? { ...p, answer: reply } : p));
        setSaid(`${d.agent.trim() || "Agent"}: ${reply}`);
      }, 700);
      finish(d, ANSWER_HOLD);
    });
  };
  const move = (step: number) => {
    if (list.length < 2 || !current || picked) return;
    setCurrentId(keyOf(list[(index + step + list.length) % list.length]));
  };
  const flags = current
    ? effectsOf(current)
        .flatMap((e) => partsOf(e))
        .filter((p): p is DecisionFlag => typeof p !== "string")
    : [];
  const cycleFlag = () =>
    flags.length && setPeek((p) => (p === null ? 0 : p + 1 >= flags.length ? null : p + 1));

  useImperativeHandle(ref, () => ({
    hover: (i: number | null) => (!picked || waiting) && setHover(i),
    choose,
    setOther: (text: string) => {
      if (!otherOpen) setOtherOpen(true);
      setOther(text);
    },
    send,
    next: () => move(1),
    previous: () => move(-1),
    peek: (i: number | null) => setPeek(i),
  }));

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.nativeEvent.isComposing || !current) return;
    if ((e.target as HTMLElement).closest("textarea, input")) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const run = (fn: () => void) => {
      e.preventDefault();
      fn();
    };
    const n = Number(e.key);
    const count = waiting ? waiting.options.length : current.options.length + (allowOther ? 1 : 0);
    if (n >= 1 && n <= count) return run(() => choose(n - 1));
    const keysMap: Record<string, () => void> = {
      arrowright: () => move(1),
      j: () => move(1),
      arrowleft: () => move(-1),
      k: () => move(-1),
      f: () => void cycleFlag(),
      escape: () => (peek !== null ? setPeek(null) : setOtherOpen(false)),
    };
    const fn = keysMap[e.key.toLowerCase()];
    if (fn) run(fn);
  };

  const [links, setLinks] = useState<Link[]>([]);
  useLayoutEffect(() => {
    const box = treeRef.current;
    if (!box || !current) return;
    const measure = () => {
      const page = (el: HTMLElement) => {
        let l = 0;
        let t = 0;
        for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) {
          l += e.offsetLeft;
          t += e.offsetTop;
        }
        return { l, t };
      };
      const origin = page(box);
      const R = (k: string) => {
        const el = els.current.get(k);

        if (!el || !el.offsetParent) return null;
        const p = page(el);
        const l = p.l - origin.l;
        const t = p.t - origin.t;
        return { l, t, r: l + el.offsetWidth, b: t + el.offsetHeight, h: el.offsetHeight };
      };
      const C = 8;

      const across = (x1: number, y1: number, x2: number, y2: number) => {
        const dy = y2 - y1;
        if (Math.abs(dy) < 2) return `M${x1} ${y1}H${x2}`;
        const mid = Math.round(x1 + (x2 - x1) / 2);
        const r = Math.min(C, Math.abs(dy) / 2, (x2 - x1) / 2);
        const sg = Math.sign(dy);
        return `M${x1} ${y1}H${mid - r}Q${mid} ${y1} ${mid} ${y1 + sg * r}V${y2 - sg * r}Q${mid} ${y2} ${mid + r} ${y2}H${x2}`;
      };

      const hang = (x1: number, y1: number, x2: number, y2: number) => {
        if (x2 - x1 < 2) return `M${x1} ${y1}V${y2}`;
        const r = Math.min(C, (y2 - y1) / 2, (x2 - x1) / 2);
        return `M${x1} ${y1}V${y2 - r}Q${x1} ${y2} ${x1 + r} ${y2}H${x2}`;
      };
      const root = R("root");
      if (!root) return;
      const next: Link[] = [];
      const n = current.options.length + (allowOther ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const o = R(`opt:${i}`);
        if (!o) continue;

        const isOther = i === current.options.length;
        const oc = isOther ? o.t + 18 : o.t + o.h / 2;
        next.push({
          id: `b${i}`,
          b: i,
          kind: "branch",
          d: narrow
            ? hang(root.l + 18, root.b, o.l, o.t + Math.min(18, o.h / 2))
            : across(root.r, root.t + root.h / 2, o.l, oc),
        });
        const lf = R(`leaf:${i}`) ?? R(`subq:${i}`);
        if (lf)
          next.push({
            id: `l${i}`,
            b: i,
            kind: "leaf",
            d: narrow
              ? hang(o.l + 16, o.b, lf.l, lf.t + Math.min(14, lf.h / 2))
              : across(o.r, o.t + o.h / 2, lf.l, lf.t + lf.h / 2),
          });

        const sq = R(`subq:${i}`);
        const subs = current.options[i]?.next?.options ?? [];
        if (sq)
          subs.forEach((_, j) => {
            const so = R(`sopt:${i}:${j}`);
            if (so)
              next.push({
                id: `s${i}-${j}`,
                b: i,
                s: j,
                kind: "sub",
                d: hang(sq.l + 14, sq.b, so.l, so.t + Math.min(16, so.h / 2)),
              });
          });
      }

      const outEl = els.current.get("out");
      if (outEl && picked) {
        const from =
          (picked.j !== undefined ? R(`sopt:${picked.i}:${picked.j}`) : null) ??
          R(`leaf:${picked.i}`) ??
          R(`opt:${picked.i}`);
        if (from && picked.other !== undefined && !narrow) {
          outEl.style.left = `${from.r + 24}px`;

          outEl.style.maxWidth = `${Math.max(120, Math.min(280, box.clientWidth - (from.r + 24)))}px`;
          outEl.style.top = `${from.t}px`;
          const oc = R("out")!;
          next.push({
            id: "o",
            b: picked.i,
            kind: "out",
            d: across(from.r, from.t + 18, oc.l, oc.t + 18),
          });
        } else if (from) {
          outEl.style.left = `${from.l + 24}px`;

          outEl.style.maxWidth = `${Math.max(120, Math.min(280, box.clientWidth - (from.l + 24)))}px`;
          outEl.style.top = `${from.b + 14}px`;
          const oc = R("out")!;
          next.push({
            id: "o",
            b: picked.i,
            kind: "out",
            d: hang(from.l + 12, from.b, oc.l, oc.t + Math.min(16, oc.h / 2)),
          });
        }
      }
      const key = JSON.stringify(next);
      setLinks((prev) => (JSON.stringify(prev) === key ? prev : next));
    };
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(box);
    for (const el of els.current.values()) ro.observe(el);
    return () => ro.disconnect();
  });

  useLayoutEffect(() => {
    const box = growRef.current;
    const m = mirrorRef.current;
    const ta = otherRef.current;
    if (!box || !m || !ta) return;
    const line = 20;
    const pad = 12;
    const h = Math.min(Math.max(m.offsetHeight, 2 * line + pad), 3 * line + pad);

    if (!box.style.height) box.style.height = `${line + pad}px`;
    schedule.frame(() => {
      box.style.height = `${h}px`;
    });
    const over = m.offsetHeight > 3 * line + pad;
    ta.style.overflowY = over ? "auto" : "hidden";
    if (over) ta.scrollTop = ta.scrollHeight;
  });

  const tipIndex = hoverFlag ?? peek;

  const open = !picked || !!waiting;
  const tipFlag = tipIndex !== null && open ? flags[tipIndex] : undefined;
  useLayoutEffect(() => {
    const tip = tipRef.current;
    const body = bodyRef.current;
    const el = tipIndex !== null ? flagEls.current.get(tipIndex) : undefined;
    if (!tip || !body || !el) return;
    const b = body.getBoundingClientRect();
    const scale = body.offsetWidth ? b.width / body.offsetWidth : 1;
    const lines = el.getClientRects();
    const r = lines[0] ?? el.getBoundingClientRect();
    const rEnd = lines[lines.length - 1] ?? r;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const top = (r.top - b.top) / scale;
    const bottom = (rEnd.bottom - b.top) / scale;
    const center = (r.left + r.width / 2 - b.left) / scale;

    const above = bottom + 8 + h > body.offsetHeight - 4 && top - h - 8 >= 4;
    const left = Math.max(10, Math.min(center - w / 2, body.offsetWidth - w - 10));
    tip.style.top = `${above ? top - h - 8 : bottom + 8}px`;
    tip.style.left = `${left}px`;
    tip.style.setProperty("--x", `${center - left}px`);
    tip.dataset.side = above ? "above" : "below";
  });

  const text = (t: DecisionText, counter: { n: number }) =>
    partsOf(t).map((p, k) => {
      if (typeof p === "string") return <span key={k}>{p}</span>;
      const i = counter.n++;
      const on = tipIndex === i && open;
      return (
        <mark
          key={k}
          ref={(el) => {
            if (el) flagEls.current.set(i, el);
            else flagEls.current.delete(i);
          }}
          data-slot="decision-tree-flag"
          className={cn(
            "-mx-px px-0.5 py-px rounded-[3px] text-warning cursor-help [box-decoration-break:clone] [-webkit-box-decoration-break:clone] transition-[background-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none",
            on
              ? "bg-warning/25 shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--warning)_60%,transparent)]"
              : "bg-warning-soft shadow-[inset_0_-1px_0_color-mix(in_srgb,var(--warning)_55%,transparent)] hover:bg-warning/25 hover:shadow-[inset_0_0_0_0.5px_color-mix(in_srgb,var(--warning)_60%,transparent)]",
          )}
          data-on={on ? "" : undefined}
          tabIndex={0}
          aria-label={`${p.text} – the agent is unsure`}
          aria-describedby={on ? tipId : undefined}
          onMouseEnter={() => setHoverFlag(i)}
          onMouseLeave={() => setHoverFlag((h) => (h === i ? null : h))}
          onFocus={() => setPeek(i)}
          onBlur={() => setPeek((x) => (x === i ? null : x))}
        >
          {p.text}
        </mark>
      );
    });

  const tree = (d: Decision) => {
    const counter = { n: 0 };
    const p = picked?.id === keyOf(d) ? picked : null;
    const otherIndex = d.options.length;
    const dim = (i: number) => (p ? p.i !== i : hover !== null && hover !== i);
    const hot = (i: number) => (p ? p.i === i : hover === i);

    const live = (i: number) => !!p && p.i === i && p.other === undefined;
    const sdim = (i: number, j: number) =>
      live(i) && (p!.j !== undefined ? p!.j !== j : hover !== null && hover !== j);
    const shot = (i: number, j: number) =>
      live(i) && (p!.j !== undefined ? p!.j === j : hover === j);
    const asking = !!p && p.other === undefined && p.j === undefined && !!d.options[p.i]?.next;
    const final = !!p && !asking;
    const apps = (listApps?: ReactNode[]) =>
      !!listApps?.length && (
        <span className="flex flex-none" aria-hidden="true">
          {listApps.map((a, k) => (
            <span
              key={k}
              className={cn(
                "grid place-items-center size-5 overflow-hidden rounded-sm bg-card shadow-xs ring-[1.5px] ring-card [&_svg]:size-3 [&_img]:size-3 [&_img]:object-contain",
                k > 0 && "-ms-[3px]",
              )}
            >
              {a}
            </span>
          ))}
        </span>
      );
    const label = (o: DecisionOption, compact?: boolean) => (
      <span
        className={cn(
          "inline-flex items-center gap-[7px] min-w-0 font-medium leading-[18px] text-foreground",
          compact ? "text-[12.5px]" : "text-[13px]",
        )}
      >
        {o.icon && (
          <span
            className="grid flex-none place-items-center size-[18px] overflow-hidden rounded-[5px] bg-card shadow-xs ring-1 ring-border/70 [&_svg]:size-[11px] [&_img]:size-[11px] [&_img]:object-contain"
            aria-hidden="true"
          >
            {o.icon}
          </span>
        )}
        <span className="min-w-0 wrap-anywhere" dir="auto">
          {o.label}
        </span>
      </span>
    );
    const row = (i: number, content: ReactNode, leaf?: ReactNode) => (
      <div
        key={i}
        data-slot="decision-tree-row"
        className={cn(
          "grid grid-cols-[minmax(0,184px)_minmax(0,1fr)] items-center gap-x-6 transition-opacity duration-[280ms] motion-reduce:transition-none @max-[639px]:grid-cols-1 @max-[639px]:gap-y-2",
          NODE_ENTER_CLASS,
          dim(i) && (p ? "opacity-0 pointer-events-none" : "opacity-[0.38]"),
        )}
        data-dim={dim(i) ? "" : undefined}
        style={{ "--i": i, animationDelay: `${140 + i * 80}ms` } as CSSProperties}
        onMouseEnter={() => !p && setHover(i)}
        onMouseLeave={() => !p && !otherOpen && setHover(null)}
      >
        {content}
        {leaf}
      </div>
    );
    return (
      <div
        ref={treeRef}
        key={keyOf(d)}
        data-slot="decision-tree-graph"
        className={cn(
          "relative isolate grid grid-cols-[minmax(0,204px)_minmax(0,1fr)] items-center gap-x-7 w-full max-w-[900px] transition-opacity duration-[260ms] motion-reduce:transition-none @max-[639px]:grid-cols-1 @max-[639px]:gap-y-[18px]",
          p?.leaving && "opacity-0",
        )}
        data-picked={p ? "" : undefined}
        data-final={final ? "" : undefined}
        data-leaving={p?.leaving ? "" : undefined}
      >
        <svg
          data-slot="decision-tree-links"
          className="absolute top-0 left-0 -z-1 overflow-visible pointer-events-none"
          width="100%"
          height="100%"
          aria-hidden="true"
        >
          {links.map((l) => {
            const o = d.options[l.b];
            const sub = l.s !== undefined ? o?.next?.options[l.s] : undefined;
            const isPick = !!(l.s !== undefined ? o?.pick && sub?.pick : o?.pick);
            const isHot = l.s !== undefined ? shot(l.b, l.s) : hot(l.b);
            const isDim = dim(l.b);
            const isSoft = l.s !== undefined && sdim(l.b, l.s);
            const isSubLive = l.s !== undefined && live(l.b);
            const linkDelay =
              l.kind === "out"
                ? 120
                : l.kind === "leaf"
                  ? 360 + l.b * 80
                  : l.kind === "sub"
                    ? narrow
                      ? 80 + (l.s ?? 0) * 60
                      : 520 + l.b * 80 + (l.s ?? 0) * 60
                    : 180 + l.b * 80;
            return (
              <path
                key={l.id}
                pathLength={1}
                d={l.d}
                className={cn(
                  "fill-none [stroke-linecap:round] [stroke-dasharray:1_1] transition-[stroke,opacity,stroke-width] duration-[220ms] motion-reduce:transition-none motion-reduce:animate-none forced-colors:stroke-[CanvasText]",
                  l.kind === "out"
                    ? "motion-safe:animate-[stroke-draw_380ms_cubic-bezier(0.32,0.72,0.24,1)_both]"
                    : "motion-safe:animate-[stroke-draw_460ms_cubic-bezier(0.32,0.72,0.24,1)_both]",
                  isHot
                    ? isPick
                      ? "stroke-info/75 [stroke-width:1.25px]"
                      : "stroke-foreground/45 [stroke-width:1.25px]"
                    : isPick
                      ? "stroke-info/50 [stroke-width:0.5px]"
                      : "stroke-foreground/20 [stroke-width:0.5px]",
                  l.kind === "sub" && !isSubLive && "opacity-60",
                  isSoft && (final ? "opacity-0" : "opacity-25"),
                  isDim && (p ? "opacity-0" : "opacity-25"),
                )}
                data-kind={l.kind}
                data-pick={isPick ? "" : undefined}
                data-hot={isHot ? "" : undefined}
                data-dim={isDim ? "" : undefined}
                data-soft={isSoft ? "" : undefined}
                data-live={isSubLive ? "" : undefined}
                style={
                  { "--i": l.b, "--j": l.s ?? 0, animationDelay: `${linkDelay}ms` } as CSSProperties
                }
              />
            );
          })}
        </svg>

        <div
          ref={tref("root")}
          data-slot="decision-tree-root"
          className={cn(
            "relative grid grid-cols-1 gap-2.5 px-4 pt-3.5 pb-[15px] rounded-md bg-card shadow-card ring-1 ring-border/70 forced-colors:border forced-colors:border-[CanvasText]",
            NODE_ENTER_CLASS,
          )}
          style={{ animationDelay: "40ms" }}
        >
          {(d.risk === "high" || d.risk === "medium") && (
            <span
              data-slot="decision-tree-risk"
              className={riskBadgeVariants({ risk: d.risk })}
              data-risk={d.risk}
            >
              {RISK[d.risk]}
            </span>
          )}
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="grid flex-none place-items-center size-7 overflow-hidden rounded-sm bg-card shadow-xs ring-1 ring-border/70 text-[12px] font-medium text-muted-foreground [&_svg]:size-3.5 [&_img]:size-3.5 [&_img]:object-contain"
              aria-hidden="true"
            >
              {d.icon ?? initial(d.agent)}
            </span>
            <span className="grid flex-1 gap-px min-w-0">
              <span
                className="truncate text-[13px] font-medium leading-[18px] text-foreground"
                dir="auto"
                title={d.agent}
              >
                {d.agent}
              </span>
              {d.model && (
                <span
                  className="truncate text-[12px] leading-4 text-muted-foreground"
                  title={d.model}
                >
                  {d.model}
                </span>
              )}
            </span>
          </div>
          <h3
            className="m-0 text-[13.5px] font-medium leading-5 text-foreground text-pretty wrap-anywhere"
            dir="auto"
          >
            {d.question}
          </h3>
          {d.context && (
            <p
              className="m-0 -mt-1 text-[12px] leading-[17px] text-muted-foreground text-pretty wrap-anywhere whitespace-pre-line"
              dir="auto"
            >
              {d.context}
            </p>
          )}
        </div>

        <div
          data-slot="decision-tree-branches"
          className="grid gap-3.5 @max-[639px]:ps-[34px] @max-[380px]:ps-[26px]"
          role="group"
          aria-label="How should the agent go on?"
        >
          {d.options.map((o, i) => {
            const isHot = hot(i);
            const isPressed = pressed === `opt:${i}`;
            const isLive = live(i);
            return row(
              i,
              <button
                ref={tref(`opt:${i}`)}
                type="button"
                data-slot="decision-tree-option"
                className={cn(
                  "m-0 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5 min-w-0 px-3 py-[9px] border-0 rounded-md bg-card text-start cursor-pointer disabled:cursor-default transition-[box-shadow,transform] duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
                  o.pick
                    ? isHot
                      ? PICK_HOT_SHADOW_CLASS
                      : cn(
                          PICK_SHADOW_CLASS,
                          "hover:enabled:shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--info)_50%,transparent),0_8px_22px_-6px_color-mix(in_srgb,var(--info)_35%,transparent),0_2px_4px_-1px_color-mix(in_srgb,var(--info)_18%,transparent)]",
                        )
                    : isHot
                      ? "shadow-float ring-1 ring-border"
                      : "shadow-xs ring-1 ring-border/70 hover:enabled:shadow-float hover:enabled:ring-border",
                  isPressed && "scale-[0.98]",
                )}
                data-pick={o.pick ? "" : undefined}
                data-hot={isHot ? "" : undefined}
                data-pressed={isPressed ? "" : undefined}
                disabled={!!p}
                aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
                aria-description={`${o.label}${o.pick ? " – the agent's pick" : ""}`}
                onClick={() => choose(i)}
              >
                <kbd
                  className={cn(KBD_CLASS, i > 8 && "invisible")}
                  data-off={i > 8 ? "" : undefined}
                >
                  {i + 1}
                </kbd>
                {label(o)}
                {o.pick && (
                  <span className="col-start-2 text-[11.5px] leading-[14px] text-info">
                    Agent's pick
                  </span>
                )}
              </button>,
              o.next ? (
                <div
                  data-slot="decision-tree-sub"
                  className={cn(
                    "grid justify-items-start gap-2 min-w-0 transition-opacity duration-[280ms] motion-reduce:transition-none @max-[639px]:ms-[26px] @max-[380px]:ms-[18px]",
                    NODE_ENTER_CLASS,
                    !isLive && "[&_[data-slot=decision-tree-subq]]:bg-muted",
                  )}
                  style={{ animationDelay: `${300 + i * 80}ms` }}
                  data-live={isLive ? "" : undefined}
                  data-asking={isLive && asking ? "" : undefined}
                >
                  <div
                    ref={tref(`subq:${i}`)}
                    data-slot="decision-tree-subq"
                    className={cn(
                      "max-w-full px-2.5 py-1.5 rounded-md bg-card text-[12.5px] font-medium leading-[17px] text-foreground text-pretty wrap-anywhere forced-colors:border forced-colors:border-[CanvasText]",
                      isLive && asking
                        ? "shadow-card ring-1 ring-border"
                        : "shadow-xs ring-1 ring-border/70",
                    )}
                    dir="auto"
                  >
                    {o.next.question}
                    <span
                      className={cn(
                        "hidden ms-1.5 font-normal whitespace-nowrap text-muted-foreground",
                        !isLive && "@max-[639px]:inline",
                      )}
                    >
                      {o.next.options.length} options
                    </span>
                  </div>
                  <div
                    className={cn(
                      "grid justify-items-start gap-1.5 ps-[22px]",
                      !isLive && "@max-[639px]:hidden",
                    )}
                    role="group"
                    aria-label={o.next.question}
                  >
                    {o.next.options.map((so, j) => {
                      const isSubPick = !!(o.pick && so.pick);
                      const isSubHot = shot(i, j);
                      const isSubSoft = sdim(i, j);
                      const isSubPressed = pressed === `sopt:${i}:${j}`;
                      const subDelay = narrow ? 120 + j * 60 : 560 + i * 80 + j * 60;
                      return (
                        <button
                          key={j}
                          ref={tref(`sopt:${i}:${j}`)}
                          type="button"
                          data-slot="decision-tree-suboption"
                          className={cn(
                            "m-0 grid gap-0.5 min-w-0 max-w-full px-2.5 pt-1.5 pb-[7px] border-0 rounded-md bg-card text-start cursor-pointer disabled:cursor-default transition-[box-shadow,opacity,transform] duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [-webkit-tap-highlight-color:transparent] forced-colors:border forced-colors:border-[CanvasText]",
                            NODE_ENTER_CLASS,
                            isSubPick
                              ? isSubHot
                                ? PICK_HOT_SHADOW_CLASS
                                : cn(
                                    PICK_SHADOW_CLASS,
                                    "hover:enabled:shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--info)_50%,transparent),0_8px_22px_-6px_color-mix(in_srgb,var(--info)_35%,transparent),0_2px_4px_-1px_color-mix(in_srgb,var(--info)_18%,transparent)]",
                                  )
                              : isSubHot
                                ? "shadow-float ring-1 ring-border"
                                : "shadow-xs ring-1 ring-border/70 hover:enabled:shadow-float hover:enabled:ring-border",
                            isSubPressed && "scale-[0.98]",
                            isSubSoft &&
                              (final ? "opacity-0 pointer-events-none" : "opacity-[0.38]"),
                          )}
                          data-pick={isSubPick ? "" : undefined}
                          data-hot={isSubHot ? "" : undefined}
                          data-soft={isSubSoft ? "" : undefined}
                          data-pressed={isSubPressed ? "" : undefined}
                          style={{ "--j": j, animationDelay: `${subDelay}ms` } as CSSProperties}
                          disabled={!(isLive && asking)}
                          tabIndex={isLive && asking ? undefined : -1}
                          aria-keyshortcuts={isLive && asking ? String(j + 1) : undefined}
                          aria-description={`${so.label}${isSubPick ? " – the agent's pick" : ""}`}
                          onMouseEnter={() => isLive && asking && setHover(j)}
                          onMouseLeave={() => isLive && asking && setHover(null)}
                          onClick={() => choose(j)}
                        >
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            {isLive && asking && <kbd className={KBD_CLASS}>{j + 1}</kbd>}
                            {label(so, true)}
                            {isSubPick && (
                              <span className="text-[11.5px] leading-[14px] text-info">
                                Agent's pick
                              </span>
                            )}
                          </span>
                          {(!!so.effects?.length || !!so.apps?.length) && (
                            <span className="flex items-center gap-2.5">
                              <span className="grid gap-px min-w-0">
                                {(so.effects ?? []).map((e, k) => (
                                  <span
                                    key={k}
                                    className="text-[12px] leading-[17px] text-muted-foreground wrap-anywhere whitespace-pre-line"
                                    dir="auto"
                                  >
                                    {text(e, counter)}
                                  </span>
                                ))}
                              </span>
                              {apps(so.apps)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                (!!o.effects?.length || !!o.apps?.length) && (
                  <div
                    ref={tref(`leaf:${i}`)}
                    data-slot="decision-tree-leaf"
                    className={cn(
                      "flex items-center justify-self-start gap-3 min-w-0 px-3 py-2 rounded-md bg-muted/45 ring-1 ring-inset ring-border/70 @max-[639px]:ms-[26px] @max-[380px]:ms-[18px] forced-colors:border forced-colors:border-[CanvasText]",
                      NODE_ENTER_CLASS,
                    )}
                    style={{ animationDelay: `${300 + i * 80}ms` }}
                  >
                    <span className="grid gap-px min-w-0">
                      {(o.effects ?? []).map((e, k) => (
                        <span
                          key={k}
                          className="text-[12.5px] leading-[18px] text-muted-foreground wrap-anywhere whitespace-pre-line"
                          dir="auto"
                        >
                          {text(e, counter)}
                        </span>
                      ))}
                    </span>
                    {apps(o.apps)}
                  </div>
                )
              ),
            );
          })}
          {allowOther &&
            row(
              otherIndex,
              <div
                ref={tref(`opt:${otherIndex}`)}
                data-slot="decision-tree-other"
                className={cn(
                  "grid grid-cols-1 items-center min-w-0 p-0 rounded-md text-start transition-[box-shadow,transform] duration-200 motion-reduce:transition-none forced-colors:border forced-colors:border-[CanvasText]",
                  otherOpen || p?.other
                    ? "bg-card ring-1 ring-inset ring-border focus-within:ring-foreground/40"
                    : hot(otherIndex)
                      ? "bg-transparent shadow-float ring-1 ring-inset ring-border"
                      : "bg-transparent ring-1 ring-inset ring-border",
                )}
                data-other=""
                data-open={otherOpen || p?.other ? "" : undefined}
                data-hot={hot(otherIndex) ? "" : undefined}
              >
                {p?.other ? (
                  <span
                    className="px-3 py-1.5 text-[13px] leading-5 text-foreground whitespace-pre-wrap wrap-anywhere"
                    dir="auto"
                  >
                    {p.other}
                  </span>
                ) : otherOpen ? (
                  <div
                    ref={growRef}
                    className="relative h-8 overflow-hidden transition-[height] duration-[250ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none"
                  >
                    <span
                      ref={mirrorRef}
                      className="absolute top-0 inset-x-0 px-3 py-1.5 text-[13px] leading-5 whitespace-pre-wrap wrap-anywhere invisible pointer-events-none"
                      aria-hidden="true"
                    >
                      {other || "Tell the agent what to do instead…"}
                      {"\u200B"}
                    </span>
                    <textarea
                      ref={otherRef}
                      className="block w-full h-full m-0 px-3 py-1.5 border-0 bg-transparent font-inherit text-[13px] leading-5 text-foreground placeholder:text-muted-foreground resize-none overflow-y-hidden outline-none [scrollbar-width:thin] focus-visible:outline-none"
                      value={other}
                      rows={2}
                      placeholder="Tell the agent what to do instead…"
                      aria-label={`Your own instruction for the ${(d.agent.trim() || "Agent").toLowerCase()} – Enter sends, Shift+Enter for a new line`}
                      onChange={(e) => setOther(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.stopPropagation();
                          setOtherOpen(false);
                          setHover(null);
                          rootRef.current?.focus({ preventScroll: true });
                          return;
                        }
                        if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                        e.preventDefault();
                        send();
                      }}
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    className={cn(
                      "m-0 flex items-center gap-2 w-full px-3 py-[9px] border-0 bg-transparent rounded-[inherit] text-start cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [-webkit-tap-highlight-color:transparent]",
                      pressed === "other" && "scale-[0.98]",
                    )}
                    data-pressed={pressed === "other" ? "" : undefined}
                    disabled={!!p}
                    aria-keyshortcuts={otherIndex < 9 ? String(otherIndex + 1) : undefined}
                    onClick={() => choose(otherIndex)}
                  >
                    <kbd
                      className={cn(KBD_CLASS, otherIndex > 8 && "invisible")}
                      data-off={otherIndex > 8 ? "" : undefined}
                    >
                      {otherIndex + 1}
                    </kbd>
                    <span className="inline-flex items-center gap-[7px] min-w-0 text-[13px] font-normal leading-[18px] text-muted-foreground">
                      Other…
                    </span>
                  </button>
                )}
              </div>,
            )}
        </div>

        {final && p && (
          <div
            ref={tref("out")}
            data-slot="decision-tree-out"
            className={cn(
              "absolute z-1 grid gap-1.5 max-w-[280px] px-3 py-[9px] rounded-md bg-card motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-2 [&:dir(rtl)]:motion-safe:slide-in-from-right-2 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards motion-reduce:animate-none forced-colors:border forced-colors:border-[CanvasText]",
              p.other !== undefined
                ? "shadow-float ring-1 ring-border"
                : "shadow-card ring-1 ring-success/35",
            )}
            style={{ animationDelay: "320ms" }}
            data-kind={p.other !== undefined ? "replied" : "approved"}
          >
            {p.other !== undefined ? (
              <>
                <span className="inline-flex items-center gap-1.5 min-w-0 text-[13px] font-medium text-foreground wrap-anywhere">
                  <Tick className="size-[15px] text-success" />
                  Sent to the {(d.agent.trim() || "Agent").toLowerCase()}
                </span>
                {p.answer ? (
                  <span className="text-[12.5px] leading-[18px] text-muted-foreground wrap-anywhere motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[280ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-backwards">
                    {p.answer}
                  </span>
                ) : (
                  <span
                    className="inline-flex justify-self-start gap-1 pt-1.5 pb-1"
                    aria-label={`${d.agent} is typing`}
                  >
                    <span className="size-[5px] rounded-full bg-muted-foreground motion-safe:animate-thinking-dot" />
                    <span
                      className="size-[5px] rounded-full bg-muted-foreground motion-safe:animate-thinking-dot"
                      style={{ animationDelay: "150ms" }}
                    />
                    <span
                      className="size-[5px] rounded-full bg-muted-foreground motion-safe:animate-thinking-dot"
                      style={{ animationDelay: "300ms" }}
                    />
                  </span>
                )}
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 min-w-0 text-[13px] font-medium text-foreground wrap-anywhere">
                <Tick className="size-[15px] text-success" />
                Approved <span className="font-normal text-muted-foreground">· running</span>
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const dotsFrom = Math.max(0, Math.min(index - 3, list.length - 8));

  return (
    <div
      ref={rootRef}
      data-slot="decision-tree"
      className={cn(
        "@container relative box-border w-full outline-none font-sans text-[13px] font-normal leading-5 text-start text-muted-foreground antialiased",
        className,
      )}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onMouseDown={(e) => {
        if (!(e.target as HTMLElement).closest("button, a, input, textarea, mark"))
          schedule.frame(() => rootRef.current?.focus({ preventScroll: true }));
      }}
    >
      <header data-slot="decision-tree-head" className="flex items-center gap-2 min-w-0 mb-4">
        <span className="grid flex-none place-items-center w-4 text-info">
          <Branches />
        </span>
        <span className="min-w-0 shrink truncate font-medium text-foreground" title={title}>
          {title}
        </span>
        <span className="flex-1 min-w-0 truncate text-[12px] text-muted-foreground tabular-nums @max-[639px]:hidden">
          {list.length
            ? `${fmt.format(list.length)} waiting for you`
            : `${fmt.format(decided)} of ${fmt.format(total)} decided`}
        </span>
        {current && list.length > 1 && (
          <span
            data-slot="decision-tree-pager"
            role="group"
            className="inline-flex flex-none items-center gap-2.5 ms-auto text-[12px] leading-4 text-muted-foreground whitespace-nowrap tabular-nums"
            aria-label={`Decision ${fmt.format(index + 1)} of ${fmt.format(list.length)}`}
          >
            <span className="flex gap-1" aria-hidden="true">
              {list.slice(dotsFrom, dotsFrom + 8).map((x, k) => {
                const isOn = dotsFrom + k === index;
                return (
                  <span
                    key={keyOf(x)}
                    className={cn(
                      "size-[5px] rounded-[1.5px] transition-[background-color,transform] duration-[240ms] ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-reduce:transition-none",
                      isOn ? "bg-foreground scale-[1.15]" : "bg-border",
                    )}
                    data-on={isOn ? "" : undefined}
                  />
                );
              })}
            </span>
            <span className="@max-[380px]:hidden">
              {fmt.format(index + 1)} of {fmt.format(list.length)}
            </span>
          </span>
        )}
      </header>

      <div
        ref={bodyRef}
        data-slot="decision-tree-body"
        className="relative flex items-center justify-center min-h-[400px] pt-7 pb-11 @max-[639px]:min-h-0 @max-[639px]:pt-6 @max-[639px]:pb-10"
        data-narrow={narrow ? "" : undefined}
      >
        {current ? (
          tree(current)
        ) : (
          <div
            data-slot="decision-tree-empty"
            className="grid justify-items-center gap-1 text-center motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-[360ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none"
          >
            <span className="grid place-items-center size-11 mb-2 rounded-lg bg-card text-success shadow-xs ring-4 ring-success-soft">
              <Badge size={22} />
            </span>
            <b className="text-[15px] font-medium leading-[22px] text-foreground">All decided</b>
            <span className="text-[13px] text-muted-foreground">
              New decisions from your agents show up here.
            </span>
          </div>
        )}

        {tipFlag && (
          <div
            ref={tipRef}
            id={tipId}
            role="tooltip"
            data-slot="decision-tree-tip"
            className="absolute top-0 left-0 z-6 grid gap-0.5 w-[min(300px,calc(100%-20px))] px-3 pt-2.5 pb-[11px] rounded-lg border border-border/70 bg-popover text-popover-foreground shadow-float pointer-events-none origin-[var(--x,50%)_top] data-[side=above]:origin-[var(--x,50%)_bottom] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.32,0.72,0.24,1)] motion-safe:fill-mode-both motion-reduce:animate-none forced-colors:border-[CanvasText]"
            key={tipIndex}
          >
            <span className="inline-flex items-center gap-1.5 text-[10px] font-medium leading-4 tracking-[0.5px] uppercase text-warning">
              <Alert className="size-3" />
              Agent's note
            </span>
            <p className="m-0 text-[12.5px] leading-[18px] text-foreground text-pretty wrap-anywhere">
              {tipFlag.note}
            </p>
            {tipFlag.source && (
              <span className="justify-self-start mt-0.5 px-[7px] py-px rounded-[4px] bg-muted text-[11.5px] leading-4 text-muted-foreground max-w-full wrap-anywhere">
                {tipFlag.source}
              </span>
            )}
          </div>
        )}

        {current && waiting && (
          <p
            data-slot="decision-tree-hint"
            className="m-0 absolute bottom-2 start-0 inline-flex items-center gap-[5px] text-[12px] text-muted-foreground pointer-events-none motion-safe:animate-[fade-in_300ms_ease_600ms_backwards] motion-reduce:animate-none [@media(pointer:coarse)]:hidden"
            aria-hidden="true"
            key="then"
          >
            Then <kbd className={KBD_CLASS}>1</kbd>–
            <kbd className={KBD_CLASS}>{Math.min(9, waiting.options.length)}</kbd>
          </p>
        )}

        {current && !picked && (
          <p
            data-slot="decision-tree-hint"
            className="m-0 absolute bottom-2 start-0 inline-flex items-center gap-[5px] text-[12px] text-muted-foreground pointer-events-none motion-safe:animate-[fade-in_300ms_ease_600ms_backwards] motion-reduce:animate-none [@media(pointer:coarse)]:hidden"
            aria-hidden="true"
          >
            Pick a branch <kbd className={KBD_CLASS}>1</kbd>–
            <kbd className={KBD_CLASS}>
              {Math.min(9, current.options.length + (allowOther ? 1 : 0))}
            </kbd>
            {list.length > 1 && (
              <span className="inline-flex items-center gap-[5px] @max-[639px]:hidden">
                <span className="mx-[3px] text-muted-foreground/55">·</span> next{" "}
                <kbd className={KBD_CLASS}>→</kbd>
              </span>
            )}
          </p>
        )}
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {said}
      </div>
    </div>
  );
}
