import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Field, Modal, PasswordInput } from '../components/ui';
import { useAuth, useCurrentUser } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { userApi } from '../api/services';
import { errorMessage, fieldErrors } from '../api/http';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { Gender } from '../types/api';
import { formatDate, initials } from '../utils/format';
import { GENDERS, cleanMobile, isMobile, passwordIssues } from '../utils/validators';

interface ProfileFormState {
  name: string;
  mobile: string;
  gender: Gender;
  marketingOptIn: boolean;
}

function ProfileForm() {
  const user = useCurrentUser();
  const { setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState<ProfileFormState>({
    name: user.name, mobile: user.mobile || '', gender: user.gender || 'PREFER_NOT_TO_SAY', marketingOptIn: !!user.marketingOptIn,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!form.name.trim()) er.name = 'Enter your name.';
    if (form.mobile && !isMobile(form.mobile)) er.mobile = 'Enter a valid mobile number (7-15 digits, optional + prefix).';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const updated = await userApi.update({
        name: form.name.trim(),
        mobile: cleanMobile(form.mobile) || null,
        gender: form.gender,
        marketingOptIn: form.marketingOptIn,
      });
      setUser(updated);
      toast.success('Profile saved');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card-panel stack-lg" onSubmit={submit} noValidate>
      <h2>Profile</h2>
      <div className="grid-2">
        <Field label="Name" htmlFor="pf-name" error={errors.name}>
          <input id="pf-name" className="input" value={form.name} maxLength={100} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Email" htmlFor="pf-email" hint="Your email is your sign-in and cannot be changed.">
          <input id="pf-email" className="input" value={user.email} disabled />
        </Field>
        <Field label="Mobile" htmlFor="pf-mobile" error={errors.mobile}>
          <input id="pf-mobile" className="input" value={form.mobile} inputMode="tel" maxLength={20} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
        </Field>
        <Field label="Gender" htmlFor="pf-gender">
          <select id="pf-gender" className="input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}>
            {GENDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
      </div>
      <label className="check">
        <input type="checkbox" checked={form.marketingOptIn} onChange={(e) => setForm({ ...form, marketingOptIn: e.target.checked })} />
        <span>Send me news and recommendations</span>
      </label>
      <div><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</button></div>
    </form>
  );
}

function PasswordForm() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const issues = passwordIssues(form.next);
    if (!form.current) return setError('Enter your current password');
    if (issues.length) return setError(`New password needs ${issues.join(', ')}`);
    if (form.next !== form.confirm) return setError('New passwords do not match');
    setBusy(true);
    setError('');
    try {
      await userApi.changePassword(form.current, form.next);
      // The server signs out every session (including this one), so sign in again with the new password.
      await logout();
      toast.success('Password changed. Please sign in again.');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <form className="card-panel stack" onSubmit={submit} noValidate>
      <h2>Change password</h2>
      <Alert>{error}</Alert>
      <Field label="Current password" htmlFor="pw-current">
        <PasswordInput id="pw-current" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} autoComplete="current-password" />
      </Field>
      <div className="grid-2">
        <Field label="New password" htmlFor="pw-next">
          <PasswordInput id="pw-next" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} autoComplete="new-password" />
        </Field>
        <Field label="Confirm new password" htmlFor="pw-confirm">
          <PasswordInput id="pw-confirm" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} autoComplete="new-password" />
        </Field>
      </div>
      <div><button type="submit" className="btn btn-secondary" disabled={busy}>{busy ? 'Updating...' : 'Update password'}</button></div>
    </form>
  );
}

function DangerZone() {
  const user = useCurrentUser();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (user.role === 'ADMIN') return null;

  const confirm = async () => {
    if (!password) return setError('Enter your password to confirm');
    setBusy(true);
    setError('');
    try {
      await userApi.deleteAccount(password);
      await logout();
      navigate('/login', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
    return undefined;
  };

  return (
    <section className="card-panel danger-zone">
      <h2>Delete account</h2>
      <p className="muted">This permanently removes your account, playlists, liked songs and listening history. It cannot be undone.</p>
      <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}>Delete my account</button>
      {open && (
        <Modal
          title="Delete your account?"
          onClose={() => setOpen(false)}
          footer={(
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</button>
              <button type="button" className="btn btn-danger" onClick={confirm} disabled={busy}>{busy ? 'Deleting...' : 'Delete forever'}</button>
            </>
          )}
        >
          <div className="stack">
            <Alert>{error}</Alert>
            <p className="muted">Enter your password to confirm.</p>
            <PasswordInput id="del-pw" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </div>
        </Modal>
      )}
    </section>
  );
}

export default function Profile() {
  useDocumentTitle('Profile');
  const user = useCurrentUser();
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="page page-narrow">
      <header className="profile-head">
        <div className="avatar avatar-lg">{initials(user.name)}</div>
        <div>
          <h1 className="page-title">{user.name}</h1>
          <p className="muted">{user.email} - member since {formatDate(user.createdAt)}</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={async () => { await logout(); navigate('/login'); }}>Sign out</button>
      </header>
      <div className="stack-lg">
        <ProfileForm />
        <PasswordForm />
        <DangerZone />
      </div>
    </div>
  );
}
