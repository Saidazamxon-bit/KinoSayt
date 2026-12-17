import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/http';
import { useAuth } from './AuthContext';

/**
 * Favorites, watchlist and watch progress (continue watching + history).
 * Always mirrored in localStorage; synced to the PHP API when signed in on the server.
 */
const LibraryCtx = createContext(null);
export const useLibrary = () => useContext(LibraryCtx);

const EMPTY = { favorites: [], watchlist: [], progress: [] };
const keyFor = (user) => `kinora:lib:${user ? user.id : 'guest'}`;
const same = (a, b) => a.id === b.id && a.type === b.type;

export const snapshot = (m) => ({
  id: m.id, type: m.type, title: m.title, poster: m.poster, backdrop: m.backdrop,
  rating: m.rating, year: m.year, genreIds: m.genreIds?.slice(0, 4) || [],
});

export function LibraryProvider({ children }) {
  const { user, mode, ready } = useAuth();
  const [lib, setLib] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const serverSync = mode === 'server' && !!user;
  const lastPush = useRef({});

  useEffect(() => {
    if (!ready) return;
    setLoaded(false);
    const local = JSON.parse(localStorage.getItem(keyFor(user)) || 'null') || EMPTY;
    setLib(local);
    if (serverSync) {
      api('/library')
        .then((r) => setLib({ favorites: r.favorites, watchlist: r.watchlist, progress: r.progress }))
        .catch(() => {})
        .finally(() => setLoaded(true));
    } else setLoaded(true);
  }, [ready, user?.id, serverSync]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (ready && loaded) localStorage.setItem(keyFor(user), JSON.stringify(lib));
  }, [lib, ready, loaded, user]);

  const has = useCallback((list, m) => !!m && lib[list].some((x) => same(x, m)), [lib]);

  const toggle = useCallback((list, m) => {
    const exists = lib[list].some((x) => same(x, m));
    const snap = snapshot(m);
    setLib((l) => ({ ...l, [list]: exists ? l[list].filter((x) => !same(x, m)) : [{ ...snap, addedAt: Date.now() }, ...l[list]] }));
    if (serverSync) {
      (exists
        ? api('/library/list', { method: 'DELETE', params: { list, type: m.type, id: m.id } })
        : api('/library/list', { method: 'POST', body: { list, media: snap } })
      ).catch(() => {});
    }
    return !exists;
  }, [lib, serverSync]);

  /** Called by the player every few seconds. Server writes are throttled to 15s per title. */
  const saveProgress = useCallback(({ media, season = 0, episode = 0, position, duration }) => {
    const entry = { media: snapshot(media), season, episode, position: Math.floor(position), duration: Math.floor(duration), updatedAt: Date.now() };
    setLib((l) => ({ ...l, progress: [entry, ...l.progress.filter((p) => !same(p.media, media))].slice(0, 200) }));
    if (serverSync) {
      const k = media.type + media.id;
      if (Date.now() - (lastPush.current[k] || 0) > 15000) {
        lastPush.current[k] = Date.now();
        api('/library/progress', { method: 'POST', body: entry }).catch(() => {});
      }
    }
  }, [serverSync]);

  const getProgress = useCallback((m) => lib.progress.find((p) => same(p.media, m)), [lib]);

  const removeProgress = useCallback((m) => {
    setLib((l) => ({ ...l, progress: l.progress.filter((p) => !same(p.media, m)) }));
    if (serverSync) api('/library/progress', { method: 'DELETE', params: { type: m.type, id: m.id } }).catch(() => {});
  }, [serverSync]);

  const clearHistory = useCallback(() => {
    setLib((l) => ({ ...l, progress: [] }));
    if (serverSync) api('/library/progress', { method: 'DELETE' }).catch(() => {});
  }, [serverSync]);

  const continueWatching = useMemo(
    () => lib.progress.filter((p) => p.duration > 0 && p.position > 20 && p.position / p.duration < 0.93),
    [lib.progress],
  );

  const value = useMemo(
    () => ({ ...lib, loaded, has, toggle, saveProgress, getProgress, removeProgress, clearHistory, continueWatching }),
    [lib, loaded, has, toggle, saveProgress, getProgress, removeProgress, clearHistory, continueWatching],
  );
  return <LibraryCtx.Provider value={value}>{children}</LibraryCtx.Provider>;
}
