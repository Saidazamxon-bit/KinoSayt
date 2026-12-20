// Genre labels. With the site database (`genres` table) these are replaced at start-up by
// applyDbGenres(); otherwise TMDB genre ids → Uzbek labels are used (movie + tv share most ids).
// `export let` keeps the bindings live, so every importer sees the database genres.
const TMDB_GENRES = {
  28: 'Jangari', 12: 'Sarguzasht', 16: 'Animatsiya', 35: 'Komediya', 80: 'Kriminal',
  99: 'Hujjatli', 18: 'Drama', 10751: 'Oilaviy', 14: 'Fantastika', 36: 'Tarixiy',
  27: 'Qo‘rqinchli', 10402: 'Musiqiy', 9648: 'Detektiv', 10749: 'Romantik',
  878: 'Ilmiy-fantastik', 10770: 'TV film', 53: 'Triller', 10752: 'Harbiy', 37: 'Vestern',
  10759: 'Jangari va sarguzasht', 10762: 'Bolalar', 10763: 'Yangiliklar', 10764: 'Reality',
  10765: 'Fantastika', 10766: 'Sovun opera', 10767: 'Tok-shou', 10768: 'Urush va siyosat',
};
const TMDB_FEATURED = [28, 18, 35, 878, 27, 10749, 16, 53];

export let GENRES = { ...TMDB_GENRES };
export let MOVIE_GENRES = [28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 53, 10752, 37];
export let TV_GENRES = [10759, 16, 35, 80, 99, 18, 10751, 10762, 9648, 10765, 10768, 37];
/** true when the catalogue comes from the site database (anime / episodes tables) */
export let DB_CATALOG = false;
let featured = TMDB_FEATURED;

/** list: [{ id, slug, name, count }] from /api/catalog/genres */
export function applyDbGenres(list) {
  DB_CATALOG = true;
  GENRES = Object.fromEntries(list.map((g) => [g.id, g.name]));
  const used = list.filter((g) => g.count > 0);
  const ids = (used.length ? used : list).map((g) => g.id);
  MOVIE_GENRES = ids;
  TV_GENRES = ids;
  featured = ids;
}

export const genreName = (id) => GENRES[id] || '';

/** The most-used genres as [id, name] pairs (navbar, home, search tiles). */
export const featuredGenres = (n = 8) => featured.slice(0, n).filter((id) => GENRES[id]).map((id) => [id, GENRES[id]]);

/** Catalogue link for a genre. */
export const genreLink = (id, kind) => `/browse/${kind || (DB_CATALOG ? 'anime' : 'movie')}?genre=${id}`;

export const COUNTRIES = [
  ['US', 'AQSH'], ['GB', 'Buyuk Britaniya'], ['JP', 'Yaponiya'], ['KR', 'Janubiy Koreya'],
  ['FR', 'Fransiya'], ['DE', 'Germaniya'], ['IN', 'Hindiston'], ['TR', 'Turkiya'],
  ['ES', 'Ispaniya'], ['IT', 'Italiya'], ['CN', 'Xitoy'], ['RU', 'Rossiya'],
  ['CA', 'Kanada'], ['UZ', 'O‘zbekiston'],
];
export const countryName = (iso) => (COUNTRIES.find((c) => c[0] === iso) || [iso, iso])[1];

/** Filters offered instead of "country" when the catalogue is the anime database. */
export const DB_TYPES = [['serial', 'Serial'], ['film', 'Film'], ['ona', 'ONA'], ['ova', 'OVA'], ['special', 'Maxsus']];
export const DB_AUDIO = [['uzb', 'O‘zbekcha ovoz'], ['sub', 'Subtitr']];
export const DB_STATUS = [['ongoing', 'Davom etmoqda'], ['completed', 'Tugallangan'], ['upcoming', 'Tez kunda']];

export const LANG_TO_COUNTRY = { ja: 'JP', ko: 'KR', en: 'US', fr: 'FR', de: 'DE', hi: 'IN', tr: 'TR', es: 'ES', it: 'IT', zh: 'CN', ru: 'RU', uz: 'UZ' };
