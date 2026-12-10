import { notFound } from "@tanstack/react-router";
import type { SerializedPageTree } from "fumadocs-core/source/client";
import type { SearchPageEntry } from "./search-aliases";

export interface StaticDocPageEntry {
  path: string;
  slugs: string[];
  url: string;
  title: string;
  description?: string;
  descriptions?: Record<string, string>;
}

export interface StaticDocsManifest {
  pageTree: SerializedPageTree;
  pages: Record<string, StaticDocPageEntry>;
  searchPages: SearchPageEntry[];
}

let manifestPromise: Promise<StaticDocsManifest> | undefined;

export function loadStaticDocsManifest(): Promise<StaticDocsManifest> {
  if (!manifestPromise) {
    manifestPromise = fetch("/docs-manifest.json")
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Failed to load docs manifest (${response.status})`);
        }
        return response.json() as Promise<StaticDocsManifest>;
      })
      .catch((error) => {
        manifestPromise = undefined;
        throw error;
      });
  }
  return manifestPromise;
}

export async function loadStaticDocsOverview() {
  const manifest = await loadStaticDocsManifest();
  const page = manifest.pages[""];
  if (!page) throw notFound();
  return {
    path: page.path,
    title: page.title,
    description: page.description,
    pageTree: manifest.pageTree,
  };
}

export async function loadStaticDocPage(slugs: string[]) {
  const manifest = await loadStaticDocsManifest();
  const key = slugs.join("/");
  const page = manifest.pages[key];
  if (!page) throw notFound();
  return {
    ...page,
    pageTree: manifest.pageTree,
  };
}
