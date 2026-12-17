import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Avatar, { AVATARS } from '../components/Avatar';
import Icon from '../components/Icon';
import SmartImage from '../components/SmartImage';
import Row from '../components/Row';
import { ContinueCard, watchPath } from '../components/MediaCard';
import { EmptyState, Loader } from '../components/States';
import { Field } from './Auth';
import { LibraryGrid } from './Library';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useAuth } from '../store/AuthContext';
import { useLibrary } from '../store/LibraryContext';
import { useToast } from '../store/ToastContext';
import { COUNTRIES, genreName } from '../data/genres';
import { fmtDate } from './Details';

const TABS = [
  ['overview', 'Umumiy', 'grid'],
  ['continue', 'Davom ettirish', 'play'],
  ['watchlist', 'Ko‘raman', 'bookmark'],
  ['favorites', 'Sevimlilar', 'heart'],
  ['history', 'Tarix', 'history'],
  ['settings', 'Sozlamalar', 'settings'],
];

const timeAgo = (ts) => {
  const s = (Date.now() - ts) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} daqiqa oldin`;
  if (s < 86400) return `${Math.round(s / 3600)} soat oldin`;
  if (s < 86400 * 7) return `${Math.round(s / 86400)} kun oldin`;
  return fmtDate(new Date(ts).toISOString().slice(0, 10));
};

function History() {
  const lib = useLibrary();
  const [confirm, setConfirm] = useState(false);
  if (!lib.progress.length) return <EmptyState mood="sleepy" title="Tarix bo‘sh" text="Ko‘rgan film va qismlaringiz shu yerda paydo bo‘ladi." action="Ko‘rishni boshlash" actionTo="/" />;
  return (
    <>
      <div className="libbar">
        <p className="muted">{lib.progress.length} ta yozuv</p>
        {confirm ? (
          <div className="confirm">
            <span>Butun tarix o‘chirilsinmi?</span>
            <button className="btn btn--sm btn--danger" onClick={() => { lib.clearHistory(); setConfirm(false); }}>Ha, o‘chirish</button>
            <button className="btn btn--sm btn--ghost" onClick={() => setConfirm(false)}>Bekor</button>
          </div>
        ) : (
          <button className="btn btn--sm btn--ghost" onClick={() => setConfirm(true)}><Icon name="trash" size={16} /> Tarixni tozalash</button>
        )}
      </div>
      <ul className="history">
        {lib.progress.map((p) => {
          const pct = Math.min(100, (p.position / Math.max(p.duration, 1)) * 100);
          return (
            <li key={p.media.type + p.media.id} className="history__item">
              <Link to={watchPath(p.media, p.season, p.episode)} className="history__img">
                <SmartImage path={p.media.backdrop || p.media.poster} size="w300" kind="backdrop" title={p.media.title} alt="" />
                <span className="history__bar"><span style={{ width: `${pct}%` }} /></span>
              </Link>
              <div className="history__body">
                <Link to={`/${p.media.type}/${p.media.id}`}><strong>{p.media.title}</strong></Link>
                <span>
                  {p.media.type === 'tv' && p.season ? `${p.season}-mavsum, ${p.episode}-qism · ` : ''}
                  {pct >= 93 ? 'Ko‘rib bo‘lingan' : `${Math.round(pct)}% ko‘rildi`}
                </span>
                <small>{timeAgo(p.updatedAt)}</small>
              </div>
              <button className="icon-btn icon-btn--sm" onClick={() => lib.removeProgress(p.media)} aria-label="Tarixdan o‘chirish"><Icon name="close" size={14} /></button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Settings() {
  const { user, updateProfile, changePassword, logout, mode } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user.name, bio: user.bio || '', country: user.country || '', avatar: user.avatar || 'crimson' });
  const [lang, setLang] = useState(localStorage.getItem('kinora:contentLang') || 'en-US');
  const [pw, setPw] = useState({ current: '', next: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setBusy('profile');
    try {
      await updateProfile(form);
      toast({ title: 'Profil saqlandi', mood: 'happy' });
      setErrors({});
    } catch (err) {
      setErrors({ [err.field || 'profile']: err.message });
    } finally { setBusy(''); }
  };
  const savePw = async (e) => {
    e.preventDefault();
    setBusy('pw');
    try {
      await changePassword(pw);
      setPw({ current: '', next: '' });
      toast({ title: 'Parol yangilandi', mood: 'wink' });
      setErrors({});
    } catch (err) {
      setErrors({ [err.field || 'pw']: err.message });
    } finally { setBusy(''); }
  };
  const saveLang = (v) => {
    setLang(v);
    localStorage.setItem('kinora:contentLang', v);
    toast({ title: 'Kontent tili o‘zgartirildi', text: 'Sahifa yangilanmoqda…', mood: 'happy' });
    setTimeout(() => window.location.reload(), 900);
  };

  return (
    <div className="settings">
      <form className="panel" onSubmit={save}>
        <h3>Shaxsiy ma’lumotlar</h3>
        <div className="avatar-pick" role="radiogroup" aria-label="Avatar">
          {Object.keys(AVATARS).map((a) => (
            <button type="button" key={a} role="radio" aria-checked={form.avatar === a} className={form.avatar === a ? 'is-sel' : ''} onClick={() => setForm((f) => ({ ...f, avatar: a }))}>
              <Avatar user={{ ...user, avatar: a }} size={52} />
            </button>
          ))}
        </div>
        <Field label="Ism" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} error={errors.name} />
        <Field label="Email" value={user.email} disabled />
        <label className="field">
          <span className="field__label">Mamlakat</span>
          <span className="field__box select-box">
            <select value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}>
              <option value="">Tanlanmagan</option>
              {COUNTRIES.map(([c, n]) => <option key={c} value={n}>{n}</option>)}
            </select>
            <Icon name="chevronDown" size={16} />
          </span>
        </label>
        <Field label="O‘zingiz haqingizda" as="textarea" rows={3} maxLength={280} value={form.bio} onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))} placeholder="Sevimli janrlaringiz, rejissyorlar…" />
        {errors.profile && <div className="alert alert--error">{errors.profile}</div>}
        <button className="btn btn--primary" disabled={busy === 'profile'}>{busy === 'profile' ? <span className="btn__spin" /> : 'Saqlash'}</button>
      </form>

      <div className="settings__side">
        <div className="panel">
          <h3>Kontent tili</h3>
          <p className="muted">Film nomlari va tavsiflari qaysi tilda ko‘rsatilsin (TMDB tarjimalari mavjud bo‘lsa).</p>
          <div className="seg-group">
            {[['en-US', 'English'], ['ru-RU', 'Русский'], ['uz-UZ', 'O‘zbekcha']].map(([v, l]) => (
              <button key={v} type="button" className={`seg ${lang === v ? 'active' : ''}`} onClick={() => saveLang(v)}>{l}</button>
            ))}
          </div>
        </div>
        <form className="panel" onSubmit={savePw}>
          <h3>Parolni o‘zgartirish</h3>
          <Field label="Joriy parol" type="password" value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} error={errors.current} autoComplete="current-password" />
          <Field label="Yangi parol" type="password" value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} error={errors.next} autoComplete="new-password" />
          {errors.pw && <div className="alert alert--error">{errors.pw}</div>}
          <button className="btn btn--glass" disabled={busy === 'pw'}>Yangilash</button>
        </form>
        <div className="panel">
          <h3>Hisob</h3>
          <p className="muted">{mode === 'server' ? 'Ma’lumotlaringiz serverda saqlanadi va qurilmalar o‘rtasida sinxronlanadi.' : 'Demo rejim: ma’lumotlar faqat shu brauzerda saqlanadi.'}</p>
          <button className="btn btn--ghost" onClick={async () => { await logout(); navigate('/'); }}><Icon name="logout" size={16} /> Hisobdan chiqish</button>
        </div>
      </div>
    </div>
  );
}

export default function Profile() {
  const { user, ready } = useAuth();
  const lib = useLibrary();
  const [sp, setSp] = useSearchParams();
  const location = useLocation();
  const tab = sp.get('tab') || 'overview';
  useDocumentTitle('Profil');

  if (!ready) return <Loader full />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  const watchedMin = Math.round(lib.progress.reduce((a, p) => a + Math.min(p.position, p.duration), 0) / 60);
  const topGenres = Object.entries(
    [...lib.favorites, ...lib.progress.map((p) => p.media)].flatMap((m) => m.genreIds || []).reduce((a, g) => ({ ...a, [g]: (a[g] || 0) + 1 }), {}),
  ).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([g]) => genreName(Number(g))).filter(Boolean);

  const stats = [
    ['Ko‘rilgan', lib.progress.length, 'eye'],
    ['Soat', (watchedMin / 60).toFixed(1), 'clock'],
    ['Sevimli', lib.favorites.length, 'heart'],
    ['Ro‘yxatda', lib.watchlist.length, 'bookmark'],
  ];

  return (
    <div className="page profile">
      <div className="profile__cover">
        {lib.progress[0]?.media.backdrop || lib.favorites[0]?.backdrop ? (
          <SmartImage path={lib.progress[0]?.media.backdrop || lib.favorites[0]?.backdrop} size="w1280" kind="backdrop" alt="" />
        ) : null}
        <div className="profile__cover-shade" />
      </div>
      <div className="container">
        <header className="profile__head">
          <Avatar user={user} size={104} className="profile__avatar" />
          <div className="profile__id">
            <h1>{user.name}</h1>
            <p>{user.email}{user.country ? ` · ${user.country}` : ''} · {new Date(user.createdAt).getFullYear()}-yildan beri a’zo</p>
            {user.bio && <p className="profile__bio">{user.bio}</p>}
            {topGenres.length > 0 && <div className="chips">{topGenres.map((g) => <span key={g} className="chip chip--sm">{g}</span>)}</div>}
          </div>
          <button className="btn btn--glass btn--sm profile__edit" onClick={() => setSp({ tab: 'settings' })}><Icon name="edit" size={16} /> Tahrirlash</button>
        </header>

        <nav className="tabs" role="tablist">
          {TABS.map(([k, l, icon]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? 'is-active' : ''}`} onClick={() => setSp(k === 'overview' ? {} : { tab: k })}>
              <Icon name={icon} size={16} /> {l}
            </button>
          ))}
        </nav>

        <div className="profile__body" key={tab}>
          {tab === 'overview' && (
            <>
              <div className="stats">
                {stats.map(([l, v, i]) => (
                  <div key={l} className="stat">
                    <Icon name={i} size={18} />
                    <strong>{v}</strong>
                    <span>{l}</span>
                  </div>
                ))}
              </div>
              {lib.continueWatching.length === 0 && lib.favorites.length === 0 && lib.watchlist.length === 0 && (
                <EmptyState mood="wave" title="Kutubxonangiz shu yerda shakllanadi" text="Film ko‘rishni boshlang yoki ro‘yxatga qo‘shing — Kiko hammasini tartibda saqlaydi." action="Trendlarni ko‘rish" actionTo="/" />
              )}
            </>
          )}
          {tab === 'continue' && (lib.continueWatching.length ? (
            <div className="grid grid--wide">{lib.continueWatching.map((e) => <ContinueCard key={e.media.type + e.media.id} entry={e} onRemove={lib.removeProgress} />)}</div>
          ) : <EmptyState mood="sleepy" title="Davom ettiriladigan kontent yo‘q" text="Boshlagan filmlaringiz shu yerda paydo bo‘ladi." action="Bosh sahifa" actionTo="/" />)}
          {tab === 'watchlist' && <LibraryGrid list="watchlist" />}
          {tab === 'favorites' && <LibraryGrid list="favorites" />}
          {tab === 'history' && <History />}
          {tab === 'settings' && <Settings />}
        </div>
      </div>
      {tab === 'overview' && (
        <div className="profile__rows">
          {lib.continueWatching.length > 0 && <Row title="Ko‘rishni davom ettirish" landscape items={lib.continueWatching} renderItem={(e) => <ContinueCard key={e.media.type + e.media.id} entry={e} onRemove={lib.removeProgress} />} />}
          {lib.watchlist.length > 0 && <Row title="Ko‘raman ro‘yxati" link="/watchlist" items={lib.watchlist.map((m) => ({ genreIds: [], ...m }))} />}
          {lib.favorites.length > 0 && <Row title="Sevimlilar" link="/favorites" items={lib.favorites.map((m) => ({ genreIds: [], ...m }))} />}
        </div>
      )}
    </div>
  );
}
