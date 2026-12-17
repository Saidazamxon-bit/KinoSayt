import Icon from './Icon';

export default function Rating({ value, size = 'sm' }) {
  if (!value) return null;
  return (
    <span className={`rating rating--${size}`} title={`Reyting: ${value}/10`}>
      <Icon name="star" size={size === 'lg' ? 16 : 12} />
      {Number(value).toFixed(1)}
    </span>
  );
}
