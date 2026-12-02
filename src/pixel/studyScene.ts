import { Framebuffer, c, mulberry32 } from './engine';

export const SCENE_W = 480;
export const SCENE_H = 270;

/* ---------- Palette ---------- */
const WOOD = ['#120904', '#1e0f07', '#2c170b', '#3e2211', '#553018', '#704020', '#8e562c'];
const GOLD = ['#4a3410', '#7a5a1c', '#b08a34', '#e0bf62', '#f6e2a0'];
const NIGHT = ['#080a22', '#10143a', '#1a2054', '#262f72', '#36438e'];
const SNOW = ['#5a6aa8', '#8a9ad0', '#c4d0f0', '#eef4ff'];
const PINE = ['#0a0f26', '#121a3c', '#1c2752'];
const LEATHER = ['#2a0d08', '#46160d', '#662414', '#88361e', '#a84e2c'];
const RUG = ['#0e1230', '#161d48', '#202a62', '#2e3a80'];
const MARBLE = ['#3a3530', '#4e4842', '#655e56', '#7e766c', '#9a9286'];
const CREAM = ['#a08a60', '#cdb88a', '#eadcb4'];
const BOOKS = [
  '#6a1a14', '#8a2c1a', '#1c2a5a', '#2c3e80', '#1c3a24', '#2c5234',
  '#553018', '#7a4a22', '#9c7a3a', '#3e2240', '#5a2a1e', '#24304a',
];

/* ---------- Regions (also used for the clickable hotspots) ---------- */
export const REGIONS = {
  bookshelves: { x: 0, y: 4, w: 126, h: 206 },
  desk: { x: 284, y: 120, w: 108, h: 92 },
  phonograph: { x: 414, y: 82, w: 64, h: 130 },
  painting: { x: 156, y: 34, w: 64, h: 54 },
  fire: { x: 158, y: 150, w: 60, h: 58 },
} as const;

const WIN = { x: 262, y: 20, w: 144, h: 148 };
const FIRE = { x: 166, y: 166, w: 44, h: 38 };
const FLOOR_Y = 208;

/** Pixels where snow is allowed to fall (glass only). */
export const windowMask = new Uint8Array(SCENE_W * SCENE_H);
/** The window as first painted; anything drawn over the glass later is indoors, so no snow there. */
let glassSnapshot: Uint32Array | null = null;

function clipMaskToVisibleGlass(fb: Framebuffer, mask: Uint8Array, snap: Uint32Array) {
  for (let i = 0; i < mask.length; i++) if (mask[i] && fb.px[i] !== snap[i]) mask[i] = 0;
}

/* ---------- Static background ---------- */

function drawWalls(fb: Framebuffer) {
  // upper wall: dark vertical boards
  fb.vgrad(0, 0, SCENE_W, 150, [WOOD[1], WOOD[2], WOOD[2]]);
  for (let x = 0; x < SCENE_W; x += 20) {
    fb.rect(x, 8, 1, 142, WOOD[0]);
    fb.rect(x + 1, 8, 1, 142, WOOD[3]);
  }
  // crown moulding
  fb.rect(0, 0, SCENE_W, 6, WOOD[3]);
  fb.rect(0, 6, SCENE_W, 1, WOOD[5]);
  fb.rect(0, 7, SCENE_W, 2, WOOD[0]);
  for (let x = 2; x < SCENE_W; x += 6) fb.rect(x, 2, 2, 2, WOOD[4]);
  // chair rail + wainscot panels
  fb.rect(0, 148, SCENE_W, 4, WOOD[4]);
  fb.rect(0, 148, SCENE_W, 1, WOOD[5]);
  fb.rect(0, 152, SCENE_W, 1, WOOD[0]);
  fb.rect(0, 153, SCENE_W, FLOOR_Y - 153, WOOD[2]);
  for (let x = 4; x < SCENE_W; x += 40) {
    fb.rect(x + 1, 160, 32, 38, WOOD[3]);
    fb.bevel(x, 159, 34, 40, WOOD[1], WOOD[4]);
  }
  fb.rect(0, FLOOR_Y - 6, SCENE_W, 6, WOOD[1]);
  fb.rect(0, FLOOR_Y - 6, SCENE_W, 1, WOOD[3]);
}

