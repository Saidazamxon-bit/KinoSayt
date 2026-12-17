// TMDB genre ids → Uzbek labels (movie + tv share most ids)
export const GENRES = {
  28: 'Jangari', 12: 'Sarguzasht', 16: 'Animatsiya', 35: 'Komediya', 80: 'Kriminal',
  99: 'Hujjatli', 18: 'Drama', 10751: 'Oilaviy', 14: 'Fantastika', 36: 'Tarixiy',
  27: 'Qo‘rqinchli', 10402: 'Musiqiy', 9648: 'Detektiv', 10749: 'Romantik',
  878: 'Ilmiy-fantastik', 10770: 'TV film', 53: 'Triller', 10752: 'Harbiy', 37: 'Vestern',
  10759: 'Jangari va sarguzasht', 10762: 'Bolalar', 10763: 'Yangiliklar', 10764: 'Reality',
  10765: 'Fantastika', 10766: 'Sovun opera', 10767: 'Tok-shou', 10768: 'Urush va siyosat',
};

export const MOVIE_GENRES = [28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 53, 10752, 37];
export const TV_GENRES = [10759, 16, 35, 80, 99, 18, 10751, 10762, 9648, 10765, 10768, 37];

export const genreName = (id) => GENRES[id] || '';

export const COUNTRIES = [
  ['US', 'AQSH'], ['GB', 'Buyuk Britaniya'], ['JP', 'Yaponiya'], ['KR', 'Janubiy Koreya'],
  ['FR', 'Fransiya'], ['DE', 'Germaniya'], ['IN', 'Hindiston'], ['TR', 'Turkiya'],
  ['ES', 'Ispaniya'], ['IT', 'Italiya'], ['CN', 'Xitoy'], ['RU', 'Rossiya'],
  ['CA', 'Kanada'], ['UZ', 'O‘zbekiston'],
];
export const countryName = (iso) => (COUNTRIES.find((c) => c[0] === iso) || [iso, iso])[1];

export const LANG_TO_COUNTRY = { ja: 'JP', ko: 'KR', en: 'US', fr: 'FR', de: 'DE', hi: 'IN', tr: 'TR', es: 'ES', it: 'IT', zh: 'CN', ru: 'RU', uz: 'UZ' };
