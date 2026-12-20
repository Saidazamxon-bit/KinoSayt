import { api, backendHealth } from './http';
import { DEMO, demoEpisodes } from '../data/catalog';
import { applyDbGenres, genreName, LANG_TO_COUNTRY } from '../data/genres';

/* ---------------- mode ---------------- */
let modePromise;
/**
 * 'db'   — the site database (anime / episodes tables) through /api/catalog/*
 * 'live' — no catalogue tables, but the PHP proxy has a TMDB key
 * 'demo' — API unreachable: bundled offline catalogue
 */
export function catalogMode() {
  if (!modePromise) {
    modePromise = backendHealth().then(async (h) => {
      if (h.online && h.catalog) {
        try {
          const { genres } = await api('/catalog/genres');
          applyDbGenres(genres || []);
        } catch { applyDbGenres([]); }
        return 'db';
      }
      return h.online && h.tmdb ? 'live' : 'demo';
    });
  }
  return modePromise;
}

const dbCache = new Map();
function dbGet(path, params = {}) {
  const key = path + JSON.stringify(params);
  if (dbCache.has(key)) return dbCache.get(key);
  const p = api(path, { params });
  dbCache.set(key, p);
  p.catch(() => dbCache.delete(key));
  setTimeout(() => dbCache.delete(key), 120000);
  return p;
}

const contentLang = () => localStorage.getItem('kinora:contentLang') || undefined;
const cache = new Map();
async function tmdb(path, params = {}) {
  const key = path + JSON.stringify(params) + (contentLang() || '');
  if (cache.has(key)) return cache.get(key);
  const p = api('/tmdb', { params: { path, language: contentLang(), ...params } });
  cache.set(key, p);
  p.catch(() => cache.delete(key));
  return p;
}

/* ---------------- normalisation ---------------- */
export function normalize(r, forcedType) {
  if (!r) return null;
  const type = forcedType || r.media_type || (r.first_air_date !== undefined || r.name ? 'tv' : 'movie');
  if (type === 'person') return null;
  const date = r.release_date || r.first_air_date || '';
  const countries = r.origin_country?.length
    ? r.origin_country
    : r.production_countries?.map((c) => c.iso_3166_1) || (LANG_TO_COUNTRY[r.original_language] ? [LANG_TO_COUNTRY[r.original_language]] : []);
  return {
    id: r.id,
    type,
    title: r.title || r.name || '',
    originalTitle: r.original_title || r.original_name || '',
    overview: r.overview || '',
    poster: r.poster_path || null,
    backdrop: r.backdrop_path || null,
    rating: Math.round((r.vote_average || 0) * 10) / 10,
    votes: r.vote_count || 0,
    date,
    year: date ? Number(date.slice(0, 4)) : null,
    genreIds: r.genre_ids || r.genres?.map((g) => g.id) || [],
    originalLanguage: r.original_language,
    countries,
    popularity: r.popularity || 0,
    anime: r.original_language === 'ja' && (r.genre_ids || r.genres?.map((g) => g.id) || []).includes(16),
  };
}

const list = (data, type) => (data.results || []).map((r) => normalize(r, type)).filter((m) => m && (m.poster || m.backdrop));

function normalizeDetails(d, type) {
  const base = normalize(d, type);
  const videos = d.videos?.results || [];
  const trailer =
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
    videos.find((v) => v.site === 'YouTube');
  const crew = d.credits?.crew || [];
  const director =
    type === 'movie'
      ? crew.filter((c) => c.job === 'Director').map((c) => c.name).join(', ')
      : (d.created_by || []).map((c) => c.name).join(', ');
  return {
    ...base,
    genres: (d.genres || []).map((g) => ({ id: g.id, name: genreName(g.id) || g.name })),
    runtime: d.runtime || d.episode_run_time?.[0] || null,
    tagline: d.tagline || '',
    status: d.status,
    director,
    cast: (d.credits?.cast || []).slice(0, 18).map((c) => ({ id: c.id, name: c.name, character: c.character, profile: c.profile_path })),
    trailerKey: trailer?.key || null,
    seasons: (d.seasons || [])
      .filter((s) => s.season_number > 0 && s.episode_count > 0)
      .map((s) => ({ number: s.season_number, name: s.name, episodeCount: s.episode_count, poster: s.poster_path, airDate: s.air_date })),
    similar: list(d.recommendations?.results?.length ? d.recommendations : d.similar || {}, type).slice(0, 18),
  };
}

