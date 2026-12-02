import { Framebuffer, c, mulberry32 } from './engine';

/*
 * Looking up from the desk: the tall window straight ahead, snow falling over
 * pines, a moonlit sky and a distant village. Desk edge and lamp at the bottom.
 * Same 480 × 270 canvas and palette family as the study.
 */
export const WIN_W = 480;
export const WIN_H = 270;

const WOOD = ['#120904', '#1e0f07', '#2c170b', '#3e2211', '#553018', '#704020', '#8e562c'];
const GOLD = ['#4a3410', '#7a5a1c', '#b08a34', '#e0bf62', '#f6e2a0'];
const SKY = ['#05071a', '#0a0e2c', '#121a46', '#1c2860', '#2a3a7c', '#3c4e94'];
const SNOW = ['#4a5890', '#6a7ab0', '#9aa8d4', '#c8d4f0', '#eef4ff'];
const PINE = ['#060a1e', '#0c1430', '#141e44', '#1e2a58'];
const MAT = ['#0e2216', '#1a3c26', '#224a30'];

/** Glass area: x, y, w, h. */
const GLASS = { x: 70, y: 18, w: 340, h: 176 };
const SILL_Y = GLASS.y + GLASS.h;
const DESK_Y = 236;

/** 1 where snow may fall (the glass, minus mullions). */
const mask = new Uint8Array(WIN_W * WIN_H);

function sky(fb: Framebuffer) {
  const { x, y, w, h } = GLASS;
  fb.vgrad(x, y, w, h, [SKY[0], SKY[1], SKY[2], SKY[3], SKY[4]]);
  const r = mulberry32(8);
  for (let i = 0; i < 70; i++) {
    const sx = x + Math.floor(r() * w);
    const sy = y + Math.floor(r() * h * 0.45);
    fb.set(sx, sy, c(r() < 0.25 ? '#ffffff' : '#9aa8e0'));
  }
  // moon with a soft posterised halo
  const mx = x + Math.round(w * 0.78);
  const my = y + 30;
  fb.light(mx, my, 46, '#5a6aa8', 0.5, 6);
  fb.ellipse(mx, my, 11, 11, '#e8e4cf');
  fb.ellipse(mx - 3, my - 2, 3, 2, '#cfcab0');
  fb.ellipse(mx + 4, my + 3, 2, 2, '#d6d1b8');
}

