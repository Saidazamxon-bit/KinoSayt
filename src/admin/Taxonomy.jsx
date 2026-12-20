import { useState } from 'react';
import Icon from '../components/Icon';
import { api } from '../services/http';
import { Field, StateBox, useAction, useAdmin, useConfirm } from './ui';

/** Shared list + inline form for genres and studios. */
function TaxonomyPage({ title, intro, path, fields, columns, emptyForm }) {
  const { data, loading, error, reload } = useAdmin(path);
  const [f, setF] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [run, busy] = useAction();
  const [ask, confirmNode] = useConfirm();
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    const r = await run(() => api(editId ? `${path}?id=${editId}` : path, { method: editId ? 'PUT' : 'POST', body: f }), 'Saqlandi');
    if (r) { setF(emptyForm); setEditId(null); reload(); }
  };
  const del = async (row) => {
    if (!(await ask(`“${row.nameUz || row.name}” o‘chirilsinmi? U ${row.count} ta animedan ham olib tashlanadi.`))) return;
    if (await run(() => api(`${path}?id=${row.id}`, { method: 'DELETE' }), 'O‘chirildi')) reload();
  };

  return (
    <div className="apage">
      {confirmNode}
      <div className="apage__head"><div><h1>{title}</h1><p className="amuted">{intro}</p></div></div>
      <div className="aform">
        <div className="aform__main">
          {!data ? <StateBox loading={loading} error={error} onRetry={reload} /> : (
            <div className="atable-wrap">
              <table className="atable">
                <thead><tr>{columns.map(([, label]) => <th key={label}>{label}</th>)}<th>Anime</th><th /></tr></thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={row.id} className={editId === row.id ? 'is-editing' : ''}>
                      {columns.map(([k]) => <td key={k}>{row[k] || '—'}</td>)}
                      <td>{row.count}</td>
                      <td>
                        <div className="aactions">
                          <button className="aicon" onClick={() => { setEditId(row.id); setF(Object.fromEntries(fields.map(([k]) => [k, row[k] || '']))); }}><Icon name="edit" size={16} /></button>
                          <button className="aicon aicon--danger" onClick={() => del(row)}><Icon name="trash" size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <aside className="aform__side">
          <form className="acard" onSubmit={save}>
            <h2>{editId ? 'Tahrirlash' : 'Yangi qo‘shish'}</h2>
            <div className="astack">
              {fields.map(([k, label, hint]) => (
                <Field key={k} label={label} hint={hint}><input className="ainput" value={f[k]} onChange={set(k)} /></Field>
              ))}
            </div>
            <div className="arow amt">
              <button className="btn btn--primary btn--sm" disabled={busy}>{editId ? 'Saqlash' : 'Qo‘shish'}</button>
              {editId && <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setEditId(null); setF(emptyForm); }}>Bekor qilish</button>}
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
}

export function Genres() {
  return (
    <TaxonomyPage
      title="Janrlar" intro="Saytda o‘zbekcha nomi ko‘rsatiladi. Slug — /browse sahifasidagi filtr manzili."
      path="/admin/genres" emptyForm={{ nameUz: '', name: '', slug: '' }}
      fields={[['nameUz', 'O‘zbekcha nomi *'], ['name', 'Asl (inglizcha) nomi', 'Bo‘sh qolsa o‘zbekchasi olinadi'], ['slug', 'Slug', 'Bo‘sh qolsa nomdan yasaladi']]}
      columns={[['nameUz', 'O‘zbekcha'], ['name', 'Asl nomi'], ['slug', 'Slug']]}
    />
  );
}

export function Studios() {
  return (
    <TaxonomyPage
      title="Studiyalar" intro="Anime sahifasida “Studiya” sifatida ko‘rsatiladi."
      path="/admin/studios" emptyForm={{ name: '', slug: '', site: '' }}
      fields={[['name', 'Nomi *'], ['slug', 'Slug', 'Bo‘sh qolsa nomdan yasaladi'], ['site', 'Sayt manzili']]}
      columns={[['name', 'Nomi'], ['slug', 'Slug'], ['site', 'Sayt']]}
    />
  );
}
