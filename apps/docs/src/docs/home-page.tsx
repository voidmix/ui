import { useSearchContext } from "@fumadocs/base-ui/contexts/search";
import { ThemeSwitch } from "@fumadocs/base-ui/layouts/shared/slots/theme-switch";
import ArrowRight01Icon from "@hugeicons/core-free-icons/ArrowRight01Icon";
import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import File01Icon from "@hugeicons/core-free-icons/File01Icon";
import RotateClockwiseIcon from "@hugeicons/core-free-icons/RotateClockwiseIcon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import SparklesIcon from "@hugeicons/core-free-icons/SparklesIcon";
import Tick01Icon from "@hugeicons/core-free-icons/Tick01Icon";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { ApprovalCard, type ApprovalStatus } from "@voidmix/ui/components/approval-card";
import { Badge } from "@voidmix/ui/components/badge";
import { Button } from "@voidmix/ui/components/button";
import { Switch } from "@voidmix/ui/components/switch";
import { useEffect, useRef, useState } from "react";
import { CategoryBentoGrid, FeatureBentoGrid } from "./home-bento";
import { BrandMark } from "./layout.shared";
import { screenWorkflows } from "./workflows";

const containerClass =
  "mx-auto w-[min(100%_-_3rem,72rem)] [@media(width<=30rem)]:w-[calc(100%_-_2rem)]";
const linkHoverClass =
  "transition-colors hover:text-foreground hover:underline hover:underline-offset-[0.25em]";

const installCommand = "bun add @voidmix/ui";

const HERO_BARS = [
  { day: "M", a: 38, b: 22 },
  { day: "T", a: 52, b: 30 },
  { day: "W", a: 46, b: 28 },
  { day: "T", a: 64, b: 38 },
  { day: "F", a: 72, b: 44 },
  { day: "S", a: 58, b: 35 },
  { day: "S", a: 84, b: 50 },
] as const;

const HERO_PALETTES = [
  { id: "default", label: "Studio", swatch: "#18181b" },
  { id: "lagoon", label: "Lagoon", swatch: "#09685f" },
  { id: "iris", label: "Iris", swatch: "#6945a7" },
] as const;

type HeroPalette = (typeof HERO_PALETTES)[number]["id"];

function Arrow({ className }: { className?: string }) {
  return (
    <HugeiconsIcon
      icon={ArrowRight01Icon}
      size={16}
      strokeWidth={1.7}
      aria-hidden="true"
      className={className}
    />
  );
}

function InstallCommand() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(installCommand);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex max-w-md items-center justify-between gap-3 rounded-control border border-border bg-card py-1 pr-1 pl-3 font-mono text-xs text-foreground shadow-xs">
      <code className="overflow-x-auto whitespace-nowrap">{installCommand}</code>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied install command" : "Copy install command"}
        className="inline-flex min-h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-control px-2.5 font-sans text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <HugeiconsIcon icon={copied ? Tick01Icon : Copy01Icon} size={13} aria-hidden="true" />
        <span>{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}

