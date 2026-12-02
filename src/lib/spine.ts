import type { Book } from './db';

/** Small deterministic hash so each book keeps the same proportions forever. */
function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface SpineGeometry {
  width: number;
  height: number;
  /** Which decorative band style the spine uses (0-2). */
  bands: number;
}

export function spineGeometry(book: Pick<Book, 'id' | 'title'>): SpineGeometry {
  const h = hash(book.id);
  const width = 40 + (h % 18) + Math.min(book.title.length, 28) * 0.45;
  const height = 176 + ((h >>> 5) % 38);
  return { width: Math.round(width), height, bands: (h >>> 11) % 3 };
}

export const SPINE_GAP = 3;
export const ADD_SLOT_WIDTH = 58;

/**
 * Greedily pack books into shelf rows that fit the given inner width.
 * Returns the rows plus the index of the row that should hold the "+" slot.
 */
export function packShelves<T extends Pick<Book, 'id' | 'title'>>(
  books: T[],
  innerWidth: number,
): { rows: T[][]; addRow: number } {
  const rows: T[][] = [[]];
  let used = 0;
  for (const b of books) {
    const w = spineGeometry(b).width + SPINE_GAP;
    if (used + w > innerWidth && rows[rows.length - 1].length > 0) {
      rows.push([]);
      used = 0;
    }
    rows[rows.length - 1].push(b);
    used += w;
  }
  // The "+" slot follows the last book, or starts a new shelf if it won't fit.
  if (used + ADD_SLOT_WIDTH > innerWidth && rows[rows.length - 1].length > 0) {
    rows.push([]);
  }
  return { rows, addRow: rows.length - 1 };
}
