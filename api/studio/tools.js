import { github, session } from "../../lib/studio-auth.js";
import { ToolsValidationError, normalizeTools, serializeTools } from "../../lib/tools.js";

const owner = "rocketpuncher1000";
const repo = "rocketpuncher1000.github.io";
const file = "src/data/tools.json";

const decode = (item) => ({ tools: JSON.parse(Buffer.from(item.content, "base64").toString("utf8")), sha: item.sha });

export default async function handler(request, response) {
  const current = session(request);
  if (!current) return response.status(401).json({ error: "Sign in required." });

  try {
    if (request.method === "GET") {
      return response.status(200).json(decode(await github(`/repos/${owner}/${repo}/contents/${file}?ref=main`, current.token)));
    }

    if (request.method === "PUT") {
      const { tools, sha } = request.body ?? {};
      if (typeof sha !== "string" || !sha) return response.status(400).json({ error: "Reload the project cards before saving." });
      const clean = normalizeTools(tools);
      const content = serializeTools(clean);

      let result;
      try {
        result = await github(`/repos/${owner}/${repo}/contents/${file}`, current.token, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: `studio: update project cards (${clean.map((tool) => tool.name).join(", ")})`,
            content: Buffer.from(content).toString("base64"),
            sha,
            branch: "main",
          }),
        });
      } catch (error) {
        // GitHub answers 409/422 when the file changed since it was loaded.
        if (/\((409|422)\)/.test(error.message)) {
          return response.status(409).json({ error: "The project cards changed somewhere else. Reload to see the latest, then apply your edits again." });
        }
        throw error;
      }

      // Keep the working copy in step when running locally; read-only hosts skip this.
      try {
        const fs = await import("node:fs/promises");
        const path = await import("node:path");
        await fs.writeFile(path.resolve(process.cwd(), file), content, "utf8");
      } catch {}

      return response.status(200).json({ tools: clean, sha: result?.content?.sha ?? sha });
    }

    return response.status(405).end();
  } catch (error) {
    if (error instanceof ToolsValidationError) return response.status(400).json({ error: error.message });
    console.error("Studio tools failed", error);
    return response.status(502).json({ error: "GitHub could not complete that request." });
  }
}
