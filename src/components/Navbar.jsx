import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import Logo from './Logo';
import Icon from './Icon';
import Avatar from './Avatar';
import { useAuth } from '../store/AuthContext';
import { DB_CATALOG, featuredGenres, genreLink } from '../data/genres';

const LINKS = [
  { to: '/', label: 'Bosh sahifa', end: true },
  { to: '/browse/tv', label: 'Seriallar' },
  { to: '/browse/movie', label: 'Filmlar' },
  { to: '/browse/anime', label: 'Anime' },
  { to: '/schedule', label: 'Jadval' },
];
// with the anime database "Anime" is the whole catalogue, so it is not repeated
const navLinks = () => (DB_CATALOG ? LINKS.filter((l) => l.to !== '/browse/anime') : LINKS);

function GenresMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { pathname, search } = useLocation();
  useEffect(() => setOpen(false), [pathname, search]);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  return (
    <div className="gmenu" ref={ref} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button className={`nav__link ${open ? 'is-open' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        Janrlar <Icon name="chevronDown" size={14} />
      </button>
      {open && (
        <div className="gmenu__panel">
          {featuredGenres(8).map(([id, name], i) => (
            <Link key={id} to={genreLink(id)}>
              <small>{String(i + 1).padStart(2, '0')}</small> {name} <Icon name="arrowUpRight" size={14} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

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
      <Link to="/login" className="nav__icon" aria-label="Kirish" title="Kirish">
        <Icon name="user" size={20} />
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
          {user.isAdmin && <Link role="menuitem" to="/admin"><Icon name="grid" size={18} /> Admin panel</Link>}
          <Link role="menuitem" to="/profile"><Icon name="user" size={18} /> Profil</Link>
          <Link role="menuitem" to="/favorites"><Icon name="heart" size={18} /> Sevimlilar</Link>
          <Link role="menuitem" to="/watchlist"><Icon name="bookmark" size={18} /> Ko‘raman ro‘yxati</Link>
          <Link role="menuitem" to="/profile?tab=history"><Icon name="history" size={18} /> Ko‘rish tarixi</Link>
          <Link role="menuitem" to="/premium"><Icon name="crown" size={18} /> Premium</Link>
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
          {navLinks().map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className="nav__link">
              {l.label}
            </NavLink>
          ))}
          <GenresMenu />
        </nav>
        <div className="nav__right">
          <Link to="/search" className="nav__search" aria-label="Qidiruv">
            <Icon name="search" size={18} />
            <span>Nomi bo‘yicha qidirish</span>
            <Icon name="arrowUpRight" size={14} />
          </Link>
          <Link to="/premium" className="nav__premium">
            <Icon name="crown" size={16} /> Premium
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
