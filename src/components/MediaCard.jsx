import { Link, useNavigate } from 'react-router-dom';
import SmartImage from './SmartImage';
import Rating from './Rating';
import Icon from './Icon';
import { posterSet } from '../services/images';
import { genreName } from '../data/genres';
import { useLibrary } from '../store/LibraryContext';
import { useToast } from '../store/ToastContext';

export function mediaPath(m) {
  return `/${m.type}/${m.id}`;
}
export function watchPath(m, season, episode) {
  return m.type === 'tv' ? `/watch/tv/${m.id}/${season || 1}/${episode || 1}` : `/watch/movie/${m.id}`;
}

export function useListToggle() {
  const lib = useLibrary();
  const toast = useToast();
  return (list, m) => {
    const added = lib.toggle(list, m);
    const names = { favorites: 'Sevimlilar', watchlist: 'Ko‘raman ro‘yxati' };
    toast({
      title: added ? `${names[list]}ga qo‘shildi` : `${names[list]}dan olib tashlandi`,
      text: m.title,
      mood: added ? (list === 'favorites' ? 'love' : 'happy') : 'wink',
    });
  };
}

export default function MediaCard({ media, rank, size = 'md' }) {
  const lib = useLibrary();
  const toggle = useListToggle();
  const navigate = useNavigate();
  const inList = lib.has('watchlist', media);
  const fav = lib.has('favorites', media);
  const genres = media.genreIds.slice(0, 2).map(genreName).filter(Boolean);

  const stop = (fn) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  return (
    <article className={`mcard mcard--${size} ${rank ? 'mcard--ranked' : ''}`}>
      {rank && <span className="mcard__rank" aria-hidden="true">{rank}</span>}
      <Link to={mediaPath(media)} className="mcard__link" aria-label={`${media.title}${media.year ? `, ${media.year}` : ''}`}>
        <div className="mcard__poster">
          <SmartImage path={media.poster} size="w342" srcSet={posterSet(media.poster)} sizes="(max-width: 600px) 40vw, 200px" alt="" title={media.title} />
          <div className="mcard__badges">
            {media.type === 'tv' && <span className="badge badge--glass">{media.anime ? 'Anime' : 'Serial'}</span>}
          </div>
          <div className="mcard__overlay">
            <button className="mcard__play" onClick={stop(() => navigate(watchPath(media)))} aria-label={`${media.title} — ko‘rish`}>
              <Icon name="play" size={18} />
            </button>
            <div className="mcard__actions">
              <button className={`icon-btn icon-btn--sm ${inList ? 'is-on' : ''}`} onClick={stop(() => toggle('watchlist', media))} aria-label="Ko‘raman ro‘yxati" title={inList ? 'Ro‘yxatda' : 'Ko‘raman'}>
                <Icon name={inList ? 'check' : 'plus'} size={16} />
              </button>
              <button className={`icon-btn icon-btn--sm ${fav ? 'is-fav' : ''}`} onClick={stop(() => toggle('favorites', media))} aria-label="Sevimlilar" title="Sevimli">
                <Icon name={fav ? 'heartFill' : 'heart'} size={16} />
              </button>
            </div>
            <div className="mcard__meta">
              {genres.length > 0 && <span>{genres.join(' · ')}</span>}
            </div>
          </div>
        </div>
        <div className="mcard__info">
          <h3 className="mcard__title">{media.title}</h3>
          <div className="mcard__sub">
            <Rating value={media.rating} />
            {media.year && <span>{media.year}</span>}
          </div>
        </div>
      </Link>
    </article>
  );
}

export function ContinueCard({ entry, onRemove }) {
  const m = entry.media;
  const pct = Math.min(100, Math.round((entry.position / Math.max(entry.duration, 1)) * 100));
  const left = Math.max(0, Math.round((entry.duration - entry.position) / 60));
  return (
    <article className="ccard">
      <Link to={watchPath(m, entry.season, entry.episode)} className="ccard__link" aria-label={`${m.title} — davom ettirish`}>
        <div className="ccard__img">
          <SmartImage path={m.backdrop || m.poster} size="w780" alt="" title={m.title} kind="backdrop" />
          <span className="ccard__play"><Icon name="play" size={18} /></span>
          <div className="ccard__bar"><span style={{ width: `${pct}%` }} /></div>
        </div>
        <div className="ccard__info">
          <h3>{m.title}</h3>
          <p>
            {m.type === 'tv' && entry.season ? `${entry.season}-mavsum, ${entry.episode}-qism · ` : ''}
            {left} daqiqa qoldi
          </p>
        </div>
      </Link>
      {onRemove && (
        <button className="ccard__remove icon-btn icon-btn--sm" onClick={() => onRemove(m)} aria-label="Ro‘yxatdan olib tashlash">
          <Icon name="close" size={14} />
        </button>
      )}
    </article>
  );
}
