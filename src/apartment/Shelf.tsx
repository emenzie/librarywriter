import { useCallback, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import { createBook, db, type Book } from '../lib/db';
import type { CoverId } from '../lib/covers';
import type { FontId } from '../lib/fonts';
import { Bookcase } from '../components/Bookcase';
import { NewBookDialog } from '../components/NewBookDialog';
import { LibraryLedger } from '../components/LibraryLedger';
import { PixelBackdrop } from '../components/PixelBackdrop';
import { shelfScene } from './pixel/rooms';
import { SurpriseSpine, SURPRISE_WIDTH } from '../components/SurpriseSpine';
import { useWorldFlip } from '../components/WorldFlip';

/** The apartment's white shelving: the same notebooks as the library. */
export function Shelf() {
  const navigate = useNavigate();
  const [dialogOpen, setDialogOpen] = useState(false);
  const caseRef = useRef<HTMLDivElement>(null);
  const books = useLiveQuery(() => db.books.where('status').equals('shelf').sortBy('createdAt'), []);
  const storedCount = useLiveQuery(() => db.books.where('status').equals('archived').count(), []);

  const surprise = useWorldFlip('library');

  const pick = useCallback((b: Book) => navigate(`/apartment/book/${b.id}`), [navigate]);
  const close = useCallback(() => setDialogOpen(false), []);
  const create = useCallback(async (title: string, cover: CoverId, font: FontId) => {
    await createBook(title, cover, font);
    setDialogOpen(false);
  }, []);

  return (
    <motion.main
      className="room library-room apt-shelf-room"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {books && <PixelBackdrop anchorRef={caseRef} scene={shelfScene} />}

      <nav className="room-nav">
        <Link to="/apartment" className="pixel-btn ghost icon-label">
          ◀ Living room
        </Link>
        <Link to="/apartment/storage" className="pixel-btn ghost archive-link icon-label">
          Storage
          {storedCount ? <span className="count">{storedCount}</span> : null} ▶
        </Link>
      </nav>

      <header className="room-header">
        <div className="plaque">
          <h1>Bookshelf</h1>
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
