import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../services/api';
import { CATEGORY_EMOJI } from '../components/ItemCard.jsx';
import { styleFor, STATUS_STYLE } from '../lib/categories.js';
import { displayPhoto } from '../lib/samplePhotos.js';
import SampleBadge from '../components/SampleBadge.jsx';

export default function ItemDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get(`/items/${id}`).then((res) => setData(res.data));
  }, [id]);

  if (!data) return <div className="max-w-5xl mx-auto px-6 py-16 text-ink/40">Loading…</div>;
  const { item, suggestions } = data;
  const s = styleFor(item.category);
  const photo = displayPhoto(item);

  const rows = [
    ['Category', item.category],
    ['District', item.location],
    ['Sector / landmark', item.landmark],
    ['Date', item.event_date],
    ['Color', item.color],
  ].filter(([, v]) => v);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 grid lg:grid-cols-[1.2fr_1fr] gap-8">
      <div>
        <div className="relative h-72 sm:h-96 rounded-3xl overflow-hidden shadow-soft" style={{ background: `linear-gradient(135deg, ${s.from}, ${s.to})` }}>
          <span className="absolute inset-0 grid place-items-center text-8xl" aria-hidden="true">
            {CATEGORY_EMOJI[item.category] || s.icon}
          </span>
          {photo && (
            <img src={photo.src} alt="" decoding="async" className="absolute inset-0 w-full h-full object-cover"
              onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          )}
          {photo?.sample && <SampleBadge className="bottom-3 right-3" />}
        </div>
        <div className="card p-6 mt-5">
          <h2 className="font-bold mb-2">Description</h2>
          <p className="text-ink/70 leading-relaxed">{item.description}</p>
        </div>
      </div>

      <div>
        <span className={`inline-block text-xs font-bold px-3 py-1 rounded-full mb-3 ${STATUS_STYLE[item.status] || STATUS_STYLE.CLOSED}`}>{item.status}</span>
        <h1 className="text-3xl font-extrabold mb-5">{item.title}</h1>
        <dl className="card divide-y divide-line mb-7">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 px-5 py-3 text-sm">
              <dt className="text-ink/50">{k}</dt>
              <dd className="font-semibold text-right">{v}</dd>
            </div>
          ))}
        </dl>

        <h2 className="text-lg font-bold mb-3">Possible matches</h2>
        {suggestions.length === 0 ? (
          <p className="text-ink/55 text-sm card p-5">No matches yet. MIZERO re-checks automatically whenever a new report comes in.</p>
        ) : (
          <ul className="space-y-3">
            {suggestions.map((m) => (
              <li key={m.item.id} className="card card-hover p-4">
                <div className="flex items-center justify-between gap-3 mb-1">
                  <Link to={`/items/${m.item.id}`} className="font-semibold hover:text-hills truncate">{m.item.title}</Link>
                  <span className="text-xs font-bold bg-hills/10 text-hills rounded-full px-2.5 py-1 shrink-0">{Math.round(m.score * 100)}% match</span>
                </div>
                <Link to={`/matches/${m.match_id}`} className="text-xs text-hills font-semibold hover:underline">View full match breakdown →</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
