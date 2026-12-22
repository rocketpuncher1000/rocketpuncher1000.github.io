/**
 * Stylized flight-deck palette. Every ramp is hue-shifted: shadows lean indigo, highlights lean ice,
 * so nothing is plain grey. Key names are stable; only the values changed from the first version.
 */
export const PALETTE = {
  space: {
    void: "#060918",
    deep: "#0c1233",
    nebula: "#151b4a",
    nebulaViolet: "#231d58",
    starDim: "#3a4f9a",
    starMid: "#7c93e0",
    starBright: "#f4f8ff",
    starWarm: "#cfe0ff",
    moonDark: "#2a2f55",
    moonMid: "#464c7d",
    moonLight: "#6f76aa",
    moonBright: "#a3aad6",
    planetDark: "#3b2a84",
    planetMid: "#5d41b6",
    planetLight: "#baa0f4",
    ring: "#8ee9f2",
  },
  planet: ["#241a5a", "#3b2a84", "#5d41b6", "#8c6adf", "#baa0f4", "#e7daff"],
  planetRing: ["#1d6a88", "#2fb4c9", "#8ee9f2"],
  hull: {
    ink: "#070a1d",
    shadow: "#111736",
    dark: "#1c2554",
    mid: "#2b3a78",
    panel: "#41599f",
    bevel: "#6788c8",
    glint: "#a8c6f2",
    bright: "#d6e6ff",
    sky: "#38bdf8",
  },
  floor: {
    beam: "#0e1330",
    steelDark: "#181f4b",
    steelMid: "#212b5c",
    steelLight: "#314490",
    tread: "#6788c8",
    hazardYellow: "#eab308",
    hazardBright: "#fde047",
    hazardDark: "#111827",
  },
  accent: {
    orange: "#2563eb",
    blue: "#60a5fa",
    sky: "#38bdf8",
    cyan: "#22d3ee",
    cyanDark: "#0891b2",
    cyanBright: "#a5f3fc",
    emerald: "#34d399",
    emeraldDark: "#059669",
    emeraldBright: "#a7f3d0",
    lime: "#4ade80",
    amber: "#fbbf24",
    amberDark: "#a8560c",
    amberBright: "#fff0b3",
    indigo: "#818cf8",
  },
  /** [dark, base, light] per deck: strips, rims, number plates and HUD chips share these. */
  deckRamps: {
    central: ["#1e3a8a", "#3b82f6", "#a5ccff"],
    research: ["#0e5f78", "#22d3ee", "#aff4ff"],
    bio: ["#065f46", "#34d399", "#b4f4d6"],
    gallery: ["#3730a3", "#818cf8", "#d0d6ff"],
  },
  ui: {
    pillBg: "#070b1c",
  },
} as const;

/**
 * Suit palettes keyed by letter, painted by the sprite maps in sprites.ts.
 * h/H white shell light/shadow, v/V visor dark/glint, b/B suit body light/shadow,
 * a/e accent band + chest light, p/P pack light/dark, g glove, k boot.
 * The pilot is always cobalt + amber so the player is found at a glance; crew are palette swaps.
 */
export const SUITS = {
  pilot: { h: "#f6f9ff", H: "#b4c3ea", v: "#0d1850", V: "#6ee7ff", b: "#3b82f6", B: "#2450b4", a: "#fbbf24", e: "#fde68a", p: "#d97706", P: "#8a3b0a", g: "#f6f9ff", k: "#1b2354" },
  teal: { h: "#f1f7f4", H: "#adc8c4", v: "#0d2a3a", V: "#7ff3e1", b: "#14b8a6", B: "#0b6b66", a: "#fde68a", e: "#14b8a6", p: "#5b7388", P: "#2f4157", g: "#f1f7f4", k: "#1b2354" },
  rose: { h: "#faf3f6", H: "#d0b4c4", v: "#2a0f3a", V: "#ffb4e6", b: "#f472b6", B: "#b0235f", a: "#ffffff", e: "#f472b6", p: "#6b5a86", P: "#392f55", g: "#faf3f6", k: "#1b2354" },
  violet: { h: "#f4f2fd", H: "#bdb4e6", v: "#1a1050", V: "#b9a8ff", b: "#a78bfa", B: "#5f2fcb", a: "#a5f3fc", e: "#a78bfa", p: "#5b6f94", P: "#2f3d63", g: "#f4f2fd", k: "#1b2354" },
  lime: { h: "#f6fbf0", H: "#bccfa4", v: "#10301f", V: "#c9ff7a", b: "#a3e635", B: "#4a7a0e", a: "#1b2354", e: "#a3e635", p: "#5f7b6e", P: "#33493f", g: "#f6f9f0", k: "#1b2354" },
} as const;

export type SuitName = keyof typeof SUITS;
export const CREW_SUITS: SuitName[] = ["teal", "rose", "violet", "lime"];
