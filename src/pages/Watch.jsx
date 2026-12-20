import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import VideoPlayer from '../components/VideoPlayer';
import Icon from '../components/Icon';
import Rating from '../components/Rating';
import SmartImage from '../components/SmartImage';
import Row from '../components/Row';
import TrailerModal from '../components/TrailerModal';
import { Loader, ErrorState } from '../components/States';
import { mediaPath, useListToggle } from '../components/MediaCard';
import useAsync from '../hooks/useAsync';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { getDetails, getSeason, getVideoSources } from '../services/catalog';
import { img } from '../services/images';
import { useLibrary } from '../store/LibraryContext';
import { fmtRuntime } from './Details';
import { DB_CATALOG } from '../data/genres';
import { useAuth } from '../store/AuthContext';

function EpisodeList({ show, season, episode, episodes, onSeason, compact }) {
  return (
    <div className={`eplist ${compact ? 'eplist--compact' : ''}`}>
      <label className="select select--block">
        <span className="sr-only">Mavsum</span>
        <select value={season} onChange={(e) => onSeason(Number(e.target.value))}>
          {show.seasons.map((s) => (
            <option key={s.number} value={s.number}>{s.number}-{DB_CATALOG ? 'fasl' : 'mavsum'}{DB_CATALOG && show.seasons.length > 1 ? ` · ${s.name}` : ''}</option>
          ))}
        </select>
        <Icon name="chevronDown" size={16} />
      </label>
      <ol>
        {(episodes || []).map((ep) => {
          const active = ep.number === episode;
          return (
            <li key={ep.number}>
              <Link to={`/watch/tv/${show.id}/${season}/${ep.number}`} className={`eplist__item ${active ? 'is-active' : ''}`} replace>
                <span className="eplist__img">
                  <SmartImage path={ep.still || show.backdrop} size="w300" kind="backdrop" alt="" title={ep.code} />
                  {active && <span className="eplist__now"><span /><span /><span /></span>}
                </span>
                <span className="eplist__text">
                  <small>{ep.code}{ep.runtime ? ` · ${ep.runtime} daq` : ''}</small>
                  <strong>{ep.name}</strong>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function Watch({ type }) {
  const params = useParams();
  const id = Number(params.id);
  const season = Number(params.season || 0);
  const episode = Number(params.episode || 0); // may be fractional in the database (12.5 = recap)
  const { user } = useAuth();
  const navigate = useNavigate();
  const lib = useLibrary();
  const toggle = useListToggle();
  const [listSeason, setListSeason] = useState(null);
  const [trailer, setTrailer] = useState(false);

  const details = useAsync(() => getDetails(type, id), [type, id]);
  const shownSeason = listSeason ?? season;
  const eps = useAsync(() => (type === 'tv' ? getSeason(id, shownSeason) : Promise.resolve([])), [type, id, shownSeason]);
  const currentEps = useAsync(() => (type === 'tv' ? getSeason(id, season) : Promise.resolve([])), [type, id, season]);
  const video = useAsync(() => getVideoSources(type, id, season, episode).catch(() => ({ configured: false, sources: [], subtitles: [] })), [type, id, season, episode, user?.id]);

  const m = details.data;
  const ep = currentEps.data?.find((e) => e.number === episode);
  useDocumentTitle(m ? (type === 'tv' ? `${m.title} · ${season}×${episode}` : m.title) : 'Ko‘rish');

  const unit = DB_CATALOG ? 'fasl' : 'mavsum';
  const next = useMemo(() => {
    if (!m || type !== 'tv' || !currentEps.data) return null;
    const list = currentEps.data;
    const i = list.findIndex((e) => e.number === episode);
    if (i >= 0 && i < list.length - 1) return { season, episode: list[i + 1].number, label: `${season}-${unit}, ${list[i + 1].number}-qism` };
    const ns = m.seasons.find((s) => s.number > season && s.episodeCount > 0);
    return ns ? { season: ns.number, episode: 1, label: `${ns.number}-${unit}, 1-qism` } : null;
  }, [m, type, currentEps.data, season, episode, unit]);

  // /watch/tv/:id/0/:episode = "this title's own season" (franchise seasons are separate titles)
  useEffect(() => {
    if (type === 'tv' && season === 0 && m) navigate(`/watch/tv/${id}/${m.currentSeason || m.seasons[0]?.number || 1}/${episode || 1}`, { replace: true });
  }, [type, season, m, id, episode, navigate]);

  // the requested episode does not exist (e.g. a season that starts at 0): open its first episode
  useEffect(() => {
    if (season === 0) return;
    const list = currentEps.data;
    if (type === 'tv' && list?.length && !list.some((e) => e.number === episode)) {
      navigate(`/watch/tv/${id}/${season}/${list[0].number}`, { replace: true });
    }
  }, [type, currentEps.data, episode, id, season, navigate]);

  const goNext = useCallback(() => {
    if (next) navigate(`/watch/tv/${id}/${next.season}/${next.episode}`, { replace: true });
  }, [next, id, navigate]);

  const saved = m ? lib.getProgress(m) : null;
  const startAt = saved && saved.season === season && saved.episode === episode && saved.position / Math.max(saved.duration, 1) < 0.95 ? saved.position : 0;

  const onProgress = useCallback(
    (position, duration) => m && duration && lib.saveProgress({ media: m, season, episode, position, duration }),
    [m, season, episode, lib.saveProgress], // eslint-disable-line react-hooks/exhaustive-deps
  );

  if (details.error) return <div className="page page--padded container"><ErrorState error={details.error} onRetry={details.reload} /></div>;
  if (details.loading || !m) return <div className="watch"><Loader full label="Pleyer tayyorlanmoqda…" /></div>;

  const v = video.data || { sources: [], subtitles: [] };
  const subtitle = type === 'tv' ? `${season}-${unit} · ${episode}-qism${ep?.name && !/^\d+-qism$/.test(ep.name) ? ` · ${ep.name}` : ''}` : [m.year, fmtRuntime(m.runtime)].filter(Boolean).join(' · ');
  const inList = lib.has('watchlist', m);
  const fav = lib.has('favorites', m);

  return (
    <div className="page watch">
      <div className="watch__stage">
        {video.loading ? (
          <div className="player player--loading"><Loader label="Manba tekshirilmoqda…" /></div>
        ) : v.locked === 'premium' ? (
          <div className="player player--locked">
            <div className="player__locked">
              <Icon name="crown" size={34} />
              <h2>Bu {type === 'tv' ? 'qism' : 'film'} Premium obunachilar uchun</h2>
              <p>{user ? 'Premium obunani faollashtiring va reklamasiz, yuqori sifatda tomosha qiling.' : 'Hisobingizga kiring yoki Premium obunani faollashtiring.'}</p>
              <div className="player__empty-actions">
                <Link to="/premium" className="btn btn--primary"><Icon name="crown" size={16} /> Premium</Link>
                {!user && <Link to="/login" state={{ from: window.location.pathname }} className="btn btn--glass">Kirish</Link>}
              </div>
            </div>
          </div>
        ) : v.sources[0]?.embed ? (
          <div className="player player--embed">
            <iframe src={v.sources[0].src} title={m.title} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="no-referrer" />
          </div>
        ) : (
          <VideoPlayer
            key={`${season}-${episode}`}
            sources={v.sources.filter((s) => !s.embed)}
            subtitles={v.subtitles}
            poster={img(m.backdrop, 'w1280')}
            title={m.title}
            subtitle={subtitle}
            startAt={startAt}
            onProgress={onProgress}
            onBack={() => (window.history.length > 1 ? navigate(-1) : navigate(mediaPath(m)))}
            onNext={next ? goNext : undefined}
            nextLabel={next?.label}
            sidePanel={type === 'tv' ? <EpisodeList show={m} season={shownSeason} episode={shownSeason === season ? episode : 0} episodes={eps.data} onSeason={setListSeason} compact /> : null}
            emptyState={
              <>
                <h2>Video manbasi hali ulanmagan</h2>
                <p>Bu {type === 'tv' ? 'qism' : 'film'} uchun litsenziyalangan oqim sozlanmagan. Administrator uni <code>video_sources</code> jadvali yoki <code>VIDEO_SOURCE_TEMPLATE</code> orqali ulaydi.</p>
                <div className="player__empty-actions">
                  {m.trailerKey && <button className="btn btn--primary" onClick={() => setTrailer(true)}><Icon name="play" size={16} /> Treylerni ko‘rish</button>}
                  {next && <button className="btn btn--glass" onClick={goNext}>Keyingi qism <Icon name="arrowRight" size={16} /></button>}
                </div>
              </>
            }
          />
        )}
      </div>

      <div className="watch__body container">
        <div className="watch__info">
          <Link to={mediaPath(m)} className="watch__back"><Icon name="chevronLeft" size={16} /> {type === 'tv' ? 'Serial sahifasi' : 'Film sahifasi'}</Link>
          <h1>{m.title}</h1>
          <div className="watch__meta">
            <Rating value={m.rating} />
            <span>{subtitle}</span>
            {m.genres.slice(0, 3).map((g) => <span key={g.id} className="chip chip--sm">{g.name}</span>)}
          </div>
          <p>{ep?.overview || m.overview}</p>
          <div className="watch__actions">
            <button className={`btn btn--glass btn--sm ${inList ? 'is-on' : ''}`} onClick={() => toggle('watchlist', m)}>
              <Icon name={inList ? 'check' : 'plus'} size={16} /> {inList ? 'Ro‘yxatda' : 'Ko‘raman'}
            </button>
            <button className={`btn btn--glass btn--sm ${fav ? 'is-fav' : ''}`} onClick={() => toggle('favorites', m)}>
              <Icon name={fav ? 'heartFill' : 'heart'} size={16} /> Sevimli
            </button>
            {m.trailerKey && <button className="btn btn--glass btn--sm" onClick={() => setTrailer(true)}><Icon name="film" size={16} /> Treyler</button>}
          </div>
          <div className="watch__keys">
            <span><kbd>Space</kbd> pauza</span><span><kbd>←</kbd><kbd>→</kbd> 10 s</span><span><kbd>F</kbd> to‘liq ekran</span><span><kbd>M</kbd> ovoz</span><span><kbd>C</kbd> subtitr</span>
          </div>
        </div>
        {type === 'tv' && (
          <aside className="watch__episodes">
            <h2 className="section-title">Qismlar</h2>
            <EpisodeList show={m} season={shownSeason} episode={shownSeason === season ? episode : 0} episodes={eps.data} onSeason={setListSeason} />
          </aside>
        )}
      </div>
      {m.similar?.length > 0 && <Row title="Bundan keyin ko‘ring" items={m.similar} />}
      {trailer && <TrailerModal videoKey={m.trailerKey} title={m.title} onClose={() => setTrailer(false)} />}
    </div>
  );
}
