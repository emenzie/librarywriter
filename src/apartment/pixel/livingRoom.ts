import { Framebuffer, c, mulberry32 } from '../../pixel/engine';
import { animateSky, clipSky, newSky, newSkyState, paintCity, type Sky, type SkyState } from './city';
import { LEAF, OAK, SOFT, STEEL, WHITE, fiddleFig, oakFloor, pendant, shadow, sheer, snakePlant, steelFrame } from './props';

/*
 * The apartment's living room, high above the city on a bright day: a wall of
 * steel-framed glass, a low linen sofa, a white-oak desk by the window, open
 * white shelving, a record player on the credenza and an abstract print.
 * Same 480 × 270 canvas as the study. Scale: ~0.7 px per cm at the back wall.
 */
export const LR_W = 480;
export const LR_H = 270;

export const LR_REGIONS = {
  bookshelves: { x: 0, y: 18, w: 122, h: 184 },
  desk: { x: 306, y: 112, w: 104, h: 96 },
  turntable: { x: 414, y: 132, w: 66, h: 72 },
  art: { x: 422, y: 58, w: 52, h: 70 },
} as const;

const FLOOR_Y = 200;
const WIN = { x: 164, y: 16, w: 244, h: 184 };
const CREDENZA_TOP = 162;
const RECORD = { x: 434, y: 156 };
const CUP = { x: 246, y: 212 };

const BOOK_COLS = ['#e4b7aa', '#a7bfa0', '#3e5272', '#e0ae46', '#cc7656', '#efe8da', '#4a4a52', '#c9d6e2', '#d8cbb4', '#7a8f6e'];

