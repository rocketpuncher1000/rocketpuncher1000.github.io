import { useEffect, useLayoutEffect } from "react";
import { Link, useLocation, useNavigationType } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import ProjectsSection from "../components/ProjectsSection";
import ToolsSection from "../components/ToolsSection";
import BlogSection from "../components/BlogSection";
import ExperienceSection from "../components/ExperienceSection";
import ArtGallerySection from "../components/ArtGallerySection";
import ContactSection from "../components/ContactSection";
import PixelSpace from "../components/PixelSpace";
import StatusBadge from "../components/StatusBadge";
import PortfolioNavigation from "../components/PortfolioNavigation";
import { personas } from "../data/identity";
import { setPageSeo } from "../lib/seo";

export default function Home() {
  const { hash, key, state } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    setPageSeo({
      title: "Christine Mosqueda (Rocket Puncher) | System Analyst",
      description: "Portfolio of Christine Mosqueda, a System Analyst who also goes by the pseudonym Rocket Puncher: user research, workflow design, system requirements, QA, and product delivery.",
      path: "/",
    });
  }, []);

  useLayoutEffect(() => {
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const scrollKey = () => `portfolio-scroll:${window.location.pathname}${window.location.search}`;
    if (navigation?.type === "reload" && !window.location.hash) {
      try {
        const key = scrollKey();
        const savedScroll = Number.parseFloat(sessionStorage.getItem(key) ?? "");
        sessionStorage.removeItem(key);
        if (Number.isFinite(savedScroll)) {
          const root = document.documentElement;
          const overflowAnchor = root.style.overflowAnchor;
          // Font layout can otherwise shift the saved position before the first paint.
          root.style.overflowAnchor = "none";
          window.scrollTo({ top: savedScroll, behavior: "instant" });
          void document.fonts.ready.then(() => {
            requestAnimationFrame(() => { root.style.overflowAnchor = overflowAnchor; });
          });
        }
      } catch { /* Session storage can be disabled. */ }
    }

    function saveScroll() {
      try {
        sessionStorage.setItem(scrollKey(), String(window.scrollY));
      } catch { /* Session storage can be disabled. */ }
    }

    window.addEventListener("pagehide", saveScroll);
    return () => window.removeEventListener("pagehide", saveScroll);
  }, []);

  useLayoutEffect(() => {
    const target = document.getElementById(hash.slice(1));
    if (target) {
      if (navigationType !== "POP" && state?.scroll && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        target.focus({ preventScroll: true });
        let cancelled = false;
        let stopScroll: (() => void) | undefined;

        void import("../lib/animateSectionScroll").then(
          ({ animateSectionScroll }) => {
            if (!cancelled) stopScroll = animateSectionScroll(target);
          },
          () => {
            if (cancelled) return;
            target.scrollIntoView({ behavior: "instant" });
          },
        );

        return () => {
          cancelled = true;
          stopScroll?.();
        };
      }
      target.scrollIntoView({ behavior: "instant" });
      if (navigationType !== "POP") target.focus({ preventScroll: true });
    } else if (navigationType !== "POP") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [hash, key, navigationType, state]);

  return (
    <div className="editorial editorial-home">
      <a className="editorial-skip" href="#profile">Skip to content</a>
      <PortfolioNavigation />

      <div className="portfolio-content">
        <main>
          <section className="editorial-intro" id="profile" tabIndex={-1}>
            <div className="editorial-intro-space"><PixelSpace scene="intro" /></div>
            <div className="editorial-container">
              <StatusBadge />
              <h1>Christine Mosqueda</h1>
              <p className="editorial-role">System Analyst</p>
              <p className="editorial-intro-copy">I map how people actually work, turn what I learn into product requirements, and test what gets built.</p>
              <Link to="/rocket-puncher" className="portfolio-rocket-link">
                <img src={personas.rocket.avatar} alt="" width={28} height={28} />
                <span>Play Rocket Puncher</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </section>
          <div className="editorial-container">
            <ProjectsSection />
            <ToolsSection />
            <BlogSection />
            <ExperienceSection />
            <ArtGallerySection />
          </div>
        </main>

        <ContactSection />
      </div>
    </div>
  );
}
