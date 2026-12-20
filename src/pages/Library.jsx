import { useMemo, useState } from 'react';
import MediaCard from '../components/MediaCard';
import Icon from '../components/Icon';
import { EmptyState } from '../components/States';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useLibrary } from '../store/LibraryContext';
import { useAuth } from '../store/AuthContext';
import { Link } from 'react-router-dom';
import { DB_CATALOG } from '../data/genres';

const CONF = {
  favorites: { title: 'Sevimlilar', icon: 'heart', mood: 'love', empty: 'Sevimlilar hali bo‘sh', text: 'Yoqqan filmlaringizdagi ♥ tugmasini bosing — ular shu yerda saqlanadi.' },
  watchlist: { title: 'Ko‘raman ro‘yxati', icon: 'bookmark', mood: 'thinking', empty: 'Ro‘yxatingiz bo‘sh', text: 'Keyinroq ko‘rmoqchi bo‘lgan filmlarni + tugmasi orqali qo‘shing.' },
};
const SORTS = { added: 'Qo‘shilgan sana', rating: 'Reyting', title: 'Nomi', year: 'Yil' };

export function LibraryGrid({ list }) {
  const lib = useLibrary();
  const [sort, setSort] = useState('added');
  const [type, setType] = useState('all');
  const c = CONF[list];
  const items = useMemo(() => {
    let r = lib[list].filter((m) => type === 'all' || m.type === type);
    if (sort === 'rating') r = [...r].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    if (sort === 'title') r = [...r].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'year') r = [...r].sort((a, b) => (b.year || 0) - (a.year || 0));
    return r;
  }, [lib, list, sort, type]);

  if (!lib[list].length) return <EmptyState mood={c.mood} title={c.empty} text={c.text} action="Katalogni ko‘rish" actionTo={DB_CATALOG ? '/browse/anime' : '/browse/movie'} />;
  return (
    <>
      <div className="libbar">
        <div className="browse__sorts">
          {[['all', 'Barchasi'], ['movie', 'Filmlar'], ['tv', 'Seriallar']].map(([v, l]) => (
            <button key={v} className={`sortbtn ${type === v ? 'is-active' : ''}`} onClick={() => setType(v)}>{l}</button>
          ))}
        </div>
        <label className="fselect">
          <Icon name="filter" size={16} />
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Saralash">
            {Object.entries(SORTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <Icon name="chevronDown" size={14} />
        </label>
      </div>
      <div className="grid">{items.map((m) => <MediaCard key={m.type + m.id} media={{ genreIds: [], ...m }} />)}</div>
    </>
  );
}

export default function Library({ list }) {
  const c = CONF[list];
  const lib = useLibrary();
  const { user } = useAuth();
  useDocumentTitle(c.title);
  return (
    <div className="page page--padded container">
      <header className="pagehead">
        <span className="pagehead__icon"><Icon name={c.icon} size={22} /></span>
        <div>
          <h1>{c.title}</h1>
          <p>{lib[list].length} ta kontent{!user && <> · <Link to="/login" className="link">Kiring</Link>, shunda ro‘yxatingiz barcha qurilmalarda saqlanadi</>}</p>
        </div>
      </header>
      <LibraryGrid list={list} />
    </div>
  );
}
