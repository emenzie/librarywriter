import { Framebuffer, c, mulberry32 } from '../../pixel/engine';

/* A bright, minimal palette: warm whites, pale oak, matte black, and greens. */
export const WHITE = ['#fdfcfa', '#f6f3ee', '#ece8e1', '#dfd9cf', '#cfc8bc', '#b9b1a4'];
export const OAK = ['#f0dcb8', '#e6cfa6', '#dcc093', '#cfae7e', '#bd9a6a', '#a8845a', '#8e6c46'];
export const STEEL = ['#1c1c20', '#26262b', '#34343a', '#4a4a52', '#6a6a74'];
export const LEAF = ['#24492e', '#2f5e3a', '#3f7a4a', '#559456', '#72b06a', '#9ccc8a'];
export const SOFT = {
  mustard: '#e0ae46',
  mustardDk: '#c08d2c',
  sage: '#a7bfa0',
  sageDk: '#8aa583',
  terra: '#cc7656',
  terraDk: '#a85a3e',
  blush: '#e4b7aa',
  navy: '#3e5272',
  linen: '#efe8da',
};

/** Wide pale-oak planks running across, with staggered joints. */
export function oakFloor(fb: Framebuffer, y0: number, plankH = 9, seed = 41) {
  if (y0 >= fb.h) return;
  const r = mulberry32(seed);
  for (let py = y0, row = 0; py < fb.h; py += plankH, row++) {
    const tone = r() < 0.35 ? 1 : 0;
    const base = OAK[1 + tone];
    const grain = OAK[2 + tone];
    const ph = r() * 50;
    for (let y = py; y < Math.min(fb.h, py + plankH); y++) {
      for (let x = 0; x < fb.w; x++) {
        const g = Math.sin(x / 23 + ph + Math.sin(x / 61 + y / 3) * 1.6);
        fb.set(x, y, c(g > 0.93 ? grain : base));
      }
    }
    fb.rect(0, py, fb.w, 1, OAK[3]);
    for (let x = Math.floor(r() * 90); x < fb.w; x += 110 + Math.floor(r() * 90)) fb.rect(x, py, 1, plankH, OAK[3]);
  }
  fb.rect(0, y0, fb.w, 1, OAK[4]);
}

/** A white wall with a soft skirting board at its foot. */
export function whiteWall(fb: Framebuffer, floorY: number) {
  fb.vgrad(0, 0, fb.w, Math.max(1, Math.min(fb.h, floorY)), [WHITE[1], WHITE[1], WHITE[2]]);
  if (floorY < fb.h) {
    fb.rect(0, floorY - 5, fb.w, 5, WHITE[0]);
    fb.rect(0, floorY - 5, fb.w, 1, WHITE[3]);
    fb.rect(0, floorY - 1, fb.w, 1, WHITE[3]);
  }
}

/** Ceiling strip with flush downlights. */
export function ceiling(fb: Framebuffer, h: number, every = 120) {
  fb.rect(0, 0, fb.w, h, WHITE[0]);
  fb.rect(0, h, fb.w, 1, WHITE[3]);
  fb.rect(0, h + 1, fb.w, 1, WHITE[2]);
  for (let x = every / 2; x < fb.w; x += every) {
    fb.rect(x - 4, h - 2, 9, 2, WHITE[3]);
    fb.rect(x - 3, h - 1, 7, 1, '#fffbe8');
  }
}

/** Thin matte-black steel frame: outer frame, mullions every `cols`, transoms at the given y offsets. */
export function steelFrame(
  fb: Framebuffer,
  x: number,
  y: number,
  w: number,
  h: number,
  cols: number,
  transoms: number[] = [],
  t = 3,
) {
  fb.rect(x - t, y - t, w + t * 2, t, STEEL[1]);
  fb.rect(x - t, y + h, w + t * 2, t, STEEL[1]);
  fb.rect(x - t, y - t, t, h + t * 2, STEEL[1]);
  fb.rect(x + w, y - t, t, h + t * 2, STEEL[1]);
  fb.rect(x - t, y - t, w + t * 2, 1, STEEL[3]);
  for (let i = 1; i < cols; i++) {
    const mx = Math.round(x + (w * i) / cols) - 1;
    fb.rect(mx, y, 2, h, STEEL[1]);
    fb.rect(mx, y, 1, h, STEEL[2]);
  }
  for (const ty of transoms) {
    fb.rect(x, y + ty - 1, w, 2, STEEL[1]);
    fb.rect(x, y + ty - 1, w, 1, STEEL[2]);
  }
}

/** A sheer white linen curtain, gathered in soft folds. */
export function sheer(fb: Framebuffer, x: number, y: number, w: number, h: number) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const fold = Math.sin((xx - x) * 0.9 + Math.sin(yy / 40) * 0.6);
      fb.set(xx, yy, c(fold > 0.55 ? WHITE[0] : fold > -0.4 ? WHITE[1] : WHITE[3]));
    }
  }
  fb.rect(x - 2, y - 3, w + 4, 2, STEEL[2]); // rail
}

