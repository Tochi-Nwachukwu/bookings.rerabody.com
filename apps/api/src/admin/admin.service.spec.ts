import { BadRequestException } from '@nestjs/common';
import { blockedRange, checkHours } from './admin.service';

const TZ = 'America/New_York';

describe('checkHours', () => {
  it('accepts split shifts on one day', () => {
    expect(() =>
      checkHours([
        { weekday: 2, openTime: '09:00', closeTime: '12:00' },
        { weekday: 2, openTime: '13:00', closeTime: '18:00' },
      ]),
    ).not.toThrow();
  });
  it('rejects closing before opening', () => {
    expect(() =>
      checkHours([{ weekday: 1, openTime: '18:00', closeTime: '09:00' }]),
    ).toThrow(BadRequestException);
  });
  it('rejects overlapping windows', () => {
    expect(() =>
      checkHours([
        { weekday: 3, openTime: '09:00', closeTime: '13:00' },
        { weekday: 3, openTime: '12:00', closeTime: '18:00' },
      ]),
    ).toThrow('overlap');
  });
});

describe('blockedRange', () => {
  it('blocks whole local days when no times are given', () => {
    const r = blockedRange({ date: '2026-12-24', endDate: '2026-12-26' }, TZ);
    expect(r.start.toISOString()).toBe('2026-12-24T05:00:00.000Z');
    expect(r.end.toISOString()).toBe('2026-12-27T05:00:00.000Z');
  });
  it('blocks part of a day in Atlanta time', () => {
    const r = blockedRange(
      { date: '2026-07-01', startTime: '12:00', endTime: '14:30' },
      TZ,
    );
    expect(r.start.toISOString()).toBe('2026-07-01T16:00:00.000Z');
    expect(r.end.toISOString()).toBe('2026-07-01T18:30:00.000Z');
  });
  it('rejects backwards ranges and impossible dates', () => {
    expect(() =>
      blockedRange({ date: '2026-12-10', endDate: '2026-12-09' }, TZ),
    ).toThrow();
    expect(() =>
      blockedRange(
        { date: '2026-12-10', startTime: '15:00', endTime: '10:00' },
        TZ,
      ),
    ).toThrow();
    expect(() => blockedRange({ date: '2026-02-30' }, TZ)).toThrow();
  });
});
