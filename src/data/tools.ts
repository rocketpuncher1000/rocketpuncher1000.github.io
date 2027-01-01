import raw from "./tools.json";

// The cards in the Projects section: personal projects only, never employment work.
// Edit src/data/tools.json (or Studio > Project cards) to add a project or change a link. Internal links start with "/".
export type ToolLink = {
  label: string;
  href: string;
  kind: "download" | "site" | "source" | "case-study";
  primary?: boolean;
};

export type Tool = {
  slug: string;
  /** Optional thumbnail under /public/tools (800x420) and its description for screen readers. */
  image?: string;
  imageAlt?: string;
  name: string;
  summary: string;
  platform: string;
  status: string;
  /** Slug of the project case study that tells its story, if there is one. */
  caseStudy: string | null;
  links: ToolLink[];
};

export const tools = raw as Tool[];
