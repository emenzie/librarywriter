/**
 * Fixed logical page geometry. Every device lays a book out identically,
 * so page numbers are stable (which matters for printing a page range).
 */
export const PAGE_W = 480;
export const PAGE_H = 592;
export const MARGIN_X = 40;
export const MARGIN_TOP = 52;
export const LINE_H = 24;
export const LINES_PER_PAGE = 20;
export const TEXT_H = LINE_H * LINES_PER_PAGE; // 480
export const COL_W = PAGE_W - MARGIN_X * 2; // 400 (≈ 40 typewriter characters)
export const COL_GAP = MARGIN_X * 2; // 80
export const STRIDE = COL_W + COL_GAP; // == PAGE_W
export const FONT_SIZE = 16;

export function windowWidth(visiblePages: number) {
  return visiblePages * COL_W + (visiblePages - 1) * COL_GAP;
}

/** Pages laid out by the column flow, from the right edge of its last column. */
export function pageCount(flow: HTMLElement, scale: number) {
  const left = flow.getBoundingClientRect().left;
  let right = 0;
  const range = document.createRange();
  range.selectNodeContents(flow);
  for (const r of Array.from(range.getClientRects())) right = Math.max(right, r.right);
  const width = (right - left) / scale;
  return Math.max(1, Math.ceil((width - 1) / STRIDE));
}

/**
 * Which page (0-based) a client x falls on. `offset` is how far the text has
 * been shifted left (in unscaled px) to show the current spread.
 */
export function pageOfX(clientX: number, windowLeft: number, scale: number, offset: number) {
  return Math.max(0, Math.floor(((clientX - windowLeft) / scale + offset) / STRIDE));
}

/**
 * Split the laid-out editor text into per-page plain text by measuring where
 * each word actually landed. Used for .txt export of a page range.
 */
export function textByPage(win: HTMLElement, flow: HTMLElement, scale: number, offset: number): string[] {
  const pages: string[] = [];
  const winRect = win.getBoundingClientRect();
  const add = (p: number, s: string) => {
    while (pages.length <= p) pages.push('');
    pages[p] += s;
  };
  const range = document.createRange();
  let lastPage = 0;
  for (const block of Array.from(flow.children)) {
    if (block.hasAttribute('data-page-break')) continue;
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let node: Node | null = walker.currentNode;
    while ((node = walker.nextNode())) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        if ((node as Element).tagName === 'BR') add(lastPage, '\n');
        continue;
      }
      const text = node.textContent ?? '';
      const re = /\S+\s*|\s+/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text))) {
        range.setStart(node, m.index);
        range.setEnd(node, m.index + Math.max(1, m[0].trimEnd().length || 1));
        const rect = range.getClientRects()[0];
        if (rect) lastPage = pageOfX(rect.left + 1, winRect.left, scale, offset);
        add(lastPage, m[0]);
      }
    }
    add(lastPage, '\n\n');
  }
  return pages.map((p) => p.replace(/[ \t]+\n/g, '\n').trimEnd());
}
