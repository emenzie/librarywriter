import { Framebuffer, bayer, c, mulberry32 } from '../../pixel/engine';
import type { Rect } from '../../pixel/deskScene';

/*
 * The city seen from a high-rise on a bright day: a pale blue sky, hazy far
 * towers, and nearer buildings with window grids, setbacks, water tanks and
 * antennas. Buildings are laid out in room coordinates, so every window in a
 * room looks out on the same skyline. Clouds, planes and birds are drawn only
 * where sky is actually visible (never over a building or anything indoors).
 */

export const SKY = ['#78b0e2', '#8fc0ea', '#a8cff0', '#c3def5', '#dbecf9', '#ecf5fc'];
const FAR = ['#c3d5e6', '#b6cbdf', '#cddcea'];
const MID = ['#a3bbd2', '#94aec8', '#b4c8db', '#8aa3be'];
const NEAR = ['#8099b6', '#7089a8', '#5f7898', '#94accb', '#52698a'];
const GLASSY = ['#a6c8e6', '#c2dcf1', '#8db1d4', '#dcecf8'];
const BRICK = ['#b98e78', '#a67b66', '#c9a08a'];

export interface Sky {
  /** 1 where sky shows through the glass. */
  mask: Uint8Array;
  /** The glass rects (for placing clouds). */
  rects: Rect[];
}

export function newSky(fb: Framebuffer): Sky {
  return { mask: new Uint8Array(fb.w * fb.h), rects: [] };
}

interface Building {
  x: number;
  w: number;
  /** height as a fraction of the reference height */
  h: number;
  kind: number;
  seed: number;
}

function skyline(
  seed: number,
  from: number,
  to: number,
  minW: number,
  maxW: number,
  minH: number,
  maxH: number,
  gap: number,
): Building[] {
  const r = mulberry32(seed);
  const out: Building[] = [];
  let x = from;
  while (x < to) {
    const w = minW + Math.floor(r() * (maxW - minW));
    out.push({
      x,
      w,
      h: minH + r() * (maxH - minH),
      kind: Math.floor(r() * 6),
      seed: Math.floor(r() * 1e6),
    });
    x += w + Math.floor(r() * gap);
  }
  return out;
}

/**
 * Paint the city into a pane of glass. `ref` sets the scale (px of building height per unit);
 * pass the same ref and horizon for every window in a room so the skyline lines up.
 */
