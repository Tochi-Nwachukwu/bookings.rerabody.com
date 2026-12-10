import { BadRequestException } from '@nestjs/common';
import { localToUtc } from '../availability/timezone';
import { offHoursFee, offHoursMinutes, quoteBooking } from './pricing';

const TZ = 'America/Chicago';
const RULE = { feeCents: 3000, start: '07:00', end: '19:00' };
const at = (time: string, date = '2027-03-02') => localToUtc(date, time, TZ);

describe('offHoursMinutes', () => {
  it('is zero inside standard hours', () => {
    expect(offHoursMinutes(at('09:00'), 90, TZ, RULE)).toBe(0);
    expect(offHoursMinutes(at('17:30'), 90, TZ, RULE)).toBe(0);
  });

  it('counts time before the window opens', () => {
    expect(offHoursMinutes(at('05:30'), 90, TZ, RULE)).toBe(90);
    expect(offHoursMinutes(at('06:15'), 90, TZ, RULE)).toBe(45);
  });

  it('counts time after the window closes, including past midnight', () => {
    expect(offHoursMinutes(at('18:30'), 60, TZ, RULE)).toBe(30);
    expect(offHoursMinutes(at('23:30'), 60, TZ, RULE)).toBe(60);
  });
});

describe('offHoursFee', () => {
  it('charges per started hour', () => {
    expect(offHoursFee(at('06:15'), 90, TZ, RULE)).toEqual({
      hours: 1,
      cents: 3000,
    });
    expect(offHoursFee(at('04:30'), 120, TZ, RULE)).toEqual({
      hours: 2,
      cents: 6000,
    });
  });

  it('is off when the fee is zero', () => {
    expect(
      offHoursFee(at('05:00'), 60, TZ, { ...RULE, feeCents: 0 }).cents,
    ).toBe(0);
  });
});

describe('quoteBooking', () => {
  const base = {
    service: { name: 'Soft Glam', priceCents: 12000, durationMin: 75 },
    tz: TZ,
    offHours: RULE,
    available: [
      {
        id: 'gele',
        name: 'Gele tying',
        priceCents: 3000,
        maxQuantity: 5,
        needsAddress: false,
      },
      {
        id: 'travel',
        name: 'Travel',
        priceCents: 10000,
        maxQuantity: 1,
        needsAddress: true,
      },
    ],
  };

  it('totals service, add-ons and the early fee', () => {
    const q = quoteBooking({
      ...base,
      start: at('06:00'),
      choices: [
        { id: 'gele', quantity: 2 },
        { id: 'travel', quantity: 1 },
      ],
    });
    expect(q.lines.map((l) => [l.kind, l.amountCents])).toEqual([
      ['service', 12000],
      ['addOn', 6000],
      ['addOn', 10000],
      ['offHours', 3000],
    ]);
    expect(q.totalCents).toBe(31000);
    expect(q.offHoursFeeCents).toBe(3000);
    expect(q.needsAddress).toBe(true);
  });

  it('rejects add-ons that are not offered, repeated, or over the limit', () => {
    const start = at('10:00');
    for (const choices of [
      [{ id: 'nope', quantity: 1 }],
      [
        { id: 'gele', quantity: 1 },
        { id: 'gele', quantity: 1 },
      ],
      [{ id: 'gele', quantity: 6 }],
      [{ id: 'travel', quantity: 0 }],
    ]) {
      expect(() => quoteBooking({ ...base, start, choices })).toThrow(
        BadRequestException,
      );
    }
  });
});
