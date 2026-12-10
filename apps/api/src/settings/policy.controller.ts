import { Controller, Get } from '@nestjs/common';
import { SettingsService } from './settings.service';

/** Public booking rules, so the site's wording always matches the settings. */
@Controller('policy')
export class PolicyController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  async get() {
    const s = await this.settings.get();
    return {
      timezone: s.timezone,
      refundCutoffHours: s.refundCutoffHours,
      holdMinutes: Math.max(s.holdMinutes, 30),
      offHours: {
        feeCents: s.offHoursFeeCents,
        start: s.offHoursStart,
        end: s.offHoursEnd,
      },
    };
  }
}
