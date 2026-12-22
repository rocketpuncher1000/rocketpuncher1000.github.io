/**
 * Retro space-shooter scene for the home page banner.
 *
 * Performance design (measured in the design prototype):
 *  - fixed LOGICAL resolution (~440 px wide), upscaled by the browser, so cost does not grow with screen size
 *  - opaque canvas, background and sprites baked once; a frame is a few drawImage calls and fillRects
 *  - one loop capped near 30 fps that only runs while the banner is on screen, the tab is visible and not paused
 *  - the HUD is DOM text, updated through a callback at most four times a second
 */

export type SceneTheme = "dark" | "light";

type Colors = string[];
interface ThemePalette {
  stars: Colors; planet: Colors; rings: Colors; bg: Colors; blobs: [number, number, number, string][];
  ship: Colors; bullet: Colors; flash: string; sparks: Colors; exhaust: Colors;
  crab: Colors; squid: Colors; ghost: Colors;
}
type EnemyKind = "crab" | "squid" | "ghost";

const PALETTES: Record<SceneTheme, ThemePalette> = {
  dark: {
    stars: ["#386293", "#6998c8", "#b6d9ff"],
    planet: ["#101f43", "#19345e", "#244a77", "#366798", "#5284b2", "#78a5cb"],
    rings: ["#527da7", "#375c85", "#253d65"],
    bg: ["#070e20", "#0d1d38", "#142749"],
    blobs: [[.72, .22, .5, "rgba(36,72,118,.55)"], [.18, .62, .42, "rgba(25,52,94,.4)"], [.9, .85, .35, "rgba(54,103,152,.22)"]],
    ship: ["#2a52b8", "#3b82f6", "#93c5fd", "#a5f3fc", "#ffffff"],
    bullet: ["#38bdf8", "#ffffff"], flash: "#ffffff", sparks: ["#ffffff", "#fde68a", "#fbbf24"], exhaust: ["#2b6db2", "#a5f3fc"],
    crab: ["#4f46e5", "#818cf8", "#e0e7ff"], squid: ["#059669", "#4ade80", "#bbf7d0"], ghost: ["#475569", "#94a3b8", "#e2e8f0"],
  },
  light: {
    stars: ["#a5bdd8", "#789cbe", "#527db1"],
    planet: ["#8ba9ce", "#9bb7d9", "#acc9e6", "#bfd8ef", "#d2e4f7", "#e8f3fc"],
    rings: ["#6b91bd", "#90b0d2", "#a3bfdc"],
    bg: ["#e4eef8", "#d8e7f5", "#cfe0f2"],
    blobs: [[.72, .22, .5, "rgba(255,255,255,.7)"], [.18, .62, .42, "rgba(170,200,235,.45)"], [.9, .85, .35, "rgba(150,185,225,.35)"]],
    ship: ["#1e3f7a", "#2563eb", "#60a5fa", "#bae6fd", "#ffffff"],
    bullet: ["#0284c7", "#0c4a6e"], flash: "#b45309", sparks: ["#92400e", "#d97706", "#f59e0b"], exhaust: ["#7aa7d8", "#0ea5e9"],
    crab: ["#3730a3", "#4f46e5", "#c7d2fe"], squid: ["#047857", "#10b981", "#a7f3d0"], ghost: ["#334155", "#64748b", "#cbd5e1"],
  },
};

const SHIP_TOP = ["      00         ", "      0100       ", "  0   01110      ", "  00  0111110    ", "  0100 011122100 "];
const SHIP_ROWS = [...SHIP_TOP, "00111111122233344", ...[...SHIP_TOP].reverse()];
const FRAMES: Record<EnemyKind, string[][]> = {
  crab: [["  0     0  ", "   0   0   ", "  1111111  ", " 11 111 11 ", "11111111111", "1 1111111 1", "1 1     1 1", "   11 11   "],
         ["  0     0  ", "0  0   0  0", "0 1111111 0", "111 111 111", "11111111111", " 111111111 ", "  1     1  ", " 1       1 "]],
  squid: [["   22   ", "  1111  ", " 111111 ", "11 11 11", "11111111", "  0  0  ", " 0 00 0 ", "0 0  0 0"],
          ["   22   ", "  1111  ", " 111111 ", "11 11 11", "11111111", " 0 00 0 ", "0      0", " 0    0 "]],
  ghost: [["  11111  ", " 1111111 ", "111111111", "11 111 11", "111111111", "111111111", "011111110", "1 11 11 1"],
          ["  11111  ", " 1111111 ", "111111111", "11 111 11", "111111111", "111111111", "011111110", " 11 1 11 "]],
};
const POINTS: Record<EnemyKind, number> = { crab: 100, squid: 150, ghost: 250 };
const SPRITE_SCALE = 2;
const RING_SCALES = [1.36, 1.64, 1.78];
const STAR_SPEED = [5, 12, 26];
const STARS = Array.from({ length: 90 }, (_, i) => ({ x: (i * .618034 + .03) % 1, y: (i * .414214 + .11) % 1, layer: i % 3 }));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

