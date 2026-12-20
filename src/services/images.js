const BASE = 'https://image.tmdb.org/t/p/';

/** sizes: poster w185 w342 w500 w780 | backdrop w300 w780 w1280 original | profile w185 h632 */
// '/uploads/...' comes from our own backend (MEDIA_BASE_URL=/), not from TMDB
const isAbsolute = (p) => /^(https?:)?\/\//i.test(p) || p.startsWith('data:') || p.startsWith('blob:') || p.startsWith('/uploads/');

/** TMDB paths get a size prefix; absolute URLs (from the database) are used as they are. */
export function img(path, size = 'w342') {
  if (!path) return null;
  if (isAbsolute(path)) return path;
  return BASE + size + path;
}

export const posterSet = (path) =>
  path && !isAbsolute(path) ? `${img(path, 'w185')} 185w, ${img(path, 'w342')} 342w, ${img(path, 'w500')} 500w` : undefined;

export const backdropSet = (path) =>
  path && !isAbsolute(path) ? `${img(path, 'w780')} 780w, ${img(path, 'w1280')} 1280w, ${img(path, 'original')} 1920w` : undefined;