function drawFloor(fb: Framebuffer) {
  fb.vgrad(0, FLOOR_Y, SCENE_W, SCENE_H - FLOOR_Y, [WOOD[3], WOOD[2], WOOD[1]]);
  const rand = mulberry32(3);
  for (let y = FLOOR_Y + 5; y < SCENE_H; y += 6) {
    fb.rect(0, y, SCENE_W, 1, WOOD[1]);
    const off = Math.floor(rand() * 40);
    for (let x = off; x < SCENE_W; x += 44 + Math.floor(rand() * 20)) fb.rect(x, y - 5, 1, 5, WOOD[1]);
  }
  // rug (trapezoid)
  for (let y = FLOOR_Y + 4; y < SCENE_H; y++) {
    const t = (y - FLOOR_Y - 4) / (SCENE_H - FLOOR_Y - 4);
    const x0 = Math.round(118 - t * 70);
    const x1 = Math.round(398 + t * 70);
    for (let x = x0; x <= x1; x++) {
      const edge = Math.min(x - x0, x1 - x, y - FLOOR_Y - 4);
      let col: string;
      if (edge < 2) col = RUG[0];
      else if (edge < 4) col = GOLD[1];
      else if (edge < 8) col = RUG[1];
      else if (edge < 9) col = GOLD[2];
      else {
        // repeating medallion pattern
        const px = (x + Math.floor(y / 2)) % 12;
        const py = y % 8;
        const diamond = Math.abs(px - 6) + Math.abs(py - 4) * 1.5;
        col = diamond < 2 ? GOLD[1] : diamond < 4 ? RUG[3] : (x + y) % 2 ? RUG[2] : RUG[1];
      }
      fb.set(x, y, c(col));
    }
  }
}

function drawBookshelves(fb: Framebuffer) {
  const { x: X, y: Y, w: W, h: H } = REGIONS.bookshelves;
  fb.rect(X, Y, W, H, WOOD[2]);
  // cornice
  fb.rect(X, Y, W, 6, WOOD[4]);
  fb.rect(X, Y, W, 1, WOOD[5]);
  fb.rect(X, Y + 6, W, 1, GOLD[2]);
  const bays = [
    { x: 4, w: 56 },
    { x: 66, w: 56 },
  ];
  const rand = mulberry32(11);
  for (const bay of bays) {
    const bx = X + bay.x;
    fb.rect(bx, Y + 10, bay.w, H - 16, WOOD[0]);
    for (let s = 0; s < 7; s++) {
      const floorY = Y + 10 + (s + 1) * 27;
      let x = bx + 1;
      const isLanternShelf = bay.x === 66 && s === 2;
      while (x < bx + bay.w - 3) {
        if (isLanternShelf && x > bx + 18 && x < bx + 36) {
          x = bx + 36;
          continue;
        }
        const r = rand();
        if (r < 0.06) {
          // a short stack of books lying flat
          const sw = 12 + Math.floor(rand() * 4);
          if (x + sw > bx + bay.w - 1) break;
          for (let k = 0; k < 3; k++) {
            const col = BOOKS[Math.floor(rand() * BOOKS.length)];
            fb.rect(x, floorY - 4 * (k + 1), sw - k, 4, col);
            fb.rect(x, floorY - 4 * (k + 1), sw - k, 1, CREAM[0]);
          }
          x += sw + 1;
          continue;
        }
        if (r < 0.1) {
          x += 2 + Math.floor(rand() * 3);
          continue;
        }
        const w = 3 + Math.floor(rand() * 3);
        if (x + w > bx + bay.w - 1) break;
        const h = 15 + Math.floor(rand() * 8);
        const col = BOOKS[Math.floor(rand() * BOOKS.length)];
        fb.rect(x, floorY - h, w, h, col);
        fb.rect(x, floorY - h, 1, h, shade(col, 1.35));
        fb.rect(x + w - 1, floorY - h, 1, h, shade(col, 0.6));
        if (rand() < 0.7) {
          fb.rect(x, floorY - h + 2, w, 1, GOLD[2]);
          fb.rect(x, floorY - 4, w, 1, GOLD[1]);
        }
        x += w;
      }
      // shelf board
      fb.rect(bx - 1, floorY, bay.w + 2, 3, WOOD[4]);
      fb.rect(bx - 1, floorY, bay.w + 2, 1, WOOD[5]);
      fb.rect(bx, floorY + 3, bay.w, 1, WOOD[0]);
    }
  }
  // pilasters
  for (const px of [X, X + 61, X + W - 4]) {
    fb.rect(px, Y + 7, 4, H - 7, WOOD[3]);
    fb.rect(px, Y + 7, 1, H - 7, WOOD[5]);
  }
  // lantern on a shelf
  const lx = X + 66 + 22;
  const ly = Y + 10 + 3 * 27;
  fb.rect(lx, ly - 18, 10, 16, GOLD[1]);
  fb.rect(lx + 1, ly - 16, 8, 12, '#ffd060');
  fb.rect(lx + 3, ly - 14, 4, 8, '#fff2b0');
  fb.rect(lx - 1, ly - 20, 12, 2, GOLD[2]);
  fb.rect(lx + 4, ly - 23, 2, 3, GOLD[2]);
  fb.rect(lx, ly - 2, 10, 2, GOLD[2]);
  // base plinth
  fb.rect(X, Y + H - 6, W, 6, WOOD[1]);
  fb.rect(X, Y + H - 6, W, 1, WOOD[4]);
}

