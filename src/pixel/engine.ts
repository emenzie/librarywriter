/**
 * A tiny 16-bit-style software renderer: a packed RGBA framebuffer with
 * ordered (Bayer) dithering for gradients and posterised lighting.
 */

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** Threshold in [0,1) for the pixel at (x, y). */
export const bayer = (x: number, y: number) => (BAYER[y & 3][x & 3] + 0.5) / 16;

export type RGB = [number, number, number];

export function hex(h: string): RGB {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const pack = ([r, g, b]: RGB) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;

/** Cache of packed colours by hex string. */
const cache = new Map<string, number>();
export function c(h: string): number {
  let v = cache.get(h);
  if (v === undefined) {
    v = pack(hex(h));
    cache.set(h, v);
  }
  return v;
}

export class Framebuffer {
  readonly w: number;
  readonly h: number;
  readonly image: ImageData;
  readonly px: Uint32Array;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.image = new ImageData(w, h);
    this.px = new Uint32Array(this.image.data.buffer);
  }

  copyFrom(other: Framebuffer) {
    this.px.set(other.px);
  }

  set(x: number, y: number, col: number) {
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[y * this.w + x] = col;
  }

  get(x: number, y: number): number {
    return this.px[(y | 0) * this.w + (x | 0)];
  }

  rect(x: number, y: number, w: number, h: number, col: number | string) {
    const v = typeof col === 'string' ? c(col) : col;
    const x0 = Math.max(0, x | 0);
    const y0 = Math.max(0, y | 0);
    const x1 = Math.min(this.w, (x + w) | 0);
    const y1 = Math.min(this.h, (y + h) | 0);
    for (let yy = y0; yy < y1; yy++) {
      this.px.fill(v, yy * this.w + x0, yy * this.w + x1);
    }
  }

  /** Vertical gradient across a list of colours, dithered between neighbours. */
  vgrad(x: number, y: number, w: number, h: number, cols: string[]) {
    const packed = cols.map(c);
    const n = packed.length - 1;
    for (let yy = 0; yy < h; yy++) {
      const t = (yy / Math.max(1, h - 1)) * n;
      const i = Math.min(n - 1, Math.floor(t));
      const f = t - i;
      for (let xx = 0; xx < w; xx++) {
        const col = f > bayer(x + xx, y + yy) ? packed[i + 1] : packed[i];
        this.set(x + xx, y + yy, col);
      }
    }
  }

  /** Horizontal gradient, as vgrad. */
  hgrad(x: number, y: number, w: number, h: number, cols: string[]) {
    const packed = cols.map(c);
    const n = packed.length - 1;
    for (let xx = 0; xx < w; xx++) {
      const t = (xx / Math.max(1, w - 1)) * n;
      const i = Math.min(n - 1, Math.floor(t));
      const f = t - i;
      for (let yy = 0; yy < h; yy++) {
        const col = f > bayer(x + xx, y + yy) ? packed[i + 1] : packed[i];
        this.set(x + xx, y + yy, col);
      }
    }
  }

  /** Two-colour 50% (or any ratio) dither fill. */
  dither(x: number, y: number, w: number, h: number, a: string, b: string, ratio = 0.5) {
    const ca = c(a);
    const cb = c(b);
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) this.set(xx, yy, ratio > bayer(xx, yy) ? cb : ca);
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, col: number | string) {
    const v = typeof col === 'string' ? c(col) : col;
    for (let yy = -ry; yy <= ry; yy++) {
      const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (yy * yy) / (ry * ry || 1))));
      for (let xx = -span; xx <= span; xx++) this.set(cx + xx, cy + yy, v);
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, col: number | string) {
    const v = typeof col === 'string' ? c(col) : col;
    x0 |= 0;
    y0 |= 0;
    x1 |= 0;
    y1 |= 0;
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, v);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  /** Outline of a rectangle. */
  frame(x: number, y: number, w: number, h: number, col: string) {
    this.rect(x, y, w, 1, col);
    this.rect(x, y + h - 1, w, 1, col);
    this.rect(x, y, 1, h, col);
    this.rect(x + w - 1, y, 1, h, col);
  }

  /** Raised bevel: light top/left, dark bottom/right. */
  bevel(x: number, y: number, w: number, h: number, light: string, dark: string) {
    this.rect(x, y, w, 1, light);
    this.rect(x, y, 1, h, light);
    this.rect(x, y + h - 1, w, 1, dark);
    this.rect(x + w - 1, y, 1, h, dark);
  }

  /**
   * Additive light with posterised, dithered falloff. `levels` keeps it chunky.
   * strength ~0..1, colour is the light tint.
   */
  light(cx: number, cy: number, r: number, tint: string, strength: number, levels = 10) {
    const [tr, tg, tb] = hex(tint);
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + r));
    const data = this.image.data;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d >= 1) continue;
        const f = (1 - d) * (1 - d) * strength * levels;
        const lvl = Math.floor(f + bayer(x, y)) / levels;
        if (lvl <= 0) continue;
        const i = (y * this.w + x) * 4;
        data[i] = Math.min(255, data[i] + tr * lvl);
        data[i + 1] = Math.min(255, data[i + 1] + tg * lvl);
        data[i + 2] = Math.min(255, data[i + 2] + tb * lvl);
      }
    }
  }

  /** Darken toward the edges, posterised. */
  vignette(strength: number, levels = 8) {
    const data = this.image.data;
    const cx = this.w / 2;
    const cy = this.h * 0.45;
    const maxD = Math.hypot(cx, cy) * 1.05;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const d = Math.hypot(x - cx, (y - cy) * 1.25) / maxD;
        const f = Math.max(0, d - 0.45) / 0.55;
        const lvl = Math.floor(f * strength * levels + bayer(x, y)) / levels;
        if (lvl <= 0) continue;
        const k = 1 - Math.min(0.85, lvl);
        const i = (y * this.w + x) * 4;
        data[i] *= k;
        data[i + 1] *= k;
        data[i + 2] *= k;
      }
    }
  }

  /** Draw a 1-bit sprite given as rows of '#' / '.' characters. */
  sprite(x: number, y: number, rows: string[], col: string, alpha = 1) {
    const v = c(col);
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== '.' && alpha > bayer(x + i, y + j)) this.set(x + i, y + j, v);
      }
    });
  }
}

/** Deterministic PRNG so the scene is identical every load. */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
