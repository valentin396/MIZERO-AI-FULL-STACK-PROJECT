import { useLanguage } from '../services/language.jsx';

const PLACES = [
  { src: '/images/transport/nyabugogo-bus-park.jpg', alt: 'alt_nyabugogo', caption: 'place_nyabugogo' },
  { src: '/images/transport/downtown-bus-terminal.jpg', alt: 'alt_terminal', caption: 'place_downtown_terminal' },
  { src: '/images/transport/city-bus-stop.jpg', alt: 'alt_bus_stop', caption: 'place_city_bus_stop' },
];

export default function WhereThingsGetLost() {
  const { t } = useLanguage();
  return (
    <section className="max-w-6xl mx-auto px-6 py-16">
      <p className="eyebrow mb-2">MIZERO · Kigali</p>
      <h2 className="text-3xl font-extrabold mb-1">{t('where_lost_title')}</h2>
      <p className="text-ink/60 text-sm mb-8 max-w-2xl">{t('where_lost_sub')}</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {PLACES.map((p) => (
          <figure key={p.src} className="group card overflow-hidden">
            <div className="relative h-52 overflow-hidden bg-ink">
              <img src={p.src} alt={t(p.alt)} loading="lazy" decoding="async"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-transparent" />
            </div>
            <figcaption className="px-4 py-3 flex items-center gap-2 text-sm font-semibold">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="text-hills shrink-0" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>
              {t(p.caption)}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
