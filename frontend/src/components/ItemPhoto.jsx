import { useEffect, useState } from 'react';
import { displayPhoto, fallbackPhoto } from '../lib/samplePhotos.js';
import SampleBadge from './SampleBadge.jsx';

/**
 * An item's photo with graceful fallbacks: its own photo, then (if that is
 * missing or fails to load) a sample product photo for its category or
 * title, then a neutral real photo. Stand-ins always carry the "Sample
 * photo, not the actual item" badge. Renders nothing for documents.
 */
export default function ItemPhoto({ item, className = '', badgeClassName, loading = 'lazy' }) {
  const [photo, setPhoto] = useState(() => displayPhoto(item));
  useEffect(() => { setPhoto(displayPhoto(item)); }, [item?.id, item?.image_url, item?.category, item?.title]);

  if (!photo) return null;
  return (
    <>
      <img
        key={photo.src}
        src={photo.src}
        alt=""
        loading={loading}
        decoding="async"
        className={className}
        onError={() => setPhoto(fallbackPhoto(item, photo.src))}
      />
      {photo.sample && <SampleBadge className={badgeClassName} />}
    </>
  );
}
