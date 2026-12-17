import Hero from '../components/Hero';
import Row from '../components/Row';
import { ContinueCard } from '../components/MediaCard';
import Mascot from '../components/Mascot';
import useAsync from '../hooks/useAsync';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { getRecommendations, getSection } from '../services/catalog';
import { useLibrary } from '../store/LibraryContext';
import { useAuth } from '../store/AuthContext';
import { Link } from 'react-router-dom';

function Section({ k, ...props }) {
  const { data, loading, error, reload } = useAsync(() => getSection(k), [k]);
  return <Row items={data} loading={loading} error={error} onRetry={reload} {...props} />;
}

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

      <div className="home__rows">
        {lib.continueWatching.length > 0 && (
          <Row
            title="Ko‘rishni davom ettirish"
            icon="history"
            landscape
            items={lib.continueWatching.slice(0, 12)}
            renderItem={(e) => <ContinueCard key={`${e.media.type}${e.media.id}`} entry={e} onRemove={lib.removeProgress} />}
          />
        )}
        <Row title="Trenddagilar" icon="fire" items={trending.data?.slice(0, 10)} loading={trending.loading} error={trending.error} onRetry={trending.reload} ranked link="/browse/movie?sort=trending" />
        <Section k="popularMovies" title="Mashhur filmlar" link="/browse/movie?sort=popular" />
        <Section k="latest" title="Yangi chiqqanlar" icon="calendar" link="/browse/movie?sort=new" />

        <section className="container">
          <div className="promo">
            <div className="promo__text">
              <span className="promo__eyebrow"><span className="dot" /> Anime olami</span>
              <h2>Har hafta yangi qismlar — Kiko siz uchun saralab qo‘ydi</h2>
              <p>Eng mashhur shōnen, fantastika va romantik animelar. Mavsumlar, qismlar va subtitrlar bilan.</p>
              <Link to="/browse/anime" className="btn btn--violet">Anime katalogi</Link>
            </div>
            <Mascot mood="love" size={170} className="promo__kiko" />
          </div>
        </section>

        <Section k="anime" title="Anime" icon="spark" link="/browse/anime" />
        <Section k="topRated" title="Eng yuqori reytingli" icon="trophy" link="/browse/movie?sort=rating" />
        <Section k="tv" title="Seriallar" icon="tv" link="/browse/tv" />
        <Row
          title={user ? `${user.name.split(' ')[0]}, siz uchun tavsiyalar` : 'Siz uchun tavsiyalar'}
          subtitle={seed ? `«${seed.title}» asosida` : 'Ko‘rgan va yoqtirganlaringiz asosida yangilanib boradi'}
          items={rec.data}
          loading={rec.loading}
          error={rec.error}
          onRetry={rec.reload}
        />
        <Section k="topTv" title="Eng yaxshi seriallar" link="/browse/tv?sort=rating" />
      </div>
    </div>
  );
}
