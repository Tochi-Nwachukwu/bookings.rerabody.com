import { Injectable } from '@nestjs/common';
import { Settings } from '@prisma/client';
import type { OffHoursRule } from '../pricing/pricing';
import { PrismaService } from '../prisma/prisma.service';

export function offHoursRule(s: Settings): OffHoursRule {
  return {
    feeCents: s.offHoursFeeCents,
    start: s.offHoursStart,
    end: s.offHoursEnd,
  };
}

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The single settings row; created with defaults if the seed was never run. */
  get(): Promise<Settings> {
    return this.prisma.settings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
  }
}
