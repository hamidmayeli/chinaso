import { useEffect, useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router';
import ErrorBoundary from './components/ErrorBoundary';
import { unlockAudio } from './components/sounds';
import LanguageProvider from './i18n/LanguageProvider';
import { parseRoomCode } from './multiplayer/roomCode';
import Home from './pages/Home';
import Host from './pages/Host';
import Join from './pages/Join';
import { LessonPage, Lessons } from './pages/Learn';
import Rules from './pages/Rules';

/**
 * Static hosting may only know the home page. So a QR code leads there with `?join=`, and the other pages are behind a #,
 * where a reload finds them again.
 */
export default function App() {
  const [roomId] = useState(() => parseRoomCode(new URLSearchParams(window.location.search).get('join') ?? ''));

  useEffect(() => {
    // on a touch screen, `pointerdown` doesn't count as a tap yet
    const taps = ['pointerup', 'click', 'keydown'];
    taps.forEach(tap => window.addEventListener(tap, unlockAudio));
    return () => taps.forEach(tap => window.removeEventListener(tap, unlockAudio));
  }, []);

  return (
    <LanguageProvider>
      <ErrorBoundary>
        {roomId ? <Join roomId={roomId} /> : (
          <HashRouter>
            <Routes>
              <Route path="/host" element={<Host />} />
              <Route path="/learn" element={<Lessons />} />
              <Route path="/learn/:lesson" element={<LessonPage />} />
              <Route path="/rules" element={<Rules />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </HashRouter>
        )}
      </ErrorBoundary>
    </LanguageProvider>
  );
}
