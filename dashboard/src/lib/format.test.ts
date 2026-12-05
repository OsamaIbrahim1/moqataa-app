import { describe, expect, it } from 'vitest';
import { isBoycott, pageWindow, shortDate, timeAgo } from './format';

describe('format helpers', () => {
  it('recognises the boycott flag in Arabic and English', () => {
    expect(isBoycott('نعم')).toBe(true);
    expect(isBoycott(' Yes ')).toBe(true);
    expect(isBoycott('لا')).toBe(false);
    expect(isBoycott(undefined)).toBe(false);
  });
  it('formats dates', () => {
    expect(shortDate('2026-12-04')).toBe('Dec 4');
  });
  it('formats relative time', () => {
    const now = new Date('2026-12-04T12:00:00Z').getTime();
    expect(timeAgo('2026-12-04T11:59:40Z', now)).toBe('just now');
    expect(timeAgo('2026-12-04T11:30:00Z', now)).toBe('30 min ago');
    expect(timeAgo('2026-12-04T09:00:00Z', now)).toBe('3 h ago');
    expect(timeAgo('2026-12-01T12:00:00Z', now)).toBe('3 d ago');
  });
  it('keeps the pagination window inside the page range', () => {
    expect(pageWindow(1, 20)).toEqual([1, 2, 3, 4, 5]);
    expect(pageWindow(10, 20)).toEqual([8, 9, 10, 11, 12]);
    expect(pageWindow(20, 20)).toEqual([16, 17, 18, 19, 20]);
    expect(pageWindow(1, 2)).toEqual([1, 2]);
  });
});