function shade(hexCol: string, k: number): string {
  const n = parseInt(hexCol.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * k));
  const b = Math.min(255, Math.round((n & 255) * k));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

function drawWindow(fb: Framebuffer) {
  const { x, y, w, h } = WIN;
  // outside: sky
  fb.vgrad(x, y, w, h, [NIGHT[0], NIGHT[1], NIGHT[2], NIGHT[3]]);
  // distant town lights on the horizon
  const rand = mulberry32(5);
  const hz = y + 92;
  fb.rect(x, hz, w, 6, NIGHT[1]);
  for (let i = 0; i < 9; i++) {
    const bx = x + 8 + Math.floor(rand() * (w - 20));
    const bh = 4 + Math.floor(rand() * 9);
    fb.rect(bx, hz - bh + 4, 5 + Math.floor(rand() * 5), bh, NIGHT[1]);
  }
  for (let i = 0; i < 22; i++) {
    fb.set(x + Math.floor(rand() * w), hz - 2 + Math.floor(rand() * 7), c(rand() < 0.5 ? '#ffcf6a' : '#ffe9a8'));
  }
  // snowy ground
  fb.vgrad(x, hz + 6, w, y + h - hz - 6, [SNOW[1], SNOW[2], SNOW[2]]);
  // pines
  const pines = [
    [x + 6, 62], [x + 26, 48], [x + 104, 58], [x + 126, 70], [x + 60, 34], [x + 82, 40],
  ];
  for (const [px, ph] of pines) {
    const base = y + h - 6;
    for (let j = 0; j < ph; j++) {
      const half = Math.floor((j / ph) * (ph * 0.32)) + 1;
      const yy = base - ph + j;
      const tier = j % 9;
      const hw = half - (tier < 2 ? 2 : 0);
      for (let i = -hw; i <= hw; i++) {
        const snowy = tier < 3 && i < 0;
        fb.set(px + i, yy, c(snowy ? SNOW[2] : i > hw / 2 ? PINE[0] : i < -hw / 2 ? PINE[2] : PINE[1]));
      }
    }
    fb.rect(px - 1, base, 3, 4, PINE[0]);
  }
  // glass mask
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) windowMask[yy * SCENE_W + xx] = 1;
  glassSnapshot = fb.px.slice();
  // frame & mullions
  const mull = (mx: number, my: number, mw: number, mh: number) => {
    fb.rect(mx, my, mw, mh, WOOD[1]);
    for (let yy = my; yy < my + mh; yy++) for (let xx = mx; xx < mx + mw; xx++) windowMask[yy * SCENE_W + xx] = 0;
  };
  for (let i = 0; i <= 4; i++) mull(x + Math.round((i * w) / 4) - 1, y, 3, h);
  for (let j = 0; j <= 4; j++) mull(x, y + Math.round((j * h) / 4) - 1, w, 3);
  // snow banked on the bottom sill
  for (let j = 4; j <= 4; j++) {
    const yy = y + Math.round((j * h) / 4) - 3;
    for (let xx = x; xx < x + w; xx++) if (windowMask[yy * SCENE_W + xx]) fb.set(xx, yy, c(SNOW[3]));
  }
  fb.rect(x - 4, y - 4, w + 8, 4, WOOD[3]);
  fb.rect(x - 4, y + h, w + 8, 5, WOOD[4]);
  fb.rect(x - 4, y + h, w + 8, 1, WOOD[5]);
  fb.rect(x - 4, y - 4, 3, h + 8, WOOD[3]);
  fb.rect(x + w + 1, y - 4, 3, h + 8, WOOD[3]);

  // curtains
  const curtain = (cx: number, dir: 1 | -1) => {
    for (let yy = 12; yy < 176; yy++) {
      const pinch = yy > 96 && yy < 110 ? 5 : 0;
      const width = 20 - pinch + (yy > 110 ? Math.min(6, (yy - 110) >> 3) : 0);
      for (let i = 0; i < width; i++) {
        const fold = (i + (yy >> 5)) % 6;
        const col = fold < 2 ? '#2a2c66' : fold < 4 ? '#1c1d4a' : '#12123a';
        fb.set(cx + i * dir, yy, c(col));
      }
    }
    fb.rect(dir === 1 ? cx : cx - 16, 100, 17, 3, GOLD[2]);
  };
  curtain(WIN.x - 16, 1);
  curtain(WIN.x + WIN.w + 15, -1);
  // rod
  fb.rect(WIN.x - 22, 10, WIN.w + 44, 3, GOLD[2]);
  fb.rect(WIN.x - 22, 10, WIN.w + 44, 1, GOLD[3]);
  fb.rect(WIN.x - 25, 9, 4, 5, GOLD[3]);
  fb.rect(WIN.x + WIN.w + 21, 9, 4, 5, GOLD[3]);
}

