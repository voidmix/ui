"use client";

import { firstInitial as initial } from "../internal/identity";
import { cva } from "class-variance-authority";
import {
  cloneElement,
  isValidElement,
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "../lib/use-isomorphic-layout-effect";
import { cn } from "../lib/utils";
import { FigmaLogo as FigmaMark } from "../internal/integration-logos";

export type Integration = {
  id: string;
  name: string;

  domain: string;

  category: string;
  description: string;

  features?: string[];

  path?: string;
  color?: string;

  tile?: string;
  icon?: ReactNode;
  connected?: boolean;
};

export type IntegrationPickerProps = {
  labels?: { title?: string; search?: string };
  action?: "connect" | "explore";
  integrations?: Integration[];

  appName?: string;

  appIcon?: ReactNode;

  defaultSelected?: string;

  onToggle?: (id: string, connected: boolean) => void;
  onExplore?: (id: string) => void;

  onBack?: () => void;

  onClose?: () => void;
  className?: string;
};

function ClickUpMark() {
  const id = "ui-ipc-cu" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-a`} x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="#8930FD" />
          <stop offset="1" stopColor="#49CCF9" />
        </linearGradient>
        <linearGradient id={`${id}-b`} x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="#FF02F0" />
          <stop offset="1" stopColor="#FFC800" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id}-a)`}
        d="M2 18.439l3.69-2.828c1.961 2.56 4.044 3.739 6.363 3.739 2.307 0 4.33-1.166 6.203-3.704L22 18.405C19.298 22.065 15.941 24 12.053 24 8.178 24 4.788 22.078 2 18.439z"
      />
      <path
        fill={`url(#${id}-b)`}
        d="M12.04 6.15l-6.568 5.66-3.036-3.52L12.055 0l9.543 8.296-3.05 3.509z"
      />
    </svg>
  );
}

const AirtableMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#FCB400"
      d="M11.992 1.966c-.434 0-.87.086-1.28.257L1.779 5.917c-.503.208-.49.908.012 1.116l8.982 3.558a3.266 3.266 0 0 0 2.454 0l8.982-3.558c.503-.196.503-.908.012-1.116l-8.957-3.694a3.255 3.255 0 0 0-1.272-.257z"
    />
    <path
      fill="#18BFFF"
      d="M23.4 8.056a.589.589 0 0 0-.222.045l-10.012 3.877a.612.612 0 0 0-.38.564v8.896a.6.6 0 0 0 .821.552L23.62 18.1a.583.583 0 0 0 .38-.551V8.653a.6.6 0 0 0-.6-.596z"
    />
    <path
      fill="#F82B60"
      d="M.676 8.095a.644.644 0 0 0-.48.19C.086 8.396 0 8.53 0 8.69v8.355c0 .442.515.737.908.54l6.27-3.006.307-.147 2.969-1.436c.466-.22.43-.908-.061-1.092L.883 8.138a.57.57 0 0 0-.207-.044z"
    />
  </svg>
);

const CUSTOM: Record<string, () => ReactNode> = {
  figma: () => <FigmaMark />,
  clickup: () => <ClickUpMark />,
  airtable: () => <AirtableMark />,
};

const count = new Intl.NumberFormat("en");

const APP_MARK =
  "M106.447 67.3367C106.447 69.7104 104.523 71.6348 102.149 71.6348H75.928C73.5542 71.6348 71.6299 73.5591 71.6299 75.9329V102.16C71.6299 104.534 69.7056 106.458 67.3318 106.458H35.8198C35.8185 106.458 35.8174 106.459 35.8174 106.46C35.8174 106.462 35.8163 106.463 35.8149 106.463H4.29811C1.92433 106.463 0 104.539 0 102.165V39.1262C0 36.7525 1.92433 34.8281 4.29811 34.8281H30.5193C32.8931 34.8281 34.8174 32.9038 34.8174 30.53V4.29812C34.8174 1.92433 36.7417 0 39.1155 0H102.149C104.523 0 106.447 1.92433 106.447 4.29811V67.3367ZM35.8174 66.3425C35.8174 68.7163 37.7417 70.6406 40.1155 70.6406H66.3318C68.7056 70.6406 70.6299 68.7163 70.6299 66.3425V40.1155C70.6299 37.7417 68.7056 35.8174 66.3318 35.8174H40.1155C37.7417 35.8174 35.8174 37.7417 35.8174 40.1155V66.3425Z";

