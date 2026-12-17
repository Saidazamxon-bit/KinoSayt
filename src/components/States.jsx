import { Link } from 'react-router-dom';
import Mascot from './Mascot';

export function EmptyState({ mood = 'thinking', title, text, action, actionTo, onAction, compact }) {
  return (
    <div className={`empty ${compact ? 'empty--compact' : ''}`}>
      <div className="empty__art">
        <span className="empty__halo" />
        <Mascot mood={mood} size={compact ? 96 : 140} />
      </div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action && actionTo && <Link to={actionTo} className="btn btn--primary">{action}</Link>}
      {action && onAction && <button className="btn btn--primary" onClick={onAction}>{action}</button>}
    </div>
  );
}

export function Loader({ label = 'Yuklanmoqda…', full }) {
  return (
    <div className={`loader ${full ? 'loader--full' : ''}`} role="status">
      <div className="loader__stage">
        <svg className="loader__reel" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="4" />
          <circle cx="50" cy="50" r="44" fill="none" stroke="url(#reelG)" strokeWidth="4" strokeLinecap="round" strokeDasharray="70 210" />
          <defs>
            <linearGradient id="reelG"><stop offset="0" stopColor="#ff3d57" /><stop offset="1" stopColor="#8a5cff" /></linearGradient>
          </defs>
        </svg>
        <Mascot mood="happy" size={72} />
      </div>
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  const offline = error?.status === 0;
  return (
    <EmptyState
      mood="sad"
      title={error?.status === 404 ? 'Bunday sahifa topilmadi' : offline ? 'Internet bilan aloqa yo‘q' : 'Nimadir noto‘g‘ri ketdi'}
      text={error?.status === 404 ? 'Ehtimol, havola eskirgan yoki kontent olib tashlangan.' : 'Iltimos, birozdan so‘ng qayta urinib ko‘ring.'}
      action={onRetry ? 'Qayta urinish' : 'Bosh sahifaga'}
      onAction={onRetry}
      actionTo={onRetry ? undefined : '/'}
    />
  );
}
