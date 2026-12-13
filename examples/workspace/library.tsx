import { Pagination } from "@voidmix/ui/components/pagination";
import { ColorPicker } from "@voidmix/ui/components/color-picker";
import { OtpInput } from "@voidmix/ui/components/otp-input";
import { Gantt } from "@voidmix/ui/schedule";
import "./src/styles.css";
import { createRoot } from "react-dom/client";
import { useRef, useEffect, useState, lazy, Suspense, type ComponentType } from "react";
import { VoidmixProvider } from "@voidmix/ui/ui/voidmix-provider";
import { Button } from "@voidmix/ui/components/button";
import { Select } from "@voidmix/ui/components/select";
import * as symbols from "@voidmix/ui/symbols";
import {
  Autocomplete,
  ButtonGroup,
  Cascader,
  EmojiPicker,
  Menubar,
  PhoneInput,
  Wizard,
} from "@voidmix/ui/fields";
import { FileUpload } from "@voidmix/ui/upload";
import { field, Actions, Panel, type Route } from "../solutions/core";
type Row = {
  id: string;
  title: string;
  tags: string[];
  name?: string;
  files?: string[];
  download: string;
};
const modules = import.meta.glob<Record<string, ComponentType<Route>>>([
  "../solutions/*.tsx",
  "!../solutions/app.tsx",
]);
const names: Record<string, string> = {
  SearchSymbol: "搜索 查找 find",
  HomeSymbol: "首页 navigation",
  KeySymbol: "密钥 access",
  ProjectSymbol: "项目 文件夹 folder",
  SettingsSymbol: "设置 preferences",
  ChatSymbol: "会话 聊天 message",
  CheckSymbol: "确认 完成 done",
  FileSymbol: "文件 document",
};
const format = (values: string[]) => values.map((value) => ({ label: value, value }));
function Icons() {
  const [q, search] = useState(""),
    [color, tint] = useState("#4971de"),
    [size, resize] = useState(24),
    [width, weight] = useState(1.75),
    [variant, style] = useState("outline"),
    [animation, motion] = useState("none"),
    [selected, pick] = useState("SearchSymbol"),
    [copied, copy] = useState("");
  const [category, filter] = useState("All");
  const group = (name: string) =>
    /Home|Search|Settings/.test(name)
      ? "Navigation"
      : /File|Project/.test(name)
        ? "Workspace"
        : "Actions";
  const matches = Object.entries(symbols).filter(
    ([name]) =>
      (category === "All" || category === group(name)) &&
      [name, names[name], group(name), variant]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const snippet =
    "import { " +
    selected +
    ' } from "@voidmix/ui/symbols"\n\n<' +
    selected +
    " size={" +
    size +
    '} color="' +
    color +
    '" strokeWidth={' +
    width +
    '} variant="' +
    variant +
    '"' +
    (animation === "none" ? "" : ' animate="' + animation + '"') +
    " />";
  return (
    <Panel title="Symbol library">
      <input
        type="search"
        aria-label="Find an icon"
        placeholder="Search in English or Chinese"
        className={field}
        value={q}
        onChange={(e) => search(e.currentTarget.value)}
      />
      <Actions>
        <Select
          aria-label="Category"
          options={format(["All", "Navigation", "Workspace", "Actions"])}
          value={category}
          onChange={filter}
        />
        <Select
          aria-label="Variant"
          options={format(["outline", "filled", "solid", "duotone"])}
          value={variant}
          onChange={style}
        />
        <Select
          aria-label="Animation"
          options={format(["none", "hover", "press"])}
          value={animation}
          onChange={motion}
        />
        <input
          type="color"
          aria-label="Color"
          value={color}
          onChange={(e) => tint(e.currentTarget.value)}
        />
        <label>
          Size {size}
          <input
            type="range"
            min="12"
            max="48"
            value={size}
            onChange={(e) => resize(+e.currentTarget.value)}
          />
        </label>
        <label>
          Stroke {width}
          <input
            type="range"
            min="1"
            max="3"
            step=".25"
            value={width}
            onChange={(e) => weight(+e.currentTarget.value)}
          />
        </label>
      </Actions>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {matches.map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={selected === name}
            className="grid min-h-28 content-center justify-items-center gap-3 rounded-lg border border-border text-xs aria-pressed:border-ring"
            onClick={() => pick(name)}
          >
            <Icon
              size={size}
              strokeWidth={width}
              color={color}
              variant={variant as symbols.SymbolVariant}
              animate={animation === "none" ? undefined : (animation as "hover" | "press")}
            />
            {name}
          </button>
        ))}
      </div>
      {!matches.length && (
        <Button
          onClick={() => {
            search("");
            filter("All");
          }}
        >
          No matches · Clear search
        </Button>
      )}
      <pre
        tabIndex={0}
        aria-label="Icon example"
        className="overflow-auto rounded-lg bg-muted p-4 text-xs"
      >
        {snippet}
      </pre>
      <Button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(snippet);
            copy(snippet);
          } catch {
            copy("failed");
          }
        }}
      >
        {copied === snippet
          ? "Copied"
          : copied === "failed"
            ? "Select and copy the code above"
            : "Copy JSX"}
      </Button>
    </Panel>
  );
}
const children = async (value: string) =>
  value === "Design" ? format(["Research", "Studio"]) : [];
