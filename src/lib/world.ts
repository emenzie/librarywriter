import type { Book } from './db';
import { DEFAULT_FONT } from './fonts';

/*
 * The app has two worlds: the dim 1900s library (the default) and, behind the
 * Book of Surprises on the library's bottom shelf, a bright city apartment.
 * The world only decides which rooms you walk through; the notebooks are shared.
 */

export type World = 'library' | 'apartment';

const KEY = 'lw.world';

export function getWorld(): World {
  try {
    return localStorage.getItem(KEY) === 'apartment' ? 'apartment' : 'library';
  } catch {
    return 'library';
  }
}

export function setWorld(world: World) {
  try {
    localStorage.setItem(KEY, world);
  } catch {
    /* not remembered: the next visit starts in the library */
  }
}

/** Where the flip lands: the same spot in the other world. */
export const FLIP_DESTINATION: Record<World, string> = {
  apartment: '/apartment/shelf',
  library: '/library',
};

/**
 * The Book of Surprises is not a real notebook. It never touches the database,
 * so it can't be opened, edited, backed up, restored or destroyed.
 */
export const SURPRISE_ID = '__book-of-surprises__';
export const SURPRISE_BOOK: Book = {
  id: SURPRISE_ID,
  title: 'Book of Surprises',
  cover: 'teal',
  font: DEFAULT_FONT,
  status: 'archived',
  createdAt: 0,
  updatedAt: 0,
  content: '',
};

/** Fetch the apartment's code ahead of time, so the flip is instant (and works offline later). */
export function prefetchApartment() {
  void import('../apartment/ApartmentApp').catch(() => undefined);
}
