import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import SmartImage from '../components/SmartImage';
import Icon from '../components/Icon';
import Rating from '../components/Rating';
import Row from '../components/Row';
import TrailerModal from '../components/TrailerModal';
import { Skeleton } from '../components/Skeleton';
import { ErrorState } from '../components/States';
import { watchPath, useListToggle } from '../components/MediaCard';
import useAsync from '../hooks/useAsync';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { getDetails, getSeason } from '../services/catalog';
import { backdropSet, img, posterSet } from '../services/images';
import { countryName, DB_CATALOG } from '../data/genres';
import { useLibrary } from '../store/LibraryContext';
import { useToast } from '../store/ToastContext';

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export const fmtDate = (d) => {
  if (!d) return '—';
  const [y, m, day] = d.split('-').map(Number);
  return `${day}-${MONTHS[m - 1]}, ${y}`;
};
export const fmtRuntime = (min) => (min ? (min >= 60 ? `${Math.floor(min / 60)} soat ${min % 60 ? `${min % 60} daq` : ''}` : `${min} daq`) : '—');

function Episodes({ show }) {
  const lib = useLibrary();
  const progress = lib.getProgress(show);
  const [season, setSeason] = useState(progress?.season || show.currentSeason || show.seasons[0]?.number || 1);
  const { data, loading, error, reload } = useAsync(() => getSeason(show.id, season), [show.id, season]);
  const navigate = useNavigate();

  return (
    <section className="details__section container" id="episodes">
      <div className="section-head">
        <h2>{DB_CATALOG ? 'Fasllar va qismlar' : 'Mavsumlar va qismlar'}</h2>
        <label className="select">
          <span className="sr-only">Mavsum</span>
          <select value={season} onChange={(e) => setSeason(Number(e.target.value))}>
            {show.seasons.map((s) => (
              <option key={s.number} value={s.number}>
                {DB_CATALOG && show.seasons.length > 1 ? `${s.number}-fasl · ${s.name}` : `${s.number}-mavsum`} · {s.episodeCount} qism
              </option>
            ))}
          </select>
          <Icon name="chevronDown" size={16} />
        </label>
      </div>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <ol className="episodes">
          {loading
            ? Array.from({ length: 4 }, (_, i) => (
                <li key={i} className="episode">
                  <Skeleton className="episode__img" />
                  <div style={{ flex: 1 }}><Skeleton w="50%" h={14} r={4} /><Skeleton w="90%" h={10} r={4} style={{ marginTop: 10 }} /></div>
                </li>
              ))
            : data.map((ep) => {
                const current = progress && progress.season === season && progress.episode === ep.number;
                return (
                  <li key={ep.number} className={`episode ${current ? 'is-current' : ''}`}>
                    <button className="episode__btn" onClick={() => navigate(watchPath(show, season, ep.number))}>
                      <div className="episode__img">
                        <SmartImage path={ep.still || show.backdrop} size="w300" kind="backdrop" alt="" title={ep.code} />
                        <span className="episode__play"><Icon name="play" size={16} /></span>
                        {current && <span className="episode__bar"><span style={{ width: `${(progress.position / Math.max(progress.duration, 1)) * 100}%` }} /></span>}
                      </div>
                      <div className="episode__body">
                        <div className="episode__top">
                          <span className="episode__code">{ep.code}</span>
                          {ep.runtime && <span>{ep.runtime} daq</span>}
                          {current && <span className="badge badge--accent">Davom ettirish</span>}
                        </div>
                        <h3>{ep.name}</h3>
                        {ep.overview && <p>{ep.overview}</p>}
                      </div>
                    </button>
                  </li>
                );
              })}
        </ol>
      )}
    </section>
  );
}

