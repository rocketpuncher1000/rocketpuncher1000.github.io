// Browser side of Cloudinary uploads. The Studio asks /api/studio/media for a one-off signature
// (the API secret never leaves the server), then sends the file straight to Cloudinary.

export type UploadPurpose = "art" | "article";

export type UploadMeta = {
  title?: string;
  description?: string;
  category?: string;
  order?: number | "";
  visible?: boolean;
};

export type UploadedAsset = {
  url: string;
  publicId: string;
  format: string;
  resourceType: string;
  bytes: number;
  width?: number;
  height?: number;
  fileName: string;
};

export type UploadStatus = { name: string; index: number; total: number; percent: number };

export class UploadError extends Error {
  /** Files that did upload before this one failed, so callers can still use them. */
  uploaded: UploadedAsset[];
  constructor(message: string, uploaded: UploadedAsset[] = []) {
    super(message);
    this.uploaded = uploaded;
  }
}

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // Cloudinary's free plan limit for images and PDFs

export const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
export const ART_ACCEPT = `${IMAGE_ACCEPT},application/pdf`;

const imageTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

export function isAllowedFile(file: File, purpose: UploadPurpose) {
  return imageTypes.has(file.type) || (purpose === "art" && file.type === "application/pdf");
}

/** "my_photo-final.PNG" -> "my photo final" */
export function readableName(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Delivery URL for an image embedded in an article. Cloudinary resizes it and picks the best
 * format per browser; GIFs only get quality tuning so they keep animating.
 */
export function articleImageUrl(url: string) {
  const animated = /\.gif(\?|$)/i.test(url);
  return url.replace("/upload/", animated ? "/upload/q_auto/" : "/upload/f_auto,q_auto,w_1600,c_limit/");
}

async function signature(purpose: UploadPurpose, meta: UploadMeta) {
  const response = await fetch("/api/studio/media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ purpose, ...meta }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Could not start the upload.");
  return body as { uploadUrl: string; fields: Record<string, string | number> };
}

function send(file: File, uploadUrl: string, fields: Record<string, string | number>, onProgress: (percent: number) => void) {
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const form = new FormData();
    Object.entries(fields).forEach(([key, value]) => form.append(key, String(value)));
    form.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", uploadUrl);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new Error("The upload could not reach Cloudinary. Check your connection and try again."));
    xhr.onload = () => {
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* handled below */
      }
      if (xhr.status >= 200 && xhr.status < 300 && typeof body.secure_url === "string") return resolve(body);
      const detail = (body.error as { message?: string } | undefined)?.message;
      reject(new Error(detail || `Cloudinary rejected the upload (${xhr.status}).`));
    };
    xhr.send(form);
  });
}

/** Uploads files one at a time. Throws an UploadError (with the files that did succeed) on the first failure. */
export async function uploadFiles(
  files: File[],
  purpose: UploadPurpose,
  meta: UploadMeta | ((file: File) => UploadMeta) = {},
  onStatus: (status: UploadStatus | null) => void = () => {},
): Promise<UploadedAsset[]> {
  const uploaded: UploadedAsset[] = [];
  try {
    for (const [index, file] of files.entries()) {
      if (!isAllowedFile(file, purpose)) {
        throw new Error(`${file.name}: only ${purpose === "art" ? "PNG, JPG, WebP, GIF or PDF" : "PNG, JPG, WebP or GIF"} files can be uploaded.`);
      }
      if (file.size > MAX_UPLOAD_BYTES) throw new Error(`${file.name}: files must be 10 MB or smaller.`);

      const status = (percent: number) => onStatus({ name: file.name, index: index + 1, total: files.length, percent });
      status(0);
      const { uploadUrl, fields } = await signature(purpose, typeof meta === "function" ? meta(file) : meta);
      const result = await send(file, uploadUrl, fields, status);
      uploaded.push({
        url: String(result.secure_url),
        publicId: String(result.public_id),
        format: String(result.format ?? ""),
        resourceType: String(result.resource_type ?? "image"),
        bytes: Number(result.bytes ?? file.size),
        width: typeof result.width === "number" ? result.width : undefined,
        height: typeof result.height === "number" ? result.height : undefined,
        fileName: file.name,
      });
    }
    return uploaded;
  } catch (error) {
    throw new UploadError(error instanceof Error ? error.message : "Upload failed.", uploaded);
  } finally {
    onStatus(null);
  }
}

/**
 * Cover images also become the link-preview image, so keep the original format (no f_auto,
 * which could hand crawlers WebP/AVIF) and only cap the size.
 */
export function thumbnailImageUrl(url: string) {
  return url.replace("/upload/", "/upload/f_auto,q_auto,w_800,h_420,c_fill,g_auto/");
}

export function coverImageUrl(url: string) {
  return url.replace("/upload/", "/upload/q_auto,w_1600,c_limit/");
}
