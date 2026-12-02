import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Modal } from './Modal';
import { COL_GAP, COL_W, PAGE_H, PAGE_W, STRIDE, TEXT_H, MARGIN_TOP, MARGIN_X } from '../editor/layout';

type Scope = 'all' | 'current' | 'range';

const PRINT_SLACK = 6;

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  fontFamily: string;
  /** e.g. 'ink-pen': the same type size and ink as on screen, so printed pages match. */
  inkClass?: string;
  html: string;
  pages: number;
  /** 1-based first and last page currently on screen. */
  current: [number, number];
  /** Plain text of each page (0-based), measured from the live layout. */
  getPageTexts: () => string[];
}

export function ExportDialog({ open, onClose, title, fontFamily, inkClass, html, pages, current, getPageTexts }: Props) {
  const [scope, setScope] = useState<Scope>('current');
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(pages);
  const [printing, setPrinting] = useState<[number, number] | null>(null);

  const [cur0, cur1] = current;
  useEffect(() => {
    if (open) {
      setFrom(cur0);
      setTo(Math.max(cur1, cur0));
    }
  }, [open, cur0, cur1]);

  const span = (): [number, number] => {
    if (scope === 'all') return [1, pages];
    if (scope === 'current') return current;
    const a = Math.min(Math.max(1, from), pages);
    const b = Math.min(Math.max(a, to), pages);
    return [a, b];
  };

  // Print: render the chosen pages into a print-only portal, then open the print dialog.
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(null);
    window.addEventListener('afterprint', done, { once: true });
    const t = setTimeout(() => window.print(), 300); // let fonts and layout settle
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', done);
    };
  }, [printing]);

  const download = () => {
    const [a, b] = span();
    const texts = getPageTexts();
    const body = texts
      .slice(a - 1, b)
      .map((t, i) => `— ${a + i} —\n\n${t}`)
      .join('\n\n\n');
    const blob = new Blob([`${title}\n\n${body}\n`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${title.replace(/[^\w\- ]+/g, '').trim() || 'notebook'} (pages ${a}-${b}).txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const [a, b] = span();

  return (
    <>
      <Modal open={open && !printing} onClose={onClose} title="Print or Export">
        <fieldset className="field">
          <legend>Pages</legend>
          <label className="radio-row">
            <input type="radio" name="scope" checked={scope === 'current'} onChange={() => setScope('current')} />
            The pages in front of you ({current[0] === current[1] ? current[0] : `${current[0]}–${current[1]}`})
          </label>
          <label className="radio-row">
            <input type="radio" name="scope" checked={scope === 'all'} onChange={() => setScope('all')} />
            The whole book (1–{pages})
          </label>
          <label className="radio-row">
            <input type="radio" name="scope" checked={scope === 'range'} onChange={() => setScope('range')} />
            From
            <input
              type="number"
              className="num"
              min={1}
              max={pages}
              value={from}
              onFocus={() => setScope('range')}
              onChange={(e) => setFrom(+e.target.value)}
            />
            to
            <input
              type="number"
              className="num"
              min={1}
              max={pages}
              value={to}
              onFocus={() => setScope('range')}
              onChange={(e) => setTo(+e.target.value)}
            />
          </label>
        </fieldset>
        <p className="dialog-note">
          {b - a + 1} {b === a ? 'page' : 'pages'}. To make a PDF, choose “Save as PDF” in the print dialog.
        </p>
        <div className="dialog-actions">
          <button type="button" className="pixel-btn ghost" onClick={download}>
            Download .txt
          </button>
          <button type="button" className="pixel-btn" onClick={() => setPrinting(span())}>
            Print / PDF
          </button>
        </div>
      </Modal>

      {printing &&
        createPortal(
          <div className={`print-root ${inkClass ?? ''}`} aria-hidden="true">
            {Array.from({ length: printing[1] - printing[0] + 1 }, (_, i) => {
              const page = printing[0] - 1 + i;
              return (
                <section className="print-page" key={page} style={{ width: PAGE_W, height: PAGE_H }}>
                  <div
                    className="print-window"
                    style={{ left: MARGIN_X, top: MARGIN_TOP, width: COL_W, height: TEXT_H + PRINT_SLACK }}
                  >
                    <div
                      className="book-type"
                      style={{
                        fontFamily,
                        width: COL_W,
                        // a little slack so print zoom rounding never pushes the last line over
                        height: TEXT_H + PRINT_SLACK,
                        columnWidth: COL_W,
                        columnGap: COL_GAP,
                        columnFill: 'auto',
                        transform: `translateX(${-page * STRIDE}px)`,
                      }}
                      dangerouslySetInnerHTML={{ __html: html }}
                    />
                  </div>
                  <footer className="print-folio">{page + 1}</footer>
                </section>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