function drawFireplace(fb: Framebuffer) {
  const X = 140;
  const W = 96;
  // painting above mantel
  fb.rect(156, 34, 64, 54, GOLD[2]);
  fb.bevel(156, 34, 64, 54, GOLD[4], GOLD[0]);
  fb.rect(160, 38, 56, 46, GOLD[0]);
  fb.vgrad(162, 40, 52, 42, ['#1e2040', '#4a3a4a', '#8a5a3a']);
  for (let xx = 162; xx < 214; xx++) {
    const hy = 66 + Math.round(Math.sin((xx - 162) / 8) * 3);
    fb.rect(xx, hy, 1, 82 - hy, '#1a2416');
    const hy2 = 72 + Math.round(Math.sin((xx - 150) / 6) * 2);
    fb.rect(xx, hy2, 1, 82 - hy2, '#10160c');
  }
  fb.ellipse(198, 52, 3, 3, '#f0d090');

  // surround
  fb.rect(X + 2, 118, W - 4, FLOOR_Y - 118, MARBLE[2]);
  fb.dither(X + 2, 118, W - 4, FLOOR_Y - 118, MARBLE[2], MARBLE[3], 0.25);
  fb.rect(X + 2, 118, 12, FLOOR_Y - 118, MARBLE[1]);
  fb.rect(X + W - 14, 118, 12, FLOOR_Y - 118, MARBLE[1]);
  fb.rect(X + 13, 118, 1, FLOOR_Y - 118, MARBLE[4]);
  fb.rect(X + W - 15, 118, 1, FLOOR_Y - 118, MARBLE[0]);
  fb.line(X + 30, 124, X + 40, 136, MARBLE[0]);
  fb.line(X + 64, 122, X + 58, 134, MARBLE[0]);
  // firebox opening with arched top
  const fx = 160;
  const fw = 56;
  for (let yy = 152; yy < FLOOR_Y; yy++) {
    const arch = yy < 162 ? Math.round(Math.sqrt(Math.max(0, 1 - ((162 - yy) / 10) ** 2)) * (fw / 2)) : fw / 2;
    for (let xx = -arch; xx < arch; xx++) fb.set(fx + fw / 2 + xx, yy, c('#0a0503'));
  }
  for (let yy = 166; yy < FLOOR_Y; yy += 6) {
    for (let xx = fx + 2; xx < fx + fw - 2; xx++) fb.set(xx, yy, c('#24100a'));
    for (let xx = fx + 2 + ((yy / 6) % 2) * 6; xx < fx + fw - 2; xx += 12) fb.rect(xx, yy - 5, 1, 5, '#24100a');
  }
  // mantel shelf
  fb.rect(X - 4, 110, W + 8, 8, WOOD[4]);
  fb.rect(X - 4, 110, W + 8, 1, WOOD[6]);
  fb.rect(X - 2, 117, W + 4, 2, WOOD[1]);
  // hearth
  fb.rect(X - 6, FLOOR_Y - 2, W + 12, 6, MARBLE[1]);
  fb.rect(X - 6, FLOOR_Y - 2, W + 12, 1, MARBLE[4]);
  // andirons
  fb.rect(fx + 6, FLOOR_Y - 10, 3, 9, '#1c1612');
  fb.rect(fx + fw - 9, FLOOR_Y - 10, 3, 9, '#1c1612');
  fb.rect(fx + 5, FLOOR_Y - 13, 5, 3, GOLD[2]);
  fb.rect(fx + fw - 10, FLOOR_Y - 13, 5, 3, GOLD[2]);

  // mantel clock: dark ebony case with brass trim so it reads against the panelling
  const EBONY = ['#0a0503', '#1a0d07', '#2a160c'];
  fb.rect(181, 96, 14, 14, EBONY[1]);
  fb.rect(183, 93, 10, 3, EBONY[1]);
  fb.rect(185, 91, 6, 2, EBONY[1]);
  fb.rect(181, 96, 1, 14, EBONY[2]); // lit left edge
  fb.rect(183, 93, 1, 3, EBONY[2]);
  fb.rect(194, 96, 1, 14, EBONY[0]); // shadowed right edge
  fb.rect(187, 89, 2, 2, GOLD[2]); // brass finial
  fb.ellipse(188, 102, 5, 5, GOLD[2]); // brass bezel
  fb.ellipse(188, 102, 4, 4, CREAM[2]);
  fb.set(188, 98, c(EBONY[0]));
  fb.set(192, 102, c(EBONY[0]));
  fb.set(188, 106, c(EBONY[0]));
  fb.set(184, 102, c(EBONY[0]));
  fb.rect(188, 99, 1, 4, EBONY[0]);
  fb.rect(188, 102, 3, 1, EBONY[0]);
  fb.rect(180, 109, 16, 1, GOLD[2]);
  fb.rect(181, 110, 2, 1, GOLD[1]); // little brass feet
  fb.rect(193, 110, 2, 1, GOLD[1]);
  // candlesticks
  for (const cx of [148, 228]) {
    fb.rect(cx - 3, 108, 7, 2, GOLD[2]);
    fb.rect(cx - 1, 98, 3, 10, GOLD[2]);
    fb.rect(cx - 1, 98, 1, 10, GOLD[3]);
    fb.rect(cx - 1, 88, 3, 10, CREAM[2]);
  }
}

