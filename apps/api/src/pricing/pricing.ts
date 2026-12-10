import { BadRequestException } from '@nestjs/common';
import { localDateOf, localToUtc } from '../availability/timezone';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

/** Early/late fee: charged per started hour spent outside [start, end) local time. */
export interface OffHoursRule {
  feeCents: number;
  start: string; // "07:00"
  end: string; // "19:00"
}

export interface PricedAddOn {
  id: string;
  name: string;
  priceCents: number;
  maxQuantity: number;
  needsAddress: boolean;
}

export interface AddOnChoice {
  id: string;
  quantity: number;
}

export interface LineItem {
  kind: 'service' | 'addOn' | 'offHours';
  label: string;
  unitCents: number;
  quantity: number;
  amountCents: number;
  addOnId?: string;
}

export interface Quote {
  lines: LineItem[];
  totalCents: number;
  servicePriceCents: number;
  offHoursFeeCents: number;
  /** True when a chosen add-on needs the address where the service happens. */
  needsAddress: boolean;
}

/** Minutes of [start, start + durationMin) that fall outside the standard-hours window. */
export function offHoursMinutes(
  start: Date,
  durationMin: number,
  tz: string,
  rule: Pick<OffHoursRule, 'start' | 'end'>,
): number {
  const end = new Date(start.getTime() + durationMin * MIN);
  let inside = 0;
  // Check the standard window of every local day the appointment touches.
  const firstDay = localDateOf(start, tz);
  const lastDay = localDateOf(new Date(end.getTime() - 1), tz);
  for (
    let day = firstDay, guard = 0;
    day <= lastDay && guard < 3;
    day = nextDate(day), guard++
  ) {
    const winStart = localToUtc(day, rule.start, tz);
    const winEnd = localToUtc(day, rule.end, tz);
    const from = Math.max(start.getTime(), winStart.getTime());
    const to = Math.min(end.getTime(), winEnd.getTime());
    if (to > from) inside += (to - from) / MIN;
  }
  return Math.max(0, durationMin - Math.round(inside));
}

export function offHoursFee(
  start: Date,
  durationMin: number,
  tz: string,
  rule: OffHoursRule,
): { hours: number; cents: number } {
  if (rule.feeCents <= 0 || rule.start >= rule.end)
    return { hours: 0, cents: 0 };
  const hours = Math.ceil(offHoursMinutes(start, durationMin, tz, rule) / 60);
  return { hours, cents: hours * rule.feeCents };
}

/** Builds the bill. Throws 400 for add-ons that aren't offered or bad quantities. */
export function quoteBooking(input: {
  service: { name: string; priceCents: number; durationMin: number };
  start: Date;
  tz: string;
  offHours: OffHoursRule;
  available: PricedAddOn[];
  choices: AddOnChoice[];
}): Quote {
  const lines: LineItem[] = [
    {
      kind: 'service',
      label: input.service.name,
      unitCents: input.service.priceCents,
      quantity: 1,
      amountCents: input.service.priceCents,
    },
  ];

  const seen = new Set<string>();
  let needsAddress = false;
  for (const choice of input.choices) {
    if (seen.has(choice.id))
      throw new BadRequestException('Each add-on can be chosen once');
    seen.add(choice.id);
    const addOn = input.available.find((a) => a.id === choice.id);
    if (!addOn)
      throw new BadRequestException(
        'One of the add-ons you chose is no longer offered. Please review your choices.',
      );
    if (
      !Number.isInteger(choice.quantity) ||
      choice.quantity < 1 ||
      choice.quantity > addOn.maxQuantity
    ) {
      throw new BadRequestException(
        `Choose between 1 and ${addOn.maxQuantity} for ${addOn.name}`,
      );
    }
    needsAddress ||= addOn.needsAddress;
    lines.push({
      kind: 'addOn',
      label: addOn.name,
      unitCents: addOn.priceCents,
      quantity: choice.quantity,
      amountCents: addOn.priceCents * choice.quantity,
      addOnId: addOn.id,
    });
  }

  const fee = offHoursFee(
    input.start,
    input.service.durationMin,
    input.tz,
    input.offHours,
  );
  if (fee.cents > 0) {
    lines.push({
      kind: 'offHours',
      label: `Early/late appointment fee (${fee.hours} hr)`,
      unitCents: input.offHours.feeCents,
      quantity: fee.hours,
      amountCents: fee.cents,
    });
  }

  return {
    lines,
    totalCents: lines.reduce((sum, l) => sum + l.amountCents, 0),
    servicePriceCents: input.service.priceCents,
    offHoursFeeCents: fee.cents,
    needsAddress,
  };
}

function nextDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + DAY).toISOString().slice(0, 10);
}
