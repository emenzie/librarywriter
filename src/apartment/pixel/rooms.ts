import { Framebuffer, c, mulberry32 } from '../../pixel/engine';
import type { Rect } from '../../pixel/deskScene';
import type { PixelScene } from '../../components/PixelBackdrop';
import type { Instrument } from '../../lib/fonts';
import { animateSky, clipSky, newSky, newSkyState, paintCity, type Sky, type SkyState } from './city';
import { LEAF, SOFT, STEEL, WHITE, ceiling, monstera, oakFloor, shadow, sheer, snakePlant, steelFrame } from './props';

/*
 * The apartment's other rooms, drawn around real UI elements like the library's:
 *  - the bookshelf (around the white shelving)  ≈ 2.6 art px per cm
 *  - storage (around the shelves, with the shredder) ≈ 3 art px per cm
 *  - the desk (around the open book)
 */

/** Sunlight through a pane falling across the floor below it, mullions casting stripes. */
function sunPatch(fb: Framebuffer, pane: Rect, floorY: number, cols: number, slope = 0.8) {
  const d = fb.image.data;
  for (let y = floorY + 1; y < fb.h; y++) {
    const shift = (y - floorY) * slope;
    for (let x = 0; x < fb.w; x++) {
      const sx = x + shift;
      if (sx < pane.x || sx > pane.x + pane.w) continue;
      const rel = ((sx - pane.x) / pane.w) * cols;
      if (Math.abs(rel - Math.round(rel)) < 0.03) continue;
      const i = (y * fb.w + x) * 4;
      d[i] = Math.min(255, d[i] + 12);
      d[i + 1] = Math.min(255, d[i + 1] + 10);
      d[i + 2] = Math.min(255, d[i + 2] + 5);
    }
  }
}

/** A soft drop shadow behind a UI element so white shelving reads against a white wall. */
function dropShadow(fb: Framebuffer, a: Rect, off: number) {
  const d = fb.image.data;
  for (let y = a.y + off; y < a.y + a.h + off; y++) {
    for (let x = a.x + off; x < a.x + a.w + off; x++) {
      if (x < 0 || y < 0 || x >= fb.w || y >= fb.h) continue;
      const i = (y * fb.w + x) * 4;
      d[i] *= 0.93;
      d[i + 1] *= 0.93;
      d[i + 2] *= 0.93;
    }
  }
}

/* ---------- the bookshelf ---------- */

interface ShelfLayout {
  sky: Sky;
}

export const shelfScene: PixelScene<ShelfLayout, { sky: SkyState }> = {
  fps: 10,
  draw(fb, a) {
    const floorY = a.y + a.h + 3;
    fb.vgrad(0, 0, fb.w, Math.min(fb.h, floorY), [WHITE[0], WHITE[1], WHITE[2]]);
    ceiling(fb, 10, 150);
    if (floorY < fb.h) {
      fb.rect(0, floorY - 6, fb.w, 6, WHITE[0]);
      fb.rect(0, floorY - 6, fb.w, 1, WHITE[3]);
    }
    oakFloor(fb, floorY, 14);

    const sky = newSky(fb);
    const panes: { pane: Rect; side: 'left' | 'right' }[] = [];
    const gap = 30;
    const winTop = 30;
    const winBottom = Math.min(floorY - 6, fb.h + 40);
    const winH = Math.max(120, winBottom - winTop);
    const w = 230;
    if (a.x - gap > 20)
      panes.push({
        pane: { x: a.x - gap - w, y: winTop, w, h: winH },
        side: 'left',
      });
    if (fb.w - (a.x + a.w) - gap > 20)
      panes.push({
        pane: { x: a.x + a.w + gap, y: winTop, w, h: winH },
        side: 'right',
      });
    // the skyline sits in the part of the window you can actually see
    const seenBottom = Math.min(winTop + winH, fb.h);
    const ref = Math.max(90, (seenBottom - winTop) * 0.85);
    for (const { pane } of panes) paintCity(fb, sky, pane, { ref, baseY: seenBottom + 12, scale: 2 });
    const snap = fb.px.slice();
    for (const { pane, side } of panes) {
      steelFrame(fb, pane.x, pane.y, pane.w, pane.h, 2, [Math.round(pane.h * 0.2)], 4);
      if (floorY < fb.h) sunPatch(fb, pane, floorY, 2);
      const cw = 34;
      sheer(
        fb,
        side === 'left' ? pane.x - 10 : pane.x + pane.w - cw + 10,
        pane.y - 4,
        cw,
        Math.min(fb.h, winBottom) - pane.y + 4,
      );
    }

    // the shelving stands out from the wall
    dropShadow(fb, a, 6);
    if (floorY < fb.h) shadow(fb, a.x + a.w / 2, floorY + 2, a.w / 2 + 10, 4, 0.85);

    // plants either side of the shelves, at shelf scale (2.6 px/cm)
    if (floorY < fb.h + 40) {
      if (a.x > 70) snakePlant(fb, a.x - 30, floorY + 6, Math.min(170, Math.round(a.h * 0.45)), 4);
      if (fb.w - (a.x + a.w) > 70) monstera(fb, a.x + a.w + 36, floorY + 6, Math.min(170, Math.round(a.h * 0.45)), 6);
    }

    clipSky(fb, sky, snap);
    return { sky };
  },
  init: () => ({ sky: null as unknown as SkyState }),
  frame(fb, base, st, L, t) {
    fb.copyFrom(base);
    if (!L.sky.rects.length) return;
    if (!st.sky) st.sky = newSkyState(L.sky, fb.w, 8, 26);
    animateSky(fb, L.sky, st.sky, t);
  },
};

