import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useSound } from '../lib/sound';
import { FLIP_DESTINATION, setWorld, type World } from '../lib/world';

/*
 * The flip between worlds. Light (or dusk) blooms out of the book that was
 * tapped until it fills the screen; the other world then fades in from it.
 * Styled inline so it looks the same whichever world's stylesheet is active.
 */

const FILL: Record<World, string> = {
  apartment: '#fffdf8',
  library: '#0c0705',
};

function bloom(to: World, x: number, y: number) {
  return to === 'apartment'
    ? `radial-gradient(circle at ${x}px ${y}px, #ffffff 0, #fffdf8 30%, #f4ede0 100%)`
    : `radial-gradient(circle at ${x}px ${y}px, #553018 0, #2c170b 22%, #0c0705 60%)`;
}

/** A few soft bell notes: rising into the bright apartment, falling back into the lamplit library. */
function chime(to: World) {
  return (ctx: AudioContext) => {
    const notes = to === 'apartment' ? [1046.5, 1318.5, 1568, 2093] : [784, 659.3, 523.3, 392];
    const t0 = ctx.currentTime + 0.02;
    const out = ctx.createGain();
    out.gain.value = 0.16;
    out.connect(ctx.destination);
    notes.forEach((f, i) => {
      const at = t0 + i * 0.11;
      for (const [mult, type, vol] of [
        [1, 'sine', 1],
        [2.01, 'triangle', 0.25],
      ] as const) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = f * mult;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
        osc.connect(g).connect(out);
        osc.start(at);
        osc.stop(at + 1.5);
      }
    });
  };
}

/** Flip to the other world from the element that was tapped. */
// eslint-disable-next-line react-refresh/only-export-components
export function useWorldFlip(to: World) {
  const navigate = useNavigate();
  const { playSfx } = useSound();
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);

  const go = useCallback(() => navigate(FLIP_DESTINATION[to], { state: { flip: to } }), [navigate, to]);

  const flip = useCallback(
    (from?: Element | null) => {
      if (origin) return;
      setWorld(to);
      playSfx(chime(to));
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return go();
      const r = from?.getBoundingClientRect();
      setOrigin(
        r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 },
      );
    },
    [origin, to, playSfx, go],
  );

  const overlay =
    origin &&
    createPortal(
      <motion.div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 1000,
          pointerEvents: 'all',
          background: bloom(to, origin.x, origin.y),
        }}
        initial={{ clipPath: `circle(0px at ${origin.x}px ${origin.y}px)` }}
        animate={{
          clipPath: `circle(${Math.hypot(window.innerWidth, window.innerHeight)}px at ${origin.x}px ${origin.y}px)`,
        }}
        // expands in steps, like the study's zoom, to keep the 16-bit feel
        transition={{
          duration: 1.1,
          ease: (t: number) => Math.ceil(t * t * 12) / 12,
        }}
        onAnimationComplete={go}
      />,
      document.body,
    );

  return { flip, overlay, flipping: !!origin };
}

/** On arrival in the other world, the light (or dusk) of the flip fades away. */
export function FlipArrival() {
  const location = useLocation();
  const navigate = useNavigate();
  const to = (location.state as { flip?: World } | null)?.flip;
  if (to !== 'apartment' && to !== 'library') return null;
  return (
    <motion.div
      key={location.key}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        pointerEvents: 'none',
        background: FILL[to],
      }}
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 1, delay: 0.15, ease: 'easeOut' }}
      // forget the flip so a reload doesn't replay it
      onAnimationComplete={() => navigate(location.pathname, { replace: true, state: null })}
    />
  );
}
