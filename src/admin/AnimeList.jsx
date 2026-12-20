import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { api } from '../services/http';
import useDebounce from '../hooks/useDebounce';
import { fmtDate, fmtNum, Pager, StateBox, Toggle, useAction, useAdmin, useConfirm } from './ui';

const TYPES = { serial: 'Serial', film: 'Film', ona: 'ONA', ova: 'OVA', special: 'Maxsus' };
const STATUSES = { ongoing: 'Davom etmoqda', completed: 'Tugallangan', upcoming: 'Tez kunda' };

export default function AnimeList() {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || '');
  const dq = useDebounce(q, 350);
  const params = {
    q: dq, page: sp.get('page') || 1, type: sp.get('type') || '', status: sp.get('status') || '',
    published: sp.get('published') ?? '', sort: sp.get('sort') || 'created', per: 25,
  };
  const { data, loading, error, reload } = useAdmin('/admin/anime', params);
  const [run] = useAction();
  const [ask, confirmNode] = useConfirm();
  const [rows, setRows] = useState({});

  const set = (k, v) => {
    const n = new URLSearchParams(sp);
    if (v === '' || v == null) n.delete(k); else n.set(k, v);
    if (k !== 'page') n.delete('page');
    setSp(n, { replace: true });
  };

  const toggle = async (a, field, value) => {
    setRows((r) => ({ ...r, [a.id]: { ...a, ...r[a.id], [field]: value } }));
    const res = await run(() => api(`/admin/anime/toggle?id=${a.id}`, { method: 'POST', body: { field, value } }));
    if (!res) setRows((r) => ({ ...r, [a.id]: { ...a, ...r[a.id], [field]: !value } }));
  };

  const remove = async (a) => {
    if (!(await ask(`“${a.title}” va uning barcha qismlari, video manbalari o‘chiriladi. Davom etasizmi?`))) return;
    if (await run(() => api(`/admin/anime?id=${a.id}`, { method: 'DELETE' }), 'Anime o‘chirildi')) reload();
  };

  return (
    <div className="apage">
      {confirmNode}
      <div className="apage__head">
        <div>
          <h1>Anime</h1>
          <p className="amuted">Har bir yozuv — alohida fasl. Fasllarni “Franshiza kaliti” orqali bog‘lang.</p>
        </div>
        <Link to="/admin/anime/new" className="btn btn--primary"><Icon name="plus" size={18} /> Yangi anime</Link>
      </div>

      <div className="afilters">
        <div className="asearch">
          <Icon name="search" size={17} />
          <input value={q} onChange={(e) => { setQ(e.target.value); set('q', e.target.value); }} placeholder="Nomi yoki slug bo‘yicha qidirish" />
        </div>
        <select className="ainput" value={params.type} onChange={(e) => set('type', e.target.value)}>
          <option value="">Barcha turlar</option>
          {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="ainput" value={params.status} onChange={(e) => set('status', e.target.value)}>
          <option value="">Barcha holatlar</option>
          {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="ainput" value={params.published} onChange={(e) => set('published', e.target.value)}>
          <option value="">E’lon: hammasi</option>
          <option value="1">E’lon qilingan</option>
          <option value="0">Yashirin</option>
        </select>
        <select className="ainput" value={params.sort} onChange={(e) => set('sort', e.target.value)}>
          <option value="created">Yangi qo‘shilgan</option>
          <option value="updated">Oxirgi yangilangan</option>
          <option value="title">Nomi (A–Z)</option>
          <option value="views">Ko‘rishlar</option>
          <option value="rating">Reyting</option>
          <option value="year">Yil</option>
        </select>
      </div>

      {!data ? <StateBox loading={loading} error={error} onRetry={reload} /> : (
        <>
          <div className="atable-wrap">
            <table className="atable">
              <thead>
                <tr>
                  <th>Anime</th><th>Turi</th><th>Qismlar</th><th>Ko‘rish</th><th>E’lon</th><th>Slayder</th><th>Premium</th><th>Yangilangan</th><th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => {
                  const a = { ...row, ...rows[row.id] };
                  return (
                    <tr key={a.id}>
                      <td>
                        <div className="acell-title">
                          {a.posterUrl ? <img src={a.posterUrl} alt="" /> : <span className="acell-title__ph" />}
                          <div>
                            <Link to={`/admin/anime/${a.id}`}>{a.title}</Link>
                            <small className="amuted">
                              {a.year || '—'} · {STATUSES[a.status]}{a.franchise ? ` · ${a.season || '?'}-fasl` : ''}{a.rating ? ` · ★ ${a.rating}` : ''}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td><span className="apill">{TYPES[a.type]}</span></td>
                      <td><Link to={`/admin/anime/${a.id}/episodes`} className="alink">{a.episodes} ta</Link></td>
                      <td>{fmtNum(a.views)}</td>
                      <td><Toggle checked={a.published} onChange={(v) => toggle(a, 'published', v)} /></td>
                      <td><Toggle checked={a.featured} onChange={(v) => toggle(a, 'featured', v)} /></td>
                      <td><Toggle checked={a.premium} onChange={(v) => toggle(a, 'premium', v)} /></td>
                      <td className="amuted anowrap">{fmtDate(a.updatedAt, false)}</td>
                      <td>
                        <div className="aactions">
                          <Link to={`/admin/anime/${a.id}/episodes`} className="aicon" title="Qismlar"><Icon name="list" size={17} /></Link>
                          <Link to={`/admin/anime/${a.id}`} className="aicon" title="Tahrirlash"><Icon name="edit" size={17} /></Link>
                          <a href={`/${a.type === 'film' ? 'movie' : 'tv'}/${a.slug}`} target="_blank" rel="noreferrer" className="aicon" title="Saytda ko‘rish"><Icon name="eye" size={17} /></a>
                          <button className="aicon aicon--danger" title="O‘chirish" onClick={() => remove(a)}><Icon name="trash" size={17} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!data.items.length && <tr><td colSpan={9} className="aempty">Hech narsa topilmadi</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} total={data.total} onPage={(p) => set('page', p)} />
        </>
      )}
    </div>
  );
}
