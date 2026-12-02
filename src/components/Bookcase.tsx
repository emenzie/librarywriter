import type { Book } from '../lib/db';
import { packShelves } from '../lib/spine';
import { useElementWidth } from '../lib/useElementWidth';
import { BookSpine } from './BookSpine';

interface Props {
  anchorRef?: React.Ref<HTMLDivElement>;
  books: Book[];
  onPick: (book: Book) => void;
  onAdd?: () => void;
  minShelves?: number;
  pullOut?: boolean;
}

const SHELF_PADDING = 40; // left + right inner padding of a shelf, plus bookend

export function Bookcase({ anchorRef, books, onPick, onAdd, minShelves = 3, pullOut = true }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const { rows, addRow } =
    width > 0 ? packShelves(books, width - SHELF_PADDING) : { rows: [books], addRow: 0 };
  while (rows.length < minShelves) rows.push([]);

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
            {row.length > 0 && <span className="bookend" aria-hidden="true" />}
          </div>
        ))}
      </div>
    </div>
  );
}