/** Wingback back ≈ 1.2 m, seat ≈ 0.45 m: taller than the desk (≈ 0.78 m) behind. */
const CHAIR_SCALE = 1.45;

function drawArmchair(fb: Framebuffer, x: number, facing: 1 | -1) {
  // Profile wingback chair; x is the back edge. facing 1 = facing right.
  const base = FLOOR_Y + 12;
  const S = CHAIR_SCALE;
  const put = (dx: number, y: number, w: number, h: number, col: string) => {
    const ww = Math.max(1, Math.round(w * S));
    const hh = Math.max(1, Math.round(h * S));
    const top = base - Math.round((base - y) * S);
    const ddx = Math.round(dx * S);
    const sx = facing === 1 ? x + ddx : x - ddx - ww + 1;
    fb.rect(sx, top, ww, hh, col);
  };
  // shadow
  put(-2, base - 1, 40, 3, '#0a0503');
  // back
  put(0, base - 62, 12, 50, LEATHER[2]);
  put(2, base - 64, 8, 2, LEATHER[2]);
  put(0, base - 62, 2, 50, LEATHER[1]);
  put(9, base - 60, 3, 46, LEATHER[3]);
  for (let ty = base - 56; ty < base - 18; ty += 7) put(5, ty, 2, 2, LEATHER[0]);
  // wing
  put(10, base - 52, 6, 18, LEATHER[3]);
  put(15, base - 50, 1, 14, LEATHER[4]);
  // seat
  put(10, base - 22, 24, 7, LEATHER[3]);
  put(10, base - 22, 24, 1, LEATHER[4]);
  // arm with scroll front
  put(18, base - 32, 18, 6, LEATHER[3]);
  put(18, base - 32, 18, 1, LEATHER[4]);
  put(30, base - 32, 7, 18, LEATHER[2]);
  put(31, base - 31, 5, 4, LEATHER[4]);
  put(32, base - 30, 2, 2, LEATHER[1]);
  // skirt
  put(0, base - 15, 37, 10, LEATHER[1]);
  put(0, base - 15, 37, 1, LEATHER[3]);
  for (let nx = 1; nx < 36; nx += 3) put(nx, base - 8, 1, 1, GOLD[3]);
  // legs
  put(2, base - 5, 3, 5, WOOD[0]);
  put(32, base - 5, 3, 5, WOOD[0]);
}

