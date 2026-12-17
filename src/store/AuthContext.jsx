import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError, backendHealth, tokenStore } from '../services/http';

/**
 * Authentication.
 * - server mode: PHP API + MySQL, bearer token sessions.
 * - local mode: used automatically when the API/database is not reachable
 *   (static hosting / frontend-only development). Accounts live in localStorage.
 */
const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

const ACCOUNTS = 'kinora:accounts';
const LOCAL_SESSION = 'kinora:localSession';

async function hash(text) {
  if (window.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 0;
  for (const c of text) h = (Math.imul(31, h) + c.charCodeAt(0)) | 0;
  return String(h);
}
const readAccounts = () => JSON.parse(localStorage.getItem(ACCOUNTS) || '[]');
const writeAccounts = (a) => localStorage.setItem(ACCOUNTS, JSON.stringify(a));
const strip = ({ passwordHash, salt, ...u }) => u;

function validate({ name, email, password }, registering) {
  if (registering && (!name || name.trim().length < 2)) throw new ApiError('Ism kamida 2 belgidan iborat bo‘lsin', 422, { field: 'name' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) throw new ApiError('Email manzili noto‘g‘ri', 422, { field: 'email' });
  if (!password || password.length < 8) throw new ApiError('Parol kamida 8 belgidan iborat bo‘lsin', 422, { field: 'password' });
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState(null); // 'server' | 'local'
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const h = await backendHealth();
      if (h.online && h.db) {
        setMode('server');
        if (tokenStore.get()) {
          try {
            const { user } = await api('/auth/me');
            setUser(user);
          } catch (e) {
            if (e.status === 401) tokenStore.set(null);
          }
        }
      } else {
        setMode('local');
        const id = localStorage.getItem(LOCAL_SESSION);
        const acc = readAccounts().find((a) => String(a.id) === id);
        if (acc) setUser(strip(acc));
      }
      setReady(true);
    })();
  }, []);

  const login = useCallback(async ({ email, password }) => {
    email = (email || '').trim().toLowerCase();
    if (mode === 'server') {
      const r = await api('/auth/login', { method: 'POST', body: { email, password } });
      tokenStore.set(r.token);
      setUser(r.user);
      return r.user;
    }
    validate({ email, password });
    const acc = readAccounts().find((a) => a.email === email);
    if (!acc || acc.passwordHash !== (await hash(acc.salt + password))) throw new ApiError('Email yoki parol noto‘g‘ri', 401);
    localStorage.setItem(LOCAL_SESSION, String(acc.id));
    setUser(strip(acc));
    return strip(acc);
  }, [mode]);

  const register = useCallback(async ({ name, email, password }) => {
    email = (email || '').trim().toLowerCase();
    if (mode === 'server') {
      const r = await api('/auth/register', { method: 'POST', body: { name, email, password } });
      tokenStore.set(r.token);
      setUser(r.user);
      return r.user;
    }
    validate({ name, email, password }, true);
    const all = readAccounts();
    if (all.some((a) => a.email === email)) throw new ApiError('Bu email bilan hisob allaqachon mavjud', 409, { field: 'email' });
    const salt = Math.random().toString(36).slice(2);
    const acc = {
      id: Date.now(), name: name.trim(), email, avatar: 'crimson', bio: '', country: '', language: 'en-US',
      createdAt: new Date().toISOString(), salt, passwordHash: await hash(salt + password),
    };
    writeAccounts([...all, acc]);
    localStorage.setItem(LOCAL_SESSION, String(acc.id));
    setUser(strip(acc));
    return strip(acc);
  }, [mode]);

  const logout = useCallback(async () => {
    if (mode === 'server') {
      await api('/auth/logout', { method: 'POST' }).catch(() => {});
      tokenStore.set(null);
    } else localStorage.removeItem(LOCAL_SESSION);
    setUser(null);
  }, [mode]);

  const updateProfile = useCallback(async (patch) => {
    if (mode === 'server') {
      const r = await api('/user/profile', { method: 'PUT', body: patch });
      setUser(r.user);
      return r.user;
    }
    if (patch.name !== undefined && patch.name.trim().length < 2) throw new ApiError('Ism kamida 2 belgidan iborat bo‘lsin', 422, { field: 'name' });
    const all = readAccounts().map((a) => (a.id === user.id ? { ...a, ...patch } : a));
    writeAccounts(all);
    const next = strip(all.find((a) => a.id === user.id));
    setUser(next);
    return next;
  }, [mode, user]);

  const changePassword = useCallback(async ({ current, next }) => {
    if (mode === 'server') return api('/user/password', { method: 'PUT', body: { current, next } });
    const all = readAccounts();
    const acc = all.find((a) => a.id === user.id);
    if (acc.passwordHash !== (await hash(acc.salt + current))) throw new ApiError('Joriy parol noto‘g‘ri', 422, { field: 'current' });
    if (!next || next.length < 8) throw new ApiError('Yangi parol kamida 8 belgidan iborat bo‘lsin', 422, { field: 'next' });
    acc.passwordHash = await hash(acc.salt + next);
    writeAccounts(all);
    return { ok: true };
  }, [mode, user]);

  const value = useMemo(
    () => ({ user, mode, ready, login, register, logout, updateProfile, changePassword }),
    [user, mode, ready, login, register, logout, updateProfile, changePassword],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
