import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import MediaCard from '../components/MediaCard';
import Icon from '../components/Icon';
import { CardSkeleton } from '../components/Skeleton';
import { EmptyState, ErrorState } from '../components/States';
import useDebounce from '../hooks/useDebounce';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { search } from '../services/catalog';
import { img } from '../services/images';
import { DB_CATALOG, featuredGenres, genreLink } from '../data/genres';

const RECENT = 'kinora:recentSearches';
const SUGGEST = ['Nolan', 'Anime', 'Komediya', 'Breaking Bad', 'Miyazaki', 'Triller'];
const TILE_COLORS = ['#f2792b', '#f2a65a', '#ffc94d', '#3a4060', '#2fb4ff', '#ff7aa8', '#3ddc97', '#ff8a3d'];

export default function Search() {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || '');
  const dq = useDebounce(q.trim(), 320);
  const [state, setState] = useState({ loading: false, data: null, error: null });
  const [recent, setRecent] = useState(() => JSON.parse(localStorage.getItem(RECENT) || '[]'));
  const input = useRef(null);
  useDocumentTitle(dq ? `«${dq}» qidiruvi` : 'Qidiruv');

  useEffect(() => { input.current?.focus(); }, []);

  useEffect(() => {
    setSp(dq ? { q: dq } : {}, { replace: true });
    if (!dq) { setState({ loading: false, data: null, error: null }); return; }
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    search(dq, { signal: ctrl.signal })
      .then((data) => {
        setState({ loading: false, data, error: null });
        if (dq.length > 1) {
          const next = [dq, ...recent.filter((r) => r.toLowerCase() !== dq.toLowerCase())].slice(0, 8);
          setRecent(next);
          localStorage.setItem(RECENT, JSON.stringify(next));
        }
      })
      .catch((error) => error.name !== 'AbortError' && setState({ loading: false, data: null, error }));
    return () => ctrl.abort();
  }, [dq]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearRecent = () => { setRecent([]); localStorage.removeItem(RECENT); };
  const { data, loading, error } = state;

  return (
    <div className="page page--padded search">
      <div className="container">
        <div className={`searchbox ${loading ? 'is-loading' : ''}`}>
          <Icon name="search" size={22} />
          <input
            ref={input}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={DB_CATALOG ? 'Anime, serial, qahramon yoki janr nomini yozing…' : 'Film, serial, aktyor yoki janr nomini yozing…'}
            aria-label="Qidiruv"
            autoComplete="off"
            enterKeyHint="search"
          />
          {loading && <span className="searchbox__spin" />}
          {q && (
            <button className="icon-btn icon-btn--sm" onClick={() => { setQ(''); input.current.focus(); }} aria-label="Tozalash">
              <Icon name="close" size={16} />
            </button>
          )}
        </div>

        {!dq && (
          <div className="search__idle">
            {recent.length > 0 && (
              <section>
                <div className="section-head section-head--sm">
                  <h2>So‘nggi qidiruvlar</h2>
                  <button className="link-btn" onClick={clearRecent}>Tozalash</button>
                </div>
                <div className="chips">
                  {recent.map((r) => <button key={r} className="chip" onClick={() => setQ(r)}><Icon name="history" size={14} /> {r}</button>)}
                </div>
              </section>
            )}
            <section>
              <h2 className="section-title">Mashhur so‘rovlar</h2>
              <div className="chips">
                {(DB_CATALOG ? featuredGenres(6).map(([, n]) => n) : SUGGEST).map((s) => <button key={s} className="chip" onClick={() => setQ(s)}>{s}</button>)}
              </div>
            </section>
            <section>
              <h2 className="section-title">Janrlar bo‘yicha</h2>
              <div className="genre-tiles">
                {featuredGenres(8).map(([g, name], i) => (
                  <Link key={g} to={genreLink(g)} className="genre-tile" style={{ '--c': TILE_COLORS[i % TILE_COLORS.length] }}>
                    <span>{name}</span>
                  </Link>
                ))}
              </div>
            </section>
          </div>
        )}

        {dq && error && <ErrorState error={error} onRetry={() => setQ(q + ' ')} />}

        {dq && !error && (
          <div className="search__results">
            {data?.people?.length > 0 && (
              <section className="people">
                <h2 className="section-title">{DB_CATALOG ? 'Qahramonlar' : 'Aktyorlar va ijodkorlar'}</h2>
                <div className="people__list">
                  {data.people.map((p) => (
                    <button key={p.id} className="person" onClick={() => setQ(p.name)}>
                      <span className="person__img">
                        {p.profile ? <img src={img(p.profile, 'w185')} alt="" loading="lazy" /> : p.name.split(' ').map((x) => x[0]).slice(0, 2).join('')}
                      </span>
                      <span>
                        <strong>{p.name}</strong>
                        {p.knownFor && <small>{p.knownFor}</small>}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
            {loading && !data ? (
              <div className="grid">{Array.from({ length: 12 }, (_, i) => <CardSkeleton key={i} />)}</div>
            ) : data?.results?.length ? (
              <>
                <h2 className="section-title">Natijalar <span className="muted">{data.results.length}</span></h2>
                <div className="grid">{data.results.map((m) => <MediaCard key={m.type + m.id} media={m} />)}</div>
              </>
            ) : (
              !loading && (
                <EmptyState mood="search" title={`«${dq}» bo‘yicha hech narsa topilmadi`} text="Imloni tekshiring yoki film nomi, aktyor yoki janr bilan qidirib ko‘ring." />
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