function shelves(fb: Framebuffer) {
  const { x: X, y: Y, w: W } = LR_REGIONS.bookshelves;
  const top = Y + 6;
  const bottom = FLOOR_Y;
  fb.rect(X, top, W - 4, bottom - top, WHITE[0]);
  fb.rect(X + W - 4, top, 2, bottom - top, WHITE[3]);
  const r = mulberry32(12);
  const cellsY = [top + 6, top + 40, top + 74, top + 108];
  const cellH = 30;
  const cols = [
    { x: X + 4, w: 54 },
    { x: X + 62, w: 52 },
  ];
  for (const cy of cellsY) {
    for (const col of cols) {
      fb.rect(col.x, cy, col.w, cellH, WHITE[2]);
      fb.rect(col.x, cy, col.w, 2, WHITE[4]); // shadow under the shelf above
      fb.rect(col.x, cy, 1, cellH, WHITE[3]);
      const floor = cy + cellH;
      // contents: a run of books, a lying stack, an object or two, lots of air
      let x = col.x + 3;
      const kind = Math.floor(r() * 4);
      if (kind !== 3) {
        const n = 4 + Math.floor(r() * 5);
        for (let i = 0; i < n && x < col.x + col.w - 18; i++) {
          const bw = 3 + Math.floor(r() * 3);
          const bh = 18 + Math.floor(r() * 9);
          const bc = BOOK_COLS[Math.floor(r() * BOOK_COLS.length)];
          fb.rect(x, floor - bh, bw, bh, bc);
          fb.rect(x + bw - 1, floor - bh, 1, bh, STEEL[4]);
          x += bw;
        }
        if (r() < 0.6) {
          // a book leaning on the run
          const bc = BOOK_COLS[Math.floor(r() * BOOK_COLS.length)];
          for (let k = 0; k < 20; k++) fb.rect(x + Math.round(k * 0.3), floor - k - 1, 4, 1, bc);
          x += 12;
        } else x += 6;
      }
      if (kind === 1 || kind === 3) {
        // stacked books lying flat with a little object on top
        const sw = 16 + Math.floor(r() * 6);
        for (let k = 0; k < 3; k++) {
          fb.rect(x, floor - 3 * (k + 1), sw - k * 2, 3, BOOK_COLS[Math.floor(r() * BOOK_COLS.length)]);
          fb.rect(x, floor - 3 * (k + 1), sw - k * 2, 1, WHITE[0]);
        }
        fb.ellipse(x + 6, floor - 13, 3, 3, r() < 0.5 ? SOFT.terra : STEEL[2]);
        x += sw + 4;
      }
      if (x < col.x + col.w - 10) {
        const obj = Math.floor(r() * 3);
        const ox = Math.min(col.x + col.w - 8, x + 4);
        if (obj === 0) {
          // bud vase with a sprig
          fb.rect(ox, floor - 9, 5, 9, '#d9e2ea');
          fb.rect(ox + 1, floor - 12, 3, 3, '#d9e2ea');
          fb.line(ox + 2, floor - 12, ox + 1, floor - 22, LEAF[2]);
          fb.set(ox, floor - 20, c(LEAF[3]));
          fb.set(ox + 2, floor - 18, c(LEAF[3]));
        } else if (obj === 1) {
          fb.ellipse(ox + 2, floor - 5, 4, 5, WHITE[4]);
          fb.ellipse(ox + 1, floor - 6, 2, 2, WHITE[1]);
        } else {
          // small framed photo
          fb.rect(ox - 2, floor - 14, 10, 14, STEEL[1]);
          fb.rect(ox - 1, floor - 13, 8, 12, '#f4efe6');
          fb.rect(ox, floor - 10, 6, 6, '#8fb3cf');
          fb.rect(ox, floor - 6, 6, 2, LEAF[3]);
        }
      }
      // the shelf board
      fb.rect(col.x - 1, floor, col.w + 2, 3, WHITE[0]);
      fb.rect(col.x - 1, floor + 3, col.w + 2, 1, WHITE[3]);
    }
  }
  // a trailing pothos over the top shelf
  const px = X + 82;
  const py = cellsY[0] - 2;
  fb.rect(px - 6, py - 8, 12, 8, SOFT.terra);
  fb.rect(px - 6, py - 8, 12, 1, SOFT.terraDk);
  for (let v = 0; v < 3; v++) {
    for (let k = 0; k < 46 + v * 14; k++) {
      const vx = px - 6 + v * 5 + Math.round(Math.sin(k / 7 + v) * 3);
      const vy = py - 2 + k;
      fb.set(vx, vy, c(LEAF[1]));
      if (k % 5 === 0) {
        fb.rect(vx - 2, vy, 3, 2, LEAF[3]);
        fb.set(vx - 2, vy, c(LEAF[4]));
      }
    }
  }
  for (let k = 0; k < 9; k++) fb.rect(px - 8 + k * 2, py - 11 - (k % 3), 3, 3, k % 2 ? LEAF[3] : LEAF[2]);
  // closed cupboards below
  const cupTop = cellsY[3] + cellH + 4;
  fb.rect(X + 2, cupTop, W - 8, bottom - cupTop - 4, WHITE[1]);
  fb.rect(X + 2, cupTop, W - 8, 1, WHITE[3]);
  fb.rect(X + 2 + Math.round((W - 8) / 2), cupTop, 1, bottom - cupTop - 4, WHITE[3]);
  for (const hx of [X + 54, X + 64]) fb.rect(hx, cupTop + 5, 1, 9, STEEL[1]);
}

