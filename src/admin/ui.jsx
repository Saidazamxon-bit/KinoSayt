import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../services/http';
import Icon from '../components/Icon';
import { useToast } from '../store/ToastContext';

/** GET an admin endpoint; reload() refetches. */
export function useAdmin(path, params) {
  const key = path + JSON.stringify(params || {});
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return undefined;
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    api(path, { params, signal: ctrl.signal })
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((e) => e.name !== 'AbortError' && setState({ data: null, loading: false, error: e }));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

/** Runs a write call with a toast on success / error. Returns the response or null. */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (fn, okText) => {
    setBusy(true);
    try {
      const r = await fn();
      if (okText) toast({ title: okText, tone: 'success' });
      return r ?? true;
    } catch (e) {
      toast({ title: 'Xatolik', text: e.message, mood: 'sad', tone: 'error', duration: 5000 });
      return null;
    } finally {
      setBusy(false);
    }
  }, [toast]);
  return [run, busy];
}

export function Field({ label, hint, children, wide, error }) {
  return (
    <label className={`af ${wide ? 'af--wide' : ''} ${error ? 'af--error' : ''}`}>
      <span className="af__label">{label}</span>
      {children}
      {(error || hint) && <small className="af__hint">{error || hint}</small>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <label className={`atoggle ${checked ? 'is-on' : ''} ${disabled ? 'is-disabled' : ''}`}>
      <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="atoggle__track"><span /></span>
      {label && <span>{label}</span>}
    </label>
  );
}

export function Modal({ title, onClose, children, footer, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return createPortal(
    <div className="amodal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`amodal__box ${wide ? 'amodal__box--wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="amodal__head">
          <h3>{title}</h3>
          <button className="aicon" onClick={onClose} aria-label="Yopish"><Icon name="close" size={18} /></button>
        </header>
        <div className="amodal__body">{children}</div>
        {footer && <footer className="amodal__foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

/** confirm() replacement: const ask = useConfirm(); if (await ask('...')) ... */
export function useConfirm() {
  const [q, setQ] = useState(null);
  const ask = useCallback((text, danger = true) => new Promise((resolve) => setQ({ text, danger, resolve })), []);
  const close = (v) => { q?.resolve(v); setQ(null); };
  const node = q && (
    <Modal title="Tasdiqlang" onClose={() => close(false)} footer={<>
      <button className="btn btn--ghost btn--sm" onClick={() => close(false)}>Bekor qilish</button>
      <button className={`btn btn--sm ${q.danger ? 'btn--danger' : 'btn--primary'}`} onClick={() => close(true)} autoFocus>Ha, davom etish</button>
    </>}>
      <p className="amuted">{q.text}</p>
    </Modal>
  );
  return [ask, node];
}

export function Pager({ page, pages, onPage, total }) {
  if (!pages || pages <= 1) return total != null ? <div className="apager"><span className="amuted">Jami: {total}</span></div> : null;
  return (
    <div className="apager">
      <span className="amuted">Jami: {total}</span>
      <button className="btn btn--ghost btn--sm" disabled={page <= 1} onClick={() => onPage(page - 1)}><Icon name="chevronLeft" size={16} /></button>
      <span>{page} / {pages}</span>
      <button className="btn btn--ghost btn--sm" disabled={page >= pages} onClick={() => onPage(page + 1)}><Icon name="chevronRight" size={16} /></button>
    </div>
  );
}

/** Image/file field: paste a URL or upload a file to /api/admin/upload. value = stored path or URL. */
export function UploadInput({ value, onChange, kind = 'posters', accept = 'image/*', preview = true, previewUrl, ratio = '2/3' }) {
  const ref = useRef(null);
  const [run, busy] = useAction();
  const [localUrl, setLocalUrl] = useState(null);
  const upload = async (file) => {
    if (!file) return;
    const form = new FormData();
    form.append('kind', kind);
    form.append('file', file);
    const r = await run(() => api('/admin/upload', { method: 'POST', form }), 'Fayl yuklandi');
    if (r?.path) {
      onChange(r.path);
      setLocalUrl(r.url);
    }
  };
  const shown = localUrl && value && localUrl.endsWith(value.split('/').pop()) ? localUrl : (previewUrl || (/^(https?:)?\/\//.test(value || '') || (value || '').startsWith('/') ? value : value ? `/${value}` : null));
  return (
    <div className="aupload">
      {preview && (
        <div className="aupload__preview" style={{ aspectRatio: ratio }}>
          {shown ? <img src={shown} alt="" onError={(e) => { e.currentTarget.style.opacity = 0.2; }} /> : <Icon name="film" size={28} />}
        </div>
      )}
      <div className="aupload__side">
        <input className="ainput" value={value || ''} onChange={(e) => { setLocalUrl(null); onChange(e.target.value); }} placeholder="https://... yoki uploads/..." />
        <div className="arow">
          <button type="button" className="btn btn--glass btn--sm" onClick={() => ref.current?.click()} disabled={busy}>
            {busy ? <span className="btn__spin" /> : <Icon name="plus" size={16} />} Fayl yuklash
          </button>
          {value && <button type="button" className="btn btn--ghost btn--sm" onClick={() => { onChange(''); setLocalUrl(null); }}>Tozalash</button>}
        </div>
        <input ref={ref} type="file" accept={accept} hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
    </div>
  );
}

export const fmtDate = (iso, withTime = true) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('uz-UZ', { year: 'numeric', month: '2-digit', day: '2-digit', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) });
};

/** ISO -> value for <input type="datetime-local"> in the browser's timezone */
export const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** datetime-local value -> ISO with timezone (server stores UTC) */
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : '');

export const fmtNum = (n) => (n ?? 0).toLocaleString('uz-UZ');

export function StateBox({ loading, error, onRetry }) {
  if (loading) return <div className="astate"><span className="btn__spin" /> Yuklanmoqda…</div>;
  if (error) return <div className="astate astate--error">{error.message} {onRetry && <button className="btn btn--ghost btn--sm" onClick={onRetry}>Qayta urinish</button>}</div>;
  return null;
}
