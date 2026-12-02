/** The shredder: a motor whine with paper being chewed through it (about two seconds). */
export function playShred(ctx: AudioContext) {
  const t = ctx.currentTime + 0.02;
  const dur = 2.1;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.32, t + 0.12);
  out.gain.setValueAtTime(0.32, t + dur - 0.35);
  out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  out.connect(ctx.destination);

  // motor: a low buzz that spins up and settles
  const motor = ctx.createOscillator();
  motor.type = 'sawtooth';
  motor.frequency.setValueAtTime(70, t);
  motor.frequency.exponentialRampToValueAtTime(118, t + 0.25);
  motor.frequency.setValueAtTime(118, t + dur - 0.3);
  motor.frequency.exponentialRampToValueAtTime(60, t + dur);
  const mlp = ctx.createBiquadFilter();
  mlp.type = 'lowpass';
  mlp.frequency.value = 900;
  const mg = ctx.createGain();
  mg.gain.value = 0.35;
  motor.connect(mlp).connect(mg).connect(out);
  motor.start(t);
  motor.stop(t + dur + 0.05);

  // paper: bursts of filtered noise, chopped by the cutters
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const s = i / ctx.sampleRate;
    const chop = 0.55 + 0.45 * Math.sin(s * Math.PI * 2 * 23) * Math.sin(s * Math.PI * 2 * 3.1);
    const body = s > 0.25 && s < dur - 0.4 ? 1 : 0.15;
    d[i] = (Math.random() * 2 - 1) * chop * body;
  }
  const paper = ctx.createBufferSource();
  paper.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2200;
  bp.Q.value = 0.8;
  const pg = ctx.createGain();
  pg.gain.value = 0.55;
  paper.connect(bp).connect(pg).connect(out);
  paper.start(t);
}
