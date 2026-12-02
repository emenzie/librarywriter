import { Framebuffer, c, mulberry32 } from './engine';
import { drawDesk, type DeskInstrument, type DeskLayout, type Rect } from './deskScene';
import type { PixelScene } from '../components/PixelBackdrop';

/*
 * Scale notes. The library and archive draw around real UI elements, so the UI sets the scale:
 *  - Library: a book spine on the shelf is ~65 art px for ~25 cm  → ≈ 2.6 art px per cm.
 *  - Archive: an archived book lying flat is ~13 art px for ~4 cm → ≈ 3 art px per cm.
 * Props are sized from those, and simply run off the screen edge when they are big.
 */

const WOOD = ['#120904', '#1e0f07', '#2c170b', '#3e2211', '#553018', '#704020', '#8e562c'];
const GOLD = ['#4a3410', '#7a5a1c', '#b08a34', '#e0bf62', '#f6e2a0'];
const NIGHT = ['#080a22', '#10143a', '#1a2054', '#262f72'];
const SNOW = ['#5a6aa8', '#8a9ad0', '#c4d0f0', '#eef4ff'];
const STONE = ['#0c0a09', '#171411', '#211d19', '#2b2621', '#36302a', '#433b33'];

interface Flake {
  x: number;
  y: number;
  v: number;
  p: number;
}

/* ---------- Desk ---------- */

const deskScenes = new Map<DeskInstrument, PixelScene<DeskLayout, null>>();
export function deskScene(instrument: DeskInstrument): PixelScene<DeskLayout, null> {
  let s = deskScenes.get(instrument);
  if (!s) {
    s = {
      fps: 1,
      draw: (fb, a) => drawDesk(fb, a, instrument),
      init: () => null,
    };
    deskScenes.set(instrument, s);
  }
  return s;
}

/* ---------- shared ---------- */

function flame(fb: Framebuffer, x: number, y: number, h: number) {
  const tall = Math.random() < 0.5 ? 1 : 0;
  fb.rect(x - 1, y - h - tall, 3, h + tall, '#ff9a30');
  fb.rect(x, y - h - tall - 2, 1, 2, '#ffb040');
  fb.rect(x, y - h + 2, 1, h - 3, '#fff2b0');
  fb.rect(x, y - 1, 1, 2, '#4a6aff');
}

/** Candle of a given height with drips, standing at (x, base). */
function candle(fb: Framebuffer, x: number, base: number, h: number, w: number) {
  fb.rect(x - Math.floor(w / 2), base - h, w, h, '#e8dfc8');
  fb.rect(x - Math.floor(w / 2), base - h, 1, h, '#fff8e8');
  fb.rect(x + Math.ceil(w / 2) - 1, base - h, 1, h, '#b8ad94');
  fb.rect(x - Math.floor(w / 2) - 1, base - h + 2, 2, 6, '#f2ead8');
  fb.rect(x + 1, base - h + 1, 2, 9, '#f2ead8');
  fb.rect(x, base - h - 2, 1, 2, '#2a2016'); // wick
}

/* ---------- Library ---------- */

interface LibraryLayout {
  mask: Uint8Array;
  windows: Rect[];
  flames: [number, number][];
}

function panelledWall(fb: Framebuffer) {
  fb.vgrad(0, 0, fb.w, fb.h, [WOOD[1], WOOD[2], WOOD[2], WOOD[1]]);
  for (let x = 0; x < fb.w; x += 44) {
    fb.rect(x, 22, 2, fb.h, WOOD[0]);
    fb.rect(x + 2, 22, 1, fb.h, WOOD[3]);
  }
  fb.rect(0, 0, fb.w, 16, WOOD[3]);
  fb.rect(0, 16, fb.w, 2, WOOD[5]);
  fb.rect(0, 18, fb.w, 4, WOOD[0]);
  for (let x = 3; x < fb.w; x += 10) fb.rect(x, 5, 5, 6, WOOD[4]);
  fb.rect(0, 13, fb.w, 1, GOLD[1]);
}

