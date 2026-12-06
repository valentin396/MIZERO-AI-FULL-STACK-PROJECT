import { useLanguage } from '../services/language.jsx';
import PhotoBanner from './PhotoBanner.jsx';

// Community strip: one wide photo of a Kigali hillside neighbourhood.
export default function RwandaPhotos() {
  const { t } = useLanguage();
  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
      <PhotoBanner
        src="/images/community/kigali-rooftops.jpg"
        alt={t('alt_rooftops')}
        caption={t('place_rooftops')}
        className="h-64 md:h-80"
      >
        <h2 className="text-3xl md:text-4xl font-extrabold mb-1">{t('rwanda_photos_title')}</h2>
        <p className="text-white/85 max-w-xl">{t('rwanda_photos_sub')}</p>
      </PhotoBanner>
    </section>
  );
}
