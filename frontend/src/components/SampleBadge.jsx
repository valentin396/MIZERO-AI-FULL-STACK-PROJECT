import { useLanguage } from '../services/language.jsx';

export default function SampleBadge({ className = 'bottom-2 right-2' }) {
  const { t } = useLanguage();
  return (
    <span className={`absolute ${className} z-10 inline-flex items-center gap-1 text-[10px] font-semibold text-white bg-ink/70 backdrop-blur px-2 py-0.5 rounded-full max-w-[90%]`}>
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>
      <span className="truncate">{t('sample_photo_badge')}</span>
    </span>
  );
}
