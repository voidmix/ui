import "./styles.css";
import { useEffect, useState, Suspense, useRef } from "react";
import { createRoot } from "react-dom/client";
import { VoidmixProvider } from "@voidmix/ui/ui/voidmix-provider";
import { ApplicationShell } from "@voidmix/ui/application-shell";
import { Button } from "@voidmix/ui/components/button";
import { actorRole } from "./features/service";
import { routes, title, scope } from "./routes";
function App() {
  const [tenant, switchTeam] = useState(
    () => localStorage.getItem(scope + ".team-name") ?? "Studio",
  );
  const team = scope + "." + tenant;
  const [displayName, rename] = useState<string>();
  const label =
    displayName ??
    JSON.parse(localStorage.getItem(team + ".account") ?? "null")?.workspace ??
    localStorage.getItem(team + ".demo-auth.org") ??
    tenant;
  const dirty = useRef(false);
  const destination = team + ".return-to";
  const [compact, collapse] = useState(() => localStorage.getItem(scope + ".collapsed") === "true");
  const [alerts, show] = useState(false);
  const [role, setRole] = useState(() => actorRole(team));
  useEffect(() => {
    const sync = () => {
      setRole(actorRole(team));
      rename(undefined);
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("voidmix-actor", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("voidmix-actor", sync);
    };
  }, [team]);
  function leave() {
    if (dirty.current && !confirm("Discard unsaved changes?")) return false;
    dirty.current = false;
    return true;
  }
  const [hash, set] = useState(location.hash);
  const [dark, theme] = useState(() => localStorage.getItem(scope + ".theme") === "dark");
  useEffect(() => {
    const handle = () => {
      if (!leave()) {
        history.replaceState(null, "", location.pathname + location.search + hash);
        return;
      }
      set(location.hash);
    };
    const guard = (event: BeforeUnloadEvent) => {
      if (!dirty.current) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", guard);
    window.addEventListener("hashchange", handle);
    return () => {
      window.removeEventListener("beforeunload", guard);
      window.removeEventListener("hashchange", handle);
    };
  }, [hash]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem(scope + ".theme", dark ? "dark" : "light");
  }, [dark]);
  const [id, ...path] = hash.slice(1).split("/");
  const route = routes.find((r) => r.id === id) ?? routes[0];
  function open(next: string) {
    if (!leave()) return;
    if (next === "auth" && route.id !== "auth")
      sessionStorage.setItem(destination, hash.slice(1) || route.id);
    show(false);
    location.hash = next;
  }
  return (
    <VoidmixProvider locale="en-US">
      <ApplicationShell
        className={compact ? "md:grid-cols-1 md:[&>aside]:hidden" : undefined}
        brand={
          routes.some((r) => r.id === "members") ? (
            <button
              type="button"
              aria-label="Switch workspace"
              onClick={() => {
                if (!leave()) return;
                rename(undefined);
                sessionStorage.removeItem(destination);
                const name = tenant === "Studio" ? "Research" : "Studio";
                localStorage.setItem(scope + ".team-name", name);
                switchTeam(name);
                open("members");
              }}
            >
              {title} · {label} ⇄
            </button>
          ) : (
            title
          )
        }
        items={routes}
        value={route.id}
        onNavigate={open}
        actions={
          <>
            <Button
              className="hidden md:inline-flex"
              variant="ghost"
              aria-expanded={!compact}
              onClick={() => {
                localStorage.setItem(scope + ".collapsed", String(!compact));
                collapse(!compact);
              }}
            >
              {compact ? "Show navigation" : "Hide navigation"}
            </Button>
            <Button variant="ghost" aria-expanded={alerts} onClick={() => show(!alerts)}>
              Notifications
            </Button>
            <Button variant="ghost" onClick={() => theme(!dark)}>
              {dark ? "Light mode" : "Dark mode"}
            </Button>
          </>
        }
      >
        <div
          className={
            "mx-auto grid w-full min-w-0 max-w-6xl gap-4 px-4 py-6 sm:px-8" +
            (alerts ? " xl:grid-cols-[minmax(0,1fr)_15rem]" : "")
          }
        >
          {alerts && (
            <aside
              aria-label="Notifications"
              className="self-start rounded-lg border p-3 xl:sticky xl:top-4 xl:col-start-2 xl:row-start-1"
            >
              {label} · {role} access. Demo data stays on this device.
            </aside>
          )}
          <div className="grid min-w-0 content-start gap-4 xl:col-start-1 xl:row-start-1">
            {role !== "Owner" && (
              <p role="status">
                Preview access · {role}{" "}
                <Button
                  onClick={() => {
                    sessionStorage.removeItem(team + ".actor");
                    window.dispatchEvent(new Event("voidmix-actor"));
                  }}
                >
                  Exit role preview
                </Button>
              </p>
            )}
            <Suspense fallback={<p role="status">Loading…</p>}>
              <route.Component
                key={tenant + route.id}
                scope={scope + "." + tenant}
                page={path.join("/")}
                go={(page) => open(route.id + "/" + page)}
                onIdentity={rename}
                onDirty={(value) => {
                  dirty.current = value;
                }}
                navigate={open}
                onReady={() => {
                  const dest =
                    sessionStorage.getItem(destination) ||
                    routes.find((r) => r.id !== "auth")?.id ||
                    route.id;
                  sessionStorage.removeItem(destination);
                  open(dest);
                }}
              />
            </Suspense>
          </div>
        </div>
      </ApplicationShell>
    </VoidmixProvider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
