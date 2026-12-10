"use client";

import "./workspace-shell.css";
import { getActiveElement } from "@voidmix/ui/lib/dom";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useIsomorphicLayoutEffect as useLayoutEffect } from "@voidmix/ui/lib/use-isomorphic-layout-effect";
import {
  AnimateIcon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  ArrowUpDownIcon,
  Cancel01Icon,
  DashboardSquare02Icon,
  File02Icon,
  FilterIcon,
  Folder01Icon,
  FolderOpenIcon,
  GridViewIcon,
  LeftToRightListBulletIcon,
  PanelLeftClose,
  PanelLeftOpen,
  PencilEdit02Icon,
  Search01,
  Search01IconData,
  SidebarRightIcon,
  Tick02IconData,
  PlusSignIcon,
  UserIcon,
  Settings01Icon,
  HelpCircleIcon,
  Logout01Icon,
  StaticIcon,
  type StaticIconData,
} from "@voidmix/ui/icons";
import { FilterMenu, type FilterGroup, type FilterValue } from "@voidmix/ui/components/filter-menu";
import { SetupGuide, type SetupGroup } from "@voidmix/ui/components/setup-guide";
import { Kbd } from "@voidmix/ui/components/kbd";
import { WorkspaceSearch } from "./internal/workspace-search";
import { DropdownMenu } from "@voidmix/ui/components/dropdown-menu";
import {
  Loading,
  Skeleton,
  ShellWorkAreaContext,
  WorkAreaPanel,
  WorkAreaTabs,
  type ShellChat,
  type WorkArea,
} from "./internal/app-shell-support";

export {
  ArtifactChips,
  fileGlyph,
  Flag,
  Loading,
  rove,
  Skeleton,
  Spinner,
  useShellWorkArea,
  useWorkArea,
  Wireframe,
} from "./internal/app-shell-support";
export type {
  ShellArtifact,
  ShellBlock,
  ShellChat,
  WorkArea,
  WorkspaceSource,
} from "./internal/app-shell-support";

export const Icon = ({
  icon,
  size = 16,
  stroke = 1.9,
  color = "currentColor",
}: {
  icon: StaticIconData;
  size?: number;
  stroke?: number;
  color?: string;
}) => <StaticIcon icon={icon} size={size} strokeWidth={stroke} color={color} aria-hidden />;

export type ShellNavItem = { label: string; icon: StaticIconData; count?: number };

export type ShellGroup = { label: string; items: ShellNavItem[]; empty?: string };

export const defaultNav: ShellNavItem[] = [
  { label: "New chat", icon: PencilEdit02Icon },
  { label: "Folders", icon: Folder01Icon },
  { label: "Integrations", icon: DashboardSquare02Icon },
];

export const defaultProjects = ["Q3 Campaign", "Brand assets", "Hiring", "Research"];

export const defaultSetup: SetupGroup[] = [
  {
    id: "workspace",
    title: "Set up your workspace",
    tasks: [
      { id: "name", label: "Name your workspace", done: true },
      { id: "invite", label: "Invite your teammates" },
      { id: "connect", label: "Connect your first app" },
    ],
  },
  {
    id: "work",
    title: "Start working",
    tasks: [
      { id: "folder", label: "Create a folder" },
      { id: "chat", label: "Start your first chat" },
      { id: "upload", label: "Upload a file" },
    ],
  },
  {
    id: "profile",
    title: "Make it yours",
    tasks: [
      { id: "avatar", label: "Add a profile picture" },
      { id: "notify", label: "Choose your notifications" },
    ],
  },
];

const NARROW = 900;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const firstChar = (text: string) => {
  const t = text.trim();
  if (!t) return "";
  const Segmenter = (
    Intl as unknown as {
      Segmenter?: new () => { segment: (s: string) => Iterable<{ segment: string }> };
    }
  ).Segmenter;
  if (Segmenter) for (const part of new Segmenter().segment(t)) return part.segment;
  return Array.from(t)[0];
};

const shortCount = (n: number) =>
  !Number.isFinite(n) ? "" : n > 999 ? "999+" : String(Math.max(0, Math.round(n)));

const cheer = (pct: number) =>
  pct >= 100 ? "All done!" : pct >= 60 ? "Almost there!" : pct > 0 ? "Great start!" : "Let's go!";

export type WorkspaceShellScreenProps = {
  sideCards?: boolean;
  rail?: { items: ShellNavItem[]; bottom?: ShellNavItem[]; active?: string };
  chats?: ShellChat[];
  chatsLoading?: boolean;
  back?: { title: string; onClick?: () => void };
  workArea?: WorkArea;
  defaultPanelOpen?: boolean;
  defaultCollapsed?: boolean;
  children: ReactNode;

  active?: string;

  onNavigate?: (label: string) => void;
  workspace?: string;

  workspaceMeta?: string;
  user?: { name: string; avatar?: string };
  nav?: ShellNavItem[];
  projects?: string[];

  groups?: ShellGroup[];

  setup?: SetupGroup[];

  sidebarWidth?: { default?: number; min?: number; max?: number };

  panel?: ReactNode;

  header?: { title: ReactNode; actions?: ReactNode } | false;

  panelTitle?: string;

  panelWidth?: { default?: number; min?: number; max?: number };

  layout?: "inset" | "flat";
  className?: string;
};

