import { useEffect, useRef } from 'react';
import { Framebuffer } from '../pixel/engine';
import { CV_H, CV_W, createCityState, drawCityFrame, drawCityStatic } from './pixel/cityView';

interface Props {
  onLookDown: () => void;
  onLookAround: () => void;
}

const FPS = 12;

/** Looking up from the apartment desk: the city through the glass. */
export function CityView({ onLookDown, onLookAround }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const base = new Framebuffer(CV_W, CV_H);
    drawCityStatic(base);
    const fb = new Framebuffer(CV_W, CV_H);
    const st = createCityState();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      drawCityFrame(fb, base, st, 0);
      ctx.putImageData(fb.image, 0, 0);
      return;
    }
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS || document.hidden) return;
      last = now;
      drawCityFrame(fb, base, st, now / 1000);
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
        width={CV_W}
        height={CV_H}
        className="window-canvas"
        role="img"
        aria-label="Looking up from the desk: the city far below a wall of glass, clouds drifting across a bright blue sky."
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