/** A tall window (floor-to-ceiling) partly off-screen, with snow. Curtain on the inner edge. */
function tallWindow(fb: Framebuffer, x: number, y: number, w: number, h: number, mask: Uint8Array, curtainSide: 'left' | 'right') {
  for (let yy = 0; yy < h; yy++) {
    const t = yy / h;
    for (let xx = 0; xx < w; xx++) {
      const X = x + xx;
      const Y = y + yy;
      if (X < 0 || Y < 0 || X >= fb.w || Y >= fb.h) continue;
      const ground = t > 0.78;
      let col = ground ? (t > 0.84 ? SNOW[2] : SNOW[1]) : t < 0.3 ? NIGHT[0] : t < 0.55 ? NIGHT[1] : NIGHT[2];
      const tree = (cx: number, top: number) => t > top && t < 0.8 && Math.abs(xx - cx) < (t - top) * h * 0.35;
      if (!ground && (tree(w * 0.25, 0.42) || tree(w * 0.7, 0.5))) col = yy % 9 < 2 ? SNOW[2] : '#121a3c';
      fb.set(X, Y, c(col));
      mask[Y * fb.w + X] = 1;
    }
  }
  const bar = (bx: number, by: number, bw: number, bh: number) => {
    fb.rect(bx, by, bw, bh, WOOD[1]);
    for (let j = Math.max(0, by); j < Math.min(fb.h, by + bh); j++)
      for (let i = Math.max(0, bx); i < Math.min(fb.w, bx + bw); i++) mask[j * fb.w + i] = 0;
  };
  for (let bx = x; bx <= x + w; bx += 48) bar(bx - 2, y, 4, h);
  for (let by = y; by <= y + h; by += 60) bar(x, by - 2, w, 4);
  fb.rect(x - 6, y - 6, w + 12, 6, WOOD[4]);
  fb.rect(x - 6, y + h, w + 12, 8, WOOD[4]);
  fb.rect(x - 6, y + h, w + 12, 1, WOOD[6]);
  const cw = 30;
  const cx0 = curtainSide === 'right' ? x + w - cw + 8 : x - 8;
  for (let yy = y - 14; yy < y + h + 20; yy++) {
    for (let i = 0; i < cw; i++) {
      const fold = (i + (yy >> 5)) % 10;
      fb.set(cx0 + i, yy, c(fold < 3 ? '#5a1616' : fold < 7 ? '#3e0e0e' : '#2a0808'));
      const X = cx0 + i;
      if (X >= 0 && yy >= 0 && X < fb.w && yy < fb.h) mask[yy * fb.w + X] = 0;
    }
  }
  fb.rect(cx0, y + Math.round(h * 0.45), cw, 5, GOLD[2]);
  fb.rect(x - 14, y - 18, w + 28, 4, GOLD[2]);
  // frame bars painted after the glass
  for (let j = Math.max(0, y - 6); j < Math.min(fb.h, y); j++) for (let i = Math.max(0, x - 6); i < Math.min(fb.w, x + w + 6); i++) mask[j * fb.w + i] = 0;
}

/** Brass wall sconce: arm out from the wall, drip cup and a ~15 cm candle. */
function sconce(fb: Framebuffer, x: number, y: number, dir: 1 | -1): [number, number] {
  fb.rect(x - 4, y - 14, 9, 30, GOLD[1]);
  fb.rect(x - 3, y - 13, 7, 28, GOLD[2]);
  fb.rect(x - 2, y - 12, 2, 26, GOLD[3]);
  for (let i = 0; i < 22; i++) {
    const ax = x + dir * i;
    const ay = y + Math.round(Math.sin((i / 21) * Math.PI) * -6);
    fb.rect(ax, ay, 1, 3, i % 5 === 0 ? GOLD[3] : GOLD[2]);
  }
  const cx = x + dir * 22;
  fb.rect(cx - 8, y - 2, 17, 4, GOLD[2]);
  fb.rect(cx - 8, y - 2, 17, 1, GOLD[4]);
  candle(fb, cx, y - 2, 38, 7);
  return [cx, y - 42];
}

