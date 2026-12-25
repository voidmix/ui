import type { DocsLayoutProps } from "@fumadocs/base-ui/layouts/spacious";
import { DocsDescription, DocsTitle } from "@fumadocs/base-ui/layouts/spacious/page";
import { ThemeSwitch } from "@fumadocs/base-ui/layouts/shared/slots/theme-switch";
import Analytics01Icon from "@hugeicons/core-free-icons/Analytics01Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import Layers01Icon from "@hugeicons/core-free-icons/Layers01Icon";
import LayoutGridIcon from "@hugeicons/core-free-icons/LayoutGridIcon";
import SmartPhone01Icon from "@hugeicons/core-free-icons/SmartPhone01Icon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import Tick01Icon from "@hugeicons/core-free-icons/Tick01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { focus } from "@voidmix/ui/ui/control-styles";
import { type ComponentProps, type ReactNode, useEffect, useId, useRef, useState } from "react";

const tabIcons: Record<string, ReactNode> = {
  "root:ui": (
    <span className="inline-flex size-full items-center justify-center text-info">
      <HugeiconsIcon icon={LayoutGridIcon} size={16} aria-hidden />
    </span>
  ),
  "root:screens": (
    <span className="inline-flex size-full items-center justify-center text-warning">
      <HugeiconsIcon icon={Layers01Icon} size={16} aria-hidden />
    </span>
  ),
  "root:illustrations": (
    <span className="inline-flex size-full items-center justify-center text-[var(--ui-violet)]">
      <HugeiconsIcon icon={SparklesIcon} size={16} aria-hidden />
    </span>
  ),
  "root:charts": (
    <span
      className="inline-flex size-full items-center justify-center"
      style={{ color: "var(--ui-teal)" }}
    >
      <HugeiconsIcon icon={Analytics01Icon} size={16} aria-hidden />
    </span>
  ),
  "root:native": (
    <span className="inline-flex size-full items-center justify-center text-success">
      <HugeiconsIcon icon={SmartPhone01Icon} size={16} aria-hidden />
    </span>
  ),
};

export function VoidmixLogoMark({ className = "size-5 shrink-0" }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none">
      <defs>
        <mask id={id}>
          <rect width="24" height="24" fill="#fff" />
          <path
            d="M12 1.5A5.25 5.25 0 0 0 12 12A5.25 5.25 0 0 1 12 22.5"
            stroke="#000"
            strokeWidth="1.5"
          />
          <circle cx="12" cy="12" r="3.8" fill="#000" />
        </mask>
      </defs>
      <g mask={`url(#${id})`}>
        <path
          d="M12 1.5A10.5 10.5 0 0 0 12 22.5A5.25 5.25 0 0 0 12 12A5.25 5.25 0 0 1 12 1.5Z"
          fill="var(--ring, #ea580c)"
        />
        <path
          d="M12 1.5A10.5 10.5 0 0 1 12 22.5A5.25 5.25 0 0 0 12 12A5.25 5.25 0 0 1 12 1.5Z"
          fill="currentColor"
        />
      </g>
    </svg>
  );
}

export function BrandMark() {
  return (
    <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <VoidmixLogoMark />
      <span>Voidmix UI</span>
    </span>
  );
}

export function DocsTopActions({ className, ...props }: ComponentProps<"div">) {
  return (
    <div className={`inline-flex items-center gap-1.5 ${className ?? ""}`} {...props}>
      <a
        href="/create"
        className={`inline-flex h-8 items-center gap-1.5 rounded-control border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground shadow-xs transition-colors hover:bg-muted hover:text-foreground ${focus}`}
      >
        <HugeiconsIcon icon={SparklesIcon} size={13} aria-hidden="true" />
        <span>Create</span>
      </a>
      <a
        href="https://github.com/voidmix/ui"
        target="_blank"
        rel="noreferrer"
        aria-label="GitHub repository"
        title="GitHub"
        className={`inline-flex size-8 items-center justify-center rounded-control border border-border bg-card text-muted-foreground shadow-xs transition-colors hover:bg-muted hover:text-foreground ${focus}`}
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
          <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
        </svg>
      </a>
      <ThemeSwitch
        mode="light-dark-system"
        className={`cursor-pointer rounded-control! border border-border bg-card p-0.5 shadow-xs *:rounded-[calc(var(--radius-control)-2px)]! ${focus}`}
      />
    </div>
  );
}

export function baseOptions(): Omit<DocsLayoutProps, "tree"> {
  return {
    githubUrl: "https://github.com/voidmix/ui",
    nav: {
      title: <BrandMark />,
      url: "/",
    },
    tabs: {
      transform(option, node) {
        const icon = node.$id ? tabIcons[node.$id] : undefined;
        return icon ? { ...option, icon } : option;
      },
    },
    slots: {
      actions: DocsTopActions,
    },
    searchToggle: {
      full: {
        className: `h-9 rounded-control border-sidebar-border bg-card px-2.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground ${focus}`,
      },
    },
    themeSwitch: {
      className: `cursor-pointer rounded-control border-0 p-0 *:rounded-[calc(var(--radius-control)-2px)] ${focus}`,
    },
  };
}

const markdownCache = new Map<string, string>();

function CopyMarkdownButton({ markdownUrl }: { markdownUrl: string }) {
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    if (loading) return;
    setLoading(true);
    try {
      let text = markdownCache.get(markdownUrl);
      if (!text) {
        const res = await fetch(markdownUrl);
        if (!res.ok) return;
        text = await res.text();
        markdownCache.set(markdownUrl, text);
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={loading}
      aria-live="polite"
      className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground shadow-xs transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60 ${focus}`}
    >
      <HugeiconsIcon icon={copied ? Tick01Icon : Copy01Icon} size={14} aria-hidden />
      <span>{copied ? "Copied" : "Copy Markdown"}</span>
    </button>
  );
}

export function DocsHeading({
  title,
  description,
  markdownUrl,
}: {
  title?: string;
  description?: string;
  markdownUrl?: string;
}) {
  return (
    <header className="space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <DocsTitle className="text-3xl leading-tight font-semibold tracking-tight">
          {title}
        </DocsTitle>
        {markdownUrl && <CopyMarkdownButton markdownUrl={markdownUrl} />}
      </div>
      <DocsDescription className="mb-0 max-w-[65ch] text-base leading-relaxed text-pretty">
        {description}
      </DocsDescription>
    </header>
  );
}
