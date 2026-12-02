import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LibraryLedger } from '../components/LibraryLedger';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import { createBook, db, type Book } from '../lib/db';
import { Bookcase } from '../components/Bookcase';
import { NewBookDialog } from '../components/NewBookDialog';
import type { CoverId } from '../lib/covers';
import type { FontId } from '../lib/fonts';
import { PixelBackdrop } from '../components/PixelBackdrop';
import { libraryScene } from '../pixel/roomScenes';
import { prefetchApartment } from '../lib/world';
import { SurpriseSpine, SURPRISE_WIDTH } from '../components/SurpriseSpine';
import { useWorldFlip } from '../components/WorldFlip';

export function Library() {
  const navigate = useNavigate();
  const [dialogOpen, setDialogOpen] = useState(false);
  const caseRef = useRef<HTMLDivElement>(null);
  const books = useLiveQuery(() => db.books.where('status').equals('shelf').sortBy('createdAt'), []);
  const archivedCount = useLiveQuery(() => db.books.where('status').equals('archived').count(), []);

  const surprise = useWorldFlip('apartment');

  // Have the other world ready, in case the Book of Surprises is opened.
  useEffect(() => {
    const t = window.setTimeout(prefetchApartment, 1500);
    return () => window.clearTimeout(t);
  }, []);

  const pick = useCallback((b: Book) => navigate(`/book/${b.id}`), [navigate]);
  const close = useCallback(() => setDialogOpen(false), []);
  const create = useCallback(async (title: string, cover: CoverId, font: FontId) => {
    await createBook(title, cover, font);
    setDialogOpen(false);
  }, []);

  return (
    <motion.main
      className="room library-room"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
    >
      {books && <PixelBackdrop anchorRef={caseRef} scene={libraryScene} />}

      <nav className="room-nav">
        <Link to="/" className="pixel-btn ghost icon-label">
          ◀ <span className="label">The </span>Study
        </Link>
        <Link to="/archive" className="pixel-btn ghost archive-link icon-label">
          <span className="label">The </span>Archive{archivedCount ? <span className="count">{archivedCount}</span> : null} ▶
        </Link>
      </nav>

      <header className="room-header">
        <div className="plaque">
          <h1>The Library</h1>
        </div>
      </header>

      {books && (
        <Bookcase
          anchorRef={caseRef}
          books={books}
          onPick={pick}
          onAdd={() => setDialogOpen(true)}
          bottomExtra={{ width: SURPRISE_WIDTH, node: <SurpriseSpine onOpen={surprise.flip} /> }}
        />
      )}

      {books && <LibraryLedger />}

      <NewBookDialog open={dialogOpen} onClose={close} onCreate={create} />
      {surprise.overlay}
    </motion.main>
  );
}
