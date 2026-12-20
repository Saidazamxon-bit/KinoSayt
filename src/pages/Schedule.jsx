import { useState } from 'react';
import { Link } from 'react-router-dom';
import SmartImage from '../components/SmartImage';
import Icon from '../components/Icon';
import Rating from '../components/Rating';
import { Skeleton } from '../components/Skeleton';
import { EmptyState, ErrorState } from '../components/States';
import useAsync from '../hooks/useAsync';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { getSchedule } from '../services/catalog';
import { DB_CATALOG, genreName } from '../data/genres';
import { mediaPath } from '../components/MediaCard';

const WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const SHORT = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];

export default function Schedule() {
  useDocumentTitle('Chiqish jadvali');
  const { data, loading, error, reload } = useAsync(getSchedule, []);
  const [active, setActive] = useState(0);
  const day = data?.[active];

  return (
    <div className="page page--padded schedule container">
      <header className="pagehero">
        <span className="kicker">Chiqish jadvali</span>
        <h1>Yangi qismlar qachon chiqadi?</h1>
        <p>{DB_CATALOG ? 'Keyingi 7 kun ichida saytga qo‘shiladigan qismlar.' : 'Keyingi 7 kun ichida efirga chiqadigan serial va anime qismlari.'}</p>
      </header>

      <div className="days" role="tablist">
        {(data || Array.from({ length: 7 }, () => null)).map((d, i) => (
          <button key={i} role="tab" aria-selected={i === active} className={`day ${i === active ? 'is-active' : ''}`} onClick={() => setActive(i)} disabled={!d}>
            <small>{d ? (i === 0 ? 'Bugun' : i === 1 ? 'Ertaga' : SHORT[d.weekday]) : '—'}</small>
            <strong>{d ? Number(d.date.slice(8)) : ''}</strong>
            {d?.items.length > 0 && <span className="day__count">{d.items.length}</span>}
          </button>
        ))}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <div className="slist">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} h={112} r={6} />)}</div>
      ) : !day.items.length ? (
        <EmptyState mood="sleepy" title={`${WEEKDAYS[day.weekday]} kuni yangi qism yo‘q`} text="Boshqa kunni tanlang yoki katalogdan tomosha uchun biror narsa toping." action="Katalogni ochish" actionTo="/browse/tv" />
      ) : (
        <>
          <h2 className="schedule__day">{WEEKDAYS[day.weekday]} <span>{day.items.length} ta qism</span></h2>
          <ol className="slist">
            {day.items.map((it, i) => (
              <li key={`${it.media.id}-${it.episode}`}>
                <Link to={it.released ? `/watch/${it.media.type}/${it.media.id}${it.media.type === 'tv' ? `/${it.season}/${it.episode}` : ''}` : mediaPath(it.media)} className="sitem">
                  <span className="sitem__num">{String(i + 1).padStart(2, '0')}</span>
                  <span className="sitem__img"><SmartImage path={it.media.backdrop || it.media.poster} size="w300" kind="backdrop" alt="" title={it.media.title} /></span>
                  <span className="sitem__body">
                    <small>{it.media.kindLabel || (it.media.anime ? 'Anime' : 'Serial')} · {it.season}-fasl{it.time ? ` · ${it.time}` : ''}{it.released ? ' · chiqdi' : ''}</small>
                    <strong>{it.media.title}</strong>
                    <span className="sitem__meta">
                      {it.episode}-qism{it.name && !/^Episode \d+$/.test(it.name) ? ` · ${it.name}` : ''}
                      {it.media.genreIds[0] ? ` · ${genreName(it.media.genreIds[0])}` : ''}
                    </span>
                  </span>
                  <Rating value={it.media.rating} />
                  <Icon name="arrowUpRight" size={18} className="sitem__arrow" />
                </Link>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
