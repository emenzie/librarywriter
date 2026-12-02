import { Framebuffer, c } from '../../pixel/engine';
import { animateSky, clipSky, newSky, newSkyState, paintCity, type Sky, type SkyState } from './city';
import { LEAF, SOFT, WHITE, sheer, steelFrame } from './props';

/*
 * Looking up from the apartment desk: a wall of glass straight ahead and the
 * city far below in the sun, clouds drifting past, now and then a plane.
 * Same 480 × 270 canvas as the library's window view.
 */
export const CV_W = 480;
export const CV_H = 270;

const GLASS = { x: 44, y: 14, w: 392, h: 196 };
const DESK_Y = 238;

let sky: Sky | null = null;

export function drawCityStatic(fb: Framebuffer) {
  sky = newSky(fb);
  fb.vgrad(0, 0, CV_W, DESK_Y, [WHITE[0], WHITE[1], WHITE[2]]);
  paintCity(fb, sky, GLASS, {
    ref: 230,
    baseY: GLASS.y + GLASS.h + 20,
    sun: { x: GLASS.x + 300, y: GLASS.y + 34 },
  });
  const snap = fb.px.slice();
  steelFrame(fb, GLASS.x, GLASS.y, GLASS.w, GLASS.h, 3, [34], 4);
  // the sill
  fb.rect(GLASS.x - 10, GLASS.y + GLASS.h + 4, GLASS.w + 20, 6, WHITE[0]);
  fb.rect(GLASS.x - 10, GLASS.y + GLASS.h + 9, GLASS.w + 20, 2, WHITE[3]);
  // sheer curtains
  sheer(fb, GLASS.x - 22, GLASS.y - 6, 30, DESK_Y - GLASS.y + 6);
  sheer(fb, GLASS.x + GLASS.w - 8, GLASS.y - 6, 30, DESK_Y - GLASS.y + 6);
  // a plant on the sill
  fb.rect(92, GLASS.y + GLASS.h - 12, 20, 16, SOFT.terra);
  fb.rect(92, GLASS.y + GLASS.h - 12, 20, 2, SOFT.terraDk);
  for (let i = 0; i < 7; i++) {
    const bx = 95 + i * 2;
    const h = 18 + ((i * 7) % 11);
    for (let t = 0; t < h; t++)
      fb.set(bx + Math.round((i - 3) * t * 0.06), GLASS.y + GLASS.h - 12 - t, c((t + i) % 6 < 2 ? LEAF[1] : LEAF[3]));
  }
  // the desk edge at the bottom: pale oak, the felt pad's corner and the lamp's foot
  fb.vgrad(0, DESK_Y, CV_W, CV_H - DESK_Y, ['#f1e1c4', '#ecd9b8', '#e2cca6']);
  fb.rect(0, DESK_Y, CV_W, 2, '#d4b88e');
  for (let x = 0; x < CV_W; x++)
    if (Math.sin(x / 37 + Math.sin(x / 97) * 2) > 0.97) fb.rect(x, DESK_Y + 4, 1, CV_H - DESK_Y - 4, '#e1cba4');
  fb.rect(120, DESK_Y + 14, 240, CV_H - DESK_Y - 14, '#cdc9c2');
  fb.dither(120, DESK_Y + 14, 240, CV_H - DESK_Y - 14, '#cdc9c2', '#c3beb6', 0.22);
  fb.rect(120, DESK_Y + 14, 240, 1, '#b8b3aa');
  // a coffee cup on the desk to the right
  fb.ellipse(392, DESK_Y + 16, 13, 3, '#e2cca6');
  fb.rect(382, DESK_Y + 2, 18, 14, WHITE[0]);
  fb.rect(396, DESK_Y + 2, 4, 14, WHITE[3]);
  fb.rect(400, DESK_Y + 5, 4, 2, WHITE[3]);
  fb.rect(402, DESK_Y + 5, 2, 7, WHITE[3]);
  fb.rect(400, DESK_Y + 10, 4, 2, WHITE[3]);
  fb.rect(382, DESK_Y + 2, 18, 2, '#7a5a40');
  clipSky(fb, sky, snap);
}

export function createCityState(): SkyState {
  return newSkyState(sky ?? newSky(new Framebuffer(1, 1)), CV_W, 7, 24);
}

export function drawCityFrame(fb: Framebuffer, base: Framebuffer, st: SkyState, t: number) {
  fb.copyFrom(base);
  if (sky) animateSky(fb, sky, st, t);
}
