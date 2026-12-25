import { describe, it, expect } from 'vitest';
import { SystemSchema } from '../schemas.js';
import { withinWorkHours } from '../util.js';

const workHours = SystemSchema.shape.work_hours;

/**
 * A work window that loads but can never be "inside" stops every run at its
 * first check, silently. These must be rejected when the config is read.
 */
describe('work_hours validation', () => {
  it('accepts zero-padded HH:MM windows, including the full day', () => {
    expect(workHours.safeParse({ start: '07:00', end: '22:00' }).success).toBe(true);
    expect(workHours.safeParse({ start: '00:00', end: '23:59' }).success).toBe(true);
  });

  it('rejects times withinWorkHours cannot read, which would never be inside', () => {
    // The failure mode being guarded: a malformed time reads as NaN minutes.
    expect(withinWorkHours('noon', '22:00', new Date(2026, 0, 1, 12, 0))).toBe(false);

    for (const bad of ['7.00', '', 'noon', '24:00', '07:60', '07:00:00']) {
      expect(workHours.safeParse({ start: bad, end: '23:00' }).success, bad).toBe(false);
    }
  });

  it('rejects an unpadded time, whose string order is not its time order', () => {
    // '9:00' > '17:00' as strings, so the TUI's end-after-start check misjudges it.
    expect(workHours.safeParse({ start: '9:00', end: '17:00' }).success).toBe(false);
  });

  it('rejects an empty or inverted window', () => {
    expect(workHours.safeParse({ start: '09:00', end: '09:00' }).success).toBe(false);
    const r = workHours.safeParse({ start: '22:00', end: '06:00' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['end']);
  });
});
