const TOKEN_KEY = 'kinora:token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)),
};

export class ApiError extends Error {
  constructor(message, status, data = {}) {
    super(message);
    this.status = status;
    this.data = data;
    this.field = data.field;
  }
}

export async function api(path, { method = 'GET', body, params, signal } = {}) {
  const url = new URL('/api' + path, window.location.origin);
  if (params) Object.entries(params).forEach(([k, v]) => v !== undefined && v !== '' && v !== null && url.searchParams.set(k, v));
  const headers = { Accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined, signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError('Server bilan aloqa yo‘q', 0, { code: 'offline' });
  }
  const type = res.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await res.json().catch(() => ({})) : {};
  if (!type.includes('application/json')) throw new ApiError('Server javobi noto‘g‘ri', res.status, { code: 'bad_response' });
  if (!res.ok) throw new ApiError(data.error || 'Xatolik yuz berdi', res.status, data);
  return data;
}

let healthPromise;
/** Resolves to { online, db, catalog, titles, tmdb } once per page load. */
export function backendHealth() {
  if (!healthPromise) {
    healthPromise = api('/health')
      .then((d) => ({ online: true, db: !!d.db, catalog: !!d.catalog, titles: d.titles || 0, tmdb: !!d.tmdb }))
      .catch(() => ({ online: false, db: false, catalog: false, titles: 0, tmdb: false }));
  }
  return healthPromise;
}
