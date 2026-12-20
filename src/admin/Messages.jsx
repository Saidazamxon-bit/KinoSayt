import { useState } from 'react';
import Icon from '../components/Icon';
import { api } from '../services/http';
import { fmtDate, Pager, StateBox, useAction, useAdmin, useConfirm } from './ui';

const TOPICS = { general: 'Umumiy', bug: 'Xatolik', content: 'Kontent', premium: 'Premium', partnership: 'Hamkorlik' };

export default function Messages({ onChange }) {
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useAdmin('/admin/messages', { filter, page, per: 20 });
  const [run] = useAction();
  const [ask, confirmNode] = useConfirm();
  const [open, setOpen] = useState(null);

  const mark = async (m, read) => {
    if (await run(() => api(`/admin/messages?id=${m.id}`, { method: 'PUT', body: { read } }))) { reload(); onChange?.(); }
  };
  const del = async (m) => {
    if (!(await ask('Xabar o‘chirilsinmi?'))) return;
    if (await run(() => api(`/admin/messages?id=${m.id}`, { method: 'DELETE' }), 'O‘chirildi')) { reload(); onChange?.(); }
  };
  const expand = (m) => {
    setOpen(open === m.id ? null : m.id);
    if (!m.read) mark(m, true);
  };

  return (
    <div className="apage">
      {confirmNode}
      <div className="apage__head"><div><h1>Xabarlar</h1><p className="amuted">“Aloqa” sahifasidan kelgan murojaatlar</p></div></div>
      <div className="afilters">
        <div className="aseg">
          {[['', 'Hammasi'], ['unread', 'O‘qilmagan']].map(([k, v]) => (
            <button key={k} className={filter === k ? 'is-on' : ''} onClick={() => { setFilter(k); setPage(1); }}>{v}</button>
          ))}
        </div>
      </div>
      {!data ? <StateBox loading={loading} error={error} onRetry={reload} /> : (
        <>
          <div className="amsgs">
            {data.items.map((m) => (
              <article key={m.id} className={`amsg ${m.read ? '' : 'is-unread'} ${open === m.id ? 'is-open' : ''}`}>
                <header onClick={() => expand(m)}>
                  <span className="amsg__dot" />
                  <strong>{m.name}</strong>
                  <span className="apill">{TOPICS[m.topic] || m.topic}</span>
                  <span className="amsg__preview amuted">{m.message}</span>
                  <span className="amuted anowrap">{fmtDate(m.createdAt)}</span>
                </header>
                {open === m.id && (
                  <div className="amsg__body">
                    <p>{m.message}</p>
                    <div className="arow">
                      <a className="btn btn--primary btn--sm" href={`mailto:${m.email}?subject=${encodeURIComponent('Murojaatingiz bo‘yicha')}`}><Icon name="mail" size={16} /> {m.email}</a>
                      <button className="btn btn--ghost btn--sm" onClick={() => mark(m, !m.read)}>{m.read ? 'O‘qilmagan deb belgilash' : 'O‘qildi'}</button>
                      <button className="btn btn--danger btn--sm" onClick={() => del(m)}><Icon name="trash" size={16} /> O‘chirish</button>
                    </div>
                  </div>
                )}
              </article>
            ))}
            {!data.items.length && <p className="aempty">Xabar yo‘q</p>}
          </div>
          <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}
