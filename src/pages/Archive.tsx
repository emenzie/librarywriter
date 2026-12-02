import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import { db, destroyBook, restoreBook, type Book } from '../lib/db';
import { cover } from '../lib/covers';
import { Modal } from '../components/Modal';
import { Bookcase } from '../components/Bookcase';
import { PixelBackdrop } from '../components/PixelBackdrop';
import { archiveScene, DOOR_SWING, resetStove, stoveFx, type ArchiveLayout } from '../pixel/roomScenes';
import { useSound } from '../lib/sound';

interface Flight {
  book: Book;
  from: { left: number; top: number; width: number; height: number };
  dx: number;
  dy: number;
  /** flying into the open stove, then burning to dust */
  phase: 'flying' | 'burning';
}

const now = () => performance.now() / 1000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Archive() {
  const books = useLiveQuery(() => db.books.where('status').equals('archived').reverse().sortBy('archivedAt'), []);
  const [selected, setSelected] = useState<Book | null>(null);
  const [destroying, setDestroying] = useState<Book | null>(null);
  const [typed, setTyped] = useState('');
  const tableRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLElement>(null);
  const doorRef = useRef<{ cx: number; cy: number } | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [hidden, setHidden] = useState<string | null>(null); // the book that has left the shelf
  const { playBurnSound } = useSound();

  // A fresh visit always finds the stove door shut.
  useEffect(() => {
    resetStove();
    return resetStove;
  }, []);

  // The writer has confirmed: if they leave before the book reaches the fire, still destroy it.
  const pendingBurn = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (pendingBurn.current) void destroyBook(pendingBurn.current);
    },
    [],
  );

  const onLayout = useCallback((layout: ArchiveLayout, px: number) => {
    const d = layout.door;
    doorRef.current = { cx: (d.x + d.w / 2) * px, cy: (d.y + d.h / 2) * px };
  }, []);

  /** Open the stove door, throw the book in, let it burn to dust, and the door swings shut. */
  const burn = async (book: Book) => {
    const room = roomRef.current;
    const el = room?.querySelector(`[data-book-id="${book.id}"]`) as HTMLElement | null;
    const door = doorRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    stoveFx.open = true;
    stoveFx.changedAt = now();
    if (!room || !el || !door || reduce) {
      stoveFx.flareAt = now();
      stoveFx.ashAt = now() + 0.3;
      playBurnSound();
      await destroyBook(book.id);
      await wait(1200);
      closeStove();
      return;
    }
    await wait(DOOR_SWING * 1000 + 150); // let the door swing fully open first
    const rr = room.getBoundingClientRect();
    const br = el.getBoundingClientRect();
    const from = { left: br.left - rr.left, top: br.top - rr.top, width: br.width, height: br.height };
    pendingBurn.current = book.id;
    setHidden(book.id);
    setFlight({
      book,
      from,
      dx: door.cx - (from.left + from.width / 2),
      dy: door.cy - (from.top + from.height / 2),
      phase: 'flying',
    });
  };

  const onFlightStep = async () => {
    if (!flight) return;
    if (flight.phase === 'flying') {
      // in the fire: roar, ash, and the book chars to nothing
      stoveFx.flareAt = now();
      stoveFx.ashAt = now() + 0.5;
      playBurnSound();
      setFlight({ ...flight, phase: 'burning' });
      return;
    }
    await destroyBook(flight.book.id);
    pendingBurn.current = null;
    setFlight(null);
    setHidden(null);
    await wait(900); // let the last embers rise, then the door swings shut by itself
    closeStove();
  };

  function closeStove() {
    stoveFx.open = false;
    stoveFx.changedAt = now();
  }

  const close = () => setSelected(null);

  return (
    <motion.main
      ref={roomRef}
      className="room archive-room"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {books && <PixelBackdrop anchorRef={tableRef} scene={archiveScene} onLayout={onLayout} />}
      <nav className="room-nav">
        <Link to="/library" className="pixel-btn ghost">
          ◀ The library
        </Link>
      </nav>
      <header className="room-header">
        <div className="plaque dim">
          <h1>The Archive</h1>
        </div>
      </header>

      {books && (
        <div className="archive-shelves">
          <Bookcase
            anchorRef={tableRef}
            books={books.filter((b) => b.id !== hidden)}
            onPick={setSelected}
            minShelves={2}
            pullOut={false}
          />
        </div>
      )}

      <Modal open={!!selected && !destroying} onClose={close} title={selected?.title ?? ''}>
        <p className="dialog-note">What should become of this volume?</p>
        <div className="dialog-actions spread">
          <button
            type="button"
            className="pixel-btn danger"
            onClick={() => {
              setTyped('');
              setDestroying(selected);
            }}
          >
            Destroy…
          </button>
          <button
            type="button"
            className="pixel-btn"
            onClick={async () => {
              if (selected) await restoreBook(selected.id);
              close();
            }}
          >
            Return to shelf
          </button>
        </div>
      </Modal>

      <Modal open={!!destroying} onClose={() => setDestroying(null)} title="Destroy forever?">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!destroying || typed.trim() !== destroying.title.trim()) return;
            const book = destroying;
            setDestroying(null);
            close();
            void burn(book);
          }}
        >
          <p className="dialog-note">
            <b>{destroying?.title}</b> and every page in it will go into the stove. It cannot be undone.
          </p>
          <label className="field">
            <span>Type the title to confirm</span>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus placeholder={destroying?.title} />
          </label>
          <div className="dialog-actions">
            <button type="button" className="pixel-btn ghost" onClick={() => setDestroying(null)}>
              Spare it
            </button>
            <button type="submit" className="pixel-btn danger" disabled={typed.trim() !== destroying?.title.trim()}>
              Into the stove
            </button>
          </div>
        </form>
      </Modal>

      {flight && (
        <motion.div
          className="spine flying-book"
          aria-hidden="true"
          style={
            {
              left: flight.from.left,
              top: flight.from.top,
              width: flight.from.width,
              height: flight.from.height,
              transformOrigin: '50% 50%', // spines normally pivot at the bottom; fly about the centre
              '--cover': cover(flight.book.cover).color,
              '--gilt': cover(flight.book.cover).gilt,
            } as Record<string, string | number>
          }
          initial={{ x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, filter: 'brightness(1)' }}
          animate={
            flight.phase === 'flying'
              ? {
                  x: [0, flight.dx * 0.45, flight.dx],
                  y: [0, Math.min(-60, flight.dy * 0.15 - 40), flight.dy],
                  scale: [1, 0.7, 0.32],
                  rotate: [0, 160, 270],
                }
              : {
                  x: flight.dx,
                  y: flight.dy + 6,
                  scale: 0.08,
                  rotate: 280,
                  opacity: 0,
                  filter: 'brightness(0.15) sepia(1)',
                }
          }
          transition={
            flight.phase === 'flying'
              ? { duration: 0.95, ease: 'easeIn', times: [0, 0.45, 1] }
              : { duration: 1.6, ease: 'easeIn' }
          }
          onAnimationComplete={() => void onFlightStep()}
        >
          <span className="spine-title" style={{ fontSize: 13 }}>
            {flight.book.title}
          </span>
        </motion.div>
      )}

    </motion.main>
  );
}
