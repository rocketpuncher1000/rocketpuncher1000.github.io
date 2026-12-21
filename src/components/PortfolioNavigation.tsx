import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router-dom";
import { BookOpen, BriefcaseBusiness, FolderGit2, Mail, Menu, Palette, PanelLeftClose, PanelLeftOpen, Wrench, X } from "lucide-react";
import { personas } from "../data/identity";
import { useMediaQuery } from "../lib/useMediaQuery";
import BrandMark from "./BrandMark";
import ThemeToggle from "./ThemeToggle";

const links = [
  { id: "projects", label: "Work", Icon: FolderGit2 },
  { id: "tools", label: "Tools", Icon: Wrench },
  { id: "blogs", label: "Writing", Icon: BookOpen },
  { id: "experience", label: "Experience", Icon: BriefcaseBusiness },
  { id: "gallery", label: "Art gallery", Icon: Palette },
  { id: "contact", label: "Contact", Icon: Mail },
];

export default function PortfolioNavigation() {
  const [active, setActive] = useState("profile");
  const [expanded, setExpanded] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [hidden, setHidden] = useState(false);
  const landscape = useMediaQuery("(min-width: 35rem) and (orientation: landscape)");
  const menuButton = useRef<HTMLButtonElement>(null);
  const rail = useRef<HTMLElement>(null);

  useEffect(() => {
    const targets = [...links].reverse()
      .map(({ id }) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);
    let frame: number | undefined;

    const update = () => {
      frame = undefined;
      const marker = Math.min(180, window.innerHeight * .28);
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const target = atEnd && window.scrollY > 0
        ? targets[0]
        : targets.find((section) => section.getBoundingClientRect().top <= marker);
      setActive(target?.id ?? "profile");
    };

    const schedule = () => { frame ??= requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, []);

  // On phones the top bar slides away while reading down and returns on a small scroll back up.
  useEffect(() => {
    if (landscape || expanded) { setHidden(false); return; }
    let last = window.scrollY;
    let frame: number | undefined;
    const update = () => {
      frame = undefined;
      const y = Math.max(0, window.scrollY);
      const delta = y - last;
      if (y < 80) setHidden(false);
      else if (delta > 6) setHidden(true);
      else if (delta < -6) setHidden(false);
      if (Math.abs(delta) > 6 || y < 80) last = y;
    };
    const onScroll = () => { frame ??= requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [landscape, expanded]);

  // The page takes its new layout once; only the rail's width and the text columns' offset animate.
  // Transitioning the grid columns instead would reflow the whole page on every frame.
  const toggleSidebar = () => {
    const panel = rail.current;
    const columns = [...(panel?.parentElement?.querySelectorAll<HTMLElement>(".portfolio-content .editorial-container") ?? [])];
    if (!panel || !columns.length) return;
    const center = () => {
      const { left, width } = columns[0].getBoundingClientRect();
      return left + width / 2;
    };
    // Measure before cancelling, so a second click continues from where the motion is.
    const fromWidth = panel.getBoundingClientRect().width;
    const fromCenter = center();
    [panel, ...columns].forEach((element) => element.getAnimations().forEach((animation) => animation.cancel()));
    flushSync(() => setCollapsed((value) => !value));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timing = { duration: 340, easing: "cubic-bezier(.23, .88, .3, 1)" };
    panel.animate([{ width: `${fromWidth}px` }, { width: `${panel.getBoundingClientRect().width}px` }], timing);
    const offset = fromCenter - center();
    columns.forEach((column) => column.animate([{ transform: `translateX(${offset}px)` }, { transform: "none" }], timing));
  };

  return (
    <header
      ref={rail}
      className="portfolio-rail"
      data-collapsed={collapsed}
      data-hidden={hidden && !landscape}
      onFocus={() => setHidden(false)}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !expanded || !menuButton.current?.getClientRects().length) return;
        setExpanded(false);
        menuButton.current.focus();
      }}
    >
      <div className="portfolio-rail-top">
        <Link to="/#profile" state={{ scroll: true }} className="portfolio-brand" aria-label="Portfolio home" aria-current={active === "profile" ? "location" : undefined} onClick={() => setExpanded(false)}>
          <BrandMark size={24} />
          <span>{personas.christine.filePath}</span>
        </Link>
        <div className="portfolio-rail-actions">
          <ThemeToggle className="editorial-theme" />
          <button
            type="button"
            className="portfolio-rail-toggle"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            aria-controls="portfolio-section-links"
            onClick={toggleSidebar}
          >
            {collapsed ? <PanelLeftOpen size={19} aria-hidden="true" /> : <PanelLeftClose size={19} aria-hidden="true" />}
          </button>
          <button
            type="button"
            ref={menuButton}
            className="portfolio-menu-toggle"
            aria-label={expanded ? "Close navigation" : "Open navigation"}
            aria-controls="portfolio-section-links"
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <nav id="portfolio-section-links" className="portfolio-rail-nav" aria-label="Portfolio sections" data-expanded={expanded} inert={!landscape && !expanded}>
        <div className="portfolio-nav-links">
          {links.map(({ id, label, Icon }) => (
            <Link key={id} to={`/#${id}`} state={{ scroll: true }} aria-label={label} title={landscape && collapsed ? label : undefined} aria-current={id === active ? "location" : undefined} onClick={() => setExpanded(false)}>
              <Icon size={17} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </div>
      </nav>

      <div className="portfolio-rail-profile">
        <img src={personas.christine.avatar} alt="Christine’s grinning goat avatar" width={40} height={40} />
        <p><span>Systems by day.</span>{" "}<span>Rockets after hours.</span></p>
      </div>
    </header>
  );
}
