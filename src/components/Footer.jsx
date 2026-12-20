import { Link, useLocation } from 'react-router-dom';
import Logo from './Logo';
import Icon from './Icon';
import Mascot from './Mascot';
import { DB_CATALOG } from '../data/genres';

export default function Footer() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/watch/')) return null;
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div className="footer__brand">
          <Logo />
          <p>Hikoyalar har xil, zavqi bitta.<br />Kinora — sizning onlayn kinozalingiz.</p>
          <Link to="/contact" className="textlink textlink--sm"><Icon name="send" size={14} /> Biz bilan bog‘lanish <Icon name="arrowUpRight" size={13} /></Link>
        </div>
        <div className="footer__col">
          <h4>Kashf eting</h4>
          <Link to="/browse/tv">Seriallar</Link>
          <Link to="/browse/movie">Filmlar</Link>
          <Link to="/browse/anime">Anime</Link>
          <Link to="/schedule">Chiqish jadvali</Link>
          <Link to="/search">Qidiruv</Link>
        </div>
        <div className="footer__col">
          <h4>Kutubxona</h4>
          <Link to="/watchlist">Ko‘raman ro‘yxati</Link>
          <Link to="/favorites">Sevimlilar</Link>
          <Link to="/profile?tab=history">Ko‘rish tarixi</Link>
          <Link to="/about">Biz haqimizda</Link>
        </div>
        <div className="footer__premium">
          <span className="kicker">Kinora Premium</span>
          <h3>Reklamasiz, yuqori sifatda tomosha qiling.</h3>
          <Link to="/premium" className="textlink">Tariflarni ko‘rish <Icon name="arrowUpRight" size={15} /></Link>
          <Mascot mood="wave" size={74} className="footer__kiko" />
        </div>
      </div>
      <div className="container footer__base">
        <span>© {new Date().getFullYear()} Kinora</span>
        <span className="footer__tmdb">{DB_CATALOG ? 'O‘zbek tilida tomosha qiling.' : 'Ma’lumotlar TMDB API orqali; TMDB tomonidan tasdiqlanmagan.'}</span>
        <span className="footer__legal"><Link to="/about">Biz haqimizda</Link><Link to="/contact">Aloqa</Link></span>
      </div>
    </footer>
  );
}
