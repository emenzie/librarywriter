import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Study } from './pages/Study';
import { Library } from './pages/Library';
import { Archive } from './pages/Archive';
// The editor (TipTap) is the heaviest part: load it only when a book is opened.
const BookView = lazy(() => import('./pages/BookView').then((m) => ({ default: m.BookView })));
import { MusicToggle } from './components/MusicToggle';

export default function App() {
  const { pathname } = useLocation();
  return (
    <>
      <Routes>
        <Route path="/" element={<Study />} />
        <Route path="/library" element={<Library />} />
        <Route path="/archive" element={<Archive />} />
        <Route
          path="/book/:id"
          element={
            <Suspense fallback={<main className="room desk-room" />}>
              <BookView />
            </Suspense>
          }
        />
        <Route path="*" element={<Study />} />
      </Routes>
      {/* The study has its own phonograph. */}
      {pathname !== '/' && <MusicToggle />}
    </>
  );
}