function sofa(fb: Framebuffer) {
  const x0 = 172;
  const x1 = 298;
  shadow(fb, (x0 + x1) / 2 + 4, FLOOR_Y + 2, (x1 - x0) / 2 + 4, 4, 0.82);
  // legs
  for (const lx of [x0 + 6, x1 - 8]) fb.rect(lx, FLOOR_Y - 5, 2, 6, OAK[5]);
  // back cushions
  const back = ['#e9e6e0', '#d8d4cc', '#c4bfb5'];
  for (let i = 0; i < 2; i++) {
    const bx = x0 + 10 + i * 54;
    fb.rect(bx, 158, 53, 24, back[0]);
    fb.rect(bx, 158, 53, 1, '#f6f4f0');
    fb.rect(bx + 51, 158, 2, 24, back[1]);
    fb.rect(bx, 178, 53, 4, back[1]);
  }
  // seat
  fb.rect(x0 + 8, 180, x1 - x0 - 16, 10, back[0]);
  fb.rect(x0 + 8, 180, x1 - x0 - 16, 1, '#f6f4f0');
  fb.rect(x0 + 8 + 55, 180, 1, 10, back[2]);
  fb.rect(x0 + 6, 190, x1 - x0 - 12, 6, back[1]);
  fb.rect(x0 + 6, 195, x1 - x0 - 12, 1, back[2]);
  // arms
  for (const ax of [x0, x1 - 12]) {
    fb.rect(ax, 168, 12, 28, back[0]);
    fb.rect(ax, 168, 12, 2, '#f6f4f0');
    fb.rect(ax + 10, 168, 2, 28, back[2]);
  }
  // throw pillows
  const pillow = (px: number, py: number, w: number, h: number, col: string, dk: string) => {
    fb.rect(px + 1, py, w - 2, h, col);
    fb.rect(px, py + 1, w, h - 2, col);
    fb.rect(px + w - 3, py + 1, 2, h - 2, dk);
    fb.rect(px + 1, py + h - 2, w - 2, 1, dk);
    fb.set(px + Math.round(w / 2), py + Math.round(h / 2), c(dk));
  };
  pillow(x0 + 14, 166, 20, 16, SOFT.mustard, SOFT.mustardDk);
  pillow(x0 + 36, 168, 18, 14, SOFT.sage, SOFT.sageDk);
  pillow(x1 - 36, 166, 20, 16, SOFT.blush, '#c99c90');
  // a knitted throw over the right arm
  for (let y = 166; y < 196; y++)
    for (let x = x1 - 14; x < x1 + 1; x++) if ((x + y * 2) % 4 !== 0) fb.set(x, y, c((x + y) % 3 ? SOFT.linen : '#ddd3c0'));
  for (let x = x1 - 14; x < x1 + 1; x += 2) fb.rect(x, 196, 1, 3, '#ddd3c0');
}

function rug(fb: Framebuffer) {
  const top = FLOOR_Y + 6;
  for (let y = top; y < fb.h; y++) {
    const t = (y - top) / (fb.h - top);
    const x0 = Math.round(150 - t * 60);
    const x1 = Math.round(330 + t * 60);
    for (let x = x0; x <= x1; x++) {
      const edge = Math.min(x - x0, x1 - x, y - top);
      const stripe = edge === 3 || edge === 5;
      fb.set(x, y, c(stripe ? '#4a4a52' : (x * 3 + y * 5) % 11 === 0 ? '#e4dccd' : '#f1ece3'));
    }
  }
}

function coffeeTable(fb: Framebuffer) {
  const cx = 236;
  const ty = 218;
  shadow(fb, cx + 4, ty + 20, 30, 4, 0.85);
  for (const lx of [-16, 14]) fb.rect(cx + lx, ty + 2, 2, 20, OAK[5]);
  fb.rect(cx - 1, ty + 2, 2, 18, OAK[5]);
  fb.ellipse(cx, ty, 28, 5, OAK[2]);
  fb.ellipse(cx, ty - 1, 27, 4, OAK[1]);
  fb.rect(cx - 27, ty, 55, 2, OAK[4]);
  // a short stack of books and a coffee cup
  fb.rect(cx - 18, ty - 5, 16, 2, SOFT.navy);
  fb.rect(cx - 17, ty - 7, 14, 2, SOFT.terra);
  fb.rect(cx - 16, ty - 9, 12, 2, WHITE[1]);
  fb.rect(CUP.x - 3, CUP.y - 5, 6, 6, WHITE[0]);
  fb.rect(CUP.x + 1, CUP.y - 5, 2, 6, WHITE[3]);
  fb.rect(CUP.x + 3, CUP.y - 4, 2, 3, WHITE[3]);
  fb.rect(CUP.x - 2, CUP.y - 5, 4, 1, '#6a4a32');
}

