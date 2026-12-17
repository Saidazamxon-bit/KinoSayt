import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import Logo from './Logo';
import Icon from './Icon';
import Avatar from './Avatar';
import { useAuth } from '../store/AuthContext';

const LINKS = [
  { to: '/', label: 'Bosh sahifa', end: true },
  { to: '/browse/movie', label: 'Filmlar' },
  { to: '/browse/tv', label: 'Seriallar' },
  { to: '/browse/anime', label: 'Anime' },
  { to: '/watchlist', label: 'Mening ro‘yxatim' },
];

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  if (!user)
    return (
      <Link to="/login" className="btn btn--sm btn--ghost nav__login">
        <Icon name="user" size={16} /> Kirish
      </Link>
    );
  return (
    <div className="umenu" ref={ref}>
      <button className="umenu__trigger" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu">
        <Avatar user={user} size={34} />
        <Icon name="chevronDown" size={14} className={`umenu__caret ${open ? 'is-open' : ''}`} />
      </button>
      {open && (
        <div className="umenu__panel" role="menu">
          <div className="umenu__head">
            <Avatar user={user} size={42} />
            <div>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
          </div>
          <Link role="menuitem" to="/profile"><Icon name="user" size={18} /> Profil</Link>
          <Link role="menuitem" to="/favorites"><Icon name="heart" size={18} /> Sevimlilar</Link>
          <Link role="menuitem" to="/watchlist"><Icon name="bookmark" size={18} /> Ko‘raman ro‘yxati</Link>
          <Link role="menuitem" to="/profile?tab=history"><Icon name="history" size={18} /> Ko‘rish tarixi</Link>
          <Link role="menuitem" to="/profile?tab=settings"><Icon name="settings" size={18} /> Sozlamalar</Link>
          <hr />
          <button role="menuitem" onClick={async () => { await logout(); navigate('/'); }}>
            <Icon name="logout" size={18} /> Chiqish
          </button>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const overlay = pathname === '/' || /^\/(movie|tv)\//.test(pathname);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName)) {
        e.preventDefault();
        navigate('/search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  if (pathname.startsWith('/watch/')) return null;

  return (
    <header className={`nav ${scrolled || !overlay ? 'nav--solid' : ''}`}>
      <div className="nav__inner container">
        <Logo />
        <nav className="nav__links" aria-label="Asosiy menyu">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className="nav__link">
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="nav__right">
          <Link to="/search" className="nav__search" aria-label="Qidiruv">
            <Icon name="search" size={18} />
            <span>Film, aktyor yoki janr…</span>
            <kbd>/</kbd>
          </Link>
          <Link to="/search" className="icon-btn nav__search-mobile" aria-label="Qidiruv">
            <Icon name="search" size={20} />
          </Link>
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
