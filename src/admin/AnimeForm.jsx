import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { api } from '../services/http';
import { Field, StateBox, Toggle, UploadInput, useAction, useAdmin } from './ui';

const EMPTY = {
  title: '', slug: '', titleOrig: '', titleRomaji: '', titleEnglish: '', synonyms: '', description: '',
  year: new Date().getFullYear(), type: 'serial', status: 'ongoing', rating: '', audio: 'uzb',
  poster: '', backdrop: '', trailer: '', franchise: '', season: '', malId: '',
  published: true, featured: false, premium: false, adult: false, genreIds: [], studioIds: [],
};

export default function AnimeForm() {
  const { id } = useParams();
  const isNew = !id;
  const nav = useNavigate();
  const one = useAdmin(isNew ? null : '/admin/anime/one', { id });
  const genres = useAdmin('/admin/genres');
  const studios = useAdmin('/admin/studios');
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [run, busy] = useAction();

  useEffect(() => {
    if (one.data?.anime) {
      const a = one.data.anime;
      setF({
        ...EMPTY, ...a,
        synonyms: (a.synonyms || []).join(', '),
        rating: a.rating ?? '', year: a.year ?? '', season: a.season ?? '', malId: a.malId ?? '',
        franchise: a.franchise || '', trailer: a.trailer || '', poster: a.poster || '', backdrop: a.backdrop || '',
        titleOrig: a.titleOrig || '', titleRomaji: a.titleRomaji || '', titleEnglish: a.titleEnglish || '', description: a.description || '',
      });
    }
  }, [one.data]);

  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v?.target ? v.target.value : v }));
  const toggleIn = (k, val) => setF((s) => ({ ...s, [k]: s[k].includes(val) ? s[k].filter((x) => x !== val) : [...s[k], val] }));

  const save = async (e) => {
    e.preventDefault();
    setErrors({});
    const res = await run(async () => {
      try {
        return await api(isNew ? '/admin/anime' : `/admin/anime?id=${id}`, { method: isNew ? 'POST' : 'PUT', body: f });
      } catch (err) {
        if (err.field) setErrors({ [err.field]: err.message });
        throw err;
      }
    }, isNew ? 'Anime qo‘shildi' : 'O‘zgarishlar saqlandi');
    if (res?.anime) {
      if (isNew) nav(`/admin/anime/${res.anime.id}/episodes`, { replace: true });
      else one.reload();
    }
  };

  if (!isNew && !one.data) return <StateBox loading={one.loading} error={one.error} onRetry={one.reload} />;

  return (
    <form className="apage" onSubmit={save}>
      <div className="apage__head">
        <div>
          <Link to="/admin/anime" className="alink"><Icon name="chevronLeft" size={15} /> Anime ro‘yxati</Link>
          <h1>{isNew ? 'Yangi anime' : f.title || 'Tahrirlash'}</h1>
        </div>
        <div className="arow">
          {!isNew && <Link to={`/admin/anime/${id}/episodes`} className="btn btn--glass"><Icon name="list" size={17} /> Qismlar</Link>}
          <button className="btn btn--primary" disabled={busy}>{busy && <span className="btn__spin" />} Saqlash</button>
        </div>
      </div>

      <div className="aform">
        <div className="aform__main">
          <section className="acard">
            <h2>Asosiy ma’lumot</h2>
            <div className="afields">
              <Field label="Nomi (o‘zbekcha) *" wide error={errors.title}><input className="ainput" value={f.title} onChange={set('title')} required /></Field>
              <Field label="Slug (URL)" hint="Bo‘sh qolsa nomdan yasaladi"><input className="ainput" value={f.slug} onChange={set('slug')} placeholder="masalan: naruto" /></Field>
              <Field label="Asl nomi"><input className="ainput" value={f.titleOrig} onChange={set('titleOrig')} placeholder="ナルト" /></Field>
              <Field label="Romaji"><input className="ainput" value={f.titleRomaji} onChange={set('titleRomaji')} /></Field>
              <Field label="Inglizcha nomi"><input className="ainput" value={f.titleEnglish} onChange={set('titleEnglish')} /></Field>
              <Field label="Muqobil nomlar" wide hint="Vergul bilan ajrating — qidiruvda ishlatiladi"><input className="ainput" value={f.synonyms} onChange={set('synonyms')} /></Field>
              <Field label="Tavsif" wide><textarea className="ainput" rows={5} value={f.description} onChange={set('description')} /></Field>
            </div>
          </section>

          <section className="acard">
            <h2>Parametrlar</h2>
            <div className="afields afields--3">
              <Field label="Turi">
                <select className="ainput" value={f.type} onChange={set('type')}>
                  <option value="serial">Serial</option><option value="film">Film</option><option value="ona">ONA</option><option value="ova">OVA</option><option value="special">Maxsus</option>
                </select>
              </Field>
              <Field label="Holati">
                <select className="ainput" value={f.status} onChange={set('status')}>
                  <option value="ongoing">Davom etmoqda</option><option value="completed">Tugallangan</option><option value="upcoming">Tez kunda</option>
                </select>
              </Field>
              <Field label="Ovoz">
                <select className="ainput" value={f.audio} onChange={set('audio')}>
                  <option value="uzb">O‘zbekcha ovoz</option><option value="sub">Subtitr</option><option value="both">Ikkalasi</option>
                </select>
              </Field>
              <Field label="Yil" error={errors.year}><input className="ainput" type="number" min="1900" max="2100" value={f.year} onChange={set('year')} /></Field>
              <Field label="Reyting (0–10)" error={errors.rating}><input className="ainput" type="number" step="0.1" min="0" max="10" value={f.rating} onChange={set('rating')} /></Field>
              <Field label="MyAnimeList ID"><input className="ainput" type="number" value={f.malId} onChange={set('malId')} /></Field>
              <Field label="Franshiza kaliti" hint="Bir xil kalit = bitta serialning fasllari"><input className="ainput" value={f.franchise} onChange={set('franchise')} placeholder="masalan: naruto" /></Field>
              <Field label="Fasl raqami"><input className="ainput" type="number" min="1" value={f.season} onChange={set('season')} /></Field>
              <Field label="Treyler (YouTube)"><input className="ainput" value={f.trailer} onChange={set('trailer')} placeholder="https://youtube.com/watch?v=..." /></Field>
            </div>
          </section>

          <section className="acard">
            <h2>Janrlar</h2>
            <div className="achips">
              {(genres.data?.items || []).map((g) => (
                <button type="button" key={g.id} className={`achip ${f.genreIds.includes(g.id) ? 'is-on' : ''}`} onClick={() => toggleIn('genreIds', g.id)}>
                  {g.nameUz || g.name}
                </button>
              ))}
            </div>
            <h2 className="amt">Studiyalar <small className="amuted">(birinchi tanlangani — asosiy)</small></h2>
            <div className="achips">
              {(studios.data?.items || []).map((s) => (
                <button type="button" key={s.id} className={`achip ${f.studioIds.includes(s.id) ? 'is-on' : ''}`} onClick={() => toggleIn('studioIds', s.id)}>
                  {s.name}
                </button>
              ))}
              <Link to="/admin/studios" className="achip achip--add"><Icon name="plus" size={14} /> Studiya</Link>
            </div>
          </section>
        </div>

        <aside className="aform__side">
          <section className="acard">
            <h2>Ko‘rinish</h2>
            <div className="astack">
              <Toggle checked={f.published} onChange={set('published')} label="Saytda e’lon qilingan" />
              <Toggle checked={f.featured} onChange={set('featured')} label="Bosh sahifa slayderida" />
              <Toggle checked={f.premium} onChange={set('premium')} label="Faqat Premium uchun" />
              <Toggle checked={f.adult} onChange={set('adult')} label="18+ kontent" />
            </div>
          </section>
          <section className="acard">
            <h2>Poster</h2>
            <UploadInput value={f.poster} onChange={set('poster')} kind="posters" previewUrl={f.poster === one.data?.anime?.poster ? one.data?.anime?.posterUrl : null} />
          </section>
          <section className="acard">
            <h2>Fon rasmi (backdrop)</h2>
            <UploadInput value={f.backdrop} onChange={set('backdrop')} kind="backdrops" ratio="16/9" previewUrl={f.backdrop === one.data?.anime?.backdrop ? one.data?.anime?.backdropUrl : null} />
          </section>
        </aside>
      </div>
    </form>
  );
}