/* ---------------- demo helpers ---------------- */
const demoBy = (fn, sort = 'popularity') => {
  const out = DEMO.filter(fn);
  if (sort === 'rating') out.sort((a, b) => b.rating - a.rating);
  else if (sort === 'date') out.sort((a, b) => b.date.localeCompare(a.date));
  else out.sort((a, b) => b.popularity - a.popularity);
  return out;
};
const demoDetails = (type, id) => {
  const m = DEMO.find((x) => x.id === Number(id) && x.type === type);
  if (!m) return null;
  const similar = DEMO.filter((x) => x !== m && x.genreIds.some((g) => m.genreIds.includes(g)))
    .sort((a, b) => b.genreIds.filter((g) => m.genreIds.includes(g)).length - a.genreIds.filter((g) => m.genreIds.includes(g)).length);
  return { ...m, genres: m.genreIds.map((g) => ({ id: g, name: genreName(g) })), status: 'Released', similar };
};

/* ---------------- public API ---------------- */
const SECTIONS = {
  trending: { live: () => tmdb('/trending/all/week').then((d) => list(d)), demo: () => demoBy(() => true) },
  trendingMovies: { live: () => tmdb('/trending/movie/week').then((d) => list(d, 'movie')), demo: () => demoBy((m) => m.type === 'movie') },
  popularMovies: { live: () => tmdb('/movie/popular').then((d) => list(d, 'movie')), demo: () => demoBy((m) => m.type === 'movie' && !m.anime).reverse() },
  latest: { live: () => tmdb('/movie/now_playing').then((d) => list(d, 'movie')), demo: () => demoBy((m) => m.year >= 2016, 'date') },
  topRated: { live: () => tmdb('/movie/top_rated').then((d) => list(d, 'movie')), demo: () => demoBy((m) => m.type === 'movie', 'rating') },
  anime: {
    live: () => tmdb('/discover/tv', { with_genres: 16, with_original_language: 'ja', sort_by: 'popularity.desc', 'vote_count.gte': 100 }).then((d) => list(d, 'tv')),
    demo: () => demoBy((m) => m.anime),
  },
  tv: { live: () => tmdb('/tv/popular').then((d) => list(d, 'tv')), demo: () => demoBy((m) => m.type === 'tv' && !m.anime) },
  topTv: { live: () => tmdb('/tv/top_rated').then((d) => list(d, 'tv')), demo: () => demoBy((m) => m.type === 'tv', 'rating') },
};

export async function getSection(key) {
  const mode = await catalogMode();
  if (mode === 'db') return (await dbGet('/catalog/section', { key: key === 'trending' ? 'featured' : key })).results;
  const s = SECTIONS[key];
  return mode === 'live' ? s.live() : s.demo();
}

export async function getDetails(type, id) {
  const mode = await catalogMode();
  if (mode === 'db') return dbGet('/catalog/title', { id });
  if (mode === 'demo') {
    const d = demoDetails(type, id);
    if (!d) throw Object.assign(new Error('Topilmadi'), { status: 404 });
    return d;
  }
  const d = await tmdb(`/${type}/${id}`, { append_to_response: 'credits,videos,recommendations,similar' });
  return normalizeDetails(d, type);
}

export async function getSeason(id, number) {
  const mode = await catalogMode();
  if (mode === 'db') return (await dbGet('/catalog/episodes', { id, season: number })).episodes;
  if (mode === 'demo') {
    const show = DEMO.find((x) => x.id === Number(id) && x.type === 'tv');
    return show ? demoEpisodes(show, number) : [];
  }
  const d = await tmdb(`/tv/${id}/season/${number}`);
  return (d.episodes || []).map((e) => ({
    number: e.episode_number,
    name: e.name,
    overview: e.overview,
    still: e.still_path,
    runtime: e.runtime,
    airDate: e.air_date,
    code: `S${String(number).padStart(2, '0')}E${String(e.episode_number).padStart(2, '0')}`,
  }));
}

