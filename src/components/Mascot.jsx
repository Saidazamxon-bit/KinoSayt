/**
 * "Kiko" — Kinora's mascot. A chibi film-buff girl with a violet bob,
 * crimson inner-tipped hair and her signature clapperboard hair clip.
 * moods: happy | wave | sad | surprised | sleepy | love | thinking | wink | search
 */
const SKIN = '#ffe4d6';
const HAIR = '#1c2836';
const HAIR_HI = '#3a5068';
const ACCENT = '#f2792b';

function Eyes({ mood }) {
  if (mood === 'sleepy')
    return (
      <g stroke="#1c2836" strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M40 58q6 4 12 0" />
        <path d="M68 58q6 4 12 0" />
      </g>
    );
  if (mood === 'love')
    return (
      <g fill={ACCENT}>
        <path d="M46 63s-8-5-8-10a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5-8 10-8 10Z" />
        <path d="M74 63s-8-5-8-10a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5-8 10-8 10Z" />
      </g>
    );
  const small = mood === 'surprised';
  const eye = (cx, wink) =>
    wink ? (
      <path d={`M${cx - 6} 57q6 -5 12 0`} stroke="#1c2836" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    ) : (
      <g className="kiko__eye" style={{ transformOrigin: `${cx}px 56px` }}>
        <ellipse cx={cx} cy="56" rx="7" ry="8.6" fill="#1c1838" />
        <ellipse cx={cx} cy="57.2" rx={small ? 3.2 : 5.6} ry={small ? 3.6 : 6.8} fill="url(#kikoIris)" />
        <circle cx={cx - 2.4} cy="52.6" r="2.6" fill="#fff" />
        <circle cx={cx + 2.6} cy="60" r="1.2" fill="#fff" opacity=".85" />
      </g>
    );
  return (
    <g>
      {eye(46)}
      {eye(74, mood === 'wink')}
    </g>
  );
}

function Brows({ mood }) {
  const d = {
    sad: ['M39 45q6-4 12 0', 'M69 45q6-4 12 0', 'rotate(-12 45 45)', 'rotate(12 75 45)'],
    surprised: ['M39 42q7-4 13 0', 'M68 42q7-4 13 0'],
    thinking: ['M39 46q6-2 12 0', 'M68 43q7-3 13 1'],
  }[mood];
  if (!d) return null;
  return (
    <g stroke={HAIR} strokeWidth="2.2" strokeLinecap="round" fill="none">
      <path d={d[0]} transform={d[2]} />
      <path d={d[1]} transform={d[3]} />
    </g>
  );
}

function Mouth({ mood }) {
  const s = { stroke: '#7a2232', strokeWidth: 2.2, strokeLinecap: 'round', fill: 'none' };
  switch (mood) {
    case 'sad':
      return <path d="M54 75q6-4 12 0" {...s} />;
    case 'surprised':
      return <ellipse cx="60" cy="74" rx="3.6" ry="4.4" fill="#7a2232" />;
    case 'sleepy':
      return <ellipse cx="60" cy="74" rx="2.6" ry="1.8" fill="#7a2232" opacity=".8" />;
    case 'thinking':
      return <path d="M55 74q4 1 9-1" {...s} />;
    case 'search':
      return <path d="M56 73q4 3 8 0" {...s} />;
    default:
      return (
        <g>
          <path d="M53.5 71.5q6.5 8 13 0Z" fill="#7a2232" />
          <path d="M56 74.6q4 2.6 8 0" fill="#ff8e9e" />
        </g>
      );
  }
}

