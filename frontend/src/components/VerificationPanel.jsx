import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { useLanguage } from '../services/language.jsx';

/**
 * Ownership check before the private chat opens (backend:
 * app/verification_gate.py). The owner (LOST reporter) answers the
 * finder's questions; the finder sees those answers next to their own and
 * accepts or rejects. Expected answers are only ever sent to the finder.
 */
export default function VerificationPanel({ matchId, onChange, compact = false }) {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => api.get(`/matches/${matchId}/verification`).then((res) => {
    setData(res.data);
    return res.data;
  }), [matchId]);

  useEffect(() => {
    load().catch(() => setError(t('vgate_error')));
    // Pick up the other person's step (answers sent / accepted / rejected).
    const timer = setInterval(() => { load().catch(() => {}); }, 6000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  async function run(request) {
    setBusy(true);
    setError('');
    try {
      await request();
      const fresh = await load();
      onChange?.(fresh);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(err.response?.status === 400 ? t('vgate_answer_all') : (typeof detail === 'string' ? detail : t('vgate_error')));
    } finally {
      setBusy(false);
    }
  }

  function submitAnswers(e) {
    e.preventDefault();
    const missing = data.questions.some((q) => !(answers[q.id] || '').trim());
    if (missing) { setError(t('vgate_answer_all')); return; }
    run(() => api.post(`/matches/${matchId}/verification`, {
      answers: data.questions.map((q) => ({ id: q.id, answer: answers[q.id].trim() })),
    }));
  }

  const decide = (accept) => run(() => api.post(`/matches/${matchId}/verification/decision`, { accept }));

  if (!data) {
    return <div className="p-4 text-sm text-ink/50">{error || t('loading')}</div>;
  }

  const status = data.status || 'pending';
  const left = data.attempts_left ?? 3;
  const box = `rounded-2xl border p-4 sm:p-5 ${compact ? '' : 'shadow-soft'}`;
  const note = (tone, text) => (
    <p className={`text-sm ${tone === 'bad' ? 'text-clay-dark' : tone === 'good' ? 'text-hills' : 'text-ink/70'}`}>{text}</p>
  );

  // ---- Owner (LOST reporter) ----
  if (data.is_claimant) {
    return (
      <div className={`${box} border-ochre/40 bg-ochre/5`}>
        <h3 className="font-bold mb-1">🔒 {t('vgate_locked_title')}</h3>
        {status === 'accepted' && note('good', t('vgate_accepted'))}
        {status === 'locked' && note('bad', t('vgate_locked'))}
        {status === 'submitted' && note('', t('vgate_submitted_owner'))}
        {(status === 'pending' || status === 'rejected') && (
          <>
            {status === 'rejected' ? note('bad', t('vgate_rejected_owner')) : note('', t('vgate_owner_intro'))}
            <p className="text-xs font-semibold text-ink/50 mt-1 mb-3">{t('vgate_attempts_left').replace('{n}', left)}</p>
            <form onSubmit={submitAnswers} className="space-y-3">
              {data.questions.map((q) => (
                <label key={q.id} className="block">
                  <span className="block text-sm font-medium mb-1">{q.question}</span>
                  <input value={answers[q.id] ?? ''} disabled={busy} maxLength={300}
                    onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                    className="input" />
                </label>
              ))}
              <button type="submit" disabled={busy} className="btn-primary w-full">
                {busy ? '…' : t('verify_submit_btn')}
              </button>
            </form>
          </>
        )}
        {error && <p role="alert" className="mt-2 text-sm text-clay">{error}</p>}
      </div>
    );
  }

  // ---- Finder (FOUND reporter, wrote the questions) ----
  return (
    <div className={`${box} border-blueinfo/30 bg-blueinfo/5`}>
      <h3 className="font-bold mb-1">🔒 {status === 'submitted' ? t('vgate_finder_review') : t('vgate_locked_title')}</h3>
      {status === 'pending' && note('', t('vgate_finder_waiting'))}
      {status === 'accepted' && note('good', t('vgate_accepted'))}
      {status === 'rejected' && note('', t('vgate_finder_rejected').replace('{n}', left))}
      {status === 'locked' && note('bad', t('vgate_finder_locked'))}
      {status === 'submitted' && (
        <>
          {note('', t('vgate_finder_intro'))}
          <ul className="mt-3 space-y-2.5">
            {data.questions.map((q) => (
              <li key={q.id} className="rounded-xl bg-white border border-line p-3 text-sm">
                <p className="font-medium mb-1">{q.question}</p>
                <p><span className="text-ink/50">{t('vgate_owner_answer')}:</span> <strong>{q.owner_answer}</strong>
                  {q.looks_right !== null && (
                    <span className={`ml-2 text-xs font-semibold ${q.looks_right ? 'text-hills' : 'text-ochre'}`}>
                      {q.looks_right ? `✓ ${t('vgate_matches')}` : `≠ ${t('vgate_differs')}`}
                    </span>
                  )}
                </p>
                <p className="text-xs text-ink/50">{t('vgate_your_answer')}: {q.expected_answer}</p>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => decide(true)} disabled={busy} className="btn-primary flex-1">{t('vgate_accept')}</button>
            <button type="button" onClick={() => decide(false)} disabled={busy} className="btn-danger flex-1">{t('vgate_reject')}</button>
          </div>
          <p className="mt-2 text-xs text-ink/50">{t('vgate_attempts_left').replace('{n}', left)}</p>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-clay">{error}</p>}
    </div>
  );
}
