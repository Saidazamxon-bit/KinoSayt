import { useState } from 'react';
import Icon from '../components/Icon';
import { api } from '../services/http';
import useDebounce from '../hooks/useDebounce';
import { useAuth } from '../store/AuthContext';
import { fmtDate, Modal, Pager, StateBox, useAction, useAdmin, useConfirm } from './ui';

export default function Users() {
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounce(q, 350);
  const { data, loading, error, reload } = useAdmin('/admin/users', { q: dq, filter, page, per: 25 });
  const [run] = useAction();
  const [ask, confirmNode] = useConfirm();
  const [premiumFor, setPremiumFor] = useState(null);

  const update = async (u, body, text) => {
    if (await run(() => api(`/admin/users?id=${u.id}`, { method: 'PUT', body }), text)) reload();
  };
  const block = async (u) => {
    if (u.active && !(await ask(`${u.name} bloklanadi va barcha qurilmalardan chiqariladi.`))) return;
    update(u, { active: !u.active }, u.active ? 'Bloklandi' : 'Blokdan chiqarildi');
  };
  const admin = async (u) => {
    if (!u.admin && !(await ask(`${u.name} admin panelga to‘liq kirish huquqini oladi.`, false))) return;
    update(u, { admin: !u.admin }, u.admin ? 'Adminlik olib tashlandi' : 'Admin qilindi');
  };

  return (
    <div className="apage">
      {confirmNode}
      <div className="apage__head"><div><h1>Foydalanuvchilar</h1><p className="amuted">Bloklash, admin huquqi va Premium berish</p></div></div>
      <div className="afilters">
        <div className="asearch">
          <Icon name="search" size={17} />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Ism, email yoki ID" />
        </div>
        <div className="aseg">
          {[['', 'Hammasi'], ['premium', 'Premium'], ['admin', 'Adminlar'], ['blocked', 'Bloklangan']].map(([k, v]) => (
            <button key={k} className={filter === k ? 'is-on' : ''} onClick={() => { setFilter(k); setPage(1); }}>{v}</button>
          ))}
        </div>
      </div>
      {!data ? <StateBox loading={loading} error={error} onRetry={reload} /> : (
        <>
          <div className="atable-wrap">
            <table className="atable">
              <thead><tr><th>ID</th><th>Foydalanuvchi</th><th>Ro‘yxatdan o‘tgan</th><th>Oxirgi kirish</th><th>Ko‘rgan</th><th>Premium</th><th>Holat</th><th /></tr></thead>
              <tbody>
                {data.items.map((u) => (
                  <tr key={u.id}>
                    <td className="amuted">{u.id}</td>
                    <td>
                      <strong>{u.name}</strong> {u.admin && <span className="apill apill--violet">admin</span>}
                      <br /><small className="amuted">{u.email || (u.telegram ? `@${u.telegram}` : '—')}</small>
                    </td>
                    <td className="anowrap amuted">{fmtDate(u.createdAt, false)}</td>
                    <td className="anowrap amuted">{fmtDate(u.lastLogin)}</td>
                    <td>{u.watched}</td>
                    <td>
                      <button className={`apill apill--btn ${u.premiumUntil ? 'apill--gold' : ''}`} onClick={() => setPremiumFor(u)}>
                        <Icon name="crown" size={12} /> {u.premiumUntil ? fmtDate(u.premiumUntil, false) : 'Yo‘q'}
                      </button>
                    </td>
                    <td><span className={`apill ${u.active ? 'apill--green' : 'apill--red'}`}>{u.active ? 'Faol' : 'Bloklangan'}</span></td>
                    <td>
                      {u.id !== me.id && (
                        <div className="aactions">
                          <button className="btn btn--ghost btn--sm" onClick={() => admin(u)}>{u.admin ? 'Adminlikdan olish' : 'Admin qilish'}</button>
                          <button className={`btn btn--sm ${u.active ? 'btn--danger' : 'btn--glass'}`} onClick={() => block(u)}>{u.active ? 'Bloklash' : 'Ochish'}</button>
                          <button className="aicon" title="Kirish blokini (5 xato parol) olib tashlash" onClick={() => update(u, { unlock: true }, 'Kirish bloki olib tashlandi')}><Icon name="lock" size={16} /></button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {!data.items.length && <tr><td colSpan={8} className="aempty">Foydalanuvchi topilmadi</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
        </>
      )}
      {premiumFor && <PremiumModal user={premiumFor} onClose={() => setPremiumFor(null)} onSaved={() => { setPremiumFor(null); reload(); }} />}
    </div>
  );
}

function PremiumModal({ user, onClose, onSaved }) {
  const [days, setDays] = useState(30);
  const [run, busy] = useAction();
  const save = async (d) => {
    if (await run(() => api(`/admin/users/premium?id=${user.id}`, { method: 'POST', body: { days: d } }), d > 0 ? 'Premium berildi' : 'Premium bekor qilindi')) onSaved();
  };
  return (
    <Modal title={`Premium — ${user.name}`} onClose={onClose} footer={<>
      {user.premiumUntil && <button className="btn btn--danger btn--sm" disabled={busy} onClick={() => save(0)}>Bekor qilish</button>}
      <button className="btn btn--primary btn--sm" disabled={busy || days < 1} onClick={() => save(days)}>Berish</button>
    </>}>
      <p className="amuted">{user.premiumUntil ? `Hozirgi obuna: ${fmtDate(user.premiumUntil)} gacha. Yangi muddat shu sanadan qo‘shiladi.` : 'Hozir Premium yo‘q.'}</p>
      <div className="aseg amt">
        {[7, 30, 90, 365].map((d) => <button key={d} className={days === d ? 'is-on' : ''} onClick={() => setDays(d)}>{d} kun</button>)}
      </div>
      <label className="af amt"><span className="af__label">Yoki kun soni</span><input className="ainput" type="number" min="1" value={days} onChange={(e) => setDays(Number(e.target.value))} /></label>
    </Modal>
  );
}