export function paintCity(
  fb: Framebuffer,
  sky: Sky,
  pane: Rect,
  opts: {
    ref?: number;
    baseY?: number;
    sun?: { x: number; y: number } | null;
    scale?: number;
  } = {},
) {
  const { x: X, y: Y, w: W, h: H } = pane;
  const ref = opts.ref ?? H;
  const baseY = opts.baseY ?? Y + H;
  const s = opts.scale ?? 1; // building detail scale (1 = window cells of ~3 px)
  const inPane = (x: number, y: number) => x >= X && y >= Y && x < X + W && y < Y + H && x >= 0 && y >= 0 && x < fb.w && y < fb.h;
  const put = (x: number, y: number, col: number) => {
    if (inPane(x, y)) {
      fb.px[y * fb.w + x] = col;
      sky.mask[y * fb.w + x] = 0;
    }
  };
  const box = (x: number, y: number, w: number, h: number, col: string) => {
    const v = c(col);
    for (let yy = Math.max(Y, Math.round(y)); yy < Math.min(Y + H, Math.round(y + h)); yy++)
      for (let xx = Math.max(X, Math.round(x)); xx < Math.min(X + W, Math.round(x + w)); xx++) put(xx, yy, v);
  };

  // sky, brightening towards the horizon
  const skyTop = baseY - ref * 1.15;
  for (let yy = Y; yy < Y + H; yy++) {
    const t = Math.max(0, Math.min(1, (yy - skyTop) / (baseY - skyTop)));
    const f = t * (SKY.length - 1);
    const i = Math.min(SKY.length - 2, Math.floor(f));
    for (let xx = X; xx < X + W; xx++) {
      if (xx < 0 || yy < 0 || xx >= fb.w || yy >= fb.h) continue;
      fb.px[yy * fb.w + xx] = c(f - i > bayer(xx, yy) ? SKY[i + 1] : SKY[i]);
      sky.mask[yy * fb.w + xx] = 1;
    }
  }
  if (opts.sun) {
    // a crisp sun with flat, stepped halo rings (no speckle)
    const { x: sx, y: sy } = opts.sun;
    const rings: [number, string][] = [
      [Math.round(ref * 0.12), SKY[3]],
      [Math.round(ref * 0.085), SKY[4]],
      [Math.round(ref * 0.06), SKY[5]],
      [Math.round(ref * 0.04), '#fffbea'],
      [Math.round(ref * 0.03), '#ffffff'],
    ];
    for (const [rr, col] of rings) {
      const v = c(col);
      for (let yy = -rr; yy <= rr; yy++)
        for (let xx = -rr; xx <= rr; xx++)
          if (xx * xx + yy * yy <= rr * rr && inPane(sx + xx, sy + yy)) fb.px[(sy + yy) * fb.w + sx + xx] = v;
    }
  }
  sky.rects.push(pane);

  const span = [-60, fb.w + 60] as const;

  // far towers: hazy silhouettes
  for (const b of skyline(101, span[0], span[1], 10 * s, 26 * s, 0.32, 0.62, 3)) {
    const top = baseY - b.h * ref;
    box(b.x, top, b.w, baseY - top, b.kind % 2 ? FAR[0] : FAR[1]);
    if (b.kind === 3) box(b.x + b.w / 2 - 1, top - 8 * s, 1, 8 * s, FAR[1]);
    if (b.kind === 5) box(b.x + 2, top - 3 * s, b.w - 4, 3 * s, FAR[0]);
    for (let yy = top + 3; yy < baseY; yy += 4 * s) box(b.x + 1, yy, b.w - 2, 1, FAR[2]);
  }

  // middle distance: plainer blocks with faint window rows
  for (const b of skyline(202, span[0] + 7, span[1], 14 * s, 34 * s, 0.2, 0.48, 6)) {
    const top = baseY - b.h * ref;
    const face = MID[b.kind % 3];
    box(b.x, top, b.w, baseY - top, face);
    box(b.x + b.w - Math.max(2, Math.round(b.w * 0.18)), top, Math.max(2, Math.round(b.w * 0.18)), baseY - top, MID[3]);
    box(b.x, top, b.w, 1, MID[2]);
    for (let yy = top + 3; yy < baseY; yy += 3 * s)
      for (let xx = b.x + 2; xx < b.x + b.w - 3; xx += 3 * s) box(xx, yy, 1, 1, (xx + yy) % 7 ? MID[3] : MID[2]);
  }

  // near buildings: the street's towers, with real detail
  for (const b of skyline(303, span[0] + 18, span[1], 22 * s, 52 * s, 0.08, 0.36, 10)) {
    const r = mulberry32(b.seed);
    const top = baseY - b.h * ref;
    const glassy = b.kind === 0 || b.kind === 3;
    const brick = b.kind === 5;
    const face = glassy ? GLASSY[0] : brick ? BRICK[0] : NEAR[b.kind % 2];
    const side = glassy ? GLASSY[2] : brick ? BRICK[1] : NEAR[2];
    const sideW = Math.max(3, Math.round(b.w * 0.2));
    // a setback tier on some towers
    if (b.kind === 1 || b.kind === 3) {
      const tw = Math.round(b.w * 0.6);
      const tx = b.x + Math.round((b.w - tw) / 2);
      const th = Math.round(ref * (0.06 + r() * 0.05));
      box(tx, top - th, tw, th, face);
      box(tx + tw - Math.max(2, Math.round(tw * 0.2)), top - th, Math.max(2, Math.round(tw * 0.2)), th, side);
      box(tx, top - th, tw, 1, glassy ? GLASSY[3] : NEAR[3]);
      if (b.kind === 3) box(tx + Math.round(tw / 2), top - th - 14 * s, 1, 14 * s, NEAR[4]);
    }
    box(b.x, top, b.w, baseY - top, face);
    box(b.x + b.w - sideW, top, sideW, baseY - top, side);
    box(b.x - 1, top - 1, b.w + 2, 2, glassy ? GLASSY[3] : brick ? BRICK[2] : NEAR[3]); // parapet
    if (glassy) {
      // curtain wall: vertical mullions with sky reflected in bands
      for (let xx = b.x + 2; xx < b.x + b.w - sideW; xx += 4 * s) box(xx, top + 2, 1, baseY - top, GLASSY[2]);
      for (let yy = top + 2; yy < baseY; yy++) {
        const band = Math.floor((yy - top) / (10 * s)) % 3 === 1;
        if (band) for (let xx = b.x + 3; xx < b.x + b.w - sideW; xx += 4 * s) box(xx, yy, 2 * s, 1, GLASSY[1]);
      }
      box(b.x + 1, top + 2, 1, baseY - top, GLASSY[3]);
    } else {
      // punched windows in rows, a few catching the sun
      const cw = 3 * s;
      const rh = 4 * s;
      for (let yy = top + 4; yy < baseY; yy += rh)
        for (let xx = b.x + 2; xx < b.x + b.w - sideW - 1; xx += cw) {
          const lit = r() < 0.12;
          box(xx, yy, 2 * s - (s > 1 ? 1 : 0), 2 * s, lit ? '#e8f2fb' : brick ? '#6f5446' : NEAR[4]);
        }
    }
    if (b.kind === 2 || b.kind === 5) tank(box, b.x + Math.round(b.w * (0.2 + r() * 0.4)), top - 1, s, false);
    if (b.kind === 4) {
      box(b.x + Math.round(b.w * 0.7), top - 18 * s, 1, 18 * s, NEAR[4]);
      box(b.x + Math.round(b.w * 0.7) - 2, top - 10 * s, 5, 1, NEAR[4]);
    }
  }
}

