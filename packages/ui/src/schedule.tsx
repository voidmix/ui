"use client";
import { useState } from "react";
import { Calendar } from "./calendar";
import { useVoidmix } from "./ui/voidmix-provider";
export type CalendarEvent = { id: string; title: string; start: string; end: string };
function day(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
const stamp = (date: string) => Date.parse(date + "T00:00:00Z") / 86400000;
export function EventCalendar({
  events,
  onSelect,
  initialDate = new Date(),
}: {
  events: CalendarEvent[];
  onSelect: (event: CalendarEvent) => void;
  initialDate?: Date;
}) {
  const [date, set] = useState(initialDate);
  const matches = (d: Date) => events.filter((e) => e.start <= day(d) && day(d) <= e.end);
  return (
    <div className="grid gap-3">
      <Calendar
        value={date}
        onChange={set}
        renderDay={(d) =>
          matches(d).length ? (
            <span
              aria-hidden="true"
              className="absolute bottom-0 start-1/2 size-1 rounded-full bg-current"
            />
          ) : null
        }
      />
      <ul aria-live="polite">
        {matches(date).map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => onSelect(e)}>
              {e.title}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
export function Gantt({
  events,
  onSave,
  label,
}: {
  label: string;
  events: CalendarEvent[];
  onSave: (event: CalendarEvent) => Promise<void>;
}) {
  const [pending, set] = useState<CalendarEvent>(),
    [error, warn] = useState("");
  const zh = useVoidmix().locale.startsWith("zh");
  const rows = events.map((e) => (pending?.id === e.id ? pending : e));
  const first = Math.min(...rows.map((e) => stamp(e.start))),
    days = Math.max(...rows.map((e) => stamp(e.end))) - first + 1;
  async function move(e: CalendarEvent, start: string) {
    if (pending || !start || !Number.isFinite(stamp(start))) return;
    const end = new Date((stamp(start) + stamp(e.end) - stamp(e.start)) * 86400000)
      .toISOString()
      .slice(0, 10);
    const next = { ...e, start, end };
    set(next);
    warn("");
    try {
      await onSave(next);
    } catch {
      warn(zh ? "保存失败，已还原" : "Save failed. Schedule restored.");
    } finally {
      set(undefined);
    }
  }
  return (
    <section aria-label={label} className="grid gap-3">
      {rows.map((e) => (
        <div className="grid gap-1" key={e.id}>
          <label className="flex flex-wrap justify-between gap-2">
            {e.title}
            <input
              disabled={!!pending}
              type="date"
              value={e.start}
              onChange={(ev) => void move(e, ev.currentTarget.value)}
            />
          </label>
          <div className="rounded-control bg-muted">
            <div
              className="h-3 rounded-control bg-accent"
              style={{
                marginInlineStart: (100 * (stamp(e.start) - first)) / days + "%",
                width: (100 * (stamp(e.end) - stamp(e.start) + 1)) / days + "%",
              }}
            />
          </div>
          <small>
            {e.start} – {e.end}
          </small>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
