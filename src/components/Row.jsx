import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import MediaCard from './MediaCard';
import { CardSkeleton } from './Skeleton';

/** Horizontal, snap-scrolling shelf with arrow controls on desktop. */
export default function Row({ title, icon, items, loading, error, link, ranked, landscape, renderItem, subtitle, onRetry }) {
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = () => {
    const el = track.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  };
  useEffect(update, [items, loading]);

  const scroll = (dir) => {
    const el = track.current;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  if (!loading && !error && items && items.length === 0) return null;

  return (
    <section className={`row ${landscape ? 'row--wide' : ''}`}>
      <header className="row__head container">
        <div>
          <h2 className="row__title">
            {icon && <Icon name={icon} size={20} className="row__icon" />}
            {title}
          </h2>
          {subtitle && <p className="row__subtitle">{subtitle}</p>}
        </div>
        <div className="row__tools">
          {link && (
            <Link to={link} className="row__more">
              Hammasi <Icon name="chevronRight" size={16} />
            </Link>
          )}
          <div className="row__arrows">
            <button className="icon-btn" onClick={() => scroll(-1)} disabled={edges.start} aria-label="Oldingi">
              <Icon name="chevronLeft" size={18} />
            </button>
            <button className="icon-btn" onClick={() => scroll(1)} disabled={edges.end} aria-label="Keyingi">
              <Icon name="chevronRight" size={18} />
            </button>
          </div>
        </div>
      </header>
      {error ? (
        <div className="container">
          <div className="row__error">
            Bo‘limni yuklab bo‘lmadi.{' '}
            {onRetry && <button className="link-btn" onClick={onRetry}>Qayta urinish</button>}
          </div>
        </div>
      ) : (
        <div className="row__track" ref={track} onScroll={update}>
          {loading
            ? Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} landscape={landscape} />)
            : items.map((m, i) => (renderItem ? renderItem(m, i) : <MediaCard key={`${m.type}-${m.id}`} media={m} rank={ranked ? i + 1 : undefined} />))}
        </div>
      )}
    </section>
  );
}