/** A New York-style wooden water tank on stilts. */
function tank(
  box: (x: number, y: number, w: number, h: number, col: string) => void,
  x: number,
  roof: number,
  s: number,
  far: boolean,
) {
  const w = 7 * s;
  const h = 7 * s;
  const legs = 4 * s;
  const wood = far ? ['#a8b4c0', '#98a6b4'] : ['#8a6a50', '#6e5240'];
  box(x + 1, roof - legs, 1, legs, wood[1]);
  box(x + w - 2, roof - legs, 1, legs, wood[1]);
  box(x, roof - legs - h, w, h, wood[0]);
  box(x + w - 2 * s, roof - legs - h, 2 * s, h, wood[1]);
  for (let k = 1; k < 3; k++) box(x, roof - legs - h + Math.round((k * h) / 3), w, 1, wood[1]);
  for (let k = 0; k < Math.ceil(w / 2); k++)
    box(x + k, roof - legs - h - (k > w / 4 ? Math.ceil(w / 2) - k : k) - 1, Math.max(1, w - 2 * k), 1, wood[1]);
}

/** Anything painted over the glass after the view (frames, curtains, furniture) is indoors. */
export function clipSky(fb: Framebuffer, sky: Sky, snapshot: Uint32Array) {
  for (let i = 0; i < sky.mask.length; i++) if (sky.mask[i] && fb.px[i] !== snapshot[i]) sky.mask[i] = 0;
}

/* ---------- moving parts: clouds, a passing plane, a few birds ---------- */

interface Cloud {
  x: number;
  y: number;
  v: number;
  pts: { dx: number; dy: number; col: number }[];
  w: number;
}

export interface SkyState {
  clouds: Cloud[];
  plane: { x: number; y: number; dir: 1 | -1; at: number } | null;
  nextPlane: number;
  birds: { x: number; y: number; dir: 1 | -1; at: number } | null;
  nextBirds: number;
}

function makeCloud(r: () => number, size: number): Cloud {
  const puffs = 3 + Math.floor(r() * 3);
  const w = Math.round(size * (1.4 + r()));
  const cells = new Map<string, number>();
  const white = c('#ffffff');
  const soft = c('#eef5fb');
  const shade = c('#d6e6f4');
  for (let p = 0; p < puffs; p++) {
    const cx = Math.round((p / Math.max(1, puffs - 1)) * w);
    const rx = Math.round(size * (0.35 + r() * 0.3));
    const ry = Math.round(rx * (0.55 + r() * 0.25));
    const cy = -Math.round(ry * (p === 0 || p === puffs - 1 ? 0.3 : 0.8));
    for (let dy = -ry; dy <= 0; dy++) {
      const span = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry || 1)));
      for (let dx = -span; dx <= span; dx++) cells.set(`${cx + dx},${cy + dy}`, 1);
    }
  }
  const pts: Cloud['pts'] = [];
  for (const key of cells.keys()) {
    const [dx, dy] = key.split(',').map(Number);
    const below = cells.has(`${dx},${dy + 2}`);
    const above = cells.has(`${dx},${dy - 1}`);
    pts.push({
      dx,
      dy,
      col: !below ? shade : !above ? white : (dx + dy) % 5 === 0 ? soft : white,
    });
  }
  return { x: 0, y: 0, v: 0, pts, w: w + size };
}

