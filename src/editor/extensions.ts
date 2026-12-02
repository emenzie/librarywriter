import { Node } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';

/** Forces the following text onto a fresh page. */
export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div[data-page-break]' }];
  },
  renderHTML() {
    return ['div', { 'data-page-break': '', class: 'page-break' }];
  },
  addKeyboardShortcuts() {
    return {
      'Mod-Enter': () => this.editor.chain().focus().insertContent([{ type: this.name }, { type: 'paragraph' }]).run(),
    };
  },
});

/** Paragraphs, bold, italic, line breaks, undo. Nothing else, like a typewriter. */
export const bookExtensions = [
  StarterKit.configure({
    heading: false,
    bulletList: false,
    orderedList: false,
    listItem: false,
    blockquote: false,
    codeBlock: false,
    code: false,
    horizontalRule: false,
    strike: false,
  }),
  Placeholder.configure({ placeholder: 'Begin writing…' }),
  PageBreak,
];
