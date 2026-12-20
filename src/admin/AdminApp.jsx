import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { Loader } from '../components/States';
import Icon from '../components/Icon';
import Logo from '../components/Logo';
import Dashboard from './Dashboard';
import AnimeList from './AnimeList';
import AnimeForm from './AnimeForm';
import Episodes from './Episodes';
import { Genres, Studios } from './Taxonomy';
import Users from './Users';
import Messages from './Messages';
import { useAdmin } from './ui';
import './admin.css';

const NAV = [
  { to: '/admin', icon: 'grid', label: 'Boshqaruv', end: true },
  { to: '/admin/anime', icon: 'film', label: 'Anime' },
  { to: '/admin/genres', icon: 'list', label: 'Janrlar' },
  { to: '/admin/studios', icon: 'spark', label: 'Studiyalar' },
  { to: '/admin/users', icon: 'user', label: 'Foydalanuvchilar' },
  { to: '/admin/messages', icon: 'mail', label: 'Xabarlar', badge: 'messages' },
];

export default function AdminApp() {
  const { user, ready, mode, logout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => { document.title = 'Admin panel'; }, [location.pathname]);
  const stats = useAdmin(user?.isAdmin ? '/admin/stats' : null);

  if (!ready) return <Loader full />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (mode !== 'server' || !user.isAdmin) {
    return (
      <div className="adeny">
        <Icon name="lock" size={40} />
        <h1>Ruxsat yo‘q</h1>
        <p className="amuted">Bu bo‘lim faqat adminlar uchun. Hisobingiz: {user.email}</p>
        <Link to="/" className="btn btn--primary">Bosh sahifa</Link>
      </div>
    );
  }
  const unread = stats.data?.stats?.messages || 0;

  return (
    <div className={`admin ${open ? 'is-open' : ''}`}>
      <aside className="admin__side">
        <div className="admin__logo"><Logo /> <span className="admin__tag">admin</span></div>
        <nav>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `admin__link ${isActive ? 'is-active' : ''}`}>
              <Icon name={n.icon} size={19} /> <span>{n.label}</span>
              {n.badge === 'messages' && unread > 0 && <em className="admin__badge">{unread}</em>}
            </NavLink>
          ))}
        </nav>
        <div className="admin__me">
          <div><strong>{user.name}</strong><small>{user.email}</small></div>
          <button className="aicon" title="Chiqish" onClick={logout}><Icon name="logout" size={18} /></button>
        </div>
      </aside>
      <div className="admin__scrim" onClick={() => setOpen(false)} />
      <div className="admin__main">
        <header className="admin__top">
          <button className="aicon admin__burger" onClick={() => setOpen(true)} aria-label="Menyu"><Icon name="menu" size={20} /></button>
          <Link to="/" className="btn btn--ghost btn--sm"><Icon name="eye" size={16} /> Saytni ko‘rish</Link>
        </header>
        <div className="admin__content">
          <Routes>
            <Route index element={<Dashboard data={stats.data} loading={stats.loading} error={stats.error} reload={stats.reload} />} />
            <Route path="anime" element={<AnimeList />} />
            <Route path="anime/new" element={<AnimeForm key="new" />} />
            <Route path="anime/:id" element={<AnimeForm />} />
            <Route path="anime/:id/episodes" element={<Episodes />} />
            <Route path="genres" element={<Genres />} />
            <Route path="studios" element={<Studios />} />
            <Route path="users" element={<Users />} />
            <Route path="messages" element={<Messages onChange={stats.reload} />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}
