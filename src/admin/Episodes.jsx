import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { api } from '../services/http';
import { Field, fmtDate, fromLocalInput, Modal, StateBox, Toggle, toLocalInput, UploadInput, useAction, useAdmin, useConfirm } from './ui';

const STATE = { live: ['Chiqqan', 'apill--green'], scheduled: ['Rejada', 'apill--gold'], draft: ['Qoralama', ''] };
const KINDS = { episode: 'Qism', part: 'Qism (part)', special: 'Maxsus', ova: 'OVA', recap: 'Recap' };
const AUDIO = { uzb: 'O‘zbekcha', sub: 'Subtitr', both: 'Ikkalasi' };
const PROVIDERS = { direct: 'To‘g‘ridan (mp4/m3u8)', embed: 'Embed (iframe)', telegram: 'Telegram', r2: 'Cloudflare R2', s3: 'S3' };
const fmtDur = (s) => (s ? `${Math.round(s / 60)} daq` : '—');

export default function Episodes() {
  const { id } = useParams();
  const { data, loading, error, reload } = useAdmin('/admin/episodes', { anime_id: id });
  const [edit, setEdit] = useState(null);
  const [bulk, setBulk] = useState(false);
  const [sourcesOf, setSourcesOf] = useState(null);
  const [run] = useAction();
  const [ask, confirmNode] = useConfirm();

  if (!data) return <StateBox loading={loading} error={error} onRetry={reload} />;
  const a = data.anime;
  const nextNum = data.items.length ? Math.floor(Math.max(...data.items.map((e) => e.number))) + 1 : 1;

  const remove = async (e) => {
    if (!(await ask(`${e.number}-qism va uning video manbalari o‘chiriladi.`))) return;
    if (await run(() => api(`/admin/episodes?id=${e.id}`, { method: 'DELETE' }), 'Qism o‘chirildi')) reload();
  };

  return (
    <div className="apage">
      {confirmNode}
      <div className="apage__head">
        <div>
          <Link to={`/admin/anime/${id}`} className="alink"><Icon name="chevronLeft" size={15} /> {a.title}</Link>
          <h1>Qismlar <small className="amuted">({data.items.length})</small></h1>
          <p className="amuted">Sana bo‘sh — qoralama; kelajakdagi sana — jadvalda “tez orada” bo‘lib chiqadi.</p>
        </div>
        <div className="arow">
          <button className="btn btn--glass" onClick={() => setBulk(true)}><Icon name="grid" size={17} /> Ko‘p qism qo‘shish</button>
          <button className="btn btn--primary" onClick={() => setEdit({ number: nextNum })}><Icon name="plus" size={18} /> Qism qo‘shish</button>
        </div>
      </div>

      <div className="atable-wrap">
        <table className="atable">
          <thead><tr><th>№</th><th>Nomi</th><th>Turi</th><th>Davomiyligi</th><th>Chiqish vaqti</th><th>Holat</th><th>Video</th><th /></tr></thead>
          <tbody>
            {data.items.map((e) => (
              <tr key={e.id}>
                <td><strong>{e.number}</strong></td>
                <td>{e.title || '—'} {e.premium && <span className="apill apill--gold"><Icon name="crown" size={12} /> Premium</span>}</td>
                <td className="amuted">{KINDS[e.kind]}</td>
                <td className="amuted">{fmtDur(e.duration)}</td>
                <td className="anowrap">{fmtDate(e.publishedAt)}</td>
                <td><span className={`apill ${STATE[e.state][1]}`}>{STATE[e.state][0]}</span></td>
                <td>
                  <button className={`apill apill--btn ${e.sources ? '' : 'apill--red'}`} onClick={() => setSourcesOf(e.id)}>
                    <Icon name="play" size={12} /> {e.sources} manba{e.subtitles ? ` · ${e.subtitles} subtitr` : ''}
                  </button>
                </td>
                <td>
                  <div className="aactions">
                    <button className="aicon" title="Tahrirlash" onClick={() => setEdit(e)}><Icon name="edit" size={17} /></button>
                    <button className="aicon aicon--danger" title="O‘chirish" onClick={() => remove(e)}><Icon name="trash" size={17} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {!data.items.length && <tr><td colSpan={8} className="aempty">Hali qism yo‘q. “Qism qo‘shish” yoki “Ko‘p qism qo‘shish” tugmasini bosing.</td></tr>}
          </tbody>
        </table>
      </div>

      {edit && <EpisodeModal animeId={a.id} ep={edit} film={a.type === 'film'} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {bulk && <BulkModal animeId={a.id} from={nextNum} onClose={() => setBulk(false)} onSaved={() => { setBulk(false); reload(); }} />}
      {sourcesOf && <SourcesModal episodeId={sourcesOf} onClose={() => { setSourcesOf(null); reload(); }} />}
    </div>
  );
}

function EpisodeModal({ animeId, ep, film, onClose, onSaved }) {
  const isNew = !ep.id;
  const [f, setF] = useState({
    number: ep.number ?? 1, kind: ep.kind || 'episode', title: ep.title ?? (isNew ? (film ? 'Film' : `${ep.number}-qism`) : ''),
    description: ep.description || '', thumbnail: ep.thumbnail || '', duration: ep.duration ? Math.round(ep.duration / 60) : (film ? 100 : 24),
    publishedAt: isNew ? toLocalInput(new Date().toISOString()) : toLocalInput(ep.publishedAt), premium: !!ep.premium,
    videoUrl: '', videoAudio: 'uzb', videoQuality: 'auto',
  });
  const [run, busy] = useAction();
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v?.target ? v.target.value : v }));
  const save = async (e) => {
    e?.preventDefault();
    const body = { ...f, animeId, duration: f.duration ? Number(f.duration) * 60 : '', publishedAt: fromLocalInput(f.publishedAt) };
    const r = await run(() => api(isNew ? '/admin/episodes' : `/admin/episodes?id=${ep.id}`, { method: isNew ? 'POST' : 'PUT', body }), 'Saqlandi');
    if (r) onSaved();
  };
  return (
    <Modal title={isNew ? 'Yangi qism' : `${ep.number}-qismni tahrirlash`} onClose={onClose} wide footer={<>
      <button className="btn btn--ghost btn--sm" onClick={onClose}>Bekor qilish</button>
      <button className="btn btn--primary btn--sm" onClick={save} disabled={busy}>{busy && <span className="btn__spin" />} Saqlash</button>
    </>}>
      <form className="afields afields--3" onSubmit={save}>
        <Field label="Raqami *" hint="12.5 — recap uchun"><input className="ainput" type="number" step="0.5" min="0" value={f.number} onChange={set('number')} required /></Field>
        <Field label="Turi">
          <select className="ainput" value={f.kind} onChange={set('kind')}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Field>
        <Field label="Davomiyligi (daqiqa)"><input className="ainput" type="number" min="0" value={f.duration} onChange={set('duration')} /></Field>
        <Field label="Nomi" wide><input className="ainput" value={f.title} onChange={set('title')} /></Field>
        <Field label="Chiqish vaqti" hint="Bo‘sh = qoralama (saytda ko‘rinmaydi)">
          <input className="ainput" type="datetime-local" value={f.publishedAt} onChange={set('publishedAt')} />
        </Field>
        <Field label="Tavsif" wide><textarea className="ainput" rows={3} value={f.description} onChange={set('description')} /></Field>
        <Field label="Kadr rasmi" wide><UploadInput value={f.thumbnail} onChange={set('thumbnail')} kind="thumbs" ratio="16/9" /></Field>
        <div className="af"><Toggle checked={f.premium} onChange={set('premium')} label="Faqat Premium uchun" /></div>
        {isNew && (
          <>
            <Field label="Video havolasi (ixtiyoriy)" wide hint="mp4, m3u8, Telegram fayl havolasi yoki embed iframe manzili">
              <input className="ainput" value={f.videoUrl} onChange={set('videoUrl')} placeholder="https://..." />
            </Field>
            <Field label="Ovoz">
              <select className="ainput" value={f.videoAudio} onChange={set('videoAudio')}>{Object.entries(AUDIO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </Field>
            <Field label="Sifat"><input className="ainput" value={f.videoQuality} onChange={set('videoQuality')} placeholder="auto, 1080p, 720p" /></Field>
          </>
        )}
        <button hidden />
      </form>
    </Modal>
  );
}

function BulkModal({ animeId, from, onClose, onSaved }) {
  const [f, setF] = useState({ from, to: from + 11, publishedAt: toLocalInput(new Date().toISOString()), everyDays: 0, duration: 24, urlTemplate: '', audio: 'uzb', quality: 'auto' });
  const [run, busy] = useAction();
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v?.target ? v.target.value : v }));
  const save = async () => {
    const r = await run(() => api('/admin/episodes/bulk', {
      method: 'POST',
      body: { ...f, animeId, from: Number(f.from), to: Number(f.to), everyDays: Number(f.everyDays), duration: Number(f.duration) * 60, publishedAt: fromLocalInput(f.publishedAt) },
    }));
    if (r) onSaved();
  };
  return (
    <Modal title="Ko‘p qism qo‘shish" onClose={onClose} wide footer={<>
      <button className="btn btn--ghost btn--sm" onClick={onClose}>Bekor qilish</button>
      <button className="btn btn--primary btn--sm" onClick={save} disabled={busy}>{busy && <span className="btn__spin" />} Yaratish</button>
    </>}>
      <div className="afields afields--3">
        <Field label="Qaysi qismdan"><input className="ainput" type="number" min="0" value={f.from} onChange={set('from')} /></Field>
        <Field label="Qaysi qismgacha"><input className="ainput" type="number" min="0" value={f.to} onChange={set('to')} /></Field>
        <Field label="Davomiyligi (daqiqa)"><input className="ainput" type="number" min="0" value={f.duration} onChange={set('duration')} /></Field>
        <Field label="Birinchi qism chiqish vaqti" hint="Bo‘sh = hammasi qoralama"><input className="ainput" type="datetime-local" value={f.publishedAt} onChange={set('publishedAt')} /></Field>
        <Field label="Har necha kunda" hint="0 = hammasi bir vaqtda, 7 = haftada bitta"><input className="ainput" type="number" min="0" value={f.everyDays} onChange={set('everyDays')} /></Field>
        <div />
        <Field label="Video havola shabloni (ixtiyoriy)" wide hint="{n} = qism raqami, {nn} = 01, 02…, {nnn} = 001. Masalan: https://cdn.uz/naruto/{nn}.m3u8">
          <input className="ainput" value={f.urlTemplate} onChange={set('urlTemplate')} placeholder="https://cdn.example.com/anime/{nn}/index.m3u8" />
        </Field>
        <Field label="Ovoz">
          <select className="ainput" value={f.audio} onChange={set('audio')}>{Object.entries(AUDIO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Field>
        <Field label="Sifat"><input className="ainput" value={f.quality} onChange={set('quality')} /></Field>
      </div>
      <p className="amuted">Mavjud raqamli qismlar o‘tkazib yuboriladi.</p>
    </Modal>
  );
}

const EMPTY_SRC = { url: '', provider: '', audio: 'uzb', quality: 'auto', sort: 0, active: true, mime: '' };

function SourcesModal({ episodeId, onClose }) {
  const { data, loading, error, reload } = useAdmin('/admin/sources', { episode_id: episodeId });
  const [f, setF] = useState(EMPTY_SRC);
  const [editId, setEditId] = useState(null);
  const [sub, setSub] = useState({ url: '', lang: 'uz', label: 'O‘zbekcha', default: true });
  const [run, busy] = useAction();
  const [ask, confirmNode] = useConfirm();
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v?.target ? v.target.value : v }));
  const setS = (k) => (v) => setSub((s) => ({ ...s, [k]: v?.target ? v.target.value : v }));

  const save = async () => {
    const r = await run(() => api(editId ? `/admin/sources?id=${editId}` : '/admin/sources', { method: editId ? 'PUT' : 'POST', body: { ...f, episodeId } }), 'Manba saqlandi');
    if (r) { setF(EMPTY_SRC); setEditId(null); reload(); }
  };
  const del = async (s) => {
    if (!(await ask('Video manba o‘chirilsinmi?'))) return;
    if (await run(() => api(`/admin/sources?id=${s.id}`, { method: 'DELETE' }))) reload();
  };
  const saveSub = async () => {
    if (await run(() => api('/admin/subtitles', { method: 'POST', body: { ...sub, episodeId } }), 'Subtitr saqlandi')) { setSub({ url: '', lang: 'uz', label: 'O‘zbekcha', default: false }); reload(); }
  };
  const delSub = async (s) => {
    if (await run(() => api(`/admin/subtitles?id=${s.id}`, { method: 'DELETE' }))) reload();
  };

  return (
    <Modal title={data ? `${data.episode.anime} — ${data.episode.number}-qism` : 'Video manbalar'} onClose={onClose} wide>
      {confirmNode}
      {!data ? <StateBox loading={loading} error={error} onRetry={reload} /> : (
        <>
          <h4 className="ah4">Video manbalar</h4>
          <div className="atable-wrap">
            <table className="atable atable--compact">
              <thead><tr><th>Havola</th><th>Turi</th><th>Ovoz</th><th>Sifat</th><th>Faol</th><th /></tr></thead>
              <tbody>
                {data.sources.map((s) => (
                  <tr key={s.id}>
                    <td className="aurl" title={s.url}>{s.url}</td>
                    <td>{s.provider}</td><td>{AUDIO[s.audio]}</td><td>{s.quality}</td>
                    <td>{s.active ? <Icon name="check" size={16} /> : '—'}</td>
                    <td>
                      <div className="aactions">
                        <button className="aicon" onClick={() => { setEditId(s.id); setF({ url: s.url, provider: s.provider, audio: s.audio, quality: s.quality, sort: s.sort, active: s.active, mime: s.mime || '' }); }}><Icon name="edit" size={16} /></button>
                        <button className="aicon aicon--danger" onClick={() => del(s)}><Icon name="trash" size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!data.sources.length && <tr><td colSpan={6} className="aempty">Manba yo‘q — bu qism saytda ochilmaydi.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="asub">
            <h4 className="ah4">{editId ? 'Manbani tahrirlash' : 'Yangi manba'}</h4>
            <div className="afields afields--3">
              <Field label="Havola *" wide hint="mp4 / m3u8 / Telegram file havolasi (bot tokeni brauzerga chiqmaydi) / embed iframe manzili">
                <input className="ainput" value={f.url} onChange={set('url')} placeholder="https://..." />
              </Field>
              <Field label="Turi">
                <select className="ainput" value={f.provider} onChange={set('provider')}>
                  <option value="">Avtomatik aniqlash</option>
                  {Object.entries(PROVIDERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </Field>
              <Field label="Ovoz">
                <select className="ainput" value={f.audio} onChange={set('audio')}>{Object.entries(AUDIO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </Field>
              <Field label="Sifat"><input className="ainput" value={f.quality} onChange={set('quality')} placeholder="auto, 1080p, 720p" /></Field>
              <Field label="Tartib" hint="Kichik = birinchi"><input className="ainput" type="number" min="0" value={f.sort} onChange={set('sort')} /></Field>
              <div className="af"><Toggle checked={f.active} onChange={set('active')} label="Faol" /></div>
            </div>
            <div className="arow">
              <button className="btn btn--primary btn--sm" onClick={save} disabled={busy || !f.url}>{editId ? 'Saqlash' : 'Qo‘shish'}</button>
              {editId && <button className="btn btn--ghost btn--sm" onClick={() => { setEditId(null); setF(EMPTY_SRC); }}>Bekor qilish</button>}
            </div>
          </div>

          {data.subtitlesEnabled && (
            <div className="asub">
              <h4 className="ah4">Subtitrlar (WebVTT)</h4>
              {data.subtitles.map((s) => (
                <div key={s.id} className="aline">
                  <span className="apill">{s.lang}</span> {s.label} {s.default && <small className="amuted">(asosiy)</small>}
                  <span className="aurl">{s.url}</span>
                  <button className="aicon aicon--danger" onClick={() => delSub(s)}><Icon name="trash" size={16} /></button>
                </div>
              ))}
              <div className="afields afields--3">
                <Field label=".vtt fayl" wide><UploadInput value={sub.url} onChange={setS('url')} kind="subtitles" accept=".vtt,text/vtt" preview={false} /></Field>
                <Field label="Til kodi"><input className="ainput" value={sub.lang} onChange={setS('lang')} placeholder="uz, ru, en" /></Field>
                <Field label="Nomi"><input className="ainput" value={sub.label} onChange={setS('label')} /></Field>
                <div className="af"><Toggle checked={sub.default} onChange={setS('default')} label="Asosiy subtitr" /></div>
              </div>
              <button className="btn btn--glass btn--sm" onClick={saveSub} disabled={busy || !sub.url}>Subtitr qo‘shish</button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