export async function getRecommendations(seed) {
  const mode = await catalogMode();
  if (!seed) return getSection('topRated');
  if (mode === 'db') {
    const d = await getDetails(seed.type, seed.id).catch(() => null);
    return d?.similar?.length ? d.similar : getSection('topRated');
  }
  if (mode === 'demo') {
    const d = demoDetails(seed.type, seed.id);
    return d ? d.similar : getSection('topRated');
  }
  const d = await tmdb(`/${seed.type}/${seed.id}/recommendations`);
  const r = list(d, seed.type);
  return r.length ? r : getSection('topRated');
}

/** Live search across titles, people (→ their known titles) and genres. */
export async function search(query, { signal } = {}) {
  const q = query.trim();
  if (!q) return { results: [], people: [] };
  const mode = await catalogMode();
  if (mode === 'db') return api('/catalog/search', { params: { q }, signal });
  const lower = q.toLowerCase();
  const genreHits = Object.entries((await import('../data/genres')).GENRES)
    .filter(([, name]) => name.toLowerCase().startsWith(lower))
    .map(([id]) => Number(id));

  if (mode === 'demo') {
    await new Promise((r) => setTimeout(r, 250));
    const results = DEMO.filter(
      (m) =>
        m.title.toLowerCase().includes(lower) ||
        m.originalTitle.toLowerCase().includes(lower) ||
        m.cast.some((c) => c.name.toLowerCase().includes(lower)) ||
        m.director.toLowerCase().includes(lower) ||
        m.genreIds.some((g) => genreHits.includes(g)),
    );
    const people = [...new Set(DEMO.flatMap((m) => m.cast.map((c) => c.name)).filter((n) => n.toLowerCase().includes(lower)))]
      .slice(0, 6)
      .map((name, i) => ({ id: i, name, profile: null, knownFor: DEMO.filter((m) => m.cast.some((c) => c.name === name)).map((m) => m.title).slice(0, 2).join(', ') }));
    return { results, people };
  }

  const d = await api('/tmdb', { params: { path: '/search/multi', query: q, include_adult: 'false', language: contentLang() }, signal });
  const people = (d.results || []).filter((r) => r.media_type === 'person');
  let results = list(d);
  // People: surface their known-for titles so searching by actor works.
  people.slice(0, 3).forEach((p) => (p.known_for || []).forEach((k) => {
    const m = normalize(k);
    if (m && (m.poster || m.backdrop) && !results.some((r) => r.id === m.id && r.type === m.type)) results.push(m);
  }));
  if (genreHits.length && results.length < 8) {
    const g = await tmdb('/discover/movie', { with_genres: genreHits[0], sort_by: 'popularity.desc' });
    results = results.concat(list(g, 'movie'));
  }
  return {
    results,
    people: people.slice(0, 6).map((p) => ({ id: p.id, name: p.name, profile: p.profile_path, knownFor: (p.known_for || []).map((k) => k.title || k.name).slice(0, 2).join(', ') })),
  };
}

/**
 * Browse/filter. kind: movie | tv | anime
 * filters: { genre, country, year, sort: popular|trending|rating|new, page }
 */
