import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../services/auth.jsx';

export default function DashboardSettings() {
  const [open, setOpen] = useState(false);

  return (
    <div className="px-8 py-8 max-w-lg">
      <h1 className="text-2xl font-semibold mb-1">Settings</h1>
      <p className="text-ink/60 mb-8">Manage your MIZERO account.</p>

      <section className="border border-clay/30 rounded-2xl p-6">
        <h2 className="text-lg font-semibold mb-1">Delete my account</h2>
        <p className="text-sm text-ink/60 mb-4">
          This permanently deletes your account, your lost and found reports, your matches, your
          messages and your notifications. It cannot be undone.
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="px-4 py-2 rounded-lg text-sm font-semibold bg-clay text-white hover:bg-clay-dark"
        >
          Delete my account
        </button>
      </section>

      {open && <DeleteAccountDialog onClose={() => setOpen(false)} />}
    </div>
  );
}

function DeleteAccountDialog({ onClose }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  async function remove(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.delete('/auth/me', { data: { password } });
      logout();
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not delete the account. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/50 px-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}
    >
      <form
        onSubmit={remove}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-account-title"
        className="w-full max-w-md bg-white rounded-2xl shadow-lift p-6"
      >
        <h2 id="delete-account-title" className="text-lg font-bold mb-1">Delete your account?</h2>
        <p className="text-sm text-ink/60 mb-4">
          Enter your password to confirm. Everything linked to your account will be erased.
        </p>
        <input
          ref={inputRef}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          autoComplete="current-password"
          className="w-full border border-line rounded-lg px-3 py-2 text-sm"
        />
        {error && <p role="alert" className="mt-3 text-sm text-clay">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-4 py-2 rounded-lg text-sm font-semibold border border-line hover:border-ink/30 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !password}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-clay text-white hover:bg-clay-dark disabled:opacity-50"
          >
            {busy ? 'Deleting…' : 'Delete forever'}
          </button>
        </div>
      </form>
    </div>
  );
}