export const defaultIntegrations: Integration[] = [
  {
    id: "linear",
    name: "Linear",
    domain: "linear.app",
    category: "Project management",
    description: "Turn requests from chat into issues and keep their status in sync both ways.",
    features: ["Create issues from any message", "Two-way status sync", "Link issues to customers"],
    path: "M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z",
    color: "#ffffff",
    tile: "#5E6AD2",
    connected: true,
  },
  {
    id: "figma",
    tile: "#ffffff",
    name: "Figma",
    domain: "figma.com",
    category: "Design",
    description: "Preview frames where you talk about them and link designs to their tasks.",
    features: ["Live frame previews", "Comment threads in one place", "Link frames to tasks"],
    connected: false,
  },
  {
    id: "notion",
    name: "Notion",
    domain: "notion.so",
    category: "Docs & wiki",
    description: "Search your workspace while you write and save answers as pages.",
    features: ["Search pages and databases", "Save answers as pages", "Keep docs in sync"],
    path: "M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z",
    color: "currentColor",
    tile: "#ffffff",
    connected: true,
  },
  {
    id: "stripe",
    name: "Stripe",
    domain: "stripe.com",
    category: "Payments",
    description: "See customers, invoices and subscriptions next to every conversation.",
    features: [
      "Customer and invoice lookup",
      "Subscription changes as events",
      "Revenue per account",
    ],
    path: "M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z",
    color: "#ffffff",
    tile: "#635BFF",
    connected: true,
  },
  {
    id: "hubspot",
    name: "HubSpot",
    domain: "hubspot.com",
    category: "CRM",
    description: "Keep contacts and deals current – notes and calls are logged for you.",
    features: ["Sync contacts and companies", "Log activity on deals", "Trigger workflows"],
    path: "M18.164 7.93V5.084a2.198 2.198 0 001.267-1.978v-.067A2.2 2.2 0 0017.238.845h-.067a2.2 2.2 0 00-2.193 2.193v.067a2.196 2.196 0 001.252 1.973l.013.006v2.852a6.22 6.22 0 00-2.969 1.31l.012-.01-7.828-6.095A2.497 2.497 0 104.3 4.656l-.012.006 7.697 5.991a6.176 6.176 0 00-1.038 3.446c0 1.343.425 2.588 1.147 3.607l-.013-.02-2.342 2.343a1.968 1.968 0 00-.58-.095h-.002a2.033 2.033 0 102.033 2.033 1.978 1.978 0 00-.1-.595l.005.014 2.317-2.317a6.247 6.247 0 104.782-11.134l-.036-.005zm-.964 9.378a3.206 3.206 0 113.215-3.207v.002a3.206 3.206 0 01-3.207 3.207z",
    color: "#ffffff",
    tile: "#FF7A59",
    connected: false,
  },
  {
    id: "shopify",
    name: "Shopify",
    domain: "shopify.com",
    category: "Commerce",
    description: "Answer customer questions with the real order, product and stock in view.",
    features: ["Order and refund lookup", "Low-stock alerts", "Product catalog search"],
    path: "M15.337 23.979l7.216-1.561s-2.604-17.613-2.625-17.73c-.018-.116-.114-.192-.211-.192s-1.929-.136-1.929-.136-1.275-1.274-1.439-1.411c-.045-.037-.075-.057-.121-.074l-.914 21.104h.023zM11.71 11.305s-.81-.424-1.774-.424c-1.447 0-1.504.906-1.504 1.141 0 1.232 3.24 1.715 3.24 4.629 0 2.295-1.44 3.76-3.406 3.76-2.354 0-3.54-1.465-3.54-1.465l.646-2.086s1.245 1.066 2.28 1.066c.675 0 .975-.545.975-.932 0-1.619-2.654-1.694-2.654-4.359-.034-2.237 1.571-4.416 4.827-4.416 1.257 0 1.875.361 1.875.361l-.945 2.715-.02.01zM11.17.83c.136 0 .271.038.405.135-.984.465-2.064 1.639-2.508 3.992-.656.213-1.293.405-1.889.578C7.697 3.75 8.951.84 11.17.84V.83zm1.235 2.949v.135c-.754.232-1.583.484-2.394.736.466-1.777 1.333-2.645 2.085-2.971.193.501.309 1.176.309 2.1zm.539-2.234c.694.074 1.141.867 1.429 1.755-.349.114-.735.231-1.158.366v-.252c0-.752-.096-1.371-.271-1.871v.002zm2.992 1.289c-.02 0-.06.021-.078.021s-.289.075-.714.21c-.423-1.233-1.176-2.37-2.508-2.37h-.115C12.135.209 11.669 0 11.265 0 8.159 0 6.675 3.877 6.21 5.846c-1.194.365-2.063.636-2.16.674-.675.213-.694.232-.772.87-.075.462-1.83 14.063-1.83 14.063L15.009 24l.927-21.166z",
    color: "#ffffff",
    tile: "#95BF47",
    connected: false,
  },
  {
    id: "airtable",
    name: "Airtable",
    domain: "airtable.com",
    category: "Databases",
    description: "Read and update any base – rows and fields stay linked to your projects.",
    features: ["Read and write records", "Watch views for changes", "Map fields to properties"],
    tile: "#ffffff",
    connected: false,
  },
  {
    id: "webflow",
    name: "Webflow",
    domain: "webflow.com",
    category: "Website",
    description: "Publish CMS items and collect form submissions right from your workspace.",
    features: ["Publish CMS items", "Collect form submissions", "Schedule site updates"],
    path: "m24 4.515-7.658 14.97H9.149l3.205-6.204h-.144C9.566 16.713 5.621 18.973 0 19.485v-6.118s3.596-.213 5.71-2.435H0V4.515h6.417v5.278l.144-.001 2.622-5.277h4.854v5.244h.144l2.72-5.244H24Z",
    color: "#ffffff",
    tile: "#146EF5",
    connected: false,
  },
  {
    id: "vercel",
    name: "Vercel",
    domain: "vercel.com",
    category: "Developer tools",
    description: "Follow deployments, previews and failed builds without switching tabs.",
    features: ["Deployment status", "Preview links in threads", "Build failure alerts"],
    path: "m12 1.608 12 20.784H0Z",
    color: "currentColor",
    tile: "#000000",
    connected: false,
  },
  {
    id: "clickup",
    tile: "#ffffff",
    name: "ClickUp",
    domain: "clickup.com",
    category: "Project management",
    description: "Create tasks, assign owners and track due dates across your spaces.",
    features: ["Create and assign tasks", "Due date reminders", "Sync across spaces"],
    connected: false,
  },
];

