import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Framebuffer, c } from '../pixel/engine';
import type { Instrument } from '../lib/fonts';

const W = 48;
const H = 32;

/** Front view of a 1910s typewriter. */
function drawTypewriter(fb: Framebuffer) {
  fb.rect(6, 4, 36, 4, '#1a1a1a'); // carriage
  fb.rect(14, 1, 20, 5, '#efe2c0'); // paper
  fb.rect(15, 2, 14, 1, '#9a8a6a');
  fb.rect(15, 4, 10, 1, '#9a8a6a');
  fb.rect(3, 5, 4, 3, '#2a2a2a'); // knobs
  fb.rect(41, 5, 4, 3, '#2a2a2a');
  fb.line(42, 4, 46, 1, '#e0bf62'); // return lever
  fb.rect(8, 8, 32, 10, '#141414'); // body
  fb.rect(8, 8, 32, 1, '#4a4a4a');
  fb.rect(10, 10, 28, 1, '#b08a34'); // decal
  fb.rect(4, 18, 40, 10, '#1a1a1a'); // keyboard deck
  fb.rect(4, 18, 40, 1, '#4a4a4a');
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 9 - row; k++) {
      const x = 7 + row * 2 + k * 4;
      const y = 20 + row * 3;
      fb.rect(x, y, 3, 2, '#8a7a5a');
      fb.rect(x + 1, y, 1, 1, '#efe2c0');
    }
  }
  fb.rect(14, 29, 20, 2, '#2a2a2a'); // space bar
  fb.rect(4, 28, 40, 1, '#0a0a0a');
}

/** Fountain pen with ink flourish. */
function drawPen(fb: Framebuffer) {
  // ink flourish
  for (let x = 4; x < 30; x++) fb.set(x, 26 + Math.round(Math.sin(x / 3) * 2), c('#2a3a6a'));
  // pen body diagonal
  for (let t = 0; t < 34; t++) {
    const x = 18 + t;
    const y = 24 - Math.round(t * 0.62);
    let col = '#1a1a24';
    let hi = '#6a6a7e';
    if (t < 5) {
      col = '#e0bf62';
      hi = '#f6e2a0';
    } else if (t < 9) {
      col = '#141414';
      hi = '#3a3a3a';
    } else if ((t > 9 && t < 11) || (t > 21 && t < 23)) {
      col = '#b08a34';
      hi = '#f6e2a0';
    }
    const w = t < 5 ? Math.max(0, Math.floor(t / 2)) : 2;
    for (let o = -w; o <= w; o++) fb.rect(x + o, y - o, 1, 1, o === -w ? hi : col);
  }
  for (let t = 24; t < 32; t++) fb.set(18 + t + 2, 24 - Math.round(t * 0.62) - 2, c('#e0bf62')); // clip
}

function PixelPicture({ draw }: { draw: (fb: Framebuffer) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const fb = new Framebuffer(W, H);
    fb.px.fill(0);
    draw(fb);
    ctx.putImageData(fb.image, 0, 0);
  }, [draw]);
  return <canvas ref={ref} width={W} height={H} className="instrument-art" aria-hidden="true" />;
}

interface Props {
  open: boolean;
  value: Instrument;
  onChoose: (i: Instrument) => void;
}

const OPTIONS: { id: Instrument; title: string; note: string; draw: (fb: Framebuffer) => void }[] = [
  { id: 'typewriter', title: 'The typewriter', note: 'Clacking keys, your chosen typeface', draw: drawTypewriter },
  { id: 'pen', title: 'The fountain pen', note: 'Blue-black ink, a letter-writer’s hand', draw: drawPen },
];

/** Shown as the book opens: how will you write tonight? */
export function InstrumentChooser({ open, value, onChoose }: Props) {
  const firstRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) setTimeout(() => firstRef.current?.focus(), 50);
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="dialog-backdrop chooser-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            className="dialog parchment chooser"
            role="dialog"
            aria-modal="true"
            aria-label="How will you write?"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <h2 className="dialog-title">How will you write?</h2>
            <div className="chooser-options">
              {OPTIONS.map((o) => (
                <button
                  key={o.id}
                  ref={o.id === value ? firstRef : undefined}
                  type="button"
                  className={`chooser-option ${o.id === value ? 'last' : ''}`}
                  onClick={() => onChoose(o.id)}
                >
                  <PixelPicture draw={o.draw} />
                  <span className="chooser-title">{o.title}</span>
                  <span className="chooser-note">{o.note}</span>
                  {o.id === value && <span className="chooser-last">last used</span>}
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
