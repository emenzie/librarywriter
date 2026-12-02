import { lazy, Suspense, useLayoutEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import type { DeskWorld } from '../pages/BookView';
import { LivingRoom } from './LivingRoom';
import { Shelf } from './Shelf';
import { Storage } from './Storage';
import { CityView } from './CityView';
import { aptDeskScene } from './pixel/rooms';
import './apartment.css';

/*
 * The apartment: a separate world reached through the Book of Surprises.
 *
 * It's isolated from the library on purpose:
 *  - its own routes (/apartment/...), rooms, pixel art and sounds, all in this folder;
 *  - its own stylesheet, every rule scoped under html[data-world='apartment'],
 *    which is set only while the apartment is on screen;
 *  - it's loaded as a separate chunk, only when someone finds it.
 * It shares the notebooks (the database), the editor and the music with the library,
 * so a book written in one world is on the shelf in the other.
 */

const BookView = lazy(() => import('../pages/BookView').then((m) => ({ default: m.BookView })));

const APARTMENT_DESK: DeskWorld = {
  shelfPath: '/apartment/shelf',
  archiveName: 'storage',
  scene: aptDeskScene,
  LookUp: CityView,
  Room: LivingRoom,
};

export default function ApartmentApp() {
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.dataset.world = 'apartment';
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const before = meta?.content;
    if (meta) meta.content = '#f4f1ec';
    return () => {
      delete html.dataset.world;
      if (meta && before) meta.content = before;
    };
  }, []);

  return (
    <Routes>
      <Route index element={<LivingRoom />} />
      <Route path="shelf" element={<Shelf />} />
      <Route path="storage" element={<Storage />} />
      <Route
        path="book/:id"
        element={
          <Suspense fallback={<main className="room desk-room" />}>
            <BookView world={APARTMENT_DESK} />
          </Suspense>
        }
      />
      <Route path="*" element={<LivingRoom />} />
    </Routes>
  );
}
