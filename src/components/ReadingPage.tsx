import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, ArrowRight } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import BrandMark from "./BrandMark";
import ReadingProgress from "./ReadingProgress";
import { MarkdownPre } from "./MermaidDiagram";
import { setPageSeo } from "../lib/seo";

const markdownComponents = {
  h1: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
  pre: MarkdownPre,
  // Article images load as the reader scrolls to them (they are usually hosted on Cloudinary).
  img: ({ src, alt }: { src?: string; alt?: string }) => <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" />,
  // Wide tables scroll inside their own box instead of stretching the page.
  table: ({ children }: { children?: ReactNode }) => (
    <div className="markdown-table" role="region" aria-label="Table" tabIndex={0}>
      <table>{children}</table>
    </div>
  ),
};

type ReadingLink = { to: string; title: string };

type ReadingPageProps = {
  title: string;
  description: string;
  path: string;
  back: ReadingLink;
  byline: ReactNode;
  body: string | null;
  coverImage?: string;
  publishedTime?: string;
  previous?: ReadingLink;
  next?: ReadingLink;
  children?: ReactNode;
};

export default function ReadingPage({
  title, description, path, back, byline, body, coverImage, publishedTime, previous, next, children,
}: ReadingPageProps) {
  useEffect(() => {
    setPageSeo({
      title: `${title} | Christine Mosqueda`,
      description,
      path,
      publishedTime,
      type: "article",
      image: coverImage ? new URL(coverImage, window.location.origin).href : undefined,
    });
  }, [title, description, path, publishedTime, coverImage]);

  return (
    <main className="editorial editorial-reading">
      <div className="editorial-container">
        <nav className="editorial-topbar" aria-label="Page navigation">
          <Link to={back.to}><BrandMark size={22} /> {back.title}</Link>
          <ThemeToggle className="editorial-theme" />
        </nav>

        <article>
          <header className="editorial-reading-header">
            <h1>{title}</h1>
            <p className="editorial-deck">{description}</p>
            <p className="editorial-meta">{byline}</p>
          </header>
          {coverImage && <img className="editorial-cover" src={coverImage} alt="" />}
          <div className="github-markdown editorial-prose">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>{body}</ReactMarkdown>
          </div>
          {children}
        </article>

        {(previous || next) && (
          <nav className="editorial-reading-links" aria-label="More to read">
            {previous && <Link to={previous.to}><ArrowLeft size={16} aria-hidden="true" />{previous.title}</Link>}
            {next && <Link to={next.to}>{next.title}<ArrowRight size={16} aria-hidden="true" /></Link>}
          </nav>
        )}
      </div>
      <ReadingProgress contentKey={path} showAfter={{ pixels: 240 }} />
    </main>
  );
}

export function ReadingNotFound({ title, back }: { title: string; back: ReadingLink }) {
  useEffect(() => {
    setPageSeo({ title: `${title} | Christine Mosqueda`, description: "The requested page could not be found.", path: "/" });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [title]);

  return (
    <main className="editorial editorial-reading">
      <div className="editorial-container editorial-reading-header">
        <h1>{title}</h1>
        <Link to={back.to}>{back.title}</Link>
      </div>
    </main>
  );
}
