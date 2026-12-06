import { useEffect, useState } from 'react';
import api from '../services/api';
import { useLanguage } from '../services/language.jsx';
import DeleteReportDialog, { useFlash } from '../components/DeleteReportDialog.jsx';

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [toDelete, setToDelete] = useState(null);
  const [error, setError] = useState('');
  const { t } = useLanguage();
  const [flash, showFlash] = useFlash();

  const load = () => api.get('/notifications').then((res) => setItems(res.data));
  useEffect(() => { load(); }, []);

  async function dismiss(id) {
    setError('');
    try {
      await api.delete(`/notifications/${id}`);
      setItems((prev) => prev.filter((n) => n.id !== id));
    } catch {
      setError(t('dismiss_failed'));
    }
  }

  return (
    <div className="px-8 py-8 max-w-3xl">
      <h1 className="text-2xl font-semibold mb-1">Notifications</h1>
      <p className="text-ink/60 mb-6">Updates about your reports and matches.</p>
      {flash}
      {error && <p role="alert" className="text-sm text-clay mb-4">{error}</p>}

      {items.length === 0 ? (
        <p className="text-ink/50 text-sm">You're all caught up.</p>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div key={n.id} className={`flex items-start gap-3 border border-ink/15 bg-cream p-4 ${n.read_status ? 'opacity-60' : ''}`}>
              <span className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${n.read_status ? 'bg-ink/20' : 'bg-clay'}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{n.title}</p>
                <p className="text-sm text-ink/60">{n.message}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold">
                  {n.item && (
                    <button type="button" onClick={() => setToDelete(n.item)} className="text-clay hover:underline">
                      {t('notif_delete_report')}
                    </button>
                  )}
                  <button type="button" onClick={() => dismiss(n.id)} className="text-ink/50 hover:text-ink hover:underline">
                    {t('notif_dismiss')}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {toDelete && (
        <DeleteReportDialog
          item={toDelete}
          onClose={() => setToDelete(null)}
          onDeleted={() => { setToDelete(null); showFlash(t('report_deleted')); load(); }}
          onRecovered={() => { setToDelete(null); showFlash(t('report_recovered')); load(); }}
        />
      )}
    </div>
  );
}
