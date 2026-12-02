import { Framebuffer, mulberry32 } from './engine';

function toURL(fb: Framebuffer): string {
  const canvas = document.createElement('canvas');
  canvas.width = fb.w;
  canvas.height = fb.h;
  canvas.getContext('2d')!.putImageData(fb.image, 0, 0);
  return `url(${canvas.toDataURL('image/png')})`;
}

/** Dark wood-panelled wall tile, 40×60. */
function wall(): Framebuffer {
  const fb = new Framebuffer(40, 60);
  fb.vgrad(0, 0, 40, 60, ['#1e0f07', '#2c170b', '#24130a']);
  fb.rect(0, 0, 1, 60, '#120904');
  fb.rect(1, 0, 1, 60, '#3e2211');
  fb.rect(20, 0, 1, 60, '#120904');
  fb.rect(21, 0, 1, 60, '#3e2211');
  const r = mulberry32(9);
  for (let i = 0; i < 18; i++) fb.rect(3 + Math.floor(r() * 34), Math.floor(r() * 60), 1, 3 + Math.floor(r() * 6), '#24130a');
  return fb;
}

/** Shadowy back of a bookcase, 16×16. */
function shelfBack(): Framebuffer {
  const fb = new Framebuffer(16, 16);
  fb.dither(0, 0, 16, 16, '#0c0604', '#170c06', 0.3);
  return fb;
}

/** Wooden plank for shelves and desks, 32×8. */
function plank(): Framebuffer {
  const fb = new Framebuffer(32, 8);
  fb.rect(0, 0, 32, 8, '#553018');
  fb.rect(0, 0, 32, 1, '#8e562c');
  fb.rect(0, 1, 32, 1, '#704020');
  fb.rect(0, 7, 32, 1, '#2c170b');
  fb.rect(9, 3, 7, 1, '#3e2211');
  fb.rect(22, 5, 6, 1, '#3e2211');
  return fb;
}

/** Leather grain, 16×16, tinted by the element's background colour via blend. */
function grain(): Framebuffer {
  const fb = new Framebuffer(16, 16);
  fb.px.fill(0);
  const r = mulberry32(4);
  for (let i = 0; i < 26; i++) fb.set(Math.floor(r() * 16), Math.floor(r() * 16), 0x30000000);
  for (let i = 0; i < 10; i++) fb.set(Math.floor(r() * 16), Math.floor(r() * 16), 0x18ffffff);
  return fb;
}

/** Faint paper fibres, 24×24 with alpha. */
function paper(): Framebuffer {
  const fb = new Framebuffer(24, 24);
  fb.px.fill(0);
  const r = mulberry32(21);
  for (let i = 0; i < 22; i++) fb.set(Math.floor(r() * 24), Math.floor(r() * 24), 0x14204060);
  return fb;
}

/** Archive floorboards / dusty stone, 32×32. */
function stone(): Framebuffer {
  const fb = new Framebuffer(32, 32);
  fb.dither(0, 0, 32, 32, '#14110e', '#1c1814', 0.35);
  fb.rect(0, 15, 32, 1, '#0a0806');
  fb.rect(0, 31, 32, 1, '#0a0806');
  fb.rect(10, 0, 1, 15, '#0a0806');
  fb.rect(26, 16, 1, 15, '#0a0806');
  return fb;
}

export function installTextures() {
  const root = document.documentElement.style;
  root.setProperty('--tex-wall', toURL(wall()));
  root.setProperty('--tex-shelf', toURL(shelfBack()));
  root.setProperty('--tex-plank', toURL(plank()));
  root.setProperty('--tex-grain', toURL(grain()));
  root.setProperty('--tex-paper', toURL(paper()));
  root.setProperty('--tex-stone', toURL(stone()));
}
