import { useEffect, useState, useMemo, useRef, type ReactNode } from "react";
import { Button } from "@voidmix/ui/components/button";
import { localService, type Service, type Snapshot, type Request } from "./service";

export type Route = {
  page: string;
  go: (page: string) => void;
  scope?: string;
  onDirty?: (dirty: boolean) => void;
  onIdentity?: (workspace: string) => void;
  navigate?: (path: string) => void;
};
export const field =
  "min-w-0 w-full rounded-lg bg-background px-3 py-2 text-sm border border-input focus-visible:outline-ring";
export function Panel({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section className="grid min-w-0 gap-4 rounded-xl border border-border bg-background p-4 sm:p-6">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}
export function Actions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}
export function Nav({ pages, page, go }: Route & { pages: Record<string, string> }) {
  return (
    <nav aria-label="Sections" className="flex flex-wrap gap-1">
      {Object.entries(pages).map(([key, title]) => (
        <Button
          key={key}
          variant={page.split("/")[0] === key ? "outline" : "ghost"}
          aria-current={page === key ? "page" : undefined}
          onClick={() => go(key)}
        >
          {title}
        </Button>
      ))}
    </nav>
  );
}
export function useRecord<T, C>(
  key: string,
  seed: T,
  reduce: (state: T, command: C) => T,
  adapter?: Service<T, C>,
) {
  const service = useMemo(
    () => adapter ?? localService(key, seed, reduce),
    [adapter, key, seed, reduce],
  );
  const [record, setRecord] = useState<{ service: Service<T, C>; snapshot: Snapshot<T> }>();
  const snapshot = record?.service === service ? record.snapshot : undefined;
  const [error, fail] = useState("");
  const [busy, pending] = useState(false);
  const active = useRef(false);
  const retry = useRef<Request<C> | undefined>(undefined);
  const generation = useRef(0);
  function accept(next: Snapshot<T>) {
    setRecord((old) =>
      old?.service !== service || next.revision >= old.snapshot.revision
        ? { service, snapshot: next }
        : old,
    );
  }
  useEffect(() => {
    const id = ++generation.current;
    setRecord(undefined);
    fail("");
    active.current = false;
    pending(false);
    retry.current = undefined;
    const refresh = () => {
      void service.read().then(
        (next) => {
          if (generation.current === id) accept(next);
        },
        (e) => {
          if (generation.current === id) fail(String(e));
        },
      );
    };
    refresh();
    const unsubscribe = service.subscribe?.(refresh);
    return () => {
      generation.current++;
      unsubscribe?.();
    };
  }, [service]);
  async function submit(command: C) {
    if (active.current || !snapshot) return false;
    const id = generation.current;
    const last = retry.current;
    const request =
      last &&
      last.revision === snapshot.revision &&
      JSON.stringify(last.command) === JSON.stringify(command)
        ? last
        : { id: crypto.randomUUID(), revision: snapshot.revision, command };
    retry.current = request;
    active.current = true;
    pending(true);
    fail("");
    try {
      const next = await service.submit(request);
      if (id !== generation.current) return false;
      accept(next);
      retry.current = undefined;
      return true;
    } catch (e) {
      if (id !== generation.current) return false;
      fail(e instanceof Error ? e.message : String(e));
      try {
        const next = await service.read();
        if (id === generation.current) {
          accept(next);
          if (next.receipts.includes(request.id)) {
            fail("");
            retry.current = undefined;
            return true;
          }
        }
      } catch {
        /* Keep the request id for retry. */
      }
      return false;
    } finally {
      if (id === generation.current) {
        active.current = false;
        pending(false);
      }
    }
  }
  const status = error ? (
    <div role="alert" className="space-y-2">
      <p>{error}</p>
      <Button
        variant="outline"
        onClick={async () => {
          const id = generation.current;
          try {
            const next = await service.read();
            if (generation.current === id) {
              accept(next);
              fail("");
            }
          } catch (e) {
            if (generation.current === id) fail(String(e));
          }
        }}
      >
        Refresh
      </Button>
    </div>
  ) : !snapshot || busy ? (
    <p role="status">{busy ? "Saving…" : "Loading…"}</p>
  ) : null;
  return { value: snapshot?.value, status, busy, submit };
}
