import { session } from "../../lib/studio-auth.js";
import { cloudinaryConfig, deleteArt, listArt, managedArt, signUpload, updateArt } from "../../lib/cloudinary.js";

// Admin-only media endpoint for Cloudinary.
//   GET    -> every Cloudinary gallery item, hidden ones included
//   POST   -> a signed one-off upload for the browser ({ purpose: "art" | "article", ...metadata })
//   PATCH  -> update gallery metadata ({ items: [{ id, title, description, category, order, visible }] })
//   DELETE -> remove one gallery item ({ id })

const purposes = new Set(["art", "article"]);

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (!session(request)) return response.status(401).json({ error: "Sign in required." });

  const config = cloudinaryConfig();
  if (!config) {
    return response.status(501).json({
      error: "Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in Vercel, then redeploy.",
    });
  }

  try {
    if (request.method === "GET") return response.status(200).json({ items: await listArt(config, { includeHidden: true }) });

    if (request.method === "POST") {
      if (!purposes.has(request.body?.purpose)) return response.status(400).json({ error: "Unknown upload purpose." });
      return response.status(200).json(signUpload(config, request.body));
    }

    if (request.method === "PATCH") {
      const items = request.body?.items;
      if (!Array.isArray(items) || !items.length || items.length > 50 || items.some((item) => typeof item?.id !== "string" || !item.id)) {
        return response.status(400).json({ error: "Send between 1 and 50 gallery items to update." });
      }
      const managed = await managedArt(config);
      const results = await Promise.allSettled(items.map((item) => updateArt(config, item, managed)));
      const failed = results.filter((result) => result.status === "rejected").length;
      if (failed === items.length) return response.status(502).json({ error: "Cloudinary could not save those changes." });
      return response.status(200).json({ ok: true, updated: items.length - failed, failed });
    }

    if (request.method === "DELETE") {
      const id = request.body?.id;
      if (typeof id !== "string" || !id) return response.status(400).json({ error: "Missing image id." });
      await deleteArt(config, id, await managedArt(config));
      return response.status(204).end();
    }

    return response.status(405).end();
  } catch (error) {
    console.error("Studio media failed", error);
    const notManaged = error instanceof Error && error.message.startsWith("That image is not part");
    return response.status(notManaged ? 404 : 502).json({ error: notManaged ? error.message : "Cloudinary could not complete that request." });
  }
}