function desk(fb: Framebuffer) {
  const x0 = 318;
  const x1 = 406;
  const top = 148;
  shadow(fb, (x0 + x1) / 2 + 3, FLOOR_Y + 1, (x1 - x0) / 2, 3, 0.85);
  // hairpin legs
  for (const lx of [x0 + 4, x1 - 6]) {
    fb.line(lx, top + 4, lx - 2, FLOOR_Y, STEEL[1]);
    fb.line(lx + 2, top + 4, lx + 4, FLOOR_Y, STEEL[1]);
  }
  fb.rect(x0, top, x1 - x0, 4, OAK[1]);
  fb.rect(x0, top, x1 - x0, 1, OAK[0]);
  fb.rect(x0, top + 3, x1 - x0, 1, OAK[4]);
  // task lamp: weighted base, arm, shade aimed at the page
  fb.ellipse(326, top - 1, 5, 1, STEEL[1]);
  fb.line(326, top - 2, 332, top - 24, STEEL[1]);
  fb.line(332, top - 24, 344, top - 18, STEEL[1]);
  fb.rect(342, top - 20, 7, 4, STEEL[1]);
  fb.rect(343, top - 16, 5, 1, '#fff6d0');
  // an open notebook (edge-on) and a pencil
  fb.rect(352, top - 2, 30, 2, '#f8f5ee');
  fb.rect(366, top - 3, 2, 1, '#f8f5ee');
  fb.rect(352, top - 1, 30, 1, WHITE[3]);
  fb.rect(384, top - 1, 9, 1, SOFT.mustard);
  // a little succulent
  fb.rect(396, top - 7, 7, 7, WHITE[3]);
  fb.rect(396, top - 7, 7, 1, WHITE[4]);
  for (const [lx, ly] of [
    [397, -9],
    [399, -11],
    [401, -9],
    [398, -8],
    [400, -8],
  ])
    fb.rect(lx, top + ly, 2, 2, LEAF[3]);
}

function chair(fb: Framebuffer) {
  // a bentwood-style chair pushed in at the desk, seen from behind: oak seat and back rail, black frame
  const cx = 362;
  shadow(fb, cx + 3, 212, 16, 3);
  for (const lx of [-11, 10]) fb.line(cx + lx, 186, cx + lx + (lx < 0 ? -2 : 2), 212, STEEL[1]);
  for (const lx of [-7, 6]) fb.line(cx + lx, 186, cx + lx, 208, STEEL[2]);
  fb.rect(cx - 13, 182, 27, 4, OAK[2]);
  fb.rect(cx - 13, 182, 27, 1, OAK[1]);
  fb.rect(cx - 13, 185, 27, 1, OAK[4]);
  // back: two uprights and a curved rail
  for (const ux of [-11, 10]) fb.rect(cx + ux, 160, 2, 22, STEEL[1]);
  for (let i = 0; i < 25; i++) {
    const y = 158 + Math.round(Math.abs(i - 12) * 0.12);
    fb.rect(cx - 12 + i, y, 1, 5, i < 2 || i > 22 ? OAK[3] : OAK[1]);
    fb.set(cx - 12 + i, y + 4, c(OAK[4]));
  }
}

