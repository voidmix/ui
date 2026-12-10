declare module "virtual:voidmix-screen-sources" {
  export const filesByScreen: Partial<Record<string, readonly string[]>>;
  export const loadSource: Record<string, () => Promise<string>>;
}

declare module "virtual:voidmix-registry" {
  export function readRegistryItem(path: string): Promise<string | null>;
}
