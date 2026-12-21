import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Alert, Field } from '../components/ui';
import { authApi } from '../api/services';
import { errorMessage } from '../api/http';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { isEmail } from '../utils/validators';

export default function ForgotPassword() {
  useDocumentTitle('Reset password');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isEmail(email)) {
      setError('Enter the email address you signed up with.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="We will email you a link to choose a new one."
      footer={<Link to="/login">Back to sign in</Link>}
    >
      {sent ? (
        <Alert kind="success">If an account exists for {email.trim()}, a reset link is on its way. It expires in 30 minutes.</Alert>
      ) : (
        <form onSubmit={submit} className="stack" noValidate>
          <Alert>{error}</Alert>
          <Field label="Email" htmlFor="email">
            <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoFocus />
          </Field>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Sending...' : 'Send reset link'}</button>
        </form>
      )}
    </AuthShell>
  );
}
