import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import Navbar from './components/Navbar';
import TabBar from './components/TabBar';
import Footer from './components/Footer';
import { Loader } from './components/States';
import Home from './pages/Home';
import { useAuth } from './store/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import { DB_CATALOG } from './data/genres';

const Details = lazy(() => import('./pages/Details'));
const Watch = lazy(() => import('./pages/Watch'));
const Browse = lazy(() => import('./pages/Browse'));
const Search = lazy(() => import('./pages/Search'));
const Profile = lazy(() => import('./pages/Profile'));
const Library = lazy(() => import('./pages/Library'));
const Auth = lazy(() => import('./pages/Auth'));
const Schedule = lazy(() => import('./pages/Schedule'));
const Premium = lazy(() => import('./pages/Premium'));
const AdminApp = lazy(() => import('./admin/AdminApp'));
const NotFound = lazy(() => import('./pages/Static').then((m) => ({ default: m.NotFound })));
const About = lazy(() => import('./pages/Static').then((m) => ({ default: m.About })));
const Contact = lazy(() => import('./pages/Static').then((m) => ({ default: m.Contact })));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function TvWatchRedirect() {
  const { id } = useParams();
  // Watch opens the season's first episode when 1 does not exist
  return <Navigate to={`/watch/tv/${id}/0/1`} replace />;
}

function GuestOnly({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Loader full />;
  return user ? <Navigate to={location.state?.from || '/profile'} replace /> : children;
}

export default function App() {
  const { pathname } = useLocation();
  const bare = pathname === '/login' || pathname === '/register';
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <ErrorBoundary resetKey={pathname}>
        <Suspense fallback={<Loader full />}>
          <Routes><Route path="/admin/*" element={<AdminApp />} /></Routes>
        </Suspense>
      </ErrorBoundary>
    );
  }
  return (
    <div className="app">
      <a href="#main" className="skip-link">Asosiy kontentga o‘tish</a>
      <ScrollToTop />
      {!bare && <Navbar />}
      <main id="main" className={`app__main ${bare ? 'app__main--bare' : ''}`}>
        <ErrorBoundary resetKey={pathname}>
        <Suspense fallback={<Loader full />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/movie/:id" element={<Details type="movie" key="movie" />} />
            <Route path="/tv/:id" element={<Details type="tv" key="tv" />} />
            <Route path="/watch/movie/:id" element={<Watch type="movie" />} />
            <Route path="/watch/tv/:id" element={<TvWatchRedirect />} />
            <Route path="/watch/tv/:id/:season/:episode" element={<Watch type="tv" />} />
            <Route path="/browse" element={<Navigate to={DB_CATALOG ? '/browse/anime' : '/browse/movie'} replace />} />
            <Route path="/browse/:kind" element={<Browse />} />
            <Route path="/search" element={<Search />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/favorites" element={<Library list="favorites" key="f" />} />
            <Route path="/watchlist" element={<Library list="watchlist" key="w" />} />
            <Route path="/login" element={<GuestOnly><Auth mode="login" key="l" /></GuestOnly>} />
            <Route path="/register" element={<GuestOnly><Auth mode="register" key="r" /></GuestOnly>} />
            <Route path="/schedule" element={<Schedule />} />
            <Route path="/premium" element={<Premium />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        </ErrorBoundary>
      </main>
      {!bare && <Footer />}
      {!bare && <TabBar />}
    </div>
  );
}
