"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

export type AuthMode = "signin" | "signup" | "magic";

export type AuthProviderId = "google" | "github" | "sso";

export type AuthProviderOption = {
  id: AuthProviderId;
  label: string;
};

export type AuthSubmitPayload = {
  mode: AuthMode;
  email: string;
  password?: string;
  name?: string;
};

export type AuthCardProps = {
  brand?: string;
  logo?: ReactNode;
  variant?: "split" | "card";
  defaultMode?: AuthMode;
  providers?: AuthProviderOption[];
  headline?: string;
  highlights?: string[];
  onProviderSelect?: (provider: AuthProviderId) => void;
  onSubmit?: (payload: AuthSubmitPayload) => void;
  className?: string;
};

const defaultProviders: AuthProviderOption[] = [
  { id: "google", label: "Continue with Google" },
  { id: "github", label: "Continue with GitHub" },
];

const defaultHighlights = [
  "Scoped approvals and audit trail on every autonomous action",
  "SAML SSO, SCIM provisioning, and workspace-level RBAC",
  "Zero-retention model routing with deterministic replay",
];

function ProviderGlyph({ id }: { id: AuthProviderId }) {
  if (id === "google") {
    return (
      <svg viewBox="0 0 18 18" width="15" height="15" aria-hidden="true" className="shrink-0">
        <path
          fill="currentColor"
          d="M9 7.36v3.48h4.84c-.21 1.12-.85 2.07-1.8 2.7v2.24h2.91c1.7-1.57 2.68-3.88 2.68-6.62 0-.64-.06-1.26-.17-1.8H9Z"
        />
        <path
          fill="currentColor"
          fillOpacity="0.72"
          d="M9 17.8c2.43 0 4.47-.8 5.96-2.18l-2.91-2.24c-.8.54-1.83.86-3.05.86-2.34 0-4.33-1.58-5.04-3.71H.95v2.31A9 9 0 0 0 9 17.8Z"
        />
        <path
          fill="currentColor"
          fillOpacity="0.52"
          d="M3.96 10.53a5.4 5.4 0 0 1 0-3.46V4.76H.95a9 9 0 0 0 0 8.08l3.01-2.31Z"
        />
        <path
          fill="currentColor"
          fillOpacity="0.86"
          d="M9 3.36c1.32 0 2.51.45 3.44 1.34l2.58-2.58C13.46.67 11.43-.2 9-.2A9 9 0 0 0 .95 4.76l3.01 2.31C4.67 4.94 6.66 3.36 9 3.36Z"
        />
      </svg>
    );
  }
  if (id === "github") {
    return (
      <svg viewBox="0 0 18 18" width="15" height="15" aria-hidden="true" className="shrink-0">
        <path
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
          d="M9 .75a8.25 8.25 0 0 0-2.61 16.08c.41.07.56-.18.56-.4v-1.4c-2.29.5-2.77-1.1-2.77-1.1-.38-.95-.91-1.2-.91-1.2-.75-.51.06-.5.06-.5.83.06 1.26.85 1.26.85.74 1.26 1.93.9 2.4.69.08-.53.29-.9.52-1.1-1.83-.21-3.75-.92-3.75-4.08 0-.9.32-1.64.85-2.22-.08-.21-.37-1.05.08-2.19 0 0 .7-.22 2.27.85a7.9 7.9 0 0 1 4.14 0c1.58-1.07 2.27-.85 2.27-.85.45 1.14.17 1.98.08 2.19.53.58.85 1.32.85 2.22 0 3.17-1.92 3.87-3.76 4.07.3.26.56.76.56 1.54v2.28c0 .22.15.48.57.4A8.25 8.25 0 0 0 9 .75Z"
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 18 18"
      width="15"
      height="15"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="2.25"
        y="3.75"
        width="13.5"
        height="10.5"
        rx="2.25"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M6.75 9h4.5M9 6.75v4.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

const modeMeta: Record<AuthMode, { tab: string; heading: string; sub: string; cta: string }> = {
  signin: {
    tab: "Sign in",
    heading: "Welcome back",
    sub: "Sign in to your agent workspace and review active runs.",
    cta: "Sign in",
  },
  signup: {
    tab: "Sign up",
    heading: "Create your workspace",
    sub: "Start shipping governed agent workflows in under two minutes.",
    cta: "Create account",
  },
  magic: {
    tab: "Magic link",
    heading: "Passwordless sign-in",
    sub: "We'll send a one-time sign-in link to your work email.",
    cta: "Send magic link",
  },
};

export function AuthCard({
  brand = "Voidmix",
  logo,
  variant = "split",
  defaultMode = "signin",
  providers = defaultProviders,
  headline = "Operate autonomous agents with human-grade confidence.",
  highlights = defaultHighlights,
  onProviderSelect,
  onSubmit,
  className,
}: AuthCardProps) {
  const emailId = useId();
  const passwordId = useId();
  const nameId = useId();

  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeProvider, setActiveProvider] = useState<AuthProviderId | null>(null);
  const [submitted, setSubmitted] = useState<AuthSubmitPayload | null>(null);

  const meta = modeMeta[mode];

  function handleModeChange(next: AuthMode) {
    setMode(next);
    setError(null);
    setSubmitted(null);
  }

  function handleProvider(id: AuthProviderId) {
    setError(null);
    setActiveProvider(id);
    onProviderSelect?.(id);
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Enter a valid work email address.");
      return;
    }
    if (mode !== "magic" && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (mode === "signup" && name.trim().length < 2) {
      setError("Enter your full name to continue.");
      return;
    }
    setError(null);
    const payload: AuthSubmitPayload = {
      mode,
      email: trimmedEmail,
      ...(mode !== "magic" ? { password } : {}),
      ...(mode === "signup" ? { name: name.trim() } : {}),
    };
    setSubmitted(payload);
    onSubmit?.(payload);
  }

  const inputClass = cn(
    "h-9 w-full rounded-control border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/70 transition-colors hover:border-foreground/25 focus-visible:border-ring",
    focus,
  );

  return (
    <section
      data-slot="auth-card"
      data-variant={variant}
      className={cn(
        "@container/auth w-full overflow-hidden rounded-panel border border-border bg-card text-foreground shadow-card",
        variant === "card" ? "mx-auto max-w-[440px]" : "mx-auto max-w-[880px]",
        className,
      )}
    >
      <div
        className={cn(
          "grid grid-cols-1",
          variant === "split" && "@min-[580px]/auth:grid-cols-[0.95fr_1.05fr]",
        )}
      >
        {variant === "split" && (
          <div className="hidden flex-col justify-between border-r border-border bg-muted/35 p-6 @min-[580px]/auth:flex">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight text-foreground">
                {logo ?? (
                  <span
                    aria-hidden="true"
                    className="grid size-6 grid-cols-2 gap-0.5 rounded-md bg-foreground p-1.5 text-background"
                  >
                    <span className="rounded-[1px] bg-current" />
                    <span className="rounded-[1px] bg-current opacity-40" />
                    <span className="rounded-[1px] bg-current opacity-40" />
                    <span className="rounded-[1px] bg-current" />
                  </span>
                )}
                <span>{brand}</span>
              </div>

              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                  Enterprise ready
                </span>
                <h2 className="text-xl font-semibold tracking-tight text-balance text-foreground">
                  {headline}
                </h2>
              </div>

              <ul className="space-y-3 pt-1">
                {highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-xs leading-5 text-muted-foreground"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1 inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-card text-foreground ring-1 ring-border"
                    >
                      <svg viewBox="0 0 12 12" width="10" height="10" fill="none">
                        <path
                          d="M2.5 6.2 4.8 8.5 9.5 3.5"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 rounded-lg border border-border bg-card p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="font-medium text-foreground">Live workspace status</span>
                <span className="font-mono text-success">99.98%</span>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                “Moving our release approvals and incident triage to {brand} cut review latency by
                64% in the first week.”
              </p>
              <div className="mt-2.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-muted font-mono text-[10px] font-semibold text-foreground">
                  MK
                </span>
                <span className="font-medium text-foreground">Maya Kowalski</span>
                <span>· Staff Infra Engineer</span>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col justify-center p-6 @min-[480px]/auth:p-7">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-foreground @min-[580px]/auth:hidden">
              {logo ?? (
                <span
                  aria-hidden="true"
                  className="grid size-5 grid-cols-2 gap-0.5 rounded bg-foreground p-1 text-background"
                >
                  <span className="rounded-[1px] bg-current" />
                  <span className="rounded-[1px] bg-current opacity-40" />
                  <span className="rounded-[1px] bg-current opacity-40" />
                  <span className="rounded-[1px] bg-current" />
                </span>
              )}
              <span>{brand}</span>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mt-3 grid grid-cols-3 gap-0.5 rounded-panel bg-muted p-0.5 @min-[580px]/auth:mt-0"
          >
            {(["signin", "signup", "magic"] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={mode === option}
                data-active={mode === option || undefined}
                onClick={() => handleModeChange(option)}
                className={cn(
                  "h-7 cursor-pointer whitespace-nowrap rounded-control px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground data-[active]:bg-card data-[active]:text-foreground data-[active]:shadow-xs",
                  focus,
                )}
              >
                {modeMeta[option].tab}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-1">
            <h3 className="text-lg font-semibold tracking-tight text-foreground">{meta.heading}</h3>
            <p className="text-xs leading-5 text-muted-foreground">{meta.sub}</p>
          </div>

          {submitted ? (
            <div
              role="status"
              className="mt-5 space-y-3 rounded-lg border border-border bg-muted/35 p-4 text-xs"
            >
              <div className="inline-flex items-center gap-1.5 font-medium text-success">
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                {submitted.mode === "magic"
                  ? "Magic link dispatched"
                  : submitted.mode === "signup"
                    ? "Workspace created"
                    : "Signed in"}
              </div>
              <p className="leading-5 text-muted-foreground">
                {submitted.mode === "magic"
                  ? `Check ${submitted.email} for your one-time sign-in link (valid for 15 minutes).`
                  : `Authenticated as ${submitted.email}. Redirecting to your workspace…`}
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(null)}
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center rounded-control border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted",
                  focus,
                )}
              >
                Use a different account
              </button>
            </div>
          ) : (
            <>
              {providers.length > 0 && (
                <div className="mt-5 grid grid-cols-1 gap-2 @min-[420px]/auth:grid-cols-2">
                  {providers.map((provider) => {
                    const busy = activeProvider === provider.id;
                    return (
                      <button
                        key={provider.id}
                        type="button"
                        onClick={() => handleProvider(provider.id)}
                        className={cn(
                          "inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-control border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted",
                          busy && "border-ring bg-muted/60",
                          focus,
                        )}
                      >
                        <ProviderGlyph id={provider.id} />
                        <span className="truncate">
                          {busy ? "Connecting…" : provider.label.replace(/^Continue with /, "")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="my-4 flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                <span>or continue with email</span>
                <span className="h-px flex-1 bg-border" />
              </div>

              <form onSubmit={handleFormSubmit} noValidate className="space-y-3">
                {mode === "signup" && (
                  <div className="space-y-1.5">
                    <label htmlFor={nameId} className="block text-xs font-medium text-foreground">
                      Full name
                    </label>
                    <input
                      id={nameId}
                      type="text"
                      autoComplete="name"
                      placeholder="Alex Morgan"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor={emailId} className="block text-xs font-medium text-foreground">
                    Work email
                  </label>
                  <input
                    id={emailId}
                    type="email"
                    autoComplete="email"
                    placeholder="alex@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>

                {mode !== "magic" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor={passwordId} className="text-xs font-medium text-foreground">
                        Password
                      </label>
                      {mode === "signin" && (
                        <button
                          type="button"
                          onClick={() => handleModeChange("magic")}
                          className={cn(
                            "cursor-pointer rounded text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground",
                            focus,
                          )}
                        >
                          Use magic link
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id={passwordId}
                        type={showPassword ? "text" : "password"}
                        autoComplete={mode === "signup" ? "new-password" : "current-password"}
                        placeholder="At least 8 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={cn(inputClass, "pr-14")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className={cn(
                          "absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground",
                          focus,
                        )}
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <p role="alert" className="text-xs font-medium text-destructive">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className={cn(
                    "mt-1 inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-control bg-primary px-4 text-xs font-medium text-primary-foreground shadow-xs transition-opacity hover:opacity-92",
                    focus,
                  )}
                >
                  {meta.cta}
                </button>
              </form>

              <p className="mt-4 text-center text-[11px] leading-4 text-muted-foreground">
                By continuing, you agree to the{" "}
                <span className="font-medium text-foreground">Terms of Service</span> and{" "}
                <span className="font-medium text-foreground">Privacy Policy</span>.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
