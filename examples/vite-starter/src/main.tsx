import { ThemeProvider, useTheme } from "@voidmix/themes";
import { StrictMode, useId, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { OverlayContainer } from "@voidmix/ui";
import { Button } from "@voidmix/ui/components/button";
import { Dialog } from "@voidmix/ui/components/dialog";
import { TextField } from "@voidmix/ui/components/text-field";
import { Select } from "@voidmix/ui/components/select";
import "./styles.css";
import "@voidmix/ui/palettes.css";

const palettes = [
  { label: "Default", value: "default" },
  { label: "Lagoon", value: "lagoon" },
  { label: "Iris", value: "iris" },
];

function loadPreference(key: string) {
  try {
    return localStorage.getItem("voidmix.settings." + key);
  } catch {
    return null;
  }
}

async function savePreference(key: string, value: string) {
  localStorage.setItem("voidmix.settings." + key, value);
}

function WorkspaceSettings() {
  const scope = useRef<HTMLElement>(null);
  const formId = useId();
  const { theme, setTheme, resolvedTheme } = useTheme<"light" | "dark" | "system">();
  const [name, setName] = useState(() => loadPreference("name") || "Studio workspace");
  const [palette, setPalette] = useState(() => {
    const stored = loadPreference("palette");
    return palettes.find((option) => option.value === stored)?.value ?? "default";
  });
  const [paletteError, setPaletteError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [updatingPalette, setUpdatingPalette] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(name);
  const [renaming, setRenaming] = useState(false);

  const validation = draft.trim() ? "" : "Enter a workspace name.";

  async function rename() {
    if (validation || saving) return;
    const next = draft.trim();
    setSaving(true);
    setSaveError("");
    try {
      await savePreference("name", next);
      setName(next);
      setRenaming(false);
    } catch {
      setSaveError("Could not save the name. Check browser storage and try again.");
      field.current?.focus();
    } finally {
      setSaving(false);
    }
  }

  async function choosePalette(next: string) {
    setUpdatingPalette(true);
    setPaletteError("");
    try {
      await savePreference("palette", next);
      setPalette(next);
    } catch {
      setPaletteError("Could not save the palette. Check browser storage and try again.");
    } finally {
      setUpdatingPalette(false);
    }
  }

  return (
    <main
      ref={scope}
      data-theme={resolvedTheme}
      data-palette={palette}
      className="min-h-dvh bg-background font-sans text-foreground"
    >
      <OverlayContainer value={scope}>
        <div className="mx-auto max-w-2xl px-5 py-12 sm:px-8 sm:py-16">
          <header className="mb-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Workspace settings
            </h1>
            <a
              href="https://ui.voidmix.com/docs/react"
              className="rounded-sm text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              Setup guide
            </a>
          </header>

          <section
            aria-label="Workspace preferences"
            className="divide-y divide-border rounded-panel border border-border bg-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4 sm:p-5">
              <div className="min-w-0">
                <h2 className="text-sm font-medium">Workspace name</h2>
                <p role="status" className="mt-1 text-sm wrap-anywhere text-muted-foreground">
                  {name}
                </p>
              </div>
              <Dialog
                title="Rename workspace"
                trigger={<Button variant="secondary">Edit name</Button>}
                open={renaming}
                initialFocus={field}
                closeButton={!saving}
                onOpenChange={(open) => {
                  if (saving) return;
                  if (open) {
                    setDraft(name);
                    setSaveError("");
                  }
                  setRenaming(open);
                }}
                footer={
                  <>
                    <Button variant="ghost" disabled={saving} onClick={() => setRenaming(false)}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      form={formId}
                      loading={saving}
                      disabled={!!validation || saving}
                    >
                      Save
                    </Button>
                  </>
                }
              >
                <form
                  id={formId}
                  onSubmit={(event) => {
                    event.preventDefault();
                    void rename();
                  }}
                >
                  <TextField
                    label="Workspace name"
                    ref={field}
                    readOnly={saving}
                    hint="Up to 64 characters. Saved in this browser."
                    error={validation || saveError || undefined}
                    value={draft}
                    onChange={(event) => {
                      setDraft(event.currentTarget.value);
                      setSaveError("");
                    }}
                    maxLength={64}
                    required
                  />
                </form>
              </Dialog>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4 sm:p-5">
              <h2 id="appearance" className="text-sm font-medium">
                Appearance
              </h2>
              <div role="group" aria-labelledby="appearance" className="flex flex-wrap gap-1.5">
                {(["system", "light", "dark"] as const).map((option) => (
                  <Button
                    key={option}
                    variant={theme === option ? "primary" : "secondary"}
                    aria-pressed={theme === option}
                    onClick={() => setTheme(option)}
                  >
                    {option[0]!.toUpperCase() + option.slice(1)}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
              <h2 className="text-sm font-medium">Color palette</h2>
              <Select
                aria-label="Color palette"
                className="w-full max-w-48"
                options={palettes}
                value={palette}
                disabled={updatingPalette}
                onChange={choosePalette}
                error={paletteError || undefined}
              />
            </div>
          </section>
        </div>
      </OverlayContainer>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider attribute="data-theme" defaultTheme="system">
      <WorkspaceSettings />
    </ThemeProvider>
  </StrictMode>,
);
