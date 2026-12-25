"use client";

import { ThemeSwitch } from "@fumadocs/base-ui/layouts/shared/slots/theme-switch";
import { Tabs } from "@base-ui/react/tabs";
import ArrowUpRight01Icon from "@hugeicons/core-free-icons/ArrowUpRight01Icon";
import CodeIcon from "@hugeicons/core-free-icons/CodeIcon";
import ComputerIcon from "@hugeicons/core-free-icons/ComputerIcon";
import EyeIcon from "@hugeicons/core-free-icons/EyeIcon";
import Folder01Icon from "@hugeicons/core-free-icons/Folder01Icon";
import HashtagIcon from "@hugeicons/core-free-icons/HashtagIcon";
import Refresh01Icon from "@hugeicons/core-free-icons/Refresh01Icon";
import SmartPhone01Icon from "@hugeicons/core-free-icons/SmartPhone01Icon";
import Tablet01Icon from "@hugeicons/core-free-icons/Tablet01Icon";
import TextWrapIcon from "@hugeicons/core-free-icons/TextWrapIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { Activity, Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Button } from "@voidmix/ui/components/button";
import { cn } from "@voidmix/ui/lib/utils";
import { focus } from "@voidmix/ui/ui/control-styles";
import { MotionRoot } from "@voidmix/ui/ui/motion-root";

import { ClientShadowPreview, useHydrated } from "./client-shadow-preview";
import { ComponentInstallMenu } from "./component-install-menu";
import { BrandMark } from "./layout.shared";
import { ScreenControls, ScreenPreview, usePreviewSize, useScreenLayout } from "./screen-preview";
import { entryById, hasExample, resolveExport, type Entry, type PreviewComponent } from "./entries";

const Demo = lazy(() => import("./demo").then(({ Demo }) => ({ default: Demo })));
const RegistrySourceTabs = import.meta.env.SSR
  ? ({
      example,
    }: {
      slug: string;
      example: ReactNode;
      showLineNumbers?: boolean;
      wordWrap?: boolean;
    }) => example
  : lazy(() => import("./registry-source-tabs"));
const ScreenSourceTabs = import.meta.env.SSR
  ? ({
      example,
    }: {
      slug: string;
      example: ReactNode;
      showLineNumbers?: boolean;
      wordWrap?: boolean;
    }) => example
  : lazy(() => import("./screen-source-tabs"));
interface LoadedEntry {
  id: string;
  component: PreviewComponent;
}

function PreviewFailure({ detail }: { detail: string }) {
  return (
    <div className="rounded-lg border border-destructive/30 bg-destructive-soft p-4 text-sm">
      <p role="status" className="font-medium text-destructive">
        Preview unavailable
      </p>
      <p className="mt-1 text-muted-foreground">
        Reload this page to try opening the preview again.
      </p>
      <button
        type="button"
        className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        onClick={() => window.location.reload()}
      >
        Reload page
      </button>
      <details className="mt-3 text-xs text-muted-foreground">
        <summary className="w-fit cursor-pointer">Technical details</summary>
        <p className="mt-1 font-mono wrap-anywhere">{detail}</p>
      </details>
    </div>
  );
}

export class PreviewErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return this.props.fallback ?? <PreviewFailure detail={this.state.error.message} />;
    }
    return this.props.children;
  }
}

