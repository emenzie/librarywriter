import { useEffect, useRef, useState } from 'react';
import type { CoverId } from '../lib/covers';
import { DEFAULT_FONT, type FontId } from '../lib/fonts';
import { Modal } from './Modal';
import { CoverPicker, FontPicker } from './Pickers';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreate: (title: string, cover: CoverId, font: FontId) => void;
}

export function NewBookDialog({ open, onClose, onCreate }: Props) {
  const [title, setTitle] = useState('');
  const [coverId, setCoverId] = useState<CoverId>('forest');
  const [font, setFont] = useState<FontId>(DEFAULT_FONT);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTitle('');
    const t = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(t);
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} title="A New Volume">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onCreate(title, coverId, font);
        }}
      >
        <label className="field">
          <span>Title</span>
          <input ref={inputRef} value={title} maxLength={60} placeholder="Untitled" onChange={(e) => setTitle(e.target.value)} />
        </label>
        <CoverPicker value={coverId} onChange={setCoverId} />
        <FontPicker value={font} onChange={setFont} />
        <div className="dialog-actions">
          <button type="button" className="pixel-btn ghost" onClick={onClose}>
            Never mind
          </button>
          <button type="submit" className="pixel-btn">
            Place on shelf
          </button>
        </div>
      </form>
    </Modal>
  );
}
