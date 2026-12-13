import { useRef, useState } from "react";
import { Button } from "@voidmix/ui/components/button";
import { Panel, Actions, field, type Route } from "./core";
export function Auth({
  scope = "studio",
  onReady,
  onIdentity,
  verify = async (_, code) => code === "123456",
}: Route & { onReady?: () => void; verify?: (email: string, code: string) => Promise<boolean> }) {
  const form = useRef<HTMLFormElement>(null);
  const key = scope + ".demo-auth";
  const [email, set] = useState(() => sessionStorage.getItem(key) ?? "");
  const [step, next] = useState(() =>
    sessionStorage.getItem(key + ".verified") ? "workspace" : email ? "verify" : "login",
  );
  const [code, enter] = useState(""),
    [org, name] = useState(""),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  const [expires, renew] = useState(() => Number(sessionStorage.getItem(key + ".until")));
  function send() {
    const until = Date.now() + 120000;
    sessionStorage.setItem(key, email);
    sessionStorage.setItem(key + ".until", String(until));
    renew(until);
    enter("");
    warn("");
    next("verify");
  }
  return (
    <Panel title="Sample sign-in">
      <p>Use fictional details only.</p>
      <form
        ref={form}
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          lock(true);
          warn("");
          try {
            if (step === "workspace") {
              if (!org.trim()) throw Error("Choose a workspace name");
              localStorage.setItem(key + ".org", org.trim());
              sessionStorage.removeItem(key);
              sessionStorage.removeItem(key + ".verified");
              onIdentity?.(org.trim());
              next("done");
              onReady?.();
            } else if (step === "verify") {
              if (Date.now() > expires) throw Error("Code expired. Request a new one.");
              if (!(await verify(email, code))) throw Error("Invalid code");
              sessionStorage.setItem(key + ".verified", "1");
              next("workspace");
            } else send();
          } catch (e) {
            warn(String(e));
            form.current?.querySelector("input")?.focus();
          } finally {
            lock(false);
          }
        }}
      >
        {step === "workspace" ? (
          <label>
            Workspace name
            <input
              required
              className={field}
              value={org}
              onChange={(e) => name(e.currentTarget.value)}
            />
          </label>
        ) : step === "verify" ? (
          <>
            <label>
              Demo code for {email} · 123456
              <input
                className={field}
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => enter(e.currentTarget.value)}
              />
            </label>
            <Button type="button" variant="outline" disabled={busy} onClick={send}>
              Resend code
            </Button>
          </>
        ) : step === "done" ? (
          <p role="status">Workspace created</p>
        ) : (
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              required
              className={field}
              value={email}
              onChange={(e) => set(e.currentTarget.value)}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        {step !== "done" && (
          <Button type="submit" disabled={busy}>
            {step === "register"
              ? "Register"
              : step === "forgot"
                ? "Send recovery code"
                : step === "workspace"
                  ? "Create workspace"
                  : step === "verify"
                    ? "Verify"
                    : "Sign in"}
          </Button>
        )}
      </form>
      <Actions>
        {Object.entries({ login: "Sign in", register: "Register", forgot: "Forgot password" })
          .filter(([id]) => id !== step)
          .map(([id, label]) => (
            <Button
              key={id}
              variant="ghost"
              disabled={busy}
              onClick={() => {
                sessionStorage.removeItem(key);
                sessionStorage.removeItem(key + ".verified");
                enter("");
                name("");
                next(id);
                warn("");
              }}
            >
              {label}
            </Button>
          ))}
      </Actions>
    </Panel>
  );
}
