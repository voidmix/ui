import Archive02Icon from "@hugeicons/core-free-icons/Archive02Icon";
import Bookmark02Icon from "@hugeicons/core-free-icons/Bookmark02Icon";
import Copy01Icon from "@hugeicons/core-free-icons/Copy01Icon";
import FilterHorizontalIcon from "@hugeicons/core-free-icons/FilterHorizontalIcon";
import Search01Icon from "@hugeicons/core-free-icons/Search01Icon";
import Settings02Icon from "@hugeicons/core-free-icons/Settings02Icon";
import { useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { IconButton } from "@voidmix/ui/components/icon-button";
import { Switch } from "@voidmix/ui/components/switch";
import { TextField } from "@voidmix/ui/components/text-field";

const runs = [
  {
    title: "Weekly support summary",
    text: "Reviewed 14 tickets and flagged three export timeouts.",
  },
  { title: "Release notes", text: "Drafted notes for the checkout update." },
];

export default function Example() {
  const [panel, setPanel] = useState<"search" | "settings" | null>(null);
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState([runs[0]]);
  const [filtered, setFiltered] = useState(false);
  const [archived, setArchived] = useState<typeof runs>([]);
  const [details, setDetails] = useState(true);
  const [notice, setNotice] = useState("");
  const visible = runs.filter(
    (run) =>
      !archived.includes(run) &&
      (!filtered || saved.includes(run)) &&
      (panel !== "search" || run.title.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const [selected, setSelected] = useState(runs[0]);
  const current = visible.includes(selected) ? selected : visible[0];
  const pinned = saved.includes(current);
  function toggle(next: "search" | "settings") {
    setPanel(panel === next ? null : next);
    setQuery("");
    setNotice("");
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(current.text);
      setNotice("Summary copied.");
    } catch {
      setDetails(true);
      setNotice("Copy unavailable. Select the summary to copy it manually.");
    }
  }
  return (
    <div className="mx-auto grid w-full max-w-[396px] gap-3 text-[13px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">
          {filtered ? "Saved" : "Runs"}{" "}
          <span className="text-muted-foreground">{visible.length}</span>
        </span>
        <div
          role="group"
          aria-label={current ? "Actions for " + current.title : "Run actions"}
          className="flex items-center gap-1"
        >
          <IconButton
            icon={Search01Icon}
            label="Search"
            aria-expanded={panel === "search"}
            onClick={() => toggle("search")}
          />
          <IconButton
            icon={FilterHorizontalIcon}
            label="Filter saved runs"
            pressed={filtered}
            onClick={() => {
              setFiltered(!filtered);
              setNotice("");
            }}
          />
          <IconButton
            icon={Bookmark02Icon}
            label="Bookmark"
            variant="secondary"
            disabled={!current}
            pressed={pinned}
            onClick={() => {
              setSaved(pinned ? saved.filter((run) => run !== current) : [...saved, current]);
              setNotice(pinned ? "Bookmark removed." : "Run saved.");
            }}
          />
          <IconButton
            icon={Copy01Icon}
            label="Copy"
            variant="secondary"
            disabled={!current}
            onClick={copy}
          />
          <IconButton
            icon={Archive02Icon}
            label="Archive"
            variant="primary"
            disabled={!current}
            onClick={() => {
              setArchived([...archived, current]);
              setNotice(current.title + " archived.");
            }}
          />
          <IconButton
            icon={Settings02Icon}
            label="Settings"
            aria-expanded={panel === "settings"}
            onClick={() => toggle("settings")}
          />
        </div>
      </div>
      {panel === "search" && (
        <TextField
          label="Search runs"
          value={query}
          onChange={(e) => {
            setQuery(e.currentTarget.value);
            setNotice("");
          }}
          clearable
        />
      )}
      {panel === "settings" && (
        <Switch
          size="sm"
          label="Show summary"
          checked={details}
          onChange={(e) => setDetails(e.target.checked)}
        />
      )}
      <div className="min-h-20 border-t border-border pt-3">
        {current ? (
          <div className="grid gap-1">
            {visible.map((run) => (
              <div
                key={run.title}
                className={
                  run === current ? "rounded-md bg-muted/60" : "rounded-md hover:bg-muted/40"
                }
              >
                <button
                  type="button"
                  className="block w-full cursor-pointer rounded-md px-2.5 py-2 text-start font-medium focus-visible:outline-2 focus-visible:outline-ring"
                  aria-pressed={run === current}
                  onClick={() => {
                    setSelected(run);
                    setNotice("");
                  }}
                >
                  {run.title}
                </button>
                {run === current && details && (
                  <p className="px-2.5 pb-2 text-pretty text-muted-foreground">{run.text}</p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground">
            {query ? "No matching runs." : filtered ? "No saved runs." : "All runs archived."}
          </p>
        )}
      </div>
      <div className="flex min-h-7 items-center justify-between gap-2 text-xs text-muted-foreground">
        <span role="status">{notice}</span>
        {archived.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSelected(archived[archived.length - 1]);
              setArchived(archived.slice(0, -1));
              setNotice("Run restored.");
            }}
          >
            Undo archive
          </Button>
        )}
      </div>
    </div>
  );
}