function landscape(fb: Framebuffer) {
  const { x, y, w, h } = GLASS;
  const r = mulberry32(21);
  // far hills
  for (let xx = x; xx < x + w; xx++) {
    const hy = y + Math.round(h * 0.52 + Math.sin((xx - x) / 38) * 6 + Math.sin((xx - x) / 13) * 2);
    fb.vgrad(xx, hy, 1, y + h - hy, [SNOW[0], SNOW[1]]);
  }
  // distant village: rooftops with lit windows and chimney smoke
  const vy = y + Math.round(h * 0.6);
  for (let i = 0; i < 9; i++) {
    const hx = x + 40 + i * 30 + Math.floor(r() * 10);
    const hw = 12 + Math.floor(r() * 8);
    const hh = 8 + Math.floor(r() * 5);
    fb.rect(hx, vy - hh, hw, hh, '#141a3a');
    for (let k = 0; k < hw / 2 + 1; k++) fb.rect(hx - 1 + k, vy - hh - k / 1.3, hw + 2 - k * 2, 1, SNOW[2]); // snowy roof
    if (r() < 0.8) fb.rect(hx + 3, vy - hh + 3, 2, 2, '#ffcf6a');
    if (r() < 0.6) fb.rect(hx + hw - 5, vy - hh + 3, 2, 2, '#ffb84a');
    if (r() < 0.5) {
      fb.rect(hx + hw - 4, vy - hh - 8, 2, 5, '#141a3a');
    }
  }
  // church spire
  fb.rect(x + 200, vy - 26, 6, 26, '#141a3a');
  for (let k = 0; k < 10; k++) fb.rect(x + 203 - Math.floor(k / 3), vy - 26 - 10 + k, 1 + Math.floor(k / 3) * 2, 1, '#141a3a');
  fb.rect(x + 202, vy - 18, 2, 3, '#ffcf6a');
  // near snowfield
  const ny = y + Math.round(h * 0.68);
  fb.vgrad(x, ny, w, y + h - ny, [SNOW[2], SNOW[3], SNOW[3]]);
  for (let i = 0; i < 160; i++) fb.set(x + Math.floor(r() * w), ny + Math.floor(r() * (y + h - ny)), c(SNOW[4]));
  // a lane curving away, with a lamp post
  for (let yy = ny; yy < y + h; yy++) {
    const t = (yy - ny) / (y + h - ny);
    const cx = x + w * 0.42 + Math.sin(t * 2.2) * 30;
    const half = 3 + t * 22;
    for (let xx = Math.round(cx - half); xx < cx + half; xx++) fb.set(xx, yy, c((xx + yy) % 5 ? SNOW[2] : SNOW[1]));
  }
  const lx = x + Math.round(w * 0.56);
  const ly = y + Math.round(h * 0.8);
  fb.rect(lx, ly - 34, 2, 34, '#0c0c18');
  fb.rect(lx - 3, ly - 40, 8, 6, '#0c0c18');
  fb.rect(lx - 2, ly - 39, 6, 4, '#ffd27a');
  fb.light(lx + 1, ly - 37, 30, '#c8963c', 0.55, 6);
  // pines, big near ones at the edges
  const pines: [number, number, number][] = [
    [x + 12, y + h, 110], [x + 46, y + h, 80], [x + 96, y + h - 6, 52], [x + 140, y + h - 12, 34],
    [x + w - 14, y + h, 120], [x + w - 52, y + h, 86], [x + w - 100, y + h - 8, 48], [x + 270, y + h - 14, 30],
  ];
  for (const [px, base, ph] of pines) {
    for (let j = 0; j < ph; j++) {
      const yy = base - ph + j;
      const tier = j % Math.max(6, Math.round(ph / 7));
      const half = Math.floor((j / ph) * ph * 0.3) + 1 - (tier < 2 ? 2 : 0);
      for (let i = -half; i <= half; i++) {
        const snowy = tier < 3 && i < half * 0.4;
        fb.set(px + i, yy, c(snowy ? SNOW[3] : i > half / 2 ? PINE[0] : i < -half / 2 ? PINE[2] : PINE[1]));
      }
    }
    fb.rect(px - 1, base - 3, 3, 3, PINE[0]);
  }
}

