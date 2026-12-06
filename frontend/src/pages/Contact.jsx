import { useLanguage } from '../services/language.jsx';
import PhotoBanner from '../components/PhotoBanner.jsx';

export default function Contact() {
  const { t } = useLanguage();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 md:py-14 grid md:grid-cols-[1fr_minmax(0,360px)] gap-8 md:gap-12 items-start">
    <div className="max-w-md w-full md:mx-0 mx-auto">
      <h1 className="text-3xl font-extrabold mb-2">{t('contact_title')}</h1>
      <p className="text-ink/60 mb-8">
        This is a graduation project demo — for a real deployment, this page
        would route to support staff or a district coordinator.
      </p>
      <div className="border border-ink/15 bg-cream p-5 text-sm space-y-2">
        <p><span className="text-ink/50">Project:</span> MIZERO</p>
        <p><span className="text-ink/50">Type:</span> Graduation project — AI-powered lost &amp; found platform</p>
        <p><span className="text-ink/50">Focus:</span> Rwanda, all 30 districts</p>
      </div>
    </div>
    <PhotoBanner src="/images/pages/contact-kigali-city.jpg" alt={t('alt_city_view')} caption={t('place_city_view')} className="h-72 md:h-[460px]" />
    </div>
  );
}