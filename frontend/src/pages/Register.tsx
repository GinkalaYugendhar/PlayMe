import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Alert, Field, PasswordInput } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api/services';
import { ApiError, errorMessage, fieldErrors } from '../api/http';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type { Gender } from '../types/api';
import {
  GENDERS, STRENGTH_LABELS, cleanMobile, isEmail, isMobile, passwordIssues, passwordStrength,
} from '../utils/validators';

interface RegisterForm {
  name: string;
  email: string;
  mobile: string;
  gender: Gender;
  password: string;
  confirm: string;
  marketingOptIn: boolean;
}

type FormErrors = Partial<Record<keyof RegisterForm, string | undefined>>;

function StrengthMeter({ password }: { password: string }) {
  const score = passwordStrength(password);
  if (!password) return null;
  return (
    <div className="strength" aria-live="polite">
      <div className="strength-bars">{[1, 2, 3, 4].map((n) => <i key={n} className={n <= score ? `on s${score}` : ''} />)}</div>
      <span>{STRENGTH_LABELS[score]}</span>
    </div>
  );
}

export default function Register() {
  useDocumentTitle('Create account');
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState<RegisterForm>({
    name: '', email: '', mobile: '', gender: 'PREFER_NOT_TO_SAY', password: '', confirm: '', marketingOptIn: false,
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key: keyof RegisterForm) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = e.target instanceof HTMLInputElement && e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }) as RegisterForm);
    setErrors((er) => ({ ...er, [key]: undefined }));
  };

  // Live availability check when the user leaves the email or mobile field.
  const checkAvailability = async (field: 'email' | 'mobile') => {
    const email = form.email.trim();
    const mobile = cleanMobile(form.mobile);
    if (field === 'email' && !isEmail(email)) return;
    if (field === 'mobile' && !(mobile && isMobile(mobile))) return;
    try {
      const result = await authApi.availability(field === 'email' ? { email } : { mobile });
      if (field === 'email' && result.emailTaken) setErrors((er) => ({ ...er, email: 'An account with this email already exists.' }));
      if (field === 'mobile' && result.mobileTaken) setErrors((er) => ({ ...er, mobile: 'An account with this mobile number already exists.' }));
    } catch { /* validated again by the server on submit */ }
  };

  const validate = () => {
    const er: FormErrors = {};
    if (!form.name.trim()) er.name = 'Enter your name.';
    if (!isEmail(form.email)) er.email = 'Enter a valid email address.';
    if (form.mobile && !isMobile(form.mobile)) er.mobile = 'Enter a valid mobile number (7-15 digits, optional + prefix).';
    const issues = passwordIssues(form.password);
    if (issues.length) er.password = `Password needs ${issues.join(', ')}.`;
    if (form.confirm !== form.password) er.confirm = 'Passwords do not match.';
    setErrors((prev) => ({ ...er, email: er.email || prev.email, mobile: er.mobile || prev.mobile }));
    return Object.keys(er).length === 0 && !errors.email && !errors.mobile;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;
    setBusy(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        mobile: cleanMobile(form.mobile) || null,
        gender: form.gender,
        password: form.password,
        marketingOptIn: form.marketingOptIn,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setErrors((prev) => ({ ...prev, ...fieldErrors(err) }));
      if (err instanceof ApiError && err.code === 'email_taken') setErrors((prev) => ({ ...prev, email: err.message }));
      if (err instanceof ApiError && err.code === 'mobile_taken') setErrors((prev) => ({ ...prev, mobile: err.message }));
      setFormError(errorMessage(err, 'Could not create your account.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="It takes less than a minute."
      footer={<>Already have an account? <Link to="/login">Sign in</Link></>}
    >
      <form onSubmit={submit} className="stack" noValidate>
        <Alert>{formError}</Alert>
        <Field label="Name" htmlFor="name" error={errors.name}>
          <input id="name" className="input" value={form.name} onChange={set('name')} autoComplete="name" autoFocus maxLength={100} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <input id="email" type="email" className="input" value={form.email} onChange={set('email')} onBlur={() => checkAvailability('email')} autoComplete="email" />
        </Field>
        <div className="grid-2">
          <Field label="Mobile (optional)" htmlFor="mobile" error={errors.mobile}>
            <input id="mobile" className="input" value={form.mobile} onChange={set('mobile')} onBlur={() => checkAvailability('mobile')} inputMode="tel" maxLength={20} autoComplete="tel" placeholder="+91 98765 43210" />
          </Field>
          <Field label="Gender" htmlFor="gender">
            <select id="gender" className="input" value={form.gender} onChange={set('gender')}>
              {GENDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Password" htmlFor="password" error={errors.password} hint="8-64 characters with a letter and a number or special character.">
          <PasswordInput id="password" value={form.password} onChange={set('password')} autoComplete="new-password" invalid={!!errors.password} />
          <StrengthMeter password={form.password} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm}>
          <PasswordInput id="confirm" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" invalid={!!errors.confirm} />
        </Field>
        <label className="check">
          <input type="checkbox" checked={form.marketingOptIn} onChange={set('marketingOptIn')} />
          <span>Send me news and recommendations (optional)</span>
        </label>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating account...' : 'Create account'}</button>
      </form>
    </AuthShell>
  );
}
