import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Study } from './pages/Study';
import { Library } from './pages/Library';
import { Archive } from './pages/Archive';
// The editor (TipTap) is the heaviest part: load it only when a book is opened.
const BookView = lazy(() => import('./pages/BookView').then((m) => ({ default: m.BookView })));
// The apartment (behind the Book of Surprises) is a separate world with its own rooms,
// art and styles. It's loaded only when someone finds it.
const ApartmentApp = lazy(() => import('./apartment/ApartmentApp'));
import { MusicToggle } from './components/MusicToggle';
import { FlipArrival } from './components/WorldFlip';
import { WorldBoundary } from './components/WorldBoundary';
import { getWorld, setWorld } from './lib/world';

/** The front door: whichever world the writer was last in. */
function Home() {
  return getWorld() === 'apartment' ? <Navigate to="/apartment" replace /> : <Study />;
}

export default function App() {
  const { pathname } = useLocation();
  // The study and the living room have their own record players.
  const inApartment = pathname === '/apartment' || pathname.startsWith('/apartment/');
  // The app reopens in whichever world the writer was last in (the front door decides for '/').
  useEffect(() => {
    if (pathname !== '/') setWorld(inApartment ? 'apartment' : 'library');
  }, [pathname, inApartment]);
  const ownMusic = pathname === '/' || pathname === '/apartment' || pathname === '/apartment/';
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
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
        <Route
          path="/apartment/*"
          element={
            <WorldBoundary>
              <Suspense fallback={<div className="world-loading" />}>
                <ApartmentApp />
              </Suspense>
            </WorldBoundary>
          }
        />
        <Route path="*" element={<Study />} />
      </Routes>
      {!ownMusic && <MusicToggle />}
      <FlipArrival />
    </>
  );
}