export default function Details({ type }) {
  const { id } = useParams();
  const { data: m, loading, error, reload } = useAsync(() => getDetails(type, id), [type, id]);
  const [trailer, setTrailer] = useState(false);
  const lib = useLibrary();
  const toggle = useListToggle();
  const toast = useToast();
  const navigate = useNavigate();
  useDocumentTitle(m?.title);

  if (error) return <div className="page page--padded container"><ErrorState error={error} onRetry={error.status === 404 ? undefined : reload} /></div>;

  if (loading || !m)
    return (
      <div className="page details">
        <div className="details__backdrop skeleton" />
        <div className="details__hero container">
          <Skeleton className="details__poster" />
          <div className="details__info">
            <Skeleton w={90} h={12} r={4} />
            <Skeleton w="70%" h={48} r={8} style={{ marginTop: 16 }} />
            <Skeleton w="50%" h={14} r={4} style={{ marginTop: 18 }} />
            <Skeleton w="100%" h={12} r={4} style={{ marginTop: 26 }} />
            <Skeleton w="90%" h={12} r={4} style={{ marginTop: 10 }} />
          </div>
        </div>
      </div>
    );

  const progress = lib.getProgress(m);
  const inList = lib.has('watchlist', m);
  const fav = lib.has('favorites', m);
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: m.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast({ title: 'Havola nusxalandi', text: m.title, mood: 'wink' });
      }
    } catch { /* user cancelled */ }
  };

  const facts = DB_CATALOG ? [
    ['Original nomi', m.originalTitle || m.title],
    ['Turi', m.kindLabel || (type === 'tv' ? 'Serial' : 'Film')],
    ['Yil', m.year || '—'],
    ['Holati', m.statusLabel || '—'],
    ['Ovoz', m.audioLabel || '—'],
    [type === 'tv' ? 'Qism davomiyligi' : 'Davomiyligi', fmtRuntime(m.runtime)],
    ['Janr', m.genres.map((g) => g.name).join(', ') || '—'],
    ['Studiya', m.director || '—'],
    ...(type === 'tv' ? [['Fasllar', `${m.seasons.length} fasl · ${m.seasons.reduce((a, s) => a + s.episodeCount, 0)} qism`]] : []),
  ] : [
    ['Original nomi', m.originalTitle || m.title],
    [type === 'tv' ? 'Premyera' : 'Chiqarilgan sana', fmtDate(m.date)],
    [type === 'tv' ? 'Qism davomiyligi' : 'Davomiyligi', fmtRuntime(m.runtime)],
    ['Janr', m.genres.map((g) => g.name).join(', ') || '—'],
    ['Mamlakat', m.countries.map(countryName).join(', ') || '—'],
    [type === 'tv' ? 'Yaratuvchi' : 'Rejissyor', m.director || '—'],
    ...(type === 'tv' ? [['Mavsumlar', `${m.seasons.length} mavsum · ${m.seasons.reduce((a, s) => a + s.episodeCount, 0)} qism`]] : []),
  ];

  return (
    <div className="page details">
      <div className="details__backdrop">
        <SmartImage path={m.backdrop} size="w1280" srcSet={backdropSet(m.backdrop)} sizes="100vw" kind="backdrop" eager alt="" />
        <div className="details__shade" />
      </div>

      <div className="details__hero container">
        <div className="details__poster">
          <SmartImage path={m.poster} size="w500" srcSet={posterSet(m.poster)} sizes="(max-width: 860px) 40vw, 300px" eager alt={m.title} title={m.title} />
        </div>
        <div className="details__info">
          <div className="details__eyebrow">
            <span className="badge badge--accent">{m.kindLabel || (type === 'tv' ? (m.anime ? 'Anime serial' : 'Serial') : m.anime ? 'Anime film' : 'Film')}</span>
            {m.premium && <span className="badge badge--accent"><Icon name="crown" size={13} /> Premium</span>}
            {m.statusLabel && <span className="badge">{m.statusLabel}</span>}
            {!m.statusLabel && m.status && <span className="badge">{{ Released: 'Chiqarilgan', Ended: 'Yakunlangan', 'Returning Series': 'Davom etmoqda', 'In Production': 'Ishlab chiqarilmoqda' }[m.status] || m.status}</span>}
          </div>
          <h1 className="details__title">{m.title}</h1>
          {m.originalTitle && m.originalTitle !== m.title && <p className="details__original">{m.originalTitle}</p>}
          <div className="details__meta">
            <span className="details__score">
              <Rating value={m.rating} size="lg" />
              {m.votes > 0 && <small>{m.votes.toLocaleString('uz-UZ')} ovoz</small>}
              {DB_CATALOG && m.views > 0 && <small>{m.views.toLocaleString('uz-UZ')} ko‘rish</small>}
            </span>
            {m.year && <span><Icon name="calendar" size={15} /> {m.year}</span>}
            {m.runtime && <span><Icon name="clock" size={15} /> {fmtRuntime(m.runtime)}</span>}
            {m.countries[0] && <span><Icon name="globe" size={15} /> {countryName(m.countries[0])}</span>}
          </div>
          <div className="chips">
            {m.genres.map((g) => (
              <Link key={g.id} to={`/browse/${m.anime ? 'anime' : type}?genre=${g.id}`} className="chip">{g.name}</Link>
            ))}
          </div>
          {m.tagline && <p className="details__tagline">“{m.tagline}”</p>}
          <p className="details__overview">{m.overview || 'Tavsif hozircha mavjud emas.'}</p>

          <div className="details__actions">
            <button className="btn btn--primary btn--lg" onClick={() => navigate(watchPath(m, progress?.season, progress?.episode))}>
              <Icon name="play" size={18} />
              {progress ? (type === 'tv' ? `Davom ettirish · ${progress.season}×${progress.episode}` : 'Davom ettirish') : 'Ko‘rish'}
            </button>
            {m.trailerKey && (
              <button className="btn btn--glass btn--lg" onClick={() => setTrailer(true)}>
                <Icon name="film" size={18} /> Treyler
              </button>
            )}
            <button className={`icon-btn icon-btn--lg ${inList ? 'is-on' : ''}`} onClick={() => toggle('watchlist', m)} aria-label="Ko‘raman ro‘yxati" title="Ko‘raman ro‘yxati">
              <Icon name={inList ? 'check' : 'plus'} />
            </button>
            <button className={`icon-btn icon-btn--lg ${fav ? 'is-fav' : ''}`} onClick={() => toggle('favorites', m)} aria-label="Sevimlilar" title="Sevimlilar">
              <Icon name={fav ? 'heartFill' : 'heart'} />
            </button>
            <button className="icon-btn icon-btn--lg" onClick={share} aria-label="Ulashish" title="Ulashish">
              <Icon name="share" />
            </button>
          </div>
        </div>
      </div>

      {type === 'tv' && m.seasons.length > 0 && <Episodes show={m} />}

      <section className="details__section container details__split">
        <div>
          <h2 className="section-title">Tafsilotlar</h2>
          <dl className="facts">
            {facts.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </div>
        {m.trailerKey && (
          <div>
            <h2 className="section-title">Treyler</h2>
            <button className="trailer-card" onClick={() => setTrailer(true)} aria-label="Treylerni ko‘rish">
              <img src={`https://i.ytimg.com/vi/${m.trailerKey}/hqdefault.jpg`} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = 'none')} />
              <SmartImage path={m.backdrop} size="w780" kind="backdrop" alt="" className="trailer-card__fallback" />
              <span className="trailer-card__play"><Icon name="play" size={26} /></span>
              <span className="trailer-card__label">Rasmiy treyler · YouTube</span>
            </button>
          </div>
        )}
      </section>

      {m.cast.length > 0 && (
        <section className="details__section">
          <h2 className="section-title container">{DB_CATALOG ? 'Qahramonlar' : 'Aktyorlar tarkibi'}</h2>
          <div className="cast">
            {m.cast.map((c) => (
              <Link to={`/search?q=${encodeURIComponent(c.name)}`} key={c.id} className="cast__item">
                <span className="cast__img">
                  {c.profile ? <img src={img(c.profile, 'w185')} alt="" loading="lazy" /> : <span>{c.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}</span>}
                </span>
                <strong>{c.name}</strong>
                {c.character && <small>{c.character}</small>}
              </Link>
            ))}
          </div>
        </section>
      )}

      {m.similar?.length > 0 && <Row title="O‘xshash kontent" items={m.similar} />}
      {trailer && <TrailerModal videoKey={m.trailerKey} title={m.title} onClose={() => setTrailer(false)} />}
    </div>
  );
}