/* ---------- storage, with the shredder ---------- */

export interface StorageLayout {
  sky: Sky;
  /** The shredder's feed slot, in art px (also where a shredded book is aimed). */
  slot: Rect;
  /** The window onto the bin, where the shreds collect. */
  bin: Rect;
}

/**
 * Shredder state driven by the storage page (times in seconds, performance.now()/1000):
 *  runFrom / runUntil — the motor runs and strips fall into the bin
 *  pile               — how full the bin is (0..1)
 */
export const shredFx = {
  runFrom: -100,
  runUntil: -100,
  pile: 0.12,
  tint: '#cc7656',
};

export function resetShredder() {
  shredFx.runFrom = -100;
  shredFx.runUntil = -100;
  shredFx.pile = 0.12;
}

function brickWall(fb: Framebuffer) {
  const r = mulberry32(19);
  const bw = 60;
  const bh = 20;
  fb.rect(0, 0, fb.w, fb.h, '#e2dcd2'); // mortar
  for (let row = 0; row * bh < fb.h; row++) {
    const y = row * bh;
    const off = row % 2 ? bw / 2 : 0;
    for (let x = -off; x < fb.w; x += bw) {
      const tone = r();
      const col = tone < 0.2 ? '#ebe6de' : tone < 0.85 ? '#f3efe9' : '#faf8f4';
      fb.rect(x + 2, y + 2, bw - 3, bh - 3, col);
      fb.rect(x + 2, y + bh - 2, bw - 3, 1, '#d8d1c5');
    }
  }
}

function concreteFloor(fb: Framebuffer, y0: number) {
  if (y0 >= fb.h) return;
  fb.rect(0, y0, fb.w, fb.h - y0, '#d3cfc8');
  fb.dither(0, y0, fb.w, fb.h - y0, '#d3cfc8', '#c8c3bb', 0.18);
  for (let y = y0 + 40; y < fb.h; y += 80) fb.rect(0, y, fb.w, 1, '#bdb7ae');
  for (let x = 140; x < fb.w; x += 280) fb.rect(x, y0, 1, fb.h - y0, '#c4bfb6');
  fb.rect(0, y0, fb.w, 2, '#b6b0a6');
}

/** Moving boxes, ~40 cm cubes at storage scale, one taped shut, one open. */
function boxes(fb: Framebuffer, x: number, floorY: number) {
  const card = ['#d6b58a', '#c8a274', '#b88f60', '#e3c79f'];
  const s = 118;
  shadow(fb, x + s / 2 + 8, floorY + 2, s / 2 + 8, 5, 0.85);
  fb.rect(x, floorY - s, s, s, card[0]);
  fb.rect(x + s - 18, floorY - s, 18, s, card[1]);
  fb.rect(x, floorY - s, s, 3, card[3]);
  fb.rect(x + s / 2 - 8, floorY - s, 16, s * 0.4, '#e9dcc4'); // tape
  fb.rect(x + 14, floorY - s + 50, 44, 18, '#f6f1e6'); // label
  fb.rect(x + 18, floorY - s + 56, 30, 2, STEEL[3]);
  fb.rect(x + 18, floorY - s + 61, 20, 2, STEEL[3]);
  const s2 = 92;
  const x2 = x + 12;
  const y2 = floorY - s - s2;
  fb.rect(x2, y2, s2, s2, card[0]);
  fb.rect(x2 + s2 - 14, y2, 14, s2, card[1]);
  // open flaps
  fb.rect(x2 - 6, y2 - 4, s2 / 2, 6, card[2]);
  fb.rect(x2 + s2 / 2 + 6, y2 - 4, s2 / 2, 6, card[3]);
  fb.rect(x2 + 4, y2 + 2, s2 - 8, 6, card[2]);
  // a rolled poster sticking out
  fb.rect(x2 + 24, y2 - 40, 9, 44, '#f1ead8');
  fb.rect(x2 + 24, y2 - 40, 9, 3, SOFT.terra);
}

