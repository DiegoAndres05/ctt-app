import { describe, expect, it } from 'vitest';
import { todayLocal } from './today-local';

describe('todayLocal', () => {
  it('formats the local calendar date as YYYY-MM-DD', () => {
    expect(todayLocal(new Date(2026, 0, 5, 9, 0))).toBe('2026-01-05');
  });

  it('keeps the local date late in the evening, where the UTC date has already rolled over', () => {
    // 23:30 local time on 26 Nov. In any zone west of UTC the ISO string reads 27 Nov.
    const lateEvening = new Date(2026, 10, 26, 23, 30);
    expect(todayLocal(lateEvening)).toBe('2026-11-26');
  });

  it('keeps the local date just after midnight', () => {
    expect(todayLocal(new Date(2026, 11, 31, 0, 5))).toBe('2026-12-31');
  });
});
