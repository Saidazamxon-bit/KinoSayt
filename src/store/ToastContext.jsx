import { createContext, useCallback, useContext, useRef, useState } from 'react';
import Mascot from '../components/Mascot';

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const id = useRef(0);
  const dismiss = useCallback((tid) => setToasts((t) => t.map((x) => (x.id === tid ? { ...x, leaving: true } : x))), []);
  const push = useCallback(
    ({ title, text, mood = 'happy', tone = 'default', duration = 3200 }) => {
      const tid = ++id.current;
      setToasts((t) => [...t.slice(-2), { id: tid, title, text, mood, tone }]);
      setTimeout(() => dismiss(tid), duration);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== tid)), duration + 400);
    },
    [dismiss],
  );
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.tone} ${t.leaving ? 'is-leaving' : ''}`} onClick={() => dismiss(t.id)}>
            <Mascot mood={t.mood} size={44} className="toast__mascot" />
            <div>
              <strong>{t.title}</strong>
              {t.text && <p>{t.text}</p>}
            </div>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
