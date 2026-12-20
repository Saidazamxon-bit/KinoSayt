import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SmartImage from './SmartImage';
import Icon from './Icon';
import { Skeleton } from './Skeleton';
import { backdropSet } from '../services/images';
import { DB_CATALOG, genreName } from '../data/genres';
import { mediaPath, watchPath } from './MediaCard';

const INTERVAL = 8000;
const pad = (n) => String(n).padStart(2, '0');

/** Editorial hero: eyebrow counter, uppercase meta, large title, slim slide controls. */
export default function Hero({ items, loading }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const navigate = useNavigate();
  // prefer titles with artwork; titles without it still show (designed fallback image)
  const withArt = (items || []).filter((m) => m.backdrop);
  const slides = (withArt.length ? withArt : items || []).slice(0, 5);
  const go = useCallback((i) => setIndex((i + slides.length) % slides.length), [slides.length]);

  useEffect(() => {
    if (paused || hover || slides.length < 2) return;
    const t = setTimeout(() => go(index + 1), INTERVAL);
    return () => clearTimeout(t);
  }, [index, paused, hover, slides.length, go]);

  const touch = useRef(null);
  const onTouchEnd = (e) => {
    if (touch.current == null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
    touch.current = null;
  };

  if (!loading && !slides.length) return null;
  if (loading) {
    return (
      <section className="hero hero--loading">
        <div className="hero__content container">
          <Skeleton w={220} h={10} r={2} />
          <Skeleton w={260} h={10} r={2} style={{ marginTop: 40 }} />
          <Skeleton w="min(620px, 80%)" h={64} r={4} style={{ marginTop: 20 }} />
          <Skeleton w="min(440px, 70%)" h={12} r={2} style={{ marginTop: 26 }} />
          <Skeleton w="min(400px, 60%)" h={12} r={2} style={{ marginTop: 10 }} />
          <Skeleton w={220} h={58} r={4} style={{ marginTop: 34 }} />
        </div>
      </section>
    );
  }

  const m = slides[index];
  const kind = m.kindLabel ? `Anime / ${m.kindLabel}` : m.type === 'tv' ? (m.anime ? 'Anime / Serial' : 'Serial') : m.anime ? 'Anime / Film' : 'Film';

  return (
    <section
      className="hero"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={onTouchEnd}
      aria-roledescription="carousel"
      aria-label="Kinora tavsiyalari"
    >
      <div className="hero__bg">
        {slides.map((s, i) => (
          <div key={`${s.type}${s.id}`} className={`hero__slide ${i === index ? 'is-active' : ''}`} aria-hidden={i !== index}>
            <SmartImage path={s.backdrop} size="w1280" srcSet={backdropSet(s.backdrop)} sizes="100vw" kind="backdrop" eager={i === 0} alt="" />
          </div>
        ))}
        <div className="hero__shade" />
      </div>

      <div className="hero__content container" key={`${m.type}${m.id}`}>
        <div className="hero__eyebrow">
          <span className="hero__rule" />
          <span>Kinora tavsiya etadi</span>
          <span className="hero__count">{pad(index + 1)} / {pad(slides.length)}</span>
        </div>
        <div className="hero__meta">
          <span className="hero__kind">{kind}</span>
          {m.year && <span>{m.year}</span>}
          {m.rating > 0 && <span className="hero__rate"><Icon name="star" size={13} /> {m.rating.toFixed(1)}</span>}
          {m.genreIds[0] && <span>{genreName(m.genreIds[0])}</span>}
        </div>
        <h1 className="hero__title">{m.title}</h1>
        <p className="hero__overview">{m.overview}</p>
        <div className="hero__actions">
          <button className="cta" onClick={() => navigate(watchPath(m))}>
            <span className="cta__icon"><Icon name="play" size={16} /></span>
            <span className="cta__text">
              <strong>Tomosha qilish</strong>
              <small>{m.type === 'tv' ? 'Birinchi qismdan boshlash' : 'Filmni ochish'}</small>
            </span>
            <Icon name="arrowRight" size={18} />
          </button>
          <Link to={mediaPath(m)} className="textlink">Batafsil <Icon name="arrowUpRight" size={15} /></Link>
        </div>
      </div>

      <div className="hero__bar container">
        <span className="hero__tagline">Har kecha — yangi premyera.</span>
        <div className="hero__controls">
          <button className="hero__arrow" onClick={() => go(index - 1)} aria-label="Oldingi"><Icon name="chevronLeft" size={18} /></button>
          <div className="hero__dashes" role="tablist">
            {slides.map((s, i) => (
              <button key={s.type + s.id} role="tab" aria-selected={i === index} aria-label={s.title} className={`hero__dash ${i === index ? 'is-active' : ''}`} onClick={() => go(i)}>
                <span style={{ animationDuration: `${INTERVAL}ms`, animationPlayState: paused || hover ? 'paused' : 'running' }} />
              </button>
            ))}
          </div>
          <button className="hero__arrow" onClick={() => go(index + 1)} aria-label="Keyingi"><Icon name="chevronRight" size={18} /></button>
          <button className="hero__arrow" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Davom ettirish' : 'To‘xtatish'}>
            <Icon name={paused ? 'play' : 'pauseLine'} size={16} />
          </button>
          <Link to={DB_CATALOG ? '/browse/anime' : '/browse/movie'} className="textlink textlink--sm hide-sm">Katalogni ochish <Icon name="arrowUpRight" size={14} /></Link>
        </div>
      </div>
    </section>
  );
}
