import Mascot from './Mascot';

export const AVATARS = {
  crimson: ['#f2792b', '#7a1f4d'],
  violet: ['#f2a65a', '#2f1f6b'],
  ocean: ['#2fb4ff', '#173d7a'],
  mint: ['#3ddc97', '#135449'],
  amber: ['#ffc94d', '#8a3d12'],
  kiko: ['#2b2450', '#121426'],
};

export default function Avatar({ user, size = 36, className = '' }) {
  const key = user?.avatar && AVATARS[user.avatar] ? user.avatar : 'crimson';
  const [a, b] = AVATARS[key];
  const initials = (user?.name || '?').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span className={`avatar ${className}`} style={{ width: size, height: size, background: `linear-gradient(140deg, ${a}, ${b})`, fontSize: size * 0.38 }}>
      {key === 'kiko' ? <Mascot mood="happy" size={size * 1.25} animated={false} className="avatar__kiko" /> : initials}
    </span>
  );
}
