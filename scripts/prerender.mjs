import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";

const siteUrl = "https://rocketpuncher.vercel.app";
const root = process.cwd();
const dist = path.join(root, "dist");

const escapeHtml = (value = "") => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

function markdownToHtml(markdown) {
  const lines = markdown.trim().split(/\r?\n/);
  const output = [];
  let paragraph = [];
  let listOpen = false;
  const flushParagraph = () => {
    if (paragraph.length) {
      output.push(`<p>${escapeHtml(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  };
  const closeList = () => {
    if (listOpen) output.push("</ul>");
    listOpen = false;
  };

  for (const line of lines) {
    const heading = line.match(/^(#{2,3})\s+(.+)$/);
    const list = line.match(/^[-*]\s+(.+)$/);
    if (heading) {
      flushParagraph(); closeList();
      const level = heading[1].length;
      output.push(`<h${level}>${escapeHtml(heading[2])}</h${level}>`);
    } else if (list) {
      flushParagraph();
      if (!listOpen) { output.push("<ul>"); listOpen = true; }
      output.push(`<li>${escapeHtml(list[1])}</li>`);
    } else if (!line.trim()) {
      flushParagraph(); closeList();
    } else if (!line.startsWith("---")) {
      paragraph.push(line.trim());
    }
  }
  flushParagraph(); closeList();
  return output.join("\n");
}

// Cover images may be a site path (/uploads/x.png) or a full URL (Cloudinary).
const absoluteUrl = (value) => (/^https?:\/\//i.test(value) ? value : `${siteUrl}${value}`);

function replaceMeta(head, matcher, replacement) {
  return matcher.test(head) ? head.replace(matcher, replacement) : head.replace("</head>", `  ${replacement}\n</head>`);
}

function pageHtml(template, { title, description, pathname, type = "website", body, schema, publishedTime }) {
  const url = `${siteUrl}${pathname}`;
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/>/, `<meta name="description" content="${escapeHtml(description)}" />`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/>/, `<link rel="canonical" href="${url}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, `<meta property="og:title" content="${escapeHtml(title)}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/, `<meta property="og:description" content="${escapeHtml(description)}" />`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/>/, `<meta property="og:url" content="${url}" />`)
    .replace(/<meta property="og:type" content="[^"]*"\s*\/>/, `<meta property="og:type" content="${type}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*"\s*\/>/, `<meta name="twitter:title" content="${escapeHtml(title)}" />`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:description" content="${escapeHtml(description)}" />`);
  html = replaceMeta(html, /<meta name="twitter:url"[^>]*>/, `<meta name="twitter:url" content="${url}" />`);
  if (publishedTime) html = replaceMeta(html, /<meta property="article:published_time"[^>]*>/, `<meta property="article:published_time" content="${publishedTime}" />`);
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(schema)}</script>`);
  const fallback = pathname === "/" || pathname.startsWith("/rocket-puncher") ? body : `<div hidden>${body}</div>`;
  return html.replace('<div id="root"></div>', `<div id="root">${fallback}</div>`);
}

async function getContent(directory) {
  const files = await readdir(path.join(root, "src", "content", directory));
  return Promise.all(files.filter((file) => file.endsWith(".md")).map(async (file) => {
    const raw = await readFile(path.join(root, "src", "content", directory, file), "utf8");
    const parsed = matter(raw);
    return { slug: file.replace(/\.md$/, ""), ...parsed.data, content: parsed.content };
  }));
}

async function writePage(relativePath, html) {
  const target = path.join(dist, relativePath, "index.html");
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, html);
}

