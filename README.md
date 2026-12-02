# Library Writer

A notebook app set in a dim, lamplit early-1900s library, drawn in 16-bit pixel art. You take a book from the shelf, sit at the desk and write: with a clacking typewriter, or a fountain pen in blue-black ink. It works in the browser on desktop and phone, saves as you type, works offline, and can be installed to a phone's home screen.

## The rooms

**The study** is the first screen. A fire crackles between two leather wingback chairs, snow falls past the tall window behind the desk, and a brass phonograph stands in the corner. Nothing is labelled; you find your way by exploring.

- **The bookshelves** take you to the library.
- **The writing desk** opens the book you wrote in most recently.
- **The phonograph** plays and stops soft jazz. A skip button appears while a record is playing.
- **The painting over the fireplace** hides a note about who made the app.

**The library** is a tall bookcase between snowy windows and candle sconces. Every notebook is a leather spine with a gilt title. Tap a spine to pull the book off the shelf, or the empty slot to start a new volume: choose its title, binding colour and typeface.

**The desk** is where you write. The open book lies on a tooled green leather blotter beside an inkwell.

- **Typewriter or pen:** each time you open a book you choose how to write. The typewriter uses your chosen typewriter face and makes key, space-bar and carriage-return sounds (they can be turned off). The fountain pen writes in a period hand, silently, and lies on the desk beside the book.
- **Pages:** text flows from page to page like a real book. Choose one page or two side by side. Page size is fixed, so a book has the same page numbers on every device.
- **Formatting:** bold and italic only (Ctrl/⌘+B, Ctrl/⌘+I). **+ New page** starts a fresh page (Ctrl+Enter).
- **Turning pages:** the ◀ ▶ buttons, Page Up / Page Down, or a swipe on the page margins.
- **Look up:** raise your eyes from the desk to the snowy window, or turn to look around the study, then look back down to keep writing.
- **Print or export:** print the pages in front of you, a range, or the whole book exactly as laid out (choose "Save as PDF" in the print dialog for a PDF), or download them as plain text.

**The archive** is a cold stone cellar beneath a barred window, reached from the library. Books you set aside wait on its dusty shelf. Return one to the library, or commit it to the pot-belly stove: the door swings open, the book flies in and burns to ash, and the door closes. Destroying a book asks you to type its title first, and cannot be undone.

<details>
<summary>Spoiler: there's more on the shelf than your notebooks</summary>

The **Book of Surprises** always stands at the end of the library's bottom shelf. Take it down and light blooms out of it, and the whole app flips into a bright, minimal apartment high above a city on a sunny day: a living room with a wall of steel-framed glass, a linen sofa, a white-oak desk and a record player; white shelving between tall windows; a felt desk pad and a fountain pen; a view of the skyline with drifting clouds, the odd plane and rooftop water tanks; and a storage room with a paper shredder where the stove used to be. Your notebooks come with you, since both worlds share the same shelf. The same book stands at the end of the apartment bookshelf's bottom shelf, and takes you back. The app remembers which world you were in.

</details>

## Typefaces

Four free Google Fonts in the spirit of typewriter faces, chosen per book:

| Typeface | Character |
|---|---|
| Courier Prime | Clean and classic |
| Special Elite | Inked and worn |
| Cutive Mono | Light, mid-century |
| Xanh Mono | Refined, literary |

The fountain pen writes in **La Belle Aurore**. The interface uses **Pixelify Sans** and **VT323**.

## Your writing stays on your device

Books are stored in the browser's own storage (IndexedDB). There is no account and no server, and nothing you write leaves your device. The first time you write, the app asks the browser to keep this storage permanently, so it isn't cleared automatically when the device runs low on space.

Your library lives in one browser on one device. Clearing the browser's site data, or using a private window, deletes it. On iPhone and iPad, add the app to your Home Screen: Safari can clear the storage of websites that haven't been visited for about a week.

**Back up library**, under the bookcase, saves every volume (shelf and archive) to a `.json` file. **Restore** loads a backup into any browser. It adds books you don't have, and where a book is in both, keeps whichever copy was edited most recently, so an old backup never overwrites newer writing. Use it to keep a copy safe, or to move your library to another browser or device.

Google sign-in and syncing between devices may come later.

## Running it

Requires [Node.js](https://nodejs.org/) 18 or newer.

```bash
npm install
npm run dev       # development server at http://localhost:5173/librarywriter/
npm run build     # production build in dist/
npm run preview   # serve the production build locally
npm run lint
```

The app is hosted on GitHub Pages at **https://emenzie.github.io/librarywriter/**. Every push to `main` builds and deploys it automatically (`.github/workflows/deploy.yml`). The build also writes `404.html` (a copy of the app), so links to any room, such as `/librarywriter/library`, load the app on GitHub Pages.

The app is built for the `/librarywriter/` path (`base` in `vite.config.ts`), so the development server runs at http://localhost:5173/librarywriter/. To host it somewhere else, change `base` to match. Offline support and installing to a home screen only work in the production build.

## How it's built

- **React 19 + TypeScript + Vite**, with **React Router** and **Framer Motion** for transitions.
- **TipTap** (ProseMirror) for the editor, limited to paragraphs, bold, italic and page breaks. Pagination uses CSS multi-column layout at a fixed page size, so text, formatting and page numbers are identical on screen and in print.
- **Dexie** for IndexedDB storage.
- **Pixel art drawn in code.** Every scene is rendered into a small framebuffer, with ordered (Bayer) dithering and posterised lighting, then scaled up with sharp pixels. The rooms are never image files. Fire, snow, candle flames and the spinning record are animated at about 10–12 frames per second for a retro feel.
- **The apartment is a separate world.** Its rooms, pixel art, sounds and styles live in `src/apartment/` and load as their own chunk, only once someone finds them. Every apartment style is scoped under `html[data-world='apartment']`, which is set only while the apartment is on screen, so it can't touch the library. Both worlds share the database, the editor and the music.
- **Web Audio** for sound: the music is filtered to sound like a phonograph with a soft record crackle, and the fire's crackle, the typewriter keys, the stove's roar and the shredder are synthesised live.

```text
src/
  pages/       Study, Library, BookView (the desk), Archive
  components/  Bookcase, spines, dialogs, pixel backdrops, the window view
  editor/      page geometry and TipTap extensions
  pixel/       the renderer and each scene: study, library, archive, desk, window
  lib/         storage, sound, fonts, bindings, which world you're in
  apartment/   the other world: its rooms, pixel scenes, sounds and scoped styles
public/
  music/       the jazz tracks and their credits
```

## Credits

- Made by **Eric Menzie**, who lives to build. Connect at [ericmenzie.com](https://ericmenzie.com).
- Music: "Backbay Lounge", "Lobby Time", "Bass Walker" and "Jazz Brunch" by Kevin MacLeod ([incompetech.com](https://incompetech.com)), licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
- Fonts from [Google Fonts](https://fonts.google.com), under the SIL Open Font License.

## License

The code is licensed under the [GNU General Public License v3.0](LICENSE). The music is licensed separately under CC BY 4.0, as listed above.
