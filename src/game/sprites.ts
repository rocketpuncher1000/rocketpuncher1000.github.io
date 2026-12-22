import { PALETTE, SUITS, type SuitName } from "./palette";

type Glyph = { w: number; rows: number[] };

const GLYPHS: Record<string, Glyph> = {
  A: { w: 3, rows: [0b010, 0b101, 0b111, 0b101, 0b101] },
  B: { w: 3, rows: [0b110, 0b101, 0b110, 0b101, 0b110] },
  C: { w: 3, rows: [0b011, 0b100, 0b100, 0b100, 0b011] },
  D: { w: 3, rows: [0b110, 0b101, 0b101, 0b101, 0b110] },
  E: { w: 3, rows: [0b111, 0b100, 0b110, 0b100, 0b111] },
  F: { w: 3, rows: [0b111, 0b100, 0b110, 0b100, 0b100] },
  G: { w: 3, rows: [0b011, 0b100, 0b101, 0b101, 0b011] },
  H: { w: 3, rows: [0b101, 0b101, 0b111, 0b101, 0b101] },
  I: { w: 3, rows: [0b111, 0b010, 0b010, 0b010, 0b111] },
  J: { w: 3, rows: [0b001, 0b001, 0b001, 0b101, 0b010] },
  K: { w: 3, rows: [0b101, 0b101, 0b110, 0b101, 0b101] },
  L: { w: 3, rows: [0b100, 0b100, 0b100, 0b100, 0b111] },
  M: { w: 5, rows: [0b10001, 0b11011, 0b10101, 0b10001, 0b10001] },
  N: { w: 4, rows: [0b1001, 0b1101, 0b1011, 0b1001, 0b1001] },
  O: { w: 3, rows: [0b010, 0b101, 0b101, 0b101, 0b010] },
  P: { w: 3, rows: [0b110, 0b101, 0b110, 0b100, 0b100] },
  Q: { w: 4, rows: [0b0110, 0b1001, 0b1001, 0b1011, 0b0111] },
  R: { w: 3, rows: [0b110, 0b101, 0b110, 0b101, 0b101] },
  S: { w: 3, rows: [0b011, 0b100, 0b010, 0b001, 0b110] },
  T: { w: 3, rows: [0b111, 0b010, 0b010, 0b010, 0b010] },
  U: { w: 3, rows: [0b101, 0b101, 0b101, 0b101, 0b111] },
  V: { w: 3, rows: [0b101, 0b101, 0b101, 0b101, 0b010] },
  W: { w: 5, rows: [0b10001, 0b10001, 0b10101, 0b11011, 0b10001] },
  X: { w: 3, rows: [0b101, 0b101, 0b010, 0b101, 0b101] },
  Y: { w: 3, rows: [0b101, 0b101, 0b010, 0b010, 0b010] },
  Z: { w: 3, rows: [0b111, 0b001, 0b010, 0b100, 0b111] },
  "0": { w: 3, rows: [0b111, 0b101, 0b101, 0b101, 0b111] },
  "1": { w: 3, rows: [0b010, 0b110, 0b010, 0b010, 0b111] },
  "2": { w: 3, rows: [0b110, 0b001, 0b010, 0b100, 0b111] },
  "3": { w: 3, rows: [0b110, 0b001, 0b010, 0b001, 0b110] },
  "4": { w: 3, rows: [0b101, 0b101, 0b111, 0b001, 0b001] },
  "5": { w: 3, rows: [0b111, 0b100, 0b110, 0b001, 0b110] },
  "6": { w: 3, rows: [0b011, 0b100, 0b111, 0b101, 0b111] },
  "7": { w: 3, rows: [0b111, 0b001, 0b010, 0b010, 0b010] },
  "8": { w: 3, rows: [0b111, 0b101, 0b111, 0b101, 0b111] },
  "9": { w: 3, rows: [0b111, 0b101, 0b111, 0b001, 0b110] },
  " ": { w: 2, rows: [0, 0, 0, 0, 0] },
  "-": { w: 3, rows: [0b000, 0b000, 0b111, 0b000, 0b000] },
  ".": { w: 1, rows: [0, 0, 0, 0, 1] },
  ":": { w: 1, rows: [0, 1, 0, 1, 0] },
  "/": { w: 3, rows: [0b001, 0b001, 0b010, 0b100, 0b100] },
  "&": { w: 4, rows: [0b0100, 0b1010, 0b0100, 0b1011, 0b0111] },
  "[": { w: 2, rows: [0b11, 0b10, 0b10, 0b10, 0b11] },
  "]": { w: 2, rows: [0b11, 0b01, 0b01, 0b01, 0b11] },
  "!": { w: 1, rows: [1, 1, 1, 0, 1] },
  "+": { w: 3, rows: [0b000, 0b010, 0b111, 0b010, 0b000] },
};

