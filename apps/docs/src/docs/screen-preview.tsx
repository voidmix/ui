import { Link, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@voidmix/ui/lib/utils";
import { focus } from "@voidmix/ui/ui/control-styles";
import type { Entry } from "./entries";

type Layout = "flat" | "inset";
const desktop = { width: 1440, height: 900 };

export function screenSearch(search: Record<string, unknown>): { shell?: Layout } {
  return search.shell === "flat" || search.shell === "inset" ? { shell: search.shell } : {};
}

export function useScreenLayout(entry?: Entry) {
  // Prerendered documents have no search string. Read the browser URL after hydration.
  const router = useRouter();
  const shell = useSyncExternalStore(
    router.history.subscribe,
    () =>
      screenSearch({ shell: new URLSearchParams(router.history.location.search).get("shell") })
        .shell,
    () => undefined,
  );
  if (
    entry?.section !== "screens" ||
    entry.slug.startsWith("assistant-setup-") ||
    entry.slug === "workspace-shell-flat"
  )
    return undefined;
  return shell ?? (entry.slug === "workflow-editor" ? "flat" : "inset");
}

const phoneQuery = "(max-width: 639px)";
function subscribeSize(notify: () => void) {
  const media = window.matchMedia(phoneQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

const noSubscription = () => () => {};
const preferenceKey = (phone: boolean) =>
  phone ? "voidmix-ui:preview-size-mobile" : "voidmix-ui:preview-size-desktop";

// Keep explicit choices for this tab, separately for phone and desktop layouts.
export function usePreviewSize(enabled: boolean) {
  const [choices, setChoices] = useState<Record<string, boolean>>({});
  const responsive = useSyncExternalStore(
    enabled ? subscribeSize : noSubscription,
    () => {
      if (!enabled) return false;
      const phone = window.matchMedia(phoneQuery).matches;
      const key = preferenceKey(phone);
      if (key in choices) return choices[key];
      try {
        const saved = sessionStorage.getItem(key);
        if (saved) return saved === "responsive";
      } catch {
        // Storage can be disabled in embedded documents.
      }
      return phone;
    },
    () => false,
  );
  function choose(fluid: boolean) {
    const key = preferenceKey(window.matchMedia(phoneQuery).matches);
    setChoices((prev) => ({ ...prev, [key]: fluid }));
    try {
      sessionStorage.setItem(key, fluid ? "responsive" : "desktop");
    } catch {
      // The in-memory choice still applies.
    }
  }
  return [responsive, choose] as const;
}

const choice = cn(
  "inline-flex h-7 cursor-pointer items-center rounded-control px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground data-[selected]:bg-card data-[selected]:text-foreground data-[selected]:shadow-xs",
  focus,
);
const group = "inline-flex items-center gap-0.5 rounded-panel bg-muted p-0.5";

export function ScreenControls({
  layout,
  responsive,
  onResponsive,
}: {
  layout?: Layout;
  responsive: boolean;
  onResponsive: (responsive: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {layout && (
        <div role="group" aria-label="Sidebar layout" className={group}>
          {(["inset", "flat"] as const).map((option) => (
            <Link
              key={option}
              to="."
              search={(prev) => ({ ...prev, shell: option })}
              resetScroll={false}
              replace
              className={choice}
              data-selected={layout === option || undefined}
              aria-current={layout === option ? "true" : undefined}
            >
              {option === "flat" ? "Flat" : "Inset"}
            </Link>
          ))}
        </div>
      )}
      <div role="group" aria-label="Preview size" className={group}>
        {["Desktop", "Responsive"].map((label) => {
          const fluid = label === "Responsive";
          return (
            <button
              key={label}
              type="button"
              className={choice}
              data-selected={responsive === fluid || undefined}
              aria-pressed={responsive === fluid}
              onClick={() => onResponsive(fluid)}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ScreenPreview({
  entry,
  layout,
  responsive,
}: {
  entry: Entry;
  layout?: Layout;
  responsive: boolean;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(0);
  // Change the shell in place so a layout switch preserves the canvas and open panels.
  function syncLayout() {
    const root = frame.current?.contentDocument?.documentElement;
    if (root && layout) root.dataset.shell = layout;
  }
  useEffect(syncLayout, [layout]);
  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    const observer = new ResizeObserver(([size]) => {
      setScale(Math.min(1, size.contentRect.width / desktop.width));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Scale the frame, keeping viewport units, pointer coordinates and portals inside the demo.
  return (
    <div
      ref={stage}
      className={
        responsive
          ? "relative h-[clamp(560px,80dvh,900px)]"
          : "relative mx-auto aspect-[8/5] max-w-[1440px]"
      }
    >
      <iframe
        ref={frame}
        onLoad={syncLayout}
        data-screen-preview=""
        title={entry.title + " interactive preview"}
        src={`/preview/${entry.id}`}
        className="absolute inset-0 block origin-top-left border-0"
        style={
          responsive
            ? { width: "100%", height: "100%" }
            : { ...desktop, maxWidth: "none", transform: `scale(${scale})` }
        }
      />
    </div>
  );
}