const tone = (item: Integration) => {
  const t = (item.tile ?? "").toLowerCase();
  if (!t || t === "#000" || t === "#000000") return "ink" as const;
  if (t === "#fff" || t === "#ffffff") return "light" as const;
  return "brand" as const;
};

const tileVariants = cva(
  "grid place-items-center [&>img]:size-full [&>img]:rounded-[inherit] [&>img]:object-contain [&_svg]:block [&_svg]:flex-none",
  {
    variants: {
      size: {
        sm: "size-6 flex-none rounded-sm [&_svg]:size-[13px]",
        lg: "relative z-1 size-11 rounded-lg shadow-card [&_svg]:size-5",
      },
      tone: {
        brand:
          "bg-[var(--ui-ipc-brand)] text-white shadow-[0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_1px_-1px_rgb(0_0_0/0.1)]",
        light: "border border-border bg-card text-foreground shadow-xs dark:bg-muted",
        ink: "border border-border/20 bg-primary text-primary-foreground shadow-xs",
      },
    },
    defaultVariants: {
      size: "sm",
      tone: "ink",
    },
  },
);

const kbdClass =
  "inline-grid h-5 min-w-5 flex-none place-items-center rounded-[5px] border border-border px-[5px] font-sans text-[11px] leading-4 font-medium text-muted-foreground";

