import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SmartImage from './SmartImage';
import Icon from './Icon';
import Rating from './Rating';
import { Skeleton } from './Skeleton';
import { backdropSet } from '../services/images';
import { genreName } from '../data/genres';
import { mediaPath, watchPath, useListToggle } from './MediaCard';
import { useLibrary } from '../store/LibraryContext';

const INTERVAL = 8000;

/** Cinematic rotating feature with crossfading backdrops and a progress-tab strip. */
export default function Hero({ items, loading }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const timer = useRef(null);
  const navigate = useNavigate();
  const lib = useLibrary();
  const toggle = useListToggle();
  const slides = (items || []).filter((m) => m.backdrop).slice(0, 6);

  const go = useCallback((i) => setIndex((i + slides.length) % slides.length), [slides.length]);

  useEffect(() => {
    if (paused || slides.length < 2) return;
    timer.current = setTimeout(() => go(index + 1), INTERVAL);
    return () => clearTimeout(timer.current);
  }, [index, paused, slides.length, go]);

  // swipe on touch devices
  const touch = useRef(null);
  const onTouchStart = (e) => (touch.current = e.touches[0].clientX);
  const onTouchEnd = (e) => {
    if (touch.current == null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
    touch.current = null;
  };

  if (loading || !slides.length) {
    return (
      <section className="hero hero--loading">
        <div className="hero__content container">
          <Skeleton w={120} h={14} r={4} />
          <Skeleton w="min(560px, 80%)" h={56} r={8} style={{ marginTop: 18 }} />
          <Skeleton w="min(460px, 70%)" h={14} r={4} style={{ marginTop: 22 }} />
          <Skeleton w="min(400px, 60%)" h={14} r={4} style={{ marginTop: 10 }} />
          <div style={{ display: 'flex', gap: 12, marginTop: 28 }}>
            <Skeleton w={150} h={48} r={10} />
            <Skeleton w={150} h={48} r={10} />
          </div>
        </div>
      </section>
    );
  }

  const m = slides[index];
  const inList = lib.has('watchlist', m);

  return (
    <section
      className="hero"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      aria-roledescription="carousel"
      aria-label="Tavsiya etilgan kontent"
    >
      <div className="hero__bg">
        {slides.map((s, i) => (
          <div key={`${s.type}${s.id}`} className={`hero__slide ${i === index ? 'is-active' : ''}`} aria-hidden={i !== index}>
            <SmartImage path={s.backdrop} size="w1280" srcSet={backdropSet(s.backdrop)} sizes="100vw" kind="backdrop" eager={i === 0} alt="" title={s.title} />
          </div>
        ))}
        <div className="hero__shade" />
      </div>

      <div className="hero__content container" key={`${m.type}${m.id}`}>
        <div className="hero__eyebrow">
          <span className="hero__tag">
            <Icon name="fire" size={14} /> {index + 1}-o‘rin · Haftaning trendi
          </span>
          <span className="hero__type">{m.type === 'tv' ? (m.anime ? 'Anime' : 'Serial') : 'Film'}</span>
        </div>
        <h1 className="hero__title">{m.title}</h1>
        <div className="hero__meta">
          <Rating value={m.rating} size="lg" />
          {m.year && <span>{m.year}</span>}
          {m.genreIds.slice(0, 3).map((g) => genreName(g) && <span key={g}>{genreName(g)}</span>)}
        </div>
        <p className="hero__overview">{m.overview}</p>
        <div className="hero__actions">
          <button className="btn btn--primary btn--lg" onClick={() => navigate(watchPath(m))}>
            <Icon name="play" size={18} /> Hozir ko‘rish
          </button>
          <Link to={mediaPath(m)} className="btn btn--glass btn--lg">
            <Icon name="info" size={18} /> Batafsil
          </Link>
          <button className={`icon-btn icon-btn--lg ${inList ? 'is-on' : ''}`} onClick={() => toggle('watchlist', m)} aria-label="Ko‘raman ro‘yxati" title="Ko‘raman ro‘yxati">
            <Icon name={inList ? 'check' : 'plus'} />
          </button>
        </div>
      </div>

      <div className="hero__thumbs container" role="tablist">
        {slides.map((s, i) => (
          <button
            key={`${s.type}${s.id}`}
            role="tab"
            aria-selected={i === index}
            aria-label={s.title}
            className={`hero__thumb ${i === index ? 'is-active' : ''}`}
            onClick={() => go(i)}
          >
            <SmartImage path={s.backdrop} size="w300" kind="backdrop" alt="" />
            <span className="hero__thumb-bar">
              <span style={{ animationDuration: `${INTERVAL}ms`, animationPlayState: paused ? 'paused' : 'running' }} />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
