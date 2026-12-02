import { spineGeometry } from '../lib/spine';
import { SURPRISE_BOOK, SURPRISE_ID } from '../lib/world';
import { BookSpine } from './BookSpine';

export const SURPRISE_WIDTH = spineGeometry(SURPRISE_BOOK).width;

/** The Book of Surprises: always at the end of the bottom shelf of the library (and of the apartment's bookshelf). */
export function SurpriseSpine({ onOpen }: { onOpen: (spine: Element | null) => void }) {
  return (
    <BookSpine
      book={SURPRISE_BOOK}
      className="surprise-spine"
      pullOut
      onPick={() => onOpen(document.querySelector(`[data-book-id="${SURPRISE_ID}"]`))}
    />
  );
}