export async function discover(kind, filters = {}) {
  const mode = await catalogMode();
  const type = kind === 'movie' ? 'movie' : 'tv';
  const { genre, country, year, sort = 'popular', page = 1 } = filters;

  if (mode === 'db') {
    const { type: kindType, audio, status } = filters;
    return api('/catalog/discover', { params: { kind, genre, year, sort, page, type: kindType, audio, status } });
  }

  if (mode === 'demo') {
    let r = DEMO.filter((m) => (kind === 'anime' ? m.anime : m.type === type && (kind !== 'tv' || !m.anime)));
    if (genre) r = r.filter((m) => m.genreIds.includes(Number(genre)));
    if (country) r = r.filter((m) => m.countries.includes(country));
    if (year) {
      const decade = String(year).endsWith('s');
      const y = Number(String(year).slice(0, 4));
      r = r.filter((m) => (decade ? Math.floor(m.year / 10) * 10 === y : m.year === y));
    }
    r = demoBy((m) => r.includes(m), sort === 'rating' ? 'rating' : sort === 'new' ? 'date' : 'popularity');
    return { results: r, totalPages: 1, page: 1 };
  }

  if (sort === 'trending' && !genre && !country && !year && kind !== 'anime') {
    const d = await tmdb(`/trending/${type}/week`, { page });
    return { results: list(d, type), totalPages: Math.min(d.total_pages || 1, 20), page };
  }
  const params = { page, 'vote_count.gte': sort === 'rating' ? 300 : 20, include_adult: 'false' };
  params.sort_by = { popular: 'popularity.desc', trending: 'popularity.desc', rating: 'vote_average.desc', new: type === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc' }[sort];
  const genres = [];
  if (kind === 'anime') { genres.push(16); params.with_original_language = 'ja'; }
  if (genre) genres.push(genre);
  if (genres.length) params.with_genres = genres.join(',');
  if (country) params.with_origin_country = country;
  if (year) {
    const decade = String(year).endsWith('s');
    const from = decade ? Number(String(year).slice(0, 4)) : Number(year);
    const to = decade ? from + 9 : from;
    const f = type === 'movie' ? 'primary_release_date' : 'first_air_date';
    params[`${f}.gte`] = `${from}-01-01`;
    params[`${f}.lte`] = `${to}-12-31`;
  }
  if (sort === 'new') params[`${type === 'movie' ? 'primary_release_date' : 'first_air_date'}.lte`] ||= new Date().toISOString().slice(0, 10);
  const d = await tmdb(`/discover/${type}`, params);
  return { results: list(d, type), totalPages: Math.min(d.total_pages || 1, 50), page };
}

export function getVideoSources(type, id, season, episode) {
  return api('/video', { params: { type, id, season, episode } });
}

/**
 * Release schedule for the next 7 days.
 * Live: currently airing shows + their next_episode_to_air. Demo: a weekly rota.
 * Returns [{ date: 'YYYY-MM-DD', items: [{ media, season, episode, name }] }]
 */
export async function getSchedule() {
  const mode = await catalogMode();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // local calendar dates (toISOString would shift them by the UTC offset, e.g. a day back in Tashkent)
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    return { date: key(d), weekday: d.getDay(), items: [] };
  });

  if (mode === 'db') {
    const { items } = await api('/catalog/schedule');
    items.forEach((it) => {
      const at = new Date(it.at);
      const day = days.find((d) => d.date === key(at));
      if (day) day.items.push({ ...it, time: at.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }) });
    });
    return days;
  }

  if (mode === 'demo') {
    DEMO.filter((m) => m.type === 'tv').forEach((m, i) => {
      const day = days[i % 7];
      const s = m.seasons[m.seasons.length - 1];
      day.items.push({ media: m, season: s.number, episode: Math.max(1, s.episodeCount - (i % 3)), name: '' });
    });
    return days;
  }

  const [airing, anime] = await Promise.all([
    tmdb('/tv/on_the_air'),
    tmdb('/discover/tv', { with_genres: 16, with_original_language: 'ja', sort_by: 'popularity.desc', 'air_date.gte': days[0].date, 'air_date.lte': days[6].date }),
  ]);
  const shows = [...(anime.results || []).slice(0, 12), ...(airing.results || []).slice(0, 16)];
  const seen = new Set();
  const details = await Promise.all(
    shows.filter((s) => !seen.has(s.id) && seen.add(s.id)).map((s) => tmdb(`/tv/${s.id}`).catch(() => null)),
  );
  details.forEach((d) => {
    const ep = d?.next_episode_to_air;
    if (!ep?.air_date) return;
    const day = days.find((x) => x.date === ep.air_date);
    if (day) day.items.push({ media: normalize(d, 'tv'), season: ep.season_number, episode: ep.episode_number, name: ep.name });
  });
  return days;
}
