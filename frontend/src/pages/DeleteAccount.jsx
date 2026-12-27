import { Link } from 'react-router-dom';

/** Public page the stores link to for "how do I delete my account and data". */
export default function DeleteAccount() {
  return (
    <div className="max-w-2xl mx-auto px-6 py-14">
      <h1 className="text-3xl font-semibold mb-4">Delete your MIZERO account</h1>
      <p className="text-ink/70 leading-relaxed mb-4">
        You can delete your account and your data yourself, at any time:
      </p>
      <ol className="list-decimal pl-6 text-ink/70 leading-relaxed mb-4 space-y-1">
        <li>Sign in to MIZERO (website or app).</li>
        <li>Open <strong className="text-ink">Dashboard → Settings</strong>.</li>
        <li>Choose <strong className="text-ink">Delete my account</strong> and enter your password to confirm.</li>
      </ol>
      <p className="text-ink/70 leading-relaxed mb-4">
        <strong className="text-ink">What is deleted:</strong> your account, your lost and found
        reports, your matches, your private messages and your notifications. This is immediate and
        cannot be undone.
      </p>
      <p className="text-ink/70 leading-relaxed mb-4">
        If you cannot sign in, send a request through the{' '}
        <Link to="/contact" className="text-clay hover:underline">contact page</Link> from the email
        address on your account and we will delete it for you.
      </p>
      <p className="text-ink/70 leading-relaxed">
        See also the <Link to="/privacy" className="text-clay hover:underline">Privacy Policy</Link>.
      </p>
    </div>
  );
}
