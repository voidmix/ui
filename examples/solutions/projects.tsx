import { requireEditor } from "./service";
import { useState } from "react";
import { Projects as Board, type Task } from "../screens/projects";
import { Gantt } from "@voidmix/ui/schedule";
import { Button } from "@voidmix/ui/components/button";
import { Files, readFiles } from "./files";
import { Actions, Panel, Nav, field, type Route } from "./core";

function TaskPanel({
  scope,
  task,
  save,
  go,
  page,
}: Route & { scope: string; task: Task; save: (task: Task) => Promise<void> }) {
  const [comment, edit] = useState(""),
    [error, warn] = useState("");
  const [owner, assign] = useState(task.owner ?? "");
  async function update(change: Partial<Task>) {
    try {
      await save({ ...task, ...change });
      warn("");
      return true;
    } catch {
      warn("The board changed. Your draft is still here.");
      return false;
    }
  }
  const files = readFiles(scope);
  const base = "task/" + task.id;
  if (page.startsWith(base + "/files"))
    return (
      <>
        {error && <p role="alert">{error}</p>}
        <Button onClick={() => go(base)}>Back to task</Button>
        <Files
          scope={scope}
          page={page.split("/").slice(3).join("/")}
          go={(p) => go(base + "/files/" + p)}
          onPick={async (f) => {
            if (await update({ attachments: [...new Set([...(task.attachments ?? []), f.id])] }))
              go(base);
          }}
        />
      </>
    );
  return (
    <Panel title={task.name}>
      {error && <p role="alert">{error}</p>}
      <Actions>
        <label>
          Owner
          <input className={field} value={owner} onChange={(e) => assign(e.currentTarget.value)} />
        </label>
        <Button onClick={() => void update({ owner: owner.trim() })}>Assign</Button>
      </Actions>
      <Button variant="outline" onClick={() => go(base + "/files/library")}>
        Attach file
      </Button>
      {task.attachments?.map((id) => (
        <Actions key={id}>
          {files.find((f) => f.id === id)?.name ?? "File unavailable"}
          <Button
            variant="ghost"
            onClick={() => void update({ attachments: task.attachments?.filter((v) => v !== id) })}
          >
            Detach
          </Button>
        </Actions>
      ))}
      {task.comments?.map((text, i) => (
        <p key={i} className="break-words">
          {text}
        </p>
      ))}
      <label>
        Comment
        <textarea className={field} value={comment} onChange={(e) => edit(e.currentTarget.value)} />
      </label>
      <Button
        disabled={!comment.trim()}
        onClick={async () => {
          if (await update({ comments: [...(task.comments ?? []), comment.trim()] })) edit("");
        }}
      >
        Post comment
      </Button>
    </Panel>
  );
}
export function Projects({ scope = "studio", page, go }: Route) {
  const key = scope + ".tasks";
  const [tasks, set] = useState<Task[]>(() => {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
    const today = new Date();
    const date = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");
    return ["Prepare design review", "Test keyboard navigation", "Publish changelog"].map(
      (name, i) => ({ id: String(i + 1), name, date, status: ["todo", "doing", "done"][i] }),
    );
  });
  async function save(next: Task[]) {
    function commit() {
      requireEditor(scope);
      const previous = localStorage.getItem(key);
      if (previous && previous !== JSON.stringify(tasks))
        throw Error("Tasks changed. Refresh the board.");
      localStorage.setItem(key, JSON.stringify(next));
      set(next);
    }
    if (navigator.locks) await navigator.locks.request(key, commit);
    else commit();
  }
  const [view, id] = page.split("/");
  const active = tasks.find((t) => t.id === id);
  const events = tasks
    .filter((r) => r.date)
    .map((r) => ({ id: r.id, title: r.name, start: r.date, end: r.date }));
  return (
    <>
      <Nav
        page={page || "board"}
        go={go}
        pages={{ board: "Board", task: "Task details", timeline: "Timeline" }}
      />
      {view === "task" ? (
        active ? (
          <TaskPanel
            scope={scope}
            task={active}
            key={active.id}
            save={(next) => save(tasks.map((t) => (t.id === next.id ? next : t)))}
            go={go}
            page={page}
          />
        ) : (
          <Panel title="Task details">
            {tasks.map((t) => (
              <Button variant="outline" key={t.id} onClick={() => go("task/" + t.id)}>
                {t.name}
              </Button>
            ))}
          </Panel>
        )
      ) : page === "timeline" ? (
        <Panel title="Timeline">
          {events.length ? (
            <Gantt
              label="Timeline"
              events={events}
              onSave={(e) => save(tasks.map((t) => (t.id === e.id ? { ...t, date: e.start } : t)))}
            />
          ) : (
            <p>Set a due date on the board to schedule work.</p>
          )}
        </Panel>
      ) : (
        <Board initial={tasks} storageKey={key} save={save} />
      )}
    </>
  );
}
