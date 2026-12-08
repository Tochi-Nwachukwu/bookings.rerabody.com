import { computeSlots, AvailabilityInput } from './availability.engine';
import { localToUtc } from './timezone';

const TZ = 'America/New_York';

function base(overrides: Partial<AvailabilityInput> = {}): AvailabilityInput {
  return {
    date: '2026-12-08', // Tuesday
    tz: TZ,
    now: new Date('2026-12-01T12:00:00Z'),
    service: { durationMin: 60, bufferMin: 0 },
    hours: [{ weekday: 2, openTime: '09:00', closeTime: '12:00' }],
    busy: [],
    slotIntervalMin: 60,
    minNoticeHours: 2,
    maxAdvanceDays: 60,
    ...overrides,
  };
}

const iso = (ds: Date[]) => ds.map((d) => d.toISOString());
const at = (s: string) => new Date(s);

describe('localToUtc', () => {
  it('handles EST (winter, UTC-5)', () => {
    expect(localToUtc('2026-12-08', '09:00', TZ).toISOString()).toBe(
      '2026-12-08T14:00:00.000Z',
    );
  });
  it('handles EDT (summer, UTC-4)', () => {
    expect(localToUtc('2026-07-08', '09:00', TZ).toISOString()).toBe(
      '2026-07-08T13:00:00.000Z',
    );
  });
  it('handles the DST change day (Mar 8 2026)', () => {
    expect(localToUtc('2026-03-08', '09:00', TZ).toISOString()).toBe(
      '2026-03-08T13:00:00.000Z',
    );
  });
});

describe('computeSlots', () => {
  it('returns hourly slots inside opening hours, in Atlanta time', () => {
    expect(iso(computeSlots(base()))).toEqual([
      '2026-12-08T14:00:00.000Z', // 9am
      '2026-12-08T15:00:00.000Z', // 10am
      '2026-12-08T16:00:00.000Z', // 11am
    ]);
  });

  it('returns nothing on a closed day', () => {
    expect(computeSlots(base({ date: '2026-12-07' }))).toEqual([]); // Monday
  });

  it('skips slots that overlap an existing booking', () => {
    const busy = [
      { start: at('2026-12-08T15:00:00Z'), end: at('2026-12-08T16:00:00Z') },
    ];
    expect(iso(computeSlots(base({ busy })))).toEqual([
      '2026-12-08T14:00:00.000Z',
      '2026-12-08T16:00:00.000Z',
    ]);
  });

  it('allows a slot that starts exactly when a booking ends', () => {
    const busy = [
      { start: at('2026-12-08T14:00:00Z'), end: at('2026-12-08T15:00:00Z') },
    ];
    expect(iso(computeSlots(base({ busy })))[0]).toBe(
      '2026-12-08T15:00:00.000Z',
    );
  });

  it('counts the cleanup buffer against the next booking', () => {
    const busy = [
      { start: at('2026-12-08T15:00:00Z'), end: at('2026-12-08T16:00:00Z') },
    ];
    const slots = computeSlots(
      base({ busy, service: { durationMin: 60, bufferMin: 15 } }),
    );
    // 9am + 15min cleanup would run into the 10am booking
    expect(iso(slots)).toEqual(['2026-12-08T16:00:00.000Z']);
  });

  it('lets the buffer run past closing time', () => {
    const slots = computeSlots(
      base({ service: { durationMin: 60, bufferMin: 30 } }),
    );
    expect(iso(slots)).toContain('2026-12-08T16:00:00.000Z'); // 11am-12pm, cleanup to 12:30
  });

  it('enforces minimum notice', () => {
    const now = at('2026-12-08T13:30:00Z'); // 8:30am local; 2h notice -> earliest 10:30
    expect(iso(computeSlots(base({ now })))).toEqual([
      '2026-12-08T16:00:00.000Z',
    ]);
  });

  it('enforces the maximum advance window', () => {
    expect(computeSlots(base({ maxAdvanceDays: 3 }))).toEqual([]);
  });

  it('rejects dates in the past', () => {
    expect(computeSlots(base({ now: at('2026-12-10T12:00:00Z') }))).toEqual([]);
  });
});
