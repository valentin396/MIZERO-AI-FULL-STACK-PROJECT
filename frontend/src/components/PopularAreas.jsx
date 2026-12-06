import { useEffect, useState } from 'react';
import api from '../services/api';
import { useLanguage } from '../services/language.jsx';

// Only districts we have a real, correctly-placed photo for get one; the
// rest keep a clean branded card rather than a photo of somewhere else.
const AREA_PHOTOS = {
  Gasabo: { src: '/images/areas/kigali-convention-centre.jpg', alt: 'alt_kcc', caption: 'place_kcc', position: 'center 62%' },
  Nyarugenge: { src: '/images/areas/kigali-city-centre.jpg', alt: 'alt_city_centre', caption: 'place_city_centre', position: 'center' },
  Musanze: { src: '/images/areas/musanze.jpg', alt: 'alt_musanze', caption: 'place_musanze', position: 'center 30%' },
  Rubavu: { src: '/images/areas/rubavu.jpg', alt: 'alt_rubavu', caption: 'place_rubavu', position: 'center 55%' },
  Kicukiro: { src: '/images/areas/kicukiro.jpg', alt: 'alt_kicukiro', caption: 'place_kicukiro', position: 'center 70%' },
  // Photo is not identified as a specific Nyagatare place, so no caption.
  Nyagatare: { src: '/images/areas/nyagatare.jpg', alt: 'alt_nyagatare', caption: null, position: 'center' },
};

export default function PopularAreas() {
  const { t } = useLanguage();
  const [areas, setAreas] = useState([]);

  useEffect(() => {
    api.get('/rwanda/popular-areas').then((res) => setAreas(res.data)).catch(() => {});
  }, []);

  if (areas.length === 0) return null;

  const max = Math.max(...areas.map((a) => a.count));

  return (
    <section className="max-w-6xl mx-auto px-6 py-16">
      <h2 className="text-3xl font-extrabold mb-1">{t('popular_areas_title')}</h2>
      <p className="text-ink/60 text-sm mb-8">{t('popular_areas_sub')}</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {areas.map((a) => {
          const photo = AREA_PHOTOS[a.location];
          return (
            <div key={a.location} className="card card-hover overflow-hidden">
              <div className={`relative overflow-hidden bg-gradient-to-br from-hills-light/80 to-hills-dark ${photo ? 'h-44' : 'h-24 sm:h-44'}`}>
                {photo ? (
                  <>
                    <img src={photo.src} alt={t(photo.alt)} loading="lazy" decoding="async"
                      className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: photo.position }} />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/20 to-transparent" />
                  </>
                ) : (
                  <svg className="absolute -right-4 -bottom-6 w-36 h-36 text-white/15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C7.9 2 4.5 5.4 4.5 9.5c0 5.5 7.5 12.5 7.5 12.5s7.5-7 7.5-12.5C19.5 5.4 16.1 2 12 2zm0 10.3a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6z"/></svg>
                )}
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <p className="text-xl font-extrabold leading-tight">{a.location}</p>
                  {photo?.caption && <p className="text-xs text-white/80 truncate">{t(photo.caption)}</p>}
                </div>
              </div>
              <div className="p-4 flex items-center gap-3">
                <div className="flex-1 h-2 bg-paper rounded-full overflow-hidden">
                  <div className="h-full bg-hills rounded-full" style={{ width: `${(a.count / max) * 100}%` }} />
                </div>
                <span className="text-sm font-semibold text-ink/70 shrink-0">{(a.count === 1 ? t('area_reports_one') : t('area_reports')).replace('{n}', a.count)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
