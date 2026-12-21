import { createHash } from "node:crypto";

// Cloudinary helpers shared by /api/art (public, read-only) and /api/studio/media (admin).
// The API secret only ever lives on the server; the browser uploads straight to
// Cloudinary with a one-off signature from /api/studio/media.

export const ART_TAG = "portfolio-art";
export const ARTICLE_TAG = "portfolio-article";

const ART_FORMATS = "png,jpg,jpeg,webp,gif,pdf";
const ARTICLE_FORMATS = "png,jpg,jpeg,webp,gif";
const RESOURCE_TYPES = new Set(["image", "raw", "video"]);

export function cloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

/** Cloudinary's documented signature: sorted `key=value` pairs joined with `&`, plus the secret, SHA-1. */
export function signParams(params, apiSecret) {
  const toSign = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== "")
    .sort()
    .map((key) => `${key}=${Array.isArray(params[key]) ? params[key].join(",") : params[key]}`)
    .join("&");
  return createHash("sha1").update(toSign + apiSecret).digest("hex");
}

const escapeContext = (value) => String(value).replace(/([\\=|])/g, "\\$1");

/** Contextual metadata: `key=value|key=value`, which is where the gallery keeps title, order, and so on. */
export function artContext({ title, description, category, order, visible }) {
  const pairs = {
    title: String(title ?? "").slice(0, 200),
    description: String(description ?? "").slice(0, 600),
    category: String(category ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "general",
    order: order === "" || order === null || order === undefined || Number.isNaN(Number(order)) ? "" : String(Math.trunc(Number(order))),
    visible: visible === false || visible === "false" ? "false" : "true",
  };
  return Object.entries(pairs).map(([key, value]) => `${key}=${escapeContext(value)}`).join("|");
}

/** Everything the browser needs for one signed, direct upload. */
export function signUpload(config, { purpose, ...meta }) {
  const art = purpose === "art";
  const params = {
    allowed_formats: art ? ART_FORMATS : ARTICLE_FORMATS,
    ...(art ? { context: artContext(meta) } : {}),
    tags: art ? ART_TAG : ARTICLE_TAG,
    timestamp: Math.round(Date.now() / 1000),
    use_filename: "true",
  };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudName}/auto/upload`,
    fields: { ...params, api_key: config.apiKey, signature: signParams(params, config.apiSecret) },
  };
}

const basicAuth = (config) => `Basic ${Buffer.from(`${config.apiKey}:${config.apiSecret}`).toString("base64")}`;

async function cloudinaryFetch(config, path, init) {
  const response = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}${path}`, { signal: AbortSignal.timeout(15000), ...init });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(`Cloudinary request failed (${response.status})${detail?.error?.message ? `: ${detail.error.message}` : ""}`);
  }
  return response.json();
}

async function search(config, tag) {
  const resources = [];
  let cursor;
  for (let page = 0; page < 5; page += 1) {
    const data = await cloudinaryFetch(config, "/resources/search", {
      method: "POST",
      headers: { Authorization: basicAuth(config), "Content-Type": "application/json" },
      body: JSON.stringify({
        expression: `tags=${tag}`,
        sort_by: [{ created_at: "desc" }],
        max_results: 100,
        with_field: ["context", "tags"],
        ...(cursor ? { next_cursor: cursor } : {}),
      }),
    });
    resources.push(...(data.resources ?? []));
    cursor = data.next_cursor;
    if (!cursor) break;
  }
  return resources;
}

/** Shape one Cloudinary asset like the gallery items the site already understands. */
export function toArtItem(resource) {
  const context = resource.context?.custom ?? resource.context ?? {};
  const format = String(resource.format ?? "").toLowerCase();
  const kind = format === "pdf" ? "pdf" : format === "gif" ? "gif" : "image";
  const order = context.order === undefined || context.order === "" ? null : Number(context.order);
  const baseName = resource.filename || String(resource.public_id).split("/").pop();
  const category = context.category || "general";
  return {
    id: resource.public_id,
    name: format ? `${baseName}.${format}` : baseName,
    title: context.title || baseName,
    description: context.description || "",
    category,
    path: category,
    kind,
    type: kind === "pdf" ? "application/pdf" : `image/${format === "jpg" ? "jpeg" : format || "png"}`,
    modified: resource.uploaded_at || resource.created_at || "",
    order: Number.isFinite(order) ? order : null,
    provider: "cloudinary",
    url: resource.secure_url,
    resourceType: resource.resource_type || "image",
    visible: context.visible !== "false",
  };
}

export async function listArt(config, { includeHidden = false } = {}) {
  const items = (await search(config, ART_TAG)).map(toArtItem);
  return includeHidden ? items : items.filter((item) => item.visible);
}

/** Only assets carrying the gallery tag may be edited or deleted through the Studio. */
export async function managedArt(config) {
  return new Map((await search(config, ART_TAG)).map((resource) => [resource.public_id, resource]));
}

function known(map, publicId) {
  const resource = map.get(publicId);
  if (!resource) throw new Error("That image is not part of the art gallery.");
  return resource;
}

function resourceType(value) {
  return RESOURCE_TYPES.has(value) ? value : "image";
}

async function signedPost(config, path, params) {
  const body = new URLSearchParams({ ...params, api_key: config.apiKey, signature: signParams(params, config.apiSecret) });
  return cloudinaryFetch(config, path, { method: "POST", body });
}

/** Rewrite one asset's gallery metadata (Cloudinary replaces the whole context, so send every field). */
export async function updateArt(config, item, managed) {
  const resource = known(managed, item.id);
  return signedPost(config, `/${resourceType(resource.resource_type)}/explicit`, {
    context: artContext(item),
    public_id: resource.public_id,
    timestamp: Math.round(Date.now() / 1000),
    type: "upload",
  });
}

export async function deleteArt(config, publicId, managed) {
  const resource = known(managed, publicId);
  return signedPost(config, `/${resourceType(resource.resource_type)}/destroy`, {
    invalidate: "true",
    public_id: resource.public_id,
    timestamp: Math.round(Date.now() / 1000),
    type: "upload",
  });
}
