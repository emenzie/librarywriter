import type { Book } from '../lib/db';
import { packShelves, spineGeometry, SPINE_GAP } from '../lib/spine';
import { useElementWidth } from '../lib/useElementWidth';
import { BookSpine } from './BookSpine';

interface Props {
  anchorRef?: React.Ref<HTMLDivElement>;
  books: Book[];
  onPick: (book: Book) => void;
  onAdd?: () => void;
  minShelves?: number;
  pullOut?: boolean;
  /** Something that always stands at the end of the bottom shelf (given its width in px). */
  bottomExtra?: { width: number; node: React.ReactNode };
}

const SHELF_PADDING = 40; // left + right inner padding of a shelf, plus bookend

export function Bookcase({ anchorRef, books, onPick, onAdd, minShelves = 3, pullOut = true, bottomExtra }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const inner = width - SHELF_PADDING;
  const { rows, addRow } = width > 0 ? packShelves(books, inner) : { rows: [books], addRow: 0 };
  while (rows.length < minShelves) rows.push([]);
  if (bottomExtra && width > 0) {
    // Start a new bottom shelf if the extra won't fit beside the last books.
    const used = rows[rows.length - 1].reduce((sum, b) => sum + spineGeometry(b).width + SPINE_GAP, 0);
    const slot = onAdd && addRow === rows.length - 1 ? 64 : 0;
    if (used + slot + bottomExtra.width + SPINE_GAP > inner && rows[rows.length - 1].length > 0) rows.push([]);
  }
  const last = rows.length - 1;

  return (
    <div className="bookcase" ref={anchorRef}>
      <div className="bookcase-inner" ref={ref}>
        {rows.map((row, i) => (
          <div className="shelf" key={i}>
            {row.map((b) => (
              <BookSpine key={b.id} book={b} onPick={onPick} pullOut={pullOut} />
            ))}
            {onAdd && i === addRow && (
              <button type="button" className="add-slot" onClick={onAdd} aria-label="Begin a new volume">
                <span aria-hidden="true">+</span>
              </button>
            )}
            {bottomExtra && i === last && bottomExtra.node}
            {(row.length > 0 || (bottomExtra && i === last)) && <span className="bookend" aria-hidden="true" />}
          </div>
        ))}
      </div>
    </div>
  );
}
