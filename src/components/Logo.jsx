import { Link } from 'react-router-dom';

/** Kinora mark: a "K" whose arms form a play-arrow, with a small star — the "spotlight". */
export function LogoMark({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="kmark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f2792b" />
          <stop offset="1" stopColor="#d9481c" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#121a20" />
      <rect x="0.5" y="0.5" width="63" height="63" rx="15.5" fill="none" stroke="rgba(255,255,255,.08)" />
      <path d="M20 14h6v15.5L39.5 14H48L33.6 30.4 49 50h-8.6L29.8 36.2 26 40.4V50h-6z" fill="url(#kmark)" />
      <circle cx="47" cy="17" r="3.2" fill="#f3efe9" />
    </svg>
  );
}

export default function Logo({ compact = false }) {
  return (
    <Link to="/" className="logo" aria-label="Kinora — bosh sahifa">
      <LogoMark size={compact ? 30 : 34} />
      {!compact && (
        <span className="logo__word">
          kinora<span className="logo__dot">.</span>
        </span>
      )}
    </Link>
  );
}
