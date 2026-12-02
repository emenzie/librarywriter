import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { Book } from '../lib/db';
import { cover } from '../lib/covers';
import { spineGeometry } from '../lib/spine';

interface Props {
  book: Book;
  onPick: (book: Book) => void;
  /** Lift the book off the shelf before onPick (the library); off in the archive. */
  pullOut?: boolean;
  /** Extra class for a special spine (the Book of Surprises). */
  className?: string;
}

export function BookSpine({ book, onPick, pullOut = true, className = '' }: Props) {
  const { width, height, bands } = spineGeometry(book);
  const c = cover(book.cover);
  const reduce = useReducedMotion();
  const [pulling, setPulling] = useState(false);

  return (
    <motion.button
      type="button"
      className={`spine bands-${bands} ${className}`}
      aria-label={`Take “${book.title}” from the shelf`}
      title={book.title}
      style={
        {
          width,
          height,
          '--cover': c.color,
          '--gilt': c.gilt,
        } as Record<string, string | number>
      }
      initial={reduce ? false : { opacity: 0, y: -24 }}
      animate={
        pulling
          ? { y: -46, scale: 1.08, rotate: -2, zIndex: 5 }
          : { opacity: 1, y: 0, scale: 1, rotate: 0 }
      }
      whileHover={pulling || reduce ? undefined : { y: -10 }}
      whileFocus={pulling || reduce ? undefined : { y: -10 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      data-book-id={book.id}
      onClick={() => {
        if (pulling) return;
        if (reduce || !pullOut) return onPick(book);
        setPulling(true);
      }}
      onAnimationComplete={() => {
        if (pulling) onPick(book);
      }}
    >
      <span className="spine-band top" />
      <span
        className="spine-title"
        style={{ fontSize: book.title.length > 22 ? 12 : book.title.length > 14 ? 13.5 : 15 }}
      >
        {book.title}
      </span>
      <span className="spine-band bottom" />
    </motion.button>
  );
}