/** A plain pot: (cx, base) bottom centre. */
export function pot(fb: Framebuffer, cx: number, base: number, w: number, h: number, col: string, shade: string, rim?: string) {
  const top = base - h;
  for (let yy = 0; yy < h; yy++) {
    const inset = Math.round((yy / h) * w * 0.12);
    const x0 = Math.round(cx - w / 2) + inset;
    const ww = w - inset * 2;
    fb.rect(x0, top + yy, ww, 1, col);
    fb.rect(x0 + ww - Math.max(2, Math.round(ww * 0.22)), top + yy, Math.max(2, Math.round(ww * 0.22)), 1, shade);
    fb.set(x0 + 1, top + yy, c(WHITE[0]));
  }
  if (rim) fb.rect(Math.round(cx - w / 2) - 1, top, w + 2, Math.max(2, Math.round(h * 0.12)), rim);
}

/** A soft floor shadow (dithered darkening). */
export function shadow(fb: Framebuffer, cx: number, cy: number, rx: number, ry: number, k = 0.92) {
  const d = fb.image.data;
  for (let yy = -ry; yy <= ry; yy++) {
    const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (yy * yy) / (ry * ry || 1))));
    for (let xx = -span; xx <= span; xx++) {
      const x = Math.round(cx + xx);
      const y = Math.round(cy + yy);
      if (x < 0 || y < 0 || x >= fb.w || y >= fb.h) continue;
      const i = (y * fb.w + x) * 4;
      d[i] *= k;
      d[i + 1] *= k;
      d[i + 2] *= k;
    }
  }
}

function leaf(fb: Framebuffer, x: number, y: number, ang: number, len: number, wid: number, cols: string[]) {
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  for (let t = 0; t <= len; t += 0.5) {
    const f = t / len;
    const half = wid * Math.sin(Math.PI * Math.min(1, f * 1.08)) * (f < 0.15 ? f / 0.15 : 1);
    for (let o = -half; o <= half; o += 0.5) {
      const px = Math.round(x + dx * t - dy * o);
      const py = Math.round(y + dy * t + dx * o);
      const lit = o < -half * 0.2 ? cols[2] : o > half * 0.5 ? cols[0] : cols[1];
      fb.set(px, py, c(Math.abs(o) < 0.5 && f > 0.1 ? cols[3] : lit));
    }
  }
}

/** Fiddle-leaf fig in a white pot. size ~ total height in px. */
export function fiddleFig(fb: Framebuffer, cx: number, base: number, size: number, seed = 3) {
  const r = mulberry32(seed);
  const potH = Math.round(size * 0.18);
  const potW = Math.round(size * 0.2);
  shadow(fb, cx + 4, base, Math.round(potW * 0.8), Math.max(2, Math.round(potW * 0.15)));
  // trunk
  const trunkTop = base - potH - Math.round(size * 0.45);
  for (let y = trunkTop; y < base - potH; y++) fb.rect(Math.round(cx + Math.sin((y - trunkTop) / 14) * 2), y, 2, 1, '#7a5c40');
  // big violin-shaped leaves clustered up the top
  const n = Math.round(size / 7);
  for (let i = 0; i < n; i++) {
    const f = i / n;
    const ly = trunkTop - Math.round(size * 0.32 * (1 - f)) + Math.round(r() * 8);
    const lx = cx + Math.round((r() - 0.5) * size * 0.32);
    const ang = -Math.PI / 2 + (lx < cx ? -1 : 1) * (0.5 + r() * 0.9);
    const len = size * (0.11 + r() * 0.05);
    leaf(
      fb,
      lx,
      ly,
      ang,
      len,
      len * 0.42,
      r() < 0.4 ? [LEAF[0], LEAF[1], LEAF[3], LEAF[2]] : [LEAF[1], LEAF[2], LEAF[4], LEAF[3]],
    );
  }
  for (let i = 0; i < 5; i++) {
    const ly = trunkTop + Math.round(i * size * 0.06);
    leaf(fb, cx + 1, ly, -Math.PI / 2 + (i % 2 ? 0.9 : -0.9), size * 0.1, size * 0.04, [LEAF[1], LEAF[2], LEAF[4], LEAF[3]]);
  }
  pot(fb, cx, base, potW, potH, WHITE[1], WHITE[3], WHITE[0]);
}

