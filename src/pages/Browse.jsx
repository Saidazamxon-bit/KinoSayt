import { useEffect, useState } from 'react';
import { NavLink, useParams, useSearchParams, Navigate } from 'react-router-dom';
import MediaCard from '../components/MediaCard';
import Icon from '../components/Icon';
import { CardSkeleton } from '../components/Skeleton';
import { EmptyState, ErrorState } from '../components/States';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { discover } from '../services/catalog';
import { COUNTRIES, DB_AUDIO, DB_CATALOG, DB_STATUS, DB_TYPES, GENRES, MOVIE_GENRES, TV_GENRES } from '../data/genres';

const TMDB_KINDS = {
  movie: { title: 'Filmlar', text: 'Blokbasterlardan mustaqil kinogacha — janr, mamlakat va yil bo‘yicha saralang.' },
  tv: { title: 'Seriallar', text: 'Butun mavsumlar, yangi qismlar va eng ko‘p muhokama qilinayotgan seriallar.' },
  anime: { title: 'Anime', text: 'Yaponiya animatsiyasi: shōnen, fantastika, drama va to‘liq metrajli filmlar.' },
};
// site database: the whole catalogue is anime, split by anime.type
const DB_KINDS = {
  anime: { title: 'Barchasi', text: 'O‘zbek tilida anime, serial va filmlar — janr, yil, ovoz va holat bo‘yicha saralang.' },
  tv: { title: 'Seriallar', text: 'Seriallar, ONA, OVA va maxsus qismlar.' },
  movie: { title: 'Filmlar', text: 'To‘liq metrajli anime filmlar.' },
};
const SORTS = [
  ['popular', 'Mashhur', 'fire'],
  ['trending', 'Trendda', 'spark'],
  ['rating', 'Yuqori reyting', 'trophy'],
  ['new', 'Yangi', 'calendar'],
];
const thisYear = new Date().getFullYear();
const YEARS = [...Array.from({ length: 7 }, (_, i) => String(thisYear - i)), '2010s', '2000s', '1990s', '1980s'];

function FilterSelect({ label, icon, value, onChange, options }) {
  return (
    <label className={`fselect ${value ? 'is-set' : ''}`}>
      <Icon name={icon} size={16} />
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{label}: barchasi</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <Icon name="chevronDown" size={14} />
    </label>
  );
}

export default function Browse() {
  const { kind } = useParams();
  const [sp, setSp] = useSearchParams();
  const KINDS = DB_CATALOG ? DB_KINDS : TMDB_KINDS;
  const filters = {
    genre: sp.get('genre') || '', country: sp.get('country') || '', year: sp.get('year') || '', sort: sp.get('sort') || 'popular',
    type: sp.get('type') || '', audio: sp.get('audio') || '', status: sp.get('status') || '',
  };
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);
  const info = KINDS[kind];
  useDocumentTitle(info?.title);
  const key = `${kind}|${filters.genre}|${filters.country}|${filters.year}|${filters.sort}|${filters.type}|${filters.audio}|${filters.status}`;

  useEffect(() => { setItems([]); setPage(1); }, [key]);

  useEffect(() => {
    if (!info) return;
    let off = false;
    setLoading(true);
    setError(null);
    discover(kind, { ...filters, page })
      .then((r) => {
        if (off) return;
        setItems((prev) => {
          const base = page === 1 ? [] : prev;
          const seen = new Set(base.map((m) => m.type + m.id));
          return [...base, ...r.results.filter((m) => !seen.has(m.type + m.id))];
        });
        setTotal(r.totalPages);
      })
      .catch((e) => !off && setError(e))
      .finally(() => !off && setLoading(false));
    return () => { off = true; };
  }, [key, page, retry]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!info) return <Navigate to="/browse/movie" replace />;

  const set = (k, v) => {
    const next = new URLSearchParams(sp);
    v ? next.set(k, v) : next.delete(k);
    setSp(next, { replace: true });
  };
  const genres = (kind === 'movie' ? MOVIE_GENRES : TV_GENRES).filter((g) => DB_CATALOG || !(kind === 'anime' && g === 16));
  const active = filters.genre || filters.country || filters.year || filters.type || filters.audio || filters.status;

  return (
    <div className="page page--padded browse">
      <header className="browse__head container">
        <div className="browse__kinds" role="tablist">
          {Object.entries(KINDS).map(([k, v]) => (
            <NavLink key={k} to={`/browse/${k}`} className="seg" role="tab">{v.title}</NavLink>
          ))}
        </div>
        <h1>{info.title}</h1>
        <p>{info.text}</p>
      </header>

      <div className="browse__genres container" aria-label="Janrlar">
        <button className={`chip ${!filters.genre ? 'is-active' : ''}`} onClick={() => set('genre', '')}>Barcha janrlar</button>
        {genres.map((g) => (
          <button key={g} className={`chip ${String(g) === filters.genre ? 'is-active' : ''}`} onClick={() => set('genre', String(g) === filters.genre ? '' : String(g))}>
            {GENRES[g]}
          </button>
        ))}
      </div>

      <div className="browse__bar container">
        <div className="browse__sorts">
          {SORTS.map(([v, l, icon]) => (
            <button key={v} className={`sortbtn ${filters.sort === v ? 'is-active' : ''}`} onClick={() => set('sort', v === 'popular' ? '' : v)}>
              <Icon name={icon} size={15} /> {l}
            </button>
          ))}
        </div>
        <div className="browse__filters">
          {DB_CATALOG ? (
            <>
              {kind === 'tv' && <FilterSelect label="Turi" icon="film" value={filters.type} onChange={(v) => set('type', v)} options={DB_TYPES.filter(([t]) => t !== 'film')} />}
              <FilterSelect label="Ovoz" icon="globe" value={filters.audio} onChange={(v) => set('audio', v)} options={DB_AUDIO} />
              <FilterSelect label="Holati" icon="clock" value={filters.status} onChange={(v) => set('status', v)} options={DB_STATUS} />
            </>
          ) : (
            <FilterSelect label="Mamlakat" icon="globe" value={filters.country} onChange={(v) => set('country', v)} options={COUNTRIES} />
          )}
          <FilterSelect label="Yil" icon="calendar" value={filters.year} onChange={(v) => set('year', v)} options={YEARS.map((y) => [y, y.endsWith('s') ? `${y.slice(0, 4)}-yillar` : y])} />
          {active && (
            <button className="link-btn" onClick={() => setSp(filters.sort !== 'popular' ? { sort: filters.sort } : {}, { replace: true })}>
              <Icon name="close" size={14} /> Tozalash
            </button>
          )}
        </div>
      </div>

      <div className="container">
        {error && !items.length ? (
          <ErrorState error={error} onRetry={() => setRetry((r) => r + 1)} />
        ) : !loading && !items.length ? (
          <EmptyState mood="search" title="Hech narsa topilmadi" text="Filtrlarni o‘zgartirib ko‘ring — Kiko boshqa variantlarni qidirib turibdi." action="Filtrlarni tozalash" onAction={() => setSp({}, { replace: true })} />
        ) : (
          <>
            <div className="grid">
              {items.map((m) => <MediaCard key={m.type + m.id} media={m} />)}
              {loading && Array.from({ length: 12 }, (_, i) => <CardSkeleton key={`s${i}`} />)}
            </div>
            {!loading && page < total && (
              <div className="grid__more">
                <button className="btn btn--glass" onClick={() => setPage((p) => p + 1)}>Ko‘proq ko‘rsatish</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