const template = await readFile(path.join(dist, "index.html"), "utf8");
// GitHub Pages serves 404.html for unknown paths, so app-only routes still load.
await writeFile(path.join(dist, "404.html"), template);
const [allBlogs, allProjects] = await Promise.all([getContent("blogs"), getContent("projects")]);
const blogs = allBlogs.filter((blog) => blog.draft !== true);
const projects = allProjects
  .filter((project) => project.draft !== true)
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
const tools = JSON.parse(await readFile(path.join(root, "src", "data", "tools.json"), "utf8"));
// Case studies that belong to a released tool are listed under Tools instead of Selected work.
const toolCaseStudies = new Set(tools.map((tool) => tool.caseStudy).filter(Boolean));
const person = {
  "@type": "Person", "@id": `${siteUrl}/#person`, name: "Christine Mosqueda",
  alternateName: ["Tine Mosqueda", "Rocket Puncher", "Christine Reisa Mosqueda", "rocketpuncher1000"],
  url: `${siteUrl}/`, jobTitle: "System Analyst",
  image: `${siteUrl}/og-image.png`, sameAs: ["https://www.linkedin.com/in/christine-mosqueda-ba202b333/", "https://github.com/rocketpuncher1000"],
};
const personSchema = {
  "@context": "https://schema.org", "@graph": [
    { ...person, description: "Christine Mosqueda is a System Analyst, also known by the pseudonym Rocket Puncher, specializing in user research, workflow design, system requirements, QA validation, and product delivery.", knowsAbout: ["User Research", "Workflow Design", "System Requirements", "QA Validation", "Product Delivery", "System Design"] },
    { "@type": "WebSite", "@id": `${siteUrl}/#website`, url: `${siteUrl}/`, name: "Christine Mosqueda (Rocket Puncher) | System Analyst", author: { "@id": `${siteUrl}/#person` }, publisher: { "@id": `${siteUrl}/#person` } },
    { "@type": "ProfilePage", "@id": `${siteUrl}/#profile`, url: `${siteUrl}/`, name: "Christine Mosqueda (Rocket Puncher) | System Analyst", about: { "@id": `${siteUrl}/#person` }, mainEntity: { "@id": `${siteUrl}/#person` } },
  ],
};

const homeBody = `<main class="portfolio-prerender">
  <h1>Christine Mosqueda</h1>
  <p>System Analyst, also known as Rocket Puncher</p>
  <p>I map how people actually work, turn what I learn into product requirements, and test what gets built.</p>
  <p><a href="/rocket-puncher">Play Rocket Puncher</a></p>
  <h2 id="projects">Selected work</h2>
  <ul>${projects.filter((project) => !toolCaseStudies.has(project.slug)).map((project) => `<li><a href="/projects/${project.slug}">${escapeHtml(project.title)}</a>: ${escapeHtml(project.description)}</li>`).join("")}</ul>
  <h2 id="tools">Tools</h2>
  <ul>${tools.map((tool) => `<li><strong>${escapeHtml(tool.name)}</strong> (${escapeHtml(tool.platform)}): ${escapeHtml(tool.summary)} ${tool.links.map((link) => `<a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a>`).join(" · ")}</li>`).join("")}</ul>
  <h2 id="blogs">Writing</h2>
  <ul>${blogs.map((blog) => `<li><a href="/blogs/${blog.slug}">${escapeHtml(blog.title)}</a>: ${escapeHtml(blog.summary)}</li>`).join("")}</ul>
  <h2 id="contact">Contact</h2>
  <p><a href="https://www.linkedin.com/in/christine-mosqueda-ba202b333/" rel="me">LinkedIn</a> · <a href="https://github.com/rocketpuncher1000" rel="me">GitHub</a></p>
  <p><a href="/art-gallery">Art gallery</a></p>
</main>`;
await writeFile(path.join(dist, "index.html"), pageHtml(template, {
  title: "Christine Mosqueda (Rocket Puncher) | System Analyst",
  description: "Portfolio of Christine Mosqueda, a System Analyst who also goes by the pseudonym Rocket Puncher: user research, workflow design, system requirements, QA, and product delivery.",
  pathname: "/", body: homeBody, schema: personSchema,
}));

for (const blog of blogs) {
  const pathname = `/blogs/${blog.slug}`;
  const image = blog.coverImage ? absoluteUrl(blog.coverImage) : `${siteUrl}/og-image.png`;
  const schema = { "@context": "https://schema.org", "@type": "BlogPosting", headline: blog.title, description: blog.summary, datePublished: blog.date, dateModified: blog.updatedAt ?? blog.date, author: person, mainEntityOfPage: `${siteUrl}${pathname}`, image, keywords: blog.tags };
  await writePage(path.join("blogs", blog.slug), pageHtml(template, {
    title: `${blog.title} | Christine Mosqueda`, description: blog.summary, pathname, type: "article", publishedTime: blog.date,
    body: `<main><article><p>QA and product systems note by <a href="/">Christine Mosqueda</a></p><h1>${escapeHtml(blog.title)}</h1><p>${escapeHtml(blog.summary)}</p><p>By Christine Mosqueda · Published ${escapeHtml(blog.date)} · ${escapeHtml(blog.readTime)}</p>${markdownToHtml(blog.content)}<p>More from <a href="/">Christine Mosqueda</a> — <a href="https://www.linkedin.com/in/christine-mosqueda-ba202b333/" rel="me">LinkedIn</a> · <a href="https://github.com/rocketpuncher1000" rel="me">GitHub</a></p></article></main>`, schema,
  }));
}