export default function Mascot({ mood = 'happy', size = 120, className = '', animated = true, title }) {
  const wave = mood === 'wave';
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={`kiko ${animated ? 'kiko--anim' : ''} kiko--${mood} ${className}`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : 'true'}
    >
      <defs>
        <linearGradient id="kikoIris" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a240c" />
          <stop offset=".6" stopColor="#e2702a" />
          <stop offset="1" stopColor="#ffd29c" />
        </linearGradient>
        <linearGradient id="kikoHood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#262b40" />
          <stop offset="1" stopColor="#171a28" />
        </linearGradient>
        <radialGradient id="kikoShadow">
          <stop offset="0" stopColor="#000" stopOpacity=".45" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="60" cy="116" rx="30" ry="4" fill="url(#kikoShadow)" className="kiko__shadow" />

      <g className="kiko__body">
        {/* back hair */}
        <path d="M24 56c0-24 16-38 36-38s36 14 36 38c0 14-3 24-7 30H31c-4-6-7-16-7-30Z" fill={HAIR} />
        <path d="M31 86c-2-4-3-8-3-12l6 6zM89 86c2-4 3-8 3-12l-6 6z" fill={ACCENT} />

        {/* hoodie */}
        <path d="M30 118c0-18 12-30 30-30s30 12 30 30Z" fill="url(#kikoHood)" />
        <path d="M44 92c4 6 10 9 16 9s12-3 16-9" fill="none" stroke="#3a4060" strokeWidth="2" />
        <path d="M53 99v10M67 99v10" stroke={ACCENT} strokeWidth="2" strokeLinecap="round" />
        <circle cx="53" cy="110" r="1.8" fill={ACCENT} />
        <circle cx="67" cy="110" r="1.8" fill={ACCENT} />
        <path d="M58 106h4l-2 3.4z" fill="#ffd36b" opacity=".9" />

        {/* neck + face */}
        <rect x="53" y="80" width="14" height="10" rx="5" fill="#f3cbb9" />
        <path d="M30 54c0-19 13-30 30-30s30 11 30 30c0 17-12 30-30 30S30 71 30 54Z" fill={SKIN} />
        <ellipse cx="40" cy="68" rx="5" ry="3" fill="#ff8aa0" opacity=".45" />
        <ellipse cx="80" cy="68" rx="5" ry="3" fill="#ff8aa0" opacity=".45" />

        <Eyes mood={mood} />
        <Brows mood={mood} />
        <Mouth mood={mood} />

        {/* bangs */}
        <path
          d="M27 52c2-20 15-32 33-32s31 12 33 32c-5-3-9-8-11-14-3 6-9 10-16 11 2-4 3-8 2-12-5 7-13 11-22 12 2-3 3-6 3-9-6 5-13 9-22 12Z"
          fill={HAIR}
        />
        <path d="M44 27c6-3 14-4 20-2" stroke={HAIR_HI} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        {/* side locks */}
        <path d="M28 50c-2 10-1 20 3 28 2-8 3-17 3-26z" fill={HAIR} />
        <path d="M92 50c2 10 1 20-3 28-2-8-3-17-3-26z" fill={HAIR} />

        {/* clapperboard clip */}
        <g transform="rotate(-14 86 30)" className="kiko__clip">
          <rect x="76" y="26" width="20" height="11" rx="2" fill="#11131d" />
          <rect x="76" y="21" width="20" height="5.4" rx="1.4" fill="#f4f5fa" />
          <path d="M80 21l-2.6 5.4M86 21l-2.6 5.4M92 21l-2.6 5.4" stroke="#11131d" strokeWidth="2.2" />
          <circle cx="86" cy="31.5" r="2" fill={ACCENT} />
        </g>

        {/* extras by mood */}
        {wave && (
          <g className="kiko__hand">
            <path d="M88 100c6-6 10-14 12-22" stroke="#262b40" strokeWidth="9" strokeLinecap="round" fill="none" />
            <circle cx="100" cy="76" r="6" fill={SKIN} />
          </g>
        )}
        {mood === 'thinking' && <circle cx="70" cy="88" r="5.5" fill={SKIN} stroke="#e9c2b1" />}
        {mood === 'sad' && <path d="M80 62c0 3 2 5 2 7a2 2 0 0 1-4 0c0-2 2-4 2-7Z" fill="#7cc7ff" className="kiko__tear" />}
        {mood === 'search' && (
          <g className="kiko__lens">
            <circle cx="92" cy="84" r="9" fill="rgba(138,92,255,.18)" stroke="#d5d9e6" strokeWidth="3" />
            <path d="M85 91l-7 8" stroke="#d5d9e6" strokeWidth="4" strokeLinecap="round" />
          </g>
        )}
      </g>

      {mood === 'sleepy' && (
        <g className="kiko__z" fill="#9fb3c4" fontFamily="inherit" fontWeight="700">
          <text x="94" y="30" fontSize="12">z</text>
          <text x="102" y="20" fontSize="9">z</text>
        </g>
      )}
      {(mood === 'love' || mood === 'happy') && (
        <g className="kiko__sparkle" fill="#ffd36b">
          <path d="M14 30c.6 3.5 1.6 4.5 5 5-3.4.5-4.4 1.5-5 5-.6-3.5-1.6-4.5-5-5 3.4-.5 4.4-1.5 5-5Z" />
        </g>
      )}
      {mood === 'surprised' && (
        <g stroke="#ffd36b" strokeWidth="2.2" strokeLinecap="round">
          <path d="M16 24l5 5M12 36h6M24 16l2 6" />
        </g>
      )}
    </svg>
  );
}
