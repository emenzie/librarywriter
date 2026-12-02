import Dexie, { type EntityTable } from 'dexie';
import { DEFAULT_FONT, type FontId } from './fonts';
import type { CoverId } from './covers';

export type BookStatus = 'shelf' | 'archived';

/**
 * Every record carries a stable string id and an updatedAt timestamp so that
 * a future cloud sync (Google login) can merge by id / last-write-wins.
 */
export interface Book {
  id: string;
  title: string;
  cover: CoverId;
  font: FontId;
  status: BookStatus;
  createdAt: number;
  updatedAt: number;
  archivedAt?: number;
  /** The book's whole text as sanitized HTML (paragraphs, bold, italic, page breaks). */
  content: string;
}

/** @deprecated v1 storage, kept only so the v2 upgrade can read it. */
export interface Page {
  id: string;
  bookId: string;
  /** 0-based position within the book. */
  index: number;
  /** Page body as sanitized HTML (bold/italic only). */
  content: string;
  updatedAt: number;
}

class LibraryDB extends Dexie {
  books!: EntityTable<Book, 'id'>;

  constructor() {
    super('library-writer');
    this.version(1).stores({
      books: 'id, status, createdAt, updatedAt',
      pages: 'id, bookId, [bookId+index], updatedAt',
    });
    // v2: one flowing document per book instead of fixed page records.
    this.version(2)
      .stores({
        books: 'id, status, createdAt, updatedAt',
        pages: null,
      })
      .upgrade(async (tx) => {
        const pages = (await tx.table('pages').toArray()) as Page[];
        await tx
          .table('books')
          .toCollection()
          .modify((b: Book) => {
            b.content = pages
              .filter((p) => p.bookId === b.id)
              .sort((a, z) => a.index - z.index)
              .map((p) => p.content)
              .join('');
          });
      });
  }
}

export const db = new LibraryDB();

const uid = () => crypto.randomUUID();

/** First visit: put one welcoming volume on the shelf. */
db.on('populate', async (tx) => {
  const now = Date.now();
  await tx.table('books').add({
    id: uid(),
    title: 'Commonplace Book',
    cover: 'oxblood',
    font: DEFAULT_FONT,
    status: 'shelf',
    createdAt: now,
    updatedAt: now,
    content: '',
  } satisfies Book);
});

export async function createBook(title: string, coverId: CoverId, font: FontId): Promise<string> {
  const now = Date.now();
  const id = uid();
  await db.books.add({
    id,
    title: title.trim() || 'Untitled',
    cover: coverId,
    font,
    status: 'shelf',
    createdAt: now,
    updatedAt: now,
    content: '',
  });
  return id;
}

export async function updateBook(id: string, changes: Partial<Pick<Book, 'title' | 'cover' | 'font' | 'content'>>) {
  await db.books.update(id, { ...changes, updatedAt: Date.now() });
  if (changes.content !== undefined) void requestPersistentStorage();
}

let persistAsked = false;

/**
 * Ask the browser not to clear the library when space runs low. Asked once, the first
 * time real writing is saved (Firefox may show a prompt; Chrome and Edge decide silently).
 */
async function requestPersistentStorage() {
  if (persistAsked) return;
  persistAsked = true;
  try {
    if (!navigator.storage?.persist || (await navigator.storage.persisted())) return;
    await navigator.storage.persist();
  } catch {
    /* not supported: the library is still saved, just without the extra protection */
  }
}

export async function archiveBook(id: string) {
  const now = Date.now();
  await db.books.update(id, { status: 'archived', archivedAt: now, updatedAt: now });
}

export async function restoreBook(id: string) {
  await db.books.update(id, { status: 'shelf', archivedAt: undefined, updatedAt: Date.now() });
}

/** Permanent. Only reachable from the archive room. */
export async function destroyBook(id: string) {
  await db.books.delete(id);
}
