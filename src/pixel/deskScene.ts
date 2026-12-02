import { Framebuffer, c, mulberry32 } from './engine';

/** Rect in art pixels. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type DeskInstrument = 'typewriter' | 'pen';

const WOOD = ['#1e0c06', '#2c130a', '#3a1c10', '#4a2414', '#5a2e18', '#6a3820', '#7e4628'];
const MAT = ['#0e2216', '#14301e', '#1a3c26', '#224a30'];
const GOLD = ['#4a3410', '#7a5a1c', '#b08a34', '#e0bf62', '#f6e2a0'];
const SHADOW = '#120604';

function desk(fb: Framebuffer, plankH: number) {
  const rand = mulberry32(17);
  for (let py = 0; py < fb.h; py += plankH) {
    const tone = Math.floor(rand() * 2);
    const base = [WOOD[3 + tone], WOOD[2 + tone], WOOD[4 + tone]];
    const phase = rand() * 100;
    for (let y = py; y < Math.min(fb.h, py + plankH); y++) {
      for (let x = 0; x < fb.w; x++) {
        const g = Math.sin(x / 31 + phase + Math.sin(x / 83 + y / 9) * 2) + Math.sin(x / 9 + y * 0.9) * 0.22;
        fb.set(x, y, c(g > 0.95 ? base[1] : g < -1.05 ? base[2] : base[0]));
      }
    }
    if (rand() < 0.5) {
      const kx = Math.floor(rand() * fb.w);
      const ky = py + Math.floor(plankH * (0.3 + rand() * 0.4));
      fb.ellipse(kx, ky, 7, 3, base[1]);
      fb.ellipse(kx, ky, 3, 1, WOOD[1]);
    }
    fb.rect(0, py, fb.w, 1, WOOD[1]);
    fb.rect(0, py + 1, fb.w, 1, WOOD[5]);
    for (let x = Math.floor(rand() * 160); x < fb.w; x += 200 + Math.floor(rand() * 120)) fb.rect(x, py, 1, plankH, WOOD[1]);
  }
}

function blotter(fb: Framebuffer, m: Rect) {
  fb.rect(m.x + 3, m.y + 3, m.w, m.h, SHADOW);
  fb.rect(m.x, m.y, m.w, m.h, MAT[2]);
  fb.dither(m.x, m.y, m.w, m.h, MAT[2], MAT[1], 0.18);
  const rand = mulberry32(5);
  for (let i = 0; i < (m.w * m.h) / 40; i++) fb.set(m.x + Math.floor(rand() * m.w), m.y + Math.floor(rand() * m.h), c(MAT[3]));
  fb.bevel(m.x, m.y, m.w, m.h, MAT[3], MAT[0]);
  for (let x = m.x + 3; x < m.x + m.w - 3; x += 3) {
    fb.set(x, m.y + 2, c('#a8946a'));
    fb.set(x, m.y + m.h - 3, c('#a8946a'));
  }
  for (let y = m.y + 3; y < m.y + m.h - 3; y += 3) {
    fb.set(m.x + 2, y, c('#a8946a'));
    fb.set(m.x + m.w - 3, y, c('#a8946a'));
  }
  fb.frame(m.x + 5, m.y + 5, m.w - 10, m.h - 10, GOLD[2]);
  fb.frame(m.x + 7, m.y + 7, m.w - 14, m.h - 14, GOLD[1]);
  const k = Math.min(30, Math.floor(Math.min(m.w, m.h) / 6));
  const corner = (cx: number, cy: number, sx: 1 | -1, sy: 1 | -1) => {
    for (let j = 0; j < k; j++) {
      for (let i = 0; i < k - j; i++) {
        fb.set(cx + i * sx, cy + j * sy, c(i === k - j - 1 ? GOLD[3] : (i + j) % 7 === 0 ? '#4a120c' : '#5a1810'));
      }
    }
  };
  corner(m.x, m.y, 1, 1);
  corner(m.x + m.w - 1, m.y, -1, 1);
  corner(m.x, m.y + m.h - 1, 1, -1);
  corner(m.x + m.w - 1, m.y + m.h - 1, -1, -1);
}

/** Fountain pen with gold nib and bands. (x,y) = nib tip; len/thick in art px. */
function fountainPen(fb: Framebuffer, x: number, y: number, angle: number, len: number, thick: number) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const nx = -dy;
  const ny = dx;
  const at = (t: number, o: number) => [Math.round(x + dx * t + nx * o), Math.round(y + dy * t + ny * o)] as const;
  const half = thick / 2;
  const nib = len * 0.11;
  const grip = len * 0.22;
  // shadow
  for (let t = nib; t < len; t += 0.5) {
    for (let o = -half; o <= half; o += 0.5) {
      const [sx, sy] = at(t, o);
      fb.set(sx + Math.ceil(thick * 0.5), sy + Math.ceil(thick * 0.6), c(SHADOW));
    }
  }
  for (let t = 0; t < len; t += 0.5) {
    let w = half;
    let core: string;
    let hi: string;
    let lo: string;
    const band = (t > grip && t < grip + len * 0.03) || (t > len * 0.58 && t < len * 0.62) || t > len * 0.97;
    if (t < nib) {
      w = Math.max(0.5, (t / nib) * half * 0.8);
      core = GOLD[3];
      hi = GOLD[4];
      lo = GOLD[1];
    } else if (t < grip) {
      w = half * 0.85;
      core = '#141414';
      hi = '#4a4a4a';
      lo = '#060606';
    } else if (band) {
      core = GOLD[2];
      hi = GOLD[4];
      lo = GOLD[0];
    } else {
      core = '#1a1a24';
      hi = '#6a6a7e';
      lo = '#08080c';
    }
    for (let o = -w; o <= w; o += 0.5) {
      const [px, py] = at(t, o);
      const col = o < -w + Math.max(0.6, thick * 0.18) ? hi : o > w - Math.max(0.6, thick * 0.2) ? lo : core;
      fb.set(px, py, c(col));
    }
  }
  // nib slit and breather hole
  for (let t = 1; t < nib * 0.8; t += 0.5) {
    const [px, py] = at(t, 0);
    fb.set(px, py, c(GOLD[0]));
  }
  // pocket clip along the cap
  for (let t = len * 0.64; t < len * 0.93; t += 0.5) {
    for (let o = 0; o < Math.max(1, thick * 0.18); o += 0.5) {
      const [px, py] = at(t, -half - 0.5 - o);
      fb.set(px, py, c(o < 0.5 ? GOLD[4] : GOLD[2]));
    }
  }
}