export function newSkyState(sky: Sky, fbW: number, count = 7, size = 16): SkyState {
  const r = mulberry32(77);
  const top = Math.min(...sky.rects.map((p) => p.y));
  const bottom = Math.max(...sky.rects.map((p) => p.y + p.h));
  const clouds = Array.from({ length: count }, (_, i) => {
    const cl = makeCloud(r, Math.round(size * (0.6 + r() * 0.8)));
    cl.x = (i / count) * (fbW + cl.w) - cl.w + r() * 30;
    cl.y = top + 10 + r() * (bottom - top) * 0.32;
    cl.v = 0.04 + r() * 0.05;
    return cl;
  });
  return {
    clouds,
    plane: null,
    nextPlane: 6 + Math.random() * 10,
    birds: null,
    nextBirds: 3 + Math.random() * 8,
  };
}

/** Draw the sky's moving parts over a frame (t in seconds). */
export function animateSky(fb: Framebuffer, sky: Sky, st: SkyState, t: number) {
  const m = sky.mask;
  const plot = (x: number, y: number, col: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < fb.w && y < fb.h && m[y * fb.w + x]) fb.px[y * fb.w + x] = col;
  };
  for (const cl of st.clouds) {
    cl.x += cl.v;
    if (cl.x > fb.w + 10) cl.x = -cl.w;
    for (const p of cl.pts) plot(cl.x + p.dx, cl.y + p.dy, p.col);
  }
  if (!sky.rects.length) return;
  const top = Math.min(...sky.rects.map((p) => p.y));
  const bottom = Math.max(...sky.rects.map((p) => p.y + p.h));

  // now and then a plane crosses high up, trailing a thin contrail
  if (!st.plane && t > st.nextPlane) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    st.plane = {
      x: dir === 1 ? -20 : fb.w + 20,
      y: top + 6 + Math.random() * (bottom - top) * 0.22,
      dir,
      at: t,
    };
  }
  if (st.plane) {
    const p = st.plane;
    p.x += p.dir * 0.55;
    p.y -= 0.03;
    const white = c('#fbfdff');
    for (let k = 4; k < 46; k++)
      if (k % 9 !== 0 || k < 10) plot(p.x - p.dir * k, p.y + 1 + k * 0.03, c(k < 22 ? '#f4f9fd' : '#e2eef8'));
    plot(p.x, p.y, white);
    plot(p.x - p.dir, p.y, white);
    plot(p.x - p.dir * 2, p.y, white);
    plot(p.x - p.dir * 3, p.y, c('#c8d6e2'));
    plot(p.x - p.dir, p.y + 1, c('#c8d6e2'));
    plot(p.x - p.dir * 3, p.y - 1, c('#c8d6e2'));
    if (Math.floor(t * 2) % 2) plot(p.x - p.dir, p.y - 1, c('#ff5a4a'));
    if (p.x < -60 || p.x > fb.w + 60) {
      st.plane = null;
      st.nextPlane = t + 18 + Math.random() * 25;
    }
  }

  // a few birds flap across
  if (!st.birds && t > st.nextBirds) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    st.birds = {
      x: dir === 1 ? -10 : fb.w + 10,
      y: top + (bottom - top) * (0.25 + Math.random() * 0.25),
      dir,
      at: t,
    };
  }
  if (st.birds) {
    const b = st.birds;
    b.x += b.dir * 0.9;
    const dark = c('#3e4a5c');
    for (let i = 0; i < 3; i++) {
      const bx = b.x - b.dir * i * 7;
      const by = b.y + (i === 1 ? -3 : i * 2) + Math.sin(t * 3 + i) * 1.5;
      const up = Math.floor(t * 6 + i) % 2 === 0;
      plot(bx, by, dark);
      plot(bx - 1, by + (up ? -1 : 1), dark);
      plot(bx + 1, by + (up ? -1 : 1), dark);
      plot(bx - 2, by + (up ? -2 : 1), dark);
      plot(bx + 2, by + (up ? -2 : 1), dark);
    }
    if (b.x < -40 || b.x > fb.w + 40) {
      st.birds = null;
      st.nextBirds = t + 12 + Math.random() * 20;
    }
  }
}
