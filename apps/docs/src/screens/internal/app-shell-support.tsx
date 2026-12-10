"use client";

import {
  createContext,
  useContext,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  Cancel01Icon,
  File02Icon,
  Folder01Icon,
  PlusSignIcon,
  StaticIcon,
  TableIcon,
  type StaticIconData,
} from "@voidmix/ui/icons";
import { Button } from "@voidmix/ui/components/button";
import {
  Loading as ComponentLoading,
  Skeleton as ComponentSkeleton,
  type SkeletonProps,
} from "@voidmix/ui/components/skeleton";
import { Spinner as ComponentSpinner, type SpinnerProps } from "@voidmix/ui/components/spinner";

export type ShellChat = {
  id: string;
  title: string;
  folder?: string;
  pinned?: boolean;
  unread?: boolean;
};

export type ShellBlock = {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  tone?: "soft" | "mid" | "ink";
};

export type ShellFolderEntry = {
  name: string;
  size?: number;
  modified?: number;
  files?: ShellFolderEntry[];
};

export type ShellNumberFormat =
  | "number"
  | "currency"
  | "percent"
  | "text"
  | "integer"
  | "decimal"
  | "date";

export type ShellCellStyle = {
  bold?: boolean;
  italic?: boolean;
  color?: string;
  background?: string;
  format?: ShellNumberFormat;
};

export type ShellArtifact = {
  updated?: string;
  doc?: { title: string; paragraphs?: string[]; bullets?: string[] };
  table?: (string | number)[][];
  code?: string;
  files?: ShellFolderEntry[];
  image?: ShellBlock[];
  styles?: Record<string, ShellCellStyle>;
  formats?: Record<string, ShellNumberFormat>;
};

export type WorkspaceSource = {
  id: string;
  title: string;
  source?: string;
  mark?: ReactNode;
  artifact?: string;
};

type WorkTab = {
  id: string;
  title: string;
  label?: ReactNode;
  icon?: StaticIconData;
  content: ReactNode;
};
type ArtifactTab = { artifact: string };
type OpenTab = { id: string; artifact?: string };
type WorkAreaOptions = {
  tabs: (WorkTab | ArtifactTab)[];
  defaultTabs?: string[];
  initialTabs?: string[];
  artifacts?: Record<string, ShellArtifact>;
  loading?: boolean;
  onOpenArtifact?: (name: string, from?: string) => void;
  onArtifactChange?: (name: string, artifact: ShellArtifact) => void;
  newTab?: false | { sources: WorkspaceSource[] };
};

export function useWorkArea(options: WorkAreaOptions) {
  const [tabs, setTabs] = useState<OpenTab[]>(() =>
    (options.initialTabs?.length ? options.initialTabs : (options.defaultTabs ?? [])).map((id) => ({
      id,
    })),
  );
  const [activeId, setActiveId] = useState(tabs[0]?.id);
  const [reveal, setReveal] = useState(0);
  const nextTab = useRef(0);

  function show(id: string) {
    setTabs((current) => (current.some((tab) => tab.id === id) ? current : [...current, { id }]));
    setActiveId(id);
    setReveal((value) => value + 1);
  }

  function openIn(id: string, name: string, from?: string) {
    setTabs((current) =>
      current.some((tab) => tab.id === id)
        ? current.map((tab) => (tab.id === id ? { ...tab, artifact: name } : tab))
        : [...current, { id, artifact: name }],
    );
    setActiveId(id);
    setReveal((value) => value + 1);
    options.onOpenArtifact?.(name, from);
  }

  function restoreDefaults() {
    const ids = options.defaultTabs ?? options.initialTabs ?? [];
    setTabs(ids.map((id) => ({ id })));
    setActiveId(ids[0]);
    if (!ids.length && options.newTab !== false) openNew();
  }

  function openNew() {
    const id = "new-" + ++nextTab.current;
    show(id);
    return id;
  }

  function close(id: string) {
    const index = tabs.findIndex((tab) => tab.id === id);
    if (id === activeId) setActiveId(tabs[index + 1]?.id ?? tabs[index - 1]?.id);
    setTabs((current) => current.filter((tab) => tab.id !== id));
  }

  return {
    options,
    state: { tabs, activeId, openIn, openNew, restoreDefaults },
    show,
    select: setActiveId,
    close,
    open: (name: string, from?: string) =>
      openIn(tabs.find((tab) => tab.artifact === name || tab.id === name)?.id ?? name, name, from),
    reveal,
  };
}

export type WorkArea = ReturnType<typeof useWorkArea>;

export const ShellWorkAreaContext = createContext<WorkArea | null>(null);
export const useShellWorkArea = () => useContext(ShellWorkAreaContext);