function plankFloor(fb: Framebuffer, y0: number) {
  if (y0 >= fb.h) return;
  fb.vgrad(0, y0, fb.w, fb.h - y0, [WOOD[4], WOOD[3], WOOD[2]]);
  const r = mulberry32(31);
  for (let y = y0 + 12; y < fb.h; y += 14) {
    fb.rect(0, y, fb.w, 1, WOOD[1]);
    for (let x = Math.floor(r() * 120); x < fb.w; x += 120 + Math.floor(r() * 80)) fb.rect(x, y - 13, 1, 13, WOOD[1]);
  }
  fb.rect(0, y0, fb.w, 3, WOOD[1]);
}

export const libraryScene: PixelScene<LibraryLayout, { flakes: Flake[] }> = {
  fps: 10,
  draw(fb, a) {
    panelledWall(fb);
    const floorY = a.y + a.h + 3;
    plankFloor(fb, floorY);

    const mask = new Uint8Array(fb.w * fb.h);
    const windows: Rect[] = [];
    const flames: [number, number][] = [];
    const f = 12;
    const leftEdge = a.x - f;
    const rightEdge = a.x + a.w + f;

    const gap = 44;
    const winTop = 34;
    const winH = Math.max(120, Math.min(floorY, fb.h) - winTop - 26);
    if (leftEdge - gap > 16) {
      const w = 220;
      const x = leftEdge - gap - w;
      tallWindow(fb, x, winTop, w, winH, mask, 'right');
      windows.push({ x: Math.max(0, x), y: winTop, w: leftEdge - gap - Math.max(0, x), h: winH });
    }
    if (fb.w - rightEdge - gap > 16) {
      const x = rightEdge + gap;
      tallWindow(fb, x, winTop, 220, winH, mask, 'left');
      windows.push({ x, y: winTop, w: Math.min(220, fb.w - x), h: winH });
    }

    fb.rect(leftEdge + 6, a.y - 18 + 6, a.w + f * 2, a.h + 18, '#0a0503');
    for (const px of [leftEdge, a.x + a.w]) {
      fb.rect(px, a.y - 6, f, a.h + 6, WOOD[4]);
      fb.rect(px, a.y - 6, 1, a.h + 6, WOOD[6]);
      fb.rect(px + f - 1, a.y - 6, 1, a.h + 6, WOOD[2]);
      for (const fx of [3, 6, 9]) for (let fy = a.y + 4; fy < a.y + a.h - 4; fy++) if (fy % 2) fb.set(px + fx, fy, c(WOOD[3]));
      fb.rect(px + 1, a.y - 4, f - 2, 4, GOLD[2]);
    }
    fb.rect(leftEdge - 6, a.y - 18, a.w + f * 2 + 12, 14, WOOD[4]);
    fb.rect(leftEdge - 6, a.y - 18, a.w + f * 2 + 12, 2, WOOD[6]);
    fb.rect(leftEdge - 6, a.y - 5, a.w + f * 2 + 12, 1, GOLD[2]);
    for (let dx = leftEdge - 4; dx < rightEdge + 4; dx += 6) fb.rect(dx, a.y - 14, 3, 5, WOOD[5]);

    // anything drawn over the glass after the view itself (curtains, frames, sconces) is indoors
    const glassSnap = fb.px.slice();
    const sy = Math.max(70, a.y + 60);
    if (leftEdge - 14 > 0) flames.push(sconce(fb, leftEdge - 10, sy, -1));
    if (rightEdge + 14 < fb.w) flames.push(sconce(fb, rightEdge + 10, sy, 1));

    for (let i = 0; i < mask.length; i++) if (mask[i] && fb.px[i] !== glassSnap[i]) mask[i] = 0;
    for (const [x, y] of flames) fb.light(x, y, 90, '#c88a40', 0.55);
    fb.light(a.x + a.w / 2, 0, Math.max(a.w, 220) * 0.7, '#a06a30', 0.28);
    fb.vignette(0.8);
    return { mask, windows, flames };
  },
  init: () => ({
    flakes: Array.from({ length: 120 }, () => ({ x: 0, y: -999, v: 0.25 + Math.random() * 0.45, p: Math.random() * 6 })),
  }),
  frame(fb, base, st, L, t) {
    fb.copyFrom(base);
    if (L.windows.length) {
      st.flakes.forEach((fl, i) => {
        const win = L.windows[i % L.windows.length];
        if (fl.y === -999) Object.assign(fl, { x: win.x + Math.random() * win.w, y: win.y + Math.random() * win.h });
        fl.y += fl.v;
        fl.x += Math.sin(t + fl.p) * 0.2;
        if (fl.y > win.y + win.h) {
          fl.y = win.y;
          fl.x = win.x + Math.random() * win.w;
        }
        const X = Math.round(fl.x);
        const Y = Math.round(fl.y);
        const pts = i % 5 === 0 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]];
        for (const [dx, dy] of pts) {
          const px = X + dx;
          const py = Y + dy;
          if (px >= 0 && py >= 0 && px < fb.w && py < fb.h && L.mask[py * fb.w + px]) fb.set(px, py, c(SNOW[3]));
        }
      });
    }
    for (const [x, y] of L.flames) {
      flame(fb, x, y + 2, 7);
      fb.light(x, y, 26, '#d8a850', 0.22 + Math.random() * 0.1);
    }
  },
};