function useLoadedEntry(entry: Entry | undefined) {
  const mounted = useHydrated();
  const [loadedState, setLoadedState] = useState<LoadedEntry | null>(null);
  const [errorState, setErrorState] = useState<{ id: string; message: string } | null>(null);
  const needsModule = Boolean(entry && !hasExample(entry.slug));

  useEffect(() => {
    if (!mounted || !entry || !needsModule) return;
    let active = true;

    entry
      .load()
      .then((module) => {
        if (!active) return;
        const component = resolveExport(entry, module);
        setLoadedState({ id: entry.id, component });
        setErrorState(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorState({ id: entry.id, message: err instanceof Error ? err.message : String(err) });
      });

    return () => {
      active = false;
    };
  }, [entry, mounted, needsModule]);

  const loaded =
    entry && loadedState?.id === entry.id ? { component: loadedState.component } : null;
  const error = entry && errorState?.id === entry.id ? errorState.message : null;
  const ready = mounted && (!needsModule || loaded !== null);

  return { ready, loaded, error };
}

// These measurements exclude the Demo wrapper's py-3. Reserve the same padding
// outside the estimated body height while the sample loads.
const loadingHeights: Record<string, string> = {
  // Reduced motion renders the completed examples immediately, including their details.
  "root-cause-tree": "min-h-[620px] max-sm:motion-reduce:min-h-[752px]",
  "execution-sequence": "min-h-[640px] motion-reduce:min-h-[766px] sm:motion-reduce:min-h-[742px]",
  "decision-table": "min-h-[641px] max-sm:motion-reduce:min-h-[645px] sm:min-h-[574px]",
  "diff-timeline": "min-h-[544px] sm:min-h-[514px]",
  "run-checkpoints": "min-h-[320px]",
  "action-audit-log": "min-h-[480px]",
  "run-branch-timeline": "min-h-[490px] sm:min-h-[416px]",
  "run-step-trail": "min-h-[316px] sm:min-h-[268px]",
  "color-picker": "min-h-[395px]",
  combobox: "min-h-[380px]",
  popover: "min-h-[340px]",
  "date-range-picker": "min-h-[250px] md:min-h-[392px]",
  "decision-tree": "min-h-[580px] sm:min-h-[440px]",
  dialog: "min-h-[320px]",
  "trace-waterfall": "min-h-[440px]",
  "reasoning-summary": "min-h-[490px] sm:min-h-[444px]",
  form: "min-h-[364px]",
  "form-field": "min-h-[438px]",
  "text-field": "min-h-[420px]",
  pagination: "min-h-[338px] sm:min-h-[294px]",
};

function LoadingPreview({ entry }: { entry: Entry }) {
  const height = entry.section === "components" ? loadingHeights[entry.slug] : undefined;
  return (
    <div
      role="status"
      className={cn(
        "flex items-center justify-center gap-2 text-xs text-muted-foreground",
        height ? "box-content py-3" : "min-h-[240px]",
        height,
      )}
    >
      <span
        aria-hidden="true"
        className="size-3.5 animate-spin rounded-full border-[1.5px] border-border border-t-foreground/60 motion-reduce:animate-none"
      />
      <span>Loading {entry.title}…</span>
    </div>
  );
}

const tabClass = cn(
  "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-control px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground data-[active]:bg-card data-[active]:text-foreground data-[active]:shadow-xs",
  focus,
);

export function ComponentPreview(props: { id: string; children?: ReactNode }) {
  return <EntryPreview key={props.id} {...props} />;
}

function EntryPreview({ id, children }: { id: string; children?: ReactNode }) {
  const entry = entryById.get(id);
  const isScreen = entry?.section === "screens";
  const layout = useScreenLayout(entry);
  const [responsive, setResponsive] = usePreviewSize(isScreen);
  const { ready, loaded, error } = useLoadedEntry(isScreen ? undefined : entry);
  const [tab, setTab] = useState("preview");
  const [revision, setRevision] = useState(0);
  const [openedCode, setOpenedCode] = useState(false);
  const [viewport, setViewport] = useState<"full" | "tablet" | "mobile">("full");
  const [showLineNumbers, setShowLineNumbers] = useState(true);
  const [wordWrap, setWordWrap] = useState(false);
  const [showSourceTree, setShowSourceTree] = useState(false);
  const previewActive = tab === "preview";
  const showingTree = isScreen || showSourceTree;

  if (!entry) {
    return (
      <div className="not-prose rounded-xl border border-destructive/30 bg-destructive-soft p-4 text-sm text-destructive">
        Unknown preview entry: <code>{id}</code>
      </div>
    );
  }

  const hasCode = isScreen || children != null;

  return (
    <div className="my-5 flex min-w-0 flex-col gap-3">
      <ComponentInstallMenu entry={entry} />
      <Tabs.Root
        value={tab}
        onValueChange={(value) => {
          setTab(String(value));
          if (value === "code") setOpenedCode(true);
        }}
        className="flex min-w-0 flex-col rounded-panel border border-border bg-card"
      >
        <div className="not-prose flex flex-wrap items-start gap-x-3 gap-y-2 rounded-t-panel border-b border-border bg-muted/50 px-3 py-2 sm:px-4">
          <div className="flex min-w-min flex-1 flex-wrap items-center gap-2">
            <Tabs.List
              aria-label="Preview mode"
              activateOnFocus
              className="inline-flex items-center gap-0.5 rounded-panel bg-muted p-0.5"
            >
              <Tabs.Tab value="preview" className={tabClass}>
                <HugeiconsIcon icon={EyeIcon} size={13} aria-hidden /> Preview
              </Tabs.Tab>
              {hasCode && (
                <Tabs.Tab value="code" className={tabClass}>
                  <HugeiconsIcon icon={CodeIcon} size={13} aria-hidden /> Code
                </Tabs.Tab>
              )}
            </Tabs.List>

            {previewActive && isScreen && (
              <ScreenControls
                layout={layout}
                responsive={responsive}
                onResponsive={setResponsive}
              />
            )}
            {previewActive && !isScreen && (
              <div
                role="group"
                aria-label="Preview viewport"
                className="inline-flex items-center gap-0.5 rounded-panel bg-muted p-0.5"
              >
                {(
                  [
                    ["full", "Desktop width", ComputerIcon],
                    ["tablet", "Tablet width (768px)", Tablet01Icon],
                    ["mobile", "Mobile width (390px)", SmartPhone01Icon],
                  ] as const
                ).map(([preset, label, icon]) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setViewport(preset)}
                    aria-label={label}
                    title={label}
                    aria-pressed={viewport === preset}
                    data-active={viewport === preset || undefined}
                    className={cn(tabClass, "px-2")}
                  >
                    <HugeiconsIcon icon={icon} size={13} aria-hidden />
                  </button>
                ))}
              </div>
            )}
            {!previewActive && (
              <div
                role="group"
                aria-label="Code display options"
                className="inline-flex items-center gap-0.5 rounded-panel bg-muted p-0.5"
              >
                {!isScreen && (
                  <button
                    type="button"
                    onClick={() => setShowSourceTree((value) => !value)}
                    aria-pressed={showSourceTree}
                    data-active={showSourceTree || undefined}
                    title="Inspect component source files"
                    className={cn(tabClass, "px-2")}
                  >
                    <HugeiconsIcon icon={Folder01Icon} size={13} aria-hidden />
                    <span>Source</span>
                  </button>
                )}
                {showingTree && (
                  <button
                    type="button"
                    onClick={() => setShowLineNumbers((value) => !value)}
                    aria-pressed={showLineNumbers}
                    data-active={showLineNumbers || undefined}
                    title="Toggle line numbers"
                    className={cn(tabClass, "px-2")}
                  >
                    <HugeiconsIcon icon={HashtagIcon} size={13} aria-hidden />
                    <span className="hidden sm:inline">Lines</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setWordWrap((value) => !value)}
                  aria-pressed={wordWrap}
                  data-active={wordWrap || undefined}
                  title="Toggle word wrap"
                  className={cn(tabClass, "px-2")}
                >
                  <HugeiconsIcon icon={TextWrapIcon} size={13} aria-hidden />
                  <span className="hidden sm:inline">Wrap</span>
                </button>
              </div>
            )}
          </div>
          <div className="ms-auto flex shrink-0 items-center gap-1.5">
            {previewActive && (
              <Button
                variant="ghost"
                size="sm"
                aria-label="Reset preview"
                title="Reset preview"
                icon={<HugeiconsIcon icon={Refresh01Icon} size={13} aria-hidden />}
                onClick={() => setRevision((current) => current + 1)}
                className="text-xs text-muted-foreground hover:text-foreground max-md:size-7 max-md:gap-0 max-md:px-0"
              >
                <span className="hidden md:inline">Reset preview</span>
              </Button>
            )}
            <Link
              to="/preview/$section/$slug"
              search={layout ? { shell: layout } : {}}
              params={{ section: entry.section, slug: entry.slug }}
              aria-label="Open preview"
              title="Open preview"
              className={cn(
                "inline-flex h-7 items-center justify-center gap-1.5 rounded-control border border-border bg-card px-2.5 text-xs font-medium text-foreground no-underline transition-colors hover:bg-muted max-md:w-7 max-md:px-0",
                focus,
              )}
            >
              <span className="hidden md:inline">Open preview</span>
              <HugeiconsIcon icon={ArrowUpRight01Icon} size={13} aria-hidden />
            </Link>
          </div>
        </div>

        <Tabs.Panel
          value="preview"
          keepMounted
          className={cn(
            "not-prose rounded-b-panel leading-normal [&[hidden]]:hidden",
            isScreen
              ? "overflow-hidden"
              : "grid min-h-[300px] min-w-0 items-center overflow-x-auto p-4 sm:p-8",
          )}
        >
          <Activity key={revision} mode={previewActive ? "visible" : "hidden"}>
            {isScreen ? (
              <ScreenPreview entry={entry} layout={layout} responsive={responsive} />
            ) : error ? (
              <PreviewFailure detail={error} />
            ) : !ready ? (
              <LoadingPreview entry={entry} />
            ) : (
              <PreviewErrorBoundary>
                <MotionRoot>
                  <Suspense fallback={<LoadingPreview entry={entry} />}>
                    <div
                      className={cn(
                        "w-full min-w-0 transition-[max-width] duration-200",
                        viewport !== "full" &&
                          "mx-auto rounded-panel border border-dashed border-border/80 bg-background/40 p-4",
                        viewport === "tablet" && "max-w-[768px]",
                        viewport === "mobile" && "max-w-[390px]",
                      )}
                    >
                      <ClientShadowPreview
                        entry={entry}
                        fallback={<LoadingPreview entry={entry} />}
                      >
                        <Demo entry={entry} component={loaded?.component} />
                      </ClientShadowPreview>
                    </div>
                  </Suspense>
                </MotionRoot>
              </PreviewErrorBoundary>
            )}
          </Activity>
        </Tabs.Panel>
        {hasCode && (
          <Tabs.Panel
            value="code"
            keepMounted={openedCode}
            data-wrap={wordWrap || undefined}
            className="min-w-0 [&_figure]:my-0 [&_figure]:rounded-t-none [&_figure]:rounded-b-panel [&_figure]:border-0 [&_figure.shiki_pre]:max-h-[520px]"
          >
            {isScreen ? (
              <PreviewErrorBoundary>
                <Suspense fallback={children}>
                  <ScreenSourceTabs
                    slug={entry.slug}
                    example={children}
                    showLineNumbers={showLineNumbers}
                    wordWrap={wordWrap}
                  />
                </Suspense>
              </PreviewErrorBoundary>
            ) : showSourceTree ? (
              <PreviewErrorBoundary>
                <Suspense fallback={children}>
                  <RegistrySourceTabs
                    slug={entry.slug}
                    example={children}
                    showLineNumbers={showLineNumbers}
                    wordWrap={wordWrap}
                  />
                </Suspense>
              </PreviewErrorBoundary>
            ) : (
              children
            )}
          </Tabs.Panel>
        )}
      </Tabs.Root>
    </div>
  );
}

