import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useLanguage } from '../services/language.jsx';
import { translate } from '../services/i18n.js';
import { useCategories, useDistricts } from '../services/rwanda.js';

// Same rule /api/upload enforces for the report form: images only, < 8 MB.
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
// Fields the model is less sure about get a "please check" marker.
const LOW_CONFIDENCE = 0.6;

export default function ChatBot() {
  const { t, lang } = useLanguage();
  const [messages, setMessages] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [input, setInput] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState(null);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [micError, setMicError] = useState(null);
  const bottomRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const greetedRef = useRef(false);
  // A photo picked with the paperclip, waiting to be sent with the next message.
  const [pending, setPending] = useState(null); // { file, preview }
  const [photoError, setPhotoError] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // React.StrictMode runs mount effects twice in development; the ref makes
  // sure only one greeting (and one chat session) is requested.
  useEffect(() => {
    if (greetedRef.current) return;
    greetedRef.current = true;
    send('', { isFirst: true });
  }, []);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  useEffect(() => () => streamRef.current?.getTracks().forEach((tr) => tr.stop()), []);
  useEffect(() => () => { if (pending) URL.revokeObjectURL(pending.preview); }, [pending]);

  async function send(text, { isFirst = false, photo = null } = {}) {
    setLoading(true);
    setPhotoError(null);
    try {
      let image = null;
      if (photo) {
        setUploadingPhoto(true);
        const form = new FormData();
        form.append('file', photo.file);
        const up = await api.post('/upload', form).finally(() => setUploadingPhoto(false));
        image = { url: up.data.url, hash: up.data.hash };
      }
      if (!isFirst) setMessages((m) => [...m, { from: 'user', text, image: image?.url }]);

      const res = await api.post('/chat', {
        session_id: sessionId,
        message: text,
        lang,
        ...(image ? { image_url: image.url, image_hash: image.hash } : {}),
      });
      setSessionId(res.data.session_id);
      setMessages((m) => {
        const next = [...m, {
          from: 'bot', text: res.data.reply, key: res.data.reply_key, lang: res.data.lang,
          searchResults: res.data.search_results, explain: res.data.nlu_explain,
        }];
        if (res.data.report_draft) next.push({ from: 'card', draft: res.data.report_draft });
        return next;
      });
      setDone(res.data.done);
      setOptions(res.data.options);
    } catch (err) {
      if (!photo) throw err;
      // 400 from /chat means the photo URL was refused; anything else is an upload problem.
      const refused = err.config?.url === '/chat' && err.response?.status === 400;
      setPhotoError(refused ? t('chatbot_photo_rejected') : (err.response?.data?.detail || t('chat_upload_failed')));
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const text = input.trim();
    if ((!text && !pending) || loading || done) return;
    setOptions(null);
    const photo = pending;
    setPending(null);
    setInput('');
    send(text, { photo });
  }

  function handleOption(opt) {
    if (loading || done) return;
    setOptions(null);
    send(opt);
  }

  function handlePhotoPick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || done) return;
    setPhotoError(null);
    if (!file.type?.startsWith('image/')) { setPhotoError(t('chatbot_photo_type')); return; }
    if (file.size > MAX_PHOTO_BYTES) { setPhotoError(t('chatbot_photo_size')); return; }
    setPending({ file, preview: URL.createObjectURL(file) });
  }

  function handleSaved(item) {
    setDone(true);
    setOptions(null);
    setMessages((m) => [...m, { from: 'bot', saved: item.id }]);
  }

  async function toggleRecording() {
    if (transcribing || done) return;
    if (recording) {
      mediaRecorderRef.current?.stop();
      return;
    }

    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError("Voice input isn't supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        transcribe(blob);
      };

      recorder.start();
      setRecording(true);
    } catch {
      setMicError("Couldn't access your microphone — check permissions and try again.");
    }
  }

  async function transcribe(blob) {
    setTranscribing(true);
    setMicError(null);
    try {
      const form = new FormData();
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      form.append('file', blob, `voice.${ext}`);
      const res = await api.post('/chat/transcribe', form);
      const text = (res.data.text || '').trim();
      // The transcript lands in the input, so it is sent together with any
      // attached photo exactly like typed text.
      if (text) setInput((prev) => (prev ? `${prev} ${text}` : text));
      else setMicError("Didn't catch that — please try again or type your message.");
    } catch (err) {
      setMicError(err.response?.data?.detail || "Voice input isn't available right now.");
    } finally {
      setTranscribing(false);
    }
  }

  return (
    <div className="border border-ink/15 bg-cream flex flex-col h-[70vh] max-h-[640px]">
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
        {messages.map((m, i) => {
          if (m.from === 'card') {
            return <ReportSummaryCard key={i} draft={m.draft} disabled={done} onSaved={handleSaved} />;
          }
          if (m.saved) {
            return (
              <div key={i} className="flex flex-col items-start">
                <div className="max-w-[80%] px-4 py-2.5 text-sm leading-relaxed bg-hills/10 text-ink border border-hills/30">
                  {t('photo_saved')}{' '}
                  <Link to={`/items/${m.saved}`} className="font-semibold text-hills underline">{t('photo_view_report')}</Link>
                </div>
              </div>
            );
          }
          const text = m.key ? translate(m.key, m.lang || lang) : m.text;
          return (
            <div key={i} className={`flex flex-col ${m.from === 'user' ? 'items-end' : 'items-start'}`}>
              {m.image && (
                <a href={m.image} target="_blank" rel="noopener noreferrer" className="max-w-[60%] bg-hills p-1.5 mb-1">
                  <img src={m.image} alt={t('chat_shared_photo')} className="block max-h-48 w-auto object-cover" />
                </a>
              )}
              {text && (
                <div className={`max-w-[80%] px-4 py-2.5 text-sm whitespace-pre-line leading-relaxed ${m.from === 'user' ? 'bg-hills text-cream' : 'bg-paper text-ink border border-ink/10'}`}>
                  {text}
                </div>
              )}
              {m.searchResults?.length > 0 && (
                <div className="max-w-[80%] mt-1.5 space-y-1.5 w-full">
                  {m.searchResults.map((r) => (
                    <Link key={r.id} to={`/items/${r.id}`}
                      className="block border border-ink/10 bg-cream px-3 py-2 text-xs hover:border-clay transition-colors">
                      <span className="font-medium">{r.title}</span>
                      <span className="text-ink/50"> — {r.status} · {r.location}{r.landmark ? `, ${r.landmark}` : ''}</span>
                    </Link>
                  ))}
                </div>
              )}
              {m.explain?.length > 0 && <ExplainToggle lines={m.explain} />}
            </div>
          );
        })}
        {loading && <p className="text-xs text-ink/40">{uploadingPhoto ? t('chatbot_photo_uploading') : 'MIZERO is typing…'}</p>}
        <div ref={bottomRef} />
      </div>
      {options && !done && (
        <div className="flex flex-wrap gap-2 px-4 py-2 border-t border-ink/10 bg-paper">
          {options.map((opt) => (
            <button key={opt} type="button" onClick={() => handleOption(opt)}
              className="text-xs px-3 py-1.5 border border-ink/20 bg-cream hover:border-clay hover:text-clay transition-colors">
              {opt}
            </button>
          ))}
        </div>
      )}
      {micError && (
        <p className="px-4 py-1.5 text-xs text-red-600 border-t border-ink/10 bg-red-50">{micError}</p>
      )}
      {photoError && (
        <p className="px-4 py-1.5 text-xs text-red-600 border-t border-ink/10 bg-red-50">{photoError}</p>
      )}
      {pending && (
        <div className="flex items-center gap-3 px-4 py-2 border-t border-ink/10 bg-paper">
          <img src={pending.preview} alt={t('chat_shared_photo')} className="w-12 h-12 object-cover border border-ink/10" />
          <span className="flex-1 text-xs text-ink/60 truncate">{pending.file.name}</span>
          <button type="button" onClick={() => setPending(null)} aria-label={t('chatbot_remove_photo')}
            className="text-xs text-clay hover:underline">{t('chat_remove')}</button>
        </div>
      )}
      <form onSubmit={handleSubmit} className="border-t border-ink/10 flex items-stretch">
        <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoPick} className="hidden" />
        <button type="button" onClick={() => fileInputRef.current?.click()} disabled={done || loading}
          title={t('chat_attach')} aria-label={t('chat_attach')}
          className="px-3 flex items-center justify-center border-r border-ink/10 disabled:opacity-40 text-ink/50 hover:text-clay transition-colors">
          <PaperclipIcon />
        </button>
        <button type="button" onClick={toggleRecording} disabled={done || transcribing}
          title={recording ? 'Stop recording' : 'Record a voice message'}
          className={`px-3 flex items-center justify-center border-r border-ink/10 disabled:opacity-40 transition-colors ${recording ? 'text-red-600' : 'text-ink/50 hover:text-clay'}`}>
          {transcribing ? <Spinner /> : <MicIcon pulsing={recording} />}
        </button>
        <input value={input} onChange={(e) => setInput(e.target.value)} disabled={done || loading}
          placeholder={done ? 'Report complete' : transcribing ? 'Transcribing…' : recording ? 'Listening…' : 'Andika ubutumwa... (type your reply)'}
          className="flex-1 px-4 py-3 text-sm bg-cream disabled:bg-ink/5 focus:outline-none" />
        <button type="submit" disabled={done || loading || (!input.trim() && !pending)} className="px-5 text-sm font-medium text-clay disabled:text-ink/30">Send</button>
      </form>
    </div>
  );
}

