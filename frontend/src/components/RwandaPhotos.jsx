import { useState } from 'react';
import { useLanguage } from '../services/language.jsx';

// Each candidate lists where its photo may live, tried in order. The
// community shots go straight in public/images/; the older layout kept
// everything under public/images/community/ and is still supported.
const CANDIDATES = [
  { file: 'kigali.jpg', caption: 'Kigali', srcs: ['/images/community/kigali.jpg'] },
  { file: 'nyabugogo.jpg', caption: 'Nyabugogo', srcs: ['/images/community/nyabugogo.jpg'] },
  { file: 'market.jpg', caption: 'Local market', srcs: ['/images/community/market.jpg'] },
  ...[1, 2, 3].map((n) => ({
    file: `community-${n}.jpg`,
    caption: 'Community',
    srcs: [`/images/community-${n}.jpg`, `/images/community/community-${n}.jpg`],
  })),
];

export default function RwandaPhotos() {
  const { t } = useLanguage();
  // file -> how many of its srcs have failed so far
  const [failed, setFailed] = useState({});

  const visible = CANDIDATES.filter((c) => (failed[c.file] || 0) < c.srcs.length);
  if (visible.length === 0) return null;

  return (
    <section className="border-t border-line">
      <div className="max-w-6xl mx-auto px-6 py-10">
        <h2 className="text-3xl font-extrabold mb-1">{t('rwanda_photos_title')}</h2>
        <p className="text-ink/60 text-sm mb-6">{t('rwanda_photos_sub')}</p>
      </div>
      <div className="max-w-6xl mx-auto px-6 pb-12 grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
        {visible.map((p) => (
          <div key={p.file} className="relative h-40 md:h-56 rounded-2xl overflow-hidden shadow-soft">
            <img
              src={p.srcs[failed[p.file] || 0]}
              alt={p.caption === 'Community' ? t('img_community_alt') : p.caption}
              loading="lazy"
              className="w-full h-full object-cover"
              onError={() => setFailed((f) => ({ ...f, [p.file]: (f[p.file] || 0) + 1 }))}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent" />
            <span className="absolute bottom-2 left-2 text-xs font-semibold text-white bg-ink/60 backdrop-blur px-2.5 py-1 rounded-full">
              {p.caption}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}