/** Snake plant: upright striped blades in a terracotta pot. */
export function snakePlant(fb: Framebuffer, cx: number, base: number, size: number, seed = 5) {
  const r = mulberry32(seed);
  const potH = Math.round(size * 0.28);
  const potW = Math.round(size * 0.34);
  shadow(fb, cx + 3, base, Math.round(potW * 0.8), Math.max(2, Math.round(potW * 0.15)));
  for (let i = 0; i < 9; i++) {
    const bx = cx + Math.round((i - 4) * potW * 0.09);
    const h = size * (0.45 + r() * 0.3);
    const lean = (i - 4) * 0.05 + (r() - 0.5) * 0.08;
    const w = Math.max(2, Math.round(size * 0.05));
    for (let t = 0; t < h; t++) {
      const f = t / h;
      const ww = Math.max(1, Math.round(w * (f > 0.75 ? (1 - f) * 4 : 1)));
      const x = Math.round(bx + lean * t);
      const y = Math.round(base - potH - t);
      for (let k = 0; k < ww; k++) {
        const stripe = (t + i * 3) % 7 < 2;
        fb.set(x + k, y, c(k === 0 && ww > 1 ? '#c8c26a' : stripe ? LEAF[0] : LEAF[2]));
      }
    }
  }
  pot(fb, cx, base, potW, potH, SOFT.terra, SOFT.terraDk);
}

/** Monstera: heart-shaped leaves with slits cut in from the edge, on arching stems. */
export function monstera(fb: Framebuffer, cx: number, base: number, size: number, seed = 9) {
  const r = mulberry32(seed);
  const potH = Math.round(size * 0.22);
  const potW = Math.round(size * 0.3);
  shadow(fb, cx + 4, base, Math.round(potW * 0.9), Math.max(2, Math.round(potW * 0.15)));
  const leaves = [
    { a: -2.5, l: 0.55 },
    { a: -2.05, l: 0.72 },
    { a: -1.65, l: 0.8 },
    { a: -1.25, l: 0.7 },
    { a: -0.8, l: 0.58 },
    { a: -1.9, l: 0.42 },
    { a: -1.0, l: 0.4 },
  ];
  for (const lf of leaves) {
    const ang = lf.a + (r() - 0.5) * 0.15;
    const stem = size * lf.l;
    const sx = cx;
    const sy = base - potH;
    const ex = sx + Math.cos(ang) * stem;
    const ey = sy + Math.sin(ang) * stem;
    // arching stem
    for (let k = 0; k <= 1; k += 0.02) {
      const px = sx + (ex - sx) * k;
      const py = sy + (ey - sy) * k - Math.sin(k * Math.PI) * stem * 0.12;
      fb.rect(Math.round(px), Math.round(py), 1, 2, LEAF[1]);
    }
    // the leaf hangs from the stem tip, facing the viewer, tilted outward
    const lr = Math.round(size * (0.15 + r() * 0.04));
    const tilt = Math.cos(ang) * 0.6;
    const slits = 3;
    for (let yy = -lr; yy <= lr; yy++) {
      for (let xx = -lr; xx <= lr; xx++) {
        // rotate into leaf space: v runs from the stem (top) to the tip (bottom)
        const u = xx * Math.cos(tilt) + yy * Math.sin(tilt);
        const v = -xx * Math.sin(tilt) + yy * Math.cos(tilt);
        const nv = v / lr; // -1 .. 1
        const halfW = lr * 0.95 * Math.sqrt(Math.max(0, 1 - nv * nv)) * (nv < -0.6 ? 0.8 + (nv + 1) * 0.5 : 1);
        if (Math.abs(u) > halfW) continue;
        if (nv < -0.82 && Math.abs(u) < lr * 0.18) continue; // heart notch at the stem
        // slits run from the edge in towards the midrib
        const edge = Math.abs(u) / Math.max(1, halfW);
        let cut = false;
        for (let k = 1; k <= slits; k++) {
          const sv = -0.55 + k * 0.42 + (u > 0 ? 0.08 : 0);
          if (Math.abs(nv - sv - edge * 0.25) < 0.07 && edge > 0.35) cut = true;
        }
        if (cut) continue;
        const col = Math.abs(u) < 0.8 ? LEAF[1] : u < 0 ? (nv < 0 ? LEAF[4] : LEAF[3]) : nv < 0 ? LEAF[3] : LEAF[2];
        fb.set(Math.round(ex + xx), Math.round(ey + lr * 0.8 + yy), c(col));
      }
    }
  }
  pot(fb, cx, base, potW, potH, WHITE[2], WHITE[4], WHITE[0]);
}

/** Opal-glass globe pendant on a black cord. */
export function pendant(fb: Framebuffer, x: number, top: number, len: number, r: number) {
  fb.rect(x - 3, top, 7, 2, STEEL[1]);
  fb.rect(x, top, 1, len, STEEL[1]);
  fb.rect(x - 2, top + len, 5, 3, STEEL[2]);
  const cy = top + len + 2 + r;
  fb.ellipse(x, cy, r, r, '#f2f0ea');
  fb.ellipse(x - Math.round(r * 0.2), cy - Math.round(r * 0.15), Math.round(r * 0.72), Math.round(r * 0.72), '#fbfaf6');
  fb.ellipse(
    x - Math.round(r * 0.35),
    cy - Math.round(r * 0.35),
    Math.max(1, Math.round(r * 0.25)),
    Math.max(1, Math.round(r * 0.25)),
    '#ffffff',
  );
  fb.rect(x - r + 1, cy + Math.round(r * 0.55), r * 2 - 1, 1, '#e2ddd2');
  return { x, y: cy };
}
