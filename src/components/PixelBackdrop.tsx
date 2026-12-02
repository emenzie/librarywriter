import { useEffect, useRef } from 'react';
import { Framebuffer } from '../pixel/engine';
import type { Rect } from '../pixel/deskScene';

/** A pixel-art scene drawn around an "anchor" element (the book, the bookcase, the archive table). */
export interface PixelScene<L, S> {
  fps: number;
  draw: (fb: Framebuffer, anchor: Rect) => L;
  init: () => S;
  frame?: (fb: Framebuffer, base: Framebuffer, state: S, layout: L, t: number) => void;
}

interface Props<L, S> {
  anchorRef: React.RefObject<HTMLElement | null>;
  scene: PixelScene<L, S>;
  /** Told the scene's layout (in art px) and the art-pixel size, after each redraw. */
  onLayout?: (layout: L, px: number) => void;
}

/**
 * Fills its positioned parent (the room) with a pixel canvas covering the room's full
 * height, so the scene scrolls with the content and stays aligned with the anchor.
 */
export function PixelBackdrop<L, S>({ anchorRef, scene, onLayout }: Props<L, S>) {
  const onLayoutRef = useRef(onLayout);
  onLayoutRef.current = onLayout;
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const room = canvas?.parentElement; // the clipping wrapper, same box as the room
    if (!canvas || !room) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let key = '';
    let base: Framebuffer | null = null;
    let fb: Framebuffer | null = null;
    let layout: L;
    let state: S;

    const render = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const px = window.innerWidth <= 640 ? 2 : 3;
      const rr = room.getBoundingClientRect();
      const ar = anchor.getBoundingClientRect();
      const W = Math.ceil(room.clientWidth / px);
      const H = Math.ceil(room.clientHeight / px);
      const a: Rect = {
        x: Math.round((ar.left - rr.left) / px),
        y: Math.round((ar.top - rr.top) / px),
        w: Math.round(ar.width / px),
        h: Math.round(ar.height / px),
      };
      const k = [W, H, a.x, a.y, a.w, a.h].join(',');
      if (k === key) return;
      key = k;
      canvas.width = W;
      canvas.height = H;
      canvas.style.width = `${W * px}px`;
      canvas.style.height = `${H * px}px`;
      base = new Framebuffer(W, H);
      fb = new Framebuffer(W, H);
      layout = scene.draw(base, a);
      state = scene.init();
      onLayoutRef.current?.(layout, px);
      ctx.putImageData(base.image, 0, 0);
    };

    render();
    const ro = new ResizeObserver(render);
    ro.observe(room);
    if (anchorRef.current) ro.observe(anchorRef.current);
    void document.fonts?.ready.then(render);

    if (scene.frame && !reduce) {
      let last = 0;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        if (now - last < 1000 / scene.fps || document.hidden || !base || !fb) return;
        last = now;
        scene.frame!(fb, base, state, layout, now / 1000);
        ctx.putImageData(fb.image, 0, 0);
      };
      raf = requestAnimationFrame(loop);
    }
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [anchorRef, scene]);

  return (
    <div className="backdrop-clip" aria-hidden="true">
      <canvas ref={ref} className="backdrop-canvas" />
    </div>
  );
}
