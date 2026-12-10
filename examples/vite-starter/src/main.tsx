import { ThemeProvider, useTheme } from "@voidmix/themes";
import { StrictMode, useId, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { OverlayContainer } from "@voidmix/ui";
import { Button } from "@voidmix/ui/components/button";
import { Dialog } from "@voidmix/ui/components/dialog";
import { TextField } from "@voidmix/ui/components/text-field";
import "./styles.css";

function WorkspaceSettings() {
  const scope = useRef<HTMLElement>(null);
  const formId = useId();
  const { theme, setTheme } = useTheme<"light" | "dark" | "system">();
  const [name, setName] = useState("Studio workspace");
  const [draft, setDraft] = useState(name);
  const [renaming, setRenaming] = useState(false);

  return (
    <main ref={scope} className="min-h-dvh bg-background font-sans text-foreground">
      <OverlayContainer value={scope}>
        <div className="mx-auto max-w-2xl px-5 py-12 sm:px-8 sm:py-16">
          <header className="mb-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Workspace settings
            </h1>
            <a
              href="https://github.com/voidmix/ui"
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
                onOpenChange={(open) => {
                  if (open) setDraft(name);
                  setRenaming(open);
                }}
                footer={
                  <>
                    <Button variant="ghost" onClick={() => setRenaming(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" form={formId} disabled={!draft.trim()}>
                      Save
                    </Button>
                  </>
                }
              >
                <form
                  id={formId}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const next = draft.trim();
                    if (!next) return;
                    setName(next);
                    setRenaming(false);
                  }}
                >
                  <TextField
                    label="Workspace name"
                    value={draft}
                    onChange={(event) => setDraft(event.currentTarget.value)}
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
              <div role="group" aria-labelledby="appearance" className="flex gap-1.5">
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
