import { Link, useLocation } from 'react-router-dom';
import Logo from './Logo';
import Mascot from './Mascot';

export default function Footer() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/watch/')) return null;
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div className="footer__brand">
          <Logo />
          <p>Filmlar, seriallar va anime — bitta joyda. Kinora katalogi TMDB ma’lumotlari asosida ishlaydi.</p>
          <div className="footer__kiko">
            <Mascot mood="wave" size={56} />
            <span>Salom! Men Kiko — sizning kino hamrohingiz.</span>
          </div>
        </div>
        <div className="footer__cols">
          <div>
            <h4>Katalog</h4>
            <Link to="/browse/movie">Filmlar</Link>
            <Link to="/browse/tv">Seriallar</Link>
            <Link to="/browse/anime">Anime</Link>
            <Link to="/browse/movie?sort=rating">Eng yuqori reyting</Link>
          </div>
          <div>
            <h4>Kutubxona</h4>
            <Link to="/watchlist">Ko‘raman ro‘yxati</Link>
            <Link to="/favorites">Sevimlilar</Link>
            <Link to="/profile?tab=history">Ko‘rish tarixi</Link>
            <Link to="/profile">Profil</Link>
          </div>
          <div>
            <h4>Kinora</h4>
            <Link to="/about">Biz haqimizda</Link>
            <Link to="/contact">Aloqa</Link>
            <Link to="/search">Qidiruv</Link>
          </div>
        </div>
      </div>
      <div className="container footer__base">
        <span>© {new Date().getFullYear()} Kinora</span>
        <span className="footer__tmdb">
          Ushbu mahsulot TMDB API’dan foydalanadi, lekin TMDB tomonidan tasdiqlanmagan yoki sertifikatlanmagan.
        </span>
      </div>
    </footer>
  );
}
