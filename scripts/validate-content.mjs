import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { ToolsValidationError, normalizeTools } from "../lib/tools.js";

const root = process.cwd();
const contentDirectory = path.join(root, "src", "content");
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const errors = [];

function present(value) {
  return value !== undefined && value !== null && value !== "";
}

function validCoverImage(value) {
  if (typeof value !== "string") return false;
  if (value.startsWith("/uploads/")) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function validateCommon({ data, content, file, directory }) {
  const slug = file.replace(/\.md$/, "");
  const label = `src/content/${directory}/${file}`;

  if (!slugPattern.test(slug)) errors.push(`${label}: filename must be a lowercase kebab-case slug.`);
  if (data.draft !== undefined && typeof data.draft !== "boolean") errors.push(`${label}: draft must be true or false.`);
  if (data.coverImage !== undefined && !validCoverImage(data.coverImage)) {
    errors.push(`${label}: coverImage must be a path under /uploads/ or a full https:// image URL (for example from Cloudinary).`);
  }
  if (!content.trim()) errors.push(`${label}: content body cannot be empty.`);

  return label;
}

async function getEntries(directory) {
  const directoryPath = path.join(contentDirectory, directory);
  const files = (await readdir(directoryPath)).filter((file) => file.endsWith(".md"));
  const entries = await Promise.all(files.map(async (file) => {
    const { data, content } = matter(await readFile(path.join(directoryPath, file), "utf8"));
    return { data, content, file, directory };
  }));
  return entries;
}

function requireFields(data, fields, label) {
  for (const field of fields) {
    if (!present(data[field])) errors.push(`${label}: missing required frontmatter field "${field}".`);
  }
}

function validTextList(value) {
  return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string" && item.trim());
}

const blogs = await getEntries("blogs");
for (const entry of blogs) {
  const { data } = entry;
  const label = validateCommon(entry);
  requireFields(data, ["title", "date", "category", "readTime", "summary", "tags"], label);

  if (present(data.date) && (typeof data.date !== "string" || !datePattern.test(data.date))) errors.push(`${label}: date must use YYYY-MM-DD.`);
  if (present(data.updatedAt) && (typeof data.updatedAt !== "string" || !datePattern.test(data.updatedAt))) errors.push(`${label}: updatedAt must use YYYY-MM-DD.`);
  if (present(data.order) && (!Number.isInteger(data.order) || data.order < 0)) errors.push(`${label}: order must be a whole number greater than or equal to zero.`);
  if (present(data.tags) && !validTextList(data.tags)) errors.push(`${label}: tags must be a non-empty list of text values.`);
}

const projects = await getEntries("projects");
for (const entry of projects) {
  const { data } = entry;
  const label = validateCommon(entry);
  requireFields(data, ["title", "category", "role", "status", "description", "tools", "workflow", "details"], label);

  if (present(data.tools) && !validTextList(data.tools)) errors.push(`${label}: tools must be a non-empty list of text values.`);
  if (present(data.workflow) && !validTextList(data.workflow)) errors.push(`${label}: workflow must be a non-empty list of text values.`);
  if (present(data.details) && (!Array.isArray(data.details) || data.details.length === 0 || data.details.some((detail) => !detail || typeof detail.label !== "string" || !detail.label.trim() || typeof detail.value !== "string" || !detail.value.trim()))) {
    errors.push(`${label}: details must be a non-empty list of label/value pairs.`);
  }
  if (present(data.order) && (!Number.isInteger(data.order) || data.order < 0)) errors.push(`${label}: order must be a whole number greater than or equal to zero.`);
}

const experiences = await getEntries("experiences");
for (const entry of experiences) {
  const { data } = entry;
  const label = validateCommon(entry);
  requireFields(data, ["company", "role", "period", "order", "highlights"], label);

  if (present(data.highlights) && !validTextList(data.highlights)) errors.push(`${label}: highlights must be a non-empty list of text values.`);
  if (present(data.order) && (!Number.isInteger(data.order) || data.order < 0)) errors.push(`${label}: order must be a whole number greater than or equal to zero.`);
}

// Tools live in one data file that the Studio edits; the same rules apply here as when saving.
try {
  const tools = JSON.parse(await readFile(path.join(root, "src", "data", "tools.json"), "utf8"));
  normalizeTools(tools);
  const projectSlugs = new Set(projects.map(({ file }) => file.replace(/\.md$/, "")));
  for (const tool of tools) {
    if (tool.caseStudy && !projectSlugs.has(tool.caseStudy)) errors.push(`src/data/tools.json: "${tool.name}" points to a case study that does not exist ("${tool.caseStudy}").`);
  }
} catch (error) {
  errors.push(`src/data/tools.json: ${error instanceof ToolsValidationError ? error.message : "could not be read as JSON."}`);
}

if (errors.length) {
  console.error("Content validation failed:\n- " + errors.join("\n- "));
  process.exit(1);
}

console.log(`Validated ${blogs.length} blog post${blogs.length === 1 ? "" : "s"}, ${projects.length} featured project${projects.length === 1 ? "" : "s"}, and ${experiences.length} career experience${experiences.length === 1 ? "" : "s"}.`);