function frameAndRoom(fb: Framebuffer) {
  // mark glass for snow
  for (let yy = GLASS.y; yy < GLASS.y + GLASS.h; yy++) for (let xx = GLASS.x; xx < GLASS.x + GLASS.w; xx++) mask[yy * WIN_W + xx] = 1;
  // wall around the window
  const wall = (x: number, y: number, w: number, h: number) => {
    fb.vgrad(x, y, w, h, [WOOD[1], WOOD[2]]);
    for (let xx = x; xx < x + w; xx += 20) {
      fb.rect(xx, y, 1, h, WOOD[0]);
      fb.rect(xx + 1, y, 1, h, WOOD[3]);
    }
  };
  wall(0, 0, WIN_W, GLASS.y - 6);
  wall(0, 0, GLASS.x - 6, WIN_H);
  wall(GLASS.x + GLASS.w + 6, 0, WIN_W - GLASS.x - GLASS.w - 6, WIN_H);
  // mullions (3 × 3 panes plus a transom row)
  const bar = (x: number, y: number, w: number, h: number) => {
    fb.rect(x, y, w, h, WOOD[1]);
    fb.rect(x, y, Math.min(1, w), h, WOOD[3]);
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) mask[yy * WIN_W + xx] = 0;
  };
  for (let i = 1; i < 3; i++) bar(GLASS.x + Math.round((i * GLASS.w) / 3) - 2, GLASS.y, 5, GLASS.h);
  bar(GLASS.x, GLASS.y + 40, GLASS.w, 5);
  bar(GLASS.x, GLASS.y + 108, GLASS.w, 4);
  // frost creeping in from the corners of each pane
  const r = mulberry32(3);
  for (const [fx, fy] of [[GLASS.x, GLASS.y + GLASS.h], [GLASS.x + GLASS.w, GLASS.y + GLASS.h], [GLASS.x, GLASS.y + 45], [GLASS.x + GLASS.w, GLASS.y + 45]]) {
    for (let i = 0; i < 260; i++) {
      const d = Math.pow(r(), 2) * 26;
      const a = r() * Math.PI * 2;
      const X = Math.round(fx + Math.cos(a) * d);
      const Y = Math.round(fy + Math.sin(a) * d);
      if (X >= 0 && Y >= 0 && X < WIN_W && Y < WIN_H && mask[Y * WIN_W + X]) fb.set(X, Y, c(d < 10 ? '#dfe8ff' : '#a8b8e4'));
    }
  }
  // snow banked on the outside of the lower panes
  for (let xx = GLASS.x; xx < GLASS.x + GLASS.w; xx++) {
    const hgt = 4 + Math.round(Math.sin(xx / 9) * 2 + Math.sin(xx / 23) * 2);
    if (mask[(SILL_Y - 1) * WIN_W + xx]) fb.rect(xx, SILL_Y - hgt, 1, hgt, SNOW[4]);
  }
  // from here on everything is indoors: remember the glass so snow never lands on it
  const glassSnap = fb.px.slice();
  // casing
  fb.rect(GLASS.x - 6, GLASS.y - 6, GLASS.w + 12, 6, WOOD[4]);
  fb.rect(GLASS.x - 6, GLASS.y - 6, GLASS.w + 12, 1, WOOD[6]);
  fb.rect(GLASS.x - 6, GLASS.y, 6, GLASS.h, WOOD[4]);
  fb.rect(GLASS.x + GLASS.w, GLASS.y, 6, GLASS.h, WOOD[4]);
  // deep sill
  fb.rect(GLASS.x - 14, SILL_Y, GLASS.w + 28, 8, WOOD[5]);
  fb.rect(GLASS.x - 14, SILL_Y, GLASS.w + 28, 1, WOOD[6]);
  fb.rect(GLASS.x - 10, SILL_Y + 8, GLASS.w + 20, 3, WOOD[2]);
  // wall below sill down to the desk
  fb.vgrad(0, SILL_Y + 11, WIN_W, DESK_Y - SILL_Y - 11, [WOOD[2], WOOD[1]]);
  for (let xx = 10; xx < WIN_W; xx += 60) fb.bevel(xx, SILL_Y + 15, 52, DESK_Y - SILL_Y - 20, WOOD[3], WOOD[0]);

  // navy velvet curtains, tied back
  const curtain = (x0: number, dir: 1 | -1) => {
    for (let yy = 0; yy < SILL_Y + 22; yy++) {
      const pinch = yy > 110 && yy < 124 ? 8 : 0;
      const width = 44 - pinch + (yy > 124 ? Math.min(10, (yy - 124) >> 3) : 0);
      for (let i = 0; i < width; i++) {
        const fold = (i + (yy >> 5)) % 7;
        fb.set(x0 + i * dir, yy, c(fold < 2 ? '#2a2c66' : fold < 5 ? '#1c1d4a' : '#12123a'));
      }
    }
    fb.rect(dir === 1 ? x0 : x0 - 34, 113, 35, 4, GOLD[2]);
    fb.rect(dir === 1 ? x0 : x0 - 34, 113, 35, 1, GOLD[4]);
  };
  curtain(GLASS.x - 40, 1);
  curtain(GLASS.x + GLASS.w + 39, -1);
  fb.rect(GLASS.x - 50, 6, GLASS.w + 100, 4, GOLD[2]);
  fb.rect(GLASS.x - 50, 6, GLASS.w + 100, 1, GOLD[4]);
  fb.rect(GLASS.x - 54, 4, 6, 8, GOLD[3]);
  fb.rect(GLASS.x + GLASS.w + 48, 4, 6, 8, GOLD[3]);

  // candle on the sill
  const cx = GLASS.x + GLASS.w - 40;
  fb.ellipse(cx, SILL_Y + 1, 9, 2, GOLD[1]);
  fb.rect(cx - 6, SILL_Y - 2, 13, 3, GOLD[2]);
  fb.rect(cx - 2, SILL_Y - 18, 5, 16, '#e8dfc8');
  fb.rect(cx - 2, SILL_Y - 18, 1, 16, '#fff8e8');
  fb.rect(cx + 2, SILL_Y - 16, 1, 6, '#f2ead8');

  // the candle and curtains stand in front of the glass
  for (let i = 0; i < mask.length; i++) if (mask[i] && fb.px[i] !== glassSnap[i]) mask[i] = 0;

  // the desk edge at the bottom: wood, the blotter, the lamp
  fb.rect(0, DESK_Y, WIN_W, WIN_H - DESK_Y, WOOD[4]);
  fb.rect(0, DESK_Y, WIN_W, 2, WOOD[6]);
  for (let yy = DESK_Y + 6; yy < WIN_H; yy += 7) fb.rect(0, yy, WIN_W, 1, WOOD[3]);
  fb.rect(120, DESK_Y + 10, 240, WIN_H - DESK_Y - 10, MAT[1]);
  fb.rect(120, DESK_Y + 10, 240, 1, MAT[2]);
  fb.rect(126, DESK_Y + 15, 228, 1, GOLD[2]);
  // the open book's top edge
  fb.rect(170, DESK_Y + 20, 140, WIN_H - DESK_Y - 20, '#5c1b1b');
  fb.rect(174, DESK_Y + 22, 64, WIN_H - DESK_Y - 22, '#efe2c0');
  fb.rect(242, DESK_Y + 22, 64, WIN_H - DESK_Y - 22, '#e8dab4');
  fb.rect(238, DESK_Y + 22, 4, WIN_H - DESK_Y - 22, '#c4ae80');
  // banker's lamp
  fb.rect(40, WIN_H - 8, 30, 8, GOLD[2]);
  fb.rect(53, DESK_Y - 12, 4, WIN_H - DESK_Y + 4, GOLD[2]);
  fb.rect(30, DESK_Y - 26, 50, 14, '#1e5a36');
  fb.rect(32, DESK_Y - 28, 46, 2, '#1e5a36');
  fb.rect(30, DESK_Y - 26, 50, 2, '#3a8a56');
  fb.rect(32, DESK_Y - 12, 46, 2, '#fff2b0');
}