export function rove<T extends string>(
  event: ReactKeyboardEvent<HTMLElement>,
  values: readonly T[],
  value: T,
  select: (value: T) => void,
) {
  if (!values.length) return;
  const index = values.indexOf(value);
  let next: number;
  switch (event.key) {
    case "ArrowLeft":
    case "ArrowUp":
      next = index <= 0 ? values.length - 1 : index - 1;
      break;
    case "ArrowRight":
    case "ArrowDown":
      next = (index + 1) % values.length;
      break;
    case "Home":
      next = 0;
      break;
    case "End":
      next = values.length - 1;
      break;
    default:
      return;
  }
  event.preventDefault();
  select(values[next]);
  const container = event.currentTarget;
  requestAnimationFrame(() =>
    container.querySelectorAll<HTMLElement>('[role="tab"],[role="radio"]')[next]?.focus(),
  );
}

export function Loading({
  children,
  label = "Loading",
  className,
}: {
  children?: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <ComponentLoading className={className} label={label} data-skel="">
      {children}
    </ComponentLoading>
  );
}

export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <ComponentSkeleton className={["ui-as-skel", className].filter(Boolean).join(" ")} {...props} />
  );
}

export function Spinner(props: SpinnerProps) {
  return <ComponentSpinner {...props} />;
}

export function fileGlyph(name: string) {
  return (
    <StaticIcon
      icon={/\.(?:csv|tsv|xlsx)$/i.test(name) ? TableIcon : File02Icon}
      size={15}
      aria-hidden
    />
  );
}

