import raw from "./tools.json";

// Tools Christine has built and released for other people to use.
// Edit src/data/tools.json to add a tool or change a link. Internal links start with "/".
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
  /** Slug of the project case study that tells this tool's story, if there is one. */
  caseStudy: string | null;
  links: ToolLink[];
};

export const tools = raw as Tool[];

/** Case studies that belong to a tool are shown under Tools instead of Selected work. */
export const toolCaseStudySlugs = new Set(tools.flatMap((tool) => (tool.caseStudy ? [tool.caseStudy] : [])));
