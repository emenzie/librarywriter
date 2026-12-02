import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import { db, destroyBook, restoreBook, type Book } from '../lib/db';
import { cover } from '../lib/covers';
import { useSound } from '../lib/sound';
import { Modal } from '../components/Modal';
import { Bookcase } from '../components/Bookcase';
import { PixelBackdrop } from '../components/PixelBackdrop';
import { resetShredder, shredFx, storageScene, type StorageLayout } from './pixel/rooms';
import { playShred } from './sfx';

interface Feed {
  book: Book;
  from: { left: number; top: number; width: number; height: number };
  dx: number;
  dy: number;
  scale: number;
  /** flying over to the shredder, then fed down through the slot */
  phase: 'flying' | 'shredding';
}

const now = () => performance.now() / 1000;
const FEED_SCALE = 0.55;

/** The apartment's storage room: books set aside, and the shredder. */
export function Storage() {
  const books = useLiveQuery(() => db.books.where('status').equals('archived').reverse().sortBy('archivedAt'), []);
  const [selected, setSelected] = useState<Book | null>(null);
  const [destroying, setDestroying] = useState<Book | null>(null);
  const [typed, setTyped] = useState('');
  const shelvesRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLElement>(null);
  const slotRef = useRef<{ cx: number; y: number } | null>(null);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [hidden, setHidden] = useState<string | null>(null);
  const { playSfx } = useSound();

  useEffect(() => {
    resetShredder();
    return resetShredder;
  }, []);

  // Confirmed: if the writer leaves before the book reaches the blades, still destroy it.
  const pending = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (pending.current) void destroyBook(pending.current);
    },
    [],
  );

  const onLayout = useCallback((layout: StorageLayout, px: number) => {
    const s = layout.slot;
    slotRef.current = { cx: (s.x + s.w / 2) * px, y: (s.y + 1) * px };
  }, []);

  const run = (seconds: number) => {
    shredFx.runFrom = now();
    shredFx.runUntil = now() + seconds;
  };

  const shred = async (book: Book) => {
    const room = roomRef.current;
    const el = room?.querySelector(`[data-book-id="${book.id}"]`) as HTMLElement | null;
    const slot = slotRef.current;
    shredFx.tint = cover(book.cover).color;
    if (!room || !el || !slot || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      run(2);
      playSfx(playShred);
      await destroyBook(book.id);
      return;
    }
    const rr = room.getBoundingClientRect();
    const br = el.getBoundingClientRect();
    const from = {
      left: br.left - rr.left,
      top: br.top - rr.top,
      width: br.width,
      height: br.height,
    };
    // land upright with the bottom edge resting in the slot
    const cx = from.left + from.width / 2;
    const cy = from.top + from.height / 2;
    const targetCy = slot.y - (from.height * FEED_SCALE) / 2;
    pending.current = book.id;
    setHidden(book.id);
    setFeed({
      book,
      from,
      dx: slot.cx - cx,
      dy: targetCy - cy,
      scale: FEED_SCALE,
      phase: 'flying',
    });
  };

  const onFeedStep = async () => {
    if (!feed) return;
    if (feed.phase === 'flying') {
      run(2.2);
      playSfx(playShred);
      setFeed({ ...feed, phase: 'shredding' });
      return;
    }
    await destroyBook(feed.book.id);
    pending.current = null;
    setFeed(null);
    setHidden(null);
  };

  const close = () => setSelected(null);

  return (
    <motion.main
      ref={roomRef}
      className="room archive-room apt-storage-room"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {books && <PixelBackdrop anchorRef={shelvesRef} scene={storageScene} onLayout={onLayout} />}
      <nav className="room-nav">
        <Link to="/apartment/shelf" className="pixel-btn ghost">
          ◀ Bookshelf
        </Link>
      </nav>
      <header className="room-header">
        <div className="plaque dim">
          <h1>Storage</h1>
        </div>
      </header>

      {books && (
        <div className="archive-shelves">
          <Bookcase
            anchorRef={shelvesRef}
            books={books.filter((b) => b.id !== hidden)}
            onPick={setSelected}
            minShelves={2}
            pullOut={false}
          />
        </div>
      )}

      <Modal open={!!selected && !destroying} onClose={close} title={selected?.title ?? ''}>
        <p className="dialog-note">What should happen to this book?</p>
        <div className="dialog-actions spread">
          <button
            type="button"
            className="pixel-btn danger"
            onClick={() => {
              setTyped('');
              setDestroying(selected);
            }}
          >
            Shred…
          </button>
          <button
            type="button"
            className="pixel-btn"
            onClick={async () => {
              if (selected) await restoreBook(selected.id);
              close();
            }}
          >
            Back on the shelf
          </button>
        </div>
      </Modal>

      <Modal open={!!destroying} onClose={() => setDestroying(null)} title="Shred forever?">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!destroying || typed.trim() !== destroying.title.trim()) return;
            const book = destroying;
            setDestroying(null);
            close();
            void shred(book);
          }}
        >
          <p className="dialog-note">
            <b>{destroying?.title}</b> and every page in it will go through the shredder. It cannot be undone.
          </p>
          <label className="field">
            <span>Type the title to confirm</span>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus placeholder={destroying?.title} />
          </label>
          <div className="dialog-actions">
            <button type="button" className="pixel-btn ghost" onClick={() => setDestroying(null)}>
              Keep it
            </button>
            <button type="submit" className="pixel-btn danger" disabled={typed.trim() !== destroying?.title.trim()}>
              Shred it
            </button>
          </div>
        </form>
      </Modal>

      {feed && (
        <motion.div
          className="spine flying-book"
          aria-hidden="true"
          style={
            {
              left: feed.from.left,
              top: feed.from.top,
              width: feed.from.width,
              height: feed.from.height,
              transformOrigin: '50% 50%',
              '--cover': cover(feed.book.cover).color,
              '--gilt': cover(feed.book.cover).gilt,
            } as Record<string, string | number>
          }
          initial={{
            x: 0,
            y: 0,
            scale: 1,
            rotate: 0,
            clipPath: 'inset(0% 0% 0% 0%)',
          }}
          animate={
            feed.phase === 'flying'
              ? {
                  x: [0, feed.dx * 0.5, feed.dx],
                  y: [0, Math.min(-50, feed.dy * 0.2 - 50), feed.dy],
                  scale: [1, 0.8, feed.scale],
                  rotate: [0, -14, 0],
                }
              : {
                  // fed down through the slot: it sinks while everything below the slot is cut away
                  // (every key is given, or framer would send the missing ones back to the start)
                  x: feed.dx,
                  scale: feed.scale,
                  rotate: 0,
                  y: feed.dy + feed.from.height * feed.scale,
                  clipPath: 'inset(0% 0% 100% 0%)',
                }
          }
          transition={
            feed.phase === 'flying' ? { duration: 0.9, ease: 'easeInOut', times: [0, 0.5, 1] } : { duration: 1.7, ease: 'linear' }
          }
          onAnimationComplete={() => void onFeedStep()}
        >
          <span className="spine-title" style={{ fontSize: 13 }}>
            {feed.book.title}
          </span>
        </motion.div>
      )}

    </motion.main>
  );
}
