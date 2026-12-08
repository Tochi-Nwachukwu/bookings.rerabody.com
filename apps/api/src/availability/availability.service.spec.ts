import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  AvailabilityService,
  datesOfMonth,
  isRealDate,
} from './availability.service';

const settings = {
  id: 1,
  timezone: 'America/New_York',
  minNoticeHours: 2,
  maxAdvanceDays: 60,
  holdMinutes: 15,
  refundCutoffHours: 24,
  slotIntervalMin: 60,
  adminNotifyEmail: null,
};
const service = { id: 'svc', durationMin: 60, bufferMin: 0, active: true };
const NOW = new Date('2026-12-01T12:00:00Z');

function make(
  opts: {
    bookings?: { start: Date; end: Date }[];
    blocked?: { start: Date; end: Date }[];
  } = {},
) {
  const prisma = {
    businessHours: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { weekday: 2, openTime: '09:00', closeTime: '12:00' },
        ]),
    },
    booking: { findMany: jest.fn().mockResolvedValue(opts.bookings ?? []) },
    blockedTime: { findMany: jest.fn().mockResolvedValue(opts.blocked ?? []) },
  };
  const services = {
    getActive: jest.fn((id: string) =>
      id === 'svc'
        ? Promise.resolve(service)
        : Promise.reject(new NotFoundException()),
    ),
  };
  const settingsService = { get: jest.fn().mockResolvedValue(settings) };
  const svc = new AvailabilityService(
    prisma as never,
    services as never,
    settingsService as never,
  );
  return { svc, prisma };
}

describe('helpers', () => {
  it('isRealDate rejects impossible dates', () => {
    expect(isRealDate('2026-02-28')).toBe(true);
    expect(isRealDate('2026-02-31')).toBe(false);
    expect(isRealDate('2026-13-01')).toBe(false);
  });
  it('datesOfMonth lists every day', () => {
    expect(datesOfMonth('2026-02')).toHaveLength(28);
    expect(datesOfMonth('2028-02')).toHaveLength(29);
    expect(datesOfMonth('2026-12')[30]).toBe('2026-12-31');
  });
});

describe('AvailabilityService.slotsForDate', () => {
  it('returns slots with Atlanta-time labels', async () => {
    const { svc } = make();
    const res = await svc.slotsForDate('svc', '2026-12-08', NOW);
    expect(res.timezone).toBe('America/New_York');
    expect(res.slots).toEqual([
      { start: '2026-12-08T14:00:00.000Z', label: '9:00 AM' },
      { start: '2026-12-08T15:00:00.000Z', label: '10:00 AM' },
      { start: '2026-12-08T16:00:00.000Z', label: '11:00 AM' },
    ]);
  });

  it('removes slots taken by bookings and blocked time', async () => {
    const { svc } = make({
      bookings: [
        {
          start: new Date('2026-12-08T14:00:00Z'),
          end: new Date('2026-12-08T15:00:00Z'),
        },
      ],
      blocked: [
        {
          start: new Date('2026-12-08T16:00:00Z'),
          end: new Date('2026-12-08T17:00:00Z'),
        },
      ],
    });
    const res = await svc.slotsForDate('svc', '2026-12-08', NOW);
    expect(res.slots.map((s) => s.label)).toEqual(['10:00 AM']);
  });

  it('only counts paid bookings and unexpired holds as busy', async () => {
    const { svc, prisma } = make();
    await svc.slotsForDate('svc', '2026-12-08', NOW);
    expect(prisma.booking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { status: 'CONFIRMED' },
            { status: 'PENDING', holdExpiresAt: { gt: NOW } },
          ],
        }) as unknown,
      }),
    );
  });

  it('rejects impossible dates and unknown services', async () => {
    const { svc } = make();
    await expect(
      svc.slotsForDate('svc', '2026-02-31', NOW),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      svc.slotsForDate('nope', '2026-12-08', NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('AvailabilityService.daysForMonth', () => {
  it('marks only open days within the booking window as available', async () => {
    const { svc } = make();
    const res = await svc.daysForMonth('svc', '2026-12', NOW);
    expect(res.days).toHaveLength(31);
    const open = res.days.filter((d) => d.available).map((d) => d.date);
    // Tuesdays in December 2026, all within 60 days of Dec 1.
    expect(open).toEqual([
      '2026-12-01',
      '2026-12-08',
      '2026-12-15',
      '2026-12-22',
      '2026-12-29',
    ]);
  });
});
