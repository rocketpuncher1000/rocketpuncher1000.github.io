import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Download, FileCode2, Globe, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { tools, type ToolLink } from "../data/tools";

const icons: Record<ToolLink["kind"], LucideIcon> = {
  download: Download,
  site: Globe,
  source: FileCode2,
  "case-study": BookOpen,
};

function ToolAction({ link, toolName }: { link: ToolLink; toolName: string }) {
  const Icon = icons[link.kind];
  const className = `tool-link${link.primary ? " tool-link-primary" : ""}`;
  const content = (
    <>
      <Icon size={15} aria-hidden="true" />
      {link.label}
      <span className="sr-only"> for {toolName}</span>
    </>
  );
  return link.href.startsWith("/") ? (
    <Link className={className} to={link.href}>{content}</Link>
  ) : (
    <a className={className} href={link.href} target="_blank" rel="noopener noreferrer">{content}</a>
  );
}

export default function ProjectsSection() {
  const track = useRef<HTMLUListElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [index, setIndex] = useState(0);
  const [dragging, setDragging] = useState(false);

  const cards = () => [...(track.current?.children ?? [])] as HTMLElement[];

  const sync = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    if (atEnd) return setIndex(el.children.length - 1);
    const left = el.scrollLeft + 2;
    let current = 0;
    cards().forEach((card, i) => { if (card.offsetLeft <= left) current = i; });
    setIndex(current);
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, [sync]);

  const goTo = (target: number) => {
    const el = track.current;
    const card = cards()[Math.max(0, Math.min(target, tools.length - 1))];
    if (!el || !card) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: card.offsetLeft, behavior: reduce ? "instant" : "smooth" });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "ArrowRight") { event.preventDefault(); goTo(index + 1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); goTo(index - 1); }
  };

  // Touch swipes natively; a mouse drags the track by hand.
  const onPointerDown = (event: PointerEvent<HTMLUListElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    if ((event.target as HTMLElement).closest("a")) return;
    drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft, moved: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLUListElement>) => {
    const state = drag.current;
    if (!state) return;
    const delta = event.clientX - state.x;
    if (!state.moved && Math.abs(delta) < 5) return;
    if (!state.moved) { state.moved = true; setDragging(true); event.currentTarget.setPointerCapture(event.pointerId); }
    event.currentTarget.scrollLeft = state.left - delta;
  };
  const endDrag = (event: PointerEvent<HTMLUListElement>) => {
    const state = drag.current;
    drag.current = null;
    if (!state?.moved) return;
    setDragging(false);
    const el = event.currentTarget;
    // Settle on the nearest card once the drag ends.
    const list = cards();
    const nearest = list.reduce((best, card, i) =>
      Math.abs(card.offsetLeft - el.scrollLeft) < Math.abs(list[best].offsetLeft - el.scrollLeft) ? i : best, 0);
    goTo(nearest);
  };

  if (!tools.length) return null;

  return (
    <section className="editorial-section" id="projects" tabIndex={-1} aria-labelledby="projects-heading">
      <div className="tools-head">
        <div>
          <h2 id="projects-heading">Projects</h2>
          <p className="tools-intro">Personal projects I built for fun or to solve problems I ran into.</p>
        </div>
        <div className="tools-arrows">
          <button type="button" className="tools-arrow" onClick={() => goTo(index - 1)} disabled={index === 0} aria-label="Previous project">
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" className="tools-arrow" onClick={() => goTo(index + 1)} disabled={index >= tools.length - 1} aria-label="Next project">
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      <ul
        ref={track}
        className={`tools-track${dragging ? " is-dragging" : ""}`}
        tabIndex={0}
        aria-label="Projects, swipe or use the arrow keys to browse"
        onScroll={sync}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {tools.map((tool, i) => (
          <li key={tool.slug} className="tool-card" aria-label={`${i + 1} of ${tools.length}`}>
            {tool.image && (
              <img className="tool-thumb" src={tool.image} alt={tool.imageAlt ?? ""} width={800} height={420} loading="lazy" decoding="async" draggable={false} />
            )}
            <div className="tool-body">
              <p className="editorial-meta">{[tool.platform, tool.status].filter(Boolean).join(" · ")}</p>
              <h3>{tool.name}</h3>
              <p className="tool-summary">{tool.summary}</p>
              <ul className="tool-links">
                {tool.links.map((link) => (
                  <li key={link.label}><ToolAction link={link} toolName={tool.name} /></li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>
      <div className="tools-dots">
        {tools.map((tool, i) => (
          <button key={tool.slug} type="button" className={`tools-dot${i === index ? " is-active" : ""}`} onClick={() => goTo(i)} aria-label={`Show ${tool.name}`} aria-current={i === index} />
        ))}
      </div>
    </section>
  );
}
