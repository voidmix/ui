// The demo actor is per tab. Production adapters must authorize each write on the server.
export function actorRole(scope: string) {
  const email = sessionStorage.getItem(scope + ".actor");
  if (!email) return "Owner";
  const snapshot = JSON.parse(localStorage.getItem("voidmix.demo." + scope + ".team") ?? "null");
  const people: { email: string; role: string }[] = snapshot?.value.people ?? [];
  return people.find((person) => person.email === email)?.role ?? "Revoked";
}
export function requireEditor(scope: string) {
  if (!["Owner", "Editor"].includes(actorRole(scope)))
    throw Error("Your access changed. Editor permission required.");
}
export type Snapshot<T> = { revision: number; value: T; receipts: string[] };
export type Request<C> = { id: string; revision: number; command: C };
export type Service<T, C> = {
  read: () => Promise<Snapshot<T>>;
  submit: (request: Request<C>) => Promise<Snapshot<T>>;
  subscribe?: (refresh: () => void) => () => void;
};
export function apply<T, C>(
  current: Snapshot<T>,
  request: Request<C>,
  reduce: (state: T, command: C) => T,
): Snapshot<T> {
  if (current.receipts.includes(request.id)) return current;
  if (request.revision !== current.revision)
    throw Error("This record changed. Review the latest version before submitting again.");
  return {
    revision: current.revision + 1,
    value: reduce(current.value, request.command),
    receipts: [...current.receipts.slice(-99), request.id],
  };
}
export function localService<T, C>(
  key: string,
  seed: T,
  reduce: (state: T, command: C) => T,
): Service<T, C> {
  const name = "voidmix.demo." + key;
  function load(): Snapshot<T> {
    const raw = localStorage.getItem(name);
    return raw ? JSON.parse(raw) : { revision: 0, value: seed, receipts: [] };
  }
  return {
    async read() {
      return load();
    },
    subscribe(refresh) {
      const onStorage = (e: StorageEvent) => {
        if (!e.key || e.key === name) refresh();
      };
      window.addEventListener("storage", onStorage);
      window.addEventListener(name, refresh);
      return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(name, refresh);
      };
    },
    async submit(request) {
      const execute = () => {
        requireEditor(key.slice(0, key.lastIndexOf(".")));
        const next = apply(load(), request, reduce);
        localStorage.setItem(name, JSON.stringify(next));
        window.dispatchEvent(new Event(name));
        return next;
      };
      return navigator.locks ? navigator.locks.request(name, execute) : execute();
    },
  };
}
export function httpService<T, C>(url: string): Service<T, C> {
  async function send(request?: Request<C>): Promise<Snapshot<T>> {
    const response = await fetch(url, {
      method: request ? "POST" : "GET",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok)
      throw Error(
        response.status === 409
          ? "Conflict. Review the latest version."
          : "Request failed (" + response.status + ")",
      );
    return response.json();
  }
  return {
    read: () => send(),
    submit: send,
    subscribe(refresh) {
      const timer = setInterval(refresh, 5000);
      return () => clearInterval(timer);
    },
  };
}
