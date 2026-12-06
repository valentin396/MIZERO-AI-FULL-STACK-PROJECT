import { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useLanguage } from '../services/language.jsx';
import VerificationPanel from './VerificationPanel.jsx';

const P = (iso) => new Date(/Z|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + 'Z');
const fmtTime = (iso) => P(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
function dayLabel(iso, t, lang) {
  const d = P(iso), now = new Date();
  const y = new Date(); y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return t('chat_today');
  if (d.toDateString() === y.toDateString()) return t('chat_yesterday');
  return d.toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' });
}
const initials = (n = '?') => n.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

export default function ChatThread({ conversationId, onRead }) {
  const { t, lang } = useLanguage();
  const [conv, setConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const bottom = useRef(null);
  const fileRef = useRef(null);
  const lastId = useRef(0);

  const merge = useCallback((incoming) => {
    if (!incoming.length) return;
    setMessages((prev) => {
      const map = new Map(prev.map((m) => [m.id, m]));
      incoming.forEach((m) => map.set(m.id, m));
      return [...map.values()].sort((a, b) => a.id - b.id);
    });
    lastId.current = Math.max(lastId.current, ...incoming.map((m) => m.id));
  }, []);

  const refreshConv = useCallback(
    () => api.get(`/conversations/${conversationId}`).then((r) => setConv(r.data)).catch(() => {}),
    [conversationId],
  );
  // While the ownership check is pending, keep checking so the chat opens
  // as soon as the other person accepts.
  useEffect(() => {
    if (!conv?.locked || conv?.closed) return undefined;
    const timer = setInterval(refreshConv, 6000);
    return () => clearInterval(timer);
  }, [conv?.locked, conv?.closed, refreshConv]);

  useEffect(() => {
    let stop = false;
    setConv(null); setMessages([]); setLoaded(false); lastId.current = 0;
    api.get(`/conversations/${conversationId}`).then((r) => !stop && setConv(r.data)).catch(() => !stop && setError(t('chat_unavailable')));
    async function pull() {
      try {
        const r = await api.get(`/conversations/${conversationId}/messages`, { params: { after: lastId.current } });
        if (stop) return;
        const got = r.data.messages || [];
        merge(got); setLoaded(true);
        if (got.length && onRead) onRead();
      } catch { setLoaded(true); }
    }
    pull();
    const timer = setInterval(pull, 4000);
    return () => { stop = true; clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, merge, onRead]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages.length]);

  async function pickFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true); setError('');
    try {
      const fd = new FormData(); fd.append('file', f);
      const r = await api.post('/upload', fd);
      setPhoto(r.data.url);
    } catch { setError(t('chat_upload_failed')); }
    setUploading(false); e.target.value = '';
  }

  async function send(e) {
    e?.preventDefault();
    const body = text.trim();
    if ((!body && !photo) || sending) return;
    setSending(true); setError('');
    try {
      const r = await api.post(`/conversations/${conversationId}/messages`, { body, image_url: photo });
      merge([r.data.message || r.data]); setText(''); setPhoto(null);
    } catch (err) { setError(err.response?.data?.detail || t('chat_send_failed')); }
    setSending(false);
  }

  if (error && !conv) return <div className="flex-1 grid place-items-center text-ink/50 text-sm p-8">{error}</div>;
  if (!conv) return <div className="flex-1 grid place-items-center text-ink/40 text-sm">{t('loading')}</div>;

  const other = conv.other_user;
  const iAmOwner = conv.my_role === 'owner';
  const item = iAmOwner ? conv.found_item : conv.lost_item;
  let lastDay = '';

  return (
    <div className="flex flex-col h-full min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-6 py-3 border-b border-line bg-white">
        <Link to="/dashboard/messages" className="lg:hidden text-ink/60 text-xl pr-1" aria-label={t('chat_back')}>←</Link>
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-hills-light to-hills-dark text-white grid place-items-center font-bold text-sm">{initials(other.name)}</div>
        <div className="min-w-0 flex-1">
          <p className="font-bold truncate">{other.name}</p>
          <p className="text-xs text-ink/50 truncate">{iAmOwner ? t('chat_reported_finding') : t('chat_looking_for')}: {item?.title}</p>
        </div>
        <Link to={`/matches/${conv.match_id}`} className="btn-ghost !py-1.5 !px-3 text-xs whitespace-nowrap">{t('chat_match')} {Math.round((conv.score || 0) * 100)}%</Link>
      </header>

      <div className="bg-hills/5 border-b border-hills/10 px-4 sm:px-6 py-2 text-xs text-hills-dark flex items-center gap-2">
        <span aria-hidden="true">🔒</span>
        <span>{t('chat_privacy')}</span>
      </div>

      <div className="flex-1 overflow-y-auto scroll-soft chat-bg px-4 sm:px-6 py-5 space-y-1.5">
        {loaded && messages.length === 0 && !conv.locked && (
          <div className="max-w-sm mx-auto mt-10 text-center card p-6 animate-fade-up">
            <div className="text-4xl mb-2">👋</div>
            <p className="font-bold mb-1">{t('chat_say_hello').replace('{name}', other.name.split(' ')[0])}</p>
            <p className="text-sm text-ink/60">{iAmOwner ? t('chat_hint_owner') : t('chat_hint_finder')}</p>
          </div>
        )}
        {messages.map((m, i) => {
          const mine = m.sender_id !== other.id;
          const d = dayLabel(m.created_at, t, lang);
          const showDay = d !== lastDay; lastDay = d;
          const prev = messages[i - 1];
          const grouped = prev && prev.sender_id === m.sender_id && !showDay;
          return (
            <div key={m.id}>
              {showDay && <div className="text-center my-3"><span className="text-[11px] font-semibold text-ink/50 bg-white/90 border border-line rounded-full px-3 py-1">{d}</span></div>}
              <div className={`flex ${mine ? 'justify-end' : 'justify-start'} ${grouped ? 'mt-0.5' : 'mt-2'}`}>
                <div className={`max-w-[80%] sm:max-w-[65%] px-3.5 py-2 shadow-soft animate-pop-in ${mine
                  ? 'bg-hills text-white rounded-2xl rounded-br-md' : 'bg-white text-ink border border-line rounded-2xl rounded-bl-md'}`}>
                  {m.image_url && <a href={m.image_url} target="_blank" rel="noreferrer"><img src={m.image_url} alt={t('chat_shared_photo')} className="rounded-xl mb-1.5 max-h-60 w-full object-cover" /></a>}
                  {m.body && <p className="text-sm whitespace-pre-wrap break-words">{m.body}</p>}
                  <p className={`text-[10px] mt-0.5 text-right ${mine ? 'text-white/70' : 'text-ink/40'}`}>
                    {fmtTime(m.created_at)}{mine && <span className="ml-1">{m.read ? '✓✓' : '✓'}</span>}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {photo && (
        <div className="px-4 sm:px-6 py-2 border-t border-line bg-white flex items-center gap-3">
          <img src={photo} alt="" className="w-14 h-14 rounded-xl object-cover" />
          <span className="text-xs text-ink/60 flex-1">{t('chat_photo_ready')}</span>
          <button onClick={() => setPhoto(null)} className="text-xs text-clay font-semibold">{t('chat_remove')}</button>
        </div>
      )}
      {error && <p className="px-6 py-1.5 text-xs text-clay bg-clay/5">{error}</p>}
      {conv.locked && !conv.closed ? (
        <div className="border-t border-line bg-white px-3 sm:px-5 py-3 max-h-[60%] overflow-y-auto">
          <VerificationPanel matchId={conv.match_id} compact onChange={refreshConv} />
        </div>
      ) : conv.closed ? (
        <p role="status" className="px-4 sm:px-6 py-3 border-t border-line bg-paper text-sm text-ink/60 text-center">
          {t('chat_report_unavailable')}
        </p>
      ) : (
      <form onSubmit={send} className="flex items-end gap-2 px-3 sm:px-5 py-3 border-t border-line bg-white">
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading}
          className="w-10 h-10 shrink-0 rounded-xl border border-line grid place-items-center hover:border-hills hover:text-hills" aria-label={t('chat_attach')}>
          {uploading ? '…' : '📎'}
        </button>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={1000}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) send(e); }}
          placeholder={t('chat_placeholder')} className="input resize-none max-h-32 flex-1" />
        <button type="submit" disabled={sending || (!text.trim() && !photo)} className="btn-primary !px-4 h-10 shrink-0">{t('chat_send')} ➤</button>
      </form>
      )}
    </div>
  );
}
