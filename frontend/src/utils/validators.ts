// Client-side checks that mirror the backend rules (see ValidationPatterns.java). The server is the
// source of truth; these only give faster feedback.
import type { Gender } from '../types/api';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** 7-15 digits with an optional leading plus. */
export const MOBILE_RE = /^\+?[0-9]{7,15}$/;
/** 8-64 characters, at least one letter and one digit or one of # ? ! & @ $ % ^ * _ - */
export const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*[0-9#?!&@$%^*_-]).{8,64}$/;

export const GENDERS: ReadonlyArray<readonly [Gender, string]> = [
  ['PREFER_NOT_TO_SAY', 'Prefer not to say'],
  ['WOMAN', 'Woman'],
  ['MAN', 'Man'],
  ['NON_BINARY', 'Non-binary'],
  ['SOMETHING_ELSE', 'Something else'],
];

export const isEmail = (v?: string | null) => EMAIL_RE.test((v || '').trim());

/** Spaces and dashes are allowed while typing and stripped before sending. */
export const cleanMobile = (v?: string | null) => (v || '').replace(/[\s-]/g, '');
export const isMobile = (v?: string | null) => MOBILE_RE.test(cleanMobile(v));

/** Returns the list of unmet password rules (empty array = valid). */
export function passwordIssues(pw = '') {
  const issues: string[] = [];
  if (pw.length < 8) issues.push('at least 8 characters');
  if (pw.length > 64) issues.push('at most 64 characters');
  if (!/[A-Za-z]/.test(pw)) issues.push('a letter');
  if (!/[0-9#?!&@$%^*_-]/.test(pw)) issues.push('a number or a special character (# ? ! & @ $ % ^ * _ -)');
  return issues;
}

/** 0 (empty) .. 4 (strong), for the strength meter. */
export function passwordStrength(pw = '') {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score += 1;
  return score;
}

export const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];
