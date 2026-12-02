import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Framebuffer } from '../pixel/engine';
import { REGIONS, SCENE_H, SCENE_W, createState, drawFrame, drawStatic } from '../pixel/studyScene';
import { ARTIST_CREDIT, useSound } from '../lib/sound';
import { db } from '../lib/db';

const FPS = 12;

function pct(r: { x: number; y: number; w: number; h: number }): React.CSSProperties {
  return {
    left: `${(r.x / SCENE_W) * 100}%`,
    top: `${(r.y / SCENE_H) * 100}%`,
    width: `${(r.w / SCENE_W) * 100}%`,
    height: `${(r.h / SCENE_H) * 100}%`,
  };
}

interface StudyProps {
  /** Shown over the desk when the writer looks up; the desk hotspot then looks back down. */
  embedded?: boolean;
  onLookDown?: () => void;
}

export function Study({ embedded = false, onLookDown }: StudyProps = {}) {
  const navigate = useNavigate();
  const { musicOn, toggleMusic, nextTrack, track, fireOn, toggleFire, setFireInView } = useSound();

  // The fire crackles quietly while the study is in view.
  useEffect(() => {
    setFireInView(true);
    return () => setFireInView(false);
  }, [setFireInView]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const playingRef = useRef(musicOn);
  playingRef.current = musicOn;
  const [leaving, setLeaving] = useState<null | 'shelves' | 'desk'>(null);
  // Clicking the painting over the fireplace zooms in to the maker's portrait.
  const [portrait, setPortrait] = useState<'closed' | 'zooming' | 'open'>('closed');
  const [showHint, setShowHint] = useState(true);
  // Only phones in portrait need a hint: the room is wider than the screen there.
  const narrow = typeof window !== 'undefined' && window.innerWidth / window.innerHeight < 4 / 3;

  // Render loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const base = new Framebuffer(SCENE_W, SCENE_H);
    drawStatic(base);
    const fb = new Framebuffer(SCENE_W, SCENE_H);
    const st = createState();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS) return;
      last = now;
      drawFrame(fb, base, st, now / 1000, playingRef.current);
      ctx.putImageData(fb.image, 0, 0);
    };
    if (reduce) {
      for (let i = 0; i < 40; i++) drawFrame(fb, base, st, i / FPS, false);
      ctx.putImageData(fb.image, 0, 0);
    } else {
      raf = requestAnimationFrame(loop);
    }
    return () => cancelAnimationFrame(raf);
  }, []);

  // On narrow screens the room pans: start centred between the fire and the window.
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const sceneW = el.scrollWidth;
    el.scrollLeft = sceneW * (250 / SCENE_W) - el.clientWidth / 2;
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
        if (where === 'shelves') return navigate('/library');
        // The desk opens whichever book was written in most recently.
        const recent = await db.books.where('status').equals('shelf').reverse().sortBy('updatedAt');
        navigate(recent[0] ? `/book/${recent[0].id}` : '/library');
      };
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return void go();
      setLeaving(where);
      setTimeout(() => void go(), 800);
    },
    [leaving, navigate, embedded, onLookDown],
  );

  const paintingCentre = `${((REGIONS.painting.x + REGIONS.painting.w / 2) / SCENE_W) * 100}% ${((REGIONS.painting.y + REGIONS.painting.h / 2) / SCENE_H) * 100}%`;
  const origin = portrait !== 'closed' ? paintingCentre : leaving === 'desk' ? '70% 55%' : '13% 40%';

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
    <main className={`study ${embedded ? 'embedded' : ''}`}>
      {!embedded && <h1 className="sr-only">The Study</h1>}
      <div className="study-viewport" ref={viewportRef} onTouchMove={() => setShowHint(false)}
        onWheel={() => setShowHint(false)}>
        <div
          className={`study-stage ${leaving ? 'zooming' : ''} ${portrait !== 'closed' ? 'zoom-portrait' : ''}`}
          style={{ transformOrigin: origin }}
        >
          <canvas
            ref={canvasRef}
            width={SCENE_W}
            height={SCENE_H}
            className="study-canvas"
            role="img"
            aria-label="A pixel-art library study at night: tall bookshelves, a crackling fire between two leather chairs, a desk before a snowy window, and a phonograph."
          />

          <button
            type="button"
            className="hotspot"
            style={pct(REGIONS.bookshelves)}
            onClick={() => leave('shelves')}
            aria-label="Bookshelves"
          />
          <button
            type="button"
            className="hotspot"
            style={pct(REGIONS.desk)}
            onClick={() => leave('desk')}
            aria-label={embedded ? 'Writing desk: back to writing' : 'Writing desk: open the book you wrote in last'}
          />
          <button
            type="button"
            className="hotspot"
            style={pct(REGIONS.painting)}
            onClick={openPortrait}
            aria-label="The painting above the fireplace"
          />
          <button
            type="button"
            className="hotspot"
            style={pct(REGIONS.fire)}
            onClick={toggleFire}
            aria-pressed={fireOn}
            data-fire-toggle
            aria-label={fireOn ? 'The fire: quiet its crackle' : 'The fire: let it crackle'}
          />
          <button
            type="button"
            className={`hotspot ${musicOn ? 'active' : ''}`}
            style={pct(REGIONS.phonograph)}
            onClick={toggleMusic}
            aria-pressed={musicOn}
            data-music-toggle
            aria-label={musicOn ? 'Phonograph: stop the record' : 'Phonograph: play a record'}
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
                <img src={`${import.meta.env.BASE_URL}portrait.png`} alt="Pixel-art portrait of Eric Menzie" width={72} height={72} />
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
                Back to the study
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