function drawDesk(fb: Framebuffer) {
  const top = 152;
  // chair behind the desk (tufted back)
  fb.rect(322, 116, 34, 38, LEATHER[1]);
  fb.rect(324, 114, 30, 2, LEATHER[1]);
  fb.rect(323, 117, 32, 36, LEATHER[2]);
  for (let ty = 120; ty < 150; ty += 6) {
    for (let tx = 327 + ((ty / 6) % 2) * 3; tx < 352; tx += 6) {
      fb.set(tx, ty, c(LEATHER[0]));
      fb.set(tx - 1, ty - 1, c(LEATHER[3]));
    }
  }
  fb.rect(323, 117, 32, 1, LEATHER[4]);
  // desk top
  fb.rect(286, top, 104, 6, WOOD[5]);
  fb.rect(286, top, 104, 1, WOOD[6]);
  fb.rect(286, top + 5, 104, 1, WOOD[2]);
  // pedestals
  for (const px of [290, 356]) {
    fb.rect(px, top + 6, 30, FLOOR_Y - top - 2, WOOD[4]);
    fb.rect(px, top + 6, 1, FLOOR_Y - top - 2, WOOD[5]);
    fb.rect(px + 29, top + 6, 1, FLOOR_Y - top - 2, WOOD[2]);
    for (let d = 0; d < 3; d++) {
      const dy = top + 9 + d * 14;
      fb.bevel(px + 3, dy, 24, 12, WOOD[5], WOOD[2]);
      fb.rect(px + 13, dy + 5, 4, 2, GOLD[3]);
    }
    fb.rect(px - 1, FLOOR_Y + 2, 32, 3, WOOD[2]);
  }
  // kneehole
  fb.rect(320, top + 6, 36, 10, WOOD[3]);
  fb.rect(320, top + 16, 36, FLOOR_Y - top - 12, WOOD[0]);
  // banker's lamp
  fb.rect(294, 149, 18, 3, GOLD[2]);
  fb.rect(294, 149, 18, 1, GOLD[3]);
  fb.rect(302, 134, 2, 15, GOLD[2]);
  fb.rect(291, 126, 24, 8, '#1e5a36');
  fb.rect(292, 125, 22, 1, '#1e5a36');
  fb.rect(291, 126, 24, 1, '#3a8a56');
  fb.rect(292, 134, 22, 1, '#fff2b0');
  fb.rect(312, 134, 1, 6, GOLD[3]);
  // open book
  fb.rect(326, 147, 13, 5, CREAM[2]);
  fb.rect(339, 147, 13, 5, CREAM[1]);
  fb.rect(338, 147, 2, 5, CREAM[0]);
  for (let ly = 148; ly < 151; ly += 2) {
    fb.rect(328, ly, 9, 1, CREAM[0]);
    fb.rect(341, ly, 9, 1, CREAM[0]);
  }
  // quill & inkwell
  fb.rect(356, 147, 5, 5, '#141420');
  fb.line(359, 146, 366, 134, CREAM[2]);
  fb.line(360, 146, 367, 135, CREAM[1]);
  // globe
  fb.rect(374, 150, 12, 2, GOLD[2]);
  fb.rect(379, 144, 2, 6, GOLD[2]);
  fb.ellipse(380, 134, 9, 9, '#2a3a6a');
  for (let yy = -9; yy <= 9; yy++) {
    for (let xx = -9; xx <= 9; xx++) {
      if (xx * xx + yy * yy > 81) continue;
      const land = Math.sin(xx * 0.7 + yy * 0.3) + Math.cos(yy * 0.9 - xx * 0.2) > 0.6;
      if (land) fb.set(380 + xx, 134 + yy, c(xx < 0 ? '#b0904a' : '#80662e'));
      else if (xx > 4) fb.set(380 + xx, 134 + yy, c('#1c2850'));
    }
  }
  for (let a = 0; a < 40; a++) {
    const t = (a / 40) * Math.PI;
    fb.set(380 + Math.round(Math.cos(t + Math.PI / 2) * 11), 134 - Math.round(Math.sin(t + Math.PI / 2) * 11), c(GOLD[2]));
  }
}