export function WorkspaceShellScreen({
  children,
  sideCards = true,
  rail,
  chats,
  chatsLoading,
  back,
  workArea,
  defaultPanelOpen = true,
  defaultCollapsed = false,
  active,
  onNavigate,
  workspace: workspaceName = "Acme",
  workspaceMeta = "Pro · 8 members",
  user = { name: "Alex Morgan" },
  nav = defaultNav,
  projects = defaultProjects,
  groups,
  setup = defaultSetup,
  sidebarWidth,
  panel: providedPanel,
  panelTitle = "Workspace",
  panelWidth,
  header,
  className,
  layout,
}: WorkspaceShellScreenProps) {
  const tabbedArea = providedPanel == null ? workArea : undefined;
  const panel = providedPanel ?? (tabbedArea && <WorkAreaPanel area={tabbedArea} />);
  const panelId = useId();
  const panelToggle = useRef<HTMLButtonElement>(null);
  const [news, setNews] = useState(2);
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const side = { default: 272, min: 220, max: 380, ...sidebarWidth };
  const pane = { default: 360, min: 280, max: 560, ...panelWidth };
  const [sideW, setSideW] = useState(side.default);
  const [paneW, setPaneW] = useState(pane.default);
  const [paneOpen, setPaneOpen] = useState(defaultPanelOpen);

  const [resizing, setResizing] = useState(false);

  const root = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const [drawer, setDrawer] = useState(false);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;

    const measure = () => setNarrow(el.offsetWidth <= NARROW);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!narrow) setDrawer(false);

    setPaneOpen(defaultPanelOpen && !narrow);
  }, [defaultPanelOpen, narrow]);
  const workAreaReveal = tabbedArea?.reveal ?? 0;
  useEffect(() => {
    if (workAreaReveal > 0) setPaneOpen(true);
  }, [workAreaReveal]);
  const hasWorkTabs = !!tabbedArea?.state.tabs.length;
  const hadWorkTabs = useRef(hasWorkTabs);
  const returnToToggle = useRef(false);
  useEffect(() => {
    if (hadWorkTabs.current && !hasWorkTabs && paneOpen) {
      returnToToggle.current = true;
      setPaneOpen(false);
    }
    hadWorkTabs.current = hasWorkTabs;
  }, [hasWorkTabs, paneOpen]);
  useLayoutEffect(() => {
    if (!paneOpen && returnToToggle.current) {
      panelToggle.current?.focus({ preventScroll: true });
    }
    returnToToggle.current = false;
  }, [paneOpen]);

  const closePanel = () => {
    returnToToggle.current = true;
    setPaneOpen(false);
  };
  const openPanel = () => {
    if (tabbedArea && !hasWorkTabs) tabbedArea.state.restoreDefaults();
    setPaneOpen(true);
  };
  const compact = collapsed && !narrow;
  const sideHidden = narrow && !drawer;
  const [searchOpen, setSearchOpen] = useState(false);
  const go = (label: string) => {
    setDrawer(false);
    onNavigate?.(label);
  };

  const [guide, setGuide] = useState<"closed" | "open" | "closing">("closed");
  const guideOpen = guide === "open";
  const setGuideOpen = (open: boolean) => {
    if (open) return setGuide("open");
    setGuide((g) => (g === "open" ? "closing" : g));
  };
  useEffect(() => {
    if (guide !== "closing") return;
    const t = window.setTimeout(() => setGuide("closed"), 420);
    return () => window.clearTimeout(t);
  }, [guide]);
  const guideInner = useRef<HTMLDivElement>(null);
  const [guideHeight, setGuideHeight] = useState(0);
  const [closedHeight, setClosedHeight] = useState(0);

  useLayoutEffect(() => {
    const el = guideInner.current;
    if (!el) return;
    setGuideHeight(el.offsetHeight);
    if (guide === "closed") setClosedHeight(el.offsetHeight);
  }, [guide]);

  useLayoutEffect(() => {
    const el = guideInner.current;
    if (!el) return;
    const measure = () => setGuideHeight(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!guideOpen) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setGuideOpen(false);
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [guideOpen]);

  useEffect(() => {
    if (!drawer || guide !== "closed") return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [drawer, guide]);

  useEffect(() => {
    if (!narrow || !paneOpen) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setPaneOpen(false);
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [narrow, paneOpen]);
  const [done, setDone] = useState(() =>
    setup.flatMap((g) => g.tasks.filter((t) => t.done).map((t) => t.id)),
  );
  const total = setup.reduce((n, g) => n + g.tasks.length, 0);
  const pct = total ? Math.round((done.length / total) * 100) : 0;

  const workspace = workspaceName.trim() || "Workspace";
  const userName = user.name.trim();

  const words = userName
    .split(/\s+/)
    .filter(
      (w, i, all) =>
        w && !(i > 0 && i === all.length - 1 && /^(jr\.?|sr\.?|i{2,3}|iv|v)$/i.test(w)),
    );
  const initials = words.length
    ? (
        firstChar(words[0]) + (words.length > 1 ? firstChar(words[words.length - 1]) : "")
      ).toUpperCase()
    : "";

  const [avatarFailed, setAvatarFailed] = useState<string | null>(null);
  const showAvatar = user.avatar && avatarFailed !== user.avatar;

  return (
    <ShellWorkAreaContext.Provider value={workArea ?? null}>
      <div
        ref={root}
        className={["ui-as", "ui-as-app relative grid h-full min-h-[560px]", className]
          .filter(Boolean)
          .join(" ")}
        style={{ "--side-w": `${sideW}px`, "--panel-w": `${paneW}px` } as CSSProperties}
        data-collapsed={compact || undefined}
        onKeyDown={(event) => {
          if (
            !event.nativeEvent.isComposing &&
            event.nativeEvent.keyCode !== 229 &&
            !event.altKey &&
            !event.shiftKey &&
            (event.metaKey || event.ctrlKey) &&
            event.key.toLowerCase() === "k" &&
            !event.defaultPrevented
          ) {
            event.preventDefault();
            event.stopPropagation();
            setSearchOpen(true);
          }
        }}
        data-narrow={narrow || undefined}
        data-drawer={(narrow && drawer) || undefined}
        data-panel={panel ? (paneOpen ? "open" : "closed") : undefined}
        data-resizing={resizing || undefined}
        data-header={header ? "" : undefined}
        data-layout={layout}
      >
        <AnimateIcon animateOnHover animateOnTap asChild>
          <button
            className={
              "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-as-side-open absolute z-20 [top:calc(var(--ui-shell-frame-gap)_+_9px)] [left:calc(var(--ui-shell-frame-gap)_+_9px)] invisible opacity-0 [transition:opacity_200ms_ease,_visibility_0s_200ms]"
            }
            type="button"
            aria-label="Open sidebar"
            tabIndex={sideHidden ? 0 : -1}
            onClick={() => setDrawer(true)}
          >
            <PanelLeftOpen size={16} strokeWidth={1.9} aria-hidden="true" />
          </button>
        </AnimateIcon>
        {panel && (
          <button
            className={
              "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease] ui-as-panel-open absolute z-20 [top:calc(var(--ui-shell-frame-gap)_+_10px)] [right:calc(var(--ui-shell-frame-gap)_+_9px)] invisible opacity-0 [transition:opacity_200ms_ease,_visibility_0s_200ms]"
            }
            type="button"
            ref={panelToggle}
            aria-controls={panelId}
            aria-expanded={paneOpen}
            aria-label={`Open ${panelTitle.toLowerCase()}`}
            title={`Open ${panelTitle.toLowerCase()}`}
            tabIndex={paneOpen ? -1 : 0}
            onClick={openPanel}
          >
            <Icon icon={SidebarRightIcon} size={16} />
          </button>
        )}
        <div
          className={"ui-as-scrim hidden"}
          aria-hidden="true"
          onClick={() => {
            setDrawer(false);
            if (narrow) setPaneOpen(false);
          }}
        />
        {!compact && !narrow && (
          <Resizer
            edge="left"
            label="Resize sidebar"
            value={sideW}
            {...side}
            onChange={setSideW}
            onDrag={setResizing}
            root={root}
          />
        )}
        {panel && paneOpen && !narrow && (
          <Resizer
            edge="right"
            label={`Resize ${panelTitle.toLowerCase()}`}
            value={paneW}
            {...pane}
            onChange={setPaneW}
            onDrag={setResizing}
            root={root}
          />
        )}
        {header && (
          <>
            <div
              className={
                "ui-as-bar flex items-center gap-0.5 min-w-0 [height:var(--bar-h)] overflow-hidden [transition:padding_420ms_var(--ui-shell-ease),_opacity_260ms_ease] ui-as-bar--side"
              }
              inert={sideHidden}
            >
              <AnimateIcon animateOnHover animateOnTap asChild>
                <button
                  className={
                    "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                  }
                  type="button"
                  aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
                  onClick={() => setCollapsed(!compact)}
                >
                  {compact ? (
                    <PanelLeftOpen size={16} strokeWidth={1.9} aria-hidden="true" />
                  ) : (
                    <PanelLeftClose size={16} strokeWidth={1.9} aria-hidden="true" />
                  )}
                </button>
              </AnimateIcon>
            </div>
            <div
              className={
                "ui-as-bar flex items-center gap-0.5 min-w-0 [height:var(--bar-h)] overflow-hidden [transition:padding_420ms_var(--ui-shell-ease),_opacity_260ms_ease] ui-as-bar--main"
              }
            >
              <div
                className={
                  "ui-as-bar__title flex items-center gap-1.5 min-w-0 text-[13.5px] font-medium whitespace-nowrap"
                }
              >
                {header.title}
              </div>
              {header.actions && (
                <div className={"ui-as-bar__actions flex flex-none items-center gap-0.5"}>
                  {header.actions}
                </div>
              )}
            </div>
            {panel && !tabbedArea && (
              <div
                className={
                  "ui-as-bar flex items-center gap-0.5 min-w-0 [height:var(--bar-h)] overflow-hidden [transition:padding_420ms_var(--ui-shell-ease),_opacity_260ms_ease] ui-as-bar--panel"
                }
                inert={!paneOpen}
              >
                <span className={"ui-as-panel__title text-[13px] font-medium"}>{panelTitle}</span>
                <button
                  className={
                    "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                  }
                  type="button"
                  aria-label={`Close ${panelTitle.toLowerCase()}`}
                  onClick={closePanel}
                >
                  <Icon icon={SidebarRightIcon} size={16} />
                </button>
              </div>
            )}
          </>
        )}
        <aside className={"ui-as-side flex flex-col min-h-0"} inert={sideHidden}>
          {back && !compact && (
            <button
              type="button"
              className="flex min-h-8 items-center gap-2 rounded-md px-2 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={back.onClick ?? (() => go(back.title))}
            >
              <span className="rotate-180">
                <Icon icon={ArrowRight01Icon} size={14} />
              </span>
              {back.title}
            </button>
          )}
          {compact && !header ? (
            <AnimateIcon animateOnHover animateOnTap asChild>
              <button
                className="ui-as-side__expand grid h-7 shrink-0 place-items-center rounded-lg"
                type="button"
                aria-label="Expand sidebar"
                title="Expand sidebar"
                onClick={() => setCollapsed(false)}
              >
                <span className="ui-as-side__logo" aria-hidden="true">
                  {firstChar(workspace).toUpperCase()}
                </span>
                <PanelLeftOpen size={16} strokeWidth={1.9} aria-hidden="true" />
              </button>
            </AnimateIcon>
          ) : (
            <header className="ui-as-side__head">
              <Dropdown
                title="Workspaces"
                items={[
                  { label: workspace, description: workspaceMeta, checked: true },
                  { label: "Personal", description: "Free", checked: false },
                  { label: "Create workspace", icon: PlusSignIcon },
                ]}
                trigger={({ open, toggle }) => (
                  <button
                    aria-label={compact ? workspace : undefined}
                    className={
                      "ui-as-side__workspace flex items-center gap-1.5 min-w-0 max-w-full text-left h-[30px] rounded-[8px] text-[14px] font-semibold"
                    }
                    type="button"
                    aria-expanded={open}
                    onClick={toggle}
                  >
                    <span className="ui-as-side__logo" aria-hidden="true">
                      {firstChar(workspace).toUpperCase()}
                    </span>
                    <span
                      className={
                        "ui-as-side__name min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                      }
                      title={workspace}
                    >
                      {workspace}
                    </span>
                    <Icon icon={ArrowDown01Icon} size={13} />
                  </button>
                )}
              />
              <span className="ui-as-side__tools">
                <AnimateIcon animateOnHover animateOnTap asChild>
                  <button
                    className={
                      "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                    }
                    type="button"
                    aria-label={narrow ? "Close sidebar" : "Collapse sidebar"}
                    onClick={() => (narrow ? setDrawer(false) : setCollapsed(true))}
                  >
                    <PanelLeftClose size={16} strokeWidth={1.9} aria-hidden="true" />
                  </button>
                </AnimateIcon>
              </span>
            </header>
          )}
          <AnimateIcon animateOnHover animateOnTap asChild>
            <button
              className="ui-as-side__search mt-3 flex h-[30px] shrink-0 items-center gap-2 rounded-lg px-2 text-[13px]"
              type="button"
              aria-label="Search workspace"
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
              aria-keyshortcuts="Meta+K Control+K"
              title="Search workspace"
              onClick={() => setSearchOpen(true)}
            >
              <Search01 size={15} strokeWidth={1.9} aria-hidden="true" />
              {!compact && (
                <>
                  <span>Search…</span>
                  <Kbd keys={["mod", "K"]} className="ml-auto" />
                </>
              )}
            </button>
          </AnimateIcon>
          {rail && (
            <nav className="mt-2 flex flex-wrap gap-1" aria-label="Workspace shortcuts">
              {[...rail.items, ...(rail.bottom ?? [])].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  aria-current={rail.active === item.label ? "page" : undefined}
                  className="relative grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
                  onClick={() => go(item.label)}
                >
                  <Icon icon={item.icon} />
                  {!!item.count && (
                    <span className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-primary" />
                  )}
                </button>
              ))}
            </nav>
          )}
          <nav
            className={"ui-as-side__nav flex min-h-0 flex-col mt-3 overflow-y-auto no-scrollbar"}
            aria-label="Main menu"
          >
            <div className={"ui-as-side__group flex flex-col"}>
              {nav.map((item, i) => (
                <button
                  key={`${i}-${item.label}`}
                  type="button"
                  className={
                    "ui-as-side__item flex items-center gap-2 w-full h-[30px] rounded-[8px] text-[13.5px] text-left"
                  }
                  aria-current={active === item.label ? "page" : undefined}
                  aria-label={compact ? item.label : undefined}
                  title={compact ? item.label : undefined}
                  onClick={() => go(item.label)}
                >
                  <Icon icon={item.icon} size={16} />
                  <span
                    className={
                      "ui-as-side__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                    }
                    title={item.label}
                  >
                    {item.label}
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={"ui-as-side__count flex-none ml-auto text-[12px] tabular-nums"}
                      title={item.count.toLocaleString()}
                    >
                      {shortCount(item.count)}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {!compact && (chats || chatsLoading) && (
              <div className="mt-3 grid gap-1" aria-label="Recent chats">
                <span className="px-1.5 text-xs text-muted-foreground">Chats</span>
                {chatsLoading ? (
                  <Loading className="grid gap-2 p-2">
                    <Skeleton height={10} width="75%" />
                    <Skeleton height={10} width="92%" />
                    <Skeleton height={10} width="58%" />
                  </Loading>
                ) : (
                  chats?.map((chat) => (
                    <button
                      key={chat.id}
                      type="button"
                      className="flex min-h-8 min-w-0 items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-muted aria-[current=page]:bg-muted"
                      aria-current={active === chat.title ? "page" : undefined}
                      title={chat.title}
                      onClick={() => go(chat.title)}
                    >
                      <span className="truncate">{chat.title}</span>
                      {chat.unread && (
                        <span
                          className="size-1.5 shrink-0 rounded-full bg-primary"
                          aria-label="Unread"
                        />
                      )}
                    </button>
                  ))
                )}
              </div>
            )}
            {groups ? (
              groups.map((group, gi) => (
                <div key={`${gi}-${group.label}`} className={"ui-as-side__group flex flex-col"}>
                  <span className={"ui-as-side__label text-[12.5px] leading-4"}>{group.label}</span>
                  {group.items.length === 0 && group.empty && (
                    <span className={"ui-as-side__empty text-[13px]"}>{group.empty}</span>
                  )}
                  {group.items.map((item, i) => (
                    <button
                      key={`${i}-${item.label}`}
                      type="button"
                      className={
                        "ui-as-side__item flex items-center gap-2 w-full h-[30px] rounded-[8px] text-[13.5px] text-left"
                      }
                      aria-current={active === item.label ? "page" : undefined}
                      aria-label={compact ? item.label : undefined}
                      title={compact ? item.label : undefined}
                      onClick={() => go(item.label)}
                    >
                      <Icon icon={item.icon} size={16} />
                      <span
                        className={
                          "ui-as-side__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                        }
                        title={item.label}
                      >
                        {item.label}
                      </span>
                      {item.count !== undefined && (
                        <span
                          className={"ui-as-side__count flex-none ml-auto text-[12px] tabular-nums"}
                          title={item.count.toLocaleString()}
                        >
                          {shortCount(item.count)}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ))
            ) : (
              <>
                <span className={"ui-as-side__label text-[12.5px] leading-4"}>Projects</span>
                {projects.length === 0 && (
                  <span className={"ui-as-side__empty text-[13px]"}>No projects yet</span>
                )}
                {projects.map((name, i) => (
                  <button
                    key={`${i}-${name}`}
                    type="button"
                    className={
                      "ui-as-side__item flex items-center gap-2 w-full h-[30px] rounded-[8px] text-[13.5px] text-left"
                    }
                    aria-current={active === name ? "page" : undefined}
                    aria-label={compact ? name : undefined}
                    title={compact ? name : undefined}
                    onClick={() => go(name)}
                  >
                    <Icon icon={FolderOpenIcon} size={16} />
                    <span
                      className={
                        "ui-as-side__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                      }
                      title={name}
                    >
                      {name}
                    </span>
                  </button>
                ))}
              </>
            )}
          </nav>

          <div className={"ui-as-side__foot flex shrink-0 flex-col gap-2 mt-auto"}>
            {!compact && sideCards && news > 0 && (
              <div className={"ui-as-news relative pt-[30px]"} data-count={news}>
                <div
                  className={
                    "ui-as-news__card relative z-1 [padding:10px_10px_0] rounded-[12px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_0_2px_6px_rgba(0,_0,_0,_0.04)] ui-as-news__card--back"
                  }
                  aria-hidden="true"
                >
                  <span
                    className={
                      "ui-as-news__kicker min-w-0 overflow-hidden text-[11.5px] leading-[15px] font-medium whitespace-nowrap text-ellipsis"
                    }
                  >
                    New in {workspace}
                  </span>
                  <Icon icon={Cancel01Icon} size={13} />
                </div>
                <div
                  className={
                    "ui-as-news__card relative z-1 [padding:10px_10px_0] rounded-[12px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_0_2px_6px_rgba(0,_0,_0,_0.04)]"
                  }
                >
                  <div className={"ui-as-news__top flex items-center justify-between gap-2"}>
                    <span
                      className={
                        "ui-as-news__kicker min-w-0 overflow-hidden text-[11.5px] leading-[15px] font-medium whitespace-nowrap text-ellipsis"
                      }
                    >
                      New in {workspace}
                    </span>
                    <button
                      type="button"
                      className={
                        "ui-as-news__close grid place-items-center w-[18px] h-[18px] rounded-[6px]"
                      }
                      aria-label="Dismiss"
                      onClick={() => setNews((n) => n - 1)}
                    >
                      <Icon icon={Cancel01Icon} size={13} />
                    </button>
                  </div>
                  <b
                    className={
                      "ui-as-news__title block mt-1 text-[13.5px] leading-[18px] font-semibold"
                    }
                  >
                    {news > 1 ? "Shared folders" : "Scheduled chats"}
                  </b>
                  <button
                    type="button"
                    className={
                      "ui-as-news__more flex items-center justify-between h-[34px] text-[12.5px]"
                    }
                  >
                    Full changelog
                    <Icon icon={ArrowRight01Icon} size={13} />
                  </button>
                </div>
              </div>
            )}

            {!compact && sideCards && total > 0 && (
              <div
                className={"ui-as-guide-slot relative flex-none"}
                style={closedHeight ? { height: closedHeight } : undefined}
              >
                <div
                  className={
                    "ui-as-guide absolute z-6 right-0 bottom-0 left-0 overflow-hidden rounded-[12px]"
                  }
                  data-open={guide !== "closed" || undefined}
                  data-state={guide}
                  style={{ height: (guide === "open" ? guideHeight : closedHeight) || undefined }}
                >
                  <div ref={guideInner} className="ui-as-guide__inner">
                    {guide !== "closed" ? (
                      <div
                        className={
                          "ui-as-guide__content [animation:ui-as-guide-in_360ms_var(--ui-shell-ease)_both]"
                        }
                        key="guide"
                      >
                        <SetupGuide
                          title="Getting started"
                          groups={setup.map((g) => ({
                            ...g,
                            tasks: g.tasks.map((t) => ({ ...t, done: done.includes(t.id) })),
                          }))}
                          onChange={setDone}
                          onClose={() => setGuideOpen(false)}
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={
                          "ui-as-steps grid gap-[3px] w-full [padding:10px_10px_9px] text-left ui-as-guide__content [animation:ui-as-guide-in_360ms_var(--ui-shell-ease)_both]"
                        }
                        key="summary"
                        aria-expanded={false}
                        onClick={() => setGuideOpen(true)}
                      >
                        <span
                          className={
                            "ui-as-steps__title flex items-center justify-between text-[13.5px] leading-[18px] font-semibold"
                          }
                        >
                          Getting started
                          <Icon icon={ArrowRight01Icon} size={13} />
                        </span>
                        <span className={"ui-as-steps__sub text-[12.5px] leading-[17px]"}>
                          {pct}% done · <span className={"ui-as-steps__cheer"}>{cheer(pct)}</span>
                        </span>
                        <span
                          className={"ui-as-steps__bar h-1 mt-1.5 overflow-hidden rounded-[2px]"}
                        >
                          <i style={{ width: `${Math.max(pct, 4)}%` }} />
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <Dropdown
              side="top"
              className={"ui-as-user-menu flex"}
              items={[
                { label: "Profile", icon: UserIcon },
                { label: "Settings", icon: Settings01Icon },
                { label: "Help & feedback", icon: HelpCircleIcon },
                { label: "Log out", icon: Logout01Icon, danger: true },
              ]}
              trigger={({ open, toggle }) => (
                <button
                  type="button"
                  className={
                    "ui-as-user flex items-center gap-[7px] h-[34px] rounded-[8px] text-[13.5px] font-medium"
                  }
                  aria-expanded={open}
                  aria-label={compact ? userName || "Account" : undefined}
                  title={compact ? userName || "Account" : undefined}
                  onClick={toggle}
                >
                  {showAvatar ? (
                    <img
                      src={user.avatar}
                      alt=""
                      width={21}
                      height={21}
                      onError={() => setAvatarFailed(user.avatar ?? null)}
                    />
                  ) : (
                    <span
                      className={
                        "ui-as-user__initials grid place-items-center w-[21px] h-[21px] rounded-[50%] text-[9.5px] font-semibold"
                      }
                      aria-hidden="true"
                    >
                      {initials || <Icon icon={UserIcon} size={12} />}
                    </span>
                  )}
                  <span
                    className={
                      "ui-as-user__name min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"
                    }
                    title={userName || undefined}
                  >
                    {userName || "Account"}
                  </span>
                  <Icon icon={ArrowDown01Icon} size={13} />
                </button>
              )}
            />
          </div>
        </aside>
        <main className={"ui-as-main relative min-w-0 overflow-y-auto"}>{children}</main>
        {panel && (
          <aside
            className={"ui-as-panel flex flex-col min-h-0 overflow-hidden"}
            aria-label={panelTitle}
            data-work-area={tabbedArea ? "" : undefined}
            inert={!paneOpen}
          >
            <header
              className={
                "ui-as-panel__head flex flex-none items-center justify-between gap-1 h-7 pl-1.5"
              }
            >
              {tabbedArea ? (
                <WorkAreaTabs area={tabbedArea} label={panelTitle} panelId={panelId} />
              ) : (
                <span className="ui-as-panel__title min-w-0 truncate text-[13px] font-medium">
                  {panelTitle}
                </span>
              )}
              <button
                className={
                  "ui-as-icon-btn grid place-items-center w-7 h-7 rounded-[8px] [color:var(--ui-shell-muted)] [transition:background-color_140ms_ease,_color_140ms_ease]"
                }
                type="button"
                aria-label={`Close ${panelTitle.toLowerCase()}`}
                title={`Collapse ${panelTitle.toLowerCase()}`}
                aria-controls={panelId}
                aria-expanded={paneOpen}
                onClick={closePanel}
              >
                <Icon icon={SidebarRightIcon} size={16} />
              </button>
            </header>
            <div
              id={panelId}
              role={tabbedArea ? "tabpanel" : undefined}
              aria-label={tabbedArea ? panelTitle : undefined}
              className="ui-as-panel__body flex-1 min-h-0 overflow-y-auto"
            >
              {panel}
            </div>
          </aside>
        )}
      </div>
      <WorkspaceSearch
        open={searchOpen}
        workspace={workspace}
        nav={nav}
        groups={groups}
        projects={projects}
        chats={chats}
        rail={rail}
        onOpenChange={setSearchOpen}
        onNavigate={go}
      />
    </ShellWorkAreaContext.Provider>
  );
}

function Resizer({
  edge,
  label,
  value,
  default: initial,
  min,
  max,
  onChange,
  onDrag,
  root,
}: {
  edge: "left" | "right";
  label: string;
  value: number;
  default: number;
  min: number;
  max: number;
  onChange: (width: number) => void;
  onDrag: (dragging: boolean) => void;
  root: RefObject<HTMLDivElement | null>;
}) {
  const start = useRef<{ x: number; width: number; scale: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const sign = edge === "left" ? 1 : -1;
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = root.current;
    const scale = el && el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
    start.current = { x: e.clientX, width: value, scale: scale || 1 };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
    setDragging(true);
    onDrag(true);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    onChange(clamp(Math.round(s.width + ((e.clientX - s.x) / s.scale) * sign), min, max));
  };
  const up = () => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    onDrag(false);
  };
  const key = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 48 : 16;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      onChange(clamp(value + (e.key === "ArrowRight" ? step : -step) * sign, min, max));
    }
    if (e.key === "Home") onChange(min);
    if (e.key === "End") onChange(max);
  };
  return (
    <div
      className={"ui-as-resizer absolute z-15 w-3 outline-none"}
      data-edge={edge}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      data-dragging={dragging || undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onDoubleClick={() => onChange(initial)}
      onKeyDown={key}
    />
  );
}

function useControlled<T>(
  value: T | undefined,
  fallback: T,
  onChange?: (v: T) => void,
): [T, (v: T) => void] {
  const [inner, setInner] = useState(fallback);
  return [value ?? inner, (v: T) => (setInner(v), onChange?.(v))];
}

export function Tabs({
  items,
  value,
  defaultValue,
  onChange,
}: {
  items: string[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
}) {
  const [current, setCurrent] = useControlled(value, defaultValue ?? items[0], onChange);
  const list = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);

  useLayoutEffect(() => {
    const tab = list.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (tab) setPill({ x: tab.offsetLeft, w: tab.offsetWidth });
  }, [current, items.join("|")]);

  return (
    <div ref={list} className={"ui-as-tabs relative flex gap-0.5"} role="tablist">
      {pill && (
        <span
          className={"ui-as-tabs__pill absolute top-0 left-0 h-8 rounded-[9px]"}
          style={{ transform: `translateX(${pill.x}px)`, width: pill.w }}
          aria-hidden="true"
        />
      )}
      {items.map((item) => (
        <button
          key={item}
          type="button"
          role="tab"
          aria-selected={current === item}
          className={"ui-as-tabs__tab relative h-8 rounded-[9px] text-[13.5px]"}
          onClick={() => setCurrent(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

export function BarTitle({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      className={
        "ui-as-bar__pick flex items-center gap-1.5 min-w-0 h-[30px] ml-[-8px] rounded-[8px]"
      }
      onClick={onClick}
    >
      <span>{children}</span>
      <Icon icon={ArrowDown01Icon} size={13} />
    </button>
  );
}

export type SortDir = "asc" | "desc";

export function SortButton({
  value,
  onChange,
}: {
  value?: SortDir;
  onChange?: (dir: SortDir) => void;
}) {
  const [dir, setDir] = useControlled<SortDir>(value, "asc", onChange);
  return (
    <button
      type="button"
      className={
        "ui-as-tool flex items-center justify-center gap-1.5 min-w-8 h-8 rounded-[9px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_var(--ui-shell-shadow)] [color:var(--ui-shell-text)] [transition:box-shadow_140ms_ease,_color_140ms_ease] ui-as-sort"
      }
      data-dir={dir}
      aria-label={dir === "asc" ? "Sorted A to Z – sort Z to A" : "Sorted Z to A – sort A to Z"}
      title={dir === "asc" ? "A–Z" : "Z–A"}
      onClick={() => setDir(dir === "asc" ? "desc" : "asc")}
    >
      <Icon icon={ArrowUpDownIcon} size={15} />
    </button>
  );
}

export type ViewMode = "grid" | "list";

export function ViewToggle({
  value,
  onChange,
}: {
  value?: ViewMode;
  onChange?: (view: ViewMode) => void;
}) {
  const [view, setView] = useControlled<ViewMode>(value, "grid", onChange);
  return (
    <div
      className={"ui-as-view relative flex gap-0.5 h-8 p-0.5 rounded-[9px]"}
      role="radiogroup"
      aria-label="View"
      data-view={view}
    >
      <span
        className={"ui-as-view__pill absolute top-0.5 bottom-0.5 left-0.5 w-[30px] rounded-[7px]"}
        aria-hidden="true"
      />
      {(
        [
          ["grid", GridViewIcon, "Grid"],
          ["list", LeftToRightListBulletIcon, "List"],
        ] as const
      ).map(([id, icon, label]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={view === id}
          aria-label={label}
          className="ui-as-view__btn"
          onClick={() => setView(id)}
        >
          <Icon icon={icon} size={15} />
        </button>
      ))}
    </div>
  );
}

export function SearchField({
  placeholder,
  width = 175,
  value,
  onChange,
}: {
  placeholder: string;
  width?: number;
  value?: string;
  onChange?: (value: string) => void;
}) {
  const [text, setText] = useControlled(value, "", onChange);
  return (
    <label
      className={"ui-as-search flex items-center gap-[7px] h-8 rounded-[9px] cursor-text"}
      style={{ width }}
    >
      <Icon icon={Search01IconData} size={15} />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setText("")}
      />
      {text && (
        <button
          type="button"
          className={
            "ui-as-search__clear grid flex-none place-items-center w-[18px] h-[18px] rounded-[50%]"
          }
          aria-label="Clear search"
          onClick={() => setText("")}
        >
          <Icon icon={Cancel01Icon} size={12} />
        </button>
      )}
    </label>
  );
}

function clipBox(el: HTMLElement) {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (
      /(auto|scroll|hidden|clip)/.test(style.overflow + style.overflowY + style.overflowX) ||
      node.classList.contains("ui-as")
    )
      return node.getBoundingClientRect();
  }
  return new DOMRect(0, 0, window.innerWidth, window.innerHeight);
}

export function Popover({
  open,
  onClose,
  children,
  align = "start",
  side = "bottom",
  className,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  align?: "start" | "end";
  side?: "bottom" | "top" | "right";
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ side, align });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el) return;
    let next = { side, align };
    el.dataset.side = side;
    el.dataset.align = align;
    const box = clipBox(el);
    const r = el.getBoundingClientRect();
    if (side === "bottom" && r.bottom > box.bottom - 6) next = { ...next, side: "top" };
    if (side === "top" && r.top < box.top + 6) next = { ...next, side: "bottom" };
    if (align === "start" && r.right > box.right - 6) next = { ...next, align: "end" };
    if (align === "end" && r.left < box.left + 6) next = { ...next, align: "start" };

    el.dataset.side = next.side;
    el.dataset.align = next.align;
    el.style.translate = "";
    const r2 = el.getBoundingClientRect();
    const scale = r2.width / el.offsetWidth || 1;
    let dx = 0;
    if (r2.right > box.right - 6) dx = box.right - 6 - r2.right;
    if (r2.left + dx < box.left + 6) dx = box.left + 6 - r2.left;
    if (dx) el.style.translate = `${dx / scale}px 0`;
    setPlace(next);
  }, [open, side, align]);

  useLayoutEffect(() => {
    const popup = ref.current;
    const trigger = popup?.previousElementSibling;
    if (!open || !popup || !(trigger instanceof HTMLElement)) return;
    return () => {
      if (!popup.contains(getActiveElement()) && getActiveElement() !== document.body) return;
      queueMicrotask(() => {
        if (trigger.isConnected && getActiveElement() === document.body) trigger.focus();
      });
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const anchor = ref.current?.parentElement;
      if (anchor && !anchor.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.key !== "Escape") return;
      const trigger = ref.current?.previousElementSibling;
      e.preventDefault();
      onClose();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      ref={ref}
      className={["ui-as-popover absolute z-30 left-0", className].filter(Boolean).join(" ")}
      data-align={place.align}
      data-side={place.side}
      role="dialog"
    >
      {children}
    </div>
  );
}

export type MenuItem = {
  label: string;
  divider?: boolean;
  logo?: ReactNode;

  description?: string;
  icon?: StaticIconData;

  checked?: boolean;
  type?: "radio" | "checkbox";
  disabled?: boolean;
  danger?: boolean;
  onSelect?: () => void;
};

export function Dropdown({
  trigger,
  items,
  align = "start",
  side = "bottom",
  title,
  className,
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
  side?: "bottom" | "top";

  title?: string;
  className?: string;
}) {
  return (
    <DropdownMenu
      trigger={trigger}
      className={["ui-as-anchor", className].filter(Boolean).join(" ")}
      menuClassName="min-w-42 bg-popover text-popover-foreground"
      align={align}
      side={side}
      title={title}
      items={items.map((item) => ({
        ...item,
        type: item.type ?? (item.checked === undefined ? undefined : "radio"),
      }))}
    />
  );
}

export function FilterButton({
  label,
  groups,
  value,
  onChange,
  align = "end",
}: {
  label: string;
  groups: FilterGroup[];
  value: FilterValue;
  onChange: (value: FilterValue) => void;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const count = Object.values(value).reduce((n, ids) => n + ids.length, 0);
  return (
    <span className={"ui-as-anchor relative inline-flex"}>
      <button
        type="button"
        className={
          "ui-as-tool flex items-center justify-center gap-1.5 min-w-8 h-8 rounded-[9px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_var(--ui-shell-shadow)] [color:var(--ui-shell-text)] [transition:box-shadow_140ms_ease,_color_140ms_ease] ui-as-tool--label"
        }
        aria-expanded={open}
        data-active={count > 0 || undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon icon={FilterIcon} size={15} />
        {label}
        {count > 0 ? (
          <span
            className={
              "ui-as-tool__count grid place-items-center min-w-[18px] h-[18px] rounded-full text-[11px] font-semibold"
            }
          >
            {count}
          </span>
        ) : (
          <Icon icon={ArrowDown01Icon} size={13} />
        )}
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        align={align}
        className="ui-as-popover--filter"
      >
        <FilterMenu
          groups={groups}
          value={value}
          onChange={onChange}
          defaultOpen={groups.map((g) => g.id)}
          hints={false}
          title={label}
        />
      </Popover>
    </span>
  );
}

export function MenuButton<T extends string>({
  value,
  options,
  onChange,
  icon,
  align = "end",
  className,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  icon?: StaticIconData;
  align?: "start" | "end";
  className?: string;
}) {
  const current = options.find((o) => o.value === value);
  return (
    <Dropdown
      align={align}
      items={options.map((o) => ({
        label: o.label,
        checked: o.value === value,
        onSelect: () => onChange(o.value),
      }))}
      trigger={({ open, toggle }) => (
        <button
          type="button"
          className={[
            "ui-as-tool flex items-center justify-center gap-1.5 min-w-8 h-8 rounded-[9px] [background:var(--ui-shell-card)] [box-shadow:0_0_0_1px_var(--ui-shell-line),_var(--ui-shell-shadow)] [color:var(--ui-shell-text)] [transition:box-shadow_140ms_ease,_color_140ms_ease] ui-as-tool--label",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={toggle}
        >
          {icon && <Icon icon={icon} size={15} />}
          {current?.label}
          <Icon icon={ArrowDown01Icon} size={13} />
        </button>
      )}
    />
  );
}

export function useToast() {
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [toast]);
  const show = (text: string) => setToast({ id: Date.now(), text });
  const node = toast ? (
    <div
      key={toast.id}
      className={
        "ui-as-toast absolute z-40 left-[50%] bottom-5 flex items-center gap-2 h-9 rounded-full text-[13px]"
      }
      role="status"
    >
      <Icon icon={Tick02IconData} size={14} />
      <span className={"ui-as-toast__text min-w-0 overflow-hidden whitespace-nowrap text-ellipsis"}>
        {toast.text}
      </span>
    </div>
  ) : null;
  return [node, show] as const;
}

export function SectionHead({
  title,
  left,
  right,
}: {
  title: string;
  left?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className={"ui-as-section-head mt-[38px]"} data-inline={!left || undefined}>
      <h2 className={"ui-as-section-head__title m-0 text-[16px] leading-[22px] font-semibold"}>
        {title}
      </h2>
      {(left || right) && (
        <div className={"ui-as-toolbar flex items-center justify-between gap-4 mt-4"}>
          <div className="ui-as-toolbar__left">{left}</div>
          <div className="ui-as-toolbar__right">{right}</div>
        </div>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  text,
  action,
  tall,
  bare,
  icon,
}: {
  title: string;
  text: string;
  action?: ReactNode;
  tall?: boolean;
  bare?: boolean;
  icon?: StaticIconData;
}) {
  return (
    <div
      className={"ui-as-empty flex flex-col items-center mt-4 text-center"}
      data-tall={tall || undefined}
      data-bare={bare || undefined}
    >
      <span
        className={"ui-as-empty__icon grid place-items-center w-[42px] h-[42px] rounded-[11px]"}
      >
        <Icon icon={icon ?? File02Icon} size={18} />
      </span>
      <b className={"ui-as-empty__title mt-4 text-[14px] leading-5 font-medium"}>{title}</b>
      <p className={"ui-as-empty__text max-w-[430px] text-[13px] leading-[19px] text-balance"}>
        {text}
      </p>
      {action}
    </div>
  );
}

export type FileType = "DOC" | "PDF" | "XLS";
export type FileItem = { name: string; type: FileType; edited?: string };

const colors: Record<FileType, "blue" | "rose" | "emerald"> = {
  DOC: "blue",
  PDF: "rose",
  XLS: "emerald",
};
export const fileKind: Record<FileType, string> = {
  DOC: "Document",
  PDF: "PDF",
  XLS: "Spreadsheet",
};

export function FileCard({ file, meta }: { file: FileItem; meta: ReactNode }) {
  return (
    <button type="button" className={"ui-as-template grid w-[239px] text-left"} title={file.name}>
      <span className={"ui-as-template__preview block h-[158px] p-[7px] rounded-[14px]"}>
        <DocPreview type={file.type} color={colors[file.type]} />
      </span>
      <b
        className={
          "ui-as-template__name mt-2.5 overflow-hidden text-[13.5px] leading-[18px] font-medium whitespace-nowrap text-ellipsis"
        }
      >
        {file.name}
      </b>
      <span className={"ui-as-meta inline-flex items-center gap-1 text-[12.5px] leading-[17px]"}>
        {meta}
      </span>
    </button>
  );
}

function DocPreview({ type, color }: { type: FileType; color: "blue" | "rose" | "emerald" }) {
  return (
    <span
      className={"ui-as-doc flex items-center justify-center h-full rounded-[10px]"}
      data-color={color}
      aria-hidden="true"
    >
      <span className={"ui-as-doc__art relative block w-[72px] h-[92px]"}>
        <span className={"ui-as-doc__back absolute inset-0 rounded-[11px]"} />
        <span
          className={"ui-as-doc__page absolute inset-0 flex flex-col gap-[5px] rounded-[11px]"}
          data-type={type}
        >
          {type === "XLS" ? (
            <span className={"ui-as-sheet grid gap-0.5"}>
              {Array.from({ length: 18 }, (_, i) => (
                <i key={i} />
              ))}
            </span>
          ) : (
            <>
              {type === "PDF" ? (
                <span className={"ui-as-doc__image block h-[26px] mb-0.5 rounded-[5px]"} />
              ) : (
                <i className={"ui-as-doc__title block w-[58%] h-[5px] mb-[3px] rounded-[3px]"} />
              )}
              {(type === "PDF" ? [100, 82, 92] : [100, 86, 94, 70, 88]).map((w, i) => (
                <i
                  key={i}
                  className={"ui-as-doc__line block h-1 rounded-[2px]"}
                  style={{ width: `${w}%` }}
                />
              ))}
            </>
          )}
        </span>
        <span
          className={
            "ui-as-doc__type absolute right-[-12px] bottom-2.5 z-2 rounded-[5px] text-[10px] leading-[13px] font-semibold"
          }
        >
          {type}
        </span>
      </span>
    </span>
  );
}
