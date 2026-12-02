import { useEffect, useState } from 'react';
import type { Book } from '../lib/db';
import { archiveBook, updateBook } from '../lib/db';
import { Modal } from './Modal';
import { CoverPicker, FontPicker } from './Pickers';

interface Props {
  book: Book;
  open: boolean;
  onClose: () => void;
  onArchived: () => void;
}

export function BookSettings({ book, open, onClose, onArchived }: Props) {
  const [title, setTitle] = useState(book.title);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(book.title);
      setConfirming(false);
    }
  }, [open, book.title]);

  const saveTitle = () => {
    const t = title.trim();
    if (t && t !== book.title) void updateBook(book.id, { title: t });
  };

  return (
    <Modal open={open} onClose={() => (saveTitle(), onClose())} title="About this Volume">
      <label className="field">
        <span>Title</span>
        <input
          value={title}
          maxLength={60}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={saveTitle}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        />
      </label>
      <CoverPicker value={book.cover} onChange={(cover) => void updateBook(book.id, { cover })} />
      <FontPicker value={book.font} onChange={(font) => void updateBook(book.id, { font })} />

      <div className="archive-zone">
        {confirming ? (
          <>
            <p>Send “{book.title}” to the archive? You can restore it from there at any time.</p>
            <div className="dialog-actions">
              <button type="button" className="pixel-btn ghost" onClick={() => setConfirming(false)}>
                Keep it
              </button>
              <button
                type="button"
                className="pixel-btn danger"
                onClick={async () => {
                  await archiveBook(book.id);
                  onArchived();
                }}
              >
                To the archive
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="pixel-btn ghost" onClick={() => setConfirming(true)}>
            Send to the archive…
          </button>
        )}
      </div>

      <div className="dialog-actions">
        <button type="button" className="pixel-btn" onClick={() => (saveTitle(), onClose())}>
          Done
        </button>
      </div>
    </Modal>
  );
}
