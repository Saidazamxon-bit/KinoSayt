import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { fmtDate, fmtNum, StateBox } from './ui';

const CARDS = [
  ['published', 'E’lon qilingan anime', 'film', (s) => `jami ${s.anime}`],
  ['episodes', 'Chiqqan qismlar', 'play', (s) => `${s.scheduled} ta rejada · ${s.drafts} qoralama`],
  ['views', 'Ko‘rishlar', 'eye', () => 'barcha anime bo‘yicha'],
  ['users', 'Foydalanuvchilar', 'user', (s) => `+${s.usersWeek} so‘nggi 7 kunda`],
  ['premium', 'Premium obunachilar', 'crown', () => 'faol obunalar'],
  ['messages', 'O‘qilmagan xabarlar', 'mail', () => 'aloqa formasi'],
];

export default function Dashboard({ data, loading, error, reload }) {
  if (!data) return <StateBox loading={loading} error={error} onRetry={reload} />;
  const s = data.stats;
  return (
    <div className="apage">
      <div className="apage__head">
        <div>
          <h1>Boshqaruv paneli</h1>
          <p className="amuted">Sayt holati bir qarashda</p>
        </div>
        <Link to="/admin/anime/new" className="btn btn--primary"><Icon name="plus" size={18} /> Anime qo‘shish</Link>
      </div>

      <div className="astats">
        {CARDS.map(([k, label, icon, sub]) => (
          <div key={k} className="astat">
            <span className="astat__icon"><Icon name={icon} size={20} /></span>
            <strong>{fmtNum(s[k])}</strong>
            <span>{label}</span>
            <small>{sub(s)}</small>
          </div>
        ))}
      </div>

      {s.noSource > 0 && (
        <div className="anote"><Icon name="info" size={18} /> {s.noSource} ta qismda faol video manba yo‘q — ular saytda ochilmaydi.</div>
      )}

      <div className="agrid2">
        <section className="acard">
          <header className="acard__head"><h2>Eng ko‘p ko‘rilgan</h2><Link to="/admin/anime" className="alink">Hammasi</Link></header>
          <ul className="alist">
            {data.top.map((a, i) => (
              <li key={a.id}>
                <span className="alist__n">{i + 1}</span>
                {a.poster ? <img src={a.poster} alt="" className="alist__img" /> : <span className="alist__img" />}
                <Link to={`/admin/anime/${a.id}`} className="alist__title">{a.title}</Link>
                <span className="amuted">{fmtNum(a.views)} <Icon name="eye" size={14} /></span>
              </li>
            ))}
          </ul>
        </section>
        <section className="acard">
          <header className="acard__head"><h2>Rejadagi qismlar</h2></header>
          {data.upcoming.length ? (
            <ul className="alist">
              {data.upcoming.map((e) => (
                <li key={e.id}>
                  <Icon name="calendar" size={16} />
                  <Link to={`/admin/anime/${e.animeId}/episodes`} className="alist__title">{e.anime} — {e.number}-qism</Link>
                  <span className="amuted">{fmtDate(e.at)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="amuted">Rejalashtirilgan qism yo‘q.</p>}
        </section>
        <section className="acard">
          <header className="acard__head"><h2>Yangi foydalanuvchilar</h2><Link to="/admin/users" className="alink">Hammasi</Link></header>
          <ul className="alist">
            {data.latestUsers.map((u) => (
              <li key={u.id}>
                <Icon name="user" size={16} />
                <span className="alist__title">{u.name} <small className="amuted">{u.email}</small></span>
                <span className="amuted">{fmtDate(u.createdAt, false)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="acard">
          <header className="acard__head"><h2>Katalog</h2></header>
          <ul className="alist">
            <li><Icon name="list" size={16} /><Link to="/admin/genres" className="alist__title">Janrlar</Link><span>{s.genres}</span></li>
            <li><Icon name="spark" size={16} /><Link to="/admin/studios" className="alist__title">Studiyalar</Link><span>{s.studios}</span></li>
            <li><Icon name="clock" size={16} /><span className="alist__title">Qoralama qismlar</span><span>{s.drafts}</span></li>
            <li><Icon name="calendar" size={16} /><span className="alist__title">Rejadagi qismlar</span><span>{s.scheduled}</span></li>
          </ul>
        </section>
      </div>
    </div>
  );
}
