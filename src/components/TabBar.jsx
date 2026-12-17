import { NavLink, useLocation } from 'react-router-dom';
import Icon from './Icon';
import Avatar from './Avatar';
import { useAuth } from '../store/AuthContext';

const TABS = [
  { to: '/', icon: 'home', label: 'Asosiy', end: true },
  { to: '/browse/movie', icon: 'film', label: 'Filmlar' },
  { to: '/browse/anime', icon: 'spark', label: 'Anime' },
  { to: '/search', icon: 'search', label: 'Qidiruv' },
];

export default function TabBar() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (pathname.startsWith('/watch/')) return null;
  return (
    <nav className="tabbar" aria-label="Mobil menyu">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.end} className="tabbar__item">
          <Icon name={t.icon} size={22} />
          <span>{t.label}</span>
        </NavLink>
      ))}
      <NavLink to={user ? '/profile' : '/login'} className="tabbar__item">
        {user ? <Avatar user={user} size={24} /> : <Icon name="user" size={22} />}
        <span>{user ? 'Profil' : 'Kirish'}</span>
      </NavLink>
    </nav>
  );
}