/* ---------- Archive ---------- */

export interface ArchiveLayout {
  beam: { x0: number; y0: number; slope: number; width: number };
  /** The cellar window's glass (between the bars), where snow can be seen falling outside. */
  win: Rect;
  winMask: Uint8Array;
  /** The stove's firebox door, in art px (also used to aim a destroyed book). */
  door: Rect;
}

/**
 * Stove state driven by the archive page (times in seconds, performance.now()/1000):
 *  open / changedAt — the door swings open or shut over DOOR_SWING seconds from changedAt
 *  flareAt          — the fire roars as a book goes in
 *  ashAt            — ash and embers rise from the door as the book burns to dust
 */
export const stoveFx = { open: false, changedAt: -100, flareAt: -100, ashAt: -100 };
export const DOOR_SWING = 0.5;

export function resetStove() {
  stoveFx.open = false;
  stoveFx.changedAt = -100;
  stoveFx.flareAt = -100;
  stoveFx.ashAt = -100;
}

const IRON = ['#0c0c0e', '#16161a', '#202026', '#2c2c34', '#3c3c46', '#5a5a68'];

/** Cast-iron pot-belly stove (~45 cm belly, ~90 cm tall) at archive scale. Returns its door rect. */
function potBellyStove(fb: Framebuffer, cx: number, floorY: number): Rect {
  const bellyRx = 64;
  const bellyRy = 70;
  const by = floorY - 26 - bellyRy; // belly centre
  // shadow
  fb.ellipse(cx + 10, floorY, bellyRx + 10, 8, '#050302');
  // flue pipe up to the ceiling, with a damper and joints
  const pipeW = 30;
  fb.rect(cx - pipeW / 2, 0, pipeW, by - bellyRy - 30, IRON[2]);
  fb.rect(cx - pipeW / 2, 0, 4, by - bellyRy - 30, IRON[4]);
  fb.rect(cx + pipeW / 2 - 4, 0, 4, by - bellyRy - 30, IRON[1]);
  for (let jy = 20; jy < by - bellyRy - 30; jy += 60) fb.rect(cx - pipeW / 2 - 2, jy, pipeW + 4, 4, IRON[3]);
  const dy = Math.max(30, by - bellyRy - 70);
  fb.ellipse(cx, dy, 4, 4, IRON[5]);
  fb.rect(cx - 2, dy - 1, 22, 3, IRON[4]);
  // legs (curved feet)
  for (const lx of [-48, -18, 18, 48]) {
    fb.rect(cx + lx - 5, floorY - 26, 10, 18, IRON[2]);
    fb.rect(cx + lx - 8, floorY - 10, 16, 8, IRON[3]);
    fb.rect(cx + lx - 8, floorY - 10, 16, 1, IRON[5]);
  }
  // ash-pan base
  fb.rect(cx - 56, floorY - 40, 112, 16, IRON[2]);
  fb.rect(cx - 56, floorY - 40, 112, 2, IRON[4]);
  fb.rect(cx - 16, floorY - 34, 32, 6, IRON[0]);
  // belly with a highlight on the lit side
  for (let yy = -bellyRy; yy <= bellyRy; yy++) {
    const span = Math.round(bellyRx * Math.sqrt(1 - (yy * yy) / (bellyRy * bellyRy)));
    for (let xx = -span; xx <= span; xx++) {
      const u = xx / bellyRx;
      const v = yy / bellyRy;
      const lit = -u * 0.7 - v * 0.4;
      const col = lit > 0.55 ? IRON[5] : lit > 0.25 ? IRON[4] : lit > -0.2 ? IRON[3] : lit > -0.55 ? IRON[2] : IRON[1];
      fb.set(cx + xx, by + yy, c(col));
    }
  }
  // decorative band at the waist
  fb.rect(cx - bellyRx + 4, by - 6, bellyRx * 2 - 8, 4, GOLD[1]);
  fb.rect(cx - bellyRx + 4, by - 6, bellyRx * 2 - 8, 1, GOLD[3]);
  // upper collar and top plate
  fb.rect(cx - 44, by - bellyRy - 18, 88, 22, IRON[2]);
  fb.rect(cx - 44, by - bellyRy - 18, 88, 2, IRON[4]);
  fb.rect(cx - 52, by - bellyRy - 26, 104, 8, IRON[3]);
  fb.rect(cx - 52, by - bellyRy - 26, 104, 1, IRON[5]);
  fb.rect(cx - 20, by - bellyRy - 30, 40, 4, IRON[3]);
  // the firebox door
  const door: Rect = { x: cx - 30, y: by + 6, w: 60, h: 44 };
  fb.rect(door.x - 4, door.y - 4, door.w + 8, door.h + 8, IRON[1]);
  fb.rect(door.x - 4, door.y - 4, door.w + 8, 1, IRON[4]);
  fb.rect(door.x - 7, door.y + 8, 4, 8, IRON[4]); // hinges
  fb.rect(door.x - 7, door.y + door.h - 16, 4, 8, IRON[4]);
  return door;
}

