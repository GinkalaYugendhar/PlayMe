import { describe, expect, it } from 'vitest';
import { cleanMobile, isEmail, isMobile, passwordIssues, passwordStrength } from './validators';

describe('validators', () => {
  it('validates emails', () => {
    expect(isEmail('a@b.co')).toBe(true);
    expect(isEmail('nope')).toBe(false);
    expect(isEmail('a b@c.com')).toBe(false);
  });

  it('validates mobile numbers like the backend (7-15 digits, optional +)', () => {
    expect(isMobile('9666365562')).toBe(true);
    expect(isMobile('+919666365562')).toBe(true);
    expect(isMobile('+91 96663-65562')).toBe(true);
    expect(isMobile('123456')).toBe(false);
    expect(isMobile('12345678901234567')).toBe(false);
    expect(isMobile('96663abc55')).toBe(false);
    expect(cleanMobile('+91 96663-65562')).toBe('+919666365562');
  });

  it('lists unmet password rules', () => {
    expect(passwordIssues('Str0ngPass')).toEqual([]);
    expect(passwordIssues('longenough#')).toEqual([]);
    expect(passwordIssues('short')).toContain('at least 8 characters');
    expect(passwordIssues('12345678')).toContain('a letter');
    expect(passwordIssues('OnlyLetters')[0]).toMatch(/number or a special/);
    expect(passwordIssues('a'.repeat(65))).toContain('at most 64 characters');
  });

  it('scores strength', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('Str0ngPass!')).toBeGreaterThanOrEqual(3);
  });
});
