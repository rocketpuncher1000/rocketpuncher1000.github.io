/* Rocket Puncher: "Stylized Flight Deck" kit. Palette ramps, sprite and prop builders.
   Shared by design/game-prototype.html and design/game-brand-board.html. Pure canvas, no images. */
(function () {
  const X = 12, Y = 6;                       /* iso tile = 24 x 12 logical px (2:1) */
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  /* Hue-shifted ramps: shadows lean indigo, highlights lean ice/cyan, never plain grey. */
  const PAL = {
    ink: '#070a1d',
    hull: ['#111736', '#1c2554', '#2b3a78', '#41599f', '#6788c8', '#a8c6f2'],
    floor: ['#181f4b', '#212b5c'], lane: ['#263570', '#314490'], seam: '#0e1330',
    space: ['#060918', '#0c1233', '#151b4a', '#231d58'],
    planet: ['#241a5a', '#3b2a84', '#5d41b6', '#8c6adf', '#baa0f4', '#e7daff'],
    ring: ['#1d6a88', '#2fb4c9', '#8ee9f2'],
    moon: ['#2a2f55', '#464c7d', '#6f76aa', '#a3aad6'],
    amber: ['#a8560c', '#fbbf24', '#fff0b3'],
    glass: ['#0a1a3d', '#12336b', '#1f5a9e'],
    decks: {
      central:  { id: 'central',  n: '02', name: 'Central Deck',      c: ['#1e3a8a', '#3b82f6', '#a5ccff'], hint: 'Follow the hallways to discover the ship’s rooms and terminals.' },
      research: { id: 'research', n: '03', name: 'Research & Bridge', c: ['#0e5f78', '#22d3ee', '#aff4ff'], hint: 'Studies, specs and the work behind the work.' },
      bio:      { id: 'bio',      n: '01', name: 'Hydro Bio-Dome',    c: ['#065f46', '#34d399', '#b4f4d6'], hint: 'Where the experience grows. Mind the plants.' },
      gallery:  { id: 'gallery',  n: '00', name: 'Exhibition Hall',   c: ['#3730a3', '#818cf8', '#d0d6ff'], hint: 'Branding, editorial layouts, illustration and motion.' },
    },
  };

  /* Crew suits. Pilot is always cobalt + amber so the player is found in one glance. */
  const SUITS = {
    pilot: { h: '#f6f9ff', H: '#b4c3ea', v: '#0d1850', V: '#6ee7ff', b: '#3b82f6', B: '#2450b4', a: '#fbbf24', e: '#fde68a', p: '#d97706', P: '#8a3b0a', g: '#f6f9ff', k: '#1b2354' },
    teal:  { h: '#f1f7f4', H: '#adc8c4', v: '#0d2a3a', V: '#7ff3e1', b: '#14b8a6', B: '#0b6b66', a: '#fde68a', e: '#14b8a6', p: '#5b7388', P: '#2f4157', g: '#f1f7f4', k: '#1b2354' },
    rose:  { h: '#faf3f6', H: '#d0b4c4', v: '#2a0f3a', V: '#ffb4e6', b: '#f472b6', B: '#b0235f', a: '#ffffff', e: '#f472b6', p: '#6b5a86', P: '#392f55', g: '#faf3f6', k: '#1b2354' },
    violet:{ h: '#f4f2fd', H: '#bdb4e6', v: '#1a1050', V: '#b9a8ff', b: '#a78bfa', B: '#5f2fcb', a: '#a5f3fc', e: '#a78bfa', p: '#5b6f94', P: '#2f3d63', g: '#f4f2fd', k: '#1b2354' },
    lime:  { h: '#f6fbf0', H: '#bccfa4', v: '#10301f', V: '#c9ff7a', b: '#a3e635', B: '#4a7a0e', a: '#1b2354', e: '#a3e635', p: '#5f7b6e', P: '#33493f', g: '#f6fbf0', k: '#1b2354' },
  };

  function outline(c, color) {
    const w = c.width, h = c.height, x = c.getContext('2d'), id = x.getImageData(0, 0, w, h), d = id.data, o = new Uint8ClampedArray(d), [r, g, b] = hex(color);
    const A = (i, j) => (i < 0 || j < 0 || i >= w || j >= h) ? 0 : d[(j * w + i) * 4 + 3];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4;
      if (d[k + 3] === 0 && (A(i - 1, j) || A(i + 1, j) || A(i, j - 1) || A(i, j + 1))) { o[k] = r; o[k + 1] = g; o[k + 2] = b; o[k + 3] = 255; }
    }
    x.putImageData(new ImageData(o, w, h), 0, 0); return c;
  }

  /* Isometric box rendered per pixel so every face can be painted with its own pattern.
     left(u,j): +gy face, lit, u 0..w from the left-back end. right(u,j): +gx face, shadow, u 0..d from the front corner. top(gx,gy). */
  function box(w, d, h, o) {
    const pad = o.pad || 0, W = Math.ceil((w + d) * X) + 6, H = Math.ceil((w + d) * Y) + h + 6 + pad, c = mk(W, H), x = c.getContext('2d');
    const ax = Math.round(d * X) + 3, ay = h + 3 + pad, put = (px, py, col) => { if (col) { x.fillStyle = col; x.fillRect(px, py, 1, 1); } };
    for (let k = 0; k < w * X; k++) { const sx = ax - d * X + k, base = Math.round(ay + (k + .5) / 2 + d * Y); for (let j = 0; j < h; j++) put(sx, base - 1 - j, o.left((k + .5) / X, j, k)); }
    for (let k = 0; k < d * X; k++) { const sx = ax + (w - d) * X + k, base = Math.round(ay + (w + d) * Y - (k + .5) / 2); for (let j = 0; j < h; j++) put(sx, base - 1 - j, o.right((k + .5) / X, j, k)); }
    for (let sy = ay - h - 1; sy <= ay - h + (w + d) * Y + 1; sy++) for (let sx = ax - d * X - 1; sx <= ax + w * X + 1; sx++) {
      const dx = sx + .5 - ax, dy = sy + .5 - (ay - h), gx = (dx / X + dy / Y) / 2, gy = (dy / Y - dx / X) / 2;
      if (gx >= 0 && gx < w && gy >= 0 && gy < d) put(sx, sy, o.top(gx, gy, sx, sy));
    }
    if (o.extra) o.extra(x, { ax, ay, w, d, h });
    outline(c, PAL.ink); return { c, ax, ay, w, d, h };
  }
  const H = PAL.hull;
  const edge = (u, len) => u < .06 || u > len - .06;       /* soft vertical corner shading */

  /* ---- props ---- */
  function screenFace(acc, live, frame, u, j, len, h) {
    /* a glowing screen on the long lit face; returns a colour or null */
    const a = PAL.amber, c = live ? a : acc, y0 = Math.round(h * .3), y1 = h - 5, x0 = .22, x1 = len - .22;
    if (u > x0 - .08 && u < x1 + .08 && j > y0 - 2 && j < y1 + 2) {
      if (u < x0 || u > x1 || j < y0 || j > y1) return c[0];                                    /* halo / bezel */
      const row = y1 - j; if (row === 0) return c[2];                                           /* header bar */
      const seg = ((row * 7 + frame * 3) % 5), L = (u - x0) / (x1 - x0);
      if (row > 1 && row % 3 === 1 && L < (.25 + seg * .15)) return c[1];                       /* text lines, scroll with frame */
      return '#0a1030';
    }
    return null;
  }
  function makeConsole(acc, live, long, frame, w, d, h) {
    w = w || (long === 'x' ? 1.7 : .8); d = d || (long === 'x' ? .8 : 1.7); h = h || 22;
    return box(w, d, h, {
      left: (u, j) => { if (long === 'x') { const s = screenFace(acc, live, frame, u, j, w, h); if (s) return s; } return j < 3 ? H[1] : j > h - 3 ? H[5] : edge(u, w) ? H[2] : H[3]; },
      right: (u, j) => { if (long === 'y') { const s = screenFace(acc, live, frame, u, j, d, h); if (s) return s; } return j < 3 ? H[0] : j > h - 3 ? H[4] : edge(u, d) ? H[0] : H[1]; },
      top: (gx, gy, sx, sy) => (gx < .1 || gy < .1 || gx > w - .1 || gy > d - .1) ? H[5] : ((gx * 6 | 0) % 2 === 0 && gy > .25 && gy < .55 ? (live ? PAL.amber[1] : acc[1]) : H[4]),
    });
  }
  function makeLocker(acc, long) {
    const w = long === 'x' ? 1.1 : .7, d = long === 'x' ? .7 : 1.1, h = 36;
    const face = (u, j, len, lit) => (j < 3 ? H[lit ? 1 : 0] : j > h - 3 ? H[lit ? 5 : 4] : (u % .55) < .05 ? H[lit ? 1 : 0] : (j > h - 12 && j < h - 9 && (u % .55) > .15 && (u % .55) < .4) ? acc[1] : (j > 8 && j < 20 && (j % 3 === 0) && (u % .55) > .1 && (u % .55) < .45) ? H[lit ? 1 : 0] : lit ? H[3] : H[1]);
    return box(w, d, h, { left: (u, j) => face(u, j, w, true), right: (u, j) => face(u, j, d, false), top: () => H[4] });
  }
  function makeCrate(acc, w, d, h) {
    w = w || 1; d = d || 1; h = h || 14;
    const stripe = (u, j, lit) => { if (j < 2) return lit ? H[4] : H[2]; if (j > 4 && j < 9) return ((Math.floor(u * 12) + j) % 6 < 3) ? PAL.amber[1] : PAL.ink; return lit ? H[3] : H[1]; };
    return box(w, d, h, { left: (u, j) => stripe(u, j, true), right: (u, j) => stripe(u, j, false), top: (gx, gy) => (gx < .08 || gy < .08 || gx > w - .08 || gy > d - .08) ? H[5] : H[4] });
  }
  function makeBench(acc) {
    const w = .9, d = 2.2, h = 8;
    return box(w, d, h, { left: (u, j) => j > h - 3 ? acc[2] : H[3], right: (u, j) => j > h - 3 ? acc[1] : j < 2 ? H[0] : H[1], top: (gx, gy) => (gx < .1 || gy < .1 || gx > w - .1 || gy > d - .1) ? acc[2] : ((gy * 4 | 0) % 2 ? acc[1] : acc[0]) });
  }
  function makeTank(acc, frame) {
    const w = 1, d = 2.6, h = 26;
    const water = (u, j, lit) => { if (j < 3 || j > h - 3 || u < .08) return lit ? H[3] : H[1]; const t = j / h; const bub = ((Math.floor(u * 9) * 5 + j * 3 + frame * 7) % 23) === 0;
      return bub ? PAL.glass[2] : t > .66 ? acc[1] : t > .33 ? acc[0] : PAL.glass[0]; };
    return box(w, d, h, { left: (u, j) => water(u, j, true), right: (u, j) => water(u, j, false), top: (gx, gy) => (gx < .1 || gy < .1 || gx > w - .1 || gy > d - .1) ? H[5] : acc[1] });
  }
  function makeEasel(art) {
    const w = .24, d = 1.5, h = 28, pal = art;
    return box(w, d, h, {
      left: (u, j) => j < 2 ? H[1] : H[3], top: () => H[5],
      right: (u, j) => { if (u > .12 && u < d - .12 && j > 6 && j < h - 5) { const bx = Math.floor((u - .12) / .46), by = Math.floor((j - 6) / 8); return ((bx + by * 2) % 2 === 0) ? pal[(bx + by) % pal.length] : pal[(bx + by + 2) % pal.length]; } return (j < 2) ? H[0] : H[2]; },
    });
  }
  function makeHolo(acc) {
    return box(1.3, 1.3, 9, { left: (u, j) => j > 6 ? acc[2] : H[3], right: (u, j) => j > 6 ? acc[1] : H[1], top: (gx, gy) => { const r = Math.hypot(gx - .65, gy - .65); return r < .4 ? acc[0] : r < .5 ? acc[1] : H[4]; } });
  }
  function makePlant(acc) {
    return box(.8, .8, 9, { pad: 22, left: (u, j) => j < 2 ? H[1] : j > 6 ? H[5] : H[3], right: (u, j) => j > 6 ? H[4] : H[1], top: () => '#2a1f3f',
      extra: (x, g) => {
        const cx = Math.round(g.ax + (g.w - g.d) * X / 2), cy = Math.round(g.ay - g.h + (g.w + g.d) * Y / 2) - 1;
        x.fillStyle = '#3a8a4a'; x.fillRect(cx, cy - 8, 1, 8);                                                       /* stem */
        const lobes = [[-6, -13, 7], [6, -14, 7], [0, -20, 8], [0, -10, 6]];
        for (let yy = -30; yy < 0; yy++) for (let xx = -16; xx <= 16; xx++) {
          let hit = null; for (const [lx, ly, r] of lobes) { const dx = xx - lx, dy = yy - ly - 0; if (dx * dx + dy * dy * 1.15 <= r * r) { hit = [dx, dy, r]; break; } }
          if (!hit) continue; const l = (hit[0] + hit[1]) / hit[2];
          x.fillStyle = l < -.55 ? acc[2] : l < .15 ? acc[1] : l < .7 ? '#1f9d6b' : acc[0]; x.fillRect(cx + xx, cy + yy, 1, 1);
        }
        x.fillStyle = '#f472b6'; [[-7, -15], [7, -17], [1, -22]].forEach(([dx, dy]) => { x.fillRect(cx + dx, cy + dy, 2, 2); x.fillStyle = '#fde68a'; x.fillRect(cx + dx, cy + dy, 1, 1); x.fillStyle = '#f472b6'; });
      } });
  }

  /* ---- astronauts ---- */
  const UP = {
    front: ['   hhhhhh   ', '  hhhhhhhH  ', ' hhvvvvvvhH ', ' hhvVVvvvhH ', ' hhvvvvvvhH ', '  hhvvvvhHH ', '   HhhhhHH  ', '  bbbbbbbb  ', ' pbbbeebbbp ', 'gpbbbeebbbpg', 'gBbbbbbbbbBg', ' BBbbbbbbBB ', '  aaaaaaaa  '],
    back:  ['   hhhhhh   ', '  hhhhhhhH  ', ' hhhhhhhhhH ', ' hhhhhhhhhH ', ' hhhhhhhhhH ', '  hhhhhhHH  ', '   HhhhhHH  ', '  bbbbbbbb  ', ' bppppppppb ', 'gbppPPPPppbg', 'gBppPaaPppBg', ' BBppppppBB ', '  aaaaaaaa  '],
  };
  const LEGS = { idle: ['  bbb  bbb  ', '  bbb  bbb  ', '  kkk  kkk  ', '  kkk  kkk  '], a: ['  bbb  bbb  ', '  bbb  kkk  ', '  kkk  kkk  ', '  kkk       '], b: ['  bbb  bbb  ', '  kkk  bbb  ', '  kkk  kkk  ', '       kkk  '] };
  function astro(suit, view, frame) {
    const s = SUITS[suit], rows = UP[view].concat(LEGS[frame]), c = mk(14, 19), x = c.getContext('2d');
    rows.forEach((row, ry) => { for (let rx = 0; rx < 12; rx++) { const ch = row[rx]; if (ch === ' ') continue; x.fillStyle = s[ch]; x.fillRect(rx + 1, ry + 1, 1, 1); } });
    outline(c, PAL.ink); return { c, ax: 7, ay: 18 };
  }
  function crewSet(suit) { const o = {}; ['front', 'back'].forEach(v => { o[v] = {}; ['idle', 'a', 'b'].forEach(f => { o[v][f] = astro(suit, v, f); }); }); return o; }

  window.GameKit = { X, Y, PAL, SUITS, hex, mk, outline, box, makeConsole, makeLocker, makeCrate, makeBench, makeTank, makeEasel, makeHolo, makePlant, astro, crewSet };
})();