/** The firebox door swings on its left hinges; behind it the fire burns, and roars when fed. */
function stoveFire(fb: Framebuffer, door: Rect, t: number) {
  const { x, y, w, h } = door;
  const k = Math.min(1, Math.max(0, (t - stoveFx.changedAt) / DOOR_SWING));
  const openness = stoveFx.open ? k : 1 - k; // 0 closed .. 1 fully open
  const since = t - stoveFx.flareAt;
  const flare = since >= 0 && since < 2.6 ? Math.sin((since / 2.6) * Math.PI) : 0;
  const flick = 0.75 + Math.sin(t * 7.1) * 0.1 + Math.sin(t * 12.7) * 0.08 + Math.random() * 0.07;

  if (openness > 0) {
    // the open firebox: coals and flames, taller when fed
    fb.rect(x, y, w, h, '#1a0602');
    fb.rect(x + 2, y + h - 6, w - 4, 6, '#ff6a10');
    for (let i = 0; i < w - 4; i += 3) fb.rect(x + 2 + i, y + h - 6, 1, 2, '#ffd060');
    const tall = 0.45 + 0.5 * flare;
    for (let xx = 0; xx < w; xx++) {
      const hgt = h * tall * (0.55 + 0.45 * Math.abs(Math.sin(xx * 0.7 + t * 14 + Math.sin(xx + t * 9))));
      for (let yy = 0; yy < hgt; yy++) {
        const f = yy / hgt;
        fb.set(x + xx, y + h - 6 - yy, c(f < 0.25 ? '#fff2b0' : f < 0.5 ? '#ffc040' : f < 0.8 ? '#ff7a18' : '#c03008'));
      }
    }
    fb.light(x + w / 2, y + h / 2, 120 + 90 * flare, '#ff8a30', (0.35 + 0.5 * flare) * Math.max(0.4, openness) * flick);
  }

  // the door itself: its face narrows as it swings out to the left of the hinges
  const faceW = Math.round(w * (1 - openness));
  if (faceW > 0) {
    fb.rect(x, y, faceW, h, IRON[2]);
    fb.rect(x, y, faceW, 1, IRON[4]);
    fb.rect(x, y + h - 2, faceW, 1, IRON[0]);
    if (openness === 0) {
      // closed: the mica window glows with the fire behind it
      const mx = x + 10;
      const my = y + 8;
      const mw = w - 20;
      const mh = h - 18;
      for (let yy = 0; yy < mh; yy++) {
        for (let xx = 0; xx < mw; xx++) {
          const v = (1 - yy / mh) * flick + Math.sin(xx * 0.9 + t * 6) * 0.08;
          fb.set(mx + xx, my + yy, c(v > 0.75 ? '#ffd060' : v > 0.5 ? '#ff9a28' : v > 0.28 ? '#d85a10' : '#7a2206'));
        }
      }
      for (let gx = mx + 6; gx < mx + mw; gx += 8) fb.rect(gx, my, 2, mh, IRON[1]);
      fb.rect(x + w - 8, y + h / 2 - 3, 10, 6, IRON[4]);
      fb.rect(x + w + 2, y + h / 2 - 1, 6, 2, GOLD[2]);
      fb.light(x + w / 2, y + h / 2, 120, '#c86020', 0.4 * flick);
    } else {
      fb.rect(x + faceW - 2, y, 2, h, IRON[1]); // the door's edge
    }
  }
  if (openness > 0) {
    // the swung-open door, seen edge-on to the left of the hinges, its back lit by the fire
    const backW = Math.max(3, Math.round(w * 0.42 * openness));
    fb.rect(x - 4 - backW, y - 2, backW, h + 4, IRON[3]);
    fb.rect(x - 4 - backW, y - 2, backW, 1, IRON[5]);
    fb.rect(x - 5, y - 2, 1, h + 4, '#c86020');
  }

  // sparks while roaring; grey ash and embers as the book burns to dust
  for (let i = 0; i < 26 * flare; i++) {
    const sx = x + w / 2 + Math.sin(i * 12.9 + t * 3) * (14 + i * 2.5);
    const sy = y - ((t * 120 + i * 37) % (90 + i * 4));
    fb.set(Math.round(sx), Math.round(sy), c(i % 3 ? '#ffb040' : '#fff2b0'));
  }
  const ash = t - stoveFx.ashAt;
  if (ash >= 0 && ash < 3) {
    for (let i = 0; i < 40; i++) {
      const life = ash - i * 0.05;
      if (life < 0 || life > 2.2) continue;
      const ax = x + w / 2 + Math.sin(i * 7.3) * 18 + Math.sin(life * 2 + i) * 10 * life;
      const ay = y + h * 0.4 - life * 55 - (i % 5) * 3;
      const col = life < 0.5 && i % 4 === 0 ? '#ff9a30' : i % 2 ? '#8a8480' : '#5a5650';
      fb.set(Math.round(ax), Math.round(ay), c(col));
      if (i % 3 === 0) fb.set(Math.round(ax) + 1, Math.round(ay), c(col));
    }
  }
}