function InteractiveWorkbench() {
  const [palette, setPalette] = useState<HeroPalette>("default");
  const [status, setStatus] = useState<ApprovalStatus>("pending");
  const [showEvidence, setShowEvidence] = useState(false);
  const [autoReads, setAutoReads] = useState(true);
  const evidence = "release-evidence";

  const isPristine = palette === "default" && status === "pending" && !showEvidence && autoReads;
  const reset = () => {
    setPalette("default");
    setStatus("pending");
    setShowEvidence(false);
    setAutoReads(true);
  };

  return (
    <section
      aria-labelledby="workbench-demo"
      data-palette={palette === "default" ? undefined : palette}
      className="border-b border-border bg-card/40 p-5 transition-colors sm:p-8"
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2 rounded-full bg-success" />
            <span className="font-mono text-[11px] font-medium text-muted-foreground uppercase">
              Interactive Preview
            </span>
          </div>
          <h2 id="workbench-demo" className="m-0 text-lg font-semibold tracking-tight">
            Voidmix Workbench
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Preview palette"
            className="inline-flex items-center rounded-control border border-border bg-background p-0.5 shadow-xs"
          >
            {HERO_PALETTES.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={palette === p.id}
                onClick={() => setPalette(p.id)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[calc(var(--radius-control)-2px)] px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
              >
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: p.swatch }}
                />
                <span>{p.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={reset}
            disabled={isPristine}
            className="inline-flex h-8 items-center gap-1.5 rounded-control border border-border bg-background px-2.5 text-xs font-medium text-muted-foreground shadow-xs enabled:cursor-pointer enabled:hover:text-foreground disabled:opacity-45"
          >
            <HugeiconsIcon icon={RotateClockwiseIcon} size={13} aria-hidden="true" />
            <span>Reset demo</span>
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Left: Controls + Throughput */}
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-1">
          <div className="flex flex-col justify-between gap-3 rounded-panel border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground">
                Controls &amp; status
              </span>
              <div className="flex items-center gap-1">
                <Badge tone="info">Web</Badge>
                <Badge tone="success">Native</Badge>
              </div>
            </div>
            <Switch
              size="sm"
              label="Auto-approve safe reads"
              checked={autoReads}
              onChange={(event) => setAutoReads(event.target.checked)}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <Button size="sm" icon={<HugeiconsIcon icon={SparklesIcon} />}>
                Run
              </Button>
              <Button size="sm" variant="secondary">
                Inspect
              </Button>
              <Button size="sm" variant="ghost">
                Diff
              </Button>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-2.5 rounded-panel border border-border bg-card p-4 shadow-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-muted-foreground">Agent throughput</div>
                <div className="mt-0.5 flex items-baseline gap-1.5">
                  <span className="text-xl font-semibold tracking-tight text-card-foreground tabular-nums">
                    1,428
                  </span>
                  <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground">
                    +18%
                  </span>
                </div>
              </div>
              <Link
                to="/docs/$"
                params={{ _splat: "charts" }}
                className={`text-xs font-medium text-muted-foreground ${linkHoverClass}`}
              >
                Charts
              </Link>
            </div>

            <div
              className="flex items-end justify-between gap-1.5 pt-1"
              style={{ height: 56 }}
              aria-hidden="true"
            >
              {HERO_BARS.map((bar, idx) => (
                <div key={idx} className="flex h-full flex-1 items-end justify-center gap-0.5">
                  <span
                    className="w-full rounded-sm transition-colors"
                    style={{ height: `${bar.a}%`, backgroundColor: "var(--chart-1)" }}
                  />
                  <span
                    className="w-full rounded-sm transition-colors"
                    style={{
                      height: `${bar.b}%`,
                      backgroundColor: "var(--chart-2)",
                      opacity: 0.75,
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Human-in-the-loop Gate */}
        <div className="flex flex-col justify-between rounded-panel border border-border bg-card p-4 shadow-xs lg:col-span-3">
          <div>
            <ApprovalCard
              title="Deploy release #418 to ui.voidmix.com"
              description="307 catalog entries and edge bundle verified. Confirm rollout or hold for review."
              status={status}
              approveLabel="Approve"
              denyLabel="Request changes"
              allowAlways={false}
              shortcuts={false}
              onApprove={() => setStatus("approved")}
              onDeny={() => setStatus("denied")}
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                aria-expanded={showEvidence}
                aria-controls={evidence}
                onClick={() => setShowEvidence((previous) => !previous)}
                className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-control px-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <HugeiconsIcon icon={File01Icon} size={14} aria-hidden="true" />
                {showEvidence ? "Hide validation evidence" : "Inspect validation evidence"}
              </button>
              <p role="status" className="m-0 text-xs text-muted-foreground">
                {status === "approved" && "Decision logged. Edge rollout queued for production."}
                {status === "denied" && "Decision logged. Release held for reviewer follow-up."}
              </p>
            </div>

            <dl id={evidence} hidden={!showEvidence} className="mt-2 text-xs [&_dt]:font-medium">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-t border-border py-2">
                <dt>Web &amp; React Native tokens</dt>
                <dd className="font-mono text-success">47 / 47 tokens matched</dd>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-t border-border py-2">
                <dt>Edge worker bundle</dt>
                <dd className="font-mono text-muted-foreground">10.4 KiB gzip · 0 errors</dd>
              </div>
            </dl>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
            <span>Scoped light/dark theme variables</span>
            <Link
              to="/create"
              className="inline-flex items-center gap-1 font-medium text-foreground transition-colors hover:text-muted-foreground"
            >
              <span>Open Theme Studio</span>
              <Arrow />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function HomeWorkflowIndex() {
  return (
    <section
      id="workflows"
      aria-labelledby="workflows-title"
      className="grid gap-x-10 gap-y-5 p-5 sm:p-8 lg:grid-cols-5"
    >
      <div className="lg:col-span-2">
        <h2
          id="workflows-title"
          className="m-0 text-lg font-semibold tracking-tight text-foreground"
        >
          Find a workflow
        </h2>
        <p className="mt-2 max-w-[30ch] text-xs leading-relaxed text-muted-foreground">
          Each page pairs a complete screen with the smaller components you can adopt on their own.
        </p>
      </div>
      <ul className="m-0 list-none p-0 lg:col-span-3">
        {screenWorkflows.map((workflow) => (
          <li key={workflow.group} className="border-t border-border first:border-t-0">
            <Link
              to="/docs/$"
              params={{ _splat: `screens/${workflow.screen}` }}
              className="group -mx-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-control px-3 py-3 text-sm transition-colors hover:bg-muted"
            >
              <span className="font-semibold text-foreground">{workflow.title}</span>
              <span className="col-start-1 text-xs text-muted-foreground">{workflow.question}</span>
              <Arrow className="col-start-2 row-span-2 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground motion-reduce:transition-none" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomePage() {
  const { setOpenSearch } = useSearchContext();

  return (
    <div className="relative flex flex-1 flex-col overflow-x-clip bg-background text-foreground [&_:is(a,button):focus-visible]:outline-2 [&_:is(a,button):focus-visible]:outline-offset-4 [&_:is(a,button):focus-visible]:outline-ring">
      <a
        className="absolute top-0 left-4 z-40 -translate-y-[130%] bg-card px-4 py-2.5 focus:translate-y-2.5"
        href="#main-content"
      >
        Skip to content
      </a>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/80 backdrop-blur-md">
        <div
          className={`${containerClass} flex min-h-16 items-center justify-between gap-4 [@media(width<=30rem)]:min-h-14`}
        >
          <Link to="/" aria-label="Voidmix UI home" className="shrink-0 whitespace-nowrap">
            <BrandMark />
          </Link>
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-[clamp(0.75rem,2.2vw,1.5rem)] text-[0.875rem] font-medium text-muted-foreground"
          >
            <Link
              to="/docs/$"
              params={{ _splat: "components" }}
              className={`${linkHoverClass} [@media(width<=32rem)]:hidden`}
            >
              Components
            </Link>
            <Link to="/docs" className={linkHoverClass}>
              Docs
            </Link>
            <Link to="/create" className={`${linkHoverClass} [@media(width<=36rem)]:hidden`}>
              Create
            </Link>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOpenSearch(true)}
                aria-label="Search documentation"
                className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-control border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <HugeiconsIcon icon={Search01Icon} size={14} aria-hidden="true" />
                <span className="hidden sm:inline">Search</span>
                <kbd className="hidden rounded border border-border bg-muted px-1 py-0.5 font-mono text-[0.6875rem] leading-none text-muted-foreground sm:inline">
                  ⌘K
                </kbd>
              </button>
              <a
                href="https://github.com/voidmix/ui"
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub repository"
                title="GitHub"
                className="inline-flex size-8 items-center justify-center rounded-control border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground [@media(width<=24rem)]:hidden"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="15"
                  height="15"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                </svg>
              </a>
              <ThemeSwitch className="cursor-pointer rounded-control! border border-border bg-card p-0.5 *:rounded-[calc(var(--radius-control)-2px)]!" />
            </div>
          </nav>
        </div>
      </header>

      {/* Architectural framed main canvas */}
      <main id="main-content" className="relative flex-1">
        <div className={`${containerClass} border-x border-border`}>
          {/* Band 1: Efferd-inspired compact 2-column Hero */}
          <section
            aria-labelledby="home-title"
            className="grid items-center gap-8 border-b border-border p-6 sm:p-10 lg:grid-cols-2 lg:gap-12 lg:py-14"
          >
            <div className="flex flex-col items-start gap-5">
              <Link
                to="/docs/$"
                params={{ _splat: "charts" }}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs transition-colors hover:text-foreground"
              >
                <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
                <span>Charts for React</span>
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={12} aria-hidden="true" />
              </Link>

              <h1
                id="home-title"
                className="m-0 text-[clamp(2.25rem,3.8vw,3.25rem)] leading-[1.06] font-[650] tracking-[-0.035em] text-balance"
              >
                React components for apps and agents.
              </h1>

              <div className="flex flex-wrap items-center gap-2.5 text-sm font-medium">
                <Link
                  to="/docs/$"
                  params={{ _splat: "react" }}
                  className="group inline-flex h-10 items-center gap-2 rounded-control bg-primary px-4 text-primary-foreground transition-colors hover:bg-[color-mix(in_srgb,var(--primary),var(--primary-foreground)_10%)]"
                >
                  React UI{" "}
                  <Arrow className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </Link>
                <Link
                  to="/docs/$"
                  params={{ _splat: "agent" }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-control border border-border bg-card px-4 text-foreground shadow-xs transition-colors hover:bg-muted"
                >
                  <HugeiconsIcon icon={SparklesIcon} size={14} aria-hidden="true" />
                  Agent UI
                </Link>
                <Link
                  to="/docs"
                  className={`px-2 text-muted-foreground ${linkHoverClass} [@media(width<=28rem)]:hidden`}
                >
                  Browse docs
                </Link>
              </div>
            </div>

            <div className="grid min-w-0 gap-5 lg:border-l lg:border-border lg:pl-10">
              <p className="m-0 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Install the controls you need. Bring editable forms, dashboards and approval flows
                into your own project, then connect them to your data.
              </p>
              <InstallCommand />
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
                <Link to="/docs/$" params={{ _splat: "mcp" }} className={linkHoverClass}>
                  Remote MCP
                </Link>
                <a href="/llms.txt" className={`inline-flex items-center gap-1 ${linkHoverClass}`}>
                  llms.txt
                  <HugeiconsIcon icon={ArrowUpRight01Icon} size={12} aria-hidden="true" />
                </a>
                <a
                  href="/r/index.json"
                  className={`inline-flex items-center gap-1 ${linkHoverClass}`}
                >
                  shadcn Registry
                  <HugeiconsIcon icon={ArrowUpRight01Icon} size={12} aria-hidden="true" />
                </a>
              </div>
            </div>
          </section>

          {/* Band 2: Full-width Visual Category Bento Grid */}
          <CategoryBentoGrid />

          {/* Band 3: Live Interactive Workbench */}
          <InteractiveWorkbench />

          {/* Band 4: Platform Capabilities Bento Grid */}
          <FeatureBentoGrid />

          {/* Band 5: Workflow Index */}
          <HomeWorkflowIndex />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card">
        <div className={`${containerClass} py-10`}>
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-3 lg:col-span-2">
              <Link to="/" aria-label="Voidmix UI home" className="inline-flex text-foreground">
                <BrandMark />
              </Link>
              <p
                className="m-0 text-xs leading-relaxed text-muted-foreground"
                style={{ maxWidth: "34ch" }}
              >
                Open-source UI components, agentic workflows, and cross-platform tokens built on
                Base UI, Tailwind CSS v4, and Motion.
              </p>
            </div>

            <div>
              <h3 className="m-0 mb-3 text-xs font-semibold text-foreground">Library</h3>
              <ul className="m-0 grid list-none gap-2.5 p-0 text-xs text-muted-foreground">
                <li>
                  <Link to="/docs/$" params={{ _splat: "components" }} className={linkHoverClass}>
                    Components
                  </Link>
                </li>
                <li>
                  <Link to="/docs/$" params={{ _splat: "blocks" }} className={linkHoverClass}>
                    Blocks
                  </Link>
                </li>
                <li>
                  <Link to="/docs/$" params={{ _splat: "screens" }} className={linkHoverClass}>
                    Screens
                  </Link>
                </li>
                <li>
                  <Link to="/docs/$" params={{ _splat: "charts" }} className={linkHoverClass}>
                    Charts
                  </Link>
                </li>
                <li>
                  <Link to="/docs/$" params={{ _splat: "native" }} className={linkHoverClass}>
                    React Native
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="m-0 mb-3 text-xs font-semibold text-foreground">Platform</h3>
              <ul className="m-0 grid list-none gap-2.5 p-0 text-xs text-muted-foreground">
                <li>
                  <Link to="/create" className={linkHoverClass}>
                    Theme Studio
                  </Link>
                </li>
                <li>
                  <Link to="/docs/$" params={{ _splat: "installation" }} className={linkHoverClass}>
                    Installation
                  </Link>
                </li>
                <li>
                  <Link to="/docs/$" params={{ _splat: "theming" }} className={linkHoverClass}>
                    Theming
                  </Link>
                </li>
                <li>
                  <Link to="/docs/$" params={{ _splat: "icons" }} className={linkHoverClass}>
                    Icons
                  </Link>
                </li>
                <li>
                  <Link
                    to="/docs/$"
                    params={{ _splat: "design-system" }}
                    className={linkHoverClass}
                  >
                    Design System
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="m-0 mb-3 text-xs font-semibold text-foreground">Agents &amp; Links</h3>
              <ul className="m-0 grid list-none gap-2.5 p-0 text-xs text-muted-foreground">
                <li>
                  <Link to="/docs/$" params={{ _splat: "mcp" }} className={linkHoverClass}>
                    Remote MCP
                  </Link>
                </li>
                <li>
                  <a href="/llms.txt" className={linkHoverClass}>
                    llms.txt
                  </a>
                </li>
                <li>
                  <a href="/r/index.json" className={linkHoverClass}>
                    shadcn Registry
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/voidmix/ui"
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1 ${linkHoverClass}`}
                  >
                    GitHub
                    <HugeiconsIcon icon={ArrowUpRight01Icon} size={12} aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.npmjs.com/package/@voidmix/ui"
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1 ${linkHoverClass}`}
                  >
                    npm
                    <HugeiconsIcon icon={ArrowUpRight01Icon} size={12} aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6 text-xs text-muted-foreground">
            <span>© 2026 Voidmix UI. Apache-2.0 License.</span>
            <div className="flex flex-wrap items-center gap-4">
              <Link to="/docs" className={linkHoverClass}>
                Documentation
              </Link>
              <Link to="/create" className={linkHoverClass}>
                Create Theme
              </Link>
              <a
                href="https://github.com/voidmix/ui"
                target="_blank"
                rel="noreferrer"
                className={linkHoverClass}
              >
                Source
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