for (const project of projects) {
  const pathname = `/projects/${project.slug}`;
  const image = project.coverImage ? absoluteUrl(project.coverImage) : `${siteUrl}/og-image.png`;
  const schema = { "@context": "https://schema.org", "@type": "CreativeWork", name: project.title, description: project.description, author: person, url: `${siteUrl}${pathname}`, image, keywords: project.tools };
  await writePage(path.join("projects", project.slug), pageHtml(template, {
    title: `${project.title} Case Study | Christine Mosqueda`, description: project.description, pathname,
    body: `<main><article><p>Case study by <a href="/">Christine Mosqueda</a> · ${escapeHtml(project.category)}</p><h1>${escapeHtml(project.title)}</h1><p>${escapeHtml(project.description)}</p>${project.coverImage ? `<img src="${escapeHtml(project.coverImage)}" alt="" />` : ""}<h2>Role</h2><p>${escapeHtml(project.role)}</p>${markdownToHtml(project.content)}</article></main>`, schema,
  }));
}

await writePage("art-gallery", pageHtml(template, {
  title: "Art Gallery | Christine Mosqueda",
  description: "Art gallery by Christine Mosqueda (Rocket Puncher): branding, layout edits, illustrations, and animations.",
  pathname: "/art-gallery",
  body: `<main><h1>Art gallery by Christine Mosqueda</h1><p>Branding, layout edits, illustrations, and animations by <a href="/">Christine Mosqueda</a> (Rocket Puncher).</p></main>`,
  schema: { "@context": "https://schema.org", "@type": "CollectionPage", name: "Art Gallery", description: "Creative works by Christine Mosqueda.", url: `${siteUrl}/art-gallery`, author: person },
}));

const gameTitle = "Rocket Puncher | Flight Deck";
const gameDescription = "Explore a connected pixel-art spacecraft in 2.5D and recover Rocket Puncher’s mission logs.";
await writePage("rocket-puncher", pageHtml(template, {
  title: gameTitle, description: gameDescription, pathname: "/rocket-puncher",
  body: `<main class="portfolio-prerender"><h1>${gameTitle}</h1><p>${gameDescription} The game requires JavaScript.</p><p><a href="/">Back to portfolio</a></p></main>`,
  schema: { "@context": "https://schema.org", "@type": "WebPage", name: gameTitle, description: gameDescription, url: `${siteUrl}/rocket-puncher` },
}));

const today = new Date().toISOString().slice(0, 10);
const sitemapEntries = [
  { pathname: "/", lastmod: today },
  { pathname: "/art-gallery", lastmod: today },
  { pathname: "/rocket-puncher", lastmod: today },
  ...blogs.map((blog) => ({ pathname: `/blogs/${blog.slug}`, lastmod: blog.date })),
  ...projects.map((project) => ({ pathname: `/projects/${project.slug}`, lastmod: today })),
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries.map(({ pathname, lastmod }) => `  <url><loc>${siteUrl}${pathname}</loc><lastmod>${lastmod}</lastmod></url>`).join("\n")}\n</urlset>\n`;
await writeFile(path.join(dist, "sitemap.xml"), sitemap);

// Deployment fingerprint for the Studio status checker: the commit this
// build was made from (Vercel injects VERCEL_GIT_COMMIT_SHA automatically)
// so /studio can tell whether the deployed site already includes repo HEAD.
const manifest = {
  commit: process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA ?? null,
  builtAt: new Date().toISOString(),
};
await writeFile(path.join(dist, "content-manifest.json"), `${JSON.stringify(manifest)}\n`);
