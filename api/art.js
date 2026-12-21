// Public, cached gallery index. It merges two sources:
//   1. The Google Drive index served by the Apps Script web app (apps-script/Code.gs)
//   2. Images uploaded from the Studio to Cloudinary (when CLOUDINARY_* is configured)
// Either source can be down without taking the gallery with it. Vercel's edge cache absorbs visitor traffic.
import { cloudinaryConfig, listArt } from "../lib/cloudinary.js";

const DEFAULT_ENDPOINT =
  "https://script.google.com/macros/s/AKfycbxNjVZCuA9rlBOTsJQJVgsmksvxszgwTAE0Qx3QbDVlmlom-3tcu_K09fxGS1ZPXI8/exec";

async function driveItems() {
  const endpoint = process.env.ART_GALLERY_URL || DEFAULT_ENDPOINT;
  const token = process.env.ART_GALLERY_TOKEN;
  const url = token ? `${endpoint}?token=${encodeURIComponent(token)}` : endpoint;
  const upstream = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15000) });
  if (!upstream.ok) throw new Error(`Upstream responded ${upstream.status}`);
  const data = await upstream.json();
  if (!data || data.error || !Array.isArray(data.items)) throw new Error("Unexpected gallery payload.");
  return data.items;
}

async function cloudinaryItems() {
  const config = cloudinaryConfig();
  if (!config) return null; // not set up: behave exactly as before
  // The browser only needs what it displays; keep Cloudinary's internals out of the public payload.
  return (await listArt(config)).map(({ visible, resourceType, ...item }) => item);
}

function sortItems(a, b) {
  const aHas = a.order !== null && a.order !== undefined;
  const bHas = b.order !== null && b.order !== undefined;
  if (aHas && bHas && a.order !== b.order) return a.order - b.order;
  if (aHas !== bHas) return aHas ? -1 : 1;
  return String(b.modified).localeCompare(String(a.modified));
}

export default async function handler(request, response) {
  if (request.method !== "GET") return response.status(405).json({ error: "Method not allowed." });

  const [drive, cloud] = await Promise.allSettled([driveItems(), cloudinaryItems()]);
  const driveOk = drive.status === "fulfilled";
  const cloudOk = cloud.status === "fulfilled" && cloud.value !== null;
  if (!driveOk && !cloudOk) {
    response.setHeader("Cache-Control", "no-store");
    return response.status(502).json({ error: "Gallery is temporarily unavailable." });
  }
  if (drive.status === "rejected") console.error("Drive gallery failed", drive.reason);
  if (cloud.status === "rejected") console.error("Cloudinary gallery failed", cloud.reason);

  const items = [...(driveOk ? drive.value : []), ...(cloudOk ? cloud.value : [])].sort(sortItems);
  const categories = [...new Set(items.map((item) => item.category))];

  // A partial result must not be cached for long, or one outage would linger.
  const partial = !driveOk || cloud.status === "rejected";
  response.setHeader("Cache-Control", partial ? "public, s-maxage=30" : "public, s-maxage=300, stale-while-revalidate=86400");
  return response.status(200).json({ updatedAt: new Date().toISOString(), categories, items });
}
