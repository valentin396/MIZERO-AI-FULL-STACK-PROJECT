import { Link } from 'react-router-dom';
import { styleFor, STATUS_STYLE } from '../lib/categories.js';
import { displayPhoto } from '../lib/samplePhotos.js';
import SampleBadge from './SampleBadge.jsx';

export const CATEGORY_EMOJI = {
  Smartphone: '📱', Laptop: '💻', Tablet: '📱', Earphones: '🎧', Smartwatch: '⌚',
  'National ID': '🪪', Passport: '🛂', 'Driving License': '🪪', 'Student ID': '🪪', 'Bank Card': '💳',
  Backpack: '🎒', Wallet: '👛', Keys: '🔑', Clothes: '👕', Jewelry: '💍',
  Other: '📦',
};

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} ago`;
  const years = Math.floor(months / 12);
  return `${years} year${years === 1 ? '' : 's'} ago`;
}

export default function ItemCard({ item }) {
  const statusClass = STATUS_STYLE[item.status] || STATUS_STYLE.CLOSED;
  const s = styleFor(item.category);
  const photo = displayPhoto(item);

  return (
    <Link to={`/items/${item.id}`} className="card card-hover group block overflow-hidden">
      <div className="relative h-36 overflow-hidden" style={{ background: `linear-gradient(135deg, ${s.from}, ${s.to})` }}>
        <span className="absolute inset-0 flex items-center justify-center text-5xl select-none" aria-hidden="true">
          {CATEGORY_EMOJI[item.category] || s.icon}
        </span>
        {photo && (
          <img
            src={photo.src}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        )}
        {photo?.sample && <SampleBadge />}
        <span className={`absolute top-3 left-3 text-[11px] font-bold tracking-wide px-2.5 py-1 rounded-full backdrop-blur bg-white/85 ${statusClass.split(' ')[1]}`}>
          {item.status}
        </span>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between gap-2 mb-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink/45 truncate">{item.category}</p>
          <span className="text-xs text-ink/40 shrink-0">{timeAgo(item.event_date || item.created_at)}</span>
        </div>
        <h3 className="font-semibold leading-snug mb-2 line-clamp-2 min-h-[2.6em]">{item.title}</h3>
        <p className="text-sm text-ink/60 flex items-center gap-1.5 min-w-0">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>
          <span className="truncate">{item.location}{item.landmark ? `, ${item.landmark}` : ''}</span>
        </p>
      </div>
    </Link>
  );
}