function credenza(fb: Framebuffer) {
  const x0 = 414;
  shadow(fb, 452, FLOOR_Y + 1, 40, 3, 0.85);
  for (const lx of [x0 + 4, fb.w - 4]) fb.rect(lx, FLOOR_Y - 6, 2, 7, STEEL[1]);
  fb.rect(x0, CREDENZA_TOP, fb.w - x0, FLOOR_Y - 6 - CREDENZA_TOP, OAK[2]);
  fb.rect(x0, CREDENZA_TOP, fb.w - x0, 2, OAK[0]);
  fb.rect(x0, FLOOR_Y - 8, fb.w - x0, 2, OAK[4]);
  // slatted doors
  for (let x = x0 + 3; x < fb.w; x += 3) fb.rect(x, CREDENZA_TOP + 5, 1, FLOOR_Y - CREDENZA_TOP - 15, OAK[3]);
  fb.rect(x0 + 32, CREDENZA_TOP + 4, 1, FLOOR_Y - CREDENZA_TOP - 13, OAK[5]);
  // record player: white plinth, black platter
  fb.rect(420, CREDENZA_TOP - 7, 34, 7, WHITE[1]);
  fb.rect(420, CREDENZA_TOP - 7, 34, 1, WHITE[0]);
  fb.rect(420, CREDENZA_TOP - 2, 34, 2, WHITE[3]);
  fb.rect(449, CREDENZA_TOP - 5, 3, 2, STEEL[3]);
  // speaker
  fb.rect(458, CREDENZA_TOP - 26, 16, 26, WHITE[1]);
  fb.rect(472, CREDENZA_TOP - 26, 2, 26, WHITE[3]);
  fb.ellipse(465, CREDENZA_TOP - 9, 5, 5, STEEL[3]);
  fb.ellipse(465, CREDENZA_TOP - 9, 2, 2, STEEL[1]);
  fb.ellipse(465, CREDENZA_TOP - 20, 2, 2, STEEL[3]);
  // a few records leaning in a crate beside it
}

function art(fb: Framebuffer) {
  const { x, y, w, h } = LR_REGIONS.art;
  const fx = x + 2;
  const fy = y + 4;
  const fw = w - 4;
  const fh = h - 8;
  fb.rect(fx + 2, fy + 2, fw, fh, WHITE[3]);
  fb.rect(fx, fy, fw, fh, STEEL[1]);
  fb.rect(fx + 2, fy + 2, fw - 4, fh - 4, '#fbf8f2');
  // abstract print: a sun, a terracotta arch and a black line on cream
  const ix = fx + 7;
  const iy = fy + 7;
  const iw = fw - 14;
  const ih = fh - 14;
  fb.rect(ix, iy, iw, ih, '#f1e9da');
  fb.ellipse(ix + Math.round(iw * 0.62), iy + Math.round(ih * 0.3), 8, 8, SOFT.mustard);
  for (let yy = 0; yy < 22; yy++) {
    const half = Math.round(Math.sqrt(Math.max(0, 121 - (yy - 11) * (yy - 11) * (yy < 11 ? 1 : 0))));
    fb.rect(ix + Math.round(iw * 0.36) - half, iy + ih - 22 + yy, half * 2, 1, SOFT.terra);
  }
  fb.rect(ix + Math.round(iw * 0.36) - 4, iy + ih - 12, 8, 12, '#f1e9da');
  fb.rect(ix + 3, iy + Math.round(ih * 0.55), iw - 6, 1, STEEL[1]);
  fb.rect(ix + Math.round(iw * 0.8), iy + ih - 16, 2, 16, SOFT.sage);
}

export interface LRState {
  sky: SkyState;
  notes: { x: number; y: number; life: number; kind: number }[];
}

let sky: Sky | null = null;

