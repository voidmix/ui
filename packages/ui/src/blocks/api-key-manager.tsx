"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { copyText } from "../internal/copy-text";
import { cn } from "../lib/utils";
import { focus } from "../ui/control-styles";

import { useTransaction } from "../internal/use-transaction";
import { useMessages } from "../internal/locale";
import { defaultKeys, defaultScopes, demoKey } from "../internal/demo-keys";

export type ApiKeyRecord = {
  id: string;
  name: string;
  prefix: string;
  secret: string;
  scopes: string[];
  lastUsed: string;
  status: "active" | "revoked";
};

export type ApiKeyManagerProps = {
  title?: string;
  description?: string;
  keys?: ApiKeyRecord[];
  createKey?: (input: { name: string; scopes: string[] }) => Promise<ApiKeyRecord>;
  initialKeys?: ApiKeyRecord[];
  availableScopes?: string[];
  onCreate?: (record: ApiKeyRecord) => void;
  onRevoke?: (id: string) => void;
  className?: string;
};

export function ApiKeyManager({
  title = "API keys",
  description = "Issue scoped tokens for CI runners, agent workers, and webhook integrations.",
  keys: controlled,
  createKey,
  initialKeys = createKey ? [] : defaultKeys,
  availableScopes = defaultScopes,
  onCreate,
  onRevoke,
  className,
}: ApiKeyManagerProps) {
  const nameId = useId();
  const labels = useMessages();
  const operation = useTransaction(undefined);
  const [local, setKeys] = useState<ApiKeyRecord[]>(initialKeys);
  const keys = controlled ?? local;
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [selectedScopes, setSelectedScopes] = useState(() =>
    ["runs:read", "runs:write"].filter((scope) => availableScopes.includes(scope)),
  );
  const scopes = selectedScopes.filter((scope) => availableScopes.includes(scope));
  const copyTimer = useRef<number | undefined>(undefined);
  const copyAttempt = useRef(0);
  useEffect(
    () => () => {
      copyAttempt.current++;
      window.clearTimeout(copyTimer.current);
    },
    [],
  );
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);

  function toggleScope(scope: string) {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((item) => item !== scope) : [...prev, scope],
    );
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = newName.trim();
    if (!label || scopes.length === 0) return;
    void operation.run(
      async () => {
        const record = createKey
          ? await createKey({ name: label, scopes })
          : demoKey(label, scopes);
        await onCreate?.(record);
        return record;
      },
      (created) => {
        if (!controlled) setKeys((prev) => [created, ...prev]);
        setRevealedId(created.id);
        setNewName("");
        setCreating(false);
      },
    );
  }

  function handleCopy(record: ApiKeyRecord) {
    const id = ++copyAttempt.current;
    void copyText(record.secret).then((ok) => {
      if (!ok || id !== copyAttempt.current) return;
      setCopiedId(record.id);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(
        () => setCopiedId((cur) => (cur === record.id ? null : cur)),
        1500,
      );
    });
  }

  function handleRevoke(id: string) {
    void operation.run(
      () => onRevoke?.(id),
      () => {
        if (!controlled)
          setKeys((prev) => prev.map((k) => (k.id === id ? { ...k, status: "revoked" } : k)));
        setConfirmRevokeId(null);
      },
    );
  }

  return (
    <section
      aria-busy={operation.pending}
      data-slot="api-key-manager"
      className={cn(
        "@container/keys mx-auto w-full max-w-[840px] overflow-hidden rounded-panel border border-border bg-card text-foreground shadow-card",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-5 py-4">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <button
          type="button"
          disabled={operation.pending}
          onClick={() => setCreating((v) => !v)}
          className={cn(
            "inline-flex h-8 cursor-pointer items-center rounded-control bg-primary px-3 text-xs font-medium text-primary-foreground shadow-xs transition-opacity hover:opacity-92",
            focus,
          )}
        >
          {creating ? "Cancel" : "Create API key"}
        </button>
      </div>

      {operation.failed && <p role="alert">{labels.failure ?? "Action failed. Try again."}</p>}
      {creating && (
        <form
          onSubmit={handleCreate}
          className="space-y-3 border-b border-border bg-muted/20 px-5 py-4"
        >
          <div className="space-y-1.5">
            <label htmlFor={nameId} className="block text-xs font-medium text-foreground">
              Key label
            </label>
            <input
              disabled={operation.pending}
              id={nameId}
              type="text"
              placeholder="e.g. GitHub Actions Deploy"
              value={newName}
              onChange={(e) => setNewName(e.currentTarget.value)}
              className={cn(
                "h-9 w-full max-w-[360px] rounded-control border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground/70",
                focus,
              )}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-foreground">Scopes</span>
            <div className="flex flex-wrap gap-1.5">
              {availableScopes.map((scope) => {
                const active = selectedScopes.includes(scope);
                return (
                  <button
                    key={scope}
                    type="button"
                    disabled={operation.pending}
                    onClick={() => toggleScope(scope)}
                    aria-pressed={active}
                    data-active={active || undefined}
                    className={cn(
                      "h-7 cursor-pointer rounded-control border border-border bg-card px-2.5 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground data-[active]:border-foreground data-[active]:bg-foreground data-[active]:text-background",
                      focus,
                    )}
                  >
                    {scope}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={operation.pending || !newName.trim() || scopes.length === 0}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center rounded-control bg-primary px-3 text-xs font-medium text-primary-foreground shadow-xs disabled:cursor-not-allowed disabled:opacity-50",
              focus,
            )}
          >
            Generate token
          </button>
        </form>
      )}

      <div className="divide-y divide-border">
        {keys.map((record) => {
          const revealed = revealedId === record.id;
          const confirming = confirmRevokeId === record.id;
          const revoked = record.status === "revoked";
          return (
            <div
              key={record.id}
              data-slot="api-key-row"
              className={cn(
                "flex flex-col gap-3 px-5 py-4 @min-[620px]/keys:flex-row @min-[620px]/keys:items-center @min-[620px]/keys:justify-between",
                revoked && "opacity-65",
              )}
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-foreground">{record.name}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-medium capitalize",
                      revoked ? "bg-muted text-muted-foreground" : "bg-success-soft text-success",
                    )}
                  >
                    {record.status}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Last used {record.lastUsed}
                  </span>
                </div>

                <div className="font-mono text-xs text-muted-foreground">
                  {revealed ? record.secret : `${record.prefix}••••••••••••••••••••`}
                </div>

                <div className="flex flex-wrap gap-1">
                  {record.scopes.map((scope) => (
                    <span
                      key={scope}
                      className="rounded border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                    >
                      {scope}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                {!revoked && (
                  <>
                    <button
                      type="button"
                      disabled={operation.pending}
                      onClick={() => setRevealedId(revealed ? null : record.id)}
                      className={cn(
                        "h-7 cursor-pointer rounded-control border border-border bg-background px-2.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted",
                        focus,
                      )}
                    >
                      {revealed ? "Hide" : "Reveal"}
                    </button>
                    <button
                      type="button"
                      disabled={operation.pending}
                      onClick={() => handleCopy(record)}
                      className={cn(
                        "h-7 cursor-pointer rounded-control border border-border bg-background px-2.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted",
                        focus,
                      )}
                    >
                      {copiedId === record.id ? "Copied" : "Copy"}
                    </button>
                    {confirming ? (
                      <button
                        type="button"
                        disabled={operation.pending}
                        onClick={() => handleRevoke(record.id)}
                        className={cn(
                          "h-7 cursor-pointer rounded-control bg-destructive px-2.5 text-[11px] font-medium text-destructive-foreground",
                          focus,
                        )}
                      >
                        Confirm revoke
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={operation.pending}
                        onClick={() => setConfirmRevokeId(record.id)}
                        className={cn(
                          "h-7 cursor-pointer rounded-control border border-border bg-background px-2.5 text-[11px] font-medium text-destructive transition-colors hover:bg-destructive-soft",
                          focus,
                        )}
                      >
                        Revoke
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
