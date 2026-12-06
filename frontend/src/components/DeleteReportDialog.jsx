import { useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { useLanguage } from '../services/language.jsx';

/**
 * Confirms deleting one of the user's reports (DELETE /api/items/{id}).
 * For a FOUND report it also offers "Mark as recovered" instead.
 * item: { id, status, title }
 */
export default function DeleteReportDialog({ item, onClose, onDeleted, onRecovered }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(null); // 'delete' | 'recover'
  const [error, setError] = useState('');
  const cancelRef = useRef(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  async function remove() {
    setBusy('delete');
    setError('');
    try {
      await api.delete(`/items/${item.id}`);
      onDeleted(item.id);
    } catch {
      setError(t('delete_failed'));
      setBusy(null);
    }
  }

  async function recover() {
    setBusy('recover');
    setError('');
    try {
      await api.patch(`/items/${item.id}`, { status: 'RECOVERED' });
      onRecovered?.(item.id);
    } catch {
      setError(t('recover_failed'));
      setBusy(null);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/50 px-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title"
        className="w-full max-w-md bg-white rounded-2xl shadow-lift p-6 animate-pop-in">
        <h2 id="delete-dialog-title" className="text-lg font-bold mb-1">{t('delete_dialog_title')}</h2>
        {item.title && <p className="text-sm font-medium text-ink/70 mb-2 truncate">{item.title}</p>}
        <p className="text-sm text-ink/60">{t('delete_dialog_body')}</p>

        {item.status === 'FOUND' && (
          <div className="mt-4 rounded-xl bg-hills/5 border border-hills/20 p-3">
            <p className="text-xs text-ink/70 mb-2">{t('delete_recover_hint')}</p>
            <button type="button" onClick={recover} disabled={!!busy}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-hills text-hills hover:bg-hills hover:text-white transition-colors disabled:opacity-50">
              {busy === 'recover' ? t('card_saving') : t('mark_recovered')}
            </button>
          </div>
        )}

        {error && <p role="alert" className="mt-3 text-sm text-clay">{error}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button ref={cancelRef} type="button" onClick={onClose} disabled={!!busy}
            className="px-4 py-2 rounded-lg text-sm font-semibold border border-line hover:border-ink/30 disabled:opacity-50">
            {t('delete_cancel')}
          </button>
          <button type="button" onClick={remove} disabled={!!busy}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-clay text-white hover:bg-clay-dark disabled:opacity-50">
            {busy === 'delete' ? t('delete_working') : t('delete_confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" />
    </svg>
  );
}

/** Short success message that hides itself. */
export function useFlash() {
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(''), 3500);
    return () => clearTimeout(timer);
  }, [message]);
  const node = (
    <p aria-live="polite" className={`text-sm font-medium text-hills mb-4 transition-opacity ${message ? 'opacity-100' : 'opacity-0 h-0 mb-0'}`}>
      {message && `✓ ${message}`}
    </p>
  );
  return [node, setMessage];
}