export function drawWindowStatic(fb: Framebuffer) {
  mask.fill(0);
  sky(fb);
  landscape(fb);
  frameAndRoom(fb);
  fb.light(55, DESK_Y - 8, 120, '#b08040', 0.5);
  fb.light(240, 90, 240, '#3a4a90', 0.18);
  fb.vignette(0.75);
}

interface Flake {
  x: number;
  y: number;
  v: number;
  p: number;
  size: number;
}

export interface WindowState {
  flakes: Flake[];
  lit: number[];
}

export function createWindowState(): WindowState {
  const flakes: Flake[] = Array.from({ length: 220 }, () => {
    const depth = Math.random();
    return {
      x: GLASS.x + Math.random() * GLASS.w,
      y: GLASS.y + Math.random() * GLASS.h,
      v: 0.15 + depth * 0.8,
      p: Math.random() * 6,
      size: depth > 0.85 ? 2 : 1,
    };
  });
  return { flakes, lit: [] };
}

export function drawWindowFrame(fb: Framebuffer, base: Framebuffer, st: WindowState, t: number) {
  fb.copyFrom(base);
  const gust = Math.sin(t * 0.3) * 0.5 + Math.sin(t * 0.11) * 0.4;
  for (const f of st.flakes) {
    f.y += f.v;
    f.x += (Math.sin(t * 0.9 + f.p) * 0.2 + gust * 0.4) * f.v;
    if (f.y > GLASS.y + GLASS.h) {
      f.y = GLASS.y - 2;
      f.x = GLASS.x + Math.random() * GLASS.w;
    }
    if (f.x < GLASS.x) f.x += GLASS.w;
    if (f.x > GLASS.x + GLASS.w) f.x -= GLASS.w;
    const X = Math.round(f.x);
    const Y = Math.round(f.y);
    const col = c(f.size === 2 ? SNOW[4] : f.v > 0.5 ? SNOW[3] : SNOW[2]);
    for (let dy = 0; dy < f.size; dy++)
      for (let dx = 0; dx < f.size; dx++) {
        const px = X + dx;
        const py = Y + dy;
        if (px >= 0 && py >= 0 && px < WIN_W && py < WIN_H && mask[py * WIN_W + px]) fb.set(px, py, col);
      }
  }
  // candle flame on the sill
  const cx = GLASS.x + GLASS.w - 40;
  const tall = Math.random() < 0.5 ? 1 : 0;
  fb.rect(cx - 1, SILL_Y - 25 - tall, 3, 6 + tall, '#ff9a30');
  fb.rect(cx, SILL_Y - 23, 1, 4, '#fff2b0');
  fb.light(cx, SILL_Y - 22, 50, '#c88a40', 0.4 + Math.random() * 0.08);
}
