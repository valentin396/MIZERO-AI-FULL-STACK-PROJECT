// One look per category: used whenever a report has no photo, so cards
// never show a broken or empty image box. Covers the current category list
// (backend/app/rwanda_data.py) plus the older names still used by seed data.
const PHONE = { icon: '📱', from: '#DBEAFE', to: '#93C5FD' };
const ID = { icon: '🪪', from: '#DCFCE7', to: '#86EFAC' };
const BAG = { icon: '🎒', from: '#FEF3C7', to: '#FCD34D' };

export const CATEGORY_STYLE = {
  Smartphone: PHONE, Phone: PHONE, Tablet: PHONE,
  Laptop: { icon: '💻', from: '#E0E7FF', to: '#A5B4FC' },
  Earphones: { icon: '🎧', from: '#E0F2FE', to: '#7DD3FC' },
  Smartwatch: { icon: '⌚', from: '#E0E7FF', to: '#C7D2FE' },
  'National ID': ID, 'ID Card': ID, 'Driving License': ID, 'Student ID': ID,
  Passport: { icon: '🛂', from: '#DCFCE7', to: '#4ADE80' },
  'Bank Card': { icon: '💳', from: '#E0F2FE', to: '#93C5FD' },
  Backpack: BAG, Bag: BAG,
  Wallet: { icon: '👛', from: '#FFE4E6', to: '#FDA4AF' },
  Keys: { icon: '🔑', from: '#FEF9C3', to: '#FDE047' },
  Clothes: { icon: '👕', from: '#FCE7F3', to: '#F9A8D4' },
  Jewelry: { icon: '💍', from: '#FAE8FF', to: '#E879F9' },
  Document: { icon: '📄', from: '#F1F5F9', to: '#CBD5E1' },
  Other: { icon: '📦', from: '#F3E8FF', to: '#D8B4FE' },
};
export const styleFor = (cat) => CATEGORY_STYLE[cat] || CATEGORY_STYLE.Other;

export const STATUS_STYLE = {
  LOST: 'bg-clay/10 text-clay-dark',
  FOUND: 'bg-blueinfo/10 text-blueinfo',
  RECOVERED: 'bg-hills/10 text-hills',
  CLOSED: 'bg-ink/5 text-ink/50',
};

// Relative time for chat lists. Takes the language context's t() so the
// labels follow the language switcher; older dates use the browser locale.
export function timeAgo(iso, t, lang = 'en') {
  if (!iso) return '';
  const d = new Date(/Z|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + 'Z');
  const s = Math.max(1, Math.floor((Date.now() - d.getTime()) / 1000));
  if (s < 60) return t('time_just_now');
  if (s < 3600) return t('time_min_ago').replace('{n}', Math.floor(s / 60));
  if (s < 86400) return t('time_h_ago').replace('{n}', Math.floor(s / 3600));
  return d.toLocaleDateString(lang, { day: 'numeric', month: 'short' });
}