function drawPhonograph(fb: Framebuffer) {
  // cabinet
  fb.rect(424, 150, 44, 56, WOOD[3]);
  fb.rect(424, 150, 44, 1, WOOD[5]);
  fb.bevel(427, 155, 18, 46, WOOD[4], WOOD[1]);
  fb.bevel(447, 155, 18, 46, WOOD[4], WOOD[1]);
  fb.rect(443, 176, 2, 2, GOLD[3]);
  fb.rect(447, 176, 2, 2, GOLD[3]);
  fb.rect(426, 206, 3, 6, WOOD[0]);
  fb.rect(463, 206, 3, 6, WOOD[0]);
  fb.rect(422, 146, 48, 4, WOOD[4]);
  fb.rect(422, 146, 48, 1, WOOD[6]);
  // crank
  fb.rect(468, 166, 5, 2, GOLD[2]);
  fb.rect(472, 166, 2, 8, GOLD[2]);
  // horn neck: thick curve from tone-arm base up to the bell
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const nx = (1 - t) * (1 - t) * 462 + 2 * (1 - t) * t * 466 + t * t * 452;
    const ny = (1 - t) * (1 - t) * 144 + 2 * (1 - t) * t * 128 + t * t * 114;
    const r = 1 + t * 2.5;
    fb.ellipse(Math.round(nx), Math.round(ny), Math.round(r), Math.round(r), i % 4 === 0 ? GOLD[1] : GOLD[2]);
  }
  // bell
  fb.ellipse(442, 104, 21, 17, GOLD[1]);
  fb.ellipse(441, 103, 19, 15, GOLD[3]);
  for (let yy = -15; yy <= 15; yy++) {
    for (let xx = -19; xx <= 19; xx++) {
      const d = (xx * xx) / 361 + (yy * yy) / 225;
      if (d > 1) continue;
      let col = d < 0.08 ? '#1a1004' : d < 0.3 ? GOLD[0] : d < 0.6 ? GOLD[1] : GOLD[2];
      const ang = Math.atan2(yy, xx);
      if (d > 0.3 && Math.abs(Math.sin(ang * 5)) < 0.12) col = GOLD[0];
      if (xx < -8 && yy < -6 && d > 0.7) col = GOLD[4];
      fb.set(441 + xx, 103 + yy, c(col));
    }
  }
  // platter
  fb.ellipse(444, 147, 16, 3, '#0e0a06');
}

/** Wall lantern on the right, as in the reference. */
function drawLantern(fb: Framebuffer) {
  fb.rect(468, 56, 8, 2, GOLD[2]);
  fb.rect(470, 58, 2, 4, GOLD[2]);
  fb.rect(464, 62, 12, 14, GOLD[1]);
  fb.rect(466, 64, 8, 10, '#ffcf60');
  fb.rect(468, 66, 4, 6, '#fff2b0');
  fb.rect(463, 61, 14, 2, GOLD[2]);
  fb.rect(463, 76, 14, 2, GOLD[2]);
}

export function drawStatic(fb: Framebuffer) {
  windowMask.fill(0);
  drawWalls(fb);
  drawFloor(fb);
  drawWindow(fb);
  drawBookshelves(fb);
  drawFireplace(fb);
  drawDesk(fb);
  drawPhonograph(fb);
  drawLantern(fb);
  drawArmchair(fb, 100, 1);
  drawArmchair(fb, 278, -1);
  // curtains, the desk chair, lamp and globe all stand in front of the glass
  if (glassSnapshot) clipMaskToVisibleGlass(fb, windowMask, glassSnapshot);
  // static lights: lanterns, lamp, moonlight
  fb.light(470, 70, 56, '#c88a40', 0.5);
  fb.light(93, 102, 44, '#c88a40', 0.45);
  fb.light(303, 146, 44, '#d8b060', 0.5);
  fb.light(334, 190, 100, '#3a4c90', 0.18);
  fb.light(446, 168, 54, '#a87038', 0.35);
  fb.vignette(0.85);
}

/* ---------- Animation ---------- */

interface Flake {
  x: number;
  y: number;
  v: number;
  phase: number;
  big: boolean;
}

export interface SceneState {
  flakes: Flake[];
  fire: Uint8Array;
  notes: { x: number; y: number; life: number; kind: number }[];
}

const FIRE_PAL = ['#2a0800', '#5a1200', '#8a2000', '#c03808', '#e85a10', '#ff8a20', '#ffb040', '#ffd870', '#fff2b0'];

export function createState(): SceneState {
  const rand = Math.random;
  const flakes: Flake[] = Array.from({ length: 90 }, () => ({
    x: WIN.x + rand() * WIN.w,
    y: WIN.y + rand() * WIN.h,
    v: 0.12 + rand() * 0.3,
    phase: rand() * Math.PI * 2,
    big: rand() < 0.18,
  }));
  return { flakes, fire: new Uint8Array(FIRE.w * FIRE.h), notes: [] };
}

const NOTE_SPRITES = [
  ['..##.', '..#.#', '..#..', '..#..', '###..', '###..'],
  ['.####', '.#..#', '.#..#', '.#..#', '##.##', '##.##'],
];

