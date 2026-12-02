import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import { db, updateBook, type Book } from '../lib/db';
import { fontFamily, PEN_FONT, type Instrument } from '../lib/fonts';
import { AnimatePresence, motion } from 'framer-motion';
import { Study } from './Study';
import { InstrumentChooser } from '../components/InstrumentChooser';
import { WindowView } from '../components/WindowView';
import { cover } from '../lib/covers';
import { useSound } from '../lib/sound';
import { bookExtensions } from '../editor/extensions';
import {
  COL_GAP,
  COL_W,
  LINE_H,
  MARGIN_TOP,
  MARGIN_X,
  PAGE_H,
  PAGE_W,
  STRIDE,
  TEXT_H,
  FONT_SIZE,
  pageCount,
  pageOfX,
  textByPage,
  windowWidth,
} from '../editor/layout';
import { BookSettings } from '../components/BookSettings';
import { ExportDialog } from '../components/ExportDialog';
import { PixelBackdrop, type PixelScene } from '../components/PixelBackdrop';
import { deskScene } from '../pixel/roomScenes';

/**
 * The surroundings of the desk: the scene drawn around the open book, what you see
 * when you look up, the room you can turn to, and the shelf you return to.
 * The library's desk is the default; the apartment brings its own.
 */
export interface DeskWorld {
  shelfPath: string;
  /** What the room for set-aside books is called. */
  archiveName?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  scene: (instrument: Instrument) => PixelScene<any, any>;
  LookUp: ComponentType<{ onLookDown: () => void; onLookAround: () => void }>;
  Room: ComponentType<{ embedded?: boolean; onLookDown?: () => void }>;
}

const LIBRARY_DESK: DeskWorld = { shelfPath: '/library', scene: deskScene, LookUp: WindowView, Room: Study };

const SAVE_DELAY = 500;
const COVER_PAD = 14; // leather showing around the pages

type PagesPref = 'auto' | 'one' | 'two';

/** A small remembered preference (localStorage, safely). */
function usePref<T extends string>(key: string, fallback: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    try {
      return (localStorage.getItem(key) as T | null) ?? fallback;
    } catch {
      return fallback;
    }
  });
  const set = useCallback(
    (next: T) => {
      setV(next);
      try {
        localStorage.setItem(key, next);
      } catch {
        /* not remembered */
      }
    },
    [key],
  );
  return [v, set];
}

function useViewport() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    window.visualViewport?.addEventListener('resize', on);
    return () => {
      window.removeEventListener('resize', on);
      window.visualViewport?.removeEventListener('resize', on);
    };
  }, []);
  return size;
}

export function BookView({ world = LIBRARY_DESK }: { world?: DeskWorld }) {
  const { id = '' } = useParams();
  const book = useLiveQuery(() => db.books.get(id), [id]);
  if (book === undefined) return <main className="room desk-room" />;
  if (!book) {
    return (
      <main className="room desk-room">
        <p className="room-hint">That volume isn’t on the shelf.</p>
        <Link to={world.shelfPath} className="pixel-btn">
          Back to the shelf
        </Link>
      </main>
    );
  }
  return <OpenBook key={book.id} book={book} world={world} />;
}