interface Enemy { type: EnemyKind; w: number; h: number; x: number; y0: number; y: number; amp: number; ph: number; fr: number; vx: number; alive: boolean }
interface Bullet { x: number; y: number; vx: number; vy: number }
interface Part { x: number; y: number; vx: number; vy: number; life: number; i: number }
interface Flash { x: number; y: number; life: number }

function makeSprite(rows: string[], colors: Colors, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = rows[0].length * scale;
  canvas.height = rows.length * scale;
  const ctx = canvas.getContext("2d")!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === " ") continue;
      ctx.fillStyle = colors[Number(row[x])];
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  });
  return canvas;
}

function makePlanet(radius: number, palette: ThemePalette) {
  const center = Math.ceil(radius * 1.9);
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = center * 2 + 1;
  const ctx = sprite.getContext("2d")!;
  const ring = (a0: number, a1: number) => RING_SCALES.forEach((scale, k) => {
    ctx.fillStyle = palette.rings[k];
    for (let a = a0; a <= a1; a += .7 / (radius * scale)) {
      const u = Math.cos(a) * radius * scale, v = Math.sin(a) * radius * scale * .31, tilt = -.42;
      ctx.fillRect(center + Math.round(u * Math.cos(tilt) - v * Math.sin(tilt)), center + Math.round(u * Math.sin(tilt) + v * Math.cos(tilt)), 1, 1);
    }
  });
  ring(Math.PI, Math.PI * 2);
  for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) {
    const d = (x * x + y * y) / (radius * radius);
    if (d > 1) continue;
    const depth = Math.sqrt(1 - d);
    const light = Math.max(0, -.44 * x / radius - .57 * y / radius + .66 * depth);
    const bands = Math.sin(y * .65 / (radius / 30 + .5) + x * .21 + depth * 3);
    ctx.fillStyle = palette.planet[Math.min(5, Math.round(light * 4.7 + (bands > .58 ? 1 : 0)))];
    ctx.fillRect(center + x, center + y, 1, 1);
  }
  ring(0, Math.PI);
  return sprite;
}

function makeBackground(width: number, height: number, palette: ThemePalette) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, palette.bg[0]); gradient.addColorStop(.8, palette.bg[1]); gradient.addColorStop(1, palette.bg[2]);
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);
  for (const [px, py, pr, color] of palette.blobs) {
    const radial = ctx.createRadialGradient(width * px, height * py, 0, width * px, height * py, width * pr);
    radial.addColorStop(0, color); radial.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = radial; ctx.fillRect(0, 0, width, height);
  }
  return canvas;
}

export interface ShooterOptions {
  banner: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Text block whose top edge is the bottom of the play-field. */
  copy: HTMLElement;
  /** HUD block whose bottom edge is the top of the play-field. */
  hud: HTMLElement;
  legend: Partial<Record<EnemyKind, HTMLCanvasElement | null>>;
  theme: SceneTheme;
  onHud: (score: number, wave: number) => void;
}

export interface ShooterScene {
  setTheme(theme: SceneTheme): void;
  /** `paused` is the user's/reduced-motion choice; the scene also stops itself when off screen or hidden. */
  setPaused(paused: boolean): void;
  destroy(): void;
}