/** Classic "rising heat" fire automaton in a small buffer. */
function stepFire(st: SceneState) {
  const { w, h } = FIRE;
  const f = st.fire;
  const maxI = FIRE_PAL.length;
  for (let x = 0; x < w; x++) {
    const onLogs = x > 5 && x < w - 5;
    f[(h - 1) * w + x] = onLogs ? maxI - (Math.random() < 0.3 ? 1 : 0) : 0;
  }
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w; x++) {
      const src = (y + 1) * w + x;
      const decay = Math.random() < 0.34 ? 1 : 0;
      const drift = Math.floor(Math.random() * 3) - 1;
      const dst = y * w + Math.min(w - 1, Math.max(0, x + drift));
      f[dst] = Math.max(0, f[src] - decay - (Math.random() < 0.04 ? 1 : 0));
    }
  }
}

export function drawFrame(fb: Framebuffer, base: Framebuffer, st: SceneState, t: number, playing: boolean) {
  fb.copyFrom(base);
  stepFire(st);

  // fire light (flickers)
  const flick = 0.72 + Math.sin(t * 7.3) * 0.06 + Math.sin(t * 13.1) * 0.05 + Math.random() * 0.06;
  fb.light(188, 186, 150, '#c86020', flick * 0.42);
  fb.light(188, 190, 46, '#e09040', flick * 0.45);

  // fire pixels
  for (let y = 0; y < FIRE.h; y++) {
    for (let x = 0; x < FIRE.w; x++) {
      const v = st.fire[y * FIRE.w + x];
      if (v > 1) fb.set(FIRE.x + x, FIRE.y + y, c(FIRE_PAL[Math.min(FIRE_PAL.length - 1, v - 1)]));
    }
  }
  // logs over the fire base
  fb.rect(172, 199, 32, 4, WOOD[3]);
  fb.rect(172, 199, 32, 1, WOOD[5]);
  fb.rect(176, 196, 26, 3, WOOD[2]);
  fb.set(203, 200, c('#ff8a20'));
  fb.set(172, 201, c('#ffb040'));

  // candle flames
  for (const cx of [148, 228]) {
    const tall = Math.random() < 0.5 ? 1 : 0;
    fb.rect(cx, 84 - tall, 1, 4 + tall, '#ffb040');
    fb.rect(cx, 86, 1, 2, '#fff2b0');
    fb.light(cx, 86, 18, '#d8a850', 0.4 + Math.random() * 0.08);
  }

  // snow
  for (const fl of st.flakes) {
    fl.y += fl.v;
    fl.x += Math.sin(t * 0.8 + fl.phase) * 0.12;
    if (fl.y > WIN.y + WIN.h) {
      fl.y = WIN.y - 2;
      fl.x = WIN.x + Math.random() * WIN.w;
    }
    const xi = Math.round(fl.x);
    const yi = Math.round(fl.y);
    const pts = fl.big ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]];
    for (const [dx, dy] of pts) {
      const X = xi + dx;
      const Y = yi + dy;
      if (X < 0 || Y < 0 || X >= SCENE_W || Y >= SCENE_H) continue;
      if (windowMask[Y * SCENE_W + X]) fb.set(X, Y, c(fl.big ? SNOW[3] : SNOW[2]));
    }
  }

  // record & tone arm
  fb.ellipse(444, 146, 14, 2, '#0a0a0a');
  fb.rect(442, 146, 5, 1, '#8a1a1a');
  if (playing) {
    const a = t * 6;
    for (const off of [0, Math.PI]) {
      const hx = 444 + Math.round(Math.cos(a + off) * 11);
      const hy = 146 + Math.round(Math.sin(a + off) * 2);
      fb.set(hx, hy, c('#5a5a5a'));
      fb.set(hx + 1, hy, c('#3a3a3a'));
    }
    fb.line(462, 143, 452, 146, GOLD[3]);
    fb.rect(451, 145, 2, 2, GOLD[2]);
    // notes
    if (Math.random() < 0.025) st.notes.push({ x: 430 + Math.random() * 10, y: 98, life: 1, kind: Math.random() < 0.5 ? 0 : 1 });
  } else {
    fb.line(462, 143, 456, 134, GOLD[3]);
    fb.rect(455, 133, 2, 2, GOLD[2]);
  }
  fb.rect(461, 142, 3, 3, GOLD[2]);

  st.notes = st.notes.filter((n) => n.life > 0);
  for (const n of st.notes) {
    n.y -= 0.35;
    n.x -= 0.18 + Math.sin(n.y / 6) * 0.15;
    n.life -= 0.006;
    fb.sprite(Math.round(n.x), Math.round(n.y), NOTE_SPRITES[n.kind], '#f6e2a0', Math.min(1, n.life * 1.6));
  }

  // lantern flicker
  fb.light(470, 70, 24, '#c88a40', 0.18 + Math.random() * 0.06);
}