const suggest = async (text: string) => {
  await new Promise((resolve) => setTimeout(resolve, text.length === 1 ? 200 : 10));
  return ["Studio", "Research"].filter((item) => item.toLowerCase().includes(text.toLowerCase()));
};
function Fields() {
  const name = useRef<HTMLInputElement>(null);
  const [tasks, track] = useState<import("@voidmix/ui/upload").UploadTask[]>([]);
  const [total, limit] = useState(5),
    [page, selectPage] = useState(4);
  const [events, move] = useState([
    { id: "review", title: "Design review", start: "2026-03-07", end: "2026-03-09" },
  ]);
  const [reject, toggle] = useState(false);
  const latest = useRef(new Set<string>());
  const [text, set] = useState(""),
    [message, show] = useState("");
  return (
    <Panel title="New project">
      <Menubar
        label="Project actions"
        menus={[
          {
            label: "File",
            items: [{ label: "Edit", items: [{ label: "Clear", run: () => set("") }] }],
          },
        ]}
      />
      <Wizard
        label="Setup"
        steps={[
          {
            label: "Profile",
            validate: () => {
              if (!text.trim()) throw Error("Enter a project name");
            },
            content: (
              <div className="grid gap-4">
                <Autocomplete
                  label="Project name"
                  inputRef={name}
                  load={suggest}
                  value={text}
                  onChange={set}
                />
                <PhoneInput label="Phone" regions={format(["+86", "+1", "+44"])} />
                <EmojiPicker
                  label="Emoji"
                  items={{ wave: "👋", spark: "✨" }}
                  returnFocus={() => name.current?.focus()}
                  onChange={(v) => set(text + v)}
                />
              </div>
            ),
          },
          {
            label: "Files",
            validate: () => {
              if (tasks.some((t) => t.status !== "done"))
                throw Error("Finish uploads before submitting");
            },
            content: (
              <>
                <Cascader
                  label="Team"
                  options={format(["Design", "Engineering"])}
                  load={children}
                />
                <FileUpload
                  label="Simulated upload"
                  accept=".txt,.png"
                  maxBytes={500000}
                  onChange={track}
                  upload={async (f, { id, progress }) => {
                    await new Promise((resolve) => setTimeout(resolve, 350));
                    progress(75);
                    if (f.name === "retry.txt" && !latest.current.has(id)) {
                      latest.current.add(id);
                      throw Error("Interrupted upload");
                    }
                    return f.name;
                  }}
                />
              </>
            ),
          },
        ]}
        onComplete={async () => {
          await new Promise((resolve) => setTimeout(resolve, 180));
          show("Created " + text);
        }}
      />
      <ButtonGroup label="Draft">
        <Button variant="outline" onClick={() => set("")}>
          Clear draft
        </Button>
      </ButtonGroup>
      <p role="status">{message}</p>
      <details>
        <summary>Verification and color</summary>
        <OtpInput label="Verification code" />
        <ColorPicker label="Project color" />
      </details>
      <details>
        <summary>Schedule and pages</summary>
        <Gantt
          events={events}
          onSave={async (event) => {
            if (reject) throw Error();
            move([event]);
          }}
          label="Review schedule"
        />
        <label>
          <input
            type="checkbox"
            checked={reject}
            onChange={(e) => toggle(e.currentTarget.checked)}
          />{" "}
          Simulate save failure
        </label>
        <Pagination compact page={page} onPageChange={selectPage} pageCount={total} />
        <Button onClick={() => limit(2)}>Reduce to two pages</Button>
      </details>
    </Panel>
  );
}
function Component(row: Row) {
  if (row.id === "components/symbols") return Icons;
  if (row.id === "components/fields") return Fields;
  const load = modules["../solutions/" + row.id.split("/")[1] + ".tsx"];
  if (load && row.name) return lazy(async () => ({ default: (await load())[row.name!] }));
}
function prepared(rows: Row[]) {
  return rows.map((row) => ({ ...row, Preview: Component(row) }));
}
const types: Record<string, string> = {
  all: "All sources",
  solution: "Workflows",
  templates: "Applications",
  screens: "Screens",
  blocks: "Blocks",
  components: "Components",
};
function Install({ command }: { command: string }) {
  const [state, set] = useState("Copy command");
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl bg-muted px-3 py-2">
      <code className="min-w-0 flex-1 basis-48 break-all text-xs leading-5">{command}</code>
      <Button
        variant="outline"
        size="sm"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(command);
            set("Copied");
          } catch {
            set("Select the command to copy");
          }
        }}
      >
        {state}
      </Button>
    </div>
  );
}
type Tree = Record<string, Record<string, string>>;
type Registry = { items: Tree; solutions: Tree; blobs: Record<string, string> };
let registry: Promise<Registry> | undefined;
function SourceFiles({ row }: { row: Row }) {
  const [file, pick] = useState(""),
    [code, show] = useState(""),
    [status, notice] = useState("");
  useEffect(() => {
    if (!file) return;
    let active = true;
    show("");
    notice("Loading file…");
    registry ??= fetch("/downloads/registry.json").then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    });
    void registry
      .then(async (data) => {
        const record = data.solutions?.[row.id] ?? data.items[row.id];
        const key =
          record[file] ?? Object.values(data.solutions ?? {}).find((entry) => entry[file])?.[file];
        if (!key) throw Error();
        const content = data.blobs[key];
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content));
        if (
          Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("") !==
          key
        )
          throw Error();
        if (active) {
          show(content);
          notice("");
        }
      })
      .catch(() => {
        registry = undefined;
        if (active) notice("Source unavailable. Download the ZIP instead.");
      });
    return () => {
      active = false;
    };
  }, [row, file]);
  return (
    <details className="min-w-0 w-full">
      <summary className="cursor-pointer text-sm text-muted-foreground">
        Files ({row.files?.length})
      </summary>
      <div className="grid gap-1">
        {row.files?.map((path) => (
          <button
            type="button"
            key={path}
            aria-pressed={path === file}
            className="text-start break-all font-mono text-xs hover:underline"
            onClick={() => pick(path)}
          >
            {path}
          </button>
        ))}
      </div>
      {code && (
        <>
          <pre tabIndex={0} className="max-h-80 overflow-auto bg-muted p-3 text-xs">
            {code}
          </pre>
          <Button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(code);
                notice("Copied file");
              } catch {
                notice("Select the source text to copy.");
              }
            }}
          >
            Copy file
          </Button>
        </>
      )}
      {status && <p role="status">{status}</p>}
    </details>
  );
}
function Library() {
  const [rows, set] = useState<ReturnType<typeof prepared>>([]),
    [error, warn] = useState(false);
  const [text, search] = useState(""),
    [kind, filter] = useState("all"),
    [hash, route] = useState(location.hash),
    [rtl, reverse] = useState(false),
    [dark, theme] = useState(false),
    [narrow, resize] = useState(false);
  useEffect(() => {
    const refresh = () => route(location.hash);
    window.addEventListener("hashchange", refresh);
    void fetch("/downloads/library.json")
      .then((r) => r.json())
      .then((r) => set(prepared(r)))
      .catch(() => warn(true));
    return () => window.removeEventListener("hashchange", refresh);
  }, []);
  const matches = rows.filter(
    (r) =>
      (kind === "all" || r.id.startsWith(kind + "/")) &&
      [r.id, r.title, ...r.tags].join(" ").toLowerCase().includes(text.toLowerCase()),
  );
  const [id, ...path] = hash.slice(1).split("/");
  const row = rows.find((r) => r.id === id + "/" + path[0]) ?? rows[0];
  const Preview = row?.Preview;
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.dir = rtl ? "rtl" : "ltr";
  }, [rtl, dark]);

  const command =
    row &&
    (id === "templates"
      ? "create my-app --template " + path[0]
      : row.id.startsWith("components/")
        ? ""
        : "add " + row.id);
  return (
    <VoidmixProvider dir={rtl ? "rtl" : "ltr"}>
      <main
        dir={rtl ? "rtl" : "ltr"}
        className={(dark ? "dark " : "") + "min-h-dvh bg-background text-foreground"}
      >
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
          <header className="mb-7 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
            <h1 className="flex items-center gap-3 text-lg font-semibold tracking-tight">
              <a href="/" className="inline-flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="grid size-8 place-items-center rounded-lg bg-foreground text-background"
                >
                  V
                </span>
                Voidmix
              </a>
              <span className="font-normal text-muted-foreground">/</span> Source library
            </h1>
            <Actions>
              <Button variant="outline" onClick={() => theme(!dark)}>
                {dark ? "Light" : "Dark"}
              </Button>
              <Button variant="outline" onClick={() => reverse(!rtl)}>
                {rtl ? "LTR" : "RTL"}
              </Button>
              <Button variant="outline" onClick={() => resize(!narrow)}>
                {narrow ? "Full width" : "390 px"}
              </Button>
            </Actions>
          </header>
          <div className="grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)]">
            <aside className="grid min-w-0 content-start gap-3 md:sticky md:top-4 md:self-start">
              <input
                type="search"
                className={field}
                aria-label="Search library"
                placeholder="Search sources"
                value={text}
                onChange={(e) => search(e.currentTarget.value)}
              />
              <Select
                aria-label="Type"
                triggerClassName="motion-safe:transition-none"
                value={kind}
                onChange={filter}
                options={Object.entries(types).map(([value, label]) => ({ value, label }))}
              />
              <nav aria-label="Sources" className="grid max-h-52 overflow-y-auto md:max-h-[65vh]">
                {matches.map((r) => (
                  <a
                    key={r.id}
                    href={"#" + r.id}
                    aria-current={row === r ? "page" : undefined}
                    className={
                      "flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-muted " +
                      (row === r ? "bg-muted font-semibold" : "text-muted-foreground")
                    }
                  >
                    {r.title}
                    {row === r && (
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-foreground" />
                    )}
                  </a>
                ))}
                {!matches.length && rows.length > 0 && (
                  <Button
                    onClick={() => {
                      search("");
                      filter("all");
                    }}
                  >
                    Clear filters
                  </Button>
                )}
              </nav>
            </aside>
            {row ? (
              <section className="grid min-w-0 content-start gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="mb-1 text-xs font-medium text-muted-foreground">
                      {types[row.id.split("/")[0]]}
                    </div>
                    <h2 className="text-2xl font-semibold tracking-tight">{row.title}</h2>
                  </div>
                  <Actions>
                    <a
                      className="rounded-control bg-foreground px-3 py-2 text-sm font-medium text-background hover:opacity-85"
                      href={row.download}
                    >
                      {row.id.startsWith("components") ? "Usage guide" : "Download source"}
                    </a>
                  </Actions>
                </div>
                {row.files && <SourceFiles key={row.id} row={row} />}
                {command && (
                  <Install
                    key={row.id}
                    command={
                      "bun voidmix.ts " +
                      command +
                      " --registry " +
                      location.origin +
                      "/downloads/registry.json"
                    }
                  />
                )}
                {!Preview && (
                  <div className="flex flex-wrap gap-3 text-sm">
                    <a className="underline" href="/downloads/voidmix.ts">
                      Download CLI
                    </a>
                    <a className="underline" href="/docs/workspace">
                      Setup guide
                    </a>
                    {row.download.endsWith(row.id + ".zip") && !row.id.startsWith("templates/") && (
                      <a className="underline" href={"/docs/" + row.id}>
                        View documentation
                      </a>
                    )}
                  </div>
                )}
                {Preview && (
                  <div
                    className={
                      "grid min-w-0 gap-4 " + (narrow ? "mx-auto w-[390px] max-w-full" : "")
                    }
                  >
                    <Suspense fallback="Loading…">
                      <Preview
                        key={row.id}
                        page={path.slice(1).join("/")}
                        go={(to) => (location.hash = row.id + "/" + to)}
                        navigate={(to) => (location.hash = "solution/" + to)}
                        scope="library"
                      />
                    </Suspense>
                  </div>
                )}
              </section>
            ) : error ? (
              <p role="alert">Could not load sources. Refresh to retry.</p>
            ) : (
              "Loading…"
            )}
          </div>
        </div>
      </main>
    </VoidmixProvider>
  );
}
createRoot(document.getElementById("root")!).render(<Library />);
