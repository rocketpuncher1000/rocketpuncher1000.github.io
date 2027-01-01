// Shared by the Studio API and the build-time content check: what a valid src/data/tools.json looks like.

export class ToolsValidationError extends Error {}

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const kinds = ["download", "site", "source", "case-study"];
export const LIMITS = { tools: 12, links: 8 };

const fail = (message) => {
  throw new ToolsValidationError(message);
};

const text = (value, label, max, { required = true } = {}) => {
  const out = typeof value === "string" ? value.trim() : "";
  if (required && !out) fail(`${label} is required.`);
  if (out.length > max) fail(`${label} must be ${max} characters or fewer.`);
  return out;
};

/** A public https:// address, or a path on this site such as /projects/herdr-always-open. */
export function validHref(value) {
  if (typeof value !== "string") return false;
  if (/^\/(?!\/)[A-Za-z0-9\-._~!$&'()*+,;=:@%/#?]*$/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

const validImage = (value) => validHref(value);

/**
 * Returns the cleaned list in the order given. The case-study link is always derived from caseStudy,
 * so the two can never disagree.
 */
export function normalizeTools(input) {
  if (!Array.isArray(input)) fail("Project cards must be a list.");
  if (input.length > LIMITS.tools) fail(`Keep the list to ${LIMITS.tools} projects or fewer.`);
  const seen = new Set();

  return input.map((raw, index) => {
    const tool = raw && typeof raw === "object" ? raw : {};
    const name = text(tool.name, `Project ${index + 1}: name`, 60);
    const label = `"${name}"`;
    const slug = text(tool.slug, `${label}: slug`, 60);
    if (!slugPattern.test(slug)) fail(`${label}: the slug must be lowercase letters, numbers and dashes.`);
    if (seen.has(slug)) fail(`${label}: another project already uses the slug "${slug}".`);
    seen.add(slug);

    const image = text(tool.image, `${label}: image`, 600, { required: false });
    if (image && !validImage(image)) fail(`${label}: the image must be a path on this site or an https:// address.`);
    const imageAlt = text(tool.imageAlt, `${label}: image description`, 240, { required: false });
    if (image && !imageAlt) fail(`${label}: describe the image for screen readers.`);

    const caseStudy = text(tool.caseStudy, `${label}: case study`, 120, { required: false }) || null;
    if (caseStudy && !slugPattern.test(caseStudy)) fail(`${label}: the case study must be a project slug.`);

    const links = (Array.isArray(tool.links) ? tool.links : [])
      .filter((link) => link?.kind !== "case-study")
      .map((link, i) => {
        const where = `${label}: link ${i + 1}`;
        if (!kinds.includes(link?.kind)) fail(`${where} has an unknown type.`);
        const href = text(link.href, `${where} address`, 600);
        if (!validHref(href)) fail(`${where} must be an https:// address or a path starting with /.`);
        return {
          label: text(link.label, `${where} label`, 30),
          kind: link.kind,
          href,
          ...(link.primary ? { primary: true } : {}),
        };
      });
    if (caseStudy) links.push({ label: "Case study", kind: "case-study", href: `/projects/${caseStudy}` });
    if (!links.length) fail(`${label}: add at least one link.`);
    if (links.length > LIMITS.links) fail(`${label}: keep it to ${LIMITS.links} links or fewer.`);
    if (links.filter((link) => link.primary).length > 1) fail(`${label}: only one link can be the main button.`);

    return {
      slug,
      ...(image ? { image, imageAlt } : {}),
      name,
      summary: text(tool.summary, `${label}: description`, 320),
      platform: text(tool.platform, `${label}: platform`, 70, { required: false }),
      status: text(tool.status, `${label}: status`, 30, { required: false }),
      caseStudy,
      links,
    };
  });
}

export const serializeTools = (tools) => `${JSON.stringify(tools, null, 2)}\n`;
