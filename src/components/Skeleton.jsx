export function Skeleton({ w, h, r, className = '', style }) {
  return <span className={`skeleton ${className}`} style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

export function CardSkeleton({ landscape }) {
  return (
    <div className={`card-skel ${landscape ? 'card-skel--wide' : ''}`}>
      <Skeleton className="card-skel__img" />
      <Skeleton w="72%" h={12} r={4} />
      <Skeleton w="40%" h={10} r={4} />
    </div>
  );
}
