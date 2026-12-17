import { Link } from 'react-router-dom';
import Hero from '../components/Hero';
import Row from '../components/Row';
import Icon from '../components/Icon';
import Mascot from '../components/Mascot';
import { ContinueCard } from '../components/MediaCard';
import useAsync from '../hooks/useAsync';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { getRecommendations, getSection } from '../services/catalog';
import { useLibrary } from '../store/LibraryContext';
import { useAuth } from '../store/AuthContext';

function Section({ k, ...props }) {
  const { data, loading, error, reload } = useAsync(() => getSection(k), [k]);
  return <Row items={data} loading={loading} error={error} onRetry={reload} {...props} />;
}

const GENRE_LIST = [[28, 'Jangari'], [18, 'Drama'], [35, 'Komediya'], [878, 'Fantastika'], [9648, 'Detektiv']];

export default function Home() {
  useDocumentTitle('');
  const lib = useLibrary();
  const { user } = useAuth();
  const trending = useAsync(() => getSection('trending'), []);
  const seed = lib.favorites[0] || lib.progress[0]?.media || lib.watchlist[0];
  const rec = useAsync(() => getRecommendations(seed), [seed?.type, seed?.id]);

  return (
    <div className="page home">
      <Hero items={trending.data} loading={trending.loading} />

      <section className="strip">
        <div className="container strip__inner">
          <div>
            <span className="kicker">Sizning kinozalingiz</span>
            <h2 className="strip__title">Filmlar, seriallar va anime — bir joyda</h2>
          </div>
          <Link to="/schedule" className="strip__link">
            <Icon name="calendar" size={22} />
            <span><strong>Yangi qism qachon chiqadi?</strong><small>Chiqish jadvalini ko‘ring</small></span>
            <Icon name="arrowUpRight" size={16} />
          </Link>
        </div>
      </section>

      <div className="home__rows">
        {lib.continueWatching.length > 0 && (
          <Row
            eyebrow="To‘xtagan joyingizdan"
            title="Ko‘rishni davom ettirish"
            landscape
            items={lib.continueWatching.slice(0, 12)}
            renderItem={(e) => <ContinueCard key={`${e.media.type}${e.media.id}`} entry={e} onRemove={lib.removeProgress} />}
          />
        )}
        <Section k="latest" eyebrow="Katalog yangiliklari" title="Yangi qo‘shilganlar" link="/browse/movie?sort=new" />
        <Row eyebrow="Haftaning tanlovi" title="Trenddagilar" items={trending.data?.slice(0, 10)} loading={trending.loading} error={trending.error} onRetry={trending.reload} ranked link="/browse/movie?sort=trending" />
        <Section k="tv" eyebrow="Tomosha uchun tanlov" title="Mashhur seriallar" link="/browse/tv" />
        <Section k="anime" eyebrow="Yaponiya animatsiyasi" title="Anime" link="/browse/anime" />
        <Section k="popularMovies" eyebrow="Ko‘pchilik ko‘rmoqda" title="Mashhur filmlar" link="/browse/movie" />
        <Section k="topRated" eyebrow="Tanqidchilar tanlovi" title="Eng yuqori reytingli" link="/browse/movie?sort=rating" ranked />
        <Row
          eyebrow={seed ? `«${seed.title}» asosida` : 'Shaxsiy tanlov'}
          title={user ? `${user.name.split(' ')[0]}, siz uchun tavsiyalar` : 'Siz uchun tavsiyalar'}
          items={rec.data}
          loading={rec.loading}
          error={rec.error}
          onRetry={rec.reload}
        />

        <section className="container genres-block">
          <div className="genres-block__intro">
            <span className="kicker">Kayfiyatga qarab</span>
            <h2>Bugun qanday hikoya tomosha qilamiz?</h2>
            <Mascot mood="thinking" size={110} className="genres-block__kiko" />
          </div>
          <ol className="genres-block__list">
            {GENRE_LIST.map(([id, name], i) => (
              <li key={id}>
                <Link to={`/browse/movie?genre=${id}`}>
                  <small>{String(i + 1).padStart(2, '0')}</small>
                  <span>{name}</span>
                  <Icon name="arrowRight" size={20} />
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <Section k="topTv" eyebrow="Vaqt sinovidan o‘tgan" title="Eng yaxshi seriallar" link="/browse/tv?sort=rating" />
      </div>
    </div>
  );
}
