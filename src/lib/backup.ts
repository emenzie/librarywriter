import { db, type Book, type BookStatus } from './db';
import { COVERS, type CoverId } from './covers';
import { DEFAULT_FONT, FONTS, type FontId } from './fonts';

/*
 * Whole-library backup and restore, as a single JSON file.
 * Restoring merges by book id: new books are added, and where both copies
 * exist the one edited most recently wins, so an old backup can never
 * overwrite newer writing.
 */

const APP = 'library-writer';
const FORMAT = 1;
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const MAX_CONTENT_CHARS = 5_000_000;

interface BackupFile {
  app: typeof APP;
  format: number;
  exportedAt: string;
  books: Book[];
}

export async function downloadBackup(): Promise<number> {
  const books = await db.books.toArray();
  const file: BackupFile = { app: APP, format: FORMAT, exportedAt: new Date().toISOString(), books };
  const blob = new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `library-writer-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return books.length;
}

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Validate one book from a backup, filling safe defaults. Returns null if unusable. */
function cleanBook(raw: unknown): Book | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!isStr(r.id) || r.id.length === 0 || r.id.length > 100) return null;
  const now = Date.now();
  const cover: CoverId = COVERS.some((c) => c.id === r.cover) ? (r.cover as CoverId) : COVERS[0].id;
  const font: FontId = FONTS.some((f) => f.id === r.font) ? (r.font as FontId) : DEFAULT_FONT;
  const status: BookStatus = r.status === 'archived' ? 'archived' : 'shelf';
  const content = isStr(r.content) ? r.content : '';
  if (content.length > MAX_CONTENT_CHARS) return null;
  return {
    id: r.id,
    title: (isStr(r.title) ? r.title : 'Untitled').slice(0, 200) || 'Untitled',
    cover,
    font,
    status,
    createdAt: isNum(r.createdAt) ? r.createdAt : now,
    updatedAt: isNum(r.updatedAt) ? r.updatedAt : now,
    archivedAt: status === 'archived' && isNum(r.archivedAt) ? r.archivedAt : undefined,
    // Content is only ever rendered through the editor, whose schema keeps
    // paragraphs, bold, italic and page breaks and drops everything else.
    content,
  };
}

export interface RestorePlan {
  books: Book[];
  added: number;
  updated: number;
  unchanged: number;
  /** The untouched starter book every new browser gets; dropped so a restore doesn't leave two. */
  removeIds: string[];
}

/** The empty "Commonplace Book" created on first visit, never written in or renamed. */
const isUntouchedStarter = (b: Book) =>
  b.title === 'Commonplace Book' && b.content === '' && b.updatedAt === b.createdAt && b.status === 'shelf';

export async function readBackup(file: File): Promise<RestorePlan> {
  if (file.size > MAX_FILE_BYTES) throw new Error('That file is too large to be a library backup.');
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('That file isn’t a library backup.');
  }
  const d = data as Partial<BackupFile> | null;
  if (!d || d.app !== APP || !Array.isArray(d.books)) throw new Error('That file isn’t a library backup.');
  if (typeof d.format === 'number' && d.format > FORMAT) {
    throw new Error('That backup was made by a newer version of the app.');
  }
  const books = d.books.map(cleanBook).filter((b): b is Book => b !== null);
  const existing = new Map((await db.books.toArray()).map((b) => [b.id, b]));
  let added = 0;
  let updated = 0;
  let unchanged = 0;
  const toWrite: Book[] = [];
  for (const b of books) {
    const mine = existing.get(b.id);
    if (!mine) {
      added++;
      toWrite.push(b);
    } else if (b.updatedAt > mine.updatedAt) {
      updated++;
      toWrite.push(b);
    } else {
      unchanged++;
    }
  }
  const backupIds = new Set(books.map((b) => b.id));
  const removeIds =
    toWrite.length > 0
      ? [...existing.values()].filter((b) => isUntouchedStarter(b) && !backupIds.has(b.id)).map((b) => b.id)
      : [];
  return { books: toWrite, added, updated, unchanged, removeIds };
}

export async function applyRestore(plan: RestorePlan): Promise<void> {
  await db.transaction('rw', db.books, async () => {
    await db.books.bulkPut(plan.books);
    if (plan.removeIds.length) await db.books.bulkDelete(plan.removeIds);
  });
}