/** Cut-glass inkwell with brass collar and open lid. s = side length in art px. */
function inkwell(fb: Framebuffer, cx: number, cy: number, s: number) {
  const h = Math.round(s / 2);
  fb.rect(cx - h + 3, cy - h + 4, s, s, SHADOW);
  fb.rect(cx - h, cy - h, s, s, '#2a3a4a');
  fb.dither(cx - h, cy - h, s, s, '#2a3a4a', '#3a5068', 0.3);
  // facets
  fb.line(cx - h, cy - h, cx - h + Math.round(s * 0.2), cy - h + Math.round(s * 0.2), '#8aaac0');
  fb.line(cx + h - 1, cy - h, cx + h - 1 - Math.round(s * 0.2), cy - h + Math.round(s * 0.2), '#5a7a90');
  fb.frame(cx - h + Math.round(s * 0.2), cy - h + Math.round(s * 0.2), Math.round(s * 0.6), Math.round(s * 0.6), '#4a6a80');
  fb.bevel(cx - h, cy - h, s, s, '#9ab8cc', '#141e28');
  const r = Math.round(s * 0.22);
  fb.ellipse(cx, cy, r + 2, r + 2, GOLD[1]);
  fb.ellipse(cx, cy, r + 1, r + 1, GOLD[2]);
  fb.ellipse(cx, cy, r, r, '#0a0a1a');
  fb.rect(cx - Math.round(r / 2), cy - Math.round(r / 2), 2, 1, '#4a5a8a');
  // lid
  fb.ellipse(cx + h + r, cy - h + 2, r + 1, r + 1, GOLD[1]);
  fb.ellipse(cx + h + r, cy - h + 2, r, r, GOLD[3]);
  fb.ellipse(cx + h + r - 1, cy - h + 1, Math.max(1, r - 3), Math.max(1, r - 3), GOLD[4]);
}

export interface DeskLayout {
  mat: Rect;
}

/** Draw the desk around a book whose on-screen rect (art px) is given. */
export function drawDesk(fb: Framebuffer, book: Rect, instrument: DeskInstrument): DeskLayout {
  // Everything is sized from the book: one page is roughly 15 cm wide.
  const pages = book.w > book.h * 1.2 ? 2 : 1;
  const pageW = book.w / pages;
  const unit = pageW / 15; // art px per centimetre (props drawn at ~70% life size)
  desk(fb, Math.max(24, Math.round(unit * 9)));

  const side = Math.min(book.x, fb.w - book.x - book.w);
  const margin = Math.max(6, Math.min(24, Math.floor(side * 0.3)));
  const vMargin = Math.min(margin, 12);
  const mat: Rect = { x: book.x - margin, y: book.y - vMargin, w: book.w + margin * 2, h: book.h + vMargin * 2 };
  blotter(fb, mat);

  const right = fb.w - (mat.x + mat.w);
  const left = mat.x;
  const penLen = Math.round(unit * 10); // ~14 cm pen at 70%
  const penThick = Math.max(4, Math.round(unit * 0.9));
  const inkS = Math.round(unit * 4);

  if (right >= 20 && left >= 20) {
    // Beside the blotter, running off the screen edge where there isn't room (like a cropped photo).
    inkwell(fb, Math.round(mat.x - Math.max(inkS * 0.4, Math.min(inkS, left / 2))), mat.y + inkS + 6, inkS);
    // The pen lies to the right of the book, nib towards the page, as a right-handed writer leaves it.
    if (instrument === 'pen') {
      fountainPen(fb, mat.x + mat.w + Math.max(6, Math.round(right * 0.12)), mat.y + Math.round(mat.h * 0.3), 1.2, penLen, penThick);
    }
  } else {
    // Phone: tuck the props into the corners, half off the edges.
    if (instrument === 'pen') {
      fountainPen(fb, fb.w - Math.round(penLen * 0.62), fb.h - 10, -0.3, Math.max(90, Math.round(penLen * 0.9)), Math.max(5, penThick));
    }
    inkwell(fb, Math.round(inkS * 0.3), Math.max(inkS, mat.y - 4), Math.max(28, inkS));
  }

  fb.light(Math.floor(fb.w * 0.18), -10, Math.max(fb.w, fb.h) * 0.75, '#b07030', 0.5);
  fb.light(book.x + book.w / 2, book.y + book.h / 2, Math.max(book.w, book.h) * 0.8, '#704020', 0.25);
  fb.vignette(0.9);
  return { mat };
}
