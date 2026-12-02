import type { KeyKind } from './soundData';

/** A few seconds of surface hiss with sparse pops, looped under the music. */
export function makeCrackle(ctx: AudioContext): AudioBuffer {
  const seconds = 6;
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let pop = 0;
  for (let i = 0; i < d.length; i++) {
    if (Math.random() < 0.00035) pop = (Math.random() * 0.6 + 0.25) * (Math.random() < 0.5 ? -1 : 1);
    d[i] = (Math.random() * 2 - 1) * 0.04 + pop;
    pop *= 0.82;
  }
  return buf;
}

let noiseBuf: AudioBuffer | null = null;
function noise(ctx: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

const OUT_GAIN = 0.55;

/** A single strike: filtered noise "clack" plus a low body "thunk". */
function strike(ctx: AudioContext, at: number, opts: { freq: number; len: number; thunk: number; vol: number }) {
  const out = ctx.createGain();
  out.gain.value = OUT_GAIN * opts.vol;
  out.connect(ctx.destination);

  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = opts.freq;
  bp.Q.value = 1.4;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(1, at + 0.0015);
  env.gain.exponentialRampToValueAtTime(0.001, at + opts.len);
  src.connect(bp).connect(env).connect(out);
  src.start(at, Math.random() * 0.1, opts.len + 0.02);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(opts.thunk, at);
  osc.frequency.exponentialRampToValueAtTime(opts.thunk * 0.5, at + 0.05);
  const oenv = ctx.createGain();
  oenv.gain.setValueAtTime(0.5, at);
  oenv.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
  osc.connect(oenv).connect(out);
  osc.start(at);
  osc.stop(at + 0.08);
}

function bell(ctx: AudioContext, at: number) {
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.18, at);
  out.gain.exponentialRampToValueAtTime(0.001, at + 1.4);
  out.connect(ctx.destination);
  for (const [f, v] of [
    [2093, 1],
    [4186, 0.35],
    [5274, 0.15],
  ] as const) {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = v;
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + 1.5);
  }
}

/**
 * A dry fire crackle, loopable: short ticks (sometimes in quick clusters), the odd
 * sharper snap and a rare pop of sap, over silence. No rumble or swell, which made
 * the earlier version sound like waves.
 */
export function makeFireBuffer(ctx: AudioContext): AudioBuffer {
  const seconds = 17; // long and irregular enough that the loop isn't noticeable
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(1, n, sr);
  const d = buf.getChannelData(0);

  /** One click: a burst of high-passed noise with a fast exponential decay. */
  const click = (at: number, ms: number, amp: number) => {
    const len = Math.max(8, Math.floor((sr * ms) / 1000));
    let prev = 0;
    for (let j = 0; j < len && at + j < n; j++) {
      const white = Math.random() * 2 - 1;
      const hp = white - prev; // first difference: bright, dry, no low end
      prev = white;
      d[at + j] += hp * amp * Math.exp((-6 * j) / len);
    }
  };

  const at = (t: number) => Math.floor(t * sr);
  // small ticks, sometimes clustered like real embers
  for (let t = 0.1; t < seconds; ) {
    t += -Math.log(1 - Math.random()) / 3.5;
    if (t >= seconds) break;
    const cluster = Math.random() < 0.3 ? 2 + Math.floor(Math.random() * 4) : 1;
    let ct = t;
    for (let k = 0; k < cluster; k++) {
      click(at(ct), 1 + Math.random() * 3, 0.15 + Math.random() * 0.25);
      ct += 0.015 + Math.random() * 0.06;
    }
  }
  // sharper snaps
  for (let t = 0.5; t < seconds; ) {
    t += -Math.log(1 - Math.random()) / 0.8;
    if (t >= seconds) break;
    click(at(t), 4 + Math.random() * 6, 0.45 + Math.random() * 0.3);
  }
  // an occasional pop of sap
  for (let t = 2 + Math.random() * 3; t < seconds - 0.2; t += 4 + Math.random() * 5) {
    click(at(t), 12, 0.75);
    click(at(t + 0.012), 6, 0.35);
  }
  return buf;
}

/** A book thrown on the fire: a rising whoosh, then crackle. */
export function playBurn(ctx: AudioContext) {
  const t = ctx.currentTime + 0.01;
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(300, t);
  lp.frequency.exponentialRampToValueAtTime(2600, t + 0.5);
  lp.frequency.exponentialRampToValueAtTime(500, t + 2.2);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
  src.connect(lp).connect(g).connect(ctx.destination);
  src.start(t);
  src.stop(t + 2.5);
  for (let i = 0; i < 14; i++) {
    strike(ctx, t + 0.3 + Math.random() * 1.8, { freq: 1800 + Math.random() * 2500, len: 0.02, thunk: 80, vol: 0.25 + Math.random() * 0.3 });
  }
}

export function playTypewriter(ctx: AudioContext, kind: KeyKind) {
  const t = ctx.currentTime + 0.001;
  const jitter = () => 0.85 + Math.random() * 0.3;
  switch (kind) {
    case 'key':
      strike(ctx, t, { freq: 3200 * jitter(), len: 0.035, thunk: 150 * jitter(), vol: 0.9 });
      break;
    case 'back':
      strike(ctx, t, { freq: 2600 * jitter(), len: 0.03, thunk: 180, vol: 0.7 });
      break;
    case 'space':
      strike(ctx, t, { freq: 1500 * jitter(), len: 0.06, thunk: 110, vol: 1 });
      break;
    case 'enter':
      // carriage return: ratchet, slam, bell
      for (let i = 0; i < 6; i++) strike(ctx, t + i * 0.028, { freq: 4200, len: 0.015, thunk: 300, vol: 0.35 });
      strike(ctx, t + 0.2, { freq: 1200, len: 0.09, thunk: 90, vol: 1 });
      bell(ctx, t + 0.05);
      break;
  }
}