export function drawLivingRoom(fb: Framebuffer) {
  sky = newSky(fb);
  // wall and ceiling
  fb.vgrad(0, 0, LR_W, FLOOR_Y, [WHITE[0], WHITE[1], WHITE[1], WHITE[2]]);
  fb.rect(0, 0, LR_W, 8, WHITE[0]);
  fb.rect(0, 8, LR_W, 1, WHITE[3]);
  fb.rect(0, 9, LR_W, 1, WHITE[2]);
  fb.rect(0, FLOOR_Y - 4, LR_W, 4, WHITE[0]);
  fb.rect(0, FLOOR_Y - 4, LR_W, 1, WHITE[3]);
  oakFloor(fb, FLOOR_Y, 8);
  // the city through the glass wall
  paintCity(fb, sky, WIN, {
    ref: 190,
    baseY: WIN.y + WIN.h + 6,
    sun: { x: WIN.x + 206, y: WIN.y + 46 },
  });
  const snap = fb.px.slice();
  steelFrame(fb, WIN.x, WIN.y, WIN.w, WIN.h, 3, [26]);
  // sunlight falls through the glass onto the floor, mullions casting stripes
  const d = fb.image.data;
  for (let y = FLOOR_Y + 1; y < LR_H; y++) {
    const shift = (y - FLOOR_Y) * 0.9;
    for (let x = 0; x < LR_W; x++) {
      const sx = x + shift;
      if (sx < WIN.x || sx > WIN.x + WIN.w) continue;
      const rel = (sx - WIN.x) / WIN.w;
      if (Math.abs(rel - 1 / 3) < 0.012 || Math.abs(rel - 2 / 3) < 0.012) continue;
      const i = (y * LR_W + x) * 4;
      d[i] = Math.min(255, d[i] + 12);
      d[i + 1] = Math.min(255, d[i + 1] + 10);
      d[i + 2] = Math.min(255, d[i + 2] + 5);
    }
  }
  rug(fb);
  sheer(fb, WIN.x - 10, WIN.y - 2, 16, FLOOR_Y - WIN.y + 1);
  sheer(fb, WIN.x + WIN.w - 6, WIN.y - 2, 16, FLOOR_Y - WIN.y + 1);
  shelves(fb);
  fiddleFig(fb, 142, FLOOR_Y + 2, 120);
  sofa(fb);
  desk(fb);
  credenza(fb);
  art(fb);
  pendant(fb, 236, 9, 64, 8);
  snakePlant(fb, 300, FLOOR_Y + 3, 40, 8);
  chair(fb);
  coffeeTable(fb);
  clipSky(fb, sky, snap);
}

export function createLRState(): LRState {
  return {
    sky: newSkyState(sky ?? newSky(new Framebuffer(1, 1)), LR_W, 6, 18),
    notes: [],
  };
}

const NOTE_SPRITES = [
  ['.##', '.#.', '##.'],
  ['.###', '.#.#', '##.#'],
];

export function drawLivingFrame(fb: Framebuffer, base: Framebuffer, st: LRState, t: number, playing: boolean) {
  fb.copyFrom(base);
  if (sky) animateSky(fb, sky, st.sky, t);
  // the record and tonearm
  fb.ellipse(RECORD.x, RECORD.y, 12, 2, STEEL[0]);
  fb.rect(RECORD.x - 2, RECORD.y, 4, 1, SOFT.terra);
  if (playing) {
    const a = t * 6;
    for (const off of [0, Math.PI]) {
      const hx = RECORD.x + Math.round(Math.cos(a + off) * 9);
      const hy = RECORD.y + Math.round(Math.sin(a + off) * 1.5);
      fb.set(hx, hy, c(STEEL[4]));
    }
    fb.line(451, RECORD.y - 3, 442, RECORD.y, '#c8c8cc');
    if (Math.random() < 0.03)
      st.notes.push({
        x: 428 + Math.random() * 12,
        y: 140,
        life: 1,
        kind: Math.random() < 0.5 ? 0 : 1,
      });
  } else {
    fb.line(451, RECORD.y - 3, 449, RECORD.y + 4, '#c8c8cc');
  }
  st.notes = st.notes.filter((n) => n.life > 0);
  for (const n of st.notes) {
    n.y -= 0.35;
    n.x -= 0.15 + Math.sin(n.y / 6) * 0.15;
    n.life -= 0.006;
    fb.sprite(Math.round(n.x), Math.round(n.y), NOTE_SPRITES[n.kind], STEEL[2], Math.min(1, n.life * 1.6));
  }
  // steam from the coffee cup
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.6 + i / 3) % 1;
    const sx = CUP.x + Math.round(Math.sin(t * 2 + i * 2 + k * 6) * 1.5);
    const sy = CUP.y - 7 - Math.round(k * 12);
    if (k < 0.85) fb.sprite(sx, sy, ['#'], '#c9d0d8', 1 - k);
  }
}
