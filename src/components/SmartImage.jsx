import { useState } from 'react';
import { img } from '../services/images';

/**
 * TMDB image with fade-in, lazy loading and a designed fallback
 * (title typeset on a brand gradient) if the image is missing or fails.
 */
export default function SmartImage({ path, size = 'w342', srcSet, sizes, alt = '', title, className = '', eager = false, kind = 'poster' }) {
  const [state, setState] = useState(path ? 'loading' : 'error');
  const src = img(path, size);
  return (
    <div className={`smart-img smart-img--${kind} is-${state} ${className}`}>
      {state !== 'error' && src && (
        <img
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          fetchpriority={eager ? 'high' : undefined}
          decoding="async"
          onLoad={() => setState('loaded')}
          onError={() => setState('error')}
        />
      )}
      {state === 'error' && (
        <div className="smart-img__fallback" aria-hidden="true">
          <span className="smart-img__glyph">K</span>
          {title && <span className="smart-img__title">{title}</span>}
        </div>
      )}
    </div>
  );
}
