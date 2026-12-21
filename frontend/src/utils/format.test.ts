import { describe, expect, it } from 'vitest';
import { artistNames, formatCount, formatDuration, formatTotal, hueFromString, initials } from './format';

describe('formatDuration', () => {
  it('formats minutes and seconds', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(187.9)).toBe('3:07');
  });
  it('adds hours when needed', () => {
    expect(formatDuration(3725)).toBe('1:02:05');
  });
  it('is safe with bad input', () => {
    expect(formatDuration(undefined)).toBe('0:00');
    expect(formatDuration(-5)).toBe('0:00');
  });
});

describe('formatTotal', () => {
  it('reads naturally', () => {
    expect(formatTotal(30)).toBe('30 sec');
    expect(formatTotal(600)).toBe('10 min');
    expect(formatTotal(3600)).toBe('1 hr');
    expect(formatTotal(3900)).toBe('1 hr 5 min');
  });
});

describe('formatCount', () => {
  it('abbreviates large numbers', () => {
    expect(formatCount(999)).toBe('999');
    expect(formatCount(1500)).toBe('1.5K');
    expect(formatCount(2_000_000)).toBe('2M');
  });
});

describe('misc helpers', () => {
  it('builds initials', () => {
    expect(initials('Yugendhar G')).toBe('YG');
    expect(initials('')).toBe('?');
  });
  it('joins artist names', () => {
    expect(artistNames([{ name: 'A' }, { name: 'B' }])).toBe('A, B');
  });
  it('gives a stable hue', () => {
    expect(hueFromString('abc')).toBe(hueFromString('abc'));
    expect(hueFromString('abc')).toBeLessThan(360);
  });
});