export function StandaloneEntryView({ entry, children }: { entry: Entry; children: ReactNode }) {
  const hydrated = useHydrated();
  const layout = useScreenLayout(entry);
  const isScreen = entry.section === "screens";
  const embedded = isScreen && hydrated && window.frameElement?.hasAttribute("data-screen-preview");
  const Content = isScreen ? "div" : "main";
  return (
    <div
      data-standalone-preview=""
      data-shell={embedded ? undefined : layout}
      className={cn(
        "min-w-0 bg-background text-foreground",
        isScreen ? "flex h-dvh flex-col" : "min-h-dvh",
      )}
    >
      {!embedded && (
        <header className="flex min-h-13 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/70 px-4 py-2 text-sm backdrop-blur-xs">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to="/"
              aria-label="Voidmix UI home"
              className={cn("shrink-0 rounded-control text-foreground", focus)}
            >
              <BrandMark />
            </Link>
            <span aria-hidden="true" className="text-border">
              /
            </span>
            <h1 className="truncate font-medium text-muted-foreground">{entry.title} preview</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeSwitch
              mode="light-dark-system"
              className={cn(
                "cursor-pointer rounded-control! border border-border bg-muted/60 p-0.5 *:rounded-[calc(var(--radius-control)-2px)]!",
                focus,
              )}
            />
            <Link
              to="/docs/$"
              params={{ _splat: entry.docsPath }}
              search={layout ? { shell: layout } : {}}
              className={cn(
                "inline-flex h-(--spacing-control-sm) items-center rounded-control border border-border bg-card px-2.5 text-xs font-medium text-foreground no-underline transition-colors hover:bg-muted",
                focus,
              )}
            >
              View docs
            </Link>
          </div>
        </header>
      )}
      <Content
        aria-label={entry.title}
        className={cn("min-w-0", isScreen && "flex min-h-0 flex-1 flex-col")}
      >
        <PreviewErrorBoundary key={entry.id}>
          <MotionRoot>
            <Suspense fallback={<LoadingPreview entry={entry} />}>
              <div
                className={cn(
                  "min-w-0",
                  isScreen
                    ? "flex min-h-0 flex-1 flex-col overflow-auto"
                    : "grid min-h-[calc(100dvh-3.25rem)] items-center overflow-x-auto p-4 sm:p-10",
                )}
              >
                {isScreen ? (
                  children
                ) : hydrated ? (
                  <ClientShadowPreview entry={entry} fallback={<LoadingPreview entry={entry} />}>
                    {children}
                  </ClientShadowPreview>
                ) : (
                  <LoadingPreview entry={entry} />
                )}
              </div>
            </Suspense>
          </MotionRoot>
        </PreviewErrorBoundary>
      </Content>
    </div>
  );
}
