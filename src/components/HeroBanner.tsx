import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Send } from "lucide-react";
import { usePersona } from "../context/persona";
import { useMediaQuery } from "../lib/useMediaQuery";
import { createShooterScene, type ShooterScene } from "../lib/shooterScene";
import StatusBadge from "./StatusBadge";

const StatusTicketModal = lazy(() => import("./StatusTicketModal"));

const saveData = () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/** Large retro space-shooter feature banner. The name, role, pitch and buttons are real HTML above a canvas scene. */
export default function HeroBanner() {
  const { theme } = usePersona();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches || saveData());
  const [ticketOpen, setTicketOpen] = useState(false);
  const banner = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const score = useRef<HTMLElement>(null);
  const wave = useRef<HTMLElement>(null);
  const legend = { crab: useRef<HTMLCanvasElement>(null), squid: useRef<HTMLCanvasElement>(null), ghost: useRef<HTMLCanvasElement>(null) };
  const scene = useRef<ShooterScene | null>(null);
  const appliedTheme = useRef(theme);

  useEffect(() => {
    if (!banner.current || !canvas.current || !copy.current || !hud.current) return;
    const instance = createShooterScene({
      banner: banner.current,
      canvas: canvas.current,
      copy: copy.current,
      hud: hud.current,
      legend: { crab: legend.crab.current, squid: legend.squid.current, ghost: legend.ghost.current },
      theme: appliedTheme.current,
      onHud: (points, level) => {
        if (score.current) score.current.textContent = String(points).padStart(6, "0");
        if (wave.current) wave.current.textContent = String(level).padStart(2, "0");
      },
    });
    scene.current = instance;
    return () => { instance.destroy(); scene.current = null; };
    // The scene is created once; theme and pause changes are pushed in by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (appliedTheme.current === theme) return;
    appliedTheme.current = theme;
    scene.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => { scene.current?.setPaused(paused); }, [paused]);
  useEffect(() => { setPaused(reducedMotion || saveData()); }, [reducedMotion]);

  return (
    <section ref={banner} className="hero-banner" id="profile" tabIndex={-1} aria-labelledby="hero-title">
      <canvas ref={canvas} className="hero-canvas" aria-hidden="true" />
      <div className="hero-scrim" aria-hidden="true" />
      <div className="hero-scan" aria-hidden="true" />
      <div ref={hud} className="hero-hud" aria-hidden="true">
        <div className="hero-hud-row">
          <span>1UP<b ref={score}>000000</b></span>
          <span className="hero-hi">HI-SCORE<b>077950</b></span>
          <span>WAVE<b ref={wave}>01</b></span>
        </div>
        <div className="hero-legend">
          <em>Targets</em>
          <span><canvas ref={legend.crab} width={22} height={16} />Bugs</span>
          <span><canvas ref={legend.squid} width={16} height={16} />Scope creep</span>
          <span><canvas ref={legend.ghost} width={18} height={18} />Ambiguity</span>
        </div>
      </div>

      <div className="hero-copy">
        <div ref={copy} className="editorial-container">
          <StatusBadge className="hero-status" />
          <h1 id="hero-title">Christine Mosqueda</h1>
          <p className="hero-role">System Analyst</p>
          <p className="hero-pitch">I map how people actually work, turn what I learn into product requirements, and test what gets built.</p>
          <div className="hero-actions">
            <button type="button" className="hero-cta" onClick={() => setTicketOpen(true)}>
              <Send size={16} aria-hidden="true" /> Send an inquiry
            </button>
            <Link to="/rocket-puncher" className="hero-start">
              <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><path d="M0 0l10 6-10 6z" fill="currentColor" /></svg>
              <span>Press start</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="hero-cue">
        <span aria-hidden="true">Scroll ▼</span>
        <button
          type="button"
          className="hero-pause"
          aria-pressed={paused}
          aria-label={paused ? "Play space animation" : "Pause space animation"}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? "Play" : "Pause"}
        </button>
      </div>
      <div className="hero-fade" aria-hidden="true" />

      {ticketOpen && (
        <Suspense fallback={null}>
          <StatusTicketModal open onClose={() => setTicketOpen(false)} />
        </Suspense>
      )}
    </section>
  );
}
