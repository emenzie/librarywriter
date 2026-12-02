import { useEffect, useRef } from 'react';
import { Framebuffer } from '../pixel/engine';
import { WIN_H, WIN_W, createWindowState, drawWindowFrame, drawWindowStatic } from '../pixel/windowScene';

interface Props {
  onLookDown: () => void;
  onLookAround: () => void;
}

const FPS = 12;

/** Looking up from the desk: the snowy window. */
export function WindowView({ onLookDown, onLookAround }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const base = new Framebuffer(WIN_W, WIN_H);
    drawWindowStatic(base);
    const fb = new Framebuffer(WIN_W, WIN_H);
    const st = createWindowState();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      drawWindowFrame(fb, base, st, 0);
      ctx.putImageData(fb.image, 0, 0);
      return;
    }
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS || document.hidden) return;
      last = now;
      drawWindowFrame(fb, base, st, now / 1000);
      ctx.putImageData(fb.image, 0, 0);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onLookDown();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onLookDown]);

  return (
    <div className="window-view">
      <canvas
        ref={ref}
        width={WIN_W}
        height={WIN_H}
        className="window-canvas"
        role="img"
        aria-label="Looking up from the desk: snow falling past the tall window over pines and a distant village, a candle on the sill."
        onClick={onLookDown}
      />
      <div className="window-actions">
        <button type="button" className="pixel-btn ghost" onClick={onLookAround}>
          ◀ Look around the room
        </button>
        <button type="button" className="pixel-btn" onClick={onLookDown} autoFocus>
          ▼ Back to writing
        </button>
      </div>
    </div>
  );
}
