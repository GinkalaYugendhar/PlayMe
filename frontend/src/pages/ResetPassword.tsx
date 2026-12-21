import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Alert, Field, PasswordInput } from '../components/ui';
import { authApi } from '../api/services';
import { errorMessage } from '../api/http';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { passwordIssues } from '../utils/validators';

export default function ResetPassword() {
  useDocumentTitle('Choose a new password');
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const issues = passwordIssues(password);
    if (issues.length) return setError(`Password needs ${issues.join(', ')}`);
    if (password !== confirm) return setError('Passwords do not match');
    setBusy(true);
    setError('');
    try {
      await authApi.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  if (!token) {
    return (
      <AuthShell title="Link not valid" footer={<Link to="/forgot-password">Request a new link</Link>}>
        <Alert>This reset link is missing its token. Please request a new one.</Alert>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" footer={<Link to="/login">Back to sign in</Link>}>
      {done ? (
        <div className="stack">
          <Alert kind="success">Your password has been updated.</Alert>
          <Link to="/login" className="btn btn-primary btn-block">Sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="stack" noValidate>
          <Alert>{error}</Alert>
          <Field label="New password" htmlFor="password" hint="8+ characters with upper-case, lower-case and a number.">
            <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </Field>
          <Field label="Confirm new password" htmlFor="confirm">
            <PasswordInput id="confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </Field>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Saving...' : 'Update password'}</button>
        </form>
      )}
    </AuthShell>
  );
}