const SHRED = {
  body: ['#f4f3f0', '#e4e2dd', '#cfccc5'],
  head: ['#2b2b30', '#3c3c43', '#55555e', '#1c1c20'],
};

/** An office shredder (~36 × 62 cm) on casters. Returns its slot and bin window. */
function shredder(fb: Framebuffer, cx: number, floorY: number): { slot: Rect; bin: Rect } {
  const w = 112;
  const bodyTop = floorY - 152;
  shadow(fb, cx + 8, floorY + 2, w / 2 + 10, 6, 0.8);
  // casters
  for (const wx of [cx - w / 2 + 10, cx + w / 2 - 14]) {
    fb.rect(wx, floorY - 8, 6, 4, STEEL[2]);
    fb.ellipse(wx + 3, floorY - 3, 4, 3, STEEL[0]);
  }
  // bin body, a little tapered
  for (let y = bodyTop; y < floorY - 8; y++) {
    const inset = Math.round(((y - bodyTop) / 150) * 4);
    fb.rect(cx - w / 2 + inset, y, w - inset * 2, 1, SHRED.body[0]);
    fb.rect(cx + w / 2 - inset - 14, y, 14, 1, SHRED.body[1]);
    fb.set(cx - w / 2 + inset, y, c(SHRED.body[2]));
  }
  fb.rect(cx - w / 2 + 4, floorY - 10, w - 8, 2, SHRED.body[2]);
  // smoked window onto the bin
  const bin: Rect = { x: cx - 38, y: bodyTop + 22, w: 66, h: 104 };
  fb.rect(bin.x - 2, bin.y - 2, bin.w + 4, bin.h + 4, SHRED.body[2]);
  fb.rect(bin.x, bin.y, bin.w, bin.h, '#6f7881');
  fb.dither(bin.x, bin.y, bin.w, bin.h, '#6f7881', '#7d868e', 0.25);
  fb.rect(bin.x + 3, bin.y + 3, 2, bin.h - 6, '#9aa3ab');
  // finger grip
  fb.rect(cx - 16, bodyTop + 8, 32, 4, SHRED.body[2]);
  // head unit
  const headTop = bodyTop - 30;
  fb.rect(cx - w / 2 - 2, headTop, w + 4, 30, SHRED.head[0]);
  fb.rect(cx - w / 2 - 2, headTop, w + 4, 8, SHRED.head[1]); // top surface, seen from above
  fb.rect(cx - w / 2 - 2, headTop, w + 4, 1, SHRED.head[2]);
  fb.rect(cx - w / 2 - 2, headTop + 29, w + 4, 1, SHRED.head[3]);
  // the feed slot along the top
  const slot: Rect = { x: cx - 40, y: headTop + 3, w: 80, h: 3 };
  fb.rect(slot.x - 1, slot.y - 1, slot.w + 2, slot.h + 2, SHRED.head[2]);
  fb.rect(slot.x, slot.y, slot.w, slot.h, '#050506');
  // controls: a rocker switch and an LED (lit in the frame)
  fb.rect(cx + w / 2 - 26, headTop + 13, 12, 8, SHRED.head[3]);
  fb.rect(cx + w / 2 - 25, headTop + 14, 5, 6, SHRED.head[2]);
  fb.rect(cx - w / 2 + 8, headTop + 14, 22, 2, SHRED.head[2]);
  return { slot, bin };
}

