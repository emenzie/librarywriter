import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Framebuffer } from '../pixel/engine';
import { ARTIST_CREDIT, useSound } from '../lib/sound';
import { db } from '../lib/db';
import { LR_H, LR_REGIONS, LR_W, createLRState, drawLivingFrame, drawLivingRoom } from './pixel/livingRoom';

const FPS = 12;

function pct(r: { x: number; y: number; w: number; h: number }): React.CSSProperties {
  return {
    left: `${(r.x / LR_W) * 100}%`,
    top: `${(r.y / LR_H) * 100}%`,
    width: `${(r.w / LR_W) * 100}%`,
    height: `${(r.h / LR_H) * 100}%`,
  };
}

interface Props {
  /** Shown over the desk when the writer looks around; the desk then looks back down. */
  embedded?: boolean;
  onLookDown?: () => void;
}

/** The apartment's front room: the city through a wall of glass. */
export function LivingRoom({ embedded = false, onLookDown }: Props = {}) {
  const navigate = useNavigate();
  const { musicOn, toggleMusic, nextTrack, track } = useSound();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const playingRef = useRef(musicOn);
  playingRef.current = musicOn;
  const [leaving, setLeaving] = useState<null | 'shelves' | 'desk'>(null);
  const [portrait, setPortrait] = useState<'closed' | 'zooming' | 'open'>('closed');
  const [showHint, setShowHint] = useState(true);
  const narrow = typeof window !== 'undefined' && window.innerWidth / window.innerHeight < 4 / 3;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const base = new Framebuffer(LR_W, LR_H);
    drawLivingRoom(base);
    const fb = new Framebuffer(LR_W, LR_H);
    const st = createLRState();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      drawLivingFrame(fb, base, st, 0, false);
      ctx.putImageData(fb.image, 0, 0);
      return;
    }
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS || document.hidden) return;
      last = now;
      drawLivingFrame(fb, base, st, now / 1000, playingRef.current);
      ctx.putImageData(fb.image, 0, 0);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // On narrow screens the room pans: start centred on the window.
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    el.scrollLeft = el.scrollWidth * (270 / LR_W) - el.clientWidth / 2;
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setShowHint(false), 6500);
    return () => clearTimeout(t);
  }, []);

  const leave = useCallback(
    (where: 'shelves' | 'desk') => {
      if (leaving) return;
      if (where === 'desk' && embedded && onLookDown) return onLookDown();
      const go = async () => {
        if (where === 'shelves') return navigate('/apartment/shelf');
        const recent = await db.books.where('status').equals('shelf').reverse().sortBy('updatedAt');
        navigate(recent[0] ? `/apartment/book/${recent[0].id}` : '/apartment/shelf');
      };
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return void go();
      setLeaving(where);
      setTimeout(() => void go(), 800);
    },
    [leaving, navigate, embedded, onLookDown],
  );

  const artCentre = `${((LR_REGIONS.art.x + LR_REGIONS.art.w / 2) / LR_W) * 100}% ${((LR_REGIONS.art.y + LR_REGIONS.art.h / 2) / LR_H) * 100}%`;
  const origin = portrait !== 'closed' ? artCentre : leaving === 'desk' ? '74% 55%' : '12% 45%';

  const openPortrait = () => {
    if (leaving || portrait !== 'closed') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setPortrait('open');
    setPortrait('zooming');
    setTimeout(() => setPortrait((p) => (p === 'zooming' ? 'open' : p)), 750);
  };
  const closePortrait = () => setPortrait('closed');

  useEffect(() => {
    if (portrait !== 'open') {
      if (!embedded || !onLookDown) return;
      const back = (e: KeyboardEvent) => e.key === 'Escape' && onLookDown();
      window.addEventListener('keydown', back);
      return () => window.removeEventListener('keydown', back);
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPortrait('closed');
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [portrait, embedded, onLookDown]);

  return (
    <main className={`study living-room ${embedded ? 'embedded' : ''}`}>
      {!embedded && <h1 className="sr-only">The Living Room</h1>}
      <div className="study-viewport" ref={viewportRef} onTouchMove={() => setShowHint(false)} onWheel={() => setShowHint(false)}>
        <div
          className={`study-stage ${leaving ? 'zooming' : ''} ${portrait !== 'closed' ? 'zoom-portrait' : ''}`}
          style={{ transformOrigin: origin }}
        >
          <canvas
            ref={canvasRef}
            width={LR_W}
            height={LR_H}
            className="study-canvas"
            role="img"
            aria-label="A pixel-art apartment living room high above the city on a bright day: a wall of steel-framed windows, a linen sofa, a white-oak desk, open white shelving and a record player."
          />
          <button
            type="button"
            className="hotspot"
            style={pct(LR_REGIONS.bookshelves)}
            onClick={() => leave('shelves')}
            aria-label="Bookshelves"
          />
          <button
            type="button"
            className="hotspot"
            style={pct(LR_REGIONS.desk)}
            onClick={() => leave('desk')}
            aria-label={embedded ? 'Desk: back to writing' : 'Desk: open the book you wrote in last'}
          />
          <button
            type="button"
            className="hotspot"
            style={pct(LR_REGIONS.art)}
            onClick={openPortrait}
            aria-label="The print on the wall"
          />
          <button
            type="button"
            className={`hotspot ${musicOn ? 'active' : ''}`}
            style={pct(LR_REGIONS.turntable)}
            onClick={toggleMusic}
            aria-pressed={musicOn}
            data-music-toggle
            aria-label={musicOn ? 'Record player: stop the record' : 'Record player: play a record'}
          />
        </div>
      </div>

      <div className={`study-fade ${leaving ? 'on' : ''}`} aria-hidden="true" />

      <AnimatePresence>
        {portrait === 'open' && (
          <motion.div
            className="portrait-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closePortrait}
          >
            <motion.div
              className="portrait-card parchment"
              role="dialog"
              aria-modal="true"
              aria-label="About the maker"
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="portrait-frame">
                <img
                  src={`${import.meta.env.BASE_URL}portrait.png`}
                  alt="Pixel-art portrait of Eric Menzie"
                  width={72}
                  height={72}
                />
              </div>
              <p className="portrait-made">
                Made by <b>Eric Menzie</b>,
                <br />
                who lives to build!
              </p>
              <p className="portrait-connect">
                Connect with him at
                <br />
                <a href="https://ericmenzie.com" target="_blank" rel="noopener noreferrer">
                  ericmenzie.com
                </a>
              </p>
              <button type="button" className="pixel-btn" onClick={closePortrait} autoFocus>
                Back to the room
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {embedded && onLookDown && (
        <button type="button" className="pixel-btn look-down-btn" onClick={onLookDown} autoFocus>
          ▼ Back to writing
        </button>
      )}

      <AnimatePresence>
        {showHint && narrow && !embedded && (
          <motion.p
            className="study-hint pixel-panel"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ delay: 0.8 }}
          >
            Swipe to look around
          </motion.p>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {musicOn && (
          <motion.div
            className="now-playing pixel-panel"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <div className="np-text" aria-live="polite">
              <span className="np-title">♪ {track.title}</span>
              <span className="np-credit">{ARTIST_CREDIT}</span>
            </div>
            <button type="button" className="pixel-btn small" onClick={nextTrack} aria-label="Next track" data-music-toggle>
              ▶▶
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