function OpenBook({ book, world }: { book: Book; world: DeskWorld }) {
  const navigate = useNavigate();
  const { playKey, typingOn, toggleTyping } = useSound();
  const vp = useViewport();
  const [instrument, setInstrument] = usePref<Instrument>('lw.instrument', 'typewriter');
  const [pagesPref, setPagesPref] = usePref<PagesPref>('lw.pages', 'auto');
  const [choosing, setChoosing] = useState(true);
  // 'window' = looking up at the snowy window; 'room' = turned to look around the study.
  const [view, setView] = useState<'desk' | 'window' | 'room'>('desk');
  const lookingUp = view !== 'desk';
  const autoTwo = vp.w >= 860 && vp.w > vp.h * 0.95;
  const visible = pagesPref === 'one' ? 1 : pagesPref === 'two' ? 2 : autoTwo ? 2 : 1;
  const two = visible === 2;

  const instrumentRef = useRef(instrument);
  instrumentRef.current = instrument;
  const winRef = useRef<HTMLDivElement>(null);
  const [spread, setSpread] = useState(0);
  const spreadRef = useRef(0);
  spreadRef.current = spread;
  // When switching between one and two pages, stay on the same page rather than the same spread.
  const prevVisible = useRef(visible);
  useLayoutEffect(() => {
    if (prevVisible.current === visible) return;
    const firstPage = spreadRef.current * prevVisible.current;
    prevVisible.current = visible;
    setSpread(Math.floor(firstPage / visible));
  }, [visible]);
  const [pages, setPages] = useState(1);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [, force] = useState(0);

  // Fit the book to the screen.
  const bookW = visible * PAGE_W + COVER_PAD * 2;
  const bookH = PAGE_H + COVER_PAD * 2;
  const chromeH = two ? 150 : 140;
  // On wide screens leave some desk showing either side of the book for the props.
  const sideRoom = vp.w >= 1000 ? (two ? 300 : 520) : 24;
  const scale = Math.max(0.45, Math.min(1.6, (vp.w - sideRoom) / bookW, (vp.h - chromeH) / bookH));
  const scaleRef = useRef(scale);
  scaleRef.current = scale;

  // The desk scene lays its blotter and props around the book.
  const scalerRef = useRef<HTMLDivElement>(null);

  /* ---------- saving ---------- */
  const saveTimer = useRef<number | undefined>(undefined);
  const pending = useRef<string | null>(null);
  const flush = useCallback(() => {
    if (pending.current !== null) {
      void updateBook(book.id, { content: pending.current });
      pending.current = null;
    }
    window.clearTimeout(saveTimer.current);
  }, [book.id]);

  /* ---------- pagination ---------- */
  const measure = useCallback(() => {
    const flow = winRef.current?.querySelector('.ProseMirror') as HTMLElement | null;
    if (!flow) return;
    const n = pageCount(flow, scaleRef.current);
    setPages(n);
    const maxSpread = Math.floor((n - 1) / visible);
    if (spreadRef.current > maxSpread) setSpread(maxSpread);
  }, [visible]);

  const followCaret = useCallback(
    (editor: Editor) => {
      const win = winRef.current;
      if (!win || !editor.isFocused) return;
      let coords;
      try {
        coords = editor.view.coordsAtPos(editor.state.selection.head);
      } catch {
        return;
      }
      const page = pageOfX(coords.left + 1, win.getBoundingClientRect().left, scaleRef.current, spreadRef.current * visible * STRIDE);
      const s = Math.floor(page / visible);
      if (s !== spreadRef.current) setSpread(s);
    },
    [visible],
  );

  const editor = useEditor({
    extensions: bookExtensions,
    content: book.content || '',
    editorProps: {
      attributes: { class: 'book-type flow', spellcheck: 'true', 'aria-label': `Pages of ${book.title}` },
      handleKeyDown: (_view, e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return false;
        if (e.key === 'Enter') playKey('enter', instrumentRef.current);
        else if (e.key === 'Backspace' || e.key === 'Delete') playKey('back', instrumentRef.current);
        return false;
      },
      handleTextInput: (_view, _from, _to, text) => {
        playKey(text === ' ' ? 'space' : 'key', instrumentRef.current);
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      pending.current = editor.getHTML();
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(flush, SAVE_DELAY);
      requestAnimationFrame(() => {
        measure();
        followCaret(editor);
      });
    },
    onSelectionUpdate: ({ editor }) => requestAnimationFrame(() => followCaret(editor)),
    onTransaction: () => force((n) => n + 1), // keep B / I buttons in sync
  });

  // Save on leave / tab hide.
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      flush();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
    };
  }, [flush]);

  // Re-measure when layout inputs change (font, single/double page, fonts loading).
  useLayoutEffect(() => {
    measure();
  }, [measure, book.font, visible, instrument]);
  useEffect(() => {
    void document.fonts?.ready.then(measure);
  }, [measure]);

  // The text is shifted with a transform (no scroll limits); undo any scroll the browser does itself.
  const offset = spread * visible * STRIDE;
  const onWinScroll = () => {
    const win = winRef.current;
    if (win && win.scrollLeft !== 0) win.scrollLeft = 0;
  };

  const maxSpread = Math.floor((pages - 1) / visible);
  const turn = useCallback(
    (dir: 1 | -1) => {
      const next = Math.min(Math.max(0, spreadRef.current + dir), Math.floor((pages - 1) / visible));
      if (next === spreadRef.current) return;
      setSpread(next);
      // Put the caret at the top of the newly visible page so typing continues there.
      requestAnimationFrame(() => {
        const win = winRef.current;
        if (!win || !editor) return;
        const r = win.getBoundingClientRect();
        const pos = editor.view.posAtCoords({ left: r.left + 4, top: r.top + 6 });
        if (pos) editor.chain().setTextSelection(pos.pos).run();
      });
    },
    [editor, pages, visible],
  );

  const newPage = () => {
    if (!editor) return;
    const end = editor.state.doc.content.size;
    editor
      .chain()
      .insertContentAt(end, [{ type: 'pageBreak' }, { type: 'paragraph' }])
      .setTextSelection(end + 2) // inside the new paragraph, after the break
      .focus()
      .run();
  };

  // Keyboard page turning: Alt+←/→ or PageUp/PageDown.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.altKey && e.key === 'ArrowRight') || e.key === 'PageDown') {
        e.preventDefault();
        turn(1);
      }
      if ((e.altKey && e.key === 'ArrowLeft') || e.key === 'PageUp') {
        e.preventDefault();
        turn(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turn]);

  // Swipe on the page margins (not on the text, where it would fight selection).
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('.ProseMirror')) return;
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - s.y)) turn(dx < 0 ? 1 : -1);
  };

  const first = spread * visible + 1;
  const last = Math.min(pages, first + visible - 1);
  const c = cover(book.cover);
  const family = instrument === 'pen' ? PEN_FONT : fontFamily(book.font);

  return (
    <>
    <motion.main
      className={`room desk-room ink-${instrument}`}
      animate={lookingUp ? { y: '55%', opacity: 0 } : { y: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
      aria-hidden={lookingUp}
    >
      <PixelBackdrop anchorRef={scalerRef} scene={world.scene(instrument)} />
      <header className="book-toolbar pixel-bar">
        <Link to={world.shelfPath} className="pixel-btn ghost icon-label" aria-label="Return to the shelf">
          ◀ <span className="label">Shelf</span>
        </Link>
        <button
          type="button"
          className="pixel-btn ghost icon-label"
          onClick={() => {
            flush();
            setView('window');
          }}
          title="Look up from the desk"
        >
          ▲ <span className="label">Look up</span>
        </button>
        <button type="button" className="book-title-btn" onClick={() => setSettingsOpen(true)} title="Title, binding & typeface">
          {book.title}
        </button>
        <button type="button" className="pixel-btn new-page-btn icon-label" title="Start a fresh page (Ctrl+Enter)" onMouseDown={(e) => e.preventDefault()} onClick={newPage}>
          + <span className="label">New </span>page
        </button>
        <div className="tool-group" role="toolbar" aria-label="Formatting">
          <button
            type="button"
            className={`pixel-btn tool ${editor?.isActive('bold') ? 'on' : ''}`}
            aria-pressed={!!editor?.isActive('bold')}
            aria-label="Bold"
            title="Bold (Ctrl+B)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <b>B</b>
          </button>
          <button
            type="button"
            className={`pixel-btn tool ${editor?.isActive('italic') ? 'on' : ''}`}
            aria-pressed={!!editor?.isActive('italic')}
            aria-label="Italic"
            title="Italic (Ctrl+I)"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <i>I</i>
          </button>
{instrument === 'typewriter' && (
          <button
            type="button"
            className={`pixel-btn tool ${typingOn ? 'on' : ''}`}
            aria-pressed={typingOn}
            aria-label="Typewriter sounds"
            title={typingOn ? 'Typewriter sounds: on' : 'Typewriter sounds: off'}
            onClick={toggleTyping}
          >
            {typingOn ? '♫' : '♪̸'}
          </button>
          )}
          <button
            type="button"
            className="pixel-btn tool"
            aria-label={instrument === 'pen' ? 'Writing with the fountain pen: switch to the typewriter' : 'Writing with the typewriter: switch to the fountain pen'}
            title={instrument === 'pen' ? 'Fountain pen (switch to typewriter)' : 'Typewriter (switch to fountain pen)'}
            onClick={() => setInstrument(instrument === 'pen' ? 'typewriter' : 'pen')}
          >
            {instrument === 'pen' ? '✒' : '⌨'}
          </button>
          <button
            type="button"
            className="pixel-btn tool"
            aria-label={two ? 'Showing two pages: show one' : 'Showing one page: show two'}
            title={two ? 'Show one page' : 'Show two pages'}
            onClick={() => setPagesPref(two ? 'one' : 'two')}
          >
            <span className="pages-icon" aria-hidden="true">
              <i />
              {two && <i />}
            </span>
          </button>
          <button type="button" className="pixel-btn tool" title="Book settings" aria-label="Book settings" onClick={() => setSettingsOpen(true)}>
            ⚙
          </button>
          <button
            type="button"
            className="pixel-btn tool"
            title="Print or export"
            aria-label="Print or export"
            onClick={() => (flush(), setExportOpen(true))}
          >
            ⎙
          </button>
        </div>
      </header>

      <div className="book-area" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
        <div ref={scalerRef} className="book-scaler" style={{ width: bookW * scale, height: bookH * scale }}>
          <div
            className="book"
            style={
              {
                width: bookW,
                height: bookH,
                transform: `scale(${scale})`,
                '--cover': c.color,
                '--gilt': c.gilt,
                padding: COVER_PAD,
              } as React.CSSProperties
            }
          >
            <div className="pages" style={{ width: visible * PAGE_W, height: PAGE_H }}>
              {Array.from({ length: visible }, (_, i) => {
                const n = first + i;
                const side = visible === 1 ? 'single' : i === 0 ? 'left' : 'right';
                return (
                  <div key={i} className={`paper ${side}`} style={{ width: PAGE_W, height: PAGE_H }}>
                    <div
                      className="ruling"
                      style={{ left: MARGIN_X, right: MARGIN_X, top: MARGIN_TOP, height: TEXT_H, backgroundSize: `100% ${LINE_H}px` }}
                    />
                    {n <= pages && (
                      <span className="folio" style={{ fontFamily: family }}>
                        {n}
                      </span>
                    )}
                  </div>
                );
              })}
              <div
                ref={winRef}
                className="text-window"
                onScroll={onWinScroll}
                style={{ left: MARGIN_X, top: MARGIN_TOP, width: windowWidth(visible), height: TEXT_H }}
              >
                <div
                  className="flow-host"
                  style={
                    {
                      fontFamily: family,
                      '--col-w': `${COL_W}px`,
                      '--col-gap': `${COL_GAP}px`,
                      '--text-h': `${TEXT_H}px`,
                      '--line-h': `${LINE_H}px`,
                      '--font-size': `${FONT_SIZE}px`,
                      width: windowWidth(visible),
                      transform: `translateX(${-offset}px)`,
                    } as React.CSSProperties
                  }
                >
                  <EditorContent editor={editor} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <nav className="page-nav pixel-bar" aria-label="Pages">
        <button type="button" className="pixel-btn" onClick={() => turn(-1)} disabled={spread === 0} aria-label="Previous page">
          ◀
        </button>
        <span className="page-count" aria-live="polite">
          {first === last ? `Page ${first}` : `Pages ${first}–${last}`} of {pages}
        </span>
        {spread >= maxSpread ? (
          <button type="button" className="pixel-btn new-page-btn" onMouseDown={(e) => e.preventDefault()} onClick={newPage} title="Start a fresh page (Ctrl+Enter)">
            + New page
          </button>
        ) : (
          <button type="button" className="pixel-btn" onClick={() => turn(1)} aria-label="Next page">
            ▶
          </button>
        )}
      </nav>

      <BookSettings book={book} open={settingsOpen} onClose={() => setSettingsOpen(false)} onArchived={() => navigate(world.shelfPath)} archiveName={world.archiveName} />
      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title={book.title}
        fontFamily={family}
        inkClass={`ink-${instrument}`}
        html={editor?.getHTML() ?? ''}
        pages={pages}
        current={[first, last]}
        getPageTexts={() => {
          const win = winRef.current;
          const flow = win?.querySelector('.ProseMirror') as HTMLElement | null;
          return win && flow ? textByPage(win, flow, scaleRef.current, offset) : [];
        }}
      />
    </motion.main>

    <InstrumentChooser
      open={choosing && !lookingUp}
      value={instrument}
      onChoose={(choice) => {
        setInstrument(choice);
        setChoosing(false);
        requestAnimationFrame(() => editor?.commands.focus('end'));
      }}
    />

    <AnimatePresence>
      {lookingUp && (
        <motion.div
          className="lookup-layer"
          initial={{ y: '-100%' }}
          animate={{ y: 0 }}
          exit={{ y: '-100%' }}
          transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {view === 'window' ? (
              <motion.div key="window" className="lookup-pane" initial={{ x: '30%', opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: '30%', opacity: 0 }} transition={{ duration: 0.45 }}>
                <world.LookUp onLookDown={() => setView('desk')} onLookAround={() => setView('room')} />
              </motion.div>
            ) : (
              <motion.div key="room" className="lookup-pane" initial={{ x: '-30%', opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: '-30%', opacity: 0 }} transition={{ duration: 0.45 }}>
                <world.Room embedded onLookDown={() => setView('desk')} />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}