function stoneWall(fb: Framebuffer) {
  const r = mulberry32(13);
  const bw = 110;
  const bh = 52;
  fb.rect(0, 0, fb.w, fb.h, STONE[0]);
  for (let row = 0; row * bh < fb.h; row++) {
    const y = row * bh;
    const off = row % 2 ? bw / 2 : 0;
    for (let x = -off; x < fb.w; x += bw) {
      const tone = 2 + Math.floor(r() * 3);
      const bx = x + 2;
      const by = y + 2;
      const w = bw - 4;
      const h = bh - 4;
      fb.rect(bx, by, w, h, STONE[tone]);
      fb.dither(bx, by, w, h, STONE[tone], STONE[tone - 1], 0.22);
      fb.rect(bx + 2, by, w - 6, 1, STONE[5]);
      fb.rect(bx, by + 2, 1, h - 6, STONE[Math.min(5, tone + 1)]);
      fb.rect(bx + 3, by + h - 1, w - 4, 1, STONE[1]);
      if (r() < 0.3) {
        const cx = bx + 10 + Math.floor(r() * (w - 30));
        fb.line(cx, by + 3, cx + 8 + Math.floor(r() * 10), by + 14 + Math.floor(r() * 16), STONE[1]);
      }
      if (r() < 0.2) fb.dither(bx + 4, by + h - 12, 30 + Math.floor(r() * 30), 10, STONE[tone], '#26361a', 0.45);
    }
  }
}