function Mark({ item, large }: { item: Integration; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  const letter = (
    <span className={cn("leading-none font-semibold", large ? "text-[18px]" : "text-xs")}>
      {initial(item.name)}
    </span>
  );
  if (failed) return letter;
  if (item.icon) {
    if (isValidElement(item.icon) && item.icon.type === "img") {
      const img = item.icon as ReactElement<{
        onError?: (e: SyntheticEvent<HTMLImageElement>) => void;
      }>;
      return cloneElement(img, {
        onError: (e: SyntheticEvent<HTMLImageElement>) => {
          img.props.onError?.(e);
          setFailed(true);
        },
      });
    }
    return <>{item.icon}</>;
  }
  const custom = CUSTOM[item.id];
  if (custom && !item.path) return <>{custom()}</>;
  if (!item.path) return letter;
  return (
    <svg viewBox="0 0 24 24" fill={item.color ?? "#fff"} aria-hidden="true">
      <path d={item.path} />
    </svg>
  );
}

const Row = memo(function Row({
  item,
  picked,
  optionId,
  onPick,
}: {
  item: Integration;
  picked: boolean;
  optionId: string;
  onPick: (id: string) => void;
}) {
  const kind = tone(item);
  return (
    <button
      id={optionId}
      data-slot="integration-picker-item"
      data-id={item.id}
      type="button"
      role="option"
      aria-selected={picked}
      className="relative flex h-11 flex-none cursor-pointer items-center gap-2.5 rounded-sm border-0 bg-transparent px-2 text-start text-foreground transition-colors duration-150 hover:aria-[selected=false]:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-12"
      tabIndex={-1}
      onClick={() => onPick(item.id)}
    >
      <span
        className={tileVariants({ size: "sm", tone: kind })}
        data-tone={kind}
        style={kind === "brand" ? ({ "--ui-ipc-brand": item.tile } as CSSProperties) : undefined}
      >
        <Mark item={item} />
      </span>
      <span className="grid min-w-0">
        <b
          className="truncate text-start leading-5 font-normal text-foreground"
          dir="auto"
          title={item.name}
        >
          {item.name}
        </b>
        {item.category && (
          <small
            className="truncate text-start text-xs leading-4 text-muted-foreground"
            dir="auto"
            title={item.category}
          >
            {item.category}
          </small>
        )}
      </span>
    </button>
  );
});

export function IntegrationPicker({
  integrations = defaultIntegrations,
  labels,
  action = "explore",
  appName = "Workspace",
  appIcon,
  defaultSelected,
  onToggle,
  onExplore,
  onBack,
  onClose,
  className,
}: IntegrationPickerProps) {
  const id = "ui-ipc" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(defaultSelected ?? integrations[0]?.id);
  const [connected, setConnected] = useState(
    () => new Set(integrations.filter((i) => i.connected).map((i) => i.id)),
  );

  const [grouped, setGrouped] = useState(connected);
  const [pill, setPill] = useState<{ y: number; h: number } | null>(null);

  const [swapped, setSwapped] = useState(false);
  const firstPick = useRef<string | undefined>(undefined);

  const q = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      integrations.filter(
        (i) => !q || `${i.name} ${i.domain} ${i.category}`.toLowerCase().includes(q),
      ),
    [integrations, q],
  );
  const groups = [
    { label: "Connected", items: matches.filter((i) => grouped.has(i.id)) },
    { label: "Available", items: matches.filter((i) => !grouped.has(i.id)) },
  ].filter((g) => g.items.length);
  const order = groups.flatMap((g) => g.items);
  const current = order.find((i) => i.id === selected) ?? order[0];
  const on = current ? connected.has(current.id) : false;

  useLayoutEffect(() => {
    if (firstPick.current === undefined) firstPick.current = current?.id;
    else if (current?.id !== firstPick.current) setSwapped(true);
  }, [current?.id]);

  useEffect(() => setGrouped(new Set(connected)), [q]);

  const byKeyboard = useRef(false);

  useLayoutEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-id="${current?.id}"]`);
    if (!list || !row) return setPill(null);
    setPill({ y: row.offsetTop, h: row.offsetHeight });
    if (!byKeyboard.current) return;
    byKeyboard.current = false;
    const pad = 8;
    const label =
      row.previousElementSibling?.getAttribute("data-slot") === "integration-picker-label"
        ? (row.previousElementSibling as HTMLElement).offsetHeight
        : 0;
    const top = row.offsetTop - pad - label;
    const bottom = row.offsetTop + row.offsetHeight + pad;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight)
      list.scrollTop = bottom - list.clientHeight;
  }, [current?.id, order.length, groups.length]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "/") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) =>
      el.toggleAttribute("data-paused", !e.isIntersecting),
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const pick = useCallback((itemId: string) => {
    setSelected(itemId);
    input.current?.focus({ preventScroll: true });
  }, []);

  const toggle = (item: Integration) => {
    const next = !connected.has(item.id);
    setConnected((prev) => {
      const set = new Set(prev);
      if (next) set.add(item.id);
      else set.delete(item.id);
      return set;
    });
    onToggle?.(item.id, next);
  };

  const move = (step: number) => {
    if (!order.length || !current) return;
    byKeyboard.current = true;
    const i = order.findIndex((x) => x.id === current.id);
    setSelected(order[(i + step + order.length) % order.length].id);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      move(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Enter" && current) {
      e.preventDefault();
      toggle(current);
    } else if (e.key === "Escape") {
      if (query) setQuery("");
      else onClose?.();
    } else if (e.key === "ArrowLeft" && !query && onBack) {
      e.preventDefault();
      onBack();
    }
  };

  const currentTone = current ? tone(current) : "ink";

  return (
    <div
      ref={root}
      data-slot="integration-picker"
      className={cn(
        "group/ipc @container box-border grid w-full max-w-[660px] font-sans text-[13px] leading-5 font-normal text-foreground antialiased",
        className,
      )}
      data-on={on || undefined}
      data-swapped={swapped || undefined}
    >
      <div
        data-slot="integration-picker-card"
        className="grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-lg border border-border/70 bg-card shadow-card forced-colors:border-[CanvasText]"
      >
        <div
          data-slot="integration-picker-top"
          className="flex h-12 items-center gap-1.5 border-b border-border/70 ps-2.5 pe-3 [@media(hover:none)_and_(pointer:coarse)]:h-[52px]"
        >
          {onBack ? (
            <button
              type="button"
              data-slot="integration-picker-back"
              className="grid size-7 flex-none cursor-pointer place-items-center rounded-sm border-0 bg-transparent text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:size-8"
              aria-label="Back"
              onClick={onBack}
            >
              <svg
                viewBox="0 0 16 16"
                className="block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1] [&:dir(rtl)]:-scale-x-100"
                aria-hidden="true"
              >
                <path d="M10 3.5 5.5 8l4.5 4.5" />
              </svg>
            </button>
          ) : (
            <svg
              viewBox="0 0 16 16"
              className="ms-1.5 me-1 block size-4 flex-none fill-none stroke-muted-foreground [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1]"
              aria-hidden="true"
            >
              <circle cx="7.25" cy="7.25" r="4.75" />
              <path d="m13.5 13.5-2.9-2.9" />
            </svg>
          )}
          <label className="flex h-full min-w-0 flex-1 cursor-text items-center gap-2">
            <span className="flex-none rounded-[5px] bg-muted px-1.5 py-0.5 text-xs leading-4 font-medium text-muted-foreground">
              {labels?.title ?? "Integrations"}
            </span>
            <input
              ref={input}
              value={query}
              dir="auto"
              placeholder={labels?.search ?? "Search integrations"}
              aria-label={labels?.search ?? "Search integrations"}
              aria-controls={`${id}-list`}
              aria-activedescendant={current ? `${id}-${current.id}` : undefined}
              role="combobox"
              aria-expanded="true"
              className="h-5 min-w-0 flex-1 border-0 bg-transparent p-0 font-inherit text-[13px] leading-5 text-foreground caret-ring outline-none placeholder:text-muted-foreground/60 focus-visible:outline-none"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
            />
            <kbd className={cn(kbdClass, "@max-[400px]:hidden")}>⌘/</kbd>
          </label>
        </div>

        <div
          data-slot="integration-picker-body"
          className="grid h-[356px] min-h-0 grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] @max-[560px]:h-auto @max-[560px]:grid-cols-[minmax(0,1fr)]"
        >
          <div
            ref={listRef}
            id={`${id}-list`}
            data-slot="integration-picker-list"
            className="relative min-h-0 overflow-y-auto border-e border-border/70 px-1 pb-1 [scrollbar-width:thin] @max-[560px]:max-h-[196px] @max-[560px]:border-e-0 @max-[560px]:border-b"
            role="listbox"
            aria-label="Integrations"
          >
            {pill && (
              <span
                data-slot="integration-picker-pill"
                className="pointer-events-none absolute inset-x-1 top-0 rounded-sm bg-muted [transition:transform_90ms_ease-out,height_90ms_ease-out] motion-reduce:transition-none forced-colors:border forced-colors:border-[Highlight]"
                style={{ transform: `translateY(${pill.y}px)`, height: pill.h }}
                aria-hidden="true"
              />
            )}
            {groups.map((group) => (
              <div
                key={group.label}
                role="group"
                aria-label={group.label}
                className="flex flex-col"
              >
                <span
                  data-slot="integration-picker-label"
                  className="px-2 pt-2.5 pb-1 text-[10px] leading-4 font-medium tracking-[0.5px] text-muted-foreground uppercase"
                >
                  {group.label}
                </span>
                {group.items.map((item) => (
                  <Row
                    key={item.id}
                    item={item}
                    picked={item.id === current?.id}
                    optionId={`${id}-${item.id}`}
                    onPick={pick}
                  />
                ))}
              </div>
            ))}
            {!groups.length && (
              <p className="m-0 px-2 py-3.5 text-[13px] text-muted-foreground [overflow-wrap:anywhere] [&_b]:font-medium [&_b]:text-foreground">
                No integrations match <b>“{query}”</b>
              </p>
            )}
          </div>

          <section
            data-slot="integration-picker-detail"
            className="flex min-h-0 flex-col overflow-hidden @max-[560px]:overflow-visible"
            aria-live="polite"
          >
            {current ? (
              <>
                <div
                  data-slot="integration-picker-art"
                  className="relative mx-2 mt-2 flex h-[104px] flex-none items-center justify-center gap-4 overflow-hidden rounded-md border border-border/60 bg-muted/40 @max-[560px]:h-[88px]"
                  aria-hidden="true"
                >
                  <span className="pointer-events-none absolute inset-0 grid place-items-center">
                    <i className="absolute aspect-square w-[90px] rounded-full border border-border/60" />
                    <i className="absolute aspect-square w-[146px] rounded-full border border-border/60" />
                    <i className="absolute aspect-square w-[202px] rounded-full border border-border/60" />
                    <i
                      className={cn(
                        "absolute aspect-square w-[90px] rounded-full border border-info/50 group-data-[paused]/ipc:[animation-play-state:paused]",
                        on
                          ? "motion-safe:animate-ping motion-safe:[animation-duration:2.8s] motion-safe:[animation-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:opacity-0"
                          : "opacity-0",
                      )}
                    />
                  </span>
                  <span
                    data-slot="integration-picker-app-tile"
                    className="relative z-1 grid size-11 place-items-center rounded-lg border border-[var(--ui-ipc-app-ring,color-mix(in_srgb,var(--border)_20%,transparent))] bg-[var(--ui-ipc-app,var(--primary))] text-primary-foreground shadow-card [&_svg]:block [&_svg]:size-5 [&_svg]:flex-none [&>img]:size-full [&>img]:rounded-[inherit] [&>img]:object-contain"
                  >
                    {appIcon ?? (
                      <svg viewBox="0 0 107 107" className="!size-[18px]" fill="currentColor">
                        <path d={APP_MARK} />
                      </svg>
                    )}
                  </span>
                  <span
                    data-slot="integration-picker-link"
                    className="relative z-1 grid size-7 place-items-center text-muted-foreground/50 [transition:color_300ms_ease,transform_500ms_cubic-bezier(0.22,1,0.36,1)] group-data-[on]/ipc:rotate-180 group-data-[on]/ipc:text-info motion-reduce:transition-none"
                  >
                    <svg
                      viewBox="0 0 16 16"
                      className="block size-4 flex-none fill-none stroke-current [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1]"
                    >
                      <path d="M2.5 6h10.5M10.5 3.5 13 6l-2.5 2.5M13.5 10H3M5.5 7.5 3 10l2.5 2.5" />
                    </svg>
                  </span>
                  <span
                    key={current.id}
                    data-slot="integration-picker-brand-tile"
                    className={cn(
                      tileVariants({ size: "lg", tone: currentTone }),
                      swapped &&
                        "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:zoom-in-95 motion-safe:blur-in-2 motion-safe:animation-duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
                    )}
                    data-tone={currentTone}
                    style={
                      currentTone === "brand"
                        ? ({ "--ui-ipc-brand": current.tile } as CSSProperties)
                        : undefined
                    }
                  >
                    <Mark item={current} large />
                  </span>
                </div>

                <div
                  data-slot="integration-picker-info"
                  className={cn(
                    "flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-4 pt-3 pb-4 [scrollbar-width:thin] [&>:nth-last-child(2)]:mb-4 @max-[560px]:[&>:nth-last-child(2)]:mb-3.5",
                    swapped &&
                      "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[360ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:fill-mode-both",
                  )}
                  key={`info-${current.id}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="grid min-w-0">
                      <h3
                        className="m-0 line-clamp-2 text-start text-[15px] leading-6 font-medium text-foreground [overflow-wrap:anywhere]"
                        dir="auto"
                        title={`${appName} + ${current.name}`}
                      >
                        {appName} + {current.name}
                      </h3>
                      <span className="flex min-w-0 items-center gap-1.5 text-xs leading-4 text-muted-foreground">
                        <span className="min-w-0 [overflow-wrap:anywhere]">{current.domain}</span>
                        {on && (
                          <span className="flex-none rounded-[5px] bg-success-soft px-[5px] text-[11px] leading-4 font-medium text-success motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:animation-duration-[260ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] forced-colors:border forced-colors:border-[CanvasText]">
                            Connected
                          </span>
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={`${on ? "Disconnect" : "Connect"} ${current.name}`}
                      data-slot="integration-picker-switch"
                      className="relative mt-[3px] h-[18px] w-8 flex-none cursor-pointer appearance-none rounded-sm border-0 bg-input/60 transition-colors duration-[220ms] aria-checked:bg-info after:absolute after:top-0.5 after:start-0.5 after:size-3.5 after:rounded-[4px] after:bg-card after:shadow-xs after:transition-transform after:duration-[260ms] after:ease-[cubic-bezier(0.22,1,0.36,1)] after:content-[''] aria-checked:after:translate-x-[14px] [&:dir(rtl)]:aria-checked:after:-translate-x-[14px] aria-checked:after:bg-info-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:after:transition-none dark:bg-input/80 dark:after:bg-foreground forced-colors:border forced-colors:border-[ButtonText] forced-colors:aria-checked:bg-[Highlight]"
                      onClick={() => toggle(current)}
                    />
                  </div>
                  <p
                    className="mt-2 mb-0 line-clamp-4 flex-none text-start text-[13px] leading-5 whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]"
                    dir="auto"
                    title={current.description}
                  >
                    {current.description}
                  </p>
                  {current.features?.length ? (
                    <ul className="mt-2.5 mb-0 grid list-none gap-0.5 p-0 @max-[400px]:hidden">
                      {current.features.slice(0, 3).map((f, i) => (
                        <li
                          key={i}
                          dir="auto"
                          className="flex min-w-0 items-start gap-2 text-[13px] leading-5 text-muted-foreground"
                        >
                          <svg
                            viewBox="0 0 16 16"
                            className="mt-0.5 block size-4 flex-none fill-none stroke-muted-foreground/80 [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1]"
                            aria-hidden="true"
                          >
                            <path d="m3.5 8.5 3 3 6-7" />
                          </svg>
                          <span className="min-w-0 text-start [overflow-wrap:anywhere]">{f}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <button
                    type="button"
                    data-slot="integration-picker-explore"
                    className="group/explore mt-auto inline-flex h-7 cursor-pointer items-center gap-1 self-start rounded-sm border border-border/80 bg-card ps-2.5 pe-1.5 text-[13px] leading-5 font-medium text-foreground shadow-xs transition-colors duration-150 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none [@media(hover:none)_and_(pointer:coarse)]:h-8 forced-colors:border-[ButtonText]"
                    onClick={() =>
                      action === "connect" ? toggle(current) : onExplore?.(current.id)
                    }
                  >
                    {action === "connect" ? (on ? "Disconnect" : "Connect") : "Explore integration"}
                    <svg
                      viewBox="0 0 16 16"
                      className="block size-4 flex-none fill-none stroke-muted-foreground [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:1.1] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/explore:translate-x-0.5 [&:dir(rtl)]:-scale-x-100 [&:dir(rtl)]:group-hover/explore:-translate-x-0.5 motion-reduce:transition-none"
                      aria-hidden="true"
                    >
                      <path d="M6.5 4 10.5 8l-4 4" />
                    </svg>
                  </button>
                </div>
              </>
            ) : (
              <p className="m-0 grid h-full place-items-center px-2 py-3.5 text-[13px] text-muted-foreground [overflow-wrap:anywhere]">
                Pick an integration to see what it does
              </p>
            )}
          </section>
        </div>

        <footer
          data-slot="integration-picker-footer"
          className="flex h-10 items-center justify-between gap-3 border-t border-border/70 px-3 text-xs leading-4 text-muted-foreground"
        >
          <span className="inline-flex min-w-0 items-center gap-2 whitespace-nowrap tabular-nums">
            <i
              className="size-1.5 rounded-[2px] bg-success forced-colors:bg-[Highlight]"
              aria-hidden="true"
            />
            {count.format(connected.size)} of {count.format(integrations.length)} connected
          </span>
          <span
            className="inline-flex items-center gap-0.5 whitespace-nowrap @max-[560px]:hidden"
            aria-hidden="true"
          >
            <kbd className={kbdClass}>↑</kbd>
            <kbd className={kbdClass}>↓</kbd>
            <span className="ms-1 me-2">to move</span>
            <kbd className={kbdClass}>↵</kbd>
            <span className="ms-1">to switch</span>
          </span>
        </footer>
      </div>
    </div>
  );
}