function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  alpha = 1,
): void {
  if (w <= 0 || h <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  ctx.globalAlpha = 1;
}

export function measurePixelText(text: string, scale = 1): number {
  const upper = text.toUpperCase();
  let width = 0;
  for (let i = 0; i < upper.length; i += 1) {
    const glyph = GLYPHS[upper[i]] ?? GLYPHS[" "];
    width += glyph.w * scale;
    if (i < upper.length - 1) width += scale;
  }
  return width;
}

export function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1,
): void {
  const upper = text.toUpperCase();
  let cursor = Math.round(x);
  const startY = Math.round(y);
  ctx.fillStyle = color;
  for (let i = 0; i < upper.length; i += 1) {
    const glyph = GLYPHS[upper[i]] ?? GLYPHS[" "];
    for (let row = 0; row < 5; row += 1) {
      const bits = glyph.rows[row];
      for (let col = 0; col < glyph.w; col += 1) {
        if ((bits >> (glyph.w - 1 - col)) & 1) {
          ctx.fillRect(cursor + col * scale, startY + row * scale, scale, scale);
        }
      }
    }
    cursor += (glyph.w + 1) * scale;
  }
}

function hash2d(a: number, b: number): number {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function drawStarfieldSlice(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  parallaxX: number,
  parallaxY: number,
  now: number,
  density: number,
): void {
  const cell = 24;
  const startCol = Math.floor((x + parallaxX) / cell) - 1;
  const endCol = Math.floor((x + parallaxX + w) / cell) + 1;
  const startRow = Math.floor((y + parallaxY) / cell) - 1;
  const endRow = Math.floor((y + parallaxY + h) / cell) + 1;

  for (let row = startRow; row <= endRow; row += 1) {
    for (let col = startCol; col <= endCol; col += 1) {
      const r1 = hash2d(col, row);
      if (r1 > density) continue;
      const r2 = hash2d(col + 17, row + 53);
      const sx = Math.round(col * cell + r2 * (cell - 4) - parallaxX);
      const sy = Math.round(row * cell + hash2d(col + 91, row + 13) * (cell - 4) - parallaxY);
      if (sx < x || sx >= x + w || sy < y || sy >= y + h) continue;

      const twinkle = Math.sin(now / 520 + r1 * 24);
      if (r1 < 0.045) {
        // 4-point twinkling pixel star cross (Ref 4)
        const bright = twinkle > 0.2 ? PALETTE.space.starBright : PALETTE.space.starMid;
        pxRect(ctx, sx, sy, 1, 1, PALETTE.space.starBright);
        pxRect(ctx, sx - 1, sy, 1, 1, bright, 0.75);
        pxRect(ctx, sx + 1, sy, 1, 1, bright, 0.75);
        pxRect(ctx, sx, sy - 1, 1, 1, bright, 0.75);
        pxRect(ctx, sx, sy + 1, 1, 1, bright, 0.75);
      } else {
        const color =
          r2 < 0.25
            ? PALETTE.space.starWarm
            : r2 < 0.65
              ? PALETTE.space.starMid
              : PALETTE.space.starDim;
        const alpha = twinkle > 0.55 ? 0.95 : twinkle < -0.55 ? 0.35 : 0.7;
        pxRect(ctx, sx, sy, 1, 1, color, alpha);
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Baked pixel art. Everything below is drawn once into small canvases and then blitted.
// ---------------------------------------------------------------------------------------------

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function hexToRgb(color: string): [number, number, number] {
  return [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
}

/** Adds a 1px ink outline around every opaque pixel's empty neighbours. */
export function outlineCanvas(canvas: HTMLCanvasElement, color: string = PALETTE.hull.ink): HTMLCanvasElement {
  const ctx = canvas.getContext("2d");
  if (!ctx || !canvas.width || !canvas.height) return canvas;
  const { width, height } = canvas;
  const image = ctx.getImageData(0, 0, width, height);
  const source = image.data;
  const result = new Uint8ClampedArray(source);
  const [r, g, b] = hexToRgb(color);
  const alpha = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : source[(y * width + x) * 4 + 3]);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      if (source[index + 3] === 0 && (alpha(x - 1, y) || alpha(x + 1, y) || alpha(x, y - 1) || alpha(x, y + 1))) {
        result[index] = r; result[index + 1] = g; result[index + 2] = b; result[index + 3] = 255;
      }
    }
  }
  ctx.putImageData(new ImageData(result, width, height), 0, 0);
  return canvas;
}

export type Sprite = { canvas: HTMLCanvasElement; anchorX: number; anchorY: number };

function seeded(a: number, b: number): number {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = ((h ^ (h >> 13)) * 1274126177) | 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

// --- Backdrop ---------------------------------------------------------------------------------

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const BACKDROP_MARGIN = 24;
const backdropCache = new Map<string, HTMLCanvasElement>();
let planetSprite: HTMLCanvasElement | null = null;
let moonSprite: HTMLCanvasElement | null = null;

function bakeBackdrop(width: number, height: number): HTMLCanvasElement {
  const w = width + BACKDROP_MARGIN * 2;
  const h = height + BACKDROP_MARGIN * 2;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const image = ctx.createImageData(w, h);
  const data = image.data;
  const tones = [PALETTE.space.void, PALETTE.space.deep, PALETTE.space.nebula, PALETTE.space.nebulaViolet].map(hexToRgb);
  const violet: [number, number, number] = [38, 28, 92];
  const teal: [number, number, number] = [16, 54, 96];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      // Ordered dithering between ramp stops keeps the gradient pixel-art instead of smooth.
      const threshold = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      const ramp = (y / h) * 1.6;
      let color = tones[Math.min(3, Math.floor(ramp + threshold * 0.9))];
      const cloudA = Math.max(0, 1 - Math.hypot((x - w * 0.78) / (w * 0.5), (y - h * 0.25) / (h * 0.55)));
      const cloudB = Math.max(0, 1 - Math.hypot((x - w * 0.2) / (w * 0.45), (y - h * 0.8) / (h * 0.5)));
      if (cloudA * 1.6 > threshold + 0.35) color = violet;
      if (cloudB * 1.5 > threshold + 0.45) color = teal;
      const index = (y * w + x) * 4;
      data[index] = color[0]; data[index + 1] = color[1]; data[index + 2] = color[2]; data[index + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function bakePlanet(radius: number): HTMLCanvasElement {
  const centre = Math.ceil(radius * 1.9);
  const size = centre * 2 + 1;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const scales = [1.34, 1.6, 1.74];
  const ring = (from: number, to: number) => scales.forEach((scale, band) => {
    ctx.fillStyle = PALETTE.planetRing[band];
    for (let angle = from; angle <= to; angle += 0.7 / (radius * scale)) {
      const u = Math.cos(angle) * radius * scale;
      const v = Math.sin(angle) * radius * scale * 0.3;
      const tilt = -0.38;
      ctx.fillRect(centre + Math.round(u * Math.cos(tilt) - v * Math.sin(tilt)), centre + Math.round(u * Math.sin(tilt) + v * Math.cos(tilt)), 1, 1);
    }
  });
  ring(Math.PI, Math.PI * 2);
  for (let y = -radius; y <= radius; y += 1) {
    for (let x = -radius; x <= radius; x += 1) {
      const d = (x * x + y * y) / (radius * radius);
      if (d > 1) continue;
      const depth = Math.sqrt(1 - d);
      const light = Math.max(0, -0.44 * x / radius - 0.57 * y / radius + 0.66 * depth);
      const bands = Math.sin(y * 0.7 / (radius / 30 + 0.5) + x * 0.2 + depth * 3);
      ctx.fillStyle = PALETTE.planet[Math.min(5, Math.round(light * 4.8 + (bands > 0.55 ? 1 : 0)))];
      ctx.fillRect(centre + x, centre + y, 1, 1);
    }
  }
  ring(0, Math.PI);
  return outlineCanvas(canvas);
}

function bakeMoon(radius: number): HTMLCanvasElement {
  const size = radius * 2 + 3;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const tones = [PALETTE.space.moonDark, PALETTE.space.moonMid, PALETTE.space.moonLight, PALETTE.space.moonBright];
  for (let y = -radius; y <= radius; y += 1) {
    for (let x = -radius; x <= radius; x += 1) {
      const d = x * x + y * y;
      if (d > radius * radius) continue;
      const light = Math.max(0, -0.5 * x / radius - 0.6 * y / radius + 0.5 * Math.sqrt(1 - d / (radius * radius)));
      let tone = Math.min(3, Math.round(light * 3.6));
      if (seeded(x + 99, y + 7) > 0.93 && tone > 0) tone -= 1;
      ctx.fillStyle = tones[tone];
      ctx.fillRect(x + radius + 1, y + radius + 1, 1, 1);
    }
  }
  return outlineCanvas(canvas);
}

export function drawSpaceBackdrop(
  ctx: CanvasRenderingContext2D,
  camera: { x: number; y: number },
  view: { w: number; h: number },
  now: number,
): void {
  const key = `${view.w}x${view.h}`;
  let backdrop = backdropCache.get(key);
  if (!backdrop) {
    if (backdropCache.size > 4) backdropCache.clear();
    backdrop = bakeBackdrop(view.w, view.h);
    backdropCache.set(key, backdrop);
  }
  const clamp = (value: number) => Math.max(-BACKDROP_MARGIN, Math.min(BACKDROP_MARGIN, value));
  ctx.drawImage(backdrop, -BACKDROP_MARGIN + Math.round(clamp(-camera.x * 0.3)), -BACKDROP_MARGIN + Math.round(clamp(-camera.y * 0.3)));

  // Parallax star layers
  drawStarfieldSlice(ctx, 0, 0, view.w, view.h, camera.x * 0.14, camera.y * 0.14, now, 0.34);
  drawStarfieldSlice(ctx, 0, 0, view.w, view.h, camera.x * 0.34, camera.y * 0.34, now + 900, 0.16);

  planetSprite ??= bakePlanet(14);
  moonSprite ??= bakeMoon(9);
  ctx.drawImage(planetSprite, Math.round(view.w * 0.14 - planetSprite.width / 2 - camera.x * 0.08), Math.round(view.h * 0.66 - planetSprite.height / 2 - camera.y * 0.08));
  ctx.drawImage(moonSprite, Math.round(view.w * 0.88 - camera.x * 0.12), Math.round(view.h * 0.2 - camera.y * 0.1));
}

// --- Astronauts -------------------------------------------------------------------------------

const FRONT = [
  "   hhhhhh   ", "  hhhhhhhH  ", " hhvvvvvvhH ", " hhvVVvvvhH ", " hhvvvvvvhH ", "  hhvvvvhHH ", "   HhhhhHH  ",
  "  bbbbbbbb  ", " pbbbeebbbp ", "gpbbbeebbbpg", "gBbbbbbbbbBg", " BBbbbbbbBB ", "  aaaaaaaa  ",
];
const BACK = [
  "   hhhhhh   ", "  hhhhhhhH  ", " hhhhhhhhhH ", " hhhhhhhhhH ", " hhhhhhhhhH ", "  hhhhhhHH  ", "   HhhhhHH  ",
  "  bbbbbbbb  ", " bppppppppb ", "gbppPPPPppbg", "gBppPaaPppBg", " BBppppppBB ", "  aaaaaaaa  ",
];
const LEGS = {
  idle: ["  bbb  bbb  ", "  bbb  bbb  ", "  kkk  kkk  ", "  kkk  kkk  "],
  a: ["  bbb  bbb  ", "  bbb  kkk  ", "  kkk  kkk  ", "  kkk       "],
  b: ["  bbb  bbb  ", "  kkk  bbb  ", "  kkk  kkk  ", "       kkk  "],
} as const;
type LegFrame = keyof typeof LEGS;

const SPRITE_ANCHOR = { x: 7, y: 18 };
const astronautCache = new Map<string, Sprite>();

function astronautSprite(suit: SuitName, back: boolean, frame: LegFrame): Sprite {
  const key = `${suit}:${back ? "b" : "f"}:${frame}`;
  const cached = astronautCache.get(key);
  if (cached) return cached;
  const colors = SUITS[suit] as Record<string, string>;
  const canvas = makeCanvas(14, 19);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    (back ? BACK : FRONT).concat(LEGS[frame]).forEach((row, y) => {
      for (let x = 0; x < 12; x += 1) {
        const letter = row[x];
        if (letter === " ") continue;
        ctx.fillStyle = colors[letter];
        ctx.fillRect(x + 1, y + 1, 1, 1);
      }
    });
    outlineCanvas(canvas);
  }
  const sprite = { canvas, anchorX: SPRITE_ANCHOR.x, anchorY: SPRITE_ANCHOR.y };
  astronautCache.set(key, sprite);
  return sprite;
}

type AstronautSprite = {
  x: number; y: number; facing: -1 | 1; grounded: boolean; moving: boolean; jetpacking: boolean;
  animPhase: number; suit?: SuitName; back?: boolean;
};

export function drawAstronaut(ctx: CanvasRenderingContext2D, player: AstronautSprite, now: number): void {
  const x = Math.round(player.x);
  const y = Math.round(player.y);
  const running = player.grounded && player.moving;
  const frame: LegFrame = running ? (Math.floor(player.animPhase / 2.5) % 2 ? "a" : "b") : "idle";
  const bob = running ? (Math.floor(player.animPhase / 1.25) % 2 ? -1 : 0) : Math.sin(now / 520) > 0.65 ? -1 : 0;
  const sprite = astronautSprite(player.suit ?? "pilot", !!player.back, frame);

  if (player.grounded) {
    // Dithered, soft-edged ground shadow.
    ctx.fillStyle = "rgba(5,8,26,.55)";
    ctx.fillRect(x - 4, y - 2, 8, 2);
    ctx.fillRect(x - 3, y - 3, 6, 1);
    ctx.fillRect(x - 3, y, 6, 1);
  }
  if (player.jetpacking) {
    const flame = 3 + (Math.floor(now / 55) % 3);
    ctx.fillStyle = PALETTE.accent.amber;
    ctx.fillRect(x - 4, y, 3, flame);
    ctx.fillRect(x + 1, y, 3, flame);
    ctx.fillStyle = PALETTE.accent.amberBright;
    ctx.fillRect(x - 3, y, 1, Math.max(1, flame - 2));
    ctx.fillRect(x + 2, y, 1, Math.max(1, flame - 2));
  }
  const left = x - sprite.anchorX;
  const top = y - sprite.anchorY + bob;
  if (player.facing === -1) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(sprite.canvas, -(sprite.canvas.width - sprite.anchorX), top);
    ctx.restore();
  } else {
    ctx.drawImage(sprite.canvas, left, top);
  }
}
