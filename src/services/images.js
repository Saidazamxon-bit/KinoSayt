const BASE = 'https://image.tmdb.org/t/p/';

/** sizes: poster w185 w342 w500 w780 | backdrop w300 w780 w1280 original | profile w185 h632 */
export function img(path, size = 'w342') {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return BASE + size + path;
}

export const posterSet = (path) =>
  path ? `${img(path, 'w185')} 185w, ${img(path, 'w342')} 342w, ${img(path, 'w500')} 500w` : undefined;

export const backdropSet = (path) =>
  path ? `${img(path, 'w780')} 780w, ${img(path, 'w1280')} 1280w, ${img(path, 'original')} 1920w` : undefined;