export function createShooterScene(options: ShooterOptions): ShooterScene {
  const { banner, canvas, copy, hud, legend, onHud } = options;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  let palette = PALETTES[options.theme];
  let shipImage!: HTMLCanvasElement;
  const enemyImages = {} as Record<EnemyKind, HTMLCanvasElement[]>;
  const ship = { x: 0, y: 0, w: 34, h: 22 };
  const view = { w: 0, h: 0, px: 3, top: 30, bottom: 120, bg: null as HTMLCanvasElement | null, planet: null as HTMLCanvasElement | null, cx: 0, cy: 0 };
  let time = 0, spawnIn = .4, shotIn = 0, score = 0, kills = 0, wave = 1, lastPointer = -99, pointerY = 0;
  let enemies: Enemy[] = [], bullets: Bullet[] = [], parts: Part[] = [], flashes: Flash[] = [];
  let visible = true, userPaused = false, raf = 0, last = 0, hudAt = 0, shown = -1, destroyed = false;

  const buildSprites = () => {
    shipImage = makeSprite(SHIP_ROWS, palette.ship, 2);
    ship.w = shipImage.width; ship.h = shipImage.height;
    (Object.keys(FRAMES) as EnemyKind[]).forEach((kind) => {
      enemyImages[kind] = FRAMES[kind].map((rows) => makeSprite(rows, palette[kind], SPRITE_SCALE));
      const target = legend[kind];
      if (target) {
        target.width = enemyImages[kind][0].width; target.height = enemyImages[kind][0].height;
        const lctx = target.getContext("2d")!;
        lctx.clearRect(0, 0, target.width, target.height);
        lctx.drawImage(enemyImages[kind][0], 0, 0);
      }
    });
  };

  const spawn = () => {
    const r = Math.random();
    const type: EnemyKind = r < .5 ? "crab" : r < .8 ? "squid" : "ghost";
    const image = enemyImages[type][0], amp = rnd(3, 12), lo = view.top + amp, hi = view.bottom - image.height - amp;
    enemies.push({ type, w: image.width, h: image.height, x: view.w + 6, y0: rnd(lo, Math.max(lo + 1, hi)), y: 0, amp, ph: rnd(0, 6), fr: rnd(1.4, 2.6), vx: -rnd(26, 46) - wave * 2, alive: true });
  };
  const boom = (x: number, y: number, big: boolean) => {
    flashes.push({ x, y, life: .14 });
    const n = big ? 14 : 10;
    for (let i = 0; i < n && parts.length < 60; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(0, .4), s = rnd(22, 58);
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(.25, .5), i: i % 3 });
    }
  };
  const fire = (vy: number) => { if (bullets.length < 18) bullets.push({ x: ship.x + ship.w, y: ship.y + ship.h / 2 - 1, vx: 250, vy }); };

  const update = (dt: number) => {
    time += dt; spawnIn -= dt;
    if (spawnIn <= 0 && enemies.length < 8) { spawn(); spawnIn = Math.max(.4, rnd(.45, .95) - wave * .03); }
    for (const e of enemies) { e.x += e.vx * dt; e.y = e.y0 + Math.sin(time * e.fr + e.ph) * e.amp; }
    enemies = enemies.filter((e) => e.alive && e.x > -24);
    let target: Enemy | null = null;
    for (const e of enemies) if (e.x > ship.x + 40 && (!target || e.x < target.x)) target = e;
    let ty = (view.top + view.bottom) / 2 - ship.h / 2 + Math.sin(time * .9) * 8;
    const mouse = time - lastPointer < 2.5;
    if (mouse) ty = pointerY - ship.h / 2; else if (target) ty = target.y + target.h / 2 - ship.h / 2;
    ty = Math.max(view.top, Math.min(view.bottom - ship.h, ty));
    ship.y += (ty - ship.y) * Math.min(1, dt * 7);
    shotIn -= dt;
    if (shotIn <= 0 && (target || mouse)) { fire(0); shotIn = .2; }
    for (const b of bullets) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      for (const e of enemies) {
        if (e.alive && b.x + 6 > e.x && b.x < e.x + e.w && b.y + 2 > e.y && b.y < e.y + e.h) {
          e.alive = false; b.x = view.w + 99; boom(e.x + e.w / 2, e.y + e.h / 2, e.type === "ghost");
          score += POINTS[e.type]; kills++; if (kills % 12 === 0) wave++;
          break;
        }
      }
    }
    bullets = bullets.filter((b) => b.x < view.w + 8 && b.y > -4 && b.y < view.h + 4);
    for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .96; p.vy *= .96; p.life -= dt; }
    parts = parts.filter((p) => p.life > 0);
    flashes = flashes.filter((f) => (f.life -= dt) > 0);
  };
  const warmup = () => { for (let i = 0; i < 210; i++) update(1 / 30); };

  const draw = () => {
    if (!view.bg || !view.planet) return;
    const R = Math.round;
    ctx.drawImage(view.bg, 0, 0);
    const span = view.w + 4;
    for (const s of STARS) {
      const x = R((s.x * span - time * STAR_SPEED[s.layer] % span + span) % span) - 2;
      ctx.fillStyle = palette.stars[s.layer]; ctx.fillRect(x, R(s.y * view.h), 1, 1);
    }
    ctx.drawImage(view.planet, R(view.cx - view.planet.width / 2), R(view.cy - view.planet.height / 2));
    const ex = 6 + R(Math.sin(time * 24) * 2), ey = R(ship.y) + 9;
    ctx.fillStyle = palette.exhaust[0]; ctx.fillRect(R(ship.x) - ex, ey, ex, 3);
    ctx.fillStyle = palette.exhaust[1]; ctx.fillRect(R(ship.x) - 3, ey, 3, 3);
    ctx.drawImage(shipImage, R(ship.x), R(ship.y));
    const frame = Math.floor(time * 2.2) % 2;
    for (const e of enemies) ctx.drawImage(enemyImages[e.type][frame], R(e.x), R(e.y));
    for (const b of bullets) {
      ctx.fillStyle = palette.bullet[0]; ctx.fillRect(R(b.x), R(b.y), 5, 2);
      ctx.fillStyle = palette.bullet[1]; ctx.fillRect(R(b.x) + 5, R(b.y), 2, 2);
    }
    for (const p of parts) { ctx.fillStyle = palette.sparks[p.i]; ctx.fillRect(R(p.x), R(p.y), 2, 2); }
    for (const f of flashes) { ctx.fillStyle = palette.flash; const x = R(f.x), y = R(f.y); ctx.fillRect(x - 5, y - 1, 11, 2); ctx.fillRect(x - 1, y - 5, 2, 11); }
  };

  const resize = () => {
    const cw = banner.clientWidth, ch = banner.clientHeight;
    if (!cw || !ch) return;
    view.px = Math.max(2, Math.round(cw / 440));
    view.w = Math.max(120, Math.round(cw / view.px));
    view.h = Math.max(120, Math.round(ch / view.px));
    canvas.width = view.w; canvas.height = view.h;
    const top = banner.getBoundingClientRect().top;
    const hudBottom = hud.getBoundingClientRect().bottom - top;
    const copyTop = copy.getBoundingClientRect().top - top;
    view.top = Math.round((hudBottom + 14) / view.px);
    view.bottom = Math.max(view.top + 50, Math.round((copyTop - 16) / view.px));
    const radius = Math.round(Math.max(14, Math.min(view.w * .2, (view.bottom - view.top) * .5, 62)));
    view.planet = makePlanet(radius, palette);
    view.cx = Math.round(view.w * .8); view.cy = Math.round(view.top + (view.bottom - view.top) * .45);
    view.bg = makeBackground(view.w, view.h, palette);
    ship.x = Math.round(view.w * .1);
    if (!enemies.length && !bullets.length) { ship.y = Math.round((view.top + view.bottom) / 2 - ship.h / 2); warmup(); }
    draw();
  };

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const elapsed = now - last;
    if (elapsed < 30) return;
    last = now;
    update(Math.min(elapsed, 80) / 1000);
    draw();
    if (score !== shown && now - hudAt > 250) { shown = score; hudAt = now; onHud(score, wave); }
  };
  const sync = () => {
    const run = visible && !document.hidden && !userPaused && !destroyed;
    if (run && !raf) { last = 0; raf = requestAnimationFrame(tick); }
    else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  };

  const onMove = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; lastPointer = time; pointerY = (e.clientY - banner.getBoundingClientRect().top) / view.px; };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || (e.target as HTMLElement).closest("a,button")) return;
    lastPointer = time; fire(-40); fire(0); fire(40);
  };
  banner.addEventListener("pointermove", onMove);
  banner.addEventListener("pointerdown", onDown);
  const size = new ResizeObserver(() => { resize(); sync(); });
  const intersect = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  document.addEventListener("visibilitychange", sync);

  buildSprites();
  resize();
  size.observe(banner);
  intersect.observe(banner);
  void document.fonts?.ready.then(() => { if (!destroyed) resize(); });
  sync();

  return {
    setTheme(theme) { palette = PALETTES[theme]; buildSprites(); resize(); },
    setPaused(paused) { userPaused = paused; sync(); },
    destroy() {
      destroyed = true; sync();
      size.disconnect(); intersect.disconnect();
      document.removeEventListener("visibilitychange", sync);
      banner.removeEventListener("pointermove", onMove);
      banner.removeEventListener("pointerdown", onDown);
    },
  };
}