function runShredder(fb: Framebuffer, L: StorageLayout, t: number) {
  const running = t >= shredFx.runFrom && t < shredFx.runUntil;
  const { bin, slot } = L;
  // pile of strips, grows while running
  if (running) shredFx.pile = Math.min(0.9, shredFx.pile + 0.0035);
  const ph = Math.round(bin.h * shredFx.pile);
  const r = mulberry32(5);
  for (let x = bin.x; x < bin.x + bin.w; x++) {
    const top = bin.y + bin.h - ph + Math.round(Math.sin(x * 0.4) * 2 + Math.sin(x * 1.3) * 1.5);
    for (let y = Math.max(bin.y, top); y < bin.y + bin.h; y++) {
      const k = r();
      fb.set(x, y, c(k < 0.08 ? shredFx.tint : (x + Math.floor(y / 3)) % 3 === 0 ? '#d9d2c3' : '#f1ebdd'));
    }
  }
  // falling strips while it runs
  if (running) {
    for (let i = 0; i < 16; i++) {
      const sx = bin.x + 4 + ((i * 37) % (bin.w - 8));
      const fall = ((t * 90 + i * 23) % (bin.h - ph + 10)) - 6;
      for (let k = 0; k < 7; k++) {
        const y = bin.y + fall + k;
        if (y >= bin.y && y < bin.y + bin.h - ph) fb.set(sx, Math.round(y), c(i % 5 === 0 ? shredFx.tint : '#f6f1e6'));
      }
    }
    // the head hums: little motion ticks either side
    if (Math.floor(t * 20) % 2) {
      for (const sx of [slot.x - 26, slot.x + slot.w + 22]) {
        fb.rect(sx, slot.y + 10, 3, 1, STEEL[3]);
        fb.rect(sx + 1, slot.y + 15, 3, 1, STEEL[3]);
      }
    }
    // teeth flicker in the slot
    for (let x = slot.x + 2; x < slot.x + slot.w - 2; x += 4) fb.set(x + (Math.floor(t * 30) % 2), slot.y + 1, c('#8a8a92'));
  }
  // LED
  const lx = slot.x + slot.w + 12;
  fb.rect(lx, slot.y + 13, 3, 3, running ? (Math.floor(t * 8) % 2 ? '#5aff7a' : '#2ad24a') : '#2f7a3e');
  if (running) fb.light(lx + 1, slot.y + 14, 10, '#5aff7a', 0.3);
}

export const storageScene: PixelScene<StorageLayout, { sky: SkyState }> = {
  fps: 12,
  draw(fb, a) {
    brickWall(fb);
    const floorY = a.y + a.h + 3;
    concreteFloor(fb, floorY);
    // white-painted plinth the shelves stand against
    dropShadow(fb, a, 6);

    // a window high on the wall, with the city beyond
    const sky = newSky(fb);
    let snap: Uint32Array | null = null;
    // a window high on the wall, beside the shelves (on phones there's no wall to spare)
    if (a.x >= 70) {
      const wx = 24;
      const wy = 64;
      const ww = a.x - 40 >= 90 ? Math.min(160, a.x - 40) : 150;
      const wh = 100;
      fb.rect(wx - 8, wy - 8, ww + 16, wh + 16, WHITE[0]);
      fb.rect(wx - 8, wy + wh + 6, ww + 16, 4, WHITE[3]);
      const pane = { x: wx, y: wy, w: ww, h: wh };
      paintCity(fb, sky, pane, { ref: 120, baseY: wy + wh + 8, scale: 2 });
      snap = fb.px.slice();
      steelFrame(fb, wx, wy, ww, wh, 2, [], 3);
      // a trailing plant on the sill
      fb.rect(wx + 10, wy + wh - 14, 18, 14, SOFT.terra);
      fb.rect(wx + 10, wy + wh - 14, 18, 2, SOFT.terraDk);
      for (let v = 0; v < 4; v++)
        for (let k = 0; k < 30 + v * 12; k++) {
          const vx = wx + 12 + v * 4 + Math.round(Math.sin(k / 6 + v) * 3);
          const vy = wy + wh - 12 + k;
          fb.set(vx, vy, c(LEAF[1]));
          if (k % 5 === 0) fb.rect(vx - 2, vy, 3, 2, k % 10 ? LEAF[3] : LEAF[4]);
        }
      for (let k = 0; k < 10; k++) fb.rect(wx + 8 + k * 2, wy + wh - 18 - (k % 3) * 2, 3, 3, k % 2 ? LEAF[3] : LEAF[2]);
      sunPatch(fb, pane, floorY, 2, 1.1);
    }

    // boxes under the window, when there's floor for them
    if (a.x >= 150 && floorY < fb.h + 60) boxes(fb, Math.max(10, a.x - 150), floorY);

    // the shredder: beside the shelves on wide screens, in the foreground on phones
    const right = fb.w - (a.x + a.w);
    const { slot, bin } =
      right >= 80 ? shredder(fb, a.x + a.w + 14 + 58, floorY) : shredder(fb, Math.round(fb.w / 2), fb.h + 104); // phones: just the head and slot peek up from the bottom
    if (snap) clipSky(fb, sky, snap);
    return { sky, slot, bin };
  },
  init: () => ({ sky: null as unknown as SkyState }),
  frame(fb, base, st, L, t) {
    fb.copyFrom(base);
    if (L.sky.rects.length) {
      if (!st.sky) st.sky = newSkyState(L.sky, fb.w, 3, 18);
      animateSky(fb, L.sky, st.sky, t);
    }
    runShredder(fb, L, t);
  },
};

