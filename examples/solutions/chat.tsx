import { useEffect, useState, useRef } from "react";
import { Button } from "@voidmix/ui/components/button";
import { Select } from "@voidmix/ui/components/select";
import { Editable } from "@voidmix/ui/controls";
import {
  useConversation,
  Composer,
  type History,
  type Message,
} from "@voidmix/ui/agent/conversation";
import { StreamingMarkdown } from "@voidmix/ui/integrations/markdown";
import { Actions, Panel, field, type Route } from "./core";
import { sseTransport } from "@voidmix/ui/agent/transport";
import type { RunTransport } from "@voidmix/ui/agent/run";
import { Files, readFiles, type StoredFile } from "./files";
type Session = {
  id: string;
  name: string;
  project: string;
  draft: string;
  history: History;
  pinned: boolean;
  archived: boolean;
  scheduled: string;
  model?: string;
  task?: string;
  tools?: Record<string, string>;
  authors?: Record<string, string>;
};
const fresh = (project: string): Session => ({
  id: crypto.randomUUID(),
  name: "New conversation",
  project,
  draft: "",
  history: { head: null, messages: [] },
  pinned: false,
  archived: false,
  scheduled: "",
});
// Simulate a broken SSE connection, including replay of the last tool event.
function demo(model: string, files: File[], signal: AbortSignal): RunTransport {
  return sseTransport("/demo", {
    request: async (_, init) => {
      await new Promise((resolve) => setTimeout(resolve, 180));
      signal.throwIfAborted();
      if (!navigator.onLine) throw Error("Offline");
      const { prompt, id } = JSON.parse(String(init?.body));
      const frame = (index: number, event: unknown) =>
        "id: " + index + "\ndata: " + JSON.stringify(event) + "\n\n";
      const tool = frame(2, {
        type: "tool",
        id,
        name: "Context",
        status: "done",
        detail: "Project context loaded",
      });
      const resumed = new Headers(init?.headers).get("Last-Event-ID") === "2";
      const data = resumed
        ? tool +
          frame(3, { type: "text", delta: prompt + files.map((f) => " · " + f.name).join("") }) +
          "data: [DONE]\n\n"
        : frame(1, { type: "text", delta: model + " · " }) + tool;
      return new Response(data, { headers: { "Content-Type": "text/event-stream" } });
    },
  });
}
type ChatProps = Route & {
  transport?: RunTransport;
  respond?: (
    messages: Message[],
    files: File[],
    signal: AbortSignal,
    model: string,
  ) => AsyncIterable<string>;
};
export function Chat(props: ChatProps) {
  return <Workspace key={props.scope} {...props} />;
}
function Workspace({ page, go, scope = "studio", respond, transport }: ChatProps) {
  const key = scope + ".conversations";
  const [list, set] = useState<Session[]>(
    () => JSON.parse(localStorage.getItem(key) ?? "null") ?? [fresh("Personal")],
  );
  const [query, find] = useState(""),
    [archived, toggle] = useState(false),
    [error, warn] = useState("");
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(list));
      warn("");
    } catch {
      warn("Storage full. Download your replies before leaving.");
    }
  }, [key, list]);
  const [id, ...rest] = page.split("/");
  const row = list.find((s) => s.id === id) ?? list[0];
  function update(data: Partial<Session>) {
    set((old) => old.map((s) => (s.id === row.id ? { ...s, ...data } : s)));
  }
  function add() {
    toggle(false);
    find("");
    const next = fresh(row.project);
    set((old) => [next, ...old]);
    go(next.id);
  }
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <aside className="grid content-start gap-2">
        <Button onClick={add}>New conversation</Button>
        <input
          type="search"
          className={field}
          aria-label="Search conversations"
          placeholder="Search"
          value={query}
          onChange={(e) => find(e.currentTarget.value)}
        />
        <label>
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => toggle(e.currentTarget.checked)}
          />{" "}
          Archived
        </label>
        {list
          .filter(
            (s) =>
              s.archived === archived &&
              (s.project + s.name + s.history.messages.map((m) => m.text).join(" "))
                .toLowerCase()
                .includes(query.toLowerCase()),
          )
          .sort((a, b) => Number(b.pinned) - Number(a.pinned))
          .map((s) => (
            <button
              key={s.id}
              className="truncate rounded-lg p-2 text-start text-sm hover:bg-muted aria-current:bg-muted"
              aria-current={s.id === row.id ? "page" : undefined}
              onClick={() => go(s.id)}
            >
              {s.pinned ? "★ " : ""}
              {s.name} · {s.project}
            </button>
          ))}
      </aside>
      <section className="grid min-w-0 content-start gap-4">
        {error && <p role="alert">{error}</p>}
        <Actions>
          <Editable
            label="Rename conversation"
            value={row.name}
            onSave={async (name) => update({ name })}
          />
          <Button variant="ghost" onClick={() => update({ pinned: !row.pinned })}>
            {row.pinned ? "Unpin" : "Pin"}
          </Button>
          <Button variant="ghost" onClick={() => update({ archived: !row.archived })}>
            {row.archived ? "Restore" : "Archive"}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              if (!confirm("Delete this conversation?")) return;
              const next = list.filter((s) => s.id !== row.id);
              if (!next.length) next.push(fresh("Personal"));
              set(next);
              go(next[0].id);
            }}
          >
            Delete
          </Button>
        </Actions>
        <Thread
          key={row.id}
          row={row}
          update={update}
          respond={respond}
          transport={transport}
          scope={scope}
          page={rest.join("/")}
          go={(p) => go(row.id + "/" + p)}
        />
      </section>
    </div>
  );
}
function Thread({
  row,
  update,
  respond,
  transport,
  scope,
  page,
  go,
}: Route & {
  scope: string;
  row: Session;
  update: (v: Partial<Session>) => void;
  respond?: ChatProps["respond"];
  transport?: RunTransport;
}) {
  const model = row.model ?? "Orbit";
  const [attachment, attach] = useState<StoredFile>();
  const uploads = useRef(new Map<string, File[]>());
  const [display, show] = useState("Document");
  const [notice, notify] = useState("");
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!row.scheduled || now >= new Date(row.scheduled).getTime()) return;
    const remaining = new Date(row.scheduled).getTime() - Date.now();
    const timer = window.setTimeout(
      () => tick(Date.now()),
      Math.min(Math.max(0, remaining), 2147483647),
    );
    return () => window.clearTimeout(timer);
  }, [row.scheduled, now]);
  const scrollKey = scope + "." + row.id + ".scroll";
  const { history, path, send, pending, edit, regenerate, stop, error, branch } = useConversation({
    value: row.history,
    onChange: (history) => {
      const reply = history.messages.at(-1);
      if (reply?.role === "assistant" && !row.authors?.[reply.id]) {
        update({ history, authors: { ...row.authors, [reply.id]: model } });
      } else update({ history });
    },
    respond: async function* (messages, files, signal) {
      const last = messages.at(-1)!;
      if (files.length) uploads.current.set(last.id, files);
      else files = uploads.current.get(last.id) ?? [];
      if (last.attachments?.length && !files.length) throw Error("Reattach files before retrying.");
      if (respond) {
        yield* respond(messages, files, signal, model);
        return;
      }
      const send = transport ?? demo(model, files, signal);
      for await (const event of send({ id: last.id, prompt: last.text }, signal)) {
        signal.throwIfAborted();
        if (event.type === "text") yield event.delta;
        else if (event.type === "tool")
          update({
            tools: {
              ...row.tools,
              [last.id]: event.name + " · " + event.status + " · " + (event.detail ?? ""),
            },
          });
        else throw Error("Approval required. Open the task in the approvals workflow.");
      }
    },
  });
  const branches = history.messages.filter(
    (m) => !history.messages.some((child) => child.parent === m.id),
  );
  const artifacts = history.messages.filter((m) => m.role === "assistant");
  const artifact = artifacts.find((m) => page === "artifact/" + m.id);
  if (page === "plan")
    return (
      <Panel title="Project tasks">
        <p>{row.project}</p>
        <label>
          Task
          <input
            className={field}
            value={row.task ?? ""}
            onChange={(e) => update({ task: e.currentTarget.value })}
          />
        </label>
        <label>
          Due date
          <input
            type="datetime-local"
            value={row.scheduled}
            onChange={(e) => update({ scheduled: e.currentTarget.value })}
          />
        </label>
        <Button onClick={() => go("settings")}>Conversation settings</Button>
        <Button onClick={() => go("")}>Back to conversation</Button>
      </Panel>
    );
  if (page === "settings")
    return (
      <Panel title="Conversation settings">
        <Editable
          label="Project name"
          value={row.project}
          onSave={async (project) => update({ project })}
        />
        <Button onClick={() => go("plan")}>Project tasks</Button>
        <Button onClick={() => go("")}>Back to conversation</Button>
      </Panel>
    );
  if (page.startsWith("files"))
    return (
      <>
        <Button onClick={() => go("")}>Back to conversation</Button>
        <Files
          page={page.slice(6)}
          scope={scope}
          go={(p) => go("files/" + p)}
          onPick={(file) => {
            attach(file);
            go("");
          }}
        />
      </>
    );
  if (page.startsWith("artifact/") && !artifact)
    return (
      <Panel title="Reply unavailable">
        <Button onClick={() => go("")}>Back to conversation</Button>
      </Panel>
    );
  if (artifact) {
    const source = history.messages.find((m) => m.id === artifact.parent);
    const code = artifact.text.match(/```[^\n]*\n([\s\S]*?)```/)?.[1];
    const content = display === "Code" ? (code ?? artifact.text) : artifact.text;
    const file =
      display === "Code" ? "source.txt" : display === "Plain text" ? "reply.txt" : "reply.md";
    return (
      <Panel title="Reply versions">
        <Actions>
          {artifacts.map((m, i) => (
            <Button variant="outline" key={m.id} onClick={() => go("artifact/" + m.id)}>
              Version {i + 1}
            </Button>
          ))}
        </Actions>
        <Actions>
          {["Document", "Code", "Plain text"].map((mode) => (
            <Button
              key={mode}
              variant="outline"
              aria-pressed={display === mode}
              onClick={() => {
                show(mode);
                notify("");
              }}
            >
              {mode}
            </Button>
          ))}
        </Actions>
        {display === "Document" ? (
          <StreamingMarkdown links="text">{content}</StreamingMarkdown>
        ) : (
          <pre className="whitespace-pre-wrap break-all">
            <code>{content}</code>
          </pre>
        )}
        {display === "Code" && code === undefined && (
          <p>No code block found. Showing plain text.</p>
        )}
        {source?.attachments?.map((name, index) => {
          const local = uploads.current.get(source.id)?.[index];
          return (
            <div key={index} className="break-all">
              Source attachment · {name}{" "}
              {local ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    const url = URL.createObjectURL(local);
                    const anchor = document.createElement("a");
                    anchor.href = url;
                    anchor.download = local.name;
                    anchor.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                >
                  Download source file
                </Button>
              ) : (
                <p>Original file unavailable. Reattach it from the conversation.</p>
              )}
            </div>
          );
        })}
        {notice && <p role="status">{notice}</p>}
        <Actions>
          <Button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(content);
                notify("Copied");
              } catch {
                notify("Copy unavailable. Download the reply instead.");
              }
            }}
          >
            Copy
          </Button>
          <a download={file} href={"data:text/plain;charset=utf-8," + encodeURIComponent(content)}>
            Download
          </a>
          <Button
            onClick={() => {
              branch(artifact.id);
              go("");
            }}
          >
            Go to source
          </Button>
        </Actions>
      </Panel>
    );
  }
  return (
    <>
      <Actions>
        <Button variant="outline" onClick={() => go("plan")}>
          Project tasks
        </Button>
        <Select
          aria-label="Model"
          options={["Orbit", "Nova"].map((value) => ({ value, label: value }))}
          disabled={pending}
          value={model}
          onChange={(model) => update({ model })}
        />
        {branches.length > 1 && (
          <Select
            aria-label="Branch"
            value={history.head}
            disabled={pending}
            options={branches.map((m, i) => ({ label: "Branch " + (i + 1), value: m.id }))}
            onChange={branch}
          />
        )}
        {branches.length > 1 && (
          <details>
            <summary>Compare branches</summary>
            {branches.map((b, i) => (
              <p key={b.id} className="break-words">
                Branch {i + 1} · {b.text}
              </p>
            ))}
          </details>
        )}
        <Editable
          label="Project"
          value={row.project}
          onSave={async (project) => update({ project })}
        />
        <label>
          Reminder{" "}
          <input
            type="datetime-local"
            value={row.scheduled}
            onChange={(e) => update({ scheduled: e.currentTarget.value })}
          />
        </label>
      </Actions>
      {row.scheduled && now >= new Date(row.scheduled).getTime() && (
        <Actions>
          <p role="status">Reminder due · {row.name}</p>
          <Button onClick={() => update({ scheduled: "" })}>Dismiss reminder</Button>
        </Actions>
      )}
      <div
        ref={(node) => {
          if (!node) return;
          const position = sessionStorage.getItem(scrollKey);
          if (position !== null) node.scrollTop = Number(position);
        }}
        onScroll={(event) =>
          sessionStorage.setItem(scrollKey, String(event.currentTarget.scrollTop))
        }
        tabIndex={0}
        aria-label="Conversation history"
        role="log"
        className="grid max-h-[52vh] min-h-32 gap-3 overflow-auto"
        aria-live="polite"
      >
        {path.map((m) => (
          <Panel
            title={m.role === "user" ? "You" : (row.authors?.[m.id] ?? "Assistant")}
            key={m.id}
          >
            {m.role === "assistant" ? (
              <>
                <StreamingMarkdown links="text">{m.text}</StreamingMarkdown>
                <Actions>
                  <Button
                    disabled={pending}
                    variant="outline"
                    onClick={() => void regenerate(m.id)}
                  >
                    Regenerate
                  </Button>
                  <Button disabled={pending} variant="ghost" onClick={() => go("artifact/" + m.id)}>
                    Open artifact
                  </Button>
                </Actions>
              </>
            ) : (
              <>
                <Editable
                  label="Edit and fork"
                  disabled={pending}
                  value={m.text}
                  onSave={async (text) => {
                    if (!(await edit(m.id, { text, files: [] }))) throw Error();
                  }}
                />
                {m.attachments?.join(", ")}
                {row.tools?.[m.id] && (
                  <p className="text-xs text-muted-foreground">{row.tools[m.id]}</p>
                )}
              </>
            )}
          </Panel>
        ))}
      </div>
      {!!error && (
        <p role="alert">
          {error instanceof Error && error.message.startsWith("Reattach")
            ? error.message
            : "Response interrupted"}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {attachment && (
        <Button
          variant="ghost"
          onClick={() => {
            attach(undefined);
            notify("");
          }}
        >
          Remove attachment
        </Button>
      )}
      <Actions>
        {pending ? (
          <Button onClick={stop}>Stop</Button>
        ) : (
          path.length > 0 && (
            <Button onClick={() => void regenerate(path[path.length - 1].id)}>Retry</Button>
          )
        )}
        <Button variant="outline" disabled={pending} onClick={() => go("files/library")}>
          {attachment?.name ?? "File library"}
        </Button>
      </Actions>
      <Composer
        suggestions={["@reviewer", "@designer", "/plan"]}
        value={row.draft}
        onChange={(draft) => update({ draft })}
        onSend={async ({ text, files }) => {
          if (pending) return false;
          if (attachment) {
            const current = readFiles(scope).find((f) => f.id === attachment.id);
            if (!current) {
              notify("File unavailable. Remove the attachment or select another file.");
              return false;
            }
            const response = await fetch(current.url);
            if (!response.ok) throw Error("Attachment unavailable");
            const blob = await response.blob();
            files = [...files, new File([blob], current.name, { type: blob.type })];
          }
          notify("");
          const ok = await send({ text, files });
          if (ok) attach(undefined);
          return ok;
        }}
      />
    </>
  );
}