/**
 * The draft the AI prepared, shown for the user to check. Nothing is saved
 * until Submit, which posts to /api/items: the report form's own endpoint
 * and validation.
 */
function ReportSummaryCard({ draft, disabled, onSaved }) {
  const { t } = useLanguage();
  const categories = useCategories();
  const districts = useDistricts();
  const [values, setValues] = useState(() => ({
    status: draft.status || 'LOST', category: draft.category || '', title: draft.title || '',
    description: draft.description || '', color: draft.color || '', location: draft.location || '',
    landmark: draft.landmark || '', event_date: draft.date_occurred || '',
  }));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const conf = draft.confidence || {};
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));
  const check = (field) => (conf[field] !== undefined && conf[field] < LOW_CONFIDENCE
    ? <span className="ml-1 text-[10px] font-semibold text-ochre">({t('card_check')})</span> : null);

  async function submit() {
    setSaving(true);
    setError('');
    try {
      const res = await api.post('/items', {
        status: values.status, category: values.category, title: values.title.trim(),
        description: values.description.trim() || values.title.trim(), color: values.color.trim() || null,
        location: values.location, landmark: values.landmark.trim() || null, event_date: values.event_date,
        image_url: draft.image_url, image_hash: draft.image_hash,
      });
      setSaved(true);
      setEditing(false);
      onSaved(res.data);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : t('card_save_failed'));
    } finally {
      setSaving(false);
    }
  }

  const rows = [
    ['status', t('field_status'), values.status === 'FOUND' ? t('filter_found') : t('filter_lost')],
    ['category', t('category_label'), values.category],
    ['title', t('title_label'), values.title],
    ['color', t('color_label'), values.color],
    ['brand', t('field_brand'), draft.brand],
    ['features', t('field_features'), draft.features],
    ['location', t('field_district'), values.location],
    ['landmark', t('field_landmark'), values.landmark],
    ['date_occurred', t('date_label'), values.event_date],
    ['description', t('description_label'), values.description],
  ];
  const input = 'w-full border border-ink/20 bg-cream px-2 py-1 text-xs focus:outline-none focus:border-hills';

  return (
    <div className="max-w-[90%] border border-ink/15 bg-white shadow-soft overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 bg-paper border-b border-ink/10">
        <p className="text-xs font-bold uppercase tracking-wide text-hills">{t('card_title')}</p>
        {saved && <span className="text-[11px] font-semibold text-hills">✓</span>}
      </div>
      <div className="flex flex-col sm:flex-row">
        {draft.image_url && (
          <img src={draft.image_url} alt={t('chat_shared_photo')} className="w-full sm:w-36 h-40 sm:h-auto object-cover" />
        )}
        <div className="flex-1 p-4">
          {!editing ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
              {rows.filter(([, , v]) => v).map(([field, label, value]) => (
                <div key={field} className="contents">
                  <dt className="text-ink/50">{label}</dt>
                  <dd className="text-ink break-words">{value}{check(field)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <div className="grid gap-2 text-xs">
              <label>{t('field_status')}
                <select value={values.status} onChange={set('status')} className={input}>
                  <option value="LOST">{t('filter_lost')}</option>
                  <option value="FOUND">{t('filter_found')}</option>
                </select>
              </label>
              <label>{t('category_label')}
                <select value={values.category} onChange={set('category')} className={input}>
                  <option value="" />
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label>{t('title_label')}<input value={values.title} onChange={set('title')} className={input} maxLength={200} /></label>
              <label>{t('color_label')}<input value={values.color} onChange={set('color')} className={input} /></label>
              <label>{t('field_district')}
                <select value={values.location} onChange={set('location')} className={input}>
                  <option value="" />
                  {districts.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
                </select>
              </label>
              <label>{t('field_landmark')}<input value={values.landmark} onChange={set('landmark')} className={input} /></label>
              <label>{t('date_label')}<input type="date" value={values.event_date} onChange={set('event_date')} className={input} /></label>
              <label>{t('description_label')}<textarea value={values.description} onChange={set('description')} rows={3} className={input} /></label>
            </div>
          )}
          {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
          {!saved && (
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={submit} disabled={disabled || saving}
                className="bg-hills text-cream px-4 py-1.5 text-xs font-semibold hover:bg-hills-light disabled:opacity-50">
                {saving ? t('card_saving') : t('card_submit')}
              </button>
              <button type="button" onClick={() => setEditing((e) => !e)} disabled={disabled || saving}
                className="border border-ink/20 px-4 py-1.5 text-xs font-semibold hover:border-clay hover:text-clay disabled:opacity-50">
                {editing ? t('card_done_editing') : t('card_edit')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PaperclipIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
  );
}

function MicIcon({ pulsing }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" className={pulsing ? 'animate-pulse' : ''}>
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
}

function Spinner() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" className="animate-spin text-clay">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" fill="none" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function ExplainToggle({ lines }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="max-w-[80%] mt-1">
      <button type="button" onClick={() => setOpen((o) => !o)} className="text-[11px] text-ink/40 hover:text-clay">
        {open ? 'Hide' : 'Why I understood this →'}
      </button>
      {open && (
        <ul className="mt-1 space-y-0.5 text-[11px] text-ink/50 font-mono">
          {lines.map((l, i) => <li key={i}>• {l}</li>)}
        </ul>
      )}
    </div>
  );
}