/* ---------- the desk ---------- */

function oakDesk(fb: Framebuffer, plankH: number) {
  const r = mulberry32(23);
  for (let py = 0; py < fb.h; py += plankH) {
    const ph = r() * 80;
    const light = r() < 0.5;
    const base = light ? '#f1e1c4' : '#ecd9b8';
    const grain = light ? '#e6d1ac' : '#e1cba4';
    for (let y = py; y < Math.min(fb.h, py + plankH); y++) {
      for (let x = 0; x < fb.w; x++) {
        const g = Math.sin(x / 37 + ph + Math.sin(x / 97 + y / 11) * 2.2) + Math.sin(x / 11 + y * 0.7) * 0.15;
        fb.set(x, y, c(g > 0.97 ? grain : base));
      }
    }
    fb.rect(0, py, fb.w, 1, '#d8bf96');
  }
}

/** Grey wool-felt desk pad with softly rounded corners. */
function feltPad(fb: Framebuffer, m: Rect) {
  shadow(fb, m.x + m.w / 2 + 3, m.y + m.h / 2 + 3, m.w / 2, m.h / 2, 0.9);
  fb.rect(m.x, m.y, m.w, m.h, '#cdc9c2');
  fb.dither(m.x, m.y, m.w, m.h, '#cdc9c2', '#c3beb6', 0.22);
  fb.frame(m.x, m.y, m.w, m.h, '#b8b3aa');
  fb.frame(m.x + 4, m.y + 4, m.w - 8, m.h - 8, '#c0bbb3');
  // round the corners
  for (const [cx, cy, sx, sy] of [
    [m.x, m.y, 1, 1],
    [m.x + m.w - 1, m.y, -1, 1],
    [m.x, m.y + m.h - 1, 1, -1],
    [m.x + m.w - 1, m.y + m.h - 1, -1, -1],
  ])
    for (const [dx, dy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [2, 0],
      [0, 2],
    ])
      fb.set(cx + dx * sx, cy + dy * sy, fb.get(cx + (dx + 4) * sx, cy - 4 * sy));
}

/** A succulent in a small concrete pot, seen from above. */
function succulent(fb: Framebuffer, cx: number, cy: number, s: number) {
  const r = Math.round(s / 2);
  shadow(fb, cx + 3, cy + 4, r + 2, r + 2, 0.85);
  fb.ellipse(cx, cy, r, r, '#bcb7af');
  fb.ellipse(cx, cy, r - 2, r - 2, '#a9a49b');
  fb.ellipse(cx, cy, r - 3, r - 3, '#6b5a48'); // soil
  const rr = mulberry32(2);
  for (let ring = 3; ring >= 1; ring--) {
    const n = ring * 5;
    const len = (r - 2) * (ring / 3) + 1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring * 0.4 + rr() * 0.2;
      for (let k = 0; k < len; k++) {
        const w = Math.max(0, Math.round((1 - k / len) * (ring + 1)));
        for (let o = -w; o <= w; o++) {
          const px = Math.round(cx + Math.cos(a) * k - Math.sin(a) * o * 0.6);
          const py = Math.round(cy + Math.sin(a) * k + Math.cos(a) * o * 0.6);
          fb.set(px, py, c(ring === 3 ? '#7fa68a' : ring === 2 ? '#94bc9c' : '#b4d4b4'));
        }
      }
      fb.set(Math.round(cx + Math.cos(a) * len), Math.round(cy + Math.sin(a) * len), c('#d07a6a'));
    }
  }
  fb.ellipse(cx, cy, 2, 2, '#cfe6c8');
}