export function ArtifactChips({
  names,
  onOpen,
}: {
  names: string[];
  onOpen?: (name: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {names.map((name, index) => (
        <Button
          key={index}
          size="sm"
          variant="secondary"
          icon={fileGlyph(name)}
          onClick={() => onOpen?.(name)}
        >
          {name}
        </Button>
      ))}
    </div>
  );
}

export function Wireframe({ blocks }: { blocks: ShellBlock[] }) {
  const colors = { soft: "fill-muted", mid: "fill-border", ink: "fill-muted-foreground" };
  return (
    <svg viewBox="0 0 120 80" className="block size-full" aria-hidden>
      {blocks.map(({ x, y, w, h, r, tone }, index) => (
        <rect
          key={index}
          x={x}
          y={y}
          width={w}
          height={h}
          rx={r ?? 2}
          className={colors[tone ?? "soft"]}
        />
      ))}
    </svg>
  );
}

export function Flag({ code }: { code: "gb" | "de" | "fr" | "es" }) {
  return (
    <svg
      width="18"
      height="12"
      viewBox="0 0 18 12"
      className="shrink-0 overflow-hidden rounded-[2px]"
      aria-hidden
    >
      {code === "gb" && (
        <>
          <path fill="#174173" d="M0 0h18v12H0z" />
          <path stroke="white" strokeWidth="2.8" d="m0 0 18 12M18 0 0 12M9 0v12M0 6h18" />
          <path stroke="#c8263b" strokeWidth="1.2" d="m0 0 18 12M18 0 0 12" />
          <path stroke="#c8263b" strokeWidth="1.8" d="M9 0v12M0 6h18" />
        </>
      )}
      {code === "de" && (
        <>
          <path d="M0 0h18v4H0z" />
          <path fill="#d1262e" d="M0 4h18v4H0z" />
          <path fill="#f6c644" d="M0 8h18v4H0z" />
        </>
      )}
      {code === "fr" && (
        <>
          <path fill="#174173" d="M0 0h6v12H0z" />
          <path fill="white" d="M6 0h6v12H6z" />
          <path fill="#d1262e" d="M12 0h6v12h-6z" />
        </>
      )}
      {code === "es" && (
        <>
          <path fill="#b72932" d="M0 0h18v12H0z" />
          <path fill="#f6c644" d="M0 3h18v6H0z" />
        </>
      )}
    </svg>
  );
}

function ArtifactContent({
  data,
  onOpen,
}: {
  data: ShellArtifact;
  onOpen: (name: string) => void;
}) {
  return (
    <div className="grid gap-4 p-2 text-sm">
      {data.updated && <p className="text-xs text-muted-foreground">{data.updated}</p>}
      {data.doc && (
        <article className="grid gap-2">
          <h3 className="font-medium">{data.doc.title}</h3>
          {data.doc.paragraphs?.map((text, index) => (
            <p key={index}>{text}</p>
          ))}
          {data.doc.bullets && (
            <ul className="list-disc space-y-1 pl-4">
              {data.doc.bullets.map((text, index) => (
                <li key={index}>{text}</li>
              ))}
            </ul>
          )}
        </article>
      )}
      {data.table && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr>
                {data.table[0]?.map((cell, col) => (
                  <th key={col} className="border-b p-2 font-medium">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.table.slice(1).map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, col) => (
                    <td key={col} className="border-b p-2">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data.code && (
        <pre className="overflow-auto rounded-md bg-muted p-3 text-xs">
          <code>{data.code}</code>
        </pre>
      )}
      {data.image && (
        <div className="max-w-sm rounded-md border">
          <Wireframe blocks={data.image} />
        </div>
      )}
      {data.files && (
        <ul className="grid gap-1">
          {data.files.map((file) => (
            <li key={file.name}>
              <Button
                size="sm"
                variant="ghost"
                icon={
                  file.files ? (
                    <StaticIcon icon={Folder01Icon} size={15} aria-hidden />
                  ) : (
                    fileGlyph(file.name)
                  )
                }
                onClick={() => onOpen(file.name)}
              >
                {file.name}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function WorkAreaTabs({
  area,
  label,
  panelId,
}: {
  area: WorkArea;
  label: string;
  panelId: string;
}) {
  const { options, state } = area;
  const list = useRef<HTMLDivElement>(null);
  const close = (id: string) => {
    area.close(id);
    requestAnimationFrame(() =>
      list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus(),
    );
  };
  return (
    <div className="flex min-w-0 items-center gap-1">
      <div
        ref={list}
        className="no-scrollbar flex min-w-0 gap-1 overflow-x-auto"
        role="tablist"
        aria-label={label}
        onKeyDown={(event) => {
          if (
            event.key === "Delete" &&
            state.activeId &&
            (event.target as HTMLElement).getAttribute("role") === "tab"
          ) {
            event.preventDefault();
            close(state.activeId);
          } else {
            rove(
              event,
              state.tabs.map((tab) => tab.id),
              state.activeId ?? "",
              area.select,
            );
          }
        }}
      >
        {state.tabs.map(({ id, artifact: name }) => {
          const tab = options.tabs.find((item): item is WorkTab => "id" in item && item.id === id);
          const title = name ?? tab?.title ?? (id.startsWith("new") ? "New tab" : id);
          const selected = id === state.activeId;
          return (
            <div
              key={id}
              className="flex max-w-40 shrink-0 items-center rounded-lg pe-1 data-[active]:bg-card data-[active]:shadow-xs"
              data-active={selected || undefined}
            >
              <Button
                className="h-8 min-w-0 shrink gap-1.5 px-2 text-xs"
                variant="ghost"
                size="sm"
                role="tab"
                title={title}
                aria-label={title}
                aria-controls={panelId}
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => area.select(id)}
                icon={tab?.icon ? <StaticIcon icon={tab.icon} size={14} aria-hidden /> : undefined}
              >
                {name ?? tab?.label ?? title}
              </Button>
              <button
                type="button"
                className="ui-as-icon-btn grid size-5 shrink-0 place-items-center rounded text-muted-foreground"
                aria-label={"Close " + title}
                onClick={() => close(id)}
              >
                <StaticIcon icon={Cancel01Icon} size={12} aria-hidden />
              </button>
            </div>
          );
        })}
      </div>
      {options.newTab !== false && (
        <Button
          variant="ghost"
          size="sm"
          aria-label="New tab"
          icon={<StaticIcon icon={PlusSignIcon} size={15} aria-hidden />}
          onClick={state.openNew}
        />
      )}
    </div>
  );
}

export function WorkAreaPanel({ area }: { area: WorkArea }) {
  const { options, state } = area;
  const active = state.tabs.find((tab) => tab.id === state.activeId);
  const current = active && options.tabs.find((tab) => "id" in tab && tab.id === active.id);
  const currentArtifact =
    active?.artifact ?? (active && options.artifacts?.[active.id] ? active.id : undefined);
  const artifact = currentArtifact ? options.artifacts?.[currentArtifact] : undefined;
  return (
    <>
      {options.loading && !current ? (
        <Loading>
          <Skeleton width="76%" />
        </Loading>
      ) : artifact ? (
        <ArtifactContent data={artifact} onOpen={area.open} />
      ) : current && "content" in current && !currentArtifact ? (
        current.content
      ) : currentArtifact ? (
        <p className="p-2 text-sm text-muted-foreground">{currentArtifact}</p>
      ) : options.newTab && options.newTab.sources.length ? (
        <div className="grid gap-1">
          {options.newTab.sources.map((source) => (
            <Button
              key={source.id}
              variant="ghost"
              icon={source.mark}
              onClick={() => area.open(source.artifact ?? source.title, source.source)}
            >
              {source.title}
            </Button>
          ))}
        </div>
      ) : null}
    </>
  );
}

export const fileSource = (name: string, source: string): WorkspaceSource => ({
  id: name,
  title: name,
  source,
  mark: fileGlyph(name),
  artifact: name,
});
