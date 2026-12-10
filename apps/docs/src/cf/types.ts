export interface AssetsBinding {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface KvNamespaceBinding {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export interface CloudflareWorkerEnv {
  ASSETS: AssetsBinding;
  THEMES_KV?: KvNamespaceBinding;
}