function cobweb(fb: Framebuffer, x: number, y: number, sx: 1 | -1, r: number) {
  const col = '#5e5a54';
  for (let k = 0; k < 6; k++) {
    const a = (k / 5) * (Math.PI / 2);
    fb.line(x, y, x + sx * Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r), col);
  }
  for (const f of [0.3, 0.55, 0.8]) {
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * (Math.PI / 2);
      fb.set(x + sx * Math.round(Math.cos(a) * r * f), y + Math.round(Math.sin(a) * r * f + Math.sin(i / 4) * 1.2), c(col));
    }
  }
}

function inBeam(B: ArchiveLayout['beam'], x: number, y: number) {
  if (y < B.y0) return false;
  const cx = B.x0 + (y - B.y0) * B.slope;
  return Math.abs(x - cx) < B.width / 2 + (y - B.y0) * 0.15;
}

export const archiveScene: PixelScene<ArchiveLayout, { flakes: { x: number; y: number; v: number; p: number }[] }> = {
  fps: 10,
  draw(fb, a) {
    stoneWall(fb);
    // the archive bookcase stands on a flagstone floor
    const floorY = a.y + a.h + 3;
    if (floorY < fb.h) {
      fb.rect(0, floorY, fb.w, fb.h - floorY, STONE[1]);
      fb.dither(0, floorY, fb.w, fb.h - floorY, STONE[1], STONE[2], 0.2);
      for (let y = floorY + 14; y < fb.h; y += 40) fb.rect(0, y, fb.w, 2, STONE[0]);
      fb.rect(0, floorY, fb.w, 3, STONE[0]);
    }
    // a plain, worn surround so the shelf sits in the wall
    fb.rect(a.x - 8 + 6, a.y - 12 + 6, a.w + 16, a.h + 12, '#050302');
    fb.rect(a.x - 8, a.y - 12, a.w + 16, a.h + 12, WOOD[3]);
    fb.rect(a.x - 8, a.y - 12, a.w + 16, 2, WOOD[5]);

    // cellar window high on the wall (~50 × 35 cm) with iron bars
    const wx = 24;
    const wy = 64;
    // fit beside the bookcase when there's room; on phones it sits above the shelves
    const ww = a.x - 40 >= 90 ? Math.min(150, a.x - 40) : 150;
    const wh = 96;
    fb.rect(wx - 10, wy - 10, ww + 20, wh + 20, STONE[5]);
    fb.rect(wx - 6, wy - 6, ww + 12, wh + 12, STONE[1]);
    fb.vgrad(wx, wy, ww, wh, [NIGHT[0], NIGHT[1], NIGHT[2]]);
    fb.ellipse(wx + ww - 36, wy + 28, 12, 12, '#e8e4cf');
    fb.ellipse(wx + ww - 31, wy + 24, 11, 11, NIGHT[1]);
    for (let s = 0; s < 14; s++) fb.set(wx + ((s * 37) % ww), wy + ((s * 23) % (wh - 10)), c('#c8d0ff'));
    for (let bx = wx + 18; bx < wx + ww; bx += 28) {
      fb.rect(bx, wy, 6, wh, '#1a1a1e');
      fb.rect(bx, wy, 2, wh, '#3a3a44');
    }
    fb.rect(wx, wy + Math.round(wh / 2) - 3, ww, 6, '#1a1a1e');
    fb.rect(wx - 12, wy + wh + 8, ww + 24, 8, STONE[5]);
    // snow banked on the outside sill
    for (let xx = wx; xx < wx + ww; xx++) {
      const hgt = 3 + Math.round(Math.sin(xx / 7) * 1.5 + Math.sin(xx / 17) * 1.5);
      fb.rect(xx, wy + wh - hgt, 1, hgt, SNOW[3]);
    }
    // glass = the window minus its bars; remember it so anything drawn over it later stays indoors
    const winMask = new Uint8Array(fb.w * fb.h);
    const glassRef = fb.px.slice();
    for (let yy = wy; yy < wy + wh - 6; yy++) {
      for (let xx = wx; xx < wx + ww; xx++) {
        const p = fb.px[yy * fb.w + xx];
        if (p !== c('#1a1a1e') && p !== c('#3a3a44')) winMask[yy * fb.w + xx] = 1;
      }
    }

    const beam = { x0: wx + ww / 2, y0: wy + wh, slope: 0.6, width: ww * 0.8 };
    const d = fb.image.data;
    for (let y = beam.y0; y < fb.h; y++) {
      for (let x = 0; x < fb.w; x++) {
        if (!inBeam(beam, x, y)) continue;
        const fade = Math.max(0, 1 - (y - beam.y0) / 320);
        if (fade * 0.45 > ((x * 7 + y * 13) % 16) / 16) {
          const i = (y * fb.w + x) * 4;
          d[i] = Math.min(255, d[i] + 20);
          d[i + 1] = Math.min(255, d[i + 1] + 24);
          d[i + 2] = Math.min(255, d[i + 2] + 38);
        }
      }
    }
    cobweb(fb, 0, 0, 1, 80);
    cobweb(fb, fb.w - 1, 0, -1, 70);

    // the pot-belly stove: beside the table on wide screens, in the foreground on phones
    const right = fb.w - (a.x + a.w);
    const door =
      right >= 80
        ? potBellyStove(fb, a.x + a.w + 18 + 64, floorY)
        : potBellyStove(fb, Math.round(fb.w / 2), fb.h + 24);
    for (let i = 0; i < winMask.length; i++) if (winMask[i] && fb.px[i] !== glassRef[i]) winMask[i] = 0;
    fb.vignette(1);
    return { beam, door, win: { x: wx, y: wy, w: ww, h: wh }, winMask };
  },
  init: () => ({
    flakes: Array.from({ length: 45 }, () => ({ x: Math.random(), y: Math.random(), v: 0.0025 + Math.random() * 0.004, p: Math.random() * 6 })),
  }),
  frame(fb, base, st, L, t) {
    fb.copyFrom(base);
    // snow drifting gently down outside the cellar window
    const W = L.win;
    for (const f of st.flakes) {
      f.y += f.v;
      if (f.y > 1) {
        f.y = 0;
        f.x = Math.random();
      }
      const X = Math.round(W.x + f.x * W.w + Math.sin(t * 0.6 + f.p) * 3);
      const Y = Math.round(W.y + f.y * W.h);
      if (X >= 0 && Y >= 0 && X < fb.w && Y < fb.h && L.winMask[Y * fb.w + X]) fb.set(X, Y, c(f.v > 0.005 ? SNOW[3] : SNOW[2]));
    }
    stoveFire(fb, L.door, t);
  },
};