/** A modern matte-black fountain pen with a brushed steel nib and clip. (x,y) = nib tip. */
function modernPen(fb: Framebuffer, x: number, y: number, angle: number, len: number, thick: number) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const half = thick / 2;
  const at = (t: number, o: number) => [Math.round(x + dx * t - dy * o), Math.round(y + dy * t + dx * o)] as const;
  const nib = len * 0.12;
  const section = len * 0.22;
  for (let t = nib; t < len; t += 0.5)
    for (let o = -half; o <= half; o += 0.5) {
      const [sx, sy] = at(t, o);
      fb.set(sx + Math.ceil(thick * 0.5), sy + Math.ceil(thick * 0.6), c('#c9b691'));
    }
  for (let t = 0; t < len; t += 0.5) {
    let w = half;
    let cols: [string, string, string];
    if (t < nib) {
      w = Math.max(0.5, (t / nib) * half * 0.85);
      cols = ['#f0f0f2', '#c4c4ca', '#8a8a92'];
    } else if (t < section) {
      w = half * 0.82;
      cols = ['#5a5a62', '#2a2a30', '#141416'];
    } else if (t > len * 0.6 && t < len * 0.625) {
      cols = ['#f0f0f2', '#c4c4ca', '#8a8a92']; // steel cap band
    } else {
      cols = ['#55555e', '#26262b', '#0e0e10'];
    }
    for (let o = -w; o <= w; o += 0.5) {
      const [px, py] = at(t, o);
      const col = o < -w + Math.max(0.6, thick * 0.2) ? cols[0] : o > w - Math.max(0.6, thick * 0.2) ? cols[2] : cols[1];
      fb.set(px, py, c(col));
    }
  }
  // the nib's slit
  for (let t = 1; t < nib * 0.75; t += 0.5) {
    const [px, py] = at(t, 0);
    fb.set(px, py, c('#6a6a72'));
  }
  // a slim steel clip along the cap
  for (let t = len * 0.64; t < len * 0.93; t += 0.5) {
    const [px, py] = at(t, -half - 0.5);
    fb.set(px, py, c('#d8d8dc'));
  }
}

function drawAptDesk(fb: Framebuffer, book: Rect, instrument: Instrument) {
  const pages = book.w > book.h * 1.2 ? 2 : 1;
  const unit = book.w / pages / 15;
  oakDesk(fb, Math.max(30, Math.round(unit * 14)));
  const side = Math.min(book.x, fb.w - book.x - book.w);
  const margin = Math.max(6, Math.min(26, Math.floor(side * 0.3)));
  const vMargin = Math.min(margin, 12);
  const mat: Rect = {
    x: book.x - margin,
    y: book.y - vMargin,
    w: book.w + margin * 2,
    h: book.h + vMargin * 2,
  };
  feltPad(fb, mat);
  const right = fb.w - (mat.x + mat.w);
  const left = mat.x;
  const potS = Math.round(unit * 6);
  const penLen = Math.round(unit * 10);
  const penThick = Math.max(3, Math.round(unit * 0.7));
  if (right >= 20 && left >= 20) {
    succulent(fb, Math.round(mat.x - Math.max(potS * 0.45, Math.min(potS * 0.9, left / 2))), mat.y + potS, potS);
    if (instrument === 'pen')
      modernPen(
        fb,
        mat.x + mat.w + Math.max(6, Math.round(right * 0.14)),
        mat.y + Math.round(mat.h * 0.3),
        1.25,
        penLen,
        penThick,
      );
  } else {
    if (instrument === 'pen')
      modernPen(
        fb,
        fb.w - Math.round(penLen * 0.62),
        fb.h - 10,
        -0.3,
        Math.max(90, Math.round(penLen * 0.9)),
        Math.max(4, penThick),
      );
    succulent(fb, Math.round(potS * 0.25), Math.max(potS, mat.y - 6), Math.max(30, potS));
  }
  return { mat };
}

const aptDesks = new Map<Instrument, PixelScene<{ mat: Rect }, null>>();
export function aptDeskScene(instrument: Instrument): PixelScene<{ mat: Rect }, null> {
  let s = aptDesks.get(instrument);
  if (!s) {
    s = {
      fps: 1,
      draw: (fb, a) => drawAptDesk(fb, a, instrument),
      init: () => null,
    };
    aptDesks.set(instrument, s);
  }
  return s;
}
