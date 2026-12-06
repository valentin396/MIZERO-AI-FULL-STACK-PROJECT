import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../services/auth.jsx';
import { useLanguage } from '../services/language.jsx';
import ConfidenceRing from '../components/ConfidenceRing.jsx';
import BreakdownBar from '../components/BreakdownBar.jsx';
import VerificationForm from '../components/VerificationForm.jsx';
import { styleFor } from '../lib/categories.js';
import { displayPhoto } from '../lib/samplePhotos.js';
import SampleBadge from '../components/SampleBadge.jsx';

export default function MatchDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [match, setMatch] = useState(null);
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);
  const [chatError, setChatError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    refresh();
  }, [id]);

  function refresh() {
    return api.get(`/matches/${id}`).then((res) => setMatch(res.data));
  }

  if (!match) return <div className="max-w-4xl mx-auto px-6 py-16 text-ink/40">Loading…</div>;

  const isOwner = user && (match.lost_item.user_id === user.id || match.found_item.user_id === user.id);
  const isClaimant = user && match.lost_item.user_id === user.id;

  // Lost-report owner talks to the finder, and vice versa. Chat stays
  // in-app; contact details are still only released by the flow below.
  const isLostOwner = user && match.lost_item.user_id === user.id;
  const isFinder = user && match.found_item.user_id === user.id;
  const canChat = (isLostOwner || isFinder) && !(isLostOwner && isFinder) && match.status !== 'rejected';

  async function openChat() {
    setOpening(true);
    setChatError('');
    try {
      const res = await api.post('/conversations', { match_id: Number(id) });
      navigate(`/dashboard/messages/${res.data.id}`);
    } catch (e) {
      setChatError(e.response?.data?.detail || t('match_chat_error'));
      setOpening(false);
    }
  }

  async function act(status) {
    setSaving(true);
    await api.patch(`/matches/${id}`, { status });
    await refresh();
    setSaving(false);
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <div className="text-center mb-8 animate-fade-up">
        <p className="eyebrow mb-2">Match Details</p>
        <p className="text-hills font-semibold mb-1">Potential Match Found! 🎉</p>
        <h1 className="text-3xl font-extrabold">{match.lost_item.title}</h1>
      </div>

      <div className="grid md:grid-cols-[1fr_auto_1fr] gap-5 items-center mb-8">
        <ItemMini label="Lost Item" item={match.lost_item} tone="clay" />
        <div className="flex justify-center"><ConfidenceRing percent={Math.round(match.final_score * 100)} /></div>
        <ItemMini label="Found Item" item={match.found_item} tone="blueinfo" />
      </div>

      <div className="card p-6 mb-6">
        <h2 className="text-lg font-bold mb-4">Why MIZERO thinks this is a match</h2>
        <div className="space-y-3.5">
          <BreakdownBar label="Text Similarity" value={match.breakdown.text} />
          <BreakdownBar label="Location Similarity" value={match.breakdown.location} />
          <BreakdownBar label="Time Similarity" value={match.breakdown.time} />
          <BreakdownBar label="Image Similarity" value={match.breakdown.image} />
          <BreakdownBar label="Category Similarity" value={match.breakdown.category} />
        </div>
      </div>

      {canChat && (
        <div className="card p-6 mb-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-hills text-white grid place-items-center text-2xl shrink-0" aria-hidden="true">💬</div>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-bold">{isLostOwner ? t('match_talk_finder') : t('match_talk_owner')}</h2>
              <p className="text-sm text-ink/60 mb-4">{isLostOwner ? t('match_talk_finder_sub') : t('match_talk_owner_sub')}</p>
              <button onClick={openChat} disabled={opening} className="btn-primary">
                {opening ? t('match_opening') : isLostOwner ? t('match_msg_finder') : t('match_msg_owner')}
              </button>
              {chatError && <p className="text-sm text-clay mt-3">{chatError}</p>}
            </div>
          </div>
        </div>
      )}

      {isOwner ? (
        <div className="card p-6 bg-gradient-to-br from-white to-hills/5">
          <h2 className="text-lg font-bold mb-1">What's Next?</h2>
          <p className="text-sm text-ink/60 mb-4">This is a potential match — verify with the person who reported the other item.</p>
          {match.status === 'rejected' ? (
            <p className="text-sm text-ink/50">You marked this as not a match.</p>
          ) : match.status === 'confirmed' && match.contact ? (
            <div className="rounded-xl border border-hills/30 bg-hills/5 p-4">
              <p className="text-sm font-bold text-hills mb-1">{t('contact_details_title')}</p>
              <p className="text-sm">{match.contact.name}</p>
              {match.contact.phone && <p className="text-sm">{match.contact.phone}</p>}
              {match.contact.email && <p className="text-sm">{match.contact.email}</p>}
            </div>
          ) : match.status === 'confirmed' && match.verification?.required && isClaimant ? (
            <VerificationForm matchId={id} onPassed={() => refresh()} />
          ) : match.status === 'confirmed' && match.verification?.required ? (
            <div className="rounded-xl border border-line bg-paper p-4">
              <p className="text-sm font-bold mb-1">{t('verify_waiting_title')}</p>
              <p className="text-sm text-ink/60 mb-2">{t('verify_waiting_sub')}</p>
              <p className="text-xs text-ink/50">{match.verification.correct}/{match.verification.total}</p>
            </div>
          ) : match.status === 'confirmed' ? (
            <p className="text-sm text-ink/50">Loading contact details…</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              <button onClick={() => act('confirmed')} disabled={saving}
                className="btn-primary flex-1">
                {saving ? 'Working…' : 'Contact Finder'}
              </button>
              <button onClick={() => act('rejected')} disabled={saving}
                className="btn-danger flex-1">
                Not My Item
              </button>
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-ink/50 text-center">
          <Link to="/login" className="text-hills font-semibold hover:underline">Log in</Link> with the account that filed one of these reports to act on this match.
        </p>
      )}
    </div>
  );
}

function ItemMini({ label, item, tone }) {
  const s = styleFor(item.category);
  const photo = displayPhoto(item);
  return (
    <div className="card overflow-hidden">
      <div className="relative h-36" style={{ background: `linear-gradient(135deg, ${s.from}, ${s.to})` }}>
        <span className="absolute inset-0 grid place-items-center text-5xl" aria-hidden="true">{s.icon}</span>
        {photo && (
          <img src={photo.src} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover"
            onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        )}
        {photo?.sample && <SampleBadge />}
        <span className={`absolute top-3 left-3 text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/90 ${tone === 'clay' ? 'text-clay' : 'text-blueinfo'}`}>{label}</span>
      </div>
      <div className="p-4">
        <Link to={`/items/${item.id}`} className="font-semibold hover:text-hills block truncate">{item.title}</Link>
        <p className="text-xs text-ink/55 mt-1 truncate">{item.location}{item.landmark ? `, ${item.landmark}` : ''}</p>
      </div>
    </div>
  );
}
