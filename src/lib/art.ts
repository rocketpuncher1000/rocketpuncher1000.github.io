import { useEffect, useState } from "react";

export type ArtKind = "image" | "gif" | "pdf";

export type ArtItem = {
  id: string;
  name: string;
  title: string;
  description: string;
  category: string;
  path: string;
  kind: ArtKind;
  type: string;
  modified: string;
  order: number | null;
  /** Set for images hosted on Cloudinary (uploaded from the Studio); Drive items only have an `id`. */
  provider?: "cloudinary";
  /** Cloudinary delivery URL (…/upload/v123/name.ext). */
  url?: string;
};

export type ArtGallery = {
  updatedAt: string;
  categories: string[];
  items: ArtItem[];
};

// `npm run dev` doesn't run Vercel functions, so dev falls back to the Apps Script endpoint directly.
const DEV_FALLBACK =
  "https://script.google.com/macros/s/AKfycbxNjVZCuA9rlBOTsJQJVgsmksvxszgwTAE0Qx3QbDVlmlom-3tcu_K09fxGS1ZPXI8/exec";

async function fetchJson(url: string): Promise<ArtGallery> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Gallery request failed (${response.status})`);
  const data = (await response.json()) as ArtGallery;
  if (!data || !Array.isArray(data.items)) throw new Error("Unexpected gallery payload");
  return data;
}

let cached: Promise<ArtGallery> | null = null;

export function loadArtGallery(): Promise<ArtGallery> {
  if (!cached) {
    cached = fetchJson("/api/art")
      .catch((error) => (import.meta.env.DEV ? fetchJson(DEV_FALLBACK) : Promise.reject(error)))
      .catch((error) => {
        cached = null; // allow a retry on next mount
        throw error;
      });
  }
  return cached;
}

export type ArtState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: ArtGallery };

export function useArtGallery(enabled = true): ArtState {
  const [state, setState] = useState<ArtState>({ status: "loading" });

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    loadArtGallery()
      .then((data) => live && setState({ status: "ready", data }))
      .catch(() => live && setState({ status: "error" }));
    return () => {
      live = false;
    };
  }, [enabled]);

  return state;
}

/** Cloudinary applies a transformation when it is placed right after `/upload/`. */
const cdn = (url: string, transform: string) => url.replace("/upload/", `/upload/${transform}/`);
const swapExtension = (url: string, extension: string) => url.replace(/\.[a-z0-9]+(\?.*)?$/i, `.${extension}$1`);

/** Sized preview. GIFs keep the original so they animate; PDFs use a first-page thumbnail. */
export function artSrc(item: ArtItem, width: number): string {
  if (item.url) {
    if (item.kind === "gif") return cdn(item.url, "q_auto");
    if (item.kind === "pdf") return swapExtension(cdn(item.url, `pg_1,f_jpg,q_auto,w_${width}`), "jpg");
    return cdn(item.url, `f_auto,q_auto,w_${width},c_limit`);
  }
  if (item.kind === "gif") return `https://lh3.googleusercontent.com/d/${item.id}`;
  if (item.kind === "pdf") return `https://drive.google.com/thumbnail?id=${item.id}&sz=w${width}`;
  return `https://lh3.googleusercontent.com/d/${item.id}=w${width}`;
}

/** Still frame for grids (GIFs animate only on hover/focus or in the lightbox). */
export function artStill(item: ArtItem, width: number): string {
  if (item.url && item.kind === "gif") return swapExtension(cdn(item.url, `f_jpg,q_auto,w_${width}`), "jpg");
  if (item.kind === "gif") return `https://drive.google.com/thumbnail?id=${item.id}&sz=w${width}`;
  return artSrc(item, width);
}

export const artEmbedUrl = (item: ArtItem) => item.url ?? `https://drive.google.com/file/d/${item.id}/preview`;
export const artOriginalUrl = (item: ArtItem) => item.url ?? `https://drive.google.com/file/d/${item.id}/view`;

export const categoryLabel = (category: string) => category.replace(/[-_]/g, " ");